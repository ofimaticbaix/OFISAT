import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link as LinkIcon,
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
  loadClientesIndex,
  parseFile,
  REQUIRED_FIELDS,
  validateRows,
  type ClienteIndex,
  type Mapping,
  type MaquinaField,
  type ValidatedRow,
} from '../../../lib/import/maquinas';
import { useAuthStore } from '../../../store/authStore';

interface Props {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

type Step = 'upload' | 'map' | 'validate' | 'importing' | 'done';

const FIELD_OPTIONS: { value: MaquinaField | ''; label: string }[] = [
  { value: '', label: '— Ignorar columna —' },
  ...(Object.keys(FIELD_LABELS) as MaquinaField[]).map((f) => ({
    value: f,
    label: FIELD_LABELS[f] + (REQUIRED_FIELDS.includes(f) ? ' *' : ''),
  })),
];

const ImportarMaquinasModal = ({ open, onClose, onImported }: Props) => {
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
  const [clienteIndex, setClienteIndex] = useState<ClienteIndex | null>(null);
  const [validated, setValidated] = useState<ValidatedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [result, setResult] = useState<{
    inserted: number;
    failed: number;
    failedDetails: Array<{ index: number; error: string }>;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep('upload');
    setParsing(false);
    setParseError(null);
    setFilename(null);
    setRows([]);
    setHasHeader(true);
    setMapping([]);
    setClienteIndex(null);
    setValidated([]);
    setImporting(false);
    setProgress({ done: 0, total: 0 });
    setResult(null);
  }, [open]);

