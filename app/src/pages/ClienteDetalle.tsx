import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Building2,
  Cpu,
  CreditCard,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Percent,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import {
  archiveCliente,
  deleteCliente,
  getCliente,
} from '../lib/db/clientes';
import type { Cliente, Maquina } from '../types/database';
import ClienteForm from '../modules/clientes/ClienteForm';
import Toast, { type ToastState } from '../modules/clientes/Toast';
import { FORMA_PAGO_LABELS, type FormaPago } from '../modules/clientes/schemas';
import { listMaquinas, type MaquinaWithCliente } from '../lib/db/maquinas';
import MaquinasTable from '../modules/maquinas/MaquinasTable';
import MaquinaForm from '../modules/maquinas/MaquinaForm';

const ClienteDetalle = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const profile = useAuthStore((s) => s.profile);
  const orgId = useAuthStore((s) => s.organization?.id ?? null);
  const userId = profile?.id ?? null;
  const role = profile?.role;
  const canEdit = role === 'admin' || role === 'supervisor' || role === 'oficina';
  const canDelete = role === 'admin';

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<null | 'archive' | 'delete'>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Máquinas del cliente
  const [maquinas, setMaquinas] = useState<MaquinaWithCliente[]>([]);
  const [maquinasLoading, setMaquinasLoading] = useState(false);
  const [maquinaFormOpen, setMaquinaFormOpen] = useState(false);
  const [editMaquinaTarget, setEditMaquinaTarget] = useState<Maquina | null>(null);

  const pushToast = useCallback(
    (tone: ToastState['tone'], message: string, durationMs?: number) => {
      setToast({ id: Date.now(), tone, message, durationMs });
    },
    [],
  );

  // ── Fetch ─────────────────────────────────────────────────────
  const fetchCliente = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const data = await getCliente(id);
      setCliente(data);
    } catch (err) {
      // PGRST116: no rows. Lo tratamos como notFound; el resto, como error real.
      const message = err instanceof Error ? err.message : 'Error al cargar el cliente.';
      const code =
        err && typeof err === 'object' && 'code' in err ? (err as { code?: string }).code : '';
      if (code === 'PGRST116' || /no.*row|0 rows|not found/i.test(message)) {
        setNotFound(true);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchCliente();
  }, [fetchCliente]);

  // Cargar máquinas del cliente
  const fetchMaquinas = useCallback(async () => {
    if (!id) return;
    setMaquinasLoading(true);
    try {
      const { rows } = await listMaquinas({ clienteId: id, archivado: false, limit: 100 });
      setMaquinas(rows);
    } catch {
      setMaquinas([]);
    } finally {
      setMaquinasLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchMaquinas();
  }, [fetchMaquinas]);

  // ── Acciones ──────────────────────────────────────────────────
  const handleSaved = useCallback(
    (updated: Cliente) => {
      setCliente(updated);
      pushToast('success', 'Cliente actualizado.');
    },
    [pushToast],
  );

  const handleToggleArchivado = useCallback(async () => {
    if (!cliente) return;
    setActionLoading('archive');
    try {
      await archiveCliente(cliente.id, !cliente.archivado);
      const next = { ...cliente, archivado: !cliente.archivado };
      setCliente(next);
      pushToast(
        'success',
        next.archivado
          ? `"${next.razon_social}" archivado.`
          : `"${next.razon_social}" desarchivado.`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo cambiar el estado.';
      pushToast('error', message);
    } finally {
      setActionLoading(null);
    }
  }, [cliente, pushToast]);

  const handleDelete = useCallback(async () => {
    if (!cliente) return;
    setActionLoading('delete');
    try {
      await deleteCliente(cliente.id);
      pushToast('success', `"${cliente.razon_social}" eliminado.`);
      // Pequeño retraso para que el toast se vea antes de navegar.
      window.setTimeout(() => navigate('/clientes'), 600);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar el cliente.';
      pushToast('error', message);
      setActionLoading(null);
    }
  }, [cliente, pushToast, navigate]);

  // ── Render ────────────────────────────────────────────────────

  const backLink = (
    <Link
      to="/clientes"
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-soft)] hover:text-[var(--color-text)] focus-ring rounded-lg px-2 py-1 -ml-2"
    >
      <ArrowLeft className="w-4 h-4" />
      Volver a clientes
    </Link>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {backLink}
        <DetalleSkeleton />
      </div>
    );
  }

  if (notFound || !cliente) {
    return (
      <div className="space-y-6">
        {backLink}
        <div className="card p-10 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-[var(--color-cream-3)] text-[var(--color-text-soft)] grid place-items-center">
            <Building2 className="w-7 h-7" strokeWidth={2} />
          </div>
          <div>
            <h2 className="font-bold text-lg">Cliente no encontrado</h2>
            <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto">
              El cliente que buscas no existe o ya no está disponible.
            </p>
          </div>
          <Link
            to="/clientes"
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a clientes
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {backLink}
        <div className="card p-8 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
            <AlertCircle className="w-6 h-6" strokeWidth={2.25} />
          </div>
          <div>
            <h3 className="font-bold">No se pudo cargar el cliente</h3>
            <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto break-words">
              {error}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchCliente()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
          >
            <RefreshCw className="w-4 h-4" strokeWidth={2.5} />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const formaPagoLabel = FORMA_PAGO_LABELS[cliente.forma_pago as FormaPago] ?? cliente.forma_pago;
  const direccionLines: string[] = [];
  if (cliente.direccion) direccionLines.push(cliente.direccion);
  const cpPoblacion = [cliente.cp, cliente.poblacion].filter(Boolean).join(' ');
  if (cpPoblacion) direccionLines.push(cpPoblacion);
  const provinciaPais = [cliente.provincia, cliente.pais].filter(Boolean).join(', ');
  if (provinciaPais) direccionLines.push(provinciaPais);

  return (
    <div className="space-y-6">
      {backLink}

      {/* Header */}
      <header className="card p-6 md:p-8 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)] truncate">
                {cliente.razon_social}
              </h1>
              {cliente.archivado ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--color-cream-3)] text-[var(--color-text-soft)] px-2 py-0.5 rounded-full">
                  Archivado
                </span>
              ) : null}
              {cliente.tiene_mantenimiento ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--color-brand-100)] text-[var(--color-brand-700)] px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" strokeWidth={2.5} />
                  Mantenimiento
                </span>
              ) : null}
            </div>
            {cliente.cif ? (
              <p className="text-sm font-mono text-[var(--color-text-soft)] mt-1">
                CIF · {cliente.cif}
              </p>
            ) : null}
            {cliente.contacto_principal ? (
              <p className="text-sm text-[var(--color-text-soft)] mt-1 inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                {cliente.contacto_principal}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-4 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
              >
                <Pencil className="w-4 h-4" strokeWidth={2.5} />
                Editar
              </button>
            ) : null}
            {canEdit ? (
              <button
                type="button"
                onClick={() => void handleToggleArchivado()}
                disabled={actionLoading !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] font-semibold text-sm hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-60"
              >
                {actionLoading === 'archive' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : cliente.archivado ? (
                  <ArchiveRestore className="w-4 h-4" strokeWidth={2.25} />
                ) : (
                  <Archive className="w-4 h-4" strokeWidth={2.25} />
                )}
                {cliente.archivado ? 'Desarchivar' : 'Archivar'}
              </button>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={actionLoading !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-danger)]/30 text-[var(--color-danger)] font-semibold text-sm hover:bg-[var(--color-danger-soft)] focus-ring disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" strokeWidth={2.25} />
                Eliminar
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Grid de cards */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Datos fiscales */}
        <section className="card p-6">
          <SectionHeader icon={<Building2 className="w-4 h-4" />} title="Datos fiscales" />
          <dl className="mt-4 space-y-3">
            <DataRow label="Razón social" value={cliente.razon_social} />
            <DataRow label="CIF / NIF" value={cliente.cif} mono />
            <DataRow label="Contacto principal" value={cliente.contacto_principal} />
            <DataRow
              label="Email"
              value={cliente.email}
              icon={<Mail className="w-3.5 h-3.5" />}
              href={cliente.email ? `mailto:${cliente.email}` : undefined}
            />
            <DataRow
              label="Teléfono"
              value={cliente.telefono}
              icon={<Phone className="w-3.5 h-3.5" />}
              href={cliente.telefono ? `tel:${cliente.telefono.replace(/\s+/g, '')}` : undefined}
            />
            {cliente.movil && (
              <DataRow
                label="Móvil"
                value={cliente.movil}
                icon={<Smartphone className="w-3.5 h-3.5" />}
                href={`tel:${cliente.movil.replace(/\s+/g, '')}`}
              />
            )}
            {cliente.whatsapp && (
              <DataRow
                label="WhatsApp"
                value={cliente.whatsapp}
                icon={<MessageCircle className="w-3.5 h-3.5" />}
                href={`https://wa.me/${cliente.whatsapp.replace(/[^0-9+]/g, '').replace(/^\+/, '')}`}
              />
            )}
            {cliente.telefono_otro && (
              <DataRow
                label="Otro teléfono"
                value={cliente.telefono_otro}
                icon={<Phone className="w-3.5 h-3.5" />}
                href={`tel:${cliente.telefono_otro.replace(/\s+/g, '')}`}
              />
            )}
            <DataRow
              label="Dirección"
              value={direccionLines.length > 0 ? direccionLines.join('\n') : null}
              icon={<MapPin className="w-3.5 h-3.5" />}
              multiline
            />
          </dl>
        </section>

        {/* Datos comerciales */}
        <section className="card p-6">
          <SectionHeader icon={<CreditCard className="w-4 h-4" />} title="Datos comerciales" />
          <dl className="mt-4 space-y-3">
            <DataRow label="Forma de pago" value={formaPagoLabel} />
            <DataRow
              label="IVA aplicable"
              value={`${cliente.iva_aplicable}%`}
              icon={<Percent className="w-3.5 h-3.5" />}
            />
            <DataRow
              label="Mantenimiento"
              value={cliente.tiene_mantenimiento ? 'Sí, con contrato' : 'No'}
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
            />
            <DataRow label="Notas" value={cliente.notas} multiline />
          </dl>
        </section>
      </div>

      {/* Máquinas del cliente */}
      <section className="card p-6">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 grid place-items-center rounded-lg bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
              <Cpu className="w-4 h-4" />
            </span>
            <h2 className="font-bold text-sm uppercase tracking-wider text-[var(--color-text-soft)]">
              Máquinas
            </h2>
            {!maquinasLoading && (
              <span className="text-xs text-[var(--color-text-mute)]">
                ({maquinas.length})
              </span>
            )}
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEditMaquinaTarget(null);
                setMaquinaFormOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Añadir máquina
            </button>
          )}
        </div>
        <div className="mt-4">
          {maquinasLoading ? (
            <div className="space-y-2" aria-busy="true">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-12 bg-[var(--color-cream-2)] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : maquinas.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-sm text-[var(--color-text-soft)]">
                Este cliente aún no tiene máquinas registradas.
              </p>
            </div>
          ) : (
            <MaquinasTable
              rows={maquinas}
              hideClienteColumn
              canEdit={canEdit}
              onEdit={(m) => {
                setEditMaquinaTarget(m);
                setMaquinaFormOpen(true);
              }}
            />
          )}
        </div>
      </section>

      {/* Modal edición de cliente */}
      <ClienteForm
        open={formOpen}
        target={cliente}
        orgId={orgId}
        userId={userId}
        onClose={() => setFormOpen(false)}
        onSaved={(c) => handleSaved(c)}
        onError={(msg) => pushToast('error', msg)}
      />

      {/* Modal de máquina (crear / editar) */}
      <MaquinaForm
        open={maquinaFormOpen}
        target={editMaquinaTarget}
        fixedCliente={editMaquinaTarget ? null : cliente}
        orgId={orgId}
        userId={userId}
        onClose={() => {
          setMaquinaFormOpen(false);
          setEditMaquinaTarget(null);
        }}
        onSaved={(_m, mode) => {
          pushToast('success', mode === 'create' ? 'Máquina añadida.' : 'Máquina actualizada.');
          void fetchMaquinas();
        }}
        onError={(msg) => pushToast('error', msg)}
      />

      {/* Confirmación de borrado */}
      {confirmDelete ? (
        <ConfirmDeleteDialog
          razonSocial={cliente.razon_social}
          loading={actionLoading === 'delete'}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => void handleDelete()}
        />
      ) : null}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

