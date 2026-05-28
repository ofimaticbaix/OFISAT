import { z } from 'zod';
import type { Cliente } from '../../types/database';
import type { ClienteInput } from '../../lib/db/clientes';

// ── Constantes de dominio ────────────────────────────────────────

export const FORMA_PAGO_VALUES = ['contado', 'transferencia', '15', '30', '60', '90'] as const;
export type FormaPago = (typeof FORMA_PAGO_VALUES)[number];

export const FORMA_PAGO_LABELS: Record<FormaPago, string> = {
  contado: 'Contado',
  transferencia: 'Transferencia',
  '15': '15 días',
  '30': '30 días',
  '60': '60 días',
  '90': '90 días',
};

// ── Zod schema del formulario ────────────────────────────────────

const optionalTrim = z.string().trim().optional().or(z.literal(''));

export const clienteFormSchema = z.object({
  razon_social: z.string().trim().min(2, 'Mínimo 2 caracteres').max(200, 'Máximo 200 caracteres'),
  cif: z.string().trim().min(1, 'CIF requerido').max(40, 'Máximo 40 caracteres'),
  contacto_principal: optionalTrim,
  telefono: z.string().trim().min(1, 'Teléfono requerido').max(40, 'Máximo 40 caracteres'),
  movil: z.string().trim().max(40, 'Máximo 40 caracteres').optional().or(z.literal('')),
  whatsapp: z.string().trim().max(40, 'Máximo 40 caracteres').optional().or(z.literal('')),
  telefono_otro: z.string().trim().max(40, 'Máximo 40 caracteres').optional().or(z.literal('')),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, 'Máximo 200 caracteres')
    .email('Email no válido')
    .optional()
    .or(z.literal('')),
  direccion: z.string().trim().min(1, 'Dirección requerida'),
  poblacion: z.string().trim().min(1, 'Población requerida'),
  cp: z.string().trim().min(1, 'Código postal requerido').max(10, 'Máximo 10 caracteres'),
  provincia: optionalTrim,
  pais: z.string().trim().min(1, 'País requerido').default('España'),
  forma_pago: z.enum(FORMA_PAGO_VALUES).default('contado'),
  iva_aplicable: z.coerce
    .number({ message: 'IVA no válido' })
    .min(0, 'Mínimo 0')
    .max(100, 'Máximo 100')
    .default(21),
  tiene_mantenimiento: z.boolean().default(false),
  notas: optionalTrim,
});

export type ClienteFormValues = z.infer<typeof clienteFormSchema>;

// ── Helpers de conversión ────────────────────────────────────────

const emptyToNull = (v: string | undefined | null): string | null => {
  if (v === undefined || v === null) return null;
  const trimmed = v.trim();
  return trimmed.length === 0 ? null : trimmed;
};

/** Convierte un Cliente de DB en los valores por defecto del formulario. */
export const clienteToFormValues = (cliente: Cliente): ClienteFormValues => ({
  razon_social: cliente.razon_social,
  cif: cliente.cif,
  contacto_principal: cliente.contacto_principal ?? '',
  telefono: cliente.telefono,
  movil: cliente.movil ?? '',
  whatsapp: cliente.whatsapp ?? '',
  telefono_otro: cliente.telefono_otro ?? '',
  email: cliente.email ?? '',
  direccion: cliente.direccion,
  poblacion: cliente.poblacion,
  cp: cliente.cp,
  provincia: cliente.provincia ?? '',
  pais: cliente.pais || 'España',
  forma_pago: (FORMA_PAGO_VALUES as readonly string[]).includes(cliente.forma_pago)
    ? (cliente.forma_pago as FormaPago)
    : 'contado',
  iva_aplicable: cliente.iva_aplicable,
  tiene_mantenimiento: cliente.tiene_mantenimiento,
  notas: cliente.notas ?? '',
});

/** Convierte valores del formulario en el payload para createCliente/updateCliente. */
export const formValuesToInput = (values: ClienteFormValues): ClienteInput => ({
  razon_social: values.razon_social.trim(),
  cif: values.cif.trim(),
  contacto_principal: emptyToNull(values.contacto_principal),
  telefono: values.telefono.trim(),
  movil: emptyToNull(values.movil),
  whatsapp: emptyToNull(values.whatsapp),
  telefono_otro: emptyToNull(values.telefono_otro),
  email: emptyToNull(values.email),
  direccion: values.direccion.trim(),
  poblacion: values.poblacion.trim(),
  cp: values.cp.trim(),
  provincia: emptyToNull(values.provincia),
  pais: values.pais.trim() || 'España',
  forma_pago: values.forma_pago,
  iva_aplicable: values.iva_aplicable,
  tiene_mantenimiento: values.tiene_mantenimiento,
  notas: emptyToNull(values.notas),
  archivado: false,
});

export const DEFAULT_CLIENTE_FORM_VALUES: ClienteFormValues = {
  razon_social: '',
  cif: '',
  contacto_principal: '',
  telefono: '',
  movil: '',
  whatsapp: '',
  telefono_otro: '',
  email: '',
  direccion: '',
  poblacion: '',
  cp: '',
  provincia: '',
  pais: 'España',
  forma_pago: 'contado',
  iva_aplicable: 21,
  tiene_mantenimiento: false,
  notas: '',
};
