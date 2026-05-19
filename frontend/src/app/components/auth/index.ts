export { AuthProvider, useAuth } from './AuthContext';
export { AuthPromptModal } from './AuthPromptModal';
export { DashboardAuthPage } from './DashboardAuthPage';
export { RequireDashboardAuth } from './RequireDashboardAuth';
export {
  fetchCurrentUser,
  getStoredToken,
  loginDashboard,
  logoutDashboard,
  signupDashboard,
} from './authApi';
export type {
  AuthSessionResult,
  AuthStorageSource,
  AuthUser,
} from './authApi';
