import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../utils/authContext';

/**
 * ProtectedRoute: Enforces authentication and prevents unauthorized browser
 * navigation via Back / Forward buttons and direct URL entry.
 */
export function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();

  // Multi-tab session synchronization:
  // If the user signs out in another browser tab, immediately invalidate current tab
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'anacom_user' && !e.newValue) {
        logout();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [logout]);

  if (!isAuthenticated || !user) {
    // replace: true ensures the unauthorized history entry is replaced,
    // so pressing the browser's Back button won't loop back to this protected page.
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.some(r => r.toLowerCase() === user.role?.toLowerCase())) {
    return <Navigate to="/" replace />;
  }

  return children;
}
