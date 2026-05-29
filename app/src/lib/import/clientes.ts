// ─────────────────────────────────────────────────────────────
// Importador de clientes — helpers específicos.
//
// El parsing genérico (CSV/XLSX), normalize y heurísticas de
// contenido viven en ./_shared. Aquí solo:
//   - field aliases + autoDetectMap específico de clientes
//   - validateRows con reglas del schema de clientes
//   - insertBatch con retry granular
//   - errorsToCsv
// ─────────────────────────────────────────────────────────────

import { supabase } from '../supabase';
import {
  looksLikeCif,
  looksLikeCp,
  looksLikeEmail,
  looksLikePhone,
  normalize,
  csvCell,
  type ParsedFile,
} from './_shared';

export type { ParsedFile };
export { parseFile, downloadCsv } from './_shared';

// ── Campos importables ───────────────────────────────────────
export type ClienteField =
  | 'razon_social'
  | 'cif'
  | 'email'
  | 'telefono'
  | 'movil'
  | 'whatsapp'
  | 'direccion'
  | 'cp'
  | 'poblacion'
  | 'provincia'
  | 'notas';

export const FIELD_LABELS: Record<ClienteField, string> = {
  razon_social: 'Razón social',
  cif: 'CIF / NIF',
  email: 'Email',
  telefono: 'Teléfono',
  movil: 'Móvil',
  whatsapp: 'WhatsApp',
  direccion: 'Dirección',
  cp: 'Código postal',
  poblacion: 'Población',
  provincia: 'Provincia',
  notas: 'Notas',
};

export const REQUIRED_FIELDS: ClienteField[] = [
  'razon_social',
  'cif',
  'telefono',
  'direccion',
  'cp',
  'poblacion',
];

// ── Auto-detect aliases ──────────────────────────────────────
const FIELD_ALIASES: Record<ClienteField, readonly string[]> = {
  razon_social: ['razonsocial', 'razon', 'nombre', 'empresa', 'cliente', 'clientes', 'denominacion', 'nombrefiscal', 'nombrecliente', 'fiscalname'],
  cif: ['cif', 'nif', 'dni', 'idfiscal', 'cifnif', 'cifempresa', 'taxid'],
  email: ['email', 'mail', 'correo', 'correoelectronico', 'emailcontacto'],
  telefono: ['telefono', 'tel', 'phone', 'telef', 'fijo', 'telefonofijo'],
  movil: ['movil', 'mobile', 'celular', 'tlfmovil', 'telefonomovil'],
  whatsapp: ['whatsapp', 'wa', 'wsp', 'wapp'],
  direccion: ['direccion', 'address', 'calle', 'domicilio', 'dir'],
  cp: ['cp', 'codpostal', 'codigopostal', 'postal', 'zip', 'zipcode'],
  poblacion: ['poblacion', 'localidad', 'ciudad', 'municipio', 'city', 'town'],
  provincia: ['provincia', 'province', 'estado', 'state'],
  notas: ['notas', 'observaciones', 'comentarios', 'notes', 'descripcion', 'description'],
};

export type Mapping = (ClienteField | null)[];

export const autoDetectMap = (rows: string[][]): Mapping => {
  if (rows.length === 0) return [];
  const headers = rows[0];
  const sample = rows.slice(1, 8);
  const used = new Set<ClienteField>();
  const map: Mapping = headers.map(() => null);

  // Tier 1: header alias matching
  for (let i = 0; i < headers.length; i++) {
    const h = normalize(headers[i] ?? '');
    if (!h) continue;
    for (const [field, aliases] of Object.entries(FIELD_ALIASES) as [ClienteField, readonly string[]][]) {
      if (used.has(field)) continue;
      if (aliases.includes(h)) { map[i] = field; used.add(field); break; }
      if (aliases.some((a) => a.length >= 4 && h.includes(a))) {
        map[i] = field; used.add(field); break;
      }
    }
  }

  // Tier 2: content heuristics
  for (let i = 0; i < headers.length; i++) {
    if (map[i]) continue;
    const cells = sample.map((r) => r[i]?.toString() ?? '').filter((c) => c.length > 0);
    if (cells.length === 0) continue;
    const score = (pred: (s: string) => boolean): number =>
      cells.filter(pred).length / cells.length;

    if (!used.has('email') && score(looksLikeEmail) > 0.6) { map[i] = 'email'; used.add('email'); continue; }
    if (!used.has('cif') && score(looksLikeCif) > 0.6) { map[i] = 'cif'; used.add('cif'); continue; }
    if (!used.has('cp') && score(looksLikeCp) > 0.6) { map[i] = 'cp'; used.add('cp'); continue; }
    if (!used.has('telefono') && score(looksLikePhone) > 0.6) { map[i] = 'telefono'; used.add('telefono'); continue; }
  }

  return map;
};

