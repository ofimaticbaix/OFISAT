import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { listProfiles, updateProfile } from '../../lib/db/tecnicos';
import type { Profile, Role } from '../../types/database';
import { ROLE_LABELS, ROLE_ORDER } from './schemas';
import { useDebouncedValue } from './useDebouncedValue';
import { TecnicoCard, TecnicoRow } from './TecnicoCard';
import EditProfileModal from './EditProfileModal';
import InviteModal from './InviteModal';
import Toast, { type ToastState } from './Toast';

type ActivoFilter = 'activos' | 'inactivos' | 'todos';
type RoleFilter = Role | 'all';

const TecnicosList = () => {
  // ── Auth context ──────────────────────────────────────────────
  const profile = useAuthStore((s) => s.profile);
  const orgId = useAuthStore((s) => s.organization?.id ?? null);
  const currentUserId = profile?.id ?? null;
  const isAdmin = profile?.role === 'admin';
  const isSupervisor = profile?.role === 'supervisor';
  const canInvite = isAdmin || isSupervisor;

  // ── Filtros ───────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [activoFilter, setActivoFilter] = useState<ActivoFilter>('activos');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  // ── Datos ─────────────────────────────────────────────────────
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // ── Modales ───────────────────────────────────────────────────
  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const pushToast = useCallback(
    (tone: ToastState['tone'], message: string, durationMs?: number) => {
      setToast({ id: Date.now(), tone, message, durationMs });
    },
    [],
  );

  // ── Fetch ─────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const activo =
        activoFilter === 'activos' ? true : activoFilter === 'inactivos' ? false : undefined;
      const data = await listProfiles({
        search: debouncedSearch || undefined,
        role: roleFilter,
        activo,
      });
      setProfiles(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error desconocido al cargar el equipo.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, activoFilter]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ── Acciones ──────────────────────────────────────────────────
  const handleSaved = useCallback(
    (updated: Profile) => {
      setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      pushToast('success', 'Cambios guardados correctamente.');
    },
    [pushToast],
  );

  const handleToggleActivo = useCallback(
    async (p: Profile) => {
      if (p.id === currentUserId) {
        pushToast('error', 'No puedes desactivar tu propia cuenta.');
        return;
      }
      setTogglingId(p.id);
      try {
        const updated = await updateProfile(p.id, { activo: !p.activo });
        setProfiles((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
        pushToast(
          'success',
          updated.activo ? `${updated.nombre} se ha reactivado.` : `${updated.nombre} se ha desactivado.`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo cambiar el estado.';
        pushToast('error', message);
      } finally {
        setTogglingId(null);
      }
    },
    [currentUserId, pushToast],
  );

  // ── Render ────────────────────────────────────────────────────
  const visible = profiles;
  const totalActivos = useMemo(() => visible.filter((p) => p.activo).length, [visible]);
  const hasActiveFilter =
    !!debouncedSearch || roleFilter !== 'all' || activoFilter !== 'activos';

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
            Equipo
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)] mt-1">
            Técnicos y personal
          </h1>
          <p className="text-sm text-[var(--color-text-soft)] mt-1">
            {loading
              ? 'Cargando miembros…'
              : `${visible.length} miembro${visible.length === 1 ? '' : 's'}${
                  activoFilter === 'todos' ? ` · ${totalActivos} activo${totalActivos === 1 ? '' : 's'}` : ''
                }`}
          </p>
        </div>
        {canInvite ? (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
          >
            <UserPlus className="w-4 h-4" strokeWidth={2.5} />
            Invitar miembro
          </button>
        ) : null}
      </header>

      {/* Filtros */}
      <section className="card p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, apellidos o email…"
            aria-label="Buscar miembros"
            className="w-full rounded-xl border border-[var(--color-border-2)] hover:border-[var(--color-brand-400)] bg-[var(--color-surface)] pl-9 pr-3 py-2.5 text-sm focus-ring"
          />
        </div>

        <div className="grid grid-cols-2 md:flex md:items-center gap-3">
          <label className="text-sm">
            <span className="sr-only">Filtrar por rol</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              className="w-full md:w-44 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] px-3 py-2.5 text-sm focus-ring hover:border-[var(--color-brand-400)]"
            >
              <option value="all">Todos los roles</option>
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>

          <div
            role="tablist"
            aria-label="Filtrar por estado"
            className="inline-flex p-1 rounded-xl bg-[var(--color-cream-2)] border border-[var(--color-border)] text-xs font-semibold"
          >
            <SegmentBtn
              active={activoFilter === 'activos'}
              onClick={() => setActivoFilter('activos')}
              label="Activos"
            />
            <SegmentBtn
              active={activoFilter === 'inactivos'}
              onClick={() => setActivoFilter('inactivos')}
              label="Inactivos"
            />
            <SegmentBtn
              active={activoFilter === 'todos'}
              onClick={() => setActivoFilter('todos')}
              label="Todos"
            />
          </div>
        </div>
      </section>

      {/* Estados */}
      {error ? (
        <ErrorState message={error} onRetry={() => void fetchData()} />
      ) : loading ? (
        <ListSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          filtered={hasActiveFilter}
          onInvite={canInvite ? () => setInviteOpen(true) : undefined}
          onClearFilters={() => {
            setSearch('');
            setRoleFilter('all');
            setActivoFilter('activos');
          }}
        />
      ) : (
        <>
          {/* Mobile: cards */}
          <ul className="md:hidden grid gap-3">
            {visible.map((p) => (
              <TecnicoCard
                key={p.id}
                profile={p}
                isAdmin={isAdmin}
                isSelf={p.id === currentUserId}
                toggling={togglingId === p.id}
                onEdit={setEditTarget}
                onToggleActivo={handleToggleActivo}
              />
            ))}
          </ul>

          {/* Desktop: tabla */}
          <div className="hidden md:block card overflow-hidden">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[var(--color-cream-2)]/70">
                  <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
                    Miembro
                  </th>
                  <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
                    Rol
                  </th>
                  <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
                    Teléfono
                  </th>
                  <th className="py-3 px-4 text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)] text-right">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <TecnicoRow
                    key={p.id}
                    profile={p}
                    isAdmin={isAdmin}
                    isSelf={p.id === currentUserId}
                    toggling={togglingId === p.id}
                    onEdit={setEditTarget}
                    onToggleActivo={handleToggleActivo}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modales */}
      <EditProfileModal
        open={!!editTarget}
        target={editTarget}
        isAdmin={isAdmin}
        currentUserId={currentUserId}
        onClose={() => setEditTarget(null)}
        onSaved={handleSaved}
        onError={(msg) => pushToast('error', msg)}
      />

      <InviteModal
        open={inviteOpen}
        orgId={orgId}
        onClose={() => setInviteOpen(false)}
        onSubmitted={() =>
          pushToast(
            'info',
            'Funcionalidad de invitación por email en preparación. Sigue los pasos del modal para crear la cuenta manualmente.',
            6000,
          )
        }
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

// ── Subcomponentes locales ───────────────────────────────────────

interface SegmentBtnProps {
  active: boolean;
  onClick: () => void;
  label: string;
}

const SegmentBtn = ({ active, onClick, label }: SegmentBtnProps) => (
  <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={`px-3 py-1.5 rounded-lg transition-colors focus-ring ${
      active
        ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
        : 'text-[var(--color-text-soft)] hover:text-[var(--color-text)]'
    }`}
  >
    {label}
  </button>
);

const ListSkeleton = () => (
  <div className="space-y-3" aria-busy="true" aria-label="Cargando equipo">
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="card p-4 flex items-center gap-3 animate-pulse">
        <div className="w-11 h-11 rounded-full bg-[var(--color-cream-3)]" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-48 bg-[var(--color-cream-3)] rounded" />
          <div className="h-3 w-32 bg-[var(--color-cream-2)] rounded" />
        </div>
        <div className="h-6 w-20 bg-[var(--color-cream-3)] rounded-full" />
      </div>
    ))}
  </div>
);

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

