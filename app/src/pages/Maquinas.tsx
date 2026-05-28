import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { listMaquinas, type MaquinaWithCliente } from '../lib/db/maquinas';
import type { Maquina } from '../types/database';
import MaquinaForm from '../modules/maquinas/MaquinaForm';
import MaquinasTable from '../modules/maquinas/MaquinasTable';
import Toast, { type ToastState } from '../modules/clientes/Toast';
import { useDebouncedValue } from '../modules/clientes/useDebouncedValue';

const PAGE_SIZE = 50;

const Maquinas = () => {
  const profile = useAuthStore((s) => s.profile);
  const orgId = useAuthStore((s) => s.organization?.id ?? null);
  const userId = profile?.id ?? null;
  const role = profile?.role;
  const canEdit = role === 'admin' || role === 'supervisor' || role === 'oficina';

  const [search, setSearch] = useState('');
  const [mantenimientoOnly, setMantenimientoOnly] = useState(false);
  const [page, setPage] = useState(0);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, mantenimientoOnly]);

  const [rows, setRows] = useState<MaquinaWithCliente[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Maquina | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const pushToast = useCallback(
    (tone: ToastState['tone'], message: string, durationMs?: number) => {
      setToast({ id: Date.now(), tone, message, durationMs });
    },
    [],
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { rows: data, total: count } = await listMaquinas({
        search: debouncedSearch || undefined,
        conMantenimiento: mantenimientoOnly ? true : undefined,
        archivado: false,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setRows(data);
      setTotal(count);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar máquinas.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, mantenimientoOnly, page]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSaved = useCallback(
    (m: Maquina, mode: 'create' | 'update') => {
      pushToast('success', mode === 'create' ? 'Máquina creada.' : 'Máquina actualizada.');
      void fetchData();
      void m;
    },
    [pushToast, fetchData],
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const showingFrom = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const showingTo = useMemo(
    () => Math.min(total, (page + 1) * PAGE_SIZE),
    [page, total],
  );
  const hasActiveFilter = !!debouncedSearch || mantenimientoOnly;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
            Equipos instalados
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)] mt-1">Máquinas</h1>
          <p className="text-sm text-[var(--color-text-soft)] mt-1">
            {loading
              ? 'Cargando máquinas…'
              : `${total} máquina${total === 1 ? '' : 's'}${mantenimientoOnly ? ' con mantenimiento' : ''}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchData()}
            className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] transition-colors text-sm font-semibold focus-ring"
            aria-label="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Recargar</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditTarget(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Nueva máquina
            </button>
          )}
        </div>
      </header>

      {/* Filtros */}
      <section className="card p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por marca, modelo, nº serie o ubicación…"
            className="w-full rounded-xl border border-[var(--color-border-2)] hover:border-[var(--color-brand-400)] bg-[var(--color-surface)] pl-9 pr-3 py-2.5 text-sm focus-ring"
          />
        </div>
        <label className="inline-flex items-center gap-2 select-none cursor-pointer px-3 py-2 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:border-[var(--color-brand-400)] focus-within:ring-4 focus-within:ring-[var(--color-brand-100)]">
          <input
            type="checkbox"
            checked={mantenimientoOnly}
            onChange={(e) => setMantenimientoOnly(e.target.checked)}
            className="w-4 h-4 accent-[var(--color-brand-500)]"
          />
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-brand-700)]" />
          <span className="text-sm font-semibold text-[var(--color-text)]">
            Sólo mantenimiento
          </span>
        </label>
      </section>

      {/* Contenido */}
      {error ? (
        <ErrorState message={error} onRetry={() => void fetchData()} />
      ) : loading ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState filtered={hasActiveFilter} canCreate={canEdit} onCreate={() => setFormOpen(true)} />
      ) : (
        <>
          <MaquinasTable
            rows={rows}
            canEdit={canEdit}
            onEdit={(m) => {
              setEditTarget(m);
              setFormOpen(true);
            }}
          />

          {total > PAGE_SIZE && (
            <nav className="flex items-center justify-between gap-2 text-sm" aria-label="Paginación">
              <p className="text-[var(--color-text-soft)]">
                Mostrando <span className="font-semibold text-[var(--color-text)]">{showingFrom}</span>
                {'–'}
                <span className="font-semibold text-[var(--color-text)]">{showingTo}</span>
                {' de '}
                <span className="font-semibold text-[var(--color-text)]">{total}</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <span className="text-[var(--color-text-soft)]">
                  Página <span className="font-semibold text-[var(--color-text)]">{page + 1}</span> de{' '}
                  <span className="font-semibold text-[var(--color-text)]">{totalPages}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-50"
                >
                  Siguiente
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      <MaquinaForm
        open={formOpen}
        target={editTarget}
        orgId={orgId}
        userId={userId}
        onClose={() => {
          setFormOpen(false);
          setEditTarget(null);
        }}
        onSaved={handleSaved}
        onError={(msg) => pushToast('error', msg)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

const EmptyState = ({
  filtered,
  canCreate,
  onCreate,
}: {
  filtered: boolean;
  canCreate: boolean;
  onCreate: () => void;
}) => (
  <div className="card text-center py-16 px-6">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-brand-50)] text-[var(--color-brand-600)] grid place-items-center mb-4">
      <Cpu className="w-6 h-6" />
    </div>
    <h3 className="font-bold text-lg">
      {filtered ? 'No hay máquinas que coincidan' : 'Aún no tienes máquinas'}
    </h3>
    <p className="text-sm text-[var(--color-text-soft)] max-w-md mx-auto mt-1">
      {filtered
        ? 'Prueba a quitar los filtros para ver todas las máquinas.'
        : 'Registra las máquinas instaladas en tus clientes para llevar su histórico y mantenimiento.'}
    </p>
    {canCreate && !filtered && (
      <button
        type="button"
        onClick={onCreate}
        className="mt-5 inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 focus-ring"
      >
        <Plus className="w-4 h-4" strokeWidth={2.5} />
        Nueva máquina
      </button>
    )}
  </div>
);

const ListSkeleton = () => (
  <div className="space-y-3" aria-busy="true">
    <div className="hidden md:block card overflow-hidden">
      <div className="bg-[var(--color-cream-2)]/70 h-11" />
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="border-t border-[var(--color-border)] px-4 py-4 flex items-center gap-4 animate-pulse"
        >
          <div className="h-4 w-48 bg-[var(--color-cream-3)] rounded" />
          <div className="h-4 w-24 bg-[var(--color-cream-2)] rounded" />
          <div className="h-4 w-32 bg-[var(--color-cream-2)] rounded" />
          <div className="h-4 w-28 bg-[var(--color-cream-2)] rounded" />
        </div>
      ))}
    </div>
  </div>
);

const ErrorState = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="card p-8 text-center space-y-4">
    <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
      <AlertCircle className="w-6 h-6" strokeWidth={2.25} />
    </div>
    <div>
      <h3 className="font-bold">No se pudieron cargar las máquinas</h3>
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

export default Maquinas;
