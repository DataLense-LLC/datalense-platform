import { useState } from 'react';
import { Eye, EyeOff, LayoutDashboard, Loader2, X } from 'lucide-react';
import type { AuthUser } from './authApi';

interface AuthPromptModalProps {
  open: boolean;
  reason: string;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<AuthUser>;
  onSignup: (name: string, email: string, password: string) => Promise<AuthUser>;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthPromptModal({
  open,
  reason,
  onClose,
  onLogin,
  onSignup,
  onAuthenticated,
}: AuthPromptModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setErrorMsg(null);
    setPassword('');
    setConfirmPassword('');
    onClose();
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
        setErrorMsg('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const authenticatedUser =
        mode === 'signup'
          ? await onSignup(name, email, password)
          : await onLogin(email, password);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(authenticatedUser);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={resetAndClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-prompt-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[410px] bg-white rounded-xl border border-gray-200 shadow-[0_24px_60px_rgba(15,23,42,0.28)] p-6 relative"
      >
        <button
          type="button"
          onClick={resetAndClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 p-1 text-gray-400 hover:text-gray-700 rounded cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 pr-6">
          <span className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1E3A8A] flex items-center justify-center flex-shrink-0">
            <LayoutDashboard className="w-4.5 h-4.5" />
          </span>
          <div>
            <h2
              id="auth-prompt-title"
              className="text-[17px] font-bold text-[#1E3A8A] leading-tight"
            >
              Sign in required
            </h2>
            <p className="text-[12px] text-gray-600 mt-0.5">{reason}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-lg my-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-1.5 text-[12.5px] font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#1E3A8A] shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
            }}
            className={`py-1.5 text-[12.5px] font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-[#1E3A8A] shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Sign Up
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3.5 px-3 py-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label className="block text-[12px] font-medium text-gray-700 mb-1">
                Full name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full px-3 py-2 text-[13px] bg-white border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          )}

          <div>
            <label className="block text-[12px] font-medium text-gray-700 mb-1">
              Email address
            </label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full px-3 py-2 text-[13px] bg-white border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-gray-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'signup' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                className="w-full pl-3 pr-9 py-2 text-[13px] bg-white border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:border-[#3B82F6]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <div>
              <label className="block text-[12px] font-medium text-gray-700 mb-1">
                Confirm password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3 py-2 text-[13px] bg-white border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-1 py-2.5 bg-[#3B82F6] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-[13.5px] font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {mode === 'signup' ? 'Create Account & Continue' : 'Sign In & Continue'}
            </span>
          </button>
        </form>

        <p className="mt-3.5 text-[11.5px] text-center text-gray-500">
          Your current workspace and data stay intact while you sign in.
        </p>
      </div>
    </div>
  );
}