// ── Validación ────────────────────────────────────────────────
export interface ValidatedRow {
  index: number;
  data: Partial<Record<ClienteField, string>>;
  errors: string[];
}

const cleanCell = (s: string | undefined): string => (s ?? '').toString().trim();

export const validateRows = (
  rows: string[][],
  mapping: Mapping,
  hasHeader: boolean,
): ValidatedRow[] => {
  const dataRows = hasHeader ? rows.slice(1) : rows;
  return dataRows.map((row, idx) => {
    const data: Partial<Record<ClienteField, string>> = {};
    mapping.forEach((field, colIdx) => {
      if (!field) return;
      const value = cleanCell(row[colIdx]);
      if (value) data[field] = value;
    });

    const errors: string[] = [];
    for (const req of REQUIRED_FIELDS) {
      if (!data[req]) errors.push(`Falta ${FIELD_LABELS[req]}`);
    }
    if (data.email && !looksLikeEmail(data.email)) errors.push('Email no válido');
    if (data.razon_social && data.razon_social.length < 2) errors.push('Razón social demasiado corta');

    return { index: idx + 1, data, errors };
  }).filter((r) => Object.keys(r.data).length > 0 || r.errors.length > 0);
};

// ── Insert con retry granular ────────────────────────────────
export interface InsertResult {
  inserted: number;
  failed: number;
  failedDetails: Array<{ index: number; error: string }>;
}

const BATCH_SIZE = 50;

const buildPayload = (r: ValidatedRow, orgId: string, userId: string): Record<string, unknown> => ({
  ...r.data,
  org_id: orgId,
  created_by: userId,
  pais: 'España',
});

export const insertBatch = async (
  validRows: ValidatedRow[],
  orgId: string,
  userId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<InsertResult> => {
  const result: InsertResult = { inserted: 0, failed: 0, failedDetails: [] };
  for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
    const batch = validRows.slice(i, i + BATCH_SIZE);
    const payload = batch.map((r) => buildPayload(r, orgId, userId));
    const { error } = await supabase.from('clientes').insert(payload);
    if (!error) {
      result.inserted += batch.length;
      if (onProgress) onProgress(i + batch.length, validRows.length);
      continue;
    }
    // Retry row-by-row para identificar al culpable.
    let intraDone = 0;
    for (const row of batch) {
      const { error: rowErr } = await supabase.from('clientes').insert(buildPayload(row, orgId, userId));
      if (rowErr) {
        result.failed += 1;
        result.failedDetails.push({ index: row.index, error: rowErr.message });
      } else {
        result.inserted += 1;
      }
      intraDone += 1;
      if (onProgress) onProgress(i + intraDone, validRows.length);
    }
  }
  return result;
};

// ── CSV de errores ───────────────────────────────────────────
export const errorsToCsv = (validated: ValidatedRow[]): string => {
  const errored = validated.filter((r) => r.errors.length > 0);
  if (errored.length === 0) return '';
  const fields: ClienteField[] = ['razon_social', 'cif', 'email', 'telefono', 'cp', 'poblacion'];
  const head = ['Fila', ...fields.map((f) => FIELD_LABELS[f]), 'Errores'].join(',');
  const lines = errored.map((r) => {
    const cells = [
      String(r.index),
      ...fields.map((f) => csvCell(r.data[f] ?? '')),
      csvCell(r.errors.join('; ')),
    ];
    return cells.join(',');
  });
  return [head, ...lines].join('\n');
};
