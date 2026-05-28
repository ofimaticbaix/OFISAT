import { z } from 'zod';
import type { Role } from '../../types/database';

// ── Zod schemas ──────────────────────────────────────────────────

export const roleSchema = z.enum(['admin', 'supervisor', 'oficina', 'tecnico']);

export const editProfileSchema = z.object({
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres'),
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
  role: roleSchema.optional(),
  activo: z.boolean().optional(),
});

export type EditProfileValues = z.infer<typeof editProfileSchema>;

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email no válido'),
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres'),
  apellidos: z
    .string()
    .trim()
    .max(120, 'Máximo 120 caracteres')
    .optional()
    .or(z.literal('')),
  role: roleSchema,
});

export type InviteValues = z.infer<typeof inviteSchema>;

// ── UI helpers (labels + badge classes) ──────────────────────────

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  supervisor: 'Supervisor',
  oficina: 'Oficina',
  tecnico: 'Técnico',
};

export const ROLE_ORDER: Role[] = ['admin', 'supervisor', 'oficina', 'tecnico'];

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
