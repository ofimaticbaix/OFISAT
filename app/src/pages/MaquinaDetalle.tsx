import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Cpu,
  Hash,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { deleteMaquina, getMaquina, type MaquinaWithCliente } from '../lib/db/maquinas';
import MaquinaForm from '../modules/maquinas/MaquinaForm';
import Toast, { type ToastState } from '../modules/clientes/Toast';

const MaquinaDetalle = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const profile = useAuthStore((s) => s.profile);
  const orgId = useAuthStore((s) => s.organization?.id ?? null);
  const userId = profile?.id ?? null;
  const role = profile?.role;
  const canEdit = role === 'admin' || role === 'supervisor' || role === 'oficina';
  const canDelete = role === 'admin';

  const [maquina, setMaquina] = useState<MaquinaWithCliente | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<'delete' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const m = await getMaquina(id);
      setMaquina(m);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la máquina.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const pushToast = (tone: ToastState['tone'], message: string) =>
    setToast({ id: Date.now(), tone, message });

  const handleDelete = async () => {
    if (!maquina) return;
    setActionLoading('delete');
    try {
      await deleteMaquina(maquina.id);
      navigate('/maquinas');
    } catch (e) {
      pushToast('error', e instanceof Error ? e.message : 'No se pudo eliminar la máquina.');
    } finally {
      setActionLoading(null);
      setConfirmDelete(false);
    }
  };

  if (loading) return <DetalleSkeleton />;

  if (error || !maquina) {
    return (
      <div className="space-y-4">
        <Link
          to="/maquinas"
          className="inline-flex items-center gap-2 text-sm text-[var(--color-text-soft)] hover:text-[var(--color-text)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a máquinas
        </Link>
        <div className="card p-8 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
            <AlertCircle className="w-6 h-6" strokeWidth={2.25} />
          </div>
          <h3 className="font-bold">No se pudo cargar la máquina</h3>
          {error ? (
            <p className="text-sm text-[var(--color-text-soft)] break-words">{error}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
          >
            <RefreshCw className="w-4 h-4" />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/maquinas"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-text-soft)] hover:text-[var(--color-text)]"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver a máquinas
      </Link>

      {/* Header */}
      <header className="card p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)] inline-flex items-center gap-2">
                <Cpu className="w-6 h-6 text-[var(--color-brand-600)]" />
                {maquina.marca} · {maquina.modelo}
              </h1>
              {maquina.tiene_mantenimiento ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--color-brand-100)] text-[var(--color-brand-700)] px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" strokeWidth={2.5} />
                  Mantenimiento
                </span>
              ) : null}
            </div>
            {maquina.numero_serie ? (
              <p className="text-sm font-mono text-[var(--color-text-soft)] mt-1 inline-flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5" />
                {maquina.numero_serie}
              </p>
            ) : null}
            {maquina.cliente ? (
              <Link
                to={`/clientes/${maquina.cliente.id}`}
                className="text-sm text-[var(--color-brand-700)] hover:underline mt-1 inline-flex items-center gap-1.5"
              >
                <User className="w-3.5 h-3.5" />
                {maquina.cliente.razon_social}
              </Link>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-4 py-2 rounded-xl shadow-sm hover:opacity-95 focus-ring"
              >
                <Pencil className="w-4 h-4" strokeWidth={2.5} />
                Editar
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={actionLoading !== null}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-danger)]/30 text-[var(--color-danger)] font-semibold text-sm hover:bg-[var(--color-danger-soft)] focus-ring disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" strokeWidth={2.25} />
                Eliminar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Grid de cards */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Ubicación */}
        <section className="card p-6">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border)]">
            <span className="w-7 h-7 grid place-items-center rounded-lg bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
              <MapPin className="w-4 h-4" />
            </span>
            <h2 className="font-bold text-sm uppercase tracking-wider text-[var(--color-text-soft)]">
              Ubicación
            </h2>
          </div>
          <dl className="mt-4 space-y-3">
            <DataRow
              label="Ubicación"
              value={maquina.ubicacion}
              hint="Lugar dentro del inmueble"
            />
            <DataRow label="Dirección" value={maquina.direccion} />
            <DataRow label="Población" value={maquina.poblacion} />
            <DataRow label="Código postal" value={maquina.cp} mono />
          </dl>
        </section>

        {/* Estado / notas */}
        <section className="card p-6">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border)]">
            <span className="w-7 h-7 grid place-items-center rounded-lg bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h2 className="font-bold text-sm uppercase tracking-wider text-[var(--color-text-soft)]">
              Estado y notas
            </h2>
          </div>
          <dl className="mt-4 space-y-3">
            <DataRow
              label="Mantenimiento"
              value={maquina.tiene_mantenimiento ? 'Sí, con contrato' : 'No'}
            />
            <DataRow label="Notas" value={maquina.notas} multiline />
          </dl>
        </section>
      </div>

      {/* Modal edición */}
      <MaquinaForm
        open={formOpen}
        target={maquina}
        orgId={orgId}
        userId={userId}
        onClose={() => setFormOpen(false)}
        onSaved={(m) => {
          pushToast('success', 'Máquina actualizada.');
          void load();
          void m;
        }}
        onError={(msg) => pushToast('error', msg)}
      />

      {confirmDelete && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
            onClick={() => setConfirmDelete(false)}
            aria-label="Cerrar"
          />
          <div className="relative card max-w-md w-full p-6">
            <h3 className="font-bold text-lg">¿Eliminar máquina?</h3>
            <p className="text-sm text-[var(--color-text-soft)] mt-2">
              Vas a eliminar “{maquina.marca} · {maquina.modelo}”. Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={actionLoading === 'delete'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-danger)] text-white font-semibold focus-ring disabled:opacity-60"
              >
                {actionLoading === 'delete' && <Loader2 className="w-4 h-4 animate-spin" />}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

interface DataRowProps {
  label: string;
  value: string | null | undefined;
  mono?: boolean;
  multiline?: boolean;
  hint?: string;
}

const DataRow = ({ label, value, mono, multiline, hint }: DataRowProps) => {
  const hasValue = !!value && value.length > 0;
  const valueClass = `text-sm ${mono ? 'font-mono' : ''} ${
    multiline ? 'whitespace-pre-line' : ''
  } ${hasValue ? 'text-[var(--color-text)]' : 'text-[var(--color-text-mute)] italic'}`;
  return (
    <div className="grid grid-cols-[140px,1fr] gap-3 items-start">
      <dt className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)] pt-1">
        {label}
        {hint ? <div className="text-[10px] normal-case font-normal mt-0.5">{hint}</div> : null}
      </dt>
      <dd className={valueClass}>{hasValue ? value : 'Sin datos'}</dd>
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

export default MaquinaDetalle;
