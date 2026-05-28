import { z } from 'zod';
import type { Maquina } from '../../types/database';
import type { MaquinaInput } from '../../lib/db/maquinas';

const optionalTrim = z.string().trim().optional().or(z.literal(''));

export const maquinaFormSchema = z.object({
  cliente_id: z.string().uuid('Selecciona un cliente'),
  marca: z.string().trim().min(1, 'Marca requerida').max(100, 'Máximo 100 caracteres'),
  modelo: z.string().trim().min(1, 'Modelo requerido').max(100, 'Máximo 100 caracteres'),
  numero_serie: z.string().trim().max(100, 'Máximo 100 caracteres').optional().or(z.literal('')),
  tiene_mantenimiento: z.boolean().default(false),
  ubicacion: z.string().trim().max(200, 'Máximo 200 caracteres').optional().or(z.literal('')),
  direccion: z.string().trim().min(1, 'Dirección requerida').max(200, 'Máximo 200 caracteres'),
  poblacion: z.string().trim().min(1, 'Población requerida').max(120, 'Máximo 120 caracteres'),
  cp: z.string().trim().max(10, 'Máximo 10 caracteres').optional().or(z.literal('')),
  notas: optionalTrim,
});

export type MaquinaFormValues = z.infer<typeof maquinaFormSchema>;

const emptyToNull = (v: string | undefined | null): string | null => {
  if (v === undefined || v === null) return null;
  const trimmed = v.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export const maquinaToFormValues = (maquina: Maquina): MaquinaFormValues => ({
  cliente_id: maquina.cliente_id,
  marca: maquina.marca,
  modelo: maquina.modelo,
  numero_serie: maquina.numero_serie ?? '',
  tiene_mantenimiento: maquina.tiene_mantenimiento,
  ubicacion: maquina.ubicacion ?? '',
  direccion: maquina.direccion,
  poblacion: maquina.poblacion,
  cp: maquina.cp ?? '',
  notas: maquina.notas ?? '',
});

export const formValuesToInput = (values: MaquinaFormValues): MaquinaInput => ({
  cliente_id: values.cliente_id,
  marca: values.marca.trim(),
  modelo: values.modelo.trim(),
  numero_serie: emptyToNull(values.numero_serie),
  tiene_mantenimiento: values.tiene_mantenimiento,
  ubicacion: emptyToNull(values.ubicacion),
  direccion: values.direccion.trim(),
  poblacion: values.poblacion.trim(),
  cp: emptyToNull(values.cp),
  notas: emptyToNull(values.notas),
  archivado: false,
});

export const DEFAULT_MAQUINA_FORM_VALUES: MaquinaFormValues = {
  cliente_id: '',
  marca: '',
  modelo: '',
  numero_serie: '',
  tiene_mantenimiento: false,
  ubicacion: '',
  direccion: '',
  poblacion: '',
  cp: '',
  notas: '',
};
