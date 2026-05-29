import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  autoDetectMap,
  downloadCsv,
  errorsToCsv,
  FIELD_LABELS,
  insertBatch,
  parseFile,
  REQUIRED_FIELDS,
  validateRows,
  type ClienteField,
  type Mapping,
  type ValidatedRow,
} from '../../../lib/import/clientes';
import { useAuthStore } from '../../../store/authStore';

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

type Step = 'upload' | 'map' | 'validate' | 'importing' | 'done';

const FIELD_OPTIONS: { value: ClienteField | ''; label: string }[] = [
  { value: '', label: '— Ignorar columna —' },
  ...(Object.keys(FIELD_LABELS) as ClienteField[]).map((f) => ({
    value: f,
    label: FIELD_LABELS[f] + (REQUIRED_FIELDS.includes(f) ? ' *' : ''),
  })),
];

const ImportarClientesModal = ({ open, onClose, onImported }: Props) => {
  const profile = useAuthStore((s) => s.profile);
  const orgId = useAuthStore((s) => s.organization?.id ?? null);
  const userId = profile?.id ?? null;

  const [step, setStep] = useState<Step>('upload');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [rows, setRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<Mapping>([]);
  const [validated, setValidated] = useState<ValidatedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [result, setResult] = useState<{
    inserted: number;
    failed: number;
    failedDetails: Array<{ index: number; error: string }>;
  } | null>(null);

  // Reset al abrir/cerrar
  useEffect(() => {
    if (!open) return;
    setStep('upload');
    setParsing(false);
    setParseError(null);
    setFilename(null);
    setRows([]);
    setHasHeader(true);
    setMapping([]);
    setValidated([]);
    setImporting(false);
    setProgress({ done: 0, total: 0 });
    setResult(null);
  }, [open]);

  // ── Step 1: upload ───────────────────────────────────────
  const handleFile = async (file: File) => {
    setParsing(true);
    setParseError(null);
    try {
      const parsed = await parseFile(file);
      if (parsed.rows.length === 0) {
        throw new Error('El archivo está vacío.');
      }
      if (parsed.rows.length < 2) {
        throw new Error('El archivo necesita al menos una fila de datos (además del header).');
      }
      setFilename(parsed.filename);
      setRows(parsed.rows);
      setMapping(autoDetectMap(parsed.rows));
      setStep('map');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Error al leer el archivo');
    } finally {
      setParsing(false);
    }
  };

  // ── Step 2: map ──────────────────────────────────────────
  const headers = rows[0] ?? [];
  const previewRows = rows.slice(1, 6); // hasta 5 filas de preview
  const missingRequired = useMemo(
    () => REQUIRED_FIELDS.filter((req) => !mapping.includes(req)),
    [mapping],
  );
  const detectedCount = useMemo(() => mapping.filter(Boolean).length, [mapping]);

  const updateMapping = (colIdx: number, field: ClienteField | '') => {
    setMapping((prev) => {
      const next = [...prev];
      next[colIdx] = (field || null) as ClienteField | null;
      return next;
    });
  };

  const goToValidate = () => {
    const v = validateRows(rows, mapping, hasHeader);
    setValidated(v);
    setStep('validate');
  };

  // ── Step 3: validate ─────────────────────────────────────
  const validCount = validated.filter((r) => r.errors.length === 0).length;
  const invalidCount = validated.length - validCount;

  const handleDownloadErrors = () => {
    const csv = errorsToCsv(validated);
    if (!csv) return;
    const ts = new Date().toISOString().slice(0, 10);
    downloadCsv(csv, `clientes-errores-${ts}.csv`);
  };

  const handleImport = async () => {
    if (!orgId || !userId) return;
    setStep('importing');
    setImporting(true);
    setProgress({ done: 0, total: validCount });
    try {
      const valid = validated.filter((r) => r.errors.length === 0);
      const res = await insertBatch(valid, orgId, userId, (done, total) =>
        setProgress({ done, total }),
      );
      setResult({
        inserted: res.inserted,
        failed: res.failed + invalidCount, // sumamos los inválidos que ni se intentaron
        failedDetails: res.failedDetails,
      });
      setStep('done');
      if (res.inserted > 0) onImported(res.inserted);
    } catch (err) {
      setResult({
        inserted: 0,
        failed: validCount + invalidCount,
        failedDetails: [{ index: 0, error: err instanceof Error ? err.message : 'Error' }],
      });
      setStep('done');
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-title"
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={importing ? () => undefined : onClose}
        className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
      />
      <div className="relative w-full max-w-4xl card flex flex-col overflow-hidden max-h-[92vh]">
        {/* Header */}
        <header className="flex items-start justify-between gap-4 p-6 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 id="import-title" className="text-lg font-bold">
                Importar clientes
              </h2>
              <p className="text-sm text-[var(--color-text-soft)]">
                {step === 'upload' && 'Sube un archivo Excel o CSV con tus clientes.'}
                {step === 'map' && `Asocia cada columna del archivo a un campo de OFISAT.`}
                {step === 'validate' && 'Revisa qué filas se importarán.'}
                {step === 'importing' && 'Importando…'}
                {step === 'done' && 'Resumen de la importación.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="shrink-0 w-9 h-9 grid place-items-center rounded-lg hover:bg-[var(--color-cream-2)] focus-ring text-[var(--color-text-soft)] disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'upload' && (
            <UploadStep
              onFile={handleFile}
              parsing={parsing}
              error={parseError}
            />
          )}

          {step === 'map' && (
            <MapStep
              headers={headers}
              previewRows={previewRows}
              mapping={mapping}
              onChange={updateMapping}
              hasHeader={hasHeader}
              setHasHeader={setHasHeader}
              filename={filename ?? ''}
              detectedCount={detectedCount}
              missingRequired={missingRequired}
            />
          )}

          {step === 'validate' && (
            <ValidateStep
              validated={validated}
              validCount={validCount}
              invalidCount={invalidCount}
              onDownloadErrors={handleDownloadErrors}
            />
          )}

          {step === 'importing' && <ImportingStep progress={progress} />}

          {step === 'done' && result && (
            <DoneStep
              inserted={result.inserted}
              failed={result.failed}
              failedDetails={result.failedDetails}
              onDownloadErrors={handleDownloadErrors}
              hasErrorsCsv={validated.some((r) => r.errors.length > 0)}
            />
          )}
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-3 p-4 border-t border-[var(--color-border)] bg-[var(--color-cream-2)]">
          <div className="text-xs text-[var(--color-text-mute)]">
            {step === 'map' && filename && `Archivo: ${filename}`}
            {step === 'validate' && (
              <span>
                <span className="text-[var(--color-success)] font-semibold">{validCount}</span>
                {' válidas · '}
                <span className="text-[var(--color-danger)] font-semibold">{invalidCount}</span>
                {' con errores'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step === 'map' && (
              <>
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream)] focus-ring"
                >
                  ← Volver
                </button>
                <button
                  type="button"
                  onClick={goToValidate}
                  disabled={missingRequired.length > 0}
                  className="brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  Continuar →
                </button>
              </>
            )}
            {step === 'validate' && (
              <>
                <button
                  type="button"
                  onClick={() => setStep('map')}
                  className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream)] focus-ring"
                >
                  ← Volver a mapeo
                </button>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={validCount === 0}
                  className="brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 focus-ring disabled:opacity-60"
                >
                  Importar {validCount} cliente{validCount === 1 ? '' : 's'}
                </button>
              </>
            )}
            {step === 'done' && (
              <button
                type="button"
                onClick={onClose}
                className="brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 focus-ring"
              >
                Hecho
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};

// ── Subcomponentes de paso ───────────────────────────────────

const UploadStep = ({
  onFile,
  parsing,
  error,
}: {
  onFile: (file: File) => void;
  parsing: boolean;
  error: string | null;
}) => {
  const [dragOver, setDragOver] = useState(false);

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files[0];
          if (file) void onFile(file);
        }}
        className={`block rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors ${
          dragOver
            ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-50)]'
            : 'border-[var(--color-border-2)] hover:bg-[var(--color-cream-2)]'
        }`}
      >
        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFile(file);
          }}
          disabled={parsing}
        />
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center mb-3">
          {parsing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
        </div>
        <p className="font-semibold text-[var(--color-text)]">
          {parsing ? 'Leyendo archivo…' : 'Arrastra un archivo o haz click para examinar'}
        </p>
        <p className="text-xs text-[var(--color-text-mute)] mt-1">
          Formatos: <strong>.xlsx</strong>, <strong>.csv</strong>. (.xls antiguo: guárdalo como .xlsx)
        </p>
      </label>

      {error && (
        <div className="rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-4 py-3 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card-soft p-4 text-xs text-[var(--color-text-soft)]">
        <strong className="text-[var(--color-text)] block mb-1">Consejos:</strong>
        El archivo puede tener las columnas en cualquier orden. Detectaremos
        automáticamente cuáles son razón social, CIF, teléfono, email, etc.
        En el siguiente paso podrás ajustar el mapeo si algo no es correcto.
      </div>
    </div>
  );
};

const MapStep = ({
  headers,
  previewRows,
  mapping,
  onChange,
  hasHeader,
  setHasHeader,
  detectedCount,
  missingRequired,
}: {
  headers: string[];
  previewRows: string[][];
  mapping: Mapping;
  onChange: (colIdx: number, field: ClienteField | '') => void;
  hasHeader: boolean;
  setHasHeader: (v: boolean) => void;
  filename: string;
  detectedCount: number;
  missingRequired: ClienteField[];
}) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-sm text-[var(--color-text-soft)]">
        <Sparkles className="w-4 h-4 text-[var(--color-brand-600)]" />
        Auto-detectadas {detectedCount} de {headers.length} columnas.
      </div>
      <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={hasHeader}
          onChange={(e) => setHasHeader(e.target.checked)}
          className="w-4 h-4 accent-[var(--color-brand-500)]"
        />
        La primera fila es la cabecera (ignorar al importar)
      </label>
    </div>

    {missingRequired.length > 0 && (
      <div className="rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)] px-4 py-3 text-sm flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Faltan campos obligatorios:{' '}
          <strong>{missingRequired.map((f) => FIELD_LABELS[f]).join(', ')}</strong>.
          Asigna al menos uno por cada uno antes de continuar.
        </span>
      </div>
    )}

    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
            {headers.map((h, i) => (
              <th key={i} className="px-3 py-2 text-left align-top min-w-[180px]">
                <select
                  value={mapping[i] ?? ''}
                  onChange={(e) => onChange(i, e.target.value as ClienteField | '')}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--color-border-2)] bg-[var(--color-surface)] text-xs font-semibold focus-ring"
                >
                  {FIELD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="text-[10px] text-[var(--color-text-mute)] mt-1 truncate uppercase tracking-wide">
                  {h || `Columna ${i + 1}`}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {previewRows.map((row, r) => (
            <tr key={r} className="border-b border-[var(--color-border)] last:border-0">
              {headers.map((_, c) => (
                <td key={c} className="px-3 py-2 text-xs text-[var(--color-text-soft)] truncate max-w-[200px]">
                  {row[c] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const ValidateStep = ({
  validated,
  validCount,
  invalidCount,
  onDownloadErrors,
}: {
  validated: ValidatedRow[];
  validCount: number;
  invalidCount: number;
  onDownloadErrors: () => void;
}) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3">
      <div className="card-soft p-4">
        <div className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">
          Filas válidas
        </div>
        <div className="text-2xl font-bold text-[var(--color-success)] mt-1">{validCount}</div>
      </div>
      <div className="card-soft p-4">
        <div className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">
          Filas con errores
        </div>
        <div className="text-2xl font-bold text-[var(--color-danger)] mt-1">{invalidCount}</div>
      </div>
    </div>

    {invalidCount > 0 && (
      <div className="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <div className="px-4 py-2 bg-[var(--color-danger-soft)] flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-danger)]">
            Filas con errores ({invalidCount})
          </div>
          <button
            type="button"
            onClick={onDownloadErrors}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-danger)] hover:underline"
          >
            <Download className="w-3.5 h-3.5" /> Descargar CSV
          </button>
        </div>
        <div className="max-h-[40vh] overflow-y-auto">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
              <tr className="text-left text-xs uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">
                <th className="px-3 py-2">Fila</th>
                <th className="px-3 py-2">Razón social</th>
                <th className="px-3 py-2">CIF</th>
                <th className="px-3 py-2">Error</th>
              </tr>
            </thead>
            <tbody>
              {validated.filter((r) => r.errors.length > 0).slice(0, 50).map((r) => (
                <tr key={r.index} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{r.index}</td>
                  <td className="px-3 py-2 text-xs">{r.data.razon_social ?? '—'}</td>
                  <td className="px-3 py-2 text-xs font-mono">{r.data.cif ?? '—'}</td>
                  <td className="px-3 py-2 text-xs text-[var(--color-danger)]">
                    {r.errors.join('; ')}
                  </td>
                </tr>
              ))}
              {validated.filter((r) => r.errors.length > 0).length > 50 && (
                <tr>
                  <td colSpan={4} className="px-3 py-3 text-center text-xs text-[var(--color-text-mute)]">
                    Mostrando primeras 50. Descarga el CSV para ver todas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    )}

    {validCount > 0 && (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-success-soft)] px-4 py-3 text-sm text-[var(--color-text)]">
        <strong>{validCount}</strong> filas se importarán al hacer click en Importar.
      </div>
    )}
  </div>
);

const ImportingStep = ({ progress }: { progress: { done: number; total: number } }) => {
  const pct = progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100);
  return (
    <div className="py-12 text-center space-y-4">
      <Loader2 className="w-10 h-10 mx-auto text-[var(--color-brand-600)] animate-spin" />
      <div>
        <p className="font-semibold">Importando clientes…</p>
        <p className="text-sm text-[var(--color-text-soft)] mt-1">
          {progress.done} de {progress.total}
        </p>
      </div>
      <div className="max-w-md mx-auto h-2 rounded-full bg-[var(--color-cream-2)] overflow-hidden">
        <div
          className="h-full brand-gradient transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

const DoneStep = ({
  inserted,
  failed,
  onDownloadErrors,
  hasErrorsCsv,
}: {
  inserted: number;
  failed: number;
  failedDetails: Array<{ index: number; error: string }>;
  onDownloadErrors: () => void;
  hasErrorsCsv: boolean;
}) => (
  <div className="py-8 text-center space-y-5">
    <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--color-success-soft)] text-[var(--color-success)] grid place-items-center">
      <CheckCircle2 className="w-7 h-7" strokeWidth={2.25} />
    </div>
    <div>
      <h3 className="text-xl font-bold">Importación completada</h3>
      <p className="text-[var(--color-text-soft)] mt-1">
        <strong className="text-[var(--color-success)]">{inserted}</strong> clientes creados.
        {failed > 0 && (
          <>
            {' '}
            <strong className="text-[var(--color-danger)]">{failed}</strong> con errores.
          </>
        )}
      </p>
    </div>
    {hasErrorsCsv && (
      <button
        type="button"
        onClick={onDownloadErrors}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
      >
        <Download className="w-4 h-4" />
        Descargar CSV de errores
      </button>
    )}
  </div>
);

export default ImportarClientesModal;
