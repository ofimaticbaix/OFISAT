import { Link } from 'react-router-dom';
import { Cpu, MapPin, Pencil, ShieldCheck } from 'lucide-react';
import type { MaquinaWithCliente } from '../../lib/db/maquinas';

interface MaquinasTableProps {
  rows: MaquinaWithCliente[];
  /** Si true, omite la columna Cliente (para usar dentro de la ficha de un cliente). */
  hideClienteColumn?: boolean;
  canEdit: boolean;
  onEdit?: (maquina: MaquinaWithCliente) => void;
}

const MaquinasTable = ({ rows, hideClienteColumn, canEdit, onEdit }: MaquinasTableProps) => {
  return (
    <>
      {/* Desktop */}
      <div className="hidden md:block card overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
            <tr className="text-left text-xs uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">
              <th className="px-4 py-3">Marca / Modelo</th>
              <th className="px-4 py-3">Nº serie</th>
              {!hideClienteColumn && <th className="px-4 py-3">Cliente</th>}
              <th className="px-4 py-3">Ubicación</th>
              <th className="px-4 py-3">Mantenimiento</th>
              {canEdit && <th className="px-4 py-3 w-12"></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr
                key={m.id}
                className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-cream-2)] transition-colors"
              >
                <td className="px-4 py-3">
                  <Link
                    to={`/maquinas/${m.id}`}
                    className="font-semibold text-[var(--color-text)] hover:text-[var(--color-brand-700)] inline-flex items-center gap-2"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[var(--color-text-mute)]" />
                    <span className="truncate">
                      {m.marca} · {m.modelo}
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-soft)]">
                  {m.numero_serie ?? '—'}
                </td>
                {!hideClienteColumn && (
                  <td className="px-4 py-3 max-w-[200px]">
                    {m.cliente ? (
                      <Link
                        to={`/clientes/${m.cliente.id}`}
                        className="hover:text-[var(--color-brand-700)] truncate block"
                      >
                        {m.cliente.razon_social}
                      </Link>
                    ) : (
                      <span className="text-[var(--color-text-mute)]">—</span>
                    )}
                  </td>
                )}
                <td className="px-4 py-3 max-w-[260px]">
                  <div className="flex items-start gap-1.5 text-[var(--color-text-soft)]">
                    <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      {m.ubicacion && (
                        <div className="font-medium text-[var(--color-text)] truncate">
                          {m.ubicacion}
                        </div>
                      )}
                      <div className="text-xs truncate">
                        {m.direccion}
                        {m.poblacion ? `, ${m.poblacion}` : ''}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {m.tiene_mantenimiento ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider bg-[var(--color-brand-100)] text-[var(--color-brand-700)] px-2 py-0.5 rounded-full">
                      <ShieldCheck className="w-3 h-3" strokeWidth={2.5} />
                      Sí
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--color-text-mute)]">No</span>
                  )}
                </td>
                {canEdit && (
                  <td className="px-4 py-3">
                    {onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(m)}
                        className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] p-1.5 rounded-lg hover:bg-[var(--color-cream-3)] focus-ring"
                        aria-label="Editar máquina"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {rows.map((m) => (
          <Link
            key={m.id}
            to={`/maquinas/${m.id}`}
            className="block card p-4 hover:bg-[var(--color-cream-2)] transition-colors"
          >
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="font-semibold text-[var(--color-text)] truncate">
                {m.marca} · {m.modelo}
              </div>
              {m.tiene_mantenimiento && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--color-brand-100)] text-[var(--color-brand-700)] px-2 py-0.5 rounded-full shrink-0">
                  <ShieldCheck className="w-3 h-3" strokeWidth={2.5} />
                  Mant.
                </span>
              )}
            </div>
            {!hideClienteColumn && m.cliente && (
              <div className="text-xs text-[var(--color-text-soft)] truncate mb-1">
                {m.cliente.razon_social}
              </div>
            )}
            {m.ubicacion && (
              <div className="text-xs text-[var(--color-text-soft)] truncate">{m.ubicacion}</div>
            )}
            <div className="text-xs text-[var(--color-text-mute)] truncate inline-flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3" />
              {m.direccion}
              {m.poblacion ? `, ${m.poblacion}` : ''}
            </div>
            {m.numero_serie && (
              <div className="text-xs font-mono text-[var(--color-text-mute)] mt-1">
                S/N: {m.numero_serie}
              </div>
            )}
          </Link>
        ))}
      </div>
    </>
  );
};

export default MaquinasTable;
