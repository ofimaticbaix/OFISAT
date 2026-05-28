import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, ChevronDown, Search, Plus, Loader2 } from 'lucide-react';
import type {
  AvisoModalidad,
  AvisoPrioridad,
  AvisoTipo,
  Cliente,
  Profile,
} from '../../types/database';
import { createAviso } from '../../lib/db/avisos';
import { listClientes, getCliente } from '../../lib/db/clientes';
import { listMaquinas } from '../../lib/db/maquinas';
import type { Maquina } from '../../types/database';
import { useAuthStore } from '../../store/authStore';

const tipoOpts: { value: AvisoTipo; label: string }[] = [
  { value: 'reparacion', label: 'Reparación' },
  { value: 'instalacion', label: 'Instalación' },
  { value: 'mantenimiento', label: 'Mantenimiento' },
  { value: 'presupuesto', label: 'Presupuesto' },
  { value: 'urgencia', label: 'Urgencia' },
];

const prioridadOpts: { value: AvisoPrioridad; label: string }[] = [
  { value: 'baja', label: 'Baja' },
  { value: 'normal', label: 'Normal' },
  { value: 'alta', label: 'Alta' },
  { value: 'urgente', label: 'Urgente' },
];

const modalidadOpts: { value: AvisoModalidad; label: string }[] = [
  { value: 'facturable', label: 'Facturable' },
  { value: 'mantenimiento', label: 'Mantenimiento' },
  { value: 'garantia', label: 'Garantía' },
];

const schema = z.object({
  cliente_id: z.string().uuid('Selecciona un cliente'),
  descripcion: z.string().min(3, 'Mínimo 3 caracteres'),
  tipo: z.enum(['reparacion', 'instalacion', 'mantenimiento', 'presupuesto', 'urgencia']),
  modalidad: z.enum(['facturable', 'mantenimiento', 'garantia']),
  prioridad: z.enum(['baja', 'normal', 'alta', 'urgente']),
  maquina_id: z.string().nullable().optional(),
  marca: z.string().nullable().optional(),
  modelo: z.string().nullable().optional(),
  numero_serie: z.string().nullable().optional(),
  tecnico_id_principal: z.string().nullable().optional(),
  tecnico_id_secundario: z.string().nullable().optional(),
  fecha_prevista: z.string().nullable().optional(),
  direccion_servicio: z.string().nullable().optional(),
  poblacion_servicio: z.string().nullable().optional(),
  cp_servicio: z.string().nullable().optional(),
  observaciones_internas: z.string().nullable().optional(),
});

export type AvisoFormValues = z.infer<typeof schema>;

interface Props {
  open: boolean;
  tecnicos: Profile[];
  onClose: () => void;
  onCreated: (id: string) => void;
}

