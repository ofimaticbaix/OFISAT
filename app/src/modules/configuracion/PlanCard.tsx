import { Sparkles, Clock, ArrowUpRight } from 'lucide-react';
import { PLAN_LABELS, planBadgeClass, daysUntil } from './schemas';
import type { Organization } from '../../types/database';

interface PlanCardProps {
  organization: Organization;
  onUpgradeClick: () => void;
}

const PlanCard = ({ organization, onUpgradeClick }: PlanCardProps) => {
  const days = organization.plan === 'trial' ? daysUntil(organization.trial_ends_at) : null;

  const trialLabel = (): string => {
    if (organization.plan !== 'trial') return '';
    if (organization.trial_ends_at === null) return 'Prueba gratuita';
    if (days === null) return 'Prueba gratuita';
    if (days === 0) return 'La prueba caduca hoy';
    if (days === 1) return 'Queda 1 día de prueba';
    return `Quedan ${days} días de prueba`;
  };

  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-purple-soft)] text-[var(--color-purple)] grid place-items-center shrink-0">
          <Sparkles className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Información del plan</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Estado de tu suscripción a OFISAT.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 card-soft">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`text-xs font-semibold px-3 py-1 rounded-full whitespace-nowrap ${planBadgeClass(
              organization.plan
            )}`}
          >
            {PLAN_LABELS[organization.plan]}
          </span>
          {organization.plan === 'trial' ? (
            <div className="flex items-center gap-1.5 text-sm text-[var(--color-text-soft)] min-w-0">
              <Clock className="w-4 h-4 shrink-0" />
              <span className="truncate">{trialLabel()}</span>
            </div>
          ) : (
            <span className="text-sm text-[var(--color-text-soft)] truncate">
              Plan activo
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onUpgradeClick}
          className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border-2)] font-semibold px-4 py-2 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring text-sm whitespace-nowrap"
        >
          Actualizar plan
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-[var(--color-text-mute)] mt-4">
        La actualización de plan estará disponible próximamente.
      </p>
    </section>
  );
};

export default PlanCard;
