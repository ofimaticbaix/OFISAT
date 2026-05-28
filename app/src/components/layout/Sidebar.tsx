import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Calendar,
  Cpu,
  Rocket,
  Users,
  Wrench,
  FileText,
  Settings,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import Logo from '../Logo';

const nav = [
  { to: '/dashboard', label: 'Inicio', icon: LayoutDashboard, roles: ['admin', 'supervisor', 'oficina'] },
  { to: '/mi-agenda', label: 'Mi agenda', icon: Calendar, roles: ['tecnico'] },
  { to: '/avisos', label: 'Avisos', icon: ClipboardList, roles: ['admin', 'supervisor', 'oficina', 'tecnico'] },
  { to: '/dispatch', label: 'Planificación', icon: Calendar, roles: ['admin', 'supervisor'] },
  { to: '/clientes', label: 'Clientes', icon: Users, roles: ['admin', 'supervisor', 'oficina'] },
  { to: '/maquinas', label: 'Máquinas', icon: Cpu, roles: ['admin', 'supervisor', 'oficina', 'tecnico'] },
  { to: '/tecnicos', label: 'Equipo', icon: Wrench, roles: ['admin', 'supervisor'] },
  { to: '/facturas', label: 'Facturas', icon: FileText, roles: ['admin', 'supervisor', 'oficina'] },
] as const;

const Sidebar = () => {
  const profile = useAuthStore((s) => s.profile);
  const org = useAuthStore((s) => s.organization);
  const isSuperadmin = useAuthStore((s) => s.isSuperadmin);
  const signOut = useAuthStore((s) => s.signOut);
  const role = profile?.role ?? 'tecnico';

  const visible = nav.filter((item) => (item.roles as readonly string[]).includes(role));
  const initials = `${profile?.nombre?.[0] ?? ''}${profile?.apellidos?.[0] ?? ''}`.toUpperCase() || '?';

  return (
    <aside className="hidden md:flex md:w-64 lg:w-72 flex-col border-r border-[var(--color-border)] bg-[var(--color-cream)]">
      {/* Brand */}
      <div className="h-16 px-6 flex items-center">
        <Logo size={32} />
      </div>

      {/* Org chip */}
      {org && (
        <div className="px-4 mb-3">
          <div className="card-soft px-3 py-2.5 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center text-xs font-bold">
              {org.name[0]}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate text-[var(--color-text)]">
                {org.name}
              </div>
              <PlanLabel plan={org.plan} trialEndsAt={org.trial_ends_at} />
            </div>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
        {visible.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-[var(--color-brand-100)] text-[var(--color-brand-700)] font-semibold'
                  : 'text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)] hover:text-[var(--color-text)]'
              }`
            }
          >
            <Icon className="w-[18px] h-[18px]" strokeWidth={2.25} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Settings + user */}
      <div className="border-t border-[var(--color-border)] p-3 space-y-1">
        {isSuperadmin && (
          <NavLink
            to="/admin/onboarding"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-[var(--color-brand-100)] text-[var(--color-brand-700)] font-semibold'
                  : 'text-[var(--color-brand-700)] hover:bg-[var(--color-cream-2)]'
              }`
            }
            title="Solo visible para el equipo de OFISAT"
          >
            <Rocket className="w-[18px] h-[18px]" strokeWidth={2.25} />
            Onboarding cliente
          </NavLink>
        )}
        {role === 'admin' && (
          <NavLink
            to="/configuracion"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? 'bg-[var(--color-brand-100)] text-[var(--color-brand-700)] font-semibold'
                  : 'text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]'
              }`
            }
          >
            <Settings className="w-[18px] h-[18px]" strokeWidth={2.25} />
            Configuración
          </NavLink>
        )}

        <div className="flex items-center gap-3 px-3 py-2 rounded-lg">
          <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">
              {profile?.nombre} {profile?.apellidos ?? ''}
            </div>
            <div className="text-xs text-[var(--color-text-mute)] capitalize">
              {role}
            </div>
          </div>
          <button
            onClick={() => void signOut()}
            className="p-1.5 rounded-md hover:bg-[var(--color-cream-2)] text-[var(--color-text-mute)] focus-ring"
            aria-label="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

// ── PlanLabel: muestra el plan + countdown si está en trial ──

const PLAN_LABELS: Record<string, string> = {
  trial: 'Prueba',
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

const PlanLabel = ({
  plan,
  trialEndsAt,
}: {
  plan: string;
  trialEndsAt: string | null;
}) => {
  const label = PLAN_LABELS[plan] ?? plan;

  if (plan !== 'trial' || !trialEndsAt) {
    return (
      <div className="text-[10px] text-[var(--color-text-mute)] uppercase tracking-wider">
        {label}
      </div>
    );
  }

  const end = new Date(trialEndsAt).getTime();
  const days = Math.max(0, Math.ceil((end - Date.now()) / 86_400_000));

  // Tonos: verde >7 días, ámbar 3-7, rojo ≤2
  let toneClass = 'text-[var(--color-success)]';
  if (days <= 2) toneClass = 'text-[var(--color-danger)]';
  else if (days <= 7) toneClass = 'text-[var(--color-warning)]';

  return (
    <div className="text-[10px] uppercase tracking-wider flex items-center gap-1 truncate">
      <span className="text-[var(--color-text-mute)]">{label}</span>
      <span className={`font-bold ${toneClass}`}>
        ·{' '}
        {days === 0
          ? 'caduca hoy'
          : days === 1
            ? '1 día'
            : `${days} días`}
      </span>
    </div>
  );
};

export default Sidebar;
