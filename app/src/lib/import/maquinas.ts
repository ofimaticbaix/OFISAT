// ─────────────────────────────────────────────────────────────
// Importador de máquinas — helpers específicos.
//
// Diferencia clave vs clientes: cada máquina pertenece a un cliente
// existente, por lo que necesitamos un paso extra:
//   - El archivo puede tener una columna `cliente` (razón social o CIF)
//   - Antes de validar, cargamos todos los clientes de la org y
//     intentamos hacer match. Cliente no encontrado → fila inválida
//     con error accionable.
// ─────────────────────────────────────────────────────────────

import { supabase } from '../supabase';
import {
  looksLikeCif,
  looksLikeCp,
  normalize,
  csvCell,
  type ParsedFile,
} from './_shared';

export type { ParsedFile };
export { parseFile, downloadCsv } from './_shared';

// ── Campos importables ───────────────────────────────────────
export type MaquinaField =
  | 'cliente_match'   // ← clave especial: contenido se matchea con clientes
  | 'marca'
  | 'modelo'
  | 'numero_serie'
  | 'tiene_mantenimiento'
  | 'ubicacion'
  | 'direccion'
  | 'cp'
  | 'poblacion'
  | 'notas';

export const FIELD_LABELS: Record<MaquinaField, string> = {
  cliente_match: 'Cliente (razón social o CIF)',
  marca: 'Marca',
  modelo: 'Modelo',
  numero_serie: 'Nº de serie',
  tiene_mantenimiento: 'Tiene mantenimiento',
  ubicacion: 'Ubicación',
  direccion: 'Dirección',
  cp: 'Código postal',
  poblacion: 'Población',
  notas: 'Notas',
};

// Required según schema BD: cliente_id (FK), marca, modelo, direccion, poblacion
export const REQUIRED_FIELDS: MaquinaField[] = [
  'cliente_match',
  'marca',
  'modelo',
  'direccion',
  'poblacion',
];

// ── Auto-detect aliases ──────────────────────────────────────
const FIELD_ALIASES: Record<MaquinaField, readonly string[]> = {
  cliente_match: [
    'cliente', 'clientes', 'razonsocial', 'razon', 'nombrefiscal',
    'denominacion', 'empresa', 'titular', 'propietario', 'fiscalname',
    'cif', 'nif', 'idfiscal',
  ],
  marca: ['marca', 'brand', 'fabricante', 'maker', 'manufacturer'],
  modelo: ['modelo', 'model', 'tipo'],
  numero_serie: ['numeroserie', 'numserie', 'nserie', 'serial', 'serialnumber', 'sn'],
  tiene_mantenimiento: ['mantenimiento', 'tienemantenimiento', 'contrato', 'maintenance'],
  ubicacion: ['ubicacion', 'location', 'sala', 'planta', 'piso'],
  direccion: ['direccion', 'address', 'calle', 'domicilio', 'dir'],
  cp: ['cp', 'codpostal', 'codigopostal', 'postal', 'zip'],
  poblacion: ['poblacion', 'localidad', 'ciudad', 'municipio', 'city'],
  notas: ['notas', 'observaciones', 'comentarios', 'notes', 'descripcion'],
};

export type Mapping = (MaquinaField | null)[];

