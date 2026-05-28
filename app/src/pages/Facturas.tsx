import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Plus,
  Search,
  Download,
  Check,
  AlertCircle,
  Receipt,
  Wallet,
  TrendingUp,
  Inbox,
  Loader2,
} from 'lucide-react';
import {
  listFacturas,
  marcarPagada,
  type FacturaWithRelations,
} from '../lib/db/facturas';
import { useAuthStore } from '../store/authStore';
import GenerarFacturaWizard from '../modules/facturas/GenerarFacturaWizard';
import PagoBadge from '../modules/facturas/PagoBadge';
import Toast, { type ToastState } from '../modules/facturas/Toast';
import {
  filtroEstadoSchema,
  formatDate,
  formatEur,
  isInDateRange,
  isSameMonthAsNow,
  matchesSearch,
  numeroMonoFactura,
  useDebouncedValue,
  type FiltroEstado,
} from '../modules/facturas/helpers';

const Facturas = () => {
  const isRole = useAuthStore((s) => s.isRole);
  const canEdit = isRole('admin', 'supervisor', 'oficina');

  const [facturas, setFacturas] = useState<FacturaWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('all');
  const [search, setSearch] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const debouncedSearch = useDebouncedValue(search, 250);

  const [wizardOpen, setWizardOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const showToast = (tone: ToastState['tone'], message: string) => {
    setToast({ id: Date.now(), tone, message });
  };

  // ── Fetch ──────────────────────────────────────────────────────
  const fetchFacturas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: { pagada?: boolean } = {};
      if (filtroEstado === 'pagadas') params.pagada = true;
      if (filtroEstado === 'pendientes') params.pagada = false;
      const { rows } = await listFacturas(params);
      setFacturas(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar facturas');
    } finally {
      setLoading(false);
    }
  }, [filtroEstado]);

  useEffect(() => {
    void fetchFacturas();
  }, [fetchFacturas]);

  // ── Filtros cliente-side (búsqueda + rango fechas) ─────────────
  const filtered = useMemo(() => {
    return facturas.filter((f) => {
      const numero = numeroMonoFactura(f.serie, f.numero);
      const haystack = `${numero} ${f.cliente_razon_social} ${f.cliente_cif ?? ''}`;
      if (!matchesSearch(haystack, debouncedSearch)) return false;
      if (!isInDateRange(f.fecha_emision, desde, hasta)) return false;
      return true;
    });
  }, [facturas, debouncedSearch, desde, hasta]);

  // ── Totales (sobre el resultado filtrado o sobre el dataset?)
  // Decidimos: sobre TODO el dataset cargado (no sólo el filtro),
  // para que el resumen no cambie al teclear búsqueda — pero sí
  // respeta el filtro principal de estado.
  const totals = useMemo(() => {
    const totalFacturas = facturas.length;
    const facturadoMes = facturas
      .filter((f) => isSameMonthAsNow(f.fecha_emision))
      .reduce((acc, f) => acc + Number(f.total ?? 0), 0);
    const pendiente = facturas
      .filter((f) => !f.pagada)
      .reduce((acc, f) => acc + Number(f.total ?? 0), 0);
    return { totalFacturas, facturadoMes, pendiente };
  }, [facturas]);

  const handleMarcarPagada = async (id: string) => {
    setMarkingId(id);
    try {
      await marcarPagada(id);
      setFacturas((prev) =>
        prev.map((f) =>
          f.id === id
            ? { ...f, pagada: true, fecha_pago: new Date().toISOString().slice(0, 10) }
            : f,
        ),
      );
      showToast('success', 'Factura marcada como pagada');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'No se pudo actualizar');
    } finally {
      setMarkingId(null);
    }
  };

  const handleDescargarPdf = (f: FacturaWithRelations) => {
    if (!f.pdf_url) {
      showToast('info', 'PDF en preparación');
      return;
    }
    window.open(f.pdf_url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Facturas</h1>
          <p className="text-[var(--color-text-soft)] mt-1">
            Gestiona y emite facturas a partir de avisos completados.
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring self-start md:self-auto"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            Generar factura desde avisos
          </button>
        ) : null}
      </header>

      {/* Resumen totales */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          icon={<Receipt className="w-5 h-5" />}
          label="Facturas"
          value={String(totals.totalFacturas)}
          tone="info"
        />
        <SummaryCard
          icon={<TrendingUp className="w-5 h-5" />}
          label="Facturado este mes"
          value={formatEur(totals.facturadoMes)}
          tone="success"
        />
        <SummaryCard
          icon={<Wallet className="w-5 h-5" />}
          label="Pendiente de cobro"
          value={formatEur(totals.pendiente)}
          tone="warning"
        />
      </section>

      {/* Filtros */}
      <section className="card p-4 md:p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-1.5">
              Estado de pago
            </label>
            <div className="flex gap-1 p-1 rounded-xl bg-[var(--color-cream-2)] border border-[var(--color-border)]">
              {(['all', 'pagadas', 'pendientes'] as const).map((opt) => {
                const parsed = filtroEstadoSchema.safeParse(opt);
                if (!parsed.success) return null;
                const active = filtroEstado === opt;
                const labels: Record<FiltroEstado, string> = {
                  all: 'Todas',
                  pagadas: 'Pagadas',
                  pendientes: 'Pendientes',
                };
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setFiltroEstado(opt)}
                    className={`flex-1 text-sm font-semibold py-1.5 rounded-lg transition-colors focus-ring ${
                      active
                        ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                        : 'text-[var(--color-text-soft)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {labels[opt]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-1.5">
              Buscar
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nº factura o cliente…"
                className="w-full pl-10 pr-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] focus-ring focus:border-[var(--color-brand-400)] outline-none text-sm"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-1.5">
              Desde
            </label>
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] focus-ring focus:border-[var(--color-brand-400)] outline-none text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-1.5">
              Hasta
            </label>
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] focus-ring focus:border-[var(--color-brand-400)] outline-none text-sm"
            />
          </div>
        </div>
      </section>

      {/* Lista */}
      <section>
        {error ? (
          <ErrorState message={error} onRetry={() => void fetchFacturas()} />
        ) : loading ? (
          <LoadingState />
        ) : filtered.length === 0 ? (
          <EmptyState
            hasFilters={Boolean(debouncedSearch || desde || hasta || filtroEstado !== 'all')}
            onOpenWizard={canEdit ? () => setWizardOpen(true) : null}
          />
        ) : (
          <>
            {/* Mobile: cards */}
            <div className="md:hidden space-y-3">
              {filtered.map((f) => (
                <FacturaCard
                  key={f.id}
                  factura={f}
                  canEdit={canEdit}
                  marking={markingId === f.id}
                  onMarcarPagada={() => handleMarcarPagada(f.id)}
                  onDescargar={() => handleDescargarPdf(f)}
                />
              ))}
            </div>

            {/* Desktop: tabla */}
            <div className="hidden md:block card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
                    <tr className="text-left text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
                      <th className="px-4 py-3">Nº</th>
                      <th className="px-4 py-3">Cliente</th>
                      <th className="px-4 py-3">Emisión</th>
                      <th className="px-4 py-3 text-right">Base</th>
                      <th className="px-4 py-3 text-right">IVA</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {filtered.map((f) => (
                      <FacturaRow
                        key={f.id}
                        factura={f}
                        canEdit={canEdit}
                        marking={markingId === f.id}
                        onMarcarPagada={() => handleMarcarPagada(f.id)}
                        onDescargar={() => handleDescargarPdf(f)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Wizard */}
      <GenerarFacturaWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSuccess={(msg) => {
          showToast('success', msg);
          void fetchFacturas();
        }}
        onError={(msg) => showToast('error', msg)}
      />

      {/* Toast */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

// ── Summary card ─────────────────────────────────────────────────

interface SummaryCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'info' | 'success' | 'warning';
}

const SummaryCard = ({ icon, label, value, tone }: SummaryCardProps) => {
  const tones: Record<SummaryCardProps['tone'], string> = {
    info: 'bg-[var(--color-info-soft)] text-[var(--color-info)]',
    success: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
    warning: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  };
  return (
    <div className="card p-5">
      <div className={`w-10 h-10 rounded-xl grid place-items-center mb-3 ${tones[tone]}`}>
        {icon}
      </div>
      <div className="text-2xl font-bold tracking-tight font-mono">{value}</div>
      <div className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider mt-1 font-semibold">
        {label}
      </div>
    </div>
  );
};

// ── Card mobile ──────────────────────────────────────────────────

interface RowProps {
  factura: FacturaWithRelations;
  canEdit: boolean;
  marking: boolean;
  onMarcarPagada: () => void;
  onDescargar: () => void;
}

const FacturaCard = ({ factura, canEdit, marking, onMarcarPagada, onDescargar }: RowProps) => {
  const numero = numeroMonoFactura(factura.serie, factura.numero);
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <Link to={`/facturas/${factura.id}`} className="min-w-0 flex-1">
          <div className="text-[11px] font-mono font-semibold text-[var(--color-text-mute)]">
            {numero}
          </div>
          <div className="font-semibold truncate mt-0.5">
            {factura.cliente_razon_social}
          </div>
          <div className="text-xs text-[var(--color-text-mute)] mt-0.5">
            {formatDate(factura.fecha_emision)}
          </div>
        </Link>
        <PagoBadge pagada={factura.pagada} />
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs mt-3 pt-3 border-t border-[var(--color-border)]">
        <div>
          <div className="text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
            Base
          </div>
          <div className="font-mono font-semibold mt-0.5">{formatEur(factura.base_imponible)}</div>
        </div>
        <div>
          <div className="text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
            IVA
          </div>
          <div className="font-mono font-semibold mt-0.5">{formatEur(factura.iva_importe)}</div>
        </div>
        <div className="text-right">
          <div className="text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
            Total
          </div>
          <div className="font-mono font-bold mt-0.5 text-[var(--color-brand-700)]">
            {formatEur(factura.total)}
          </div>
        </div>
      </div>

      <div className="flex gap-2 mt-3 pt-3 border-t border-[var(--color-border)]">
        {!factura.pagada && canEdit ? (
          <button
            type="button"
            onClick={onMarcarPagada}
            disabled={marking}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--color-success-soft)] text-[var(--color-success)] font-semibold text-xs hover:opacity-90 disabled:opacity-50 focus-ring"
          >
            {marking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            Marcar pagada
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDescargar}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] font-semibold text-xs focus-ring text-[var(--color-text-soft)]"
        >
          <Download className="w-3.5 h-3.5" />
          PDF
        </button>
      </div>
    </div>
  );
};

// ── Row desktop ──────────────────────────────────────────────────

const FacturaRow = ({ factura, canEdit, marking, onMarcarPagada, onDescargar }: RowProps) => {
  const numero = numeroMonoFactura(factura.serie, factura.numero);
  return (
    <tr className="hover:bg-[var(--color-cream-2)] transition-colors">
      <td className="px-4 py-3 font-mono text-xs font-semibold">
        <Link to={`/facturas/${factura.id}`} className="hover:text-[var(--color-brand-700)]">
          {numero}
        </Link>
      </td>
      <td className="px-4 py-3">
        <Link to={`/facturas/${factura.id}`} className="hover:text-[var(--color-brand-700)]">
          <div className="font-semibold truncate max-w-[28ch]">
            {factura.cliente_razon_social}
          </div>
          {factura.cliente_cif ? (
            <div className="text-xs text-[var(--color-text-mute)]">{factura.cliente_cif}</div>
          ) : null}
        </Link>
      </td>
      <td className="px-4 py-3 text-[var(--color-text-soft)]">
        {formatDate(factura.fecha_emision)}
      </td>
      <td className="px-4 py-3 font-mono text-right tabular-nums">
        {formatEur(factura.base_imponible)}
      </td>
      <td className="px-4 py-3 font-mono text-right tabular-nums text-[var(--color-text-soft)]">
        {formatEur(factura.iva_importe)}
      </td>
      <td className="px-4 py-3 font-mono text-right tabular-nums font-bold text-[var(--color-brand-700)]">
        {formatEur(factura.total)}
      </td>
      <td className="px-4 py-3">
        <PagoBadge pagada={factura.pagada} />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-end gap-1">
          {!factura.pagada && canEdit ? (
            <button
              type="button"
              onClick={onMarcarPagada}
              disabled={marking}
              title="Marcar pagada"
              className="w-8 h-8 grid place-items-center rounded-lg hover:bg-[var(--color-success-soft)] text-[var(--color-success)] disabled:opacity-50 focus-ring"
            >
              {marking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onDescargar}
            title="Descargar PDF"
            className="w-8 h-8 grid place-items-center rounded-lg hover:bg-[var(--color-cream-3)] text-[var(--color-text-soft)] focus-ring"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
};

// ── States ───────────────────────────────────────────────────────

const LoadingState = () => (
  <div className="card p-0 overflow-hidden">
    <div className="divide-y divide-[var(--color-border)]">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="p-4 flex items-center gap-4 animate-pulse">
          <div className="h-3 bg-[var(--color-cream-3)] rounded w-16 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-[var(--color-cream-3)] rounded w-1/3" />
            <div className="h-2.5 bg-[var(--color-cream-3)] rounded w-1/5" />
          </div>
          <div className="h-3 bg-[var(--color-cream-3)] rounded w-20 shrink-0" />
          <div className="h-5 bg-[var(--color-cream-3)] rounded-full w-20 shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

const EmptyState = ({
  hasFilters,
  onOpenWizard,
}: {
  hasFilters: boolean;
  onOpenWizard: (() => void) | null;
}) => (
  <div className="card p-10 text-center">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-cream-2)] grid place-items-center mb-4">
      {hasFilters ? (
        <Inbox className="w-7 h-7 text-[var(--color-text-mute)]" />
      ) : (
        <FileText className="w-7 h-7 text-[var(--color-text-mute)]" />
      )}
    </div>
    <h3 className="font-bold text-lg">
      {hasFilters ? 'Sin resultados' : 'Aún no hay facturas'}
    </h3>
    <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto">
      {hasFilters
        ? 'Prueba a ajustar los filtros para encontrar facturas.'
        : 'Genera tu primera factura a partir de avisos completados.'}
    </p>
    {!hasFilters && onOpenWizard ? (
      <button
        type="button"
        onClick={onOpenWizard}
        className="mt-5 inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 focus-ring"
      >
        <Plus className="w-4 h-4" strokeWidth={2.5} />
        Generar factura desde avisos
      </button>
    ) : null}
  </div>
);

const ErrorState = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="card p-10 text-center">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center mb-4">
      <AlertCircle className="w-7 h-7" />
    </div>
    <h3 className="font-bold text-lg">No hemos podido cargar las facturas</h3>
    <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] focus-ring text-sm font-semibold"
    >
      Reintentar
    </button>
  </div>
);

export default Facturas;
