export type AuthStorageSource = 'backend' | 'local';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface AuthSessionResult {
  token: string;
  user: AuthUser;
  source: AuthStorageSource;
}

interface LocalUserRecord extends AuthUser {
  salt: string;
  passwordDigest: string;
}

const TOKEN_KEY = 'datalense_dashboard_auth_token';
const LOCAL_USERS_KEY = 'datalense_dashboard_local_users';
const LOCAL_SESSION_KEY = 'datalense_dashboard_local_session';
const SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveStoredToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function hashPasswordLocal(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readLocalUsers(): LocalUserRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalUserRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users: LocalUserRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
}

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string; error?: string };
    return data.message || data.error || fallback;
  } catch {
    return fallback;
  }
}

function isNetworkUnavailable(res: Response): boolean {
  return res.status === 502 || res.status === 503 || res.status === 504;
}

export async function signupDashboard(
  name: string,
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmedName, email: normalizedEmail, password }),
    });

    if (!isNetworkUnavailable(res)) {
      if (!res.ok) {
        const msg = await extractErrorMessage(res, 'Unable to create account.');
        throw new Error(msg);
      }
      const data = (await res.json()) as { token: string; user: AuthUser };
      saveStoredToken(data.token);
      return { token: data.token, user: data.user, source: 'backend' };
    }
  } catch (err) {
    if (err instanceof Error && err.message !== 'Failed to fetch') {
      throw err;
    }
  }

  // Offline local preview fallback
  const users = readLocalUsers();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const salt = crypto.randomUUID();
  const passwordDigest = await hashPasswordLocal(password, salt);
  const newUser: LocalUserRecord = {
    id: `local-user-${Date.now()}`,
    name: trimmedName,
    email: normalizedEmail,
    createdAt: new Date().toISOString(),
    salt,
    passwordDigest,
  };
  writeLocalUsers([...users, newUser]);

  const token = `local-token-${crypto.randomUUID()}`;
  const publicUser: AuthUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    createdAt: newUser.createdAt,
  };
  saveStoredToken(token);
  try {
    window.localStorage.setItem(
      LOCAL_SESSION_KEY,
      JSON.stringify({ token, user: publicUser, expiresAt: Date.now() + SESSION_TTL_MS })
    );
  } catch {
    // ignore storage errors
  }

  return { token, user: publicUser, source: 'local' };
}

export async function loginDashboard(
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });

    if (!isNetworkUnavailable(res)) {
      if (!res.ok) {
        const msg = await extractErrorMessage(res, 'Invalid email or password.');
        throw new Error(msg);
      }
      const data = (await res.json()) as { token: string; user: AuthUser };
      saveStoredToken(data.token);
      return { token: data.token, user: data.user, source: 'backend' };
    }
  } catch (err) {
    if (err instanceof Error && err.message !== 'Failed to fetch') {
      throw err;
    }
  }

  // Offline local preview fallback
  const users = readLocalUsers();
  const matched = users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!matched) {
    throw new Error('Invalid email or password.');
  }
  const digest = await hashPasswordLocal(password, matched.salt);
  if (digest !== matched.passwordDigest) {
    throw new Error('Invalid email or password.');
  }

  const token = `local-token-${crypto.randomUUID()}`;
  const publicUser: AuthUser = {
    id: matched.id,
    name: matched.name,
    email: matched.email,
    createdAt: matched.createdAt,
  };
  saveStoredToken(token);
  try {
    window.localStorage.setItem(
      LOCAL_SESSION_KEY,
      JSON.stringify({ token, user: publicUser, expiresAt: Date.now() + SESSION_TTL_MS })
    );
  } catch {
    // ignore storage errors
  }

  return { token, user: publicUser, source: 'local' };
}

export async function fetchCurrentUser(): Promise<{
  user: AuthUser;
  token: string;
  source: AuthStorageSource;
} | null> {
  const token = getStoredToken();
  if (!token) return null;

  if (token.startsWith('local-token-')) {
    try {
      const raw = window.localStorage.getItem(LOCAL_SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as {
        token: string;
        user: AuthUser;
        expiresAt?: number;
      };
      if (session.expiresAt && Date.now() > session.expiresAt) {
        saveStoredToken(null);
        window.localStorage.removeItem(LOCAL_SESSION_KEY);
        return null;
      }
      if (session.token === token && session.user?.id) {
        return { user: session.user, token, source: 'local' };
      }
    } catch {
      return null;
    }
    return null;
  }

  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      saveStoredToken(null);
      return null;
    }
    const user = (await res.json()) as AuthUser;
    return { user, token, source: 'backend' };
  } catch {
    return null;
  }
}

export async function logoutDashboard(): Promise<void> {
  const token = getStoredToken();
  saveStoredToken(null);
  try {
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore storage errors
  }

  if (token && !token.startsWith('local-token-')) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore offline logout errors
    }
  }
}