export const autoDetectMap = (rows: string[][]): Mapping => {
  if (rows.length === 0) return [];
  const headers = rows[0];
  const sample = rows.slice(1, 8);
  const used = new Set<MaquinaField>();
  const map: Mapping = headers.map(() => null);

  // Tier 1: header alias matching
  for (let i = 0; i < headers.length; i++) {
    const h = normalize(headers[i] ?? '');
    if (!h) continue;
    for (const [field, aliases] of Object.entries(FIELD_ALIASES) as [MaquinaField, readonly string[]][]) {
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
    if (!used.has('cp') && score(looksLikeCp) > 0.6) { map[i] = 'cp'; used.add('cp'); continue; }
    if (!used.has('cliente_match') && score(looksLikeCif) > 0.6) {
      map[i] = 'cliente_match';
      used.add('cliente_match');
      continue;
    }
  }

  return map;
};

// ── Cargar clientes de la org para resolver matches ──────────
export interface ClienteIndex {
  byNorm: Map<string, { id: string; razon_social: string }>; // razon_social normalizada → cliente
  byCif: Map<string, { id: string; razon_social: string }>;  // CIF normalizado → cliente
}

/**
 * Carga TODOS los clientes activos de la org y construye índices por
 * razón social normalizada y por CIF.
 *
 * Pagina en batches de 1000 para soportar orgs grandes sin truncar
 * silenciosamente (límite real: 50000, suficiente para todos los
 * planes razonables).
 */
export const loadClientesIndex = async (orgId: string): Promise<ClienteIndex> => {
  const PAGE = 1000;
  const HARD_CAP = 50_000;
  const byNorm = new Map<string, { id: string; razon_social: string }>();
  const byCif = new Map<string, { id: string; razon_social: string }>();

  let from = 0;
  while (from < HARD_CAP) {
    const { data, error } = await supabase
      .from('clientes')
      .select('id, razon_social, cif')
      .eq('org_id', orgId)
      .eq('archivado', false) // no matchear clientes archivados
      .order('razon_social')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    const batch = (data ?? []) as Array<{ id: string; razon_social: string; cif: string | null }>;
    for (const c of batch) {
      const entry = { id: c.id, razon_social: c.razon_social };
      byNorm.set(normalize(c.razon_social), entry);
      if (c.cif) byCif.set(normalize(c.cif), entry);
    }
    if (batch.length < PAGE) break;
    from += PAGE;
  }
  return { byNorm, byCif };
};

const matchCliente = (value: string, index: ClienteIndex): { id: string; razon_social: string } | null => {
  const n = normalize(value);
  if (!n) return null;
  return index.byCif.get(n) ?? index.byNorm.get(n) ?? null;
};

// ── Validación ────────────────────────────────────────────────
export interface ValidatedRow {
  index: number;
  data: Partial<Record<MaquinaField, string>> & { cliente_id?: string };
  matchedClienteName?: string;
  errors: string[];
}

const cleanCell = (s: string | undefined): string => (s ?? '').toString().trim();

const parseBoolean = (s: string): boolean => {
  const v = normalize(s);
  return ['true', 'si', 'sí', 's', 'yes', 'y', '1', 'x'].includes(v);
};

export const validateRows = (
  rows: string[][],
  mapping: Mapping,
  hasHeader: boolean,
  clienteIndex: ClienteIndex,
): ValidatedRow[] => {
  const dataRows = hasHeader ? rows.slice(1) : rows;
  return dataRows.map((row, idx) => {
    const data: Partial<Record<MaquinaField, string>> & { cliente_id?: string } = {};
    let matchedClienteName: string | undefined;
    let clienteRawValue: string | undefined;

    mapping.forEach((field, colIdx) => {
      if (!field) return;
      const value = cleanCell(row[colIdx]);
      if (!value) return;
      if (field === 'cliente_match') {
        clienteRawValue = value;
        const match = matchCliente(value, clienteIndex);
        if (match) {
          data.cliente_id = match.id;
          matchedClienteName = match.razon_social;
        }
        return; // No guardamos cliente_match en data: solo el FK resuelto
      }
      data[field] = value;
    });

    const errors: string[] = [];
    if (clienteRawValue && !data.cliente_id) {
      errors.push(`Cliente "${clienteRawValue}" no encontrado — créalo antes de importar la máquina`);
    } else if (!clienteRawValue) {
      errors.push('Falta Cliente (razón social o CIF)');
    }
    for (const req of REQUIRED_FIELDS) {
      if (req === 'cliente_match') continue; // ya gestionado arriba
      if (!data[req]) errors.push(`Falta ${FIELD_LABELS[req]}`);
    }

    return { index: idx + 1, data, matchedClienteName, errors };
  }).filter((r) => Object.keys(r.data).length > 0 || r.errors.length > 0);
};

// ── Insert con retry granular ────────────────────────────────
export interface InsertResult {
  inserted: number;
  failed: number;
  failedDetails: Array<{ index: number; error: string }>;
}

const BATCH_SIZE = 50;

const buildPayload = (r: ValidatedRow, orgId: string, userId: string): Record<string, unknown> => {
  const { ...rest } = r.data;
  return {
    ...rest,
    tiene_mantenimiento: r.data.tiene_mantenimiento
      ? parseBoolean(r.data.tiene_mantenimiento)
      : false,
    org_id: orgId,
    created_by: userId,
  };
};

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
    const { error } = await supabase.from('maquinas').insert(payload);
    if (!error) {
      result.inserted += batch.length;
      if (onProgress) onProgress(i + batch.length, validRows.length);
      continue;
    }
    let intraDone = 0;
    for (const row of batch) {
      const { error: rowErr } = await supabase.from('maquinas').insert(buildPayload(row, orgId, userId));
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
  const fields: MaquinaField[] = ['marca', 'modelo', 'numero_serie', 'direccion', 'poblacion'];
  const head = ['Fila', 'Cliente', ...fields.map((f) => FIELD_LABELS[f]), 'Errores'].join(',');
  const lines = errored.map((r) => {
    const cells = [
      String(r.index),
      csvCell(r.matchedClienteName ?? ''),
      ...fields.map((f) => csvCell(r.data[f] ?? '')),
      csvCell(r.errors.join('; ')),
    ];
    return cells.join(',');
  });
  return [head, ...lines].join('\n');
};
