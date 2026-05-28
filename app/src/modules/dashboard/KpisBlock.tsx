import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { loadDashboardKpis, type DashboardKpis } from '../../lib/db/dashboard';
import { useVisibilityRefetch } from './useVisibilityRefetch';

const eurFormatter = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const formatEur = (value: number) => `${eurFormatter.format(value)} €`;

type Tone = 'info' | 'warning' | 'success' | 'purple';

interface KPIProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: Tone;
}

const KPI = ({ icon, label, value, tone }: KPIProps) => {
  const tones: Record<Tone, string> = {
    info: 'bg-[var(--color-info-soft)] text-[var(--color-info)]',
    warning: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
    success: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
    purple: 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
  };
  return (
    <div className="card p-5">
      <div className={`w-10 h-10 rounded-xl grid place-items-center mb-3 ${tones[tone]}`}>
        {icon}
      </div>
      <div className="text-2xl font-bold tracking-tight">{value}</div>
      <div className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider mt-1 font-semibold">
        {label}
      </div>
    </div>
  );
};

const KpiSkeleton = () => (
  <div className="bg-[var(--color-cream-3)] rounded-xl h-24 animate-pulse" />
);

const KpisBlock = () => {
  const [data, setData] = useState<DashboardKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchKpis = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!opts.silent) setLoading(true);
    setError(null);
    try {
      const kpis = await loadDashboardKpis();
      setData(kpis);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al cargar los indicadores';
      setError(msg);
    } finally {
      if (!opts.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchKpis();
  }, [fetchKpis]);

  useVisibilityRefetch(() => fetchKpis({ silent: true }));

  if (loading) {
    return (
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="card p-5 flex items-center justify-between gap-4">
        <div className="text-sm">
          <div className="font-semibold mb-0.5">No se pudieron cargar los indicadores</div>
          <p className="text-[var(--color-text-soft)]">{error ?? 'Inténtalo de nuevo.'}</p>
        </div>
        <button
          type="button"
          onClick={() => void fetchKpis()}
          className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] font-semibold px-4 py-2 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring text-sm"
        >
          <RefreshCw className="w-4 h-4" />
          Reintentar
        </button>
      </section>
    );
  }

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <KPI
        icon={<ClipboardList className="w-5 h-5" />}
        label="Por asignar"
        value={String(data.pendientes)}
        tone="info"
      />
      <KPI
        icon={<Clock className="w-5 h-5" />}
        label="En curso"
        value={String(data.enCurso)}
        tone="warning"
      />
      <KPI
        icon={<CheckCircle2 className="w-5 h-5" />}
        label="Completados hoy"
        value={String(data.completadosHoy)}
        tone="success"
      />
      <KPI
        icon={<Receipt className="w-5 h-5" />}
        label="Por facturar"
        value={formatEur(data.totalPorFacturarEur)}
        tone="purple"
      />
    </section>
  );
};

export default KpisBlock;
