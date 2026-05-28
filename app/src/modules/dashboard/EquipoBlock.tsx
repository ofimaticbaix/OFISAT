import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { loadEquipoEstado } from '../../lib/db/dashboard';
import { useVisibilityRefetch } from './useVisibilityRefetch';

interface TecnicoRow {
  id: string;
  nombre: string;
  apellidos: string | null;
  role: string;
  avisos_en_curso: number;
}

interface EstadoDisplay {
  label: string;
  color: string;
}

const computeEstado = (t: TecnicoRow): EstadoDisplay => {
  const isOperativo = t.role === 'tecnico' || t.role === 'supervisor';
  if (!isOperativo) {
    return { label: 'Sin actividad', color: '#a8a29e' };
  }
  if (t.avisos_en_curso > 0) {
    return {
      label: `En aviso (${t.avisos_en_curso})`,
      color: 'var(--color-warning)',
    };
  }
  return { label: 'Disponible', color: 'var(--color-success)' };
};

const fullName = (t: TecnicoRow) =>
  `${t.nombre} ${t.apellidos ?? ''}`.trim();

const initial = (t: TecnicoRow) => fullName(t).charAt(0).toUpperCase() || '?';

const EquipoBlock = () => {
  const [data, setData] = useState<TecnicoRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEquipo = useCallback(async (opts: { silent?: boolean } = {}) => {
    if (!opts.silent) setLoading(true);
    setError(null);
    try {
      const rows = (await loadEquipoEstado()) as unknown as TecnicoRow[];
      setData(rows);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error al cargar el equipo';
      setError(msg);
    } finally {
      if (!opts.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEquipo();
  }, [fetchEquipo]);

  useVisibilityRefetch(() => fetchEquipo({ silent: true }));

  return (
    <div className="card p-6">
      <h2 className="text-lg font-bold mb-5">Tu equipo hoy</h2>

      {loading ? (
        <div className="bg-[var(--color-cream-3)] rounded-xl h-24 animate-pulse" />
      ) : error ? (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--color-cream-2)]">
          <div className="text-sm">
            <div className="font-semibold mb-0.5">Error</div>
            <p className="text-[var(--color-text-soft)]">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void fetchEquipo()}
            className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] font-semibold px-3 py-1.5 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reintentar
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <div className="text-sm text-[var(--color-text-soft)] p-3">
          Sin técnicos. Añádelos en{' '}
          <Link
            to="/tecnicos"
            className="font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)]"
          >
            Equipo
          </Link>
          .
        </div>
      ) : (
        <ul className="space-y-4">
          {data.map((t) => {
            const estado = computeEstado(t);
            return (
              <li key={t.id} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
                  {initial(t)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{fullName(t)}</div>
                  <div className="text-xs text-[var(--color-text-mute)]">{estado.label}</div>
                </div>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: estado.color }}
                  aria-hidden
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default EquipoBlock;
