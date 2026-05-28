import { useEffect, useState } from 'react';
import { z } from 'zod';

// ── Filtros listado ──────────────────────────────────────────────

export const filtroEstadoSchema = z.enum(['all', 'pagadas', 'pendientes']);
export type FiltroEstado = z.infer<typeof filtroEstadoSchema>;

// ── Wizard: pasos ────────────────────────────────────────────────

export const wizardSelectClienteSchema = z.object({
  clienteId: z.string().uuid('Selecciona un cliente'),
});
export type WizardSelectClienteValues = z.infer<typeof wizardSelectClienteSchema>;

// ── Helpers de formateo ──────────────────────────────────────────

const EUR_FORMATTER = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatEur = (n: number | null | undefined): string => {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return EUR_FORMATTER.format(n);
};

const DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return DATE_FORMATTER.format(d);
};

const DATETIME_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatDateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return DATETIME_FORMATTER.format(d);
};

export const numeroMonoFactura = (serie: string, numero: number): string =>
  `${serie}-${String(numero).padStart(5, '0')}`;

export const numeroMonoAviso = (serie: string, numero: number): string =>
  `${serie}-${String(numero).padStart(4, '0')}`;

// ── Hook: debounced value (local al sandbox) ─────────────────────

export const useDebouncedValue = <T,>(value: T, delay = 300): T => {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(handle);
  }, [value, delay]);
  return debounced;
};

// ── Filtros locales (cliente-side) ───────────────────────────────

export const isInDateRange = (iso: string, desde: string, hasta: string): boolean => {
  if (!desde && !hasta) return true;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  if (desde) {
    const d = new Date(desde).getTime();
    if (t < d) return false;
  }
  if (hasta) {
    const h = new Date(hasta).getTime() + 24 * 60 * 60 * 1000 - 1;
    if (t > h) return false;
  }
  return true;
};

export const matchesSearch = (
  haystack: string,
  needle: string,
): boolean => {
  if (!needle.trim()) return true;
  return haystack.toLowerCase().includes(needle.trim().toLowerCase());
};

// ── Mes actual (clave 'YYYY-MM') ─────────────────────────────────

export const isSameMonthAsNow = (iso: string): boolean => {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
};
