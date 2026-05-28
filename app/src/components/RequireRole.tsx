import { Navigate, Outlet } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import type { Role } from '../types/database';

interface RequireRoleProps {
  /** Roles que pueden acceder a las rutas dentro. */
  roles: readonly Role[];
  /** A dónde redirigir si el usuario no tiene rol. Por defecto: pantalla 403. */
  fallback?: 'redirect' | 'forbidden';
  /** Si fallback='redirect', a dónde. Default: /dashboard (técnicos van a /mi-agenda). */
  redirectTo?: string;
}

/**
 * Gate de rutas por rol. Debe estar SIEMPRE dentro de un <RequireAuth />
 * (asume que profile está cargado).
 *
 * No es una sustitución de RLS — es defensa en profundidad para evitar
 * exponer UI sensible (totales, listas de empleados, etc.) a roles que
 * no deberían verla.
 */
const RequireRole = ({
  roles,
  fallback = 'forbidden',
  redirectTo,
}: RequireRoleProps) => {
  const profile = useAuthStore((s) => s.profile);

  // Si no hay profile, RequireAuth ya lo gestiona. Defensa por si se monta solo.
  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  const hasAccess = roles.includes(profile.role);

  if (hasAccess) {
    return <Outlet />;
  }

  if (fallback === 'redirect') {
    const target =
      redirectTo ?? (profile.role === 'tecnico' ? '/mi-agenda' : '/dashboard');
    return <Navigate to={target} replace />;
  }

  return (
    <div className="min-h-[60vh] grid place-items-center p-6">
      <div className="card max-w-md p-8 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
          <ShieldOff className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold">Sin acceso</h1>
        <p className="text-[var(--color-text-soft)] text-sm">
          Tu rol <span className="font-semibold">«{profile.role}»</span> no
          tiene permisos para esta sección. Habla con un administrador si crees
          que es un error.
        </p>
      </div>
    </div>
  );
};

export default RequireRole;
