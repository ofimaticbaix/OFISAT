import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, ClipboardList, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import {
  listAvisos,
  type AvisoWithRelations,
} from '../lib/db/avisos';
import { listTecnicos } from '../lib/db/tecnicos';
import type { Profile } from '../types/database';
import AvisoFiltros, {
  emptyFiltros,
  type AvisoFiltrosValue,
} from '../modules/avisos/AvisoFiltros';
import AvisoForm from '../modules/avisos/AvisoForm';
import EstadoBadge from '../modules/avisos/EstadoBadge';
import PrioridadBadge from '../modules/avisos/PrioridadBadge';

const PAGE_SIZE = 50;

const fmtFecha = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Avisos = () => {
  const navigate = useNavigate();
  const [filtros, setFiltros] = useState<AvisoFiltrosValue>(emptyFiltros);
  const [tecnicos, setTecnicos] = useState<Profile[]>([]);
  const [rows, setRows] = useState<AvisoWithRelations[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // Debounce búsqueda
  const [debouncedSearch, setDebouncedSearch] = useState(filtros.search);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filtros.search), 250);
    return () => clearTimeout(t);
  }, [filtros.search]);

  // Reset page when filters change
  useEffect(() => {
    setPage(0);
  }, [
    filtros.estado,
    filtros.prioridad,
    filtros.tecnicoId,
    filtros.clienteId,
    filtros.desde,
    filtros.hasta,
    debouncedSearch,
  ]);

  // Load tecnicos once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listTecnicos();
        if (!cancelled) setTecnicos(list);
      } catch {
        if (!cancelled) setTecnicos([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { rows: r, total: t } = await listAvisos({
        estado: filtros.estado,
        prioridad: filtros.prioridad,
        tecnicoId: filtros.tecnicoId,
        clienteId: filtros.clienteId ?? undefined,
        desde: filtros.desde ?? undefined,
        hasta: filtros.hasta ?? undefined,
        search: debouncedSearch || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setRows(r);
      setTotal(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar avisos');
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [
    filtros.estado,
    filtros.prioridad,
    filtros.tecnicoId,
    filtros.clienteId,
    filtros.desde,
    filtros.hasta,
    debouncedSearch,
    page,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = useMemo(
    () => (total === 0 ? 1 : Math.ceil(total / PAGE_SIZE)),
    [total]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Avisos</h1>
          <p className="text-sm text-[var(--color-text-soft)] mt-1">
            {loading ? 'Cargando…' : `${total} ${total === 1 ? 'aviso' : 'avisos'}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] transition-colors text-sm font-semibold focus-ring"
            aria-label="Recargar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Recargar</span>
          </button>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            Nuevo aviso
          </button>
        </div>
      </header>

      <AvisoFiltros value={filtros} tecnicos={tecnicos} onChange={setFiltros} />

      {error && (
        <ErrorState
          title="No se pudieron cargar los avisos"
          message={error}
          onRetry={() => void load()}
        />
      )}

      {/* Desktop table */}
      <div className="hidden md:block card overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
            <tr className="text-left text-xs uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">
              <th className="px-4 py-3">Nº</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Descripción</th>
              <th className="px-4 py-3">Técnico</th>
              <th className="px-4 py-3">Prioridad</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Fecha prevista</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 && (
              <SkeletonRows cols={7} rows={6} />
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <EmptyState
                    icon={ClipboardList}
                    title="Sin avisos por aquí"
                    description="Cuando crees tu primer aviso aparecerá listado en esta tabla. Usa el botón «Nuevo aviso» arriba para empezar."
                    action={{ label: 'Nuevo aviso', onClick: () => setFormOpen(true) }}
                    wrap={false}
                  />
                </td>
              </tr>
            )}
            {rows.map((a) => (
              <tr
                key={a.id}
                onClick={() => navigate(`/avisos/${a.id}`)}
                className="border-b border-[var(--color-border)] last:border-0 cursor-pointer hover:bg-[var(--color-cream-2)] transition-colors"
              >
                <td className="px-4 py-3 font-mono text-xs font-semibold text-[var(--color-text-soft)] whitespace-nowrap">
                  {a.serie}-{a.numero}
                </td>
                <td className="px-4 py-3 max-w-[200px]">
                  <div className="font-semibold truncate">{a.cliente?.razon_social ?? '—'}</div>
                  {a.cliente?.cif && (
                    <div className="text-xs text-[var(--color-text-mute)] font-mono truncate">{a.cliente.cif}</div>
                  )}
                </td>
                <td className="px-4 py-3 max-w-[280px]">
                  <div className="truncate text-[var(--color-text-soft)]">{a.descripcion}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {a.tecnico_principal ? (
                    <span className="text-[var(--color-text)]">
                      {a.tecnico_principal.nombre}
                      {a.tecnico_principal.apellidos ? ` ${a.tecnico_principal.apellidos}` : ''}
                    </span>
                  ) : (
                    <span className="text-[var(--color-text-mute)]">Sin asignar</span>
                  )}
                </td>
                <td className="px-4 py-3"><PrioridadBadge prioridad={a.prioridad} /></td>
                <td className="px-4 py-3"><EstadoBadge estado={a.estado} /></td>
                <td className="px-4 py-3 whitespace-nowrap text-[var(--color-text-soft)] text-sm">{fmtFecha(a.fecha_prevista)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {loading && rows.length === 0 && <SkeletonCards />}
        {!loading && rows.length === 0 && (
          <EmptyState
            icon={ClipboardList}
            title="Sin avisos por aquí"
            description="Cuando crees tu primer aviso aparecerá listado. Usa el botón «Nuevo aviso» arriba para empezar."
            action={{ label: 'Nuevo aviso', onClick: () => setFormOpen(true) }}
          />
        )}
        {rows.map((a) => (
          <Link
            key={a.id}
            to={`/avisos/${a.id}`}
            className="block card p-4 hover:bg-[var(--color-cream-2)] transition-colors"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <span className="font-mono text-xs font-semibold text-[var(--color-text-soft)]">
                {a.serie}-{a.numero}
              </span>
              <EstadoBadge estado={a.estado} />
            </div>
            <div className="font-semibold truncate">{a.cliente?.razon_social ?? '—'}</div>
            <p className="text-sm text-[var(--color-text-soft)] line-clamp-2 mt-0.5">{a.descripcion}</p>
            <div className="flex items-center justify-between mt-3 text-xs">
              <span className="text-[var(--color-text-mute)]">
                {a.tecnico_principal
                  ? `${a.tecnico_principal.nombre}${a.tecnico_principal.apellidos ? ` ${a.tecnico_principal.apellidos}` : ''}`
                  : 'Sin asignar'}
              </span>
              <div className="flex items-center gap-2">
                <PrioridadBadge prioridad={a.prioridad} />
                <span className="text-[var(--color-text-mute)]">{fmtFecha(a.fecha_prevista)}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Pagination */}
      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-sm text-[var(--color-text-mute)]">
            Página {page + 1} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold focus-ring"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>
            <button
              type="button"
              disabled={page >= totalPages - 1 || loading}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold focus-ring"
            >
              Siguiente
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <AvisoForm
        open={formOpen}
        tecnicos={tecnicos}
        onClose={() => setFormOpen(false)}
        onCreated={(id) => {
          setFormOpen(false);
          navigate(`/avisos/${id}`);
        }}
      />
    </div>
  );
};

const SkeletonRows = ({ cols, rows }: { cols: number; rows: number }) => (
  <>
    {Array.from({ length: rows }).map((_, i) => (
      <tr key={i} className="border-b border-[var(--color-border)] last:border-0">
        {Array.from({ length: cols }).map((__, j) => (
          <td key={j} className="px-4 py-3">
            <div className="h-4 rounded bg-[var(--color-cream-3)] animate-pulse" />
          </td>
        ))}
      </tr>
    ))}
  </>
);

const SkeletonCards = () => (
  <>
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="card p-4 space-y-2">
        <div className="h-3 w-20 rounded bg-[var(--color-cream-3)] animate-pulse" />
        <div className="h-4 w-2/3 rounded bg-[var(--color-cream-3)] animate-pulse" />
        <div className="h-3 w-full rounded bg-[var(--color-cream-3)] animate-pulse" />
        <div className="h-3 w-1/2 rounded bg-[var(--color-cream-3)] animate-pulse" />
      </div>
    ))}
  </>
);


export default Avisos;
