import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';

const ImportarClientesModal = lazy(
  () => import('../modules/clientes/import/ImportarClientesModal'),
);
import { useAuthStore } from '../store/authStore';
import { archiveCliente, listClientes } from '../lib/db/clientes';
import type { Cliente } from '../types/database';
import ClienteForm from '../modules/clientes/ClienteForm';
import ClientesEmpty from '../modules/clientes/ClientesEmpty';
import ClientesTable from '../modules/clientes/ClientesTable';
import Toast, { type ToastState } from '../modules/clientes/Toast';
import { useDebouncedValue } from '../modules/clientes/useDebouncedValue';

const PAGE_SIZE = 50;

const Clientes = () => {
  const navigate = useNavigate();

  // ── Auth context ──────────────────────────────────────────────
  const profile = useAuthStore((s) => s.profile);
  const orgId = useAuthStore((s) => s.organization?.id ?? null);
  const userId = profile?.id ?? null;
  const role = profile?.role;
  const canEdit = role === 'admin' || role === 'supervisor' || role === 'oficina';
  const canCreate = canEdit;

  // ── Filtros / paginación ──────────────────────────────────────
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(0);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  // Resetear paginación al cambiar filtros
  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, showArchived]);

  // ── Datos ─────────────────────────────────────────────────────
  const [rows, setRows] = useState<Cliente[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // ── Modal / toast ─────────────────────────────────────────────
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Cliente | null>(null);
  const [importOpen, setImportOpen] = useState(false);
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
      const { rows: data, total: count } = await listClientes({
        search: debouncedSearch || undefined,
        archivado: showArchived ? undefined : false,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setRows(data);
      setTotal(count);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al cargar clientes.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, showArchived, page]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ── Acciones ──────────────────────────────────────────────────
  const handleOpenCreate = useCallback(() => {
    setEditTarget(null);
    setFormOpen(true);
  }, []);

  const handleOpenEdit = useCallback((cliente: Cliente) => {
    setEditTarget(cliente);
    setFormOpen(true);
  }, []);

  const handleCloseForm = useCallback(() => {
    setFormOpen(false);
    setEditTarget(null);
  }, []);

  const handleSaved = useCallback(
    (cliente: Cliente, mode: 'create' | 'update') => {
      if (mode === 'create') {
        pushToast('success', `Cliente "${cliente.razon_social}" creado.`);
        void fetchData();
      } else {
        pushToast('success', 'Cliente actualizado.');
        setRows((prev) => prev.map((r) => (r.id === cliente.id ? cliente : r)));
      }
    },
    [pushToast, fetchData],
  );

  const handleToggleArchivado = useCallback(
    async (cliente: Cliente) => {
      setTogglingId(cliente.id);
      try {
        await archiveCliente(cliente.id, !cliente.archivado);
        pushToast(
          'success',
          cliente.archivado
            ? `"${cliente.razon_social}" desarchivado.`
            : `"${cliente.razon_social}" archivado.`,
        );
        void fetchData();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'No se pudo cambiar el estado.';
        pushToast('error', message);
      } finally {
        setTogglingId(null);
      }
    },
    [pushToast, fetchData],
  );

  // ── Cálculos de paginación ────────────────────────────────────
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasActiveFilter = !!debouncedSearch || showArchived;
  const showingFrom = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const showingTo = useMemo(
    () => Math.min(total, (page + 1) * PAGE_SIZE),
    [page, total],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
            Cartera
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)] mt-1">
            Clientes
          </h1>
          <p className="text-sm text-[var(--color-text-soft)] mt-1">
            {loading
              ? 'Cargando clientes…'
              : `${total} cliente${total === 1 ? '' : 's'}${
                  showArchived ? ' (incluye archivados)' : ''
                }`}
          </p>
        </div>
        {canCreate ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
            >
              <Upload className="w-4 h-4" strokeWidth={2.5} />
              Importar
            </button>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Nuevo cliente
            </button>
          </div>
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
            placeholder="Buscar por razón social o CIF…"
            aria-label="Buscar clientes"
            className="w-full rounded-xl border border-[var(--color-border-2)] hover:border-[var(--color-brand-400)] bg-[var(--color-surface)] pl-9 pr-3 py-2.5 text-sm focus-ring"
          />
        </div>

        <label className="inline-flex items-center gap-2 select-none cursor-pointer px-3 py-2 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:border-[var(--color-brand-400)] focus-within:ring-4 focus-within:ring-[var(--color-brand-100)]">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="w-4 h-4 accent-[var(--color-brand-500)]"
          />
          <span className="text-sm font-semibold text-[var(--color-text)]">
            Mostrar archivados
          </span>
        </label>
      </section>

      {/* Estados */}
      {error ? (
        <ErrorState message={error} onRetry={() => void fetchData()} />
      ) : loading ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <ClientesEmpty
          filtered={hasActiveFilter}
          canCreate={canCreate}
          onCreate={handleOpenCreate}
          onClearFilters={() => {
            setSearch('');
            setShowArchived(false);
          }}
        />
      ) : (
        <>
          <ClientesTable
            rows={rows}
            canEdit={canEdit}
            onRowClick={(id) => navigate(`/clientes/${id}`)}
            onEdit={handleOpenEdit}
            onToggleArchivado={handleToggleArchivado}
            togglingId={togglingId}
          />

          {/* Paginación */}
          {total > PAGE_SIZE ? (
            <nav
              className="flex items-center justify-between gap-2 text-sm"
              aria-label="Paginación"
            >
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
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <span className="text-[var(--color-text-soft)]">
                  Página{' '}
                  <span className="font-semibold text-[var(--color-text)]">{page + 1}</span>{' '}
                  de <span className="font-semibold text-[var(--color-text)]">{totalPages}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  Siguiente
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </nav>
          ) : null}
        </>
      )}

      {/* Modal de creación/edición */}
      <ClienteForm
        open={formOpen}
        target={editTarget}
        orgId={orgId}
        userId={userId}
        onClose={handleCloseForm}
        onSaved={handleSaved}
        onError={(msg) => pushToast('error', msg)}
      />

      {/* Modal de importación (lazy-loaded) */}
      {importOpen && (
        <Suspense fallback={null}>
          <ImportarClientesModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImported={(count) => {
              pushToast('success', `${count} cliente${count === 1 ? '' : 's'} importado${count === 1 ? '' : 's'}.`);
              void fetchData();
            }}
          />
        </Suspense>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

// ── Subcomponentes locales ───────────────────────────────────────

const ListSkeleton = () => (
  <div className="space-y-3" aria-busy="true" aria-label="Cargando clientes">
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
          <div className="flex-1" />
          <div className="h-4 w-6 bg-[var(--color-cream-2)] rounded" />
        </div>
      ))}
    </div>
    <div className="md:hidden space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="card p-4 animate-pulse">
          <div className="h-4 w-40 bg-[var(--color-cream-3)] rounded" />
          <div className="h-3 w-24 bg-[var(--color-cream-2)] rounded mt-2" />
          <div className="space-y-1.5 mt-3">
            <div className="h-3 w-32 bg-[var(--color-cream-2)] rounded" />
            <div className="h-3 w-28 bg-[var(--color-cream-2)] rounded" />
          </div>
        </div>
      ))}
    </div>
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
      <h3 className="font-bold">No se pudieron cargar los clientes</h3>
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

export default Clientes;
