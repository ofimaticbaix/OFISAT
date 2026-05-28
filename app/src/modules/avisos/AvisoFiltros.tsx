import { useEffect, useState } from 'react';
import { Search, X, ChevronDown, Filter } from 'lucide-react';
import type {
  AvisoEstado,
  AvisoPrioridad,
  Cliente,
  Profile,
} from '../../types/database';
import { listClientes } from '../../lib/db/clientes';

export interface AvisoFiltrosValue {
  estado: AvisoEstado | 'all';
  prioridad: AvisoPrioridad | 'all';
  tecnicoId: string | 'all';
  clienteId: string | null;
  clienteLabel: string | null;
  desde: string | null;
  hasta: string | null;
  search: string;
}

export const emptyFiltros: AvisoFiltrosValue = {
  estado: 'all',
  prioridad: 'all',
  tecnicoId: 'all',
  clienteId: null,
  clienteLabel: null,
  desde: null,
  hasta: null,
  search: '',
};

interface Props {
  value: AvisoFiltrosValue;
  tecnicos: Profile[];
  onChange: (v: AvisoFiltrosValue) => void;
}

const estadosOpts: { value: AvisoEstado | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'asignado', label: 'Asignado' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'completado', label: 'Completado' },
  { value: 'facturado', label: 'Facturado' },
  { value: 'cancelado', label: 'Cancelado' },
];

const prioridadOpts: { value: AvisoPrioridad | 'all'; label: string }[] = [
  { value: 'all', label: 'Todas las prioridades' },
  { value: 'baja', label: 'Baja' },
  { value: 'normal', label: 'Normal' },
  { value: 'alta', label: 'Alta' },
  { value: 'urgente', label: 'Urgente' },
];

