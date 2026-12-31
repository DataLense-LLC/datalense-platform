import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileStack,
  LayoutDashboard,
  Loader2,
} from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import { useAuth } from './AuthContext';

export function DashboardAuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, login, signup } = useAuth();

  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fromLocation = (
    location.state as { from?: { pathname: string; search?: string } } | null
  )?.from;
  const redirectTarget = fromLocation
    ? `${fromLocation.pathname}${fromLocation.search ?? ''}`
    : '/workspace';

  useEffect(() => {
    const paramMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
    setMode(paramMode);
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      navigate(redirectTarget, { replace: true });
    }
  }, [navigate, redirectTarget, user]);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrorMsg(null);
    setSearchParams({ mode: nextMode }, { replace: true });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    if (mode === 'signup') {
      if (!name.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signup(name, email, password);
      } else {
        await login(email, password);
      }
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 dark:from-slate-950 dark:to-slate-900 flex flex-col transition-colors duration-200">
      {/* Top Bar */}
      <header className="px-6 py-4 flex items-center justify-between max-w-7xl w-full mx-auto">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 cursor-pointer hover:opacity-85 transition-opacity"
        >
          <div className="w-8 h-8 bg-[#1E3A8A] rounded flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}logo-512.png`} alt="DataLense logo" className="h-8 w-8" />
          </div>
          <span className="text-xl font-semibold text-[#1E3A8A] dark:text-white">
            DataLense
          </span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/pdf-converters')}
            className="text-[13px] font-medium text-gray-600 dark:text-slate-300 hover:text-[#E5322D] dark:hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileStack className="w-4 h-4" />
            <span className="hidden sm:inline">PDF Converters</span>
          </button>
          <ThemeToggle />
        </div>
      </header>

      {/* Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[430px] bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-[0_16px_44px_rgba(15,23,42,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)] p-7 sm:p-8">
          <div className="flex items-center gap-2.5 mb-2">
            <span className="w-9 h-9 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#1E3A8A] dark:text-blue-400 flex items-center justify-center">
              <LayoutDashboard className="w-4.5 h-4.5" />
            </span>
            <div>
              <h1 className="text-[20px] font-bold text-[#1E3A8A] dark:text-white leading-tight">
                DataLense Dashboard
              </h1>
              <p className="text-[12px] text-gray-500 dark:text-slate-400">
                Account required for Dashboard &amp; Saved Projects only
              </p>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 bg-gray-100 dark:bg-slate-800 p-1 rounded-lg my-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-white shadow-sm'
                  : 'text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 text-[13px] font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-white shadow-sm'
                  : 'text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 px-3.5 py-2.5 rounded-md bg-[#FEF2F2] dark:bg-red-950/50 border border-[#FECACA] dark:border-red-800 text-[#991B1B] dark:text-red-300 text-[12.5px]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-[12.5px] font-medium text-gray-700 dark:text-slate-300 mb-1"
                >
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-md text-gray-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[12.5px] font-medium text-gray-700 dark:text-slate-300 mb-1"
              >
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-md text-gray-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[12.5px] font-medium text-gray-700 dark:text-slate-300 mb-1"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                  className="w-full pl-3 pr-10 py-2 text-[13.5px] bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-md text-gray-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-confirm"
                  className="block text-[12.5px] font-medium text-gray-700 dark:text-slate-300 mb-1"
                >
                  Confirm password
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 text-[13.5px] bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-md text-gray-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[#3B82F6] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-[14px] font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'signup' ? 'Create Dashboard Account' : 'Sign In'}</span>
            </button>
          </form>

          <p className="mt-5 text-[12px] text-center text-gray-500 dark:text-slate-400">
            Using PDF Converters?{' '}
            <button
              type="button"
              onClick={() => navigate('/pdf-converters')}
              className="text-[#E5322D] dark:text-red-400 font-medium hover:underline cursor-pointer"
            >
              Open without an account
            </button>
          </p>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 w-full text-[12px] text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-white inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </button>
        </div>
      </main>
    </div>
  );
}
