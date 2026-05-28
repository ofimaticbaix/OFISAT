import { z } from 'zod';
import type { Role } from '../../types/database';

// ── Zod schemas ──────────────────────────────────────────────────

export const personalDataSchema = z.object({
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres').max(120, 'Máximo 120 caracteres'),
  apellidos: z
    .string()
    .trim()
    .max(120, 'Máximo 120 caracteres')
    .optional()
    .or(z.literal('')),
  telefono: z
    .string()
    .trim()
    .max(40, 'Máximo 40 caracteres')
    .optional()
    .or(z.literal('')),
});

export type PersonalDataValues = z.infer<typeof personalDataSchema>;

export const passwordSchema = z
  .object({
    current: z.string().min(1, 'Introduce tu contraseña actual'),
    next: z.string().min(8, 'Mínimo 8 caracteres').max(200, 'Máximo 200 caracteres'),
    confirm: z.string().min(1, 'Confirma la nueva contraseña'),
  })
  .refine((v) => v.next === v.confirm, {
    message: 'Las contraseñas no coinciden',
    path: ['confirm'],
  });

export type PasswordValues = z.infer<typeof passwordSchema>;

// ── UI helpers ───────────────────────────────────────────────────

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  supervisor: 'Supervisor',
  oficina: 'Oficina',
  tecnico: 'Técnico',
};

export const roleBadgeClass = (role: Role): string => {
  switch (role) {
    case 'admin':
      return 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]';
    case 'supervisor':
      return 'bg-[var(--color-info-soft)] text-[var(--color-info)]';
    case 'oficina':
      return 'bg-[var(--color-info-soft)] text-[var(--color-info)]/80';
    case 'tecnico':
      return 'bg-[var(--color-cream-3)] text-[var(--color-text-soft)]';
  }
};

export const initialsOf = (nombre: string, apellidos: string | null): string => {
  const a = nombre.trim().charAt(0);
  const b = (apellidos ?? '').trim().charAt(0);
  return (a + b || a || '?').toUpperCase();
};

export const fullName = (nombre: string, apellidos: string | null): string =>
  apellidos ? `${nombre} ${apellidos}` : nombre;
