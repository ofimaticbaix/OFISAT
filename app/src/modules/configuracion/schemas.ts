import { z } from 'zod';
import type { Plan } from '../../types/database';

// ── Zod schemas ──────────────────────────────────────────────────

export const orgDataSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres').max(160, 'Máximo 160 caracteres'),
  cif: z
    .string()
    .trim()
    .max(40, 'Máximo 40 caracteres')
    .optional()
    .or(z.literal('')),
});

export type OrgDataValues = z.infer<typeof orgDataSchema>;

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