const ErrorState = ({ message, onRetry }: ErrorStateProps) => (
  <div className="card p-8 text-center space-y-4">
    <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
      <AlertCircle className="w-6 h-6" strokeWidth={2.25} />
    </div>
    <div>
      <h3 className="font-bold">No se pudo cargar el equipo</h3>
      <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto break-words">
        {message}
      </p>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
    >
      <RefreshCw className="w-4 h-4" strokeWidth={2.5} />
      Reintentar
    </button>
  </div>
);

interface EmptyStateProps {
  filtered: boolean;
  onInvite?: () => void;
  onClearFilters: () => void;
}

const EmptyState = ({ filtered, onInvite, onClearFilters }: EmptyStateProps) => (
  <div className="card p-10 text-center space-y-4">
    <div className="mx-auto w-14 h-14 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center">
      <Users className="w-7 h-7" strokeWidth={2} />
    </div>
    <div>
      <h3 className="font-bold text-lg">
        {filtered ? 'Sin resultados' : 'Aún no hay miembros'}
      </h3>
      <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto">
        {filtered
          ? 'Prueba a cambiar los filtros o el término de búsqueda.'
          : 'Invita a tu primer compañero para empezar a asignar avisos.'}
      </p>
    </div>
    <div className="flex items-center justify-center gap-2">
      {filtered ? (
        <button
          type="button"
          onClick={onClearFilters}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
        >
          Limpiar filtros
        </button>
      ) : null}
      {onInvite ? (
        <button
          type="button"
          onClick={onInvite}
          className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
        >
          <UserPlus className="w-4 h-4" strokeWidth={2.5} />
          Invitar miembro
        </button>
      ) : null}
    </div>
  </div>
);

export default TecnicosList;