// ── Subcomponentes ───────────────────────────────────────────────

const SectionHeader = ({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) => (
  <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border)]">
    <span className="w-7 h-7 grid place-items-center rounded-lg bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
      {icon}
    </span>
    <h2 className="font-bold text-sm uppercase tracking-wider text-[var(--color-text-soft)]">
      {title}
    </h2>
  </div>
);

interface DataRowProps {
  label: string;
  value: string | null | undefined;
  icon?: React.ReactNode;
  href?: string;
  mono?: boolean;
  multiline?: boolean;
}

const DataRow = ({ label, value, icon, href, mono, multiline }: DataRowProps) => {
  const hasValue = !!value && value.length > 0;
  const valueClass = `text-sm ${mono ? 'font-mono' : ''} ${
    multiline ? 'whitespace-pre-line' : ''
  } ${hasValue ? 'text-[var(--color-text)]' : 'text-[var(--color-text-mute)] italic'}`;

  return (
    <div className="grid grid-cols-[140px,1fr] gap-3 items-start">
      <dt className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)] pt-1">
        {label}
      </dt>
      <dd className={valueClass}>
        {hasValue && href ? (
          <a
            href={href}
            className="inline-flex items-center gap-1.5 text-[var(--color-brand-700)] hover:underline focus-ring rounded"
          >
            {icon}
            <span className="break-all">{value}</span>
          </a>
        ) : hasValue ? (
          <span className="inline-flex items-start gap-1.5">
            {icon ? <span className="mt-0.5 text-[var(--color-text-mute)]">{icon}</span> : null}
            <span className="break-words">{value}</span>
          </span>
        ) : (
          'Sin datos'
        )}
      </dd>
    </div>
  );
};

