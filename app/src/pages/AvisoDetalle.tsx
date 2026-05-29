import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MoreVertical,
  Play,
  CheckCircle2,
  XCircle,
  UserPlus,
  ChevronRight,
  Cpu,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  CalendarClock,
  Pencil,
  Wrench,
  Package,
  ClipboardPen,
} from 'lucide-react';
import {
  getAviso,
  listLineasAviso,
  listEventosAviso,
  changeEstadoAviso,
  updateAviso,
  addComentarioAviso,
  posponerAviso,
  type AvisoWithRelations,
} from '../lib/db/avisos';
import { listPiezasAviso } from '../lib/db/aviso_piezas';
import { listTecnicos } from '../lib/db/tecnicos';
import type {
  AvisoEstado,
  AvisoLinea,
  AvisoPieza,
  AvisoPrioridad,
  AvisoTipo,
  Profile,
} from '../types/database';
import EstadoBadge from '../modules/avisos/EstadoBadge';
import PrioridadBadge from '../modules/avisos/PrioridadBadge';
import AvisoLineas from '../modules/avisos/AvisoLineas';
import AvisoTimeline, { type AvisoEvento } from '../modules/avisos/AvisoTimeline';
import AsignarTecnicoModal from '../modules/avisos/AsignarTecnicoModal';
import CompletarAvisoModal from '../modules/avisos/CompletarAvisoModal';
import ComentarioModal from '../modules/avisos/ComentarioModal';
import PosponerVisitaModal from '../modules/avisos/PosponerVisitaModal';
import EditarAvisoModal from '../modules/avisos/EditarAvisoModal';
import EditarInformeModal from '../modules/avisos/EditarInformeModal';
import AvisoPiezas from '../modules/avisos/AvisoPiezas';
import { useAuthStore } from '../store/authStore';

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

const fmtEur = (n: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);

