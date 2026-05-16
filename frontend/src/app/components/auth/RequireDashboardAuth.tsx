import { Navigate, useLocation } from 'react-router';
import { Loader2 } from 'lucide-react';
import { useAuth } from './AuthContext';

export function RequireDashboardAuth({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950 gap-2.5 text-sm text-gray-600 dark:text-slate-300">
        <Loader2 className="w-4 h-4 animate-spin text-[#3B82F6]" />
        <span>Checking dashboard session...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth?mode=login" state={{ from: location }} replace />;
  }

  return children;
}
