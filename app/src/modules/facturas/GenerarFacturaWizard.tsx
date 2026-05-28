import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Building2,
  ClipboardCheck,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Check,
  AlertCircle,
  Inbox,
} from 'lucide-react';
import { listClientes } from '../../lib/db/clientes';
import { listAvisos, type AvisoWithRelations } from '../../lib/db/avisos';
import { generarFacturaDesdeAvisos } from '../../lib/db/facturas';
import type { Cliente } from '../../types/database';
import { useAuthStore } from '../../store/authStore';
import Modal from './Modal';
import {
  formatDate,
  formatEur,
  numeroMonoAviso,
  useDebouncedValue,
} from './helpers';

type Step = 1 | 2 | 3;

interface GenerarFacturaWizardProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const GenerarFacturaWizard = ({
  open,
  onClose,
  onSuccess,
  onError,
}: GenerarFacturaWizardProps) => {
  const navigate = useNavigate();
  const profile = useAuthStore((s) => s.profile);
  const org = useAuthStore((s) => s.organization);

  const [step, setStep] = useState<Step>(1);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [avisosSeleccionados, setAvisosSeleccionados] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  const resetState = useCallback(() => {
    setStep(1);
    setCliente(null);
    setAvisosSeleccionados(new Set());
    setSubmitting(false);
  }, []);

  const handleClose = () => {
    if (submitting) return;
    resetState();
    onClose();
  };

  const goNext = () => {
    if (step === 1 && cliente) setStep(2);
    else if (step === 2 && avisosSeleccionados.size > 0) setStep(3);
  };

  const goBack = () => {
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleGenerar = async () => {
    if (!org || !profile) {
      onError('No se ha podido identificar la organización');
      return;
    }
    if (avisosSeleccionados.size === 0) {
      onError('Selecciona al menos un aviso');
      return;
    }
    setSubmitting(true);
    try {
      const factura = await generarFacturaDesdeAvisos(
        Array.from(avisosSeleccionados),
        org.id,
        profile.id,
      );
      onSuccess(`Factura ${factura.serie}-${factura.numero} generada`);
      resetState();
      onClose();
      navigate(`/facturas/${factura.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo generar la factura';
      onError(msg);
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Generar factura desde avisos"
      description={`Paso ${step} de 3`}
      size="xl"
    >
      <Stepper current={step} />

      <div className="mt-6">
        {step === 1 ? (
          <StepCliente cliente={cliente} onSelect={setCliente} />
        ) : null}
        {step === 2 && cliente ? (
          <StepAvisos
            cliente={cliente}
            seleccion={avisosSeleccionados}
            onToggle={(id) => {
              setAvisosSeleccionados((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              });
            }}
          />
        ) : null}
        {step === 3 && cliente ? (
          <StepResumen
            cliente={cliente}
            avisoIds={Array.from(avisosSeleccionados)}
          />
        ) : null}
      </div>

      <div className="mt-8 flex items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
        <button
          type="button"
          onClick={step === 1 ? handleClose : goBack}
          disabled={submitting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] disabled:opacity-50 focus-ring text-sm font-semibold"
        >
          {step === 1 ? (
            'Cancelar'
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" /> Atrás
            </>
          )}
        </button>

        {step < 3 ? (
          <button
            type="button"
            onClick={goNext}
            disabled={
              (step === 1 && !cliente) || (step === 2 && avisosSeleccionados.size === 0)
            }
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed focus-ring text-sm"
          >
            Siguiente <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleGenerar}
            disabled={submitting || avisosSeleccionados.size === 0}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed focus-ring text-sm"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Generando…
              </>
            ) : (
              <>
                <Check className="w-4 h-4" /> Generar factura
              </>
            )}
          </button>
        )}
      </div>
    </Modal>
  );
};

// ── Stepper visual ───────────────────────────────────────────────

const STEPS: Array<{ id: Step; label: string; icon: React.ReactNode }> = [
  { id: 1, label: 'Cliente', icon: <Building2 className="w-4 h-4" /> },
  { id: 2, label: 'Avisos', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 3, label: 'Resumen', icon: <Calculator className="w-4 h-4" /> },
];

const Stepper = ({ current }: { current: Step }) => (
  <ol className="flex items-center gap-2 text-sm">
    {STEPS.map((s, idx) => {
      const done = s.id < current;
      const active = s.id === current;
      return (
        <li key={s.id} className="flex items-center gap-2 flex-1">
          <div
            className={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${
              active
                ? 'brand-gradient text-white shadow-sm'
                : done
                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                  : 'bg-[var(--color-cream-2)] text-[var(--color-text-mute)]'
            }`}
          >
            {done ? <Check className="w-4 h-4" /> : s.icon}
          </div>
          <span
            className={`font-semibold hidden sm:inline ${
              active ? 'text-[var(--color-text)]' : 'text-[var(--color-text-mute)]'
            }`}
          >
            {s.label}
          </span>
          {idx < STEPS.length - 1 ? (
            <div className="flex-1 h-px bg-[var(--color-border)] mx-1" />
          ) : null}
        </li>
      );
    })}
  </ol>
);