const AvisoDetalle = () => {
  const { id } = useParams<{ id: string }>();
  const profile = useAuthStore((s) => s.profile);
  const organization = useAuthStore((s) => s.organization);

  const [aviso, setAviso] = useState<AvisoWithRelations | null>(null);
  const [lineas, setLineas] = useState<AvisoLinea[]>([]);
  const [piezas, setPiezas] = useState<AvisoPieza[]>([]);
  const [eventos, setEventos] = useState<AvisoEvento[]>([]);
  const [tecnicos, setTecnicos] = useState<Profile[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [transitioning, setTransitioning] = useState<AvisoEstado | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstMenuItemRef = useRef<HTMLButtonElement>(null);
  const [asignarOpen, setAsignarOpen] = useState(false);
  const [asignarSec, setAsignarSec] = useState(false);
  const [completarOpen, setCompletarOpen] = useState(false);
  const [comentarioOpen, setComentarioOpen] = useState(false);
  const [posponerOpen, setPosponerOpen] = useState(false);
  const [editarOpen, setEditarOpen] = useState(false);
  const [editarInformeOpen, setEditarInformeOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [a, ls, ps, evs, tecs] = await Promise.all([
        getAviso(id),
        listLineasAviso(id),
        listPiezasAviso(id),
        listEventosAviso(id),
        listTecnicos(),
      ]);
      setAviso(a);
      setLineas(ls);
      setPiezas(ps);
      setEventos(evs as unknown as AvisoEvento[]);
      setTecnicos(tecs);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar el aviso');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // A11y: cerrar dropdown con Escape o click fuera; focus al primer item al abrir.
  useEffect(() => {
    if (!menuOpen) return;
    // Focus al primer ítem cuando se abre.
    queueMicrotask(() => firstMenuItemRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        menuButtonRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [menuOpen]);

  const refreshEventos = useCallback(async () => {
    if (!id) return;
    try {
      const evs = await listEventosAviso(id);
      setEventos(evs as unknown as AvisoEvento[]);
    } catch {
      // ignore
    }
  }, [id]);

  const transition = async (nuevo: AvisoEstado) => {
    if (!aviso || !profile || !organization) return;
    // "Completado" siempre pasa por modal con observaciones obligatorias
    if (nuevo === 'completado') {
      setCompletarOpen(true);
      return;
    }
    setTransitioning(nuevo);
    try {
      const updated = await changeEstadoAviso(aviso.id, nuevo, profile.id, organization.id);
      setAviso((prev) => (prev ? { ...prev, ...updated } : prev));
      await refreshEventos();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cambiar estado');
    } finally {
      setTransitioning(null);
    }
  };

  const completarConObservaciones = async (observaciones: string) => {
    if (!aviso || !profile || !organization) return;
    // 1) Guardar las observaciones en trabajo_realizado
    await updateAviso(aviso.id, { trabajo_realizado: observaciones });
    // 2) Cambiar estado a completado (registra evento con mensaje)
    const updated = await changeEstadoAviso(
      aviso.id,
      'completado',
      profile.id,
      organization.id,
      observaciones.length > 80 ? observaciones.slice(0, 77) + '…' : observaciones
    );
    setAviso((prev) =>
      prev ? { ...prev, ...updated, trabajo_realizado: observaciones } : prev
    );
    await refreshEventos();
    setCompletarOpen(false);
  };

  const guardarComentario = async (mensaje: string) => {
    if (!aviso || !profile || !organization) return;
    await addComentarioAviso(aviso.id, organization.id, profile.id, mensaje);
    await refreshEventos();
    setComentarioOpen(false);
  };

  const confirmarPosponer = async (nuevaFecha: string, motivo: string | null) => {
    if (!aviso || !profile || !organization) return;
    await posponerAviso(aviso.id, organization.id, profile.id, nuevaFecha, motivo);
    setAviso((prev) =>
      prev
        ? {
            ...prev,
            fecha_prevista: nuevaFecha,
            estado: prev.estado === 'en_curso' ? 'asignado' : prev.estado,
          }
        : prev
    );
    await refreshEventos();
    setPosponerOpen(false);
  };

  const saveMeta = async (patch: Partial<AvisoWithRelations>) => {
    if (!aviso) return;
    setSavingMeta(true);
    try {
      const updated = await updateAviso(aviso.id, patch);
      setAviso((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSavingMeta(false);
    }
  };

  const asignarTecnico = async (tecnicoId: string) => {
    if (!aviso) return;
    const patch: Partial<AvisoWithRelations> = asignarSec
      ? { tecnico_id_secundario: tecnicoId }
      : { tecnico_id_principal: tecnicoId };
    // Si era 'pendiente' y asignamos principal → pasa a 'asignado'
    if (!asignarSec && aviso.estado === 'pendiente') {
      patch.estado = 'asignado';
    }
    await saveMeta(patch);
    await load();
  };

  if (loading && !aviso) return <DetailSkeleton />;
  if (error && !aviso) {
    return (
      <div className="space-y-4">
        <BackButton />
        <div className="card p-6">
          <p className="text-[var(--color-danger)] font-semibold mb-2">Error</p>
          <p className="text-sm text-[var(--color-text-soft)]">{error}</p>
        </div>
      </div>
    );
  }
  if (!aviso) {
    return (
      <div className="space-y-4">
        <BackButton />
        <div className="card p-6">
          <p className="text-sm text-[var(--color-text-soft)]">Aviso no encontrado.</p>
        </div>
      </div>
    );
  }

  const nextActions = transitionsFor(aviso.estado);

  // El aviso es editable mientras no esté en un estado terminal. Misma
  // condición que controla el botón "Editar" de la cabecera; se usa
  // también para mostrar/ocultar la guía "Pulsa Editar…" en los
  // placeholders de las secciones vacías (si no, leeríamos un CTA a
  // un botón invisible).
  const canEditAviso =
    aviso.estado !== 'completado' &&
    aviso.estado !== 'facturado' &&
    aviso.estado !== 'cancelado';

  const lineasTotal = lineas.reduce(
    (acc, l) => acc + l.cantidad * l.precio_unitario * (1 - l.descuento_pct / 100) * (1 + l.iva_pct / 100),
    0
  );
  const lineasBase = lineas.reduce(
    (acc, l) => acc + l.cantidad * l.precio_unitario * (1 - l.descuento_pct / 100),
    0
  );
  const lineasIva = lineasTotal - lineasBase;

  return (
    <div className="space-y-6">
      <BackButton />

      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
        <div className="flex items-start gap-3 flex-wrap">
          <h1 className="text-3xl font-bold tracking-tight">
            Aviso{' '}
            <span className="font-mono text-2xl text-[var(--color-text-soft)]">
              {aviso.serie}-{aviso.numero}
            </span>
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <EstadoBadge estado={aviso.estado} size="md" />
          </div>
        </div>

        <div className="flex items-center gap-2 relative">
          {/* Editar: solo si el aviso aún está en flujo (no finalizado).
              Una vez completado/facturado/cancelado el aviso está congelado
              y abrir el formulario sería ambiguo (¿reabrir? ¿corregir datos
              históricos?). Mantener simple: bloqueado. */}
          {canEditAviso && (
            <button
              type="button"
              onClick={() => setEditarOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] text-sm font-semibold focus-ring"
            >
              <Pencil className="w-4 h-4" />
              <span className="hidden sm:inline">Editar</span>
            </button>
          )}
          <button
            type="button"
            ref={menuButtonRef}
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Más acciones"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="p-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] focus-ring"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div
              ref={menuRef}
              role="menu"
              aria-label="Acciones del aviso"
              className="absolute right-0 top-full mt-1 z-20 w-48 card p-1 shadow-md"
            >
              <button
                type="button"
                ref={firstMenuItemRef}
                role="menuitem"
                disabled={aviso.estado === 'cancelado' || !!transitioning}
                onClick={() => {
                  setMenuOpen(false);
                  void transition('cancelado');
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)] disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
              >
                <XCircle className="w-4 h-4" />
                Cancelar aviso
              </button>
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Principal */}
        <div className="lg:col-span-2 space-y-6">
          {/* Trabajo */}
          <section className="card p-5 md:p-6 space-y-4">
            <h3 className="text-lg font-bold">Trabajo</h3>

            <Detail label="Cliente">
              {aviso.cliente ? (
                <Link
                  to={`/clientes/${aviso.cliente.id}`}
                  className="inline-flex items-center gap-1.5 text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] font-semibold"
                >
                  {aviso.cliente.razon_social}
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <span className="text-[var(--color-text-mute)]">—</span>
              )}
            </Detail>

            <Detail label="Dirección de servicio">
              {aviso.direccion_servicio ? (
                <span className="text-[var(--color-text)]">
                  {aviso.direccion_servicio}
                  {aviso.poblacion_servicio && `, ${aviso.poblacion_servicio}`}
                  {aviso.cp_servicio && ` (${aviso.cp_servicio})`}
                </span>
              ) : (
                <span className="text-[var(--color-text-mute)]">Sin dirección</span>
              )}
            </Detail>

            <Detail label="Descripción">
              <p className="text-[var(--color-text-soft)] whitespace-pre-wrap break-words">
                {aviso.descripcion}
              </p>
            </Detail>

            {(aviso.maquina || aviso.marca || aviso.modelo || aviso.numero_serie) && (
              <Detail label="Equipo">
                <div className="space-y-2">
                  {aviso.maquina ? (
                    <Link
                      to={`/maquinas/${aviso.maquina.id}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-brand-700)] hover:underline"
                    >
                      <Cpu className="w-3.5 h-3.5" />
                      Ver ficha de máquina
                    </Link>
                  ) : null}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {aviso.marca && (
                      <span><span className="text-[var(--color-text-mute)]">Marca:</span>{' '}<span className="font-medium">{aviso.marca}</span></span>
                    )}
                    {aviso.modelo && (
                      <span><span className="text-[var(--color-text-mute)]">Modelo:</span>{' '}<span className="font-medium">{aviso.modelo}</span></span>
                    )}
                    {aviso.numero_serie && (
                      <span><span className="text-[var(--color-text-mute)]">Nº serie:</span>{' '}<span className="font-mono font-medium">{aviso.numero_serie}</span></span>
                    )}
                    {aviso.maquina?.ubicacion && (
                      <span><span className="text-[var(--color-text-mute)]">Ubicación:</span>{' '}<span className="font-medium">{aviso.maquina.ubicacion}</span></span>
                    )}
                  </div>
                </div>
              </Detail>
            )}

            {aviso.observaciones_internas && (
              <Detail label="Observaciones internas">
                <p className="text-[var(--color-text-soft)] whitespace-pre-wrap break-words">
                  {aviso.observaciones_internas}
                </p>
              </Detail>
            )}
          </section>

          {/* Trabajo realizado + Materiales utilizados:
              Siempre visibles. Si están vacíos mostramos un placeholder
              con call-to-action al botón Editar de la cabecera (que abre
              EditarAvisoModal con la sección "Trabajo realizado y
              materiales" abierta por defecto). En estados terminales
              (completado/facturado/cancelado) el botón Editar de la
              cabecera está oculto, así que ofrecemos aquí un mini-CTA
              "Editar informe" para amends de QA — solo desbloquea estos
              tres campos de texto libre, no la facturación. */}
          <section className="card p-5 md:p-6 space-y-5">
            {!canEditAviso && (
              <div className="flex justify-end -mb-3">
                <button
                  type="button"
                  onClick={() => setEditarInformeOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] focus-ring rounded-lg px-2 py-1"
                >
                  <ClipboardPen className="w-3.5 h-3.5" />
                  Editar informe
                </button>
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Wrench className="w-4 h-4 text-[var(--color-brand-700)]" />
                <h3 className="text-base font-bold">Trabajo realizado</h3>
              </div>
              {aviso.trabajo_realizado ? (
                <p className="whitespace-pre-wrap text-[var(--color-text)] leading-relaxed text-sm">
                  {aviso.trabajo_realizado}
                </p>
              ) : (
                <p className="text-sm text-[var(--color-text-mute)] italic">
                  {canEditAviso ? (
                    <>
                      Aún no se ha registrado. Pulsa{' '}
                      <span className="font-semibold not-italic text-[var(--color-text-soft)]">
                        Editar
                      </span>{' '}
                      para anotar qué se ha hecho en la intervención.
                    </>
                  ) : (
                    'Sin registro de trabajo.'
                  )}
                </p>
              )}
              {aviso.completed_at && aviso.trabajo_realizado && (
                <p className="mt-3 text-xs text-[var(--color-text-mute)]">
                  Cerrado el{' '}
                  {new Date(aviso.completed_at).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              )}
            </div>

            <div className="border-t border-[var(--color-border)] pt-4">
              <div className="flex items-center gap-2 mb-2">
                <Package className="w-4 h-4 text-[var(--color-brand-700)]" />
                <h3 className="text-base font-bold">Materiales utilizados</h3>
              </div>
              {aviso.materiales_usados ? (
                <p className="whitespace-pre-wrap text-[var(--color-text)] leading-relaxed text-sm">
                  {aviso.materiales_usados}
                </p>
              ) : (
                <p className="text-sm text-[var(--color-text-mute)] italic">
                  {canEditAviso
                    ? 'Aún no se han registrado materiales. Para constancia, no para facturación.'
                    : 'Sin materiales registrados.'}
                </p>
              )}
            </div>
          </section>

          {/* Piezas utilizadas: lista estructurada (cantidad/unidad/concepto/
              código/notas). Complementa el texto libre de materiales con
              trazabilidad por pieza, sin precios — la facturación va en
              AvisoLineas.
              NOTA: readOnly se activa en facturado/cancelado pero NO en
              completado. Es intencionado: el técnico puede seguir
              registrando piezas tras marcar completado hasta que se
              facture el aviso (típico cuando el parte se cierra en
              campo y las piezas se anotan en oficina). */}
          <AvisoPiezas
            avisoId={aviso.id}
            orgId={aviso.org_id}
            userId={profile?.id ?? null}
            piezas={piezas}
            onChange={setPiezas}
            readOnly={aviso.estado === 'facturado' || aviso.estado === 'cancelado'}
          />

          {/* Líneas */}
          <AvisoLineas
            avisoId={aviso.id}
            lineas={lineas}
            onChange={setLineas}
            readOnly={aviso.estado === 'facturado' || aviso.estado === 'cancelado'}
          />

          {/* Timeline */}
          <AvisoTimeline eventos={eventos} />
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Estado */}
          <section className="card p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
              Estado
            </h3>
            <div className="mb-4">
              <EstadoBadge estado={aviso.estado} size="md" />
            </div>
            <div className="flex flex-col gap-2">
              {nextActions.map((a) => (
                <button
                  key={a.estado}
                  type="button"
                  disabled={!!transitioning}
                  onClick={() => {
                    if (a.estado === 'asignado' && !aviso.tecnico_id_principal) {
                      setAsignarSec(false);
                      setAsignarOpen(true);
                      return;
                    }
                    void transition(a.estado);
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-opacity focus-ring ${a.cls}`}
                >
                  {transitioning === a.estado ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    a.icon
                  )}
                  {a.label}
                </button>
              ))}
            </div>

            {/* Acciones secundarias: visibles si el aviso está activo */}
            {aviso.estado !== 'cancelado' &&
              aviso.estado !== 'completado' &&
              aviso.estado !== 'facturado' && (
                <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setComentarioOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] font-semibold text-sm focus-ring"
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    Añadir comentario
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosponerOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] font-semibold text-sm focus-ring"
                  >
                    <CalendarClock className="w-4 h-4" />
                    Posponer visita
                  </button>
                </div>
              )}
          </section>

          {/* Asignación */}
          <section className="card p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
              Asignación
            </h3>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setAsignarSec(false);
                  setAsignarOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] transition-colors text-left focus-ring"
              >
                <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm shrink-0">
                  {aviso.tecnico_principal ? aviso.tecnico_principal.nombre[0]?.toUpperCase() : <UserPlus className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">Principal</div>
                  <div className="text-sm font-semibold truncate">
                    {aviso.tecnico_principal
                      ? `${aviso.tecnico_principal.nombre}${aviso.tecnico_principal.apellidos ? ` ${aviso.tecnico_principal.apellidos}` : ''}`
                      : 'Sin asignar'}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--color-text-mute)]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAsignarSec(true);
                  setAsignarOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-cream-2)] transition-colors text-left focus-ring"
              >
                <div className="w-9 h-9 rounded-full bg-[var(--color-cream-3)] text-[var(--color-text-soft)] grid place-items-center font-bold text-sm shrink-0">
                  {aviso.tecnico_secundario ? aviso.tecnico_secundario.nombre[0]?.toUpperCase() : <UserPlus className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">Secundario</div>
                  <div className="text-sm font-semibold truncate">
                    {aviso.tecnico_secundario
                      ? `${aviso.tecnico_secundario.nombre}${aviso.tecnico_secundario.apellidos ? ` ${aviso.tecnico_secundario.apellidos}` : ''}`
                      : 'Sin asignar'}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--color-text-mute)]" />
              </button>

              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] font-semibold mb-1.5">
                  Fecha prevista
                </label>
                <input
                  type="date"
                  value={aviso.fecha_prevista ? aviso.fecha_prevista.slice(0, 10) : ''}
                  onChange={(e) => void saveMeta({ fecha_prevista: e.target.value || null })}
                  disabled={savingMeta}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                />
              </div>
            </div>
          </section>

          {/* Prioridad y tipo */}
          <section className="card p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
              Prioridad y tipo
            </h3>
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] font-semibold">Prioridad</span>
                  <PrioridadBadge prioridad={aviso.prioridad} />
                </div>
                <select
                  value={aviso.prioridad}
                  onChange={(e) => void saveMeta({ prioridad: e.target.value as AvisoPrioridad })}
                  disabled={savingMeta}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                >
                  {prioridadOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] font-semibold mb-1.5">Tipo</label>
                <select
                  value={aviso.tipo}
                  onChange={(e) => void saveMeta({ tipo: e.target.value as AvisoTipo })}
                  disabled={savingMeta}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                >
                  {tipoOpts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Importe */}
          <section className="card p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-mute)] mb-3">
              Importe
            </h3>
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--color-text-soft)]">Base imponible</dt>
                <dd className="font-mono font-semibold">{fmtEur(lineasBase || aviso.total_sin_iva)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--color-text-soft)]">IVA</dt>
                <dd className="font-mono">{fmtEur(lineasIva || aviso.iva_aplicado)}</dd>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border)]">
                <dt className="font-bold">Total</dt>
                <dd className="font-mono font-bold text-base">{fmtEur(lineasTotal || aviso.total_con_iva)}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <AsignarTecnicoModal
        open={asignarOpen}
        tecnicos={tecnicos}
        initialSelected={
          asignarSec ? aviso.tecnico_id_secundario : aviso.tecnico_id_principal
        }
        title={asignarSec ? 'Asignar técnico secundario' : 'Asignar técnico principal'}
        onClose={() => setAsignarOpen(false)}
        onConfirm={asignarTecnico}
      />

      <CompletarAvisoModal
        open={completarOpen}
        onClose={() => setCompletarOpen(false)}
        onConfirm={completarConObservaciones}
        defaultValue={aviso.trabajo_realizado}
      />

      <ComentarioModal
        open={comentarioOpen}
        onClose={() => setComentarioOpen(false)}
        onConfirm={guardarComentario}
      />

      <PosponerVisitaModal
        open={posponerOpen}
        onClose={() => setPosponerOpen(false)}
        fechaActual={aviso.fecha_prevista}
        onConfirm={confirmarPosponer}
      />

      {/* Mount sólo cuando está abierto y hay sesión activa: cada apertura
          es una instancia fresca, sin sincronización de form state.
          Tras guardar refetcheamos vía load() en vez de hacer merge
          superficial — updateAviso devuelve la fila sin joins, lo que
          pisaría relaciones como `cliente`, `tecnico_principal` o
          `maquina` si las hubiera modificado otra sesión en paralelo. */}
      {editarOpen && profile && organization && (
        <EditarAvisoModal
          key={aviso.id}
          aviso={aviso}
          orgId={organization.id}
          userId={profile.id}
          onClose={() => setEditarOpen(false)}
          onSaved={() => {
            setEditarOpen(false);
            void load();
          }}
        />
      )}

      {/* Modal acotado: sólo trabajo_realizado / materiales_usados /
          observaciones_internas. Pensado para amends de QA en avisos
          ya terminados, sin reabrir los campos billing-relevant. */}
      {editarInformeOpen && profile && organization && (
        <EditarInformeModal
          key={aviso.id}
          aviso={aviso}
          orgId={organization.id}
          userId={profile.id}
          onClose={() => setEditarInformeOpen(false)}
          onSaved={() => {
            setEditarInformeOpen(false);
            void load();
          }}
        />
      )}
    </div>
  );
};

