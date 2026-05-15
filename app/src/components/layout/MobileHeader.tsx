import Logo from '../Logo';
import { useAuthStore } from '../../store/authStore';
import { Bell } from 'lucide-react';

const MobileHeader = () => {
  const profile = useAuthStore((s) => s.profile);
  const initials = `${profile?.nombre?.[0] ?? ''}${profile?.apellidos?.[0] ?? ''}`.toUpperCase() || '?';

  return (
    <header className="md:hidden sticky top-0 z-40 bg-[var(--color-cream)]/95 backdrop-blur-md border-b border-[var(--color-border)] h-14 px-4 flex items-center justify-between">
      <Logo size={28} />
      <div className="flex items-center gap-2">
        <button
          className="w-9 h-9 rounded-full grid place-items-center hover:bg-[var(--color-cream-2)] relative focus-ring"
          aria-label="Notificaciones"
        >
          <Bell className="w-[18px] h-[18px] text-[var(--color-text-soft)]" strokeWidth={2.25} />
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--color-brand-500)]" />
        </button>
        <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
          {initials}
        </div>
      </div>
    </header>
  );
};

export default MobileHeader;