// ── Paso 1: seleccionar cliente ──────────────────────────────────

interface StepClienteProps {
  cliente: Cliente | null;
  onSelect: (c: Cliente | null) => void;
}

const StepCliente = ({ cliente, onSelect }: StepClienteProps) => {
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 250);
  const [results, setResults] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchClientes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { rows } = await listClientes({
        search: debounced || undefined,
        archivado: false,
        limit: 20,
      });
      setResults(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar clientes');
    } finally {
      setLoading(false);
    }
  }, [debounced]);

  useEffect(() => {
    void fetchClientes();
  }, [fetchClientes]);

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-semibold mb-2">Buscar cliente</label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Razón social o CIF…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] focus-ring focus:border-[var(--color-brand-400)] outline-none text-sm"
            autoFocus
          />
        </div>
      </div>

      {error ? (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="max-h-[40vh] overflow-y-auto rounded-xl border border-[var(--color-border)] divide-y divide-[var(--color-border)]">
        {loading ? (
          <ListSkeleton rows={5} />
        ) : results.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--color-text-mute)]">
            Sin resultados
          </div>
        ) : (
          results.map((c) => {
            const selected = cliente?.id === c.id;
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => onSelect(c)}
                className={`w-full text-left p-3 flex items-center gap-3 hover:bg-[var(--color-cream-2)] transition-colors ${
                  selected ? 'bg-[var(--color-brand-50)]' : ''
                }`}
              >
                <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm shrink-0">
                  {c.razon_social.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{c.razon_social}</div>
                  <div className="text-xs text-[var(--color-text-mute)] truncate">
                    {c.cif ?? 'Sin CIF'} · {c.poblacion ?? 'Sin población'}
                  </div>
                </div>
                {selected ? (
                  <Check className="w-5 h-5 text-[var(--color-brand-600)] shrink-0" strokeWidth={2.5} />
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

// ── Paso 2: avisos completados ───────────────────────────────────

interface StepAvisosProps {
  cliente: Cliente;
  seleccion: Set<string>;
  onToggle: (id: string) => void;
}

const StepAvisos = ({ cliente, seleccion, onToggle }: StepAvisosProps) => {
  const [avisos, setAvisos] = useState<AvisoWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAvisos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { rows } = await listAvisos({
        clienteId: cliente.id,
        estado: 'completado',
        modalidad: 'facturable',
        limit: 100,
      });
      setAvisos(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar avisos');
    } finally {
      setLoading(false);
    }
  }, [cliente.id]);

  useEffect(() => {
    void fetchAvisos();
  }, [fetchAvisos]);

  return (
    <div className="space-y-4">
      <div className="card-soft p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
          Cliente
        </div>
        <div className="font-semibold mt-1">{cliente.razon_social}</div>
        <div className="text-xs text-[var(--color-text-mute)]">{cliente.cif ?? 'Sin CIF'}</div>
      </div>

      {error ? (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="max-h-[40vh] overflow-y-auto rounded-xl border border-[var(--color-border)] divide-y divide-[var(--color-border)]">
        {loading ? (
          <ListSkeleton rows={4} />
        ) : avisos.length === 0 ? (
          <div className="p-8 text-center">
            <Inbox className="w-8 h-8 mx-auto text-[var(--color-text-mute)] mb-2" />
            <div className="text-sm font-semibold text-[var(--color-text-soft)]">
              No hay avisos completados sin facturar
            </div>
            <div className="text-xs text-[var(--color-text-mute)] mt-1">
              Completa un aviso de este cliente para poder facturarlo
            </div>
          </div>
        ) : (
          avisos.map((a) => {
            const checked = seleccion.has(a.id);
            return (
              <label
                key={a.id}
                className={`flex items-start gap-3 p-3 cursor-pointer hover:bg-[var(--color-cream-2)] transition-colors ${
                  checked ? 'bg-[var(--color-brand-50)]' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(a.id)}
                  className="mt-1 w-4 h-4 accent-[var(--color-brand-600)] focus-ring shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-semibold text-[var(--color-text-mute)]">
                      {numeroMonoAviso(a.serie, a.numero)}
                    </span>
                    <span className="text-xs text-[var(--color-text-mute)]">
                      {formatDate(a.completed_at ?? a.fecha_servicio ?? a.fecha_creacion)}
                    </span>
                  </div>
                  <div className="font-medium text-sm text-[var(--color-text)] mt-0.5 line-clamp-2">
                    {a.descripcion}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-sm font-mono">
                    {formatEur(a.total_con_iva)}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-mute)] uppercase tracking-wider">
                    IVA incl.
                  </div>
                </div>
              </label>
            );
          })
        )}
      </div>

      <div className="text-xs text-[var(--color-text-mute)]">
        {seleccion.size} aviso{seleccion.size === 1 ? '' : 's'} seleccionado
        {seleccion.size === 1 ? '' : 's'}
      </div>
    </div>
  );
};

// ── Paso 3: resumen ──────────────────────────────────────────────

interface StepResumenProps {
  cliente: Cliente;
  avisoIds: string[];
}

const StepResumen = ({ cliente, avisoIds }: StepResumenProps) => {
  // Re-fetch local: queremos los totales reales de los avisos seleccionados.
  const [avisos, setAvisos] = useState<AvisoWithRelations[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSeleccionados = useCallback(async () => {
    setLoading(true);
    try {
      const { rows } = await listAvisos({
        clienteId: cliente.id,
        estado: 'completado',
        modalidad: 'facturable',
        limit: 100,
      });
      setAvisos(rows.filter((a) => avisoIds.includes(a.id)));
    } finally {
      setLoading(false);
    }
  }, [cliente.id, avisoIds]);

  useEffect(() => {
    void fetchSeleccionados();
  }, [fetchSeleccionados]);

  const totales = useMemo(() => {
    // El total_con_iva ya viene calculado; derivamos base/iva por proporción al 21%.
    const totalConIva = avisos.reduce((acc, a) => acc + Number(a.total_con_iva ?? 0), 0);
    const totalSinIva = avisos.reduce((acc, a) => acc + Number(a.total_sin_iva ?? 0), 0);
    const ivaImporte = totalConIva - totalSinIva;
    return {
      base: totalSinIva,
      iva: ivaImporte,
      total: totalConIva,
    };
  }, [avisos]);

  return (
    <div className="space-y-5">
      <div className="card-soft p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
          Cliente
        </div>
        <div className="font-semibold mt-1">{cliente.razon_social}</div>
        <div className="text-xs text-[var(--color-text-mute)]">
          {cliente.cif ?? 'Sin CIF'} · {cliente.forma_pago}
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-2">
          Avisos a facturar ({avisos.length})
        </div>
        {loading ? (
          <ListSkeleton rows={3} />
        ) : (
          <ul className="rounded-xl border border-[var(--color-border)] divide-y divide-[var(--color-border)]">
            {avisos.map((a) => (
              <li key={a.id} className="p-3 flex items-center gap-3 text-sm">
                <span className="text-[11px] font-mono font-semibold text-[var(--color-text-mute)] w-20 shrink-0">
                  {numeroMonoAviso(a.serie, a.numero)}
                </span>
                <span className="flex-1 truncate">{a.descripcion}</span>
                <span className="font-mono font-semibold shrink-0">
                  {formatEur(a.total_con_iva)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card-soft p-5">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--color-text-soft)]">Base imponible</span>
            <span className="font-mono font-semibold">{formatEur(totales.base)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--color-text-soft)]">IVA</span>
            <span className="font-mono font-semibold">{formatEur(totales.iva)}</span>
          </div>
          <div className="border-t border-[var(--color-border)] pt-2 flex justify-between items-baseline">
            <span className="font-bold">Total</span>
            <span className="font-mono font-bold text-lg text-[var(--color-brand-700)]">
              {formatEur(totales.total)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Skeleton ──────────────────────────────────────────────────────

const ListSkeleton = ({ rows }: { rows: number }) => (
  <div className="divide-y divide-[var(--color-border)]">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="p-3 flex items-center gap-3 animate-pulse">
        <div className="w-9 h-9 rounded-full bg-[var(--color-cream-3)] shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-[var(--color-cream-3)] rounded w-1/2" />
          <div className="h-2.5 bg-[var(--color-cream-3)] rounded w-1/3" />
        </div>
      </div>
    ))}
  </div>
);

export default GenerarFacturaWizard;
