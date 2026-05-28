import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import type { Profile } from '../../types/database';

interface SessionCardProps {
  profile: Profile;
  onError: (message: string) => void;
}

const SessionCard = ({ profile, onError }: SessionCardProps) => {
  const navigate = useNavigate();
  const signOut = useAuthStore((s) => s.signOut);
  const [submitting, setSubmitting] = useState(false);

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo cerrar la sesión.';
      onError(message);
      setSubmitting(false);
    }
  };

  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-cream-3)] text-[var(--color-text-soft)] grid place-items-center shrink-0">
          <ShieldCheck className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Sesión</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Tu identidad y opciones de sesión.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <span className="block text-sm font-semibold mb-1.5">Email</span>
          <div className="flex items-center gap-2 px-4 py-3 border-2 border-stone-300 rounded-xl bg-[var(--color-cream-2)] text-[var(--color-text-soft)] shadow-sm">
            <Mail className="w-4 h-4 shrink-0" />
            <span className="truncate text-sm">{profile.email}</span>
          </div>
          <p className="text-xs text-[var(--color-text-mute)] mt-1.5">
            El email de acceso no se puede modificar desde esta pantalla.
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[var(--color-danger)]/20 bg-[var(--color-danger-soft)]/40">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--color-text)]">
              Cerrar sesión
            </div>
            <div className="text-xs text-[var(--color-text-soft)] mt-0.5">
              Saldrás de OFISAT en este dispositivo.
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={submitting}
            className="inline-flex items-center gap-2 bg-[var(--color-danger)] text-white font-semibold px-4 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60 whitespace-nowrap"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" strokeWidth={2.25} />
            )}
            Cerrar sesión
          </button>
        </div>
      </div>
    </section>
  );
};

export default SessionCard;