const AvisoForm = ({ open, tecnicos, onClose, onCreated }: Props) => {
  const profile = useAuthStore((s) => s.profile);
  const organization = useAuthStore((s) => s.organization);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    cliente: true,
    descripcion: true,
    tipo: true,
    equipo: false,
    asignacion: false,
    direccion: false,
  });

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AvisoFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      cliente_id: '',
      descripcion: '',
      tipo: 'reparacion',
      modalidad: 'facturable',
      prioridad: 'normal',
      maquina_id: null,
      marca: null,
      modelo: null,
      numero_serie: null,
      tecnico_id_principal: null,
      tecnico_id_secundario: null,
      fecha_prevista: null,
      direccion_servicio: null,
      poblacion_servicio: null,
      cp_servicio: null,
      observaciones_internas: null,
    },
  });

  const [clienteSearch, setClienteSearch] = useState('');
  const [clienteSugs, setClienteSugs] = useState<Cliente[]>([]);
  const [clienteSugOpen, setClienteSugOpen] = useState(false);
  const [clienteSel, setClienteSel] = useState<Cliente | null>(null);

  // Máquinas del cliente seleccionado (para el selector)
  const [maquinasCliente, setMaquinasCliente] = useState<Maquina[]>([]);
  const [maquinasLoading, setMaquinasLoading] = useState(false);

  const clienteIdVal = watch('cliente_id');
  const maquinaIdVal = watch('maquina_id');

  useEffect(() => {
    if (!open) {
      reset();
      setClienteSearch('');
      setClienteSugs([]);
      setClienteSel(null);
      setMaquinasCliente([]);
      setSubmitError(null);
    }
  }, [open, reset]);

  // Cargar máquinas cuando cambia el cliente
  useEffect(() => {
    if (!clienteIdVal) {
      setMaquinasCliente([]);
      return;
    }
    let cancelled = false;
    setMaquinasLoading(true);
    (async () => {
      try {
        const { rows } = await listMaquinas({
          clienteId: clienteIdVal,
          archivado: false,
          limit: 100,
        });
        if (!cancelled) setMaquinasCliente(rows);
      } catch {
        if (!cancelled) setMaquinasCliente([]);
      } finally {
        if (!cancelled) setMaquinasLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clienteIdVal]);

  useEffect(() => {
    if (!clienteSearch || clienteSearch.length < 2) {
      setClienteSugs([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const { rows } = await listClientes({ search: clienteSearch, limit: 8, archivado: false });
        if (!cancelled) setClienteSugs(rows);
      } catch {
        if (!cancelled) setClienteSugs([]);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [clienteSearch]);

  const selectCliente = async (c: Cliente) => {
    setClienteSel(c);
    setValue('cliente_id', c.id, { shouldValidate: true });
    setClienteSearch('');
    setClienteSugs([]);
    setClienteSugOpen(false);
    try {
      const full = await getCliente(c.id);
      setValue('direccion_servicio', full.direccion ?? null);
      setValue('poblacion_servicio', full.poblacion ?? null);
      setValue('cp_servicio', full.cp ?? null);
      if (full.tiene_mantenimiento) {
        setValue('modalidad', 'mantenimiento');
      }
    } catch {
      // ignore — direccion queda en blanco
    }
  };

  const clearCliente = () => {
    setClienteSel(null);
    setValue('cliente_id', '', { shouldValidate: true });
    setValue('maquina_id', null);
    setValue('marca', null);
    setValue('modelo', null);
    setValue('numero_serie', null);
  };

  const selectMaquina = (maquinaId: string) => {
    if (!maquinaId) {
      setValue('maquina_id', null);
      return;
    }
    const m = maquinasCliente.find((x) => x.id === maquinaId);
    if (!m) return;
    setValue('maquina_id', m.id);
    setValue('marca', m.marca);
    setValue('modelo', m.modelo);
    setValue('numero_serie', m.numero_serie);
    // Si la máquina tiene contrato y la modalidad sigue por defecto, cambiar a mantenimiento
    if (m.tiene_mantenimiento) {
      setValue('modalidad', 'mantenimiento');
    }
  };

  const toggle = (k: string) => setOpenSections((p) => ({ ...p, [k]: !p[k] }));

  const onSubmit = handleSubmit(async (values) => {
    if (!profile || !organization) {
      setSubmitError('No hay sesión activa');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createAviso(
        {
          cliente_id: values.cliente_id,
          descripcion: values.descripcion,
          tipo: values.tipo,
          modalidad: values.modalidad,
          prioridad: values.prioridad,
          maquina_id: values.maquina_id || null,
          marca: values.marca ?? null,
          modelo: values.modelo ?? null,
          numero_serie: values.numero_serie ?? null,
          tecnico_id_principal: values.tecnico_id_principal || null,
          tecnico_id_secundario: values.tecnico_id_secundario || null,
          fecha_prevista: values.fecha_prevista || null,
          direccion_servicio: values.direccion_servicio ?? null,
          poblacion_servicio: values.poblacion_servicio ?? null,
          cp_servicio: values.cp_servicio ?? null,
          observaciones_internas: values.observaciones_internas ?? null,
        },
        organization.id,
        profile.id
      );
      onCreated(created.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al crear el aviso';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-[var(--color-surface)] w-full sm:max-w-2xl sm:rounded-2xl rounded-t-2xl shadow-xl max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <h2 className="text-lg font-bold">Nuevo aviso</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] rounded-lg p-1 focus-ring"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {/* 1. Cliente */}
          <Section
            title="Cliente"
            open={openSections.cliente}
            onToggle={() => toggle('cliente')}
            required
            error={errors.cliente_id?.message}
          >
            {clienteSel || clienteIdVal ? (
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream-2)]">
                <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
                  {(clienteSel?.razon_social ?? '?')[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{clienteSel?.razon_social}</div>
                  {clienteSel?.cif && (
                    <div className="text-xs text-[var(--color-text-mute)] font-mono">{clienteSel.cif}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearCliente}
                  className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] p-1"
                  aria-label="Quitar cliente"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
                  <input
                    type="text"
                    placeholder="Buscar por razón social o CIF…"
                    value={clienteSearch}
                    onChange={(e) => {
                      setClienteSearch(e.target.value);
                      setClienteSugOpen(true);
                    }}
                    onFocus={() => setClienteSugOpen(true)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                  />
                  {clienteSugOpen && clienteSugs.length > 0 && (
                    <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto card p-1 shadow-md">
                      {clienteSugs.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => selectCliente(c)}
                            className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--color-cream-2)] text-sm"
                          >
                            <div className="font-semibold truncate">{c.razon_social}</div>
                            {c.cif && (
                              <div className="text-xs text-[var(--color-text-mute)] font-mono">{c.cif}</div>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button
                  type="button"
                  disabled
                  title="Próximamente. Crea desde la sección Clientes."
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-text-mute)] cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nuevo cliente
                  <span className="text-[10px] text-[var(--color-text-mute)]">(crea desde Clientes)</span>
                </button>
              </div>
            )}
          </Section>

          {/* 2. Descripción */}
          <Section
            title="Descripción del trabajo"
            open={openSections.descripcion}
            onToggle={() => toggle('descripcion')}
            required
            error={errors.descripcion?.message}
          >
            <Controller
              name="descripcion"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  value={field.value ?? ''}
                  rows={4}
                  placeholder="Describe el problema o servicio solicitado…"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                />
              )}
            />
          </Section>

          {/* 3. Tipo + modalidad + prioridad */}
          <Section title="Tipo, modalidad y prioridad" open={openSections.tipo} onToggle={() => toggle('tipo')} required>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Tipo</label>
                <Controller
                  name="tipo"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      {tipoOpts.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Modalidad</label>
                <Controller
                  name="modalidad"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      {modalidadOpts.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Prioridad</label>
                <Controller
                  name="prioridad"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      {prioridadOpts.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  )}
                />
              </div>
            </div>
          </Section>

          {/* 4. Equipo */}
          <Section title="Máquina / Equipo (opcional)" open={openSections.equipo} onToggle={() => toggle('equipo')}>
            {clienteIdVal && maquinasCliente.length > 0 ? (
              <div className="mb-3">
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">
                  Máquina del cliente
                  <span className="text-[10px] font-normal text-[var(--color-text-mute)] ml-2">
                    (autocompleta marca, modelo y nº de serie)
                  </span>
                </label>
                <select
                  value={maquinaIdVal ?? ''}
                  onChange={(e) => selectMaquina(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                >
                  <option value="">— Sin máquina vinculada —</option>
                  {maquinasCliente.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.marca} · {m.modelo}
                      {m.numero_serie ? ` · ${m.numero_serie}` : ''}
                      {m.ubicacion ? ` — ${m.ubicacion}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : clienteIdVal && !maquinasLoading ? (
              <p className="mb-3 text-xs text-[var(--color-text-mute)]">
                Este cliente no tiene máquinas registradas. Puedes añadirlas desde su ficha o rellenar los datos a mano debajo.
              </p>
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field control={control} name="marca" label="Marca" />
              <Field control={control} name="modelo" label="Modelo" />
              <Field control={control} name="numero_serie" label="Nº serie" mono />
            </div>
          </Section>

          {/* 5. Asignación */}
          <Section title="Asignación (opcional)" open={openSections.asignacion} onToggle={() => toggle('asignacion')}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Técnico principal</label>
                <Controller
                  name="tecnico_id_principal"
                  control={control}
                  render={({ field }) => (
                    <select
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      <option value="">— Sin asignar —</option>
                      {tecnicos.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nombre}{t.apellidos ? ` ${t.apellidos}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Técnico secundario</label>
                <Controller
                  name="tecnico_id_secundario"
                  control={control}
                  render={({ field }) => (
                    <select
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      <option value="">— Sin asignar —</option>
                      {tecnicos.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nombre}{t.apellidos ? ` ${t.apellidos}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">Fecha prevista</label>
                <Controller
                  name="fecha_prevista"
                  control={control}
                  render={({ field }) => (
                    <input
                      type="date"
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    />
                  )}
                />
              </div>
            </div>
          </Section>

          {/* 6. Dirección */}
          <Section title="Dirección del servicio (opcional)" open={openSections.direccion} onToggle={() => toggle('direccion')}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <Field control={control} name="direccion_servicio" label="Dirección" />
              </div>
              <Field control={control} name="poblacion_servicio" label="Población" />
              <Field control={control} name="cp_servicio" label="Código postal" />
            </div>
            <p className="mt-2 text-xs text-[var(--color-text-mute)]">
              Se rellena automáticamente con la dirección del cliente al seleccionarlo.
            </p>
          </Section>

          {submitError && (
            <div className="rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-3 py-2 text-sm">
              {submitError}
            </div>
          )}
        </form>

        <footer className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] text-sm font-semibold focus-ring"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Crear aviso
          </button>
        </footer>
      </div>
    </div>
  );
};

interface SectionProps {
  title: string;
  open: boolean;
  required?: boolean;
  error?: string;
  onToggle: () => void;
  children: React.ReactNode;
}
const Section = ({ title, open, required, error, onToggle, children }: SectionProps) => (
  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[var(--color-cream-2)] transition-colors focus-ring"
    >
      <span className="font-semibold text-sm">
        {title}
        {required && <span className="text-[var(--color-danger)] ml-1">*</span>}
      </span>
      <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && (
      <div className="px-4 pb-4 pt-1">
        {children}
        {error && <p className="mt-1.5 text-xs text-[var(--color-danger)] font-medium">{error}</p>}
      </div>
    )}
  </div>
);

interface FieldProps {
  control: ReturnType<typeof useForm<AvisoFormValues>>['control'];
  name: 'marca' | 'modelo' | 'numero_serie' | 'direccion_servicio' | 'poblacion_servicio' | 'cp_servicio' | 'observaciones_internas';
  label: string;
  mono?: boolean;
}
const Field = ({ control, name, label, mono }: FieldProps) => (
  <div>
    <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">{label}</label>
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <input
          type="text"
          value={field.value ?? ''}
          onChange={(e) => field.onChange(e.target.value || null)}
          className={`w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none ${mono ? 'font-mono' : ''}`}
        />
      )}
    />
  </div>
);

export default AvisoForm;