  const handleFile = async (file: File) => {
    setParsing(true);
    setParseError(null);
    try {
      const parsed = await parseFile(file);
      if (parsed.rows.length === 0) throw new Error('El archivo está vacío.');
      if (parsed.rows.length < 2) throw new Error('El archivo necesita al menos una fila de datos.');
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

  const headers = rows[0] ?? [];
  const previewRows = rows.slice(1, 6);
  const missingRequired = useMemo(
    () => REQUIRED_FIELDS.filter((req) => !mapping.includes(req)),
    [mapping],
  );
  const detectedCount = useMemo(() => mapping.filter(Boolean).length, [mapping]);

  const updateMapping = (colIdx: number, field: MaquinaField | '') => {
    setMapping((prev) => {
      const next = [...prev];
      next[colIdx] = (field || null) as MaquinaField | null;
      return next;
    });
  };

  const goToValidate = async () => {
    if (!orgId) return;
    setParsing(true);
    try {
      // Cargar índice de clientes si aún no lo tenemos
      const idx = clienteIndex ?? (await loadClientesIndex(orgId));
      if (!clienteIndex) setClienteIndex(idx);
      setValidated(validateRows(rows, mapping, hasHeader, idx));
      setStep('validate');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Error al cargar clientes');
    } finally {
      setParsing(false);
    }
  };

  const validCount = validated.filter((r) => r.errors.length === 0).length;
  const invalidCount = validated.length - validCount;
  const clienteNotFoundCount = validated.filter((r) =>
    r.errors.some((e) => e.includes('no encontrado')),
  ).length;

  const handleDownloadErrors = () => {
    const csv = errorsToCsv(validated);
    if (!csv) return;
    const ts = new Date().toISOString().slice(0, 10);
    downloadCsv(csv, `maquinas-errores-${ts}.csv`);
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
        failed: res.failed + invalidCount,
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
      aria-labelledby="import-maquinas-title"
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={importing ? () => undefined : onClose}
        className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
      />
      <div className="relative w-full max-w-4xl card flex flex-col overflow-hidden max-h-[92vh]">
        <header className="flex items-start justify-between gap-4 p-6 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 id="import-maquinas-title" className="text-lg font-bold">
                Importar máquinas
              </h2>
              <p className="text-sm text-[var(--color-text-soft)]">
                {step === 'upload' && 'Sube un archivo Excel o CSV con tus máquinas.'}
                {step === 'map' && 'Asocia cada columna del archivo a un campo de OFISAT.'}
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

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'upload' && (
            <UploadStep onFile={handleFile} parsing={parsing} error={parseError} />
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
              clienteNotFoundCount={clienteNotFoundCount}
              onDownloadErrors={handleDownloadErrors}
            />
          )}

          {step === 'importing' && <ImportingStep progress={progress} />}

          {step === 'done' && result && (
            <DoneStep
              inserted={result.inserted}
              failed={result.failed}
              onDownloadErrors={handleDownloadErrors}
              hasErrorsCsv={validated.some((r) => r.errors.length > 0)}
            />
          )}
        </div>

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
                  disabled={missingRequired.length > 0 || parsing}
                  className="brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 focus-ring disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
                >
                  {parsing && <Loader2 className="w-4 h-4 animate-spin" />}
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
                  Importar {validCount} máquina{validCount === 1 ? '' : 's'}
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

// ── Subcomponentes ──────────────────────────────────────────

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
          Formatos: <strong>.xlsx</strong>, <strong>.csv</strong>
        </p>
      </label>

      {error && (
        <div className="rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-4 py-3 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card-soft p-4 text-xs text-[var(--color-text-soft)] space-y-2">
        <div className="flex items-start gap-2">
          <LinkIcon className="w-3.5 h-3.5 mt-0.5 text-[var(--color-brand-600)] shrink-0" />
          <div>
            <strong className="text-[var(--color-text)] block">Importante:</strong>
            Cada máquina debe estar vinculada a un cliente existente. Asegúrate
            de que el archivo tenga una columna <strong>Cliente</strong> con la
            razón social <em>o</em> el CIF del cliente. Si el cliente no existe
            todavía, créalo primero (o impórtalo desde /clientes).
          </div>
        </div>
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
  onChange: (colIdx: number, field: MaquinaField | '') => void;
  hasHeader: boolean;
  setHasHeader: (v: boolean) => void;
  filename: string;
  detectedCount: number;
  missingRequired: MaquinaField[];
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
        La primera fila es la cabecera
      </label>
    </div>

    {missingRequired.length > 0 && (
      <div className="rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)] px-4 py-3 text-sm flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          Faltan campos obligatorios:{' '}
          <strong>{missingRequired.map((f) => FIELD_LABELS[f]).join(', ')}</strong>.
        </span>
      </div>
    )}

    <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
            {headers.map((h, i) => (
              <th key={i} className="px-3 py-2 text-left align-top min-w-[200px]">
                <select
                  value={mapping[i] ?? ''}
                  onChange={(e) => onChange(i, e.target.value as MaquinaField | '')}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--color-border-2)] bg-[var(--color-surface)] text-xs font-semibold focus-ring"
                >
                  {FIELD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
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
  clienteNotFoundCount,
  onDownloadErrors,
}: {
  validated: ValidatedRow[];
  validCount: number;
  invalidCount: number;
  clienteNotFoundCount: number;
  onDownloadErrors: () => void;
}) => (
  <div className="space-y-4">
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      <div className="card-soft p-4">
        <div className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">Válidas</div>
        <div className="text-2xl font-bold text-[var(--color-success)] mt-1">{validCount}</div>
      </div>
      <div className="card-soft p-4">
        <div className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">Con errores</div>
        <div className="text-2xl font-bold text-[var(--color-danger)] mt-1">{invalidCount}</div>
      </div>
      {clienteNotFoundCount > 0 && (
        <div className="card-soft p-4">
          <div className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">Cliente no encontrado</div>
          <div className="text-2xl font-bold text-[var(--color-warning)] mt-1">{clienteNotFoundCount}</div>
        </div>
      )}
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
                <th className="px-3 py-2">Marca / Modelo</th>
                <th className="px-3 py-2">Error</th>
              </tr>
            </thead>
            <tbody>
              {validated.filter((r) => r.errors.length > 0).slice(0, 50).map((r) => (
                <tr key={r.index} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{r.index}</td>
                  <td className="px-3 py-2 text-xs">
                    {r.data.marca ?? '—'} · {r.data.modelo ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-xs text-[var(--color-danger)]">
                    {r.errors.join('; ')}
                  </td>
                </tr>
              ))}
              {validated.filter((r) => r.errors.length > 0).length > 50 && (
                <tr>
                  <td colSpan={3} className="px-3 py-3 text-center text-xs text-[var(--color-text-mute)]">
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
        <strong>{validCount}</strong> máquinas se importarán al hacer click en Importar.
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
        <p className="font-semibold">Importando máquinas…</p>
        <p className="text-sm text-[var(--color-text-soft)] mt-1">
          {progress.done} de {progress.total}
        </p>
      </div>
      <div className="max-w-md mx-auto h-2 rounded-full bg-[var(--color-cream-2)] overflow-hidden">
        <div className="h-full brand-gradient transition-all" style={{ width: `${pct}%` }} />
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
        <strong className="text-[var(--color-success)]">{inserted}</strong> máquinas creadas.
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

export default ImportarMaquinasModal;
