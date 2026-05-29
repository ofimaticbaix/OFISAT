import { useState } from 'react';
import { Plus, Trash2, Loader2, X, Wrench } from 'lucide-react';
import type { AvisoPieza } from '../../types/database';
import { addPiezaAviso, deletePiezaAviso } from '../../lib/db/aviso_piezas';

interface Props {
  avisoId: string;
  orgId: string;
  userId: string | null;
  piezas: AvisoPieza[];
  onChange: (piezas: AvisoPieza[]) => void;
  readOnly?: boolean;
}

interface NuevaPieza {
  concepto: string;
  codigo: string;
  cantidad: string;
  unidad: string;
  notas: string;
}

const emptyNueva: NuevaPieza = {
  concepto: '',
  codigo: '',
  cantidad: '1',
  unidad: '',
  notas: '',
};

// Supabase PostgrestError isn't an Error subclass — fall back to a generic
// message so the user still sees something actionable instead of "undefined".
const errMsg = (e: unknown, fallback: string): string => {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === 'object' && e !== null && 'message' in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return fallback;
};

// numeric(10,3) en BD se renderiza como "1.000" si pasamos el valor crudo.
// Formato natural: enteros sin decimales, fraccionarios sin ceros sobrantes.
const fmtCantidad = (n: number): string => {
  if (!Number.isFinite(n)) return String(n);
  const fixed = n.toFixed(3);
  return fixed.replace(/\.?0+$/, '');
};

const AvisoPiezas = ({ avisoId, orgId, userId, piezas, onChange, readOnly }: Props) => {
  const [adding, setAdding] = useState(false);
  const [nueva, setNueva] = useState<NuevaPieza>(emptyNueva);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submitNueva = async () => {
    const concepto = nueva.concepto.trim();
    if (!concepto) {
      setErr('Concepto requerido');
      return;
    }
    const cantidad = Number(nueva.cantidad);
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      setErr('Cantidad inválida');
      return;
    }
    const codigo = nueva.codigo.trim() || null;
    const unidad = nueva.unidad.trim() || null;
    const notas = nueva.notas.trim() || null;

    setBusy(true);
    setErr(null);
    try {
      const pieza = await addPiezaAviso(
        {
          aviso_id: avisoId,
          orden: piezas.length + 1,
          concepto,
          codigo,
          cantidad,
          unidad,
          notas,
          created_by: userId,
        },
        orgId
      );
      onChange([...piezas, pieza]);
      setNueva(emptyNueva);
      setAdding(false);
    } catch (e) {
      setErr(errMsg(e, 'Error al añadir pieza'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    // Optimistic update: remove locally first, rollback on error.
    const prev = piezas;
    onChange(piezas.filter((p) => p.id !== id));
    setBusy(true);
    setErr(null);
    try {
      await deletePiezaAviso(id);
    } catch (e) {
      onChange(prev);
      setErr(errMsg(e, 'Error al eliminar pieza'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-5 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-[var(--color-brand-700)]" />
          <h3 className="text-lg font-bold">Piezas utilizadas</h3>
        </div>
        {!readOnly && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] focus-ring rounded-lg px-2 py-1"
          >
            <Plus className="w-4 h-4" />
            Añadir pieza
          </button>
        )}
      </div>

      {piezas.length === 0 && (
        <div className="text-center py-8 text-[var(--color-text-mute)] text-sm">
          {readOnly
            ? 'No se registraron piezas en esta intervención.'
            : 'Aún no hay piezas. Añade las que se hayan sustituido para tener constancia.'}
        </div>
      )}

      {piezas.length > 0 && (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">
                <th className="py-2 px-2 text-right">Cant.</th>
                <th className="py-2 px-2">Unidad</th>
                <th className="py-2 px-2">Concepto</th>
                <th className="py-2 px-2">Código</th>
                <th className="py-2 px-2">Notas</th>
                {!readOnly && <th className="py-2 pl-2" aria-label="Acciones" />}
              </tr>
            </thead>
            <tbody>
              {piezas.map((p) => (
                <tr key={p.id} className="border-t border-[var(--color-border)]">
                  <td className="py-2.5 px-2 text-right font-mono">{fmtCantidad(p.cantidad)}</td>
                  <td className="py-2.5 px-2 text-[var(--color-text-soft)]">{p.unidad ?? '—'}</td>
                  <td className="py-2.5 px-2 font-medium">{p.concepto}</td>
                  <td className="py-2.5 px-2 font-mono text-xs text-[var(--color-text-soft)]">
                    {p.codigo ?? '—'}
                  </td>
                  <td className="py-2.5 px-2 text-[var(--color-text-soft)] whitespace-pre-wrap">
                    {p.notas ?? '—'}
                  </td>
                  {!readOnly && (
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        disabled={busy}
                        className="text-[var(--color-text-mute)] hover:text-[var(--color-danger)] p-1 rounded focus-ring disabled:opacity-60"
                        aria-label="Eliminar pieza"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && !readOnly && (
        <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream-2)] p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Nueva pieza</span>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setNueva(emptyNueva);
                setErr(null);
              }}
              className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] p-1"
              aria-label="Cancelar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-12 gap-2">
            <TextField
              label="Cantidad"
              type="number"
              step="0.001"
              value={nueva.cantidad}
              onChange={(v) => setNueva({ ...nueva, cantidad: v })}
              className="col-span-6 md:col-span-2"
              mono
            />
            <TextField
              label="Unidad"
              value={nueva.unidad}
              onChange={(v) => setNueva({ ...nueva, unidad: v })}
              className="col-span-6 md:col-span-2"
              placeholder="ud, kg, m..."
            />
            <TextField
              label="Concepto"
              value={nueva.concepto}
              onChange={(v) => setNueva({ ...nueva, concepto: v })}
              className="col-span-12 md:col-span-4"
              placeholder="Compresor, filtro, motor..."
            />
            <TextField
              label="Código"
              value={nueva.codigo}
              onChange={(v) => setNueva({ ...nueva, codigo: v })}
              className="col-span-12 md:col-span-4"
              placeholder="Referencia (opcional)"
              mono
            />
            <TextField
              label="Notas"
              value={nueva.notas}
              onChange={(v) => setNueva({ ...nueva, notas: v })}
              className="col-span-12"
              placeholder="Observaciones (opcional)"
            />
          </div>

          {err && <div className="text-xs text-[var(--color-danger)] font-medium">{err}</div>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setNueva(emptyNueva);
                setErr(null);
              }}
              className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-3)] text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={submitNueva}
              disabled={busy}
              className="brand-gradient text-white px-4 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Añadir
            </button>
          </div>
        </div>
      )}

      {err && !adding && (
        <div className="mt-3 text-xs text-[var(--color-danger)] font-medium">{err}</div>
      )}
    </div>
  );
};

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
  type?: string;
  step?: string;
  mono?: boolean;
}
const TextField = ({
  label,
  value,
  onChange,
  className,
  placeholder,
  type = 'text',
  step,
  mono,
}: TextFieldProps) => (
  <div className={className}>
    <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1">{label}</label>
    <input
      type={type}
      value={value}
      step={step}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none ${
        mono ? 'font-mono' : ''
      }`}
    />
  </div>
);

export default AvisoPiezas;
