// ─────────────────────────────────────────────────────────────
// Importador de clientes — helpers puros (sin React).
//
// Responsabilidades:
//   - parseFile()   → File → string[][] (matriz de strings)
//   - autoDetectMap() → cabeceras + muestras → mapeo sugerido
//   - validateRows() → matriz + mapeo → filas válidas + errores
//   - insertBatch()  → inserciones a Supabase en batches
//   - errorsToCsv()  → CSV descargable de errores
// ─────────────────────────────────────────────────────────────

import { supabase } from '../supabase';

// ── Campos de cliente importables (subset del schema) ──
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

// ── Alias para auto-detect (header normalizado) ──
const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_\-./]+/g, '')
    .trim();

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

// ── Heurística por contenido (cuando el header no es claro) ──
const looksLikeEmail = (s: string): boolean => /^\S+@\S+\.\S+$/.test(s);
const looksLikeCif = (s: string): boolean => /^[A-Za-z]\d{8}$/.test(s.trim()) || /^\d{8}[A-Za-z]$/.test(s.trim());
const looksLikeCp = (s: string): boolean => /^\d{5}$/.test(s.trim());
const looksLikePhone = (s: string): boolean => /^[+\d][\d\s.()-]{6,18}$/.test(s.trim()) && /\d{6,}/.test(s);

// ── Parser de archivo ─────────────────────────────────────────
export interface ParsedFile {
  rows: string[][];
  filename: string;
}

// Límites duros para evitar congelar el main thread o spamear la BD.
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ROWS = 10_000;
const MAX_CELL_CHARS = 1_000;

const truncateCell = (s: string): string =>
  s.length > MAX_CELL_CHARS ? s.slice(0, MAX_CELL_CHARS) : s;

