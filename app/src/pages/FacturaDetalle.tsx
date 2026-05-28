import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Building2,
  FileText,
  Receipt,
  Wrench,
  Download,
  Check,
  Loader2,
  AlertCircle,
  User,
  ChevronRight,
} from 'lucide-react';
import {
  getFactura,
  listLineasFactura,
  marcarPagada,
  type FacturaWithRelations,
} from '../lib/db/facturas';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import PagoBadge from '../modules/facturas/PagoBadge';
import Toast, { type ToastState } from '../modules/facturas/Toast';
import {
  formatDate,
  formatDateTime,
  formatEur,
  numeroMonoAviso,
  numeroMonoFactura,
} from '../modules/facturas/helpers';

interface LineaFactura {
  id: string;
  factura_id: string;
  orden: number;
  concepto: string;
  cantidad: number;
  precio_unitario: number;
  descuento_pct: number;
  iva_pct: number;
  total: number;
}

interface AvisoRelacionado {
  id: string;
  serie: string;
  numero: number;
  descripcion: string;
  fecha_servicio: string | null;
  completed_at: string | null;
  total_con_iva: number;
}

interface CreadorPerfil {
  id: string;
  nombre: string;
  apellidos: string | null;
}

const FacturaDetalle = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isRole = useAuthStore((s) => s.isRole);
  const organization = useAuthStore((s) => s.organization);
  const canEdit = isRole('admin', 'supervisor', 'oficina');
  const [generandoPdf, setGenerandoPdf] = useState(false);

  const [factura, setFactura] = useState<FacturaWithRelations | null>(null);
  const [lineas, setLineas] = useState<LineaFactura[]>([]);
  const [avisos, setAvisos] = useState<AvisoRelacionado[]>([]);
  const [creador, setCreador] = useState<CreadorPerfil | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (tone: ToastState['tone'], message: string) => {
    setToast({ id: Date.now(), tone, message });
  };

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [fact, ls, avs] = await Promise.all([
        getFactura(id),
        listLineasFactura(id),
        fetchAvisosRelacionados(id),
      ]);
      setFactura(fact);
      setLineas(ls as LineaFactura[]);
      setAvisos(avs);

      if (fact.created_by) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('id, nombre, apellidos')
          .eq('id', fact.created_by)
          .single();
        if (prof) setCreador(prof as CreadorPerfil);
      } else {
        setCreador(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido cargar la factura');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarcarPagada = async () => {
    if (!factura) return;
    setMarking(true);
    try {
      await marcarPagada(factura.id);
      setFactura({
        ...factura,
        pagada: true,
        fecha_pago: new Date().toISOString().slice(0, 10),
      });
      showToast('success', 'Factura marcada como pagada');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'No se pudo actualizar');
    } finally {
      setMarking(false);
    }
  };

  const handleDescargarPdf = async () => {
    if (!factura || !organization) return;
    // Si ya hay un PDF subido a Storage, lo descargamos directamente.
    if (factura.pdf_url) {
      window.open(factura.pdf_url, '_blank', 'noopener,noreferrer');
      return;
    }
    // Si no, lo generamos on-demand en el browser.
    setGenerandoPdf(true);
    try {
      const { downloadFacturaPdf } = await import('../lib/pdf/FacturaPdf');
      const cliente = factura.cliente
        ? {
            razon_social: factura.cliente.razon_social,
            cif: factura.cliente.cif,
            direccion:
              (factura.cliente as { direccion?: string | null }).direccion ??
              factura.cliente_direccion,
            cp: (factura.cliente as { cp?: string | null }).cp ?? null,
            poblacion: (factura.cliente as { poblacion?: string | null }).poblacion ?? null,
            provincia: (factura.cliente as { provincia?: string | null }).provincia ?? null,
          }
        : null;
      await downloadFacturaPdf({
        factura,
        cliente,
        organizacion: organization,
        lineas: lineas.map((l) => ({
          orden: Number((l as { orden?: number }).orden ?? 0),
          concepto: l.concepto,
          cantidad: Number(l.cantidad),
          precio_unitario: Number(l.precio_unitario),
          descuento_pct: Number(l.descuento_pct),
          iva_pct: Number(l.iva_pct),
          total: Number(l.total),
        })),
      });
      showToast('success', 'PDF descargado');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'No se pudo generar el PDF');
    } finally {
      setGenerandoPdf(false);
    }
  };

  const totalesLineas = useMemo(() => {
    const base = lineas.reduce(
      (acc, l) =>
        acc +
        Number(l.cantidad) *
          Number(l.precio_unitario) *
          (1 - Number(l.descuento_pct) / 100),
      0,
    );
    return base;
  }, [lineas]);

  if (loading) return <DetalleSkeleton />;
  if (error || !factura) {
    return (
      <DetalleError
        message={error ?? 'Factura no encontrada'}
        onRetry={load}
        onBack={() => navigate('/facturas')}
      />
    );
  }

  const numero = numeroMonoFactura(factura.serie, factura.numero);

  return (
    <div className="space-y-6">
      {/* Breadcrumb + header */}
      <div className="flex flex-col gap-3">
        <Link
          to="/facturas"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-soft)] hover:text-[var(--color-text)] font-medium w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a facturas
        </Link>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-semibold text-[var(--color-text-mute)] uppercase tracking-wider">
              {numero}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mt-1">
              {factura.cliente_razon_social}
            </h1>
            <p className="text-[var(--color-text-soft)] mt-1">
              Emitida el {formatDate(factura.fecha_emision)} ·{' '}
              {formatEur(factura.total)}
            </p>
          </div>
          <PagoBadge pagada={factura.pagada} />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Columna principal */}
        <div className="lg:col-span-2 space-y-6">
          <DatosFacturaCard factura={factura} />
          <ConceptosCard
            lineas={lineas}
            totales={{
              base: totalesLineas,
              ivaPct: factura.iva_pct,
              ivaImporte: factura.iva_importe,
              total: factura.total,
              baseFactura: factura.base_imponible,
            }}
          />
          <AvisosRelacionadosCard avisos={avisos} />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <EstadoCard
            factura={factura}
            canEdit={canEdit}
            marking={marking}
            onMarcarPagada={handleMarcarPagada}
          />
          <AccionesCard
            onDescargar={handleDescargarPdf}
            generando={generandoPdf}
          />
          <AuditoriaCard factura={factura} creador={creador} />
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

