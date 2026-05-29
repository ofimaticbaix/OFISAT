import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';

const ImportarMaquinasModal = lazy(
  () => import('../modules/maquinas/import/ImportarMaquinasModal'),
);
import { useAuthStore } from '../store/authStore';
import { listMaquinas, type MaquinaWithCliente } from '../lib/db/maquinas';
import type { Maquina } from '../types/database';
import MaquinaForm from '../modules/maquinas/MaquinaForm';
import MaquinasTable from '../modules/maquinas/MaquinasTable';
import Toast, { type ToastState } from '../modules/clientes/Toast';
import { useDebouncedValue } from '../modules/clientes/useDebouncedValue';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import ListSkeleton from '../components/ui/ListSkeleton';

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
  const [importOpen, setImportOpen] = useState(false);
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
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
            >
              <Upload className="w-4 h-4" strokeWidth={2.5} />
              Importar
            </button>
          )}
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
        <ErrorState
          title="No se pudieron cargar las máquinas"
          message={error}
          onRetry={() => void fetchData()}
        />
      ) : loading ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title={hasActiveFilter ? 'No hay máquinas que coincidan' : 'Aún no tienes máquinas'}
          description={
            hasActiveFilter
              ? 'Prueba a quitar los filtros para ver todas las máquinas.'
              : 'Registra las máquinas instaladas en tus clientes para llevar su histórico y mantenimiento.'
          }
          action={
            canEdit && !hasActiveFilter
              ? { label: 'Nueva máquina', onClick: () => setFormOpen(true) }
              : null
          }
        />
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

      {importOpen && (
        <Suspense fallback={null}>
          <ImportarMaquinasModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImported={(count) => {
              pushToast('success', `${count} máquina${count === 1 ? '' : 's'} importada${count === 1 ? '' : 's'}.`);
              void fetchData();
            }}
          />
        </Suspense>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Maquinas;
