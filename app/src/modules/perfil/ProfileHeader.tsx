import { Mail } from 'lucide-react';
import { ROLE_LABELS, fullName, initialsOf, roleBadgeClass } from './schemas';
import type { Profile } from '../../types/database';

interface ProfileHeaderProps {
  profile: Profile;
}

const ProfileHeader = ({ profile }: ProfileHeaderProps) => {
  return (
    <section className="relative overflow-hidden rounded-2xl warm-gradient border border-[var(--color-border)] p-6 md:p-8">
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5">
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={fullName(profile.nombre, profile.apellidos)}
            className="w-20 h-20 rounded-2xl object-cover border-2 border-[var(--color-surface)] shadow-sm shrink-0"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-2xl border-2 border-[var(--color-surface)] shadow-sm shrink-0">
            {initialsOf(profile.nombre, profile.apellidos)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)] truncate">
              {fullName(profile.nombre, profile.apellidos)}
            </h1>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${roleBadgeClass(
                profile.role
              )}`}
            >
              {ROLE_LABELS[profile.role]}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-soft)] mt-1.5">
            <Mail className="w-4 h-4 shrink-0" />
            <span className="truncate">{profile.email}</span>
          </div>
        </div>
      </div>

      <div
        className="absolute -right-10 -top-10 w-56 h-56 rounded-full opacity-30 blur-3xl"
        style={{ background: 'radial-gradient(circle, #fdba74 0%, transparent 70%)' }}
        aria-hidden
      />
    </section>
  );
};

export default ProfileHeader;
