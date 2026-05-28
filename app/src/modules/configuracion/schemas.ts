import { z } from 'zod';
import type { Plan } from '../../types/database';

// ── Zod schemas ──────────────────────────────────────────────────

const optional = z.string().trim().optional().or(z.literal(''));

export const orgDataSchema = z.object({
  // Identidad
  name: z.string().trim().min(2, 'Mínimo 2 caracteres').max(160, 'Máximo 160 caracteres'),
  cif: z.string().trim().min(1, 'CIF requerido').max(40, 'Máximo 40 caracteres'),
  // Dirección fiscal (requerida para facturar)
  direccion: z.string().trim().min(1, 'Dirección requerida').max(200, 'Máximo 200 caracteres'),
  cp: z.string().trim().min(1, 'CP requerido').max(10, 'Máximo 10 caracteres'),
  poblacion: z.string().trim().min(1, 'Población requerida').max(120, 'Máximo 120 caracteres'),
  provincia: optional,
  pais: z.string().trim().min(1, 'País requerido').max(80).default('España'),
  // Contacto facturación
  email_facturacion: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .email('Email no válido')
    .optional()
    .or(z.literal('')),
  telefono: optional,
  // Bancario
  iban: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Z0-9 ]*$/i, 'IBAN: solo letras, números y espacios')
    .optional()
    .or(z.literal('')),
  // Branding
  logo_url: z.string().trim().max(500).url('URL no válida').optional().or(z.literal('')),
  pie_factura: z.string().trim().max(500).optional().or(z.literal('')),
});

export type OrgDataValues = z.infer<typeof orgDataSchema>;

// ── Facturación (numeración + IVA) ───────────────────────────────

export const facturacionSchema = z.object({
  avisos_serie_default: z
    .string()
    .trim()
    .min(1, 'Requerido')
    .max(10, 'Máximo 10 caracteres')
    .regex(/^[A-Z0-9/_-]+$/i, 'Solo letras, números, guiones y barras'),
  facturas_serie_default: z
    .string()
    .trim()
    .min(1, 'Requerido')
    .max(10, 'Máximo 10 caracteres')
    .regex(/^[A-Z0-9/_-]+$/i, 'Solo letras, números, guiones y barras'),
  facturas_iva_default: z.coerce
    .number({ message: 'IVA no válido' })
    .min(0, 'Mínimo 0')
    .max(100, 'Máximo 100'),
});

export type FacturacionValues = z.infer<typeof facturacionSchema>;

// ── UI helpers ───────────────────────────────────────────────────

export const PLAN_LABELS: Record<Plan, string> = {
  trial: 'Trial',
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

export const planBadgeClass = (plan: Plan): string => {
  switch (plan) {
    case 'trial':
      return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
    case 'starter':
      return 'bg-[var(--color-info-soft)] text-[var(--color-info)]';
    case 'pro':
      return 'bg-[var(--color-brand-100)] text-[var(--color-brand-700)]';
    case 'enterprise':
      return 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]';
  }
};

// Devuelve días restantes hasta `trialEndsAt`, o null si no hay fecha.
export const daysUntil = (iso: string | null): number | null => {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  const now = Date.now();
  if (Number.isNaN(end)) return null;
  const diff = end - now;
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.max(0, Math.ceil(diff / oneDay));
};
