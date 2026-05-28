import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { loadProximosAvisos } from '../../lib/db/dashboard';
import type { AvisoEstado, AvisoTipo } from '../../types/database';
import { useVisibilityRefetch } from './useVisibilityRefetch';

interface ClienteRel {
  razon_social: string | null;
}

interface TecnicoRel {
  nombre: string | null;
  apellidos: string | null;
}

interface AvisoRow {
  id: string;
  numero: number | null;
  serie: string | null;
  estado: AvisoEstado;
  tipo?: AvisoTipo | null;
  fecha_prevista: string | null;
  cliente: ClienteRel | ClienteRel[] | null;
  tecnico_principal: TecnicoRel | TecnicoRel[] | null;
}

const tipoLabels: Record<AvisoTipo, string> = {
  reparacion: 'Reparación',
  instalacion: 'Instalación',
  mantenimiento: 'Mantenimiento',
  presupuesto: 'Presupuesto',
  urgencia: 'Urgencia',
};

const estadoLabels: Record<AvisoEstado, string> = {
  pendiente: 'pendiente',
  asignado: 'asignado',
  en_curso: 'en curso',
  completado: 'completado',
  facturado: 'facturado',
  cancelado: 'cancelado',
};

const badgeClass = (estado: AvisoEstado) => {
  switch (estado) {
    case 'pendiente':
      return 'bg-[var(--color-cream-3)] text-[var(--color-text-soft)]';
    case 'asignado':
      return 'bg-[var(--color-info-soft)] text-[var(--color-info)]';
    case 'en_curso':
      return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
    case 'completado':
      return 'bg-[var(--color-success-soft)] text-[var(--color-success)]';
    case 'facturado':
      return 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]';
    case 'cancelado':
      return 'bg-[var(--color-cream-3)] text-[var(--color-text-mute)]';
    default:
      return 'bg-[var(--color-cream-3)] text-[var(--color-text-soft)]';
  }
};

const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const formatFecha = (iso: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const today = startOfDay(new Date());
  const target = startOfDay(d);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays === 0) return 'hoy';
  if (diffDays === 1) return 'mañana';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
};

const pickOne = <T,>(rel: T | T[] | null): T | null => {
  if (!rel) return null;
  return Array.isArray(rel) ? rel[0] ?? null : rel;
};

const clienteLabel = (row: AvisoRow): string => {
  const c = pickOne(row.cliente);
  return c?.razon_social?.trim() || 'Cliente sin nombre';
};

const tecnicoLabel = (row: AvisoRow): string => {
  const t = pickOne(row.tecnico_principal);
  if (!t) return '—';
  const full = `${t.nombre ?? ''} ${t.apellidos ?? ''}`.trim();
  return full || '—';
};

const tipoLabel = (row: AvisoRow): string => {
  if (!row.tipo) return 'Aviso';
  return tipoLabels[row.tipo] ?? 'Aviso';
};

const refLabel = (row: AvisoRow): string => {
  if (row.serie && row.numero != null) return `${row.serie}-${row.numero}`;
  return row.id.slice(0, 6);
};

const ProximosAvisosBlock = () => {
  const [data, setData] = useState<AvisoRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAvisos = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!opts.silent) setLoading(true);
    setError(null);
    try {
      const rows = (await loadProximosAvisos(5)) as unknown as AvisoRow[];
      setData(rows);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al cargar los avisos';
      setError(msg);
    } finally {
      if (!opts.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAvisos();
  }, [fetchAvisos]);

  useVisibilityRefetch(() => fetchAvisos({ silent: true }));

  return (
    <div className="lg:col-span-2 card p-6">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold">Próximos avisos</h2>
        <Link
          to="/avisos"
          className="text-sm font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] inline-flex items-center gap-1"
        >
          Ver todos <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="bg-[var(--color-cream-3)] rounded-xl h-24 animate-pulse" />
      ) : error ? (
        <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[var(--color-cream-2)]">
          <div className="text-sm">
            <div className="font-semibold mb-0.5">No se pudieron cargar los avisos</div>
            <p className="text-[var(--color-text-soft)]">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchAvisos()}
            className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] font-semibold px-4 py-2 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Reintentar
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <div className="text-sm text-[var(--color-text-soft)] p-3">
          No hay avisos próximos. Crea uno desde{' '}
          <Link to="/avisos" className="font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)]">
            Avisos
          </Link>
          .
        </div>
      ) : (
        <ul className="space-y-3">
          {data.map((a) => (
            <li key={a.id}>
              <Link
                to={`/avisos/${a.id}`}
                className="flex items-center gap-4 p-3 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-mono font-semibold text-[var(--color-text-mute)] w-12">
                  {refLabel(a)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{clienteLabel(a)}</div>
                  <div className="text-xs text-[var(--color-text-mute)] truncate">
                    {tipoLabel(a)} · {tecnicoLabel(a)}
                  </div>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${badgeClass(a.estado)}`}>
                  {estadoLabels[a.estado]}
                </span>
                <div className="text-xs font-mono text-[var(--color-text-mute)] hidden md:block">
                  {formatFecha(a.fecha_prevista)}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ProximosAvisosBlock;
