// ─────────────────────────────────────────────────────────────
// Helpers compartidos entre importadores (clientes, máquinas…).
// Sin React, sin Supabase: solo parsing + IO.
// ─────────────────────────────────────────────────────────────

// Límites duros para evitar congelar el main thread o spamear la BD.
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ROWS = 10_000;
export const MAX_CELL_CHARS = 1_000;

export const truncateCell = (s: string): string =>
  s.length > MAX_CELL_CHARS ? s.slice(0, MAX_CELL_CHARS) : s;

/**
 * Normaliza un header para auto-detect: NFD + sin diacríticos +
 * lowercase + sin espacios/separadores comunes.
 *   "Razón Social" → "razonsocial"
 *   "CIF / NIF"   → "cifnif"
 */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s_\-./]+/g, '')
    .trim();

// ── Heurísticas de contenido reutilizables ─────────────────
export const looksLikeEmail = (s: string): boolean => /^\S+@\S+\.\S+$/.test(s);
export const looksLikeCif = (s: string): boolean =>
  /^[A-Za-z]\d{8}$/.test(s.trim()) || /^\d{8}[A-Za-z]$/.test(s.trim());
export const looksLikeCp = (s: string): boolean => /^\d{5}$/.test(s.trim());
export const looksLikePhone = (s: string): boolean =>
  /^[+\d][\d\s.()-]{6,18}$/.test(s.trim()) && /\d{6,}/.test(s);

// ── Parser CSV ───────────────────────────────────────────────
const parseCsvText = (text: string): string[][] => {
  // Strip BOM si está presente (Excel for Mac / Windows exports).
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  // Detecta separador: ',' o ';' por mayoría.
  const sep = (text.match(/;/g)?.length ?? 0) > (text.match(/,/g)?.length ?? 0) ? ';' : ',';
  const out: string[][] = [];
  // Acepta CR, LF y CRLF.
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
  while (out.length && out[out.length - 1].every((c) => c === '')) out.pop();
  return out;
};

// ── Parser unificado de archivo ──────────────────────────────
export interface ParsedFile {
  rows: string[][];
  filename: string;
}

export const parseFile = async (file: File): Promise<ParsedFile> => {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `El archivo pesa ${(file.size / 1024 / 1024).toFixed(1)} MB. Límite: ${MAX_FILE_BYTES / 1024 / 1024} MB.`,
    );
  }

  const name = file.name.toLowerCase();
  let rows: string[][];

  if (name.endsWith('.csv') || name.endsWith('.txt') || file.type.includes('csv')) {
    rows = parseCsvText(await file.text());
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
      'Formato .xls (Excel 97-2003) no soportado. Guarda como .xlsx o exporta a CSV.',
    );
  } else {
    throw new Error(`Formato no soportado: ${file.name}. Usa .xlsx o .csv.`);
  }

  if (rows.length > MAX_ROWS) {
    throw new Error(
      `El archivo tiene ${rows.length} filas. Límite: ${MAX_ROWS}. Divide en partes más pequeñas.`,
    );
  }

  return { rows, filename: file.name };
};

// ── Descarga de CSV (errors report) ──────────────────────────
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

// ── CSV escaping helper ─────────────────────────────────────
export const csvCell = (s: string): string => `"${s.replace(/"/g, '""')}"`;
