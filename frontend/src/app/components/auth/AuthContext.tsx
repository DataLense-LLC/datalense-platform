import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  source: AuthStorageSource | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [source, setSource] = useState<AuthStorageSource | null>(null);
  const [loading, setLoading] = useState(true);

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
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const result = await signupDashboard(name, email, password);
    setUser(result.user);
    setToken(result.token);
    setSource(result.source);
  }, []);

  const logout = useCallback(async () => {
    await logoutDashboard();
    setUser(null);
    setToken(null);
    setSource(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, source, loading, login, signup, logout }}>
      {children}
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
