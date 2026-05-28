import { useState } from 'react';
import { Plus, Trash2, Loader2, X } from 'lucide-react';
import type { AvisoLinea } from '../../types/database';
import { addLineaAviso, deleteLineaAviso } from '../../lib/db/avisos';
import { useAuthStore } from '../../store/authStore';

interface Props {
  avisoId: string;
  lineas: AvisoLinea[];
  onChange: (lineas: AvisoLinea[]) => void;
  readOnly?: boolean;
}

interface NuevaLinea {
  concepto: string;
  cantidad: string;
  precio_unitario: string;
  descuento_pct: string;
  iva_pct: string;
}

const emptyNueva: NuevaLinea = {
  concepto: '',
  cantidad: '1',
  precio_unitario: '0',
  descuento_pct: '0',
  iva_pct: '21',
};

const fmtEur = (n: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);

const AvisoLineas = ({ avisoId, lineas, onChange, readOnly }: Props) => {
  const organization = useAuthStore((s) => s.organization);

  const [adding, setAdding] = useState(false);
  const [nueva, setNueva] = useState<NuevaLinea>(emptyNueva);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const base = lineas.reduce(
    (acc, l) => acc + l.cantidad * l.precio_unitario * (1 - l.descuento_pct / 100),
    0
  );
  const iva = lineas.reduce(
    (acc, l) =>
      acc + l.cantidad * l.precio_unitario * (1 - l.descuento_pct / 100) * (l.iva_pct / 100),
    0
  );
  const total = base + iva;

  const submitNueva = async () => {
    if (!organization) return;
    const concepto = nueva.concepto.trim();
    if (!concepto) {
      setErr('Concepto requerido');
      return;
    }
    const cantidad = Number(nueva.cantidad);
    const precio = Number(nueva.precio_unitario);
    const dcto = Number(nueva.descuento_pct);
    const iva_pct = Number(nueva.iva_pct);
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      setErr('Cantidad inválida');
      return;
    }
    if (!Number.isFinite(precio) || precio < 0) {
      setErr('Precio inválido');
      return;
    }
    if (!Number.isFinite(dcto) || dcto < 0 || dcto > 100) {
      setErr('Descuento debe estar entre 0 y 100');
      return;
    }
    if (!Number.isFinite(iva_pct) || iva_pct < 0) {
      setErr('IVA inválido');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const linea = await addLineaAviso(
        {
          aviso_id: avisoId,
          orden: lineas.length + 1,
          concepto,
          cantidad,
          precio_unitario: precio,
          descuento_pct: dcto,
          iva_pct,
          total: 0,
        },
        organization.id
      );
      onChange([...lineas, linea]);
      setNueva(emptyNueva);
      setAdding(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al añadir línea');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    setErr(null);
    try {
      await deleteLineaAviso(id);
      onChange(lineas.filter((l) => l.id !== id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al eliminar');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-5 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold">Líneas</h3>
        {!readOnly && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] focus-ring rounded-lg px-2 py-1"
          >
            <Plus className="w-4 h-4" />
            Añadir línea
          </button>
        )}
      </div>

      {lineas.length === 0 && !adding && (
        <div className="text-center py-8 text-[var(--color-text-mute)] text-sm">
          Aún no hay líneas. Añade conceptos para calcular el total.
        </div>
      )}

      {lineas.length > 0 && (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">
                <th className="py-2 pr-3">Concepto</th>
                <th className="py-2 px-2 text-right">Cant.</th>
                <th className="py-2 px-2 text-right">Precio</th>
                <th className="py-2 px-2 text-right">Dto.</th>
                <th className="py-2 px-2 text-right">IVA</th>
                <th className="py-2 px-2 text-right">Total</th>
                {!readOnly && <th className="py-2 pl-2" aria-label="Acciones" />}
              </tr>
            </thead>
            <tbody>
              {lineas.map((l) => (
                <tr key={l.id} className="border-t border-[var(--color-border)]">
                  <td className="py-2.5 pr-3">{l.concepto}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{l.cantidad}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtEur(l.precio_unitario)}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{l.descuento_pct}%</td>
                  <td className="py-2.5 px-2 text-right font-mono">{l.iva_pct}%</td>
                  <td className="py-2.5 px-2 text-right font-mono font-semibold">{fmtEur(l.total)}</td>
                  {!readOnly && (
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => remove(l.id)}
                        disabled={busy}
                        className="text-[var(--color-text-mute)] hover:text-[var(--color-danger)] p-1 rounded focus-ring"
                        aria-label="Eliminar línea"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--color-border-2)]">
                <td colSpan={5} className="py-2.5 pr-3 text-right text-xs font-semibold uppercase text-[var(--color-text-mute)]">
                  Base imponible
                </td>
                <td className="py-2.5 px-2 text-right font-mono">{fmtEur(base)}</td>
                {!readOnly && <td />}
              </tr>
              <tr>
                <td colSpan={5} className="py-1 pr-3 text-right text-xs font-semibold uppercase text-[var(--color-text-mute)]">
                  IVA
                </td>
                <td className="py-1 px-2 text-right font-mono">{fmtEur(iva)}</td>
                {!readOnly && <td />}
              </tr>
              <tr>
                <td colSpan={5} className="py-2.5 pr-3 text-right text-sm font-bold">
                  Total
                </td>
                <td className="py-2.5 px-2 text-right font-mono font-bold text-base">{fmtEur(total)}</td>
                {!readOnly && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {adding && !readOnly && (
        <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream-2)] p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Nueva línea</span>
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
            <div className="col-span-12 md:col-span-5">
              <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1">Concepto</label>
              <input
                type="text"
                value={nueva.concepto}
                onChange={(e) => setNueva({ ...nueva, concepto: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
              />
            </div>
            <NumberField label="Cantidad" value={nueva.cantidad} onChange={(v) => setNueva({ ...nueva, cantidad: v })} className="col-span-6 md:col-span-2" />
            <NumberField label="Precio" value={nueva.precio_unitario} onChange={(v) => setNueva({ ...nueva, precio_unitario: v })} className="col-span-6 md:col-span-2" step="0.01" />
            <NumberField label="Dto. %" value={nueva.descuento_pct} onChange={(v) => setNueva({ ...nueva, descuento_pct: v })} className="col-span-6 md:col-span-1" />
            <NumberField label="IVA %" value={nueva.iva_pct} onChange={(v) => setNueva({ ...nueva, iva_pct: v })} className="col-span-6 md:col-span-2" />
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
    </div>
  );
};

interface NumberFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  step?: string;
}
const NumberField = ({ label, value, onChange, className, step }: NumberFieldProps) => (
  <div className={className}>
    <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1">{label}</label>
    <input
      type="number"
      value={value}
      step={step ?? '1'}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-mono focus-ring focus:border-[var(--color-brand-400)] outline-none"
    />
  </div>
);

export default AvisoLineas;
