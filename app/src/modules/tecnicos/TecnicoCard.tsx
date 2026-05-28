import { Pencil, Phone, Power, PowerOff } from 'lucide-react';
import { ROLE_LABELS, fullName, initialsOf, roleBadgeClass } from './schemas';
import type { Profile } from '../../types/database';

interface BaseProps {
  profile: Profile;
  isAdmin: boolean;
  isSelf: boolean;
  toggling: boolean;
  onEdit: (p: Profile) => void;
  onToggleActivo: (p: Profile) => void;
}

// ── Card (mobile) ────────────────────────────────────────────────

export const TecnicoCard = ({
  profile,
  isAdmin,
  isSelf,
  toggling,
  onEdit,
  onToggleActivo,
}: BaseProps) => {
  return (
    <li className="card p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Avatar profile={profile} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-sm truncate">{fullName(profile.nombre, profile.apellidos)}</h3>
            <StatusDot activo={profile.activo} />
          </div>
          <p className="text-xs text-[var(--color-text-mute)] truncate">{profile.email}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${roleBadgeClass(profile.role)}`}>
              {ROLE_LABELS[profile.role]}
            </span>
            {profile.telefono ? (
              <a
                href={`tel:${profile.telefono}`}
                className="inline-flex items-center gap-1 text-xs text-[var(--color-text-soft)] hover:text-[var(--color-brand-700)] focus-ring rounded"
              >
                <Phone className="w-3 h-3" strokeWidth={2.5} />
                {profile.telefono}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {isAdmin ? (
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => onEdit(profile)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] hover:bg-[var(--color-cream-2)] focus-ring"
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={2.5} />
            Editar
          </button>
          <ToggleActivoButton
            profile={profile}
            isSelf={isSelf}
            toggling={toggling}
            onClick={() => onToggleActivo(profile)}
          />
        </div>
      ) : null}
    </li>
  );
};

// ── Row (table, md+) ─────────────────────────────────────────────

export const TecnicoRow = ({
  profile,
  isAdmin,
  isSelf,
  toggling,
  onEdit,
  onToggleActivo,
}: BaseProps) => {
  return (
    <tr className="border-t border-[var(--color-border)] hover:bg-[var(--color-cream-2)]/60 transition-colors">
      <td className="py-3 px-4">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar profile={profile} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm truncate">
                {fullName(profile.nombre, profile.apellidos)}
              </span>
              <StatusDot activo={profile.activo} />
            </div>
            <div className="text-xs text-[var(--color-text-mute)] truncate">{profile.email}</div>
          </div>
        </div>
      </td>
      <td className="py-3 px-4">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${roleBadgeClass(profile.role)}`}>
          {ROLE_LABELS[profile.role]}
        </span>
      </td>
      <td className="py-3 px-4 text-sm text-[var(--color-text-soft)] whitespace-nowrap">
        {profile.telefono ? (
          <a
            href={`tel:${profile.telefono}`}
            className="inline-flex items-center gap-1 hover:text-[var(--color-brand-700)] focus-ring rounded"
          >
            <Phone className="w-3.5 h-3.5" strokeWidth={2.5} />
            {profile.telefono}
          </a>
        ) : (
          <span className="text-[var(--color-text-mute)]">—</span>
        )}
      </td>
      <td className="py-3 px-4 text-right">
        {isAdmin ? (
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(profile)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] hover:bg-[var(--color-surface)] focus-ring"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={2.5} />
              Editar
            </button>
            <ToggleActivoButton
              profile={profile}
              isSelf={isSelf}
              toggling={toggling}
              onClick={() => onToggleActivo(profile)}
            />
          </div>
        ) : (
          <span className="text-xs text-[var(--color-text-mute)]">—</span>
        )}
      </td>
    </tr>
  );
};

// ── Sub-componentes ──────────────────────────────────────────────

const Avatar = ({ profile }: { profile: Profile }) => (
  <div
    className="w-11 h-11 shrink-0 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm"
    aria-hidden
  >
    {initialsOf(profile.nombre, profile.apellidos)}
  </div>
);

const StatusDot = ({ activo }: { activo: boolean }) => (
  <span
    className={`inline-block w-2 h-2 rounded-full shrink-0 ${
      activo ? 'bg-[var(--color-success)]' : 'bg-[var(--color-text-mute)]'
    }`}
    title={activo ? 'Activo' : 'Inactivo'}
    aria-label={activo ? 'Activo' : 'Inactivo'}
  />
);

interface ToggleProps {
  profile: Profile;
  isSelf: boolean;
  toggling: boolean;
  onClick: () => void;
}

const ToggleActivoButton = ({ profile, isSelf, toggling, onClick }: ToggleProps) => {
  const willDeactivate = profile.activo;
  const disabled = isSelf || toggling;
  const title = isSelf
    ? 'No puedes desactivar tu propia cuenta'
    : willDeactivate
      ? 'Desactivar miembro'
      : 'Reactivar miembro';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg focus-ring transition-colors ${
        willDeactivate
          ? 'border border-[var(--color-danger)]/30 text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]'
          : 'border border-[var(--color-success)]/30 text-[var(--color-success)] hover:bg-[var(--color-success-soft)]'
      } disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent`}
    >
      {willDeactivate ? (
        <PowerOff className="w-3.5 h-3.5" strokeWidth={2.5} />
      ) : (
        <Power className="w-3.5 h-3.5" strokeWidth={2.5} />
      )}
      {willDeactivate ? 'Desactivar' : 'Activar'}
    </button>
  );
};

export default TecnicoCard;
