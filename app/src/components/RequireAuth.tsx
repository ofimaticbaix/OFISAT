import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const RequireAuth = () => {
  const location = useLocation();
  const init = useAuthStore((s) => s.init);
  const initialized = useAuthStore((s) => s.initialized);
  const loading = useAuthStore((s) => s.loading);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);

  useEffect(() => {
    void init();
  }, [init]);

  if (!initialized || loading) {
    return (
      <div className="min-h-screen grid place-items-center text-[var(--color-text-mute)]">
        Cargando…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user && !profile) {
    // Authenticated but no profile row → likely onboarding
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
};

export default RequireAuth;