const BackButton = () => (
  <Link
    to="/avisos"
    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-soft)] hover:text-[var(--color-text)] focus-ring rounded-lg px-1 py-1 -ml-1"
  >
    <ArrowLeft className="w-4 h-4" />
    Volver a Avisos
  </Link>
);

interface TransitionAction {
  estado: AvisoEstado;
  label: string;
  icon: React.ReactNode;
  cls: string;
}

const transitionsFor = (estado: AvisoEstado): TransitionAction[] => {
  const list: TransitionAction[] = [];
  if (estado === 'pendiente') {
    list.push({
      estado: 'asignado',
      label: 'Asignar',
      icon: <UserPlus className="w-4 h-4" />,
      cls: 'brand-gradient text-white hover:opacity-95',
    });
  }
  if (estado === 'asignado') {
    list.push({
      estado: 'en_curso',
      label: 'Iniciar trabajo',
      icon: <Play className="w-4 h-4" />,
      cls: 'brand-gradient text-white hover:opacity-95',
    });
  }
  if (estado === 'en_curso') {
    list.push({
      estado: 'completado',
      label: 'Marcar completado',
      icon: <CheckCircle2 className="w-4 h-4" />,
      cls: 'bg-[var(--color-success)] text-white hover:opacity-90',
    });
  }
  if (estado !== 'cancelado' && estado !== 'completado' && estado !== 'facturado') {
    list.push({
      estado: 'cancelado',
      label: 'Cancelar',
      icon: <XCircle className="w-4 h-4" />,
      cls: 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]',
    });
  }
  return list;
};

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] font-semibold mb-1">
      {label}
    </div>
    <div className="text-sm">{children}</div>
  </div>
);

const DetailSkeleton = () => (
  <div className="space-y-6">
    <div className="h-4 w-24 rounded bg-[var(--color-cream-3)] animate-pulse" />
    <div className="h-9 w-1/2 rounded bg-[var(--color-cream-3)] animate-pulse" />
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="card p-6 space-y-3">
            <div className="h-5 w-32 rounded bg-[var(--color-cream-3)] animate-pulse" />
            <div className="h-3 w-full rounded bg-[var(--color-cream-3)] animate-pulse" />
            <div className="h-3 w-2/3 rounded bg-[var(--color-cream-3)] animate-pulse" />
          </div>
        ))}
      </div>
      <aside className="space-y-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card p-5 space-y-2">
            <div className="h-3 w-20 rounded bg-[var(--color-cream-3)] animate-pulse" />
            <div className="h-9 w-full rounded bg-[var(--color-cream-3)] animate-pulse" />
          </div>
        ))}
      </aside>
    </div>
  </div>
);

export default AvisoDetalle;