// ── Fetch local de avisos relacionados ───────────────────────────

const fetchAvisosRelacionados = async (facturaId: string): Promise<AvisoRelacionado[]> => {
  const { data, error } = await supabase
    .from('factura_avisos')
    .select(
      `aviso_id,
       aviso:avisos(id, serie, numero, descripcion, fecha_servicio, completed_at, total_con_iva)`,
    )
    .eq('factura_id', facturaId);
  if (error) throw error;
  const rows = (data ?? []) as Array<{
    aviso_id: string;
    aviso: AvisoRelacionado | AvisoRelacionado[] | null;
  }>;
  // PostgREST puede devolver el join como array u objeto según la relación.
  return rows
    .map((r) => (Array.isArray(r.aviso) ? r.aviso[0] : r.aviso))
    .filter((a): a is AvisoRelacionado => Boolean(a));
};

// ── Cards columna principal ──────────────────────────────────────

const DatosFacturaCard = ({ factura }: { factura: FacturaWithRelations }) => (
  <div className="card p-6">
    <div className="flex items-center gap-2 mb-5">
      <div className="w-9 h-9 rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center">
        <FileText className="w-4 h-4" strokeWidth={2.25} />
      </div>
      <h2 className="text-lg font-bold">Datos de la factura</h2>
    </div>

    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
      <Field
        icon={<Receipt className="w-3.5 h-3.5" />}
        label="Número"
        value={
          <span className="font-mono font-semibold">
            {numeroMonoFactura(factura.serie, factura.numero)}
          </span>
        }
      />
      <Field
        icon={<Calendar className="w-3.5 h-3.5" />}
        label="Fecha emisión"
        value={formatDate(factura.fecha_emision)}
      />
      <Field
        icon={<Calendar className="w-3.5 h-3.5" />}
        label="Fecha vencimiento"
        value={formatDate(factura.fecha_vencimiento)}
      />
      <Field
        icon={<CreditCard className="w-3.5 h-3.5" />}
        label="Forma de pago"
        value={<span className="capitalize">{factura.forma_pago}</span>}
      />
    </dl>

    <div className="mt-6 pt-5 border-t border-[var(--color-border)]">
      <div className="flex items-center gap-2 mb-3">
        <Building2 className="w-4 h-4 text-[var(--color-text-mute)]" />
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
          Cliente
        </span>
      </div>
      <div className="font-bold text-base">{factura.cliente_razon_social}</div>
      {factura.cliente_cif ? (
        <div className="text-sm text-[var(--color-text-soft)] mt-0.5">
          CIF: {factura.cliente_cif}
        </div>
      ) : null}
      {factura.cliente_direccion ? (
        <div className="text-sm text-[var(--color-text-soft)] mt-0.5">
          {factura.cliente_direccion}
        </div>
      ) : null}
    </div>
  </div>
);

