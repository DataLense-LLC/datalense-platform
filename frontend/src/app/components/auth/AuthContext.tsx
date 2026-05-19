import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchCurrentUser,
  loginDashboard,
  logoutDashboard,
  signupDashboard,
  type AuthStorageSource,
  type AuthUser,
} from './authApi';
import { AuthPromptModal } from './AuthPromptModal';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  source: AuthStorageSource | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  signup: (name: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  requireAuth: (reason: string, action: (user: AuthUser) => void | Promise<void>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [source, setSource] = useState<AuthStorageSource | null>(null);
  const [loading, setLoading] = useState(true);
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptReason, setPromptReason] = useState(
    'Sign in or create an account to continue.'
  );
  const pendingActionRef = useRef<((user: AuthUser) => void | Promise<void>) | null>(null);

  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((session) => {
      if (!active) return;
      if (session) {
        setUser(session.user);
        setToken(session.token);
        setSource(session.source);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginDashboard(email, password);
    setUser(result.user);
    setToken(result.token);
    setSource(result.source);
    return result.user;
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const result = await signupDashboard(name, email, password);
    setUser(result.user);
    setToken(result.token);
    setSource(result.source);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutDashboard();
    setUser(null);
    setToken(null);
    setSource(null);
  }, []);

  const requireAuth = useCallback(
    (reason: string, action: (authedUser: AuthUser) => void | Promise<void>) => {
      if (user) {
        void action(user);
        return;
      }
      pendingActionRef.current = action;
      setPromptReason(reason);
      setPromptOpen(true);
    },
    [user]
  );

  const handleClosePrompt = useCallback(() => {
    setPromptOpen(false);
    pendingActionRef.current = null;
  }, []);

  const handleAuthenticated = useCallback((authedUser: AuthUser) => {
    setPromptOpen(false);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      void pending(authedUser);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, token, source, loading, login, signup, logout, requireAuth }}
    >
      {children}
      <AuthPromptModal
        open={promptOpen}
        reason={promptReason}
        onClose={handleClosePrompt}
        onLogin={login}
        onSignup={signup}
        onAuthenticated={handleAuthenticated}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
