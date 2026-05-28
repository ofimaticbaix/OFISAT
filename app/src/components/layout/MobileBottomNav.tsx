import { NavLink } from 'react-router-dom';
import { ClipboardList, Calendar, Home, User } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const items = [
  { to: '/dashboard', label: 'Inicio', icon: Home, roles: ['admin', 'supervisor', 'oficina'] },
  { to: '/mi-agenda', label: 'Agenda', icon: Calendar, roles: ['tecnico'] },
  { to: '/avisos', label: 'Avisos', icon: ClipboardList, roles: ['admin', 'supervisor', 'oficina', 'tecnico'] },
  { to: '/dispatch', label: 'Planificación', icon: Calendar, roles: ['admin', 'supervisor'] },
  { to: '/perfil', label: 'Perfil', icon: User, roles: ['admin', 'supervisor', 'oficina', 'tecnico'] },
] as const;

const MobileBottomNav = () => {
  const role = useAuthStore((s) => s.profile?.role ?? 'tecnico');
  const visible = items.filter((i) => (i.roles as readonly string[]).includes(role));

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[var(--color-border)] bg-[var(--color-cream)]/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid" style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}>
        {visible.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-3 min-h-[56px] text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-[var(--color-brand-700)]'
                  : 'text-[var(--color-text-mute)] hover:text-[var(--color-text-soft)]'
              }`
            }
            aria-label={label}
          >
            {({ isActive }) => (
              <>
                <div
                  className={`p-2.5 rounded-lg transition-all ${
                    isActive ? 'bg-[var(--color-brand-100)]' : ''
                  }`}
                >
                  <Icon className="w-[20px] h-[20px]" strokeWidth={2.25} />
                </div>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