const DetalleSkeleton = () => (
  <div className="space-y-6" aria-busy="true">
    <div className="card p-6 md:p-8 animate-pulse">
      <div className="h-7 w-64 bg-[var(--color-cream-3)] rounded" />
      <div className="h-3 w-40 bg-[var(--color-cream-2)] rounded mt-3" />
    </div>
    <div className="grid lg:grid-cols-2 gap-6">
      {[0, 1].map((i) => (
        <div key={i} className="card p-6 animate-pulse">
          <div className="h-4 w-32 bg-[var(--color-cream-3)] rounded" />
          <div className="mt-5 space-y-3">
            {Array.from({ length: 4 }).map((_, j) => (
              <div key={j} className="grid grid-cols-[140px,1fr] gap-3">
                <div className="h-3 w-20 bg-[var(--color-cream-2)] rounded" />
                <div className="h-3 w-3/4 bg-[var(--color-cream-2)] rounded" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

interface ConfirmDeleteDialogProps {
  razonSocial: string;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const ConfirmDeleteDialog = ({
  razonSocial,
  loading,
  onCancel,
  onConfirm,
}: ConfirmDeleteDialogProps) => (
  <div
    className="fixed inset-0 z-50 grid place-items-center p-4 fade-in"
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="confirm-delete-title"
  >
    <button
      type="button"
      aria-label="Cancelar"
      onClick={loading ? undefined : onCancel}
      className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
    />
    <div className="relative w-full max-w-md card p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="shrink-0 w-10 h-10 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
          <Trash2 className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div className="min-w-0">
          <h2 id="confirm-delete-title" className="font-bold text-lg">
            Eliminar cliente
          </h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-1">
            Vas a eliminar definitivamente <strong>{razonSocial}</strong>. Esta acción no se puede
            deshacer. Si el cliente tiene avisos o facturas, considera archivarlo en su lugar.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-60"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-[var(--color-danger)] text-white font-semibold px-4 py-2 rounded-xl shadow-sm hover:opacity-95 focus-ring disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Eliminar
        </button>
      </div>
    </div>
  </div>
);

export default ClienteDetalle;