const AvisoFiltros = ({ value, tecnicos, onChange }: Props) => {
  const [expanded, setExpanded] = useState(false);
  const [clienteSearch, setClienteSearch] = useState('');
  const [clienteSugs, setClienteSugs] = useState<Cliente[]>([]);
  const [clienteOpen, setClienteOpen] = useState(false);

  useEffect(() => {
    if (!clienteSearch || clienteSearch.length < 2) {
      setClienteSugs([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const { rows } = await listClientes({ search: clienteSearch, limit: 8, archivado: false });
        if (!cancelled) setClienteSugs(rows);
      } catch {
        if (!cancelled) setClienteSugs([]);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [clienteSearch]);

  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  if (value.estado !== 'all') {
    const opt = estadosOpts.find((o) => o.value === value.estado);
    chips.push({ key: 'estado', label: `Estado: ${opt?.label ?? value.estado}`, onRemove: () => onChange({ ...value, estado: 'all' }) });
  }
  if (value.prioridad !== 'all') {
    const opt = prioridadOpts.find((o) => o.value === value.prioridad);
    chips.push({ key: 'prio', label: `Prioridad: ${opt?.label ?? value.prioridad}`, onRemove: () => onChange({ ...value, prioridad: 'all' }) });
  }
  if (value.tecnicoId !== 'all') {
    const t = tecnicos.find((x) => x.id === value.tecnicoId);
    chips.push({ key: 'tec', label: `Técnico: ${t ? `${t.nombre} ${t.apellidos ?? ''}`.trim() : value.tecnicoId}`, onRemove: () => onChange({ ...value, tecnicoId: 'all' }) });
  }
  if (value.clienteId) {
    chips.push({ key: 'cli', label: `Cliente: ${value.clienteLabel ?? '—'}`, onRemove: () => onChange({ ...value, clienteId: null, clienteLabel: null }) });
  }
  if (value.desde) chips.push({ key: 'desde', label: `Desde: ${value.desde}`, onRemove: () => onChange({ ...value, desde: null }) });
  if (value.hasta) chips.push({ key: 'hasta', label: `Hasta: ${value.hasta}`, onRemove: () => onChange({ ...value, hasta: null }) });

  const hasFilters = chips.length > 0 || !!value.search;

  return (
    <div className="card p-4 md:p-5 space-y-3">
      {/* Search + toggle */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
          <input
            type="text"
            placeholder="Buscar por descripción…"
            value={value.search}
            onChange={(e) => onChange({ ...value, search: e.target.value })}
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] transition-colors text-sm font-semibold focus-ring"
        >
          <Filter className="w-4 h-4" />
          Filtros
          <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Advanced */}
      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[var(--color-border)]">
          <Select
            label="Estado"
            value={value.estado}
            onChange={(v) => onChange({ ...value, estado: v as AvisoEstado | 'all' })}
            options={estadosOpts}
          />
          <Select
            label="Prioridad"
            value={value.prioridad}
            onChange={(v) => onChange({ ...value, prioridad: v as AvisoPrioridad | 'all' })}
            options={prioridadOpts}
          />
          <Select
            label="Técnico"
            value={value.tecnicoId}
            onChange={(v) => onChange({ ...value, tecnicoId: v })}
            options={[
              { value: 'all', label: 'Todos los técnicos' },
              ...tecnicos.map((t) => ({
                value: t.id,
                label: `${t.nombre}${t.apellidos ? ` ${t.apellidos}` : ''}`,
              })),
            ]}
          />

          {/* Cliente autocomplete */}
          <div className="relative">
            <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Cliente</label>
            {value.clienteId ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream-2)] text-sm">
                <span className="flex-1 truncate font-medium">{value.clienteLabel}</span>
                <button
                  type="button"
                  onClick={() => onChange({ ...value, clienteId: null, clienteLabel: null })}
                  className="text-[var(--color-text-mute)] hover:text-[var(--color-text)]"
                  aria-label="Quitar cliente"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <input
                  type="text"
                  placeholder="Buscar cliente…"
                  value={clienteSearch}
                  onChange={(e) => {
                    setClienteSearch(e.target.value);
                    setClienteOpen(true);
                  }}
                  onFocus={() => setClienteOpen(true)}
                  onBlur={() => setTimeout(() => setClienteOpen(false), 150)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                />
                {clienteOpen && clienteSugs.length > 0 && (
                  <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto card p-1 shadow-md">
                    {clienteSugs.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onChange({ ...value, clienteId: c.id, clienteLabel: c.razon_social });
                            setClienteSearch('');
                            setClienteSugs([]);
                            setClienteOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--color-cream-2)] text-sm"
                        >
                          <div className="font-semibold truncate">{c.razon_social}</div>
                          {c.cif && (
                            <div className="text-xs text-[var(--color-text-mute)] font-mono">{c.cif}</div>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          <DateInput
            label="Desde"
            value={value.desde}
            onChange={(v) => onChange({ ...value, desde: v })}
          />
          <DateInput
            label="Hasta"
            value={value.hasta}
            onChange={(v) => onChange({ ...value, hasta: v })}
          />
        </div>
      )}

      {/* Chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={c.onRemove}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--color-brand-50)] text-[var(--color-brand-700)] text-xs font-semibold hover:bg-[var(--color-brand-100)] transition-colors"
            >
              {c.label}
              <X className="w-3 h-3" />
            </button>
          ))}
          {hasFilters && (
            <button
              type="button"
              onClick={() => onChange({ ...emptyFiltros })}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-cream-3)] text-[var(--color-text-soft)] text-xs font-semibold hover:bg-[var(--color-border-2)] transition-colors"
            >
              Limpiar todo
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface SelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}
const Select = ({ label, value, onChange, options }: SelectProps) => (
  <div>
    <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">{label}</label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </div>
);

interface DateInputProps {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
}
const DateInput = ({ label, value, onChange }: DateInputProps) => (
  <div>
    <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">{label}</label>
    <input
      type="date"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
    />
  </div>
);

export default AvisoFiltros;