const parseCsvText = (text: string): string[][] => {
  // Strip BOM si está presente (Excel for Mac, exports de Windows).
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  // CSV simple: respeta comillas, separa por coma o punto y coma.
  const sep = (text.match(/;/g)?.length ?? 0) > (text.match(/,/g)?.length ?? 0) ? ';' : ',';
  const out: string[][] = [];
  // Acepta CR, LF y CRLF (Excel for Mac usa solo CR).
  for (const raw of text.split(/\r\n|\r|\n/)) {
    if (!raw.length && out.length) continue;
    const row: string[] = [];
    let inQuote = false;
    let cur = '';
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (inQuote) {
        if (ch === '"' && raw[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') { inQuote = false; }
        else cur += ch;
      } else {
        if (ch === '"') inQuote = true;
        else if (ch === sep) { row.push(cur); cur = ''; }
        else cur += ch;
      }
    }
    row.push(cur);
    out.push(row.map((c) => truncateCell(c.trim())));
  }
  // Filtrar filas totalmente vacías al final
  while (out.length && out[out.length - 1].every((c) => c === '')) out.pop();
  return out;
};

export const parseFile = async (file: File): Promise<ParsedFile> => {
  // Guard de tamaño: archivos absurdos pueden congelar el navegador.
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `El archivo pesa ${(file.size / 1024 / 1024).toFixed(1)} MB. Límite: ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
    );
  }

  const name = file.name.toLowerCase();
  let rows: string[][];

  if (name.endsWith('.csv') || name.endsWith('.txt') || file.type.includes('csv')) {
    const text = await file.text();
    rows = parseCsvText(text);
  } else if (name.endsWith('.xlsx') || file.type.includes('spreadsheet') || file.type.includes('excel')) {
    const { default: readXlsxFile } = await import('read-excel-file/browser');
    // Los types upstream declaran Sheet[] pero por defecto devuelve Row[].
    type RawCell = string | number | boolean | Date | null;
    const sheet = (await readXlsxFile(file)) as unknown as RawCell[][];
    rows = sheet.map((row) =>
      row.map((cell) => {
        if (cell === null || cell === undefined) return '';
        if (cell instanceof Date) return cell.toISOString().slice(0, 10);
        return truncateCell(String(cell));
      }),
    );
  } else if (name.endsWith('.xls')) {
    throw new Error(
      'Formato .xls (Excel 97-2003) no soportado. Abre el archivo en Excel y guárdalo como .xlsx, o expórtalo como CSV.',
    );
  } else {
    throw new Error(`Formato no soportado: ${file.name}. Usa .xlsx o .csv.`);
  }

  // Guard de número de filas (excluye header).
  if (rows.length > MAX_ROWS) {
    throw new Error(
      `El archivo tiene ${rows.length} filas. Límite: ${MAX_ROWS}. Divide el archivo en partes más pequeñas.`,
    );
  }

  return { rows, filename: file.name };
};

// ── Auto-detect mapping ──────────────────────────────────────
export type Mapping = (ClienteField | null)[]; // length = cols; null = ignorar

export const autoDetectMap = (rows: string[][]): Mapping => {
  if (rows.length === 0) return [];
  const headers = rows[0];
  const sample = rows.slice(1, 8); // primeras 7 filas de datos

  const used = new Set<ClienteField>();
  const map: Mapping = headers.map(() => null);

  // 1. Match por header normalizado
  for (let i = 0; i < headers.length; i++) {
    const h = normalize(headers[i] ?? '');
    if (!h) continue;
    for (const [field, aliases] of Object.entries(FIELD_ALIASES) as [ClienteField, readonly string[]][]) {
      if (used.has(field)) continue;
      if (aliases.includes(h)) { map[i] = field; used.add(field); break; }
      // Match parcial (alias contenido en header normalizado)
      if (aliases.some((a) => a.length >= 4 && h.includes(a))) {
        map[i] = field; used.add(field); break;
      }
    }
  }

  // 2. Fallback por contenido para columnas sin asignar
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
  index: number; // índice 1-based de la fila en el archivo original (excluyendo header)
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
    if (data.email && !looksLikeEmail(data.email)) {
      errors.push('Email no válido');
    }
    if (data.razon_social && data.razon_social.length < 2) {
      errors.push('Razón social demasiado corta');
    }

    return { index: idx + 1, data, errors };
  }).filter((r) => Object.keys(r.data).length > 0 || r.errors.length > 0);
};

// ── Insert en batches ────────────────────────────────────────
export interface InsertResult {
  inserted: number;
  failed: number;
  failedDetails: Array<{ index: number; error: string }>;
}

const BATCH_SIZE = 50;

// Construye el payload de inserción a partir de una fila validada.
// Centralizado para que org_id y created_by se aplicasen DESPUÉS del
// data (impide que un CSV con columna 'org_id' sobrescriba el real).
const buildPayload = (
  r: ValidatedRow,
  orgId: string,
  userId: string,
): Record<string, unknown> => ({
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

    // Batch falló: reintentamos fila por fila para identificar al culpable
    // y salvar las demás. Más lento pero permite reportes accionables
    // ("la fila 47 tiene CIF inválido") en lugar de "las 50 fallaron".
    let intraDone = 0;
    for (const row of batch) {
      const { error: rowErr } = await supabase
        .from('clientes')
        .insert(buildPayload(row, orgId, userId));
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

// ── Exportar errores a CSV ───────────────────────────────────
export const errorsToCsv = (validated: ValidatedRow[]): string => {
  const errored = validated.filter((r) => r.errors.length > 0);
  if (errored.length === 0) return '';
  const fields: ClienteField[] = ['razon_social', 'cif', 'email', 'telefono', 'cp', 'poblacion'];
  const head = ['Fila', ...fields.map((f) => FIELD_LABELS[f]), 'Errores'].join(',');
  const lines = errored.map((r) => {
    const cells = [
      String(r.index),
      ...fields.map((f) => `"${(r.data[f] ?? '').replace(/"/g, '""')}"`),
      `"${r.errors.join('; ').replace(/"/g, '""')}"`,
    ];
    return cells.join(',');
  });
  return [head, ...lines].join('\n');
};

export const downloadCsv = (content: string, filename: string): void => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