interface ConceptosCardProps {
  lineas: LineaFactura[];
  totales: {
    base: number;
    ivaPct: number;
    ivaImporte: number;
    total: number;
    baseFactura: number;
  };
}

const ConceptosCard = ({ lineas, totales }: ConceptosCardProps) => (
  <div className="card p-6">
    <div className="flex items-center gap-2 mb-5">
      <div className="w-9 h-9 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] grid place-items-center">
        <Receipt className="w-4 h-4" strokeWidth={2.25} />
      </div>
      <h2 className="text-lg font-bold">Conceptos</h2>
    </div>

    {lineas.length === 0 ? (
      <div className="p-6 text-center text-sm text-[var(--color-text-mute)] border border-dashed border-[var(--color-border)] rounded-xl">
        Esta factura no tiene líneas registradas.
      </div>
    ) : (
      <>
        {/* Mobile: cards */}
        <div className="md:hidden space-y-3">
          {lineas.map((l) => (
            <div
              key={l.id}
              className="card-soft p-3 text-sm"
            >
              <div className="font-semibold mb-2">{l.concepto}</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[var(--color-text-mute)]">Cant.: </span>
                  <span className="font-mono">{l.cantidad}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-mute)]">Precio: </span>
                  <span className="font-mono">{formatEur(l.precio_unitario)}</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-mute)]">Desc.: </span>
                  <span className="font-mono">{l.descuento_pct}%</span>
                </div>
                <div>
                  <span className="text-[var(--color-text-mute)]">IVA: </span>
                  <span className="font-mono">{l.iva_pct}%</span>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-[var(--color-border)] flex justify-between items-baseline">
                <span className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
                  Total
                </span>
                <span className="font-mono font-bold">{formatEur(l.total)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop: tabla */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] border-b border-[var(--color-border)]">
                <th className="py-2 pr-3">Concepto</th>
                <th className="py-2 px-2 text-right w-16">Cant.</th>
                <th className="py-2 px-2 text-right w-24">Precio</th>
                <th className="py-2 px-2 text-right w-16">Desc.</th>
                <th className="py-2 px-2 text-right w-16">IVA</th>
                <th className="py-2 pl-2 text-right w-28">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {lineas.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 pr-3">{l.concepto}</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums">{l.cantidad}</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums">
                    {formatEur(l.precio_unitario)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[var(--color-text-soft)]">
                    {l.descuento_pct}%
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[var(--color-text-soft)]">
                    {l.iva_pct}%
                  </td>
                  <td className="py-3 pl-2 text-right font-mono tabular-nums font-semibold">
                    {formatEur(l.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )}

    {/* Footer totales */}
    <div className="mt-5 pt-5 border-t border-[var(--color-border)]">
      <div className="ml-auto md:max-w-xs space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-[var(--color-text-soft)]">Base imponible</span>
          <span className="font-mono tabular-nums">{formatEur(totales.baseFactura)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-text-soft)]">IVA ({totales.ivaPct}%)</span>
          <span className="font-mono tabular-nums">{formatEur(totales.ivaImporte)}</span>
        </div>
        <div className="flex justify-between items-baseline pt-2 border-t border-[var(--color-border)]">
          <span className="font-bold">Total</span>
          <span className="font-mono tabular-nums font-bold text-lg text-[var(--color-brand-700)]">
            {formatEur(totales.total)}
          </span>
        </div>
      </div>
    </div>
  </div>
);

const AvisosRelacionadosCard = ({ avisos }: { avisos: AvisoRelacionado[] }) => (
  <div className="card p-6">
    <div className="flex items-center gap-2 mb-5">
      <div className="w-9 h-9 rounded-xl bg-[var(--color-purple-soft)] text-[var(--color-purple)] grid place-items-center">
        <Wrench className="w-4 h-4" strokeWidth={2.25} />
      </div>
      <h2 className="text-lg font-bold">Avisos relacionados</h2>
    </div>

    {avisos.length === 0 ? (
      <div className="p-4 text-center text-sm text-[var(--color-text-mute)] border border-dashed border-[var(--color-border)] rounded-xl">
        Sin avisos vinculados.
      </div>
    ) : (
      <ul className="divide-y divide-[var(--color-border)]">
        {avisos.map((a) => (
          <li key={a.id}>
            <Link
              to={`/avisos/${a.id}`}
              className="flex items-center gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-[var(--color-cream-2)] transition-colors group"
            >
              <span className="text-[11px] font-mono font-semibold text-[var(--color-text-mute)] w-16 shrink-0">
                {numeroMonoAviso(a.serie, a.numero)}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{a.descripcion}</div>
                <div className="text-xs text-[var(--color-text-mute)] mt-0.5">
                  {formatDate(a.completed_at ?? a.fecha_servicio)}
                </div>
              </div>
              <span className="font-mono font-semibold text-sm shrink-0 tabular-nums">
                {formatEur(a.total_con_iva)}
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--color-text-mute)] group-hover:text-[var(--color-brand-600)] shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    )}
  </div>
);

// ── Sidebar cards ────────────────────────────────────────────────

interface EstadoCardProps {
  factura: FacturaWithRelations;
  canEdit: boolean;
  marking: boolean;
  onMarcarPagada: () => void;
}

const EstadoCard = ({ factura, canEdit, marking, onMarcarPagada }: EstadoCardProps) => (
  <div className="card p-6">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
      Estado
    </h3>
    <div className="flex items-center justify-between">
      <PagoBadge pagada={factura.pagada} />
      {factura.fecha_pago ? (
        <span className="text-xs text-[var(--color-text-mute)]">
          {formatDate(factura.fecha_pago)}
        </span>
      ) : null}
    </div>

    {!factura.pagada && canEdit ? (
      <button
        type="button"
        onClick={onMarcarPagada}
        disabled={marking}
        className="mt-4 w-full inline-flex items-center justify-center gap-2 brand-gradient text-white font-semibold px-4 py-2.5 rounded-xl shadow-sm hover:opacity-95 disabled:opacity-50 focus-ring text-sm"
      >
        {marking ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Check className="w-4 h-4" strokeWidth={2.5} />
        )}
        Marcar como pagada
      </button>
    ) : null}
  </div>
);

interface AccionesCardProps {
  onDescargar: () => void;
  generando: boolean;
}

const AccionesCard = ({ onDescargar, generando }: AccionesCardProps) => (
  <div className="card p-6">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
      Acciones
    </h3>
    <div className="space-y-2">
      <button
        type="button"
        onClick={onDescargar}
        disabled={generando}
        className="w-full inline-flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] focus-ring text-sm font-semibold text-[var(--color-text-soft)] disabled:opacity-60"
      >
        <span className="inline-flex items-center gap-2">
          {generando ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {generando ? 'Generando PDF…' : 'Descargar PDF'}
        </span>
      </button>
    </div>
  </div>
);

interface AuditoriaCardProps {
  factura: FacturaWithRelations;
  creador: CreadorPerfil | null;
}

const AuditoriaCard = ({ factura, creador }: AuditoriaCardProps) => (
  <div className="card p-6">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
      Auditoría
    </h3>
    <dl className="space-y-3 text-sm">
      <div className="flex items-start gap-2.5">
        <User className="w-4 h-4 text-[var(--color-text-mute)] mt-0.5 shrink-0" />
        <div className="min-w-0">
          <dt className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
            Creada por
          </dt>
          <dd className="font-medium mt-0.5">
            {creador
              ? `${creador.nombre}${creador.apellidos ? ` ${creador.apellidos}` : ''}`
              : 'Sistema'}
          </dd>
        </div>
      </div>
      <div className="flex items-start gap-2.5">
        <Calendar className="w-4 h-4 text-[var(--color-text-mute)] mt-0.5 shrink-0" />
        <div className="min-w-0">
          <dt className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
            Fecha de creación
          </dt>
          <dd className="font-medium mt-0.5">{formatDateTime(factura.created_at)}</dd>
        </div>
      </div>
      {factura.updated_at && factura.updated_at !== factura.created_at ? (
        <div className="flex items-start gap-2.5">
          <Calendar className="w-4 h-4 text-[var(--color-text-mute)] mt-0.5 shrink-0" />
          <div className="min-w-0">
            <dt className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider font-semibold">
              Última modificación
            </dt>
            <dd className="font-medium mt-0.5">{formatDateTime(factura.updated_at)}</dd>
          </div>
        </div>
      ) : null}
    </dl>
  </div>
);

// ── Helpers locales ──────────────────────────────────────────────

interface FieldProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

const Field = ({ icon, label, value }: FieldProps) => (
  <div className="min-w-0">
    <dt className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
      <span className="text-[var(--color-text-mute)]">{icon}</span>
      {label}
    </dt>
    <dd className="text-sm font-medium mt-1">{value}</dd>
  </div>
);

// ── States ───────────────────────────────────────────────────────

const DetalleSkeleton = () => (
  <div className="space-y-6 animate-pulse">
    <div>
      <div className="h-3 bg-[var(--color-cream-3)] rounded w-24 mb-3" />
      <div className="h-8 bg-[var(--color-cream-3)] rounded w-1/2" />
      <div className="h-3 bg-[var(--color-cream-3)] rounded w-1/3 mt-3" />
    </div>
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="card p-6 h-48" />
        <div className="card p-6 h-72" />
        <div className="card p-6 h-32" />
      </div>
      <div className="space-y-6">
        <div className="card p-6 h-32" />
        <div className="card p-6 h-36" />
        <div className="card p-6 h-44" />
      </div>
    </div>
  </div>
);

const DetalleError = ({
  message,
  onRetry,
  onBack,
}: {
  message: string;
  onRetry: () => void;
  onBack: () => void;
}) => (
  <div className="card p-10 text-center max-w-lg mx-auto">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center mb-4">
      <AlertCircle className="w-7 h-7" />
    </div>
    <h3 className="font-bold text-lg">No hemos podido cargar la factura</h3>
    <p className="text-sm text-[var(--color-text-soft)] mt-1">{message}</p>
    <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] focus-ring text-sm font-semibold"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver
      </button>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-4 py-2 rounded-xl shadow-sm hover:opacity-95 focus-ring text-sm"
      >
        Reintentar
      </button>
    </div>
  </div>
);

export default FacturaDetalle;
