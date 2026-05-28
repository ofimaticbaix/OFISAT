import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const RequireAuth = () => {
  const location = useLocation();
  const initialized = useAuthStore((s) => s.initialized);
  const loading = useAuthStore((s) => s.loading);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const signOut = useAuthStore((s) => s.signOut);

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
    // No redirigir: mostramos un error claro. Si seguimos navegando creamos un bucle.
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--color-cream)] p-6">
        <div className="card max-w-md p-8 text-center space-y-4">
          <h1 className="text-xl font-bold">Cuenta sin configurar</h1>
          <p className="text-[var(--color-text-soft)] text-sm">
            Tu usuario está autenticado pero no tiene perfil asignado a ninguna
            organización. Esto suele pasar cuando el seed inicial no se ha aplicado.
          </p>
          <p className="text-xs text-[var(--color-text-mute)] font-mono break-all">
            user: {user.email}
          </p>
          <button
            onClick={() => void signOut().then(() => window.location.assign('/login'))}
            className="brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return <Outlet />;
};

export default RequireAuth;
