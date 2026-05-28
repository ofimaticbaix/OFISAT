import {
  CheckCircle2,
  Play,
  UserPlus,
  Plus,
  MessageCircle,
  Receipt,
  XCircle,
  Pause,
  Camera,
  PenLine,
  Activity,
} from 'lucide-react';

export type EventoTipo =
  | 'creado'
  | 'asignado'
  | 'iniciado'
  | 'pausado'
  | 'completado'
  | 'facturado'
  | 'cancelado'
  | 'foto_anadida'
  | 'firma_anadida'
  | 'comentario'
  | 'estado_cambiado';

export interface AvisoEvento {
  id: string;
  aviso_id: string;
  org_id: string;
  tipo: EventoTipo;
  mensaje: string | null;
  metadata: Record<string, unknown> | null;
  usuario_id: string | null;
  created_at: string;
  usuario?: { id: string; nombre: string; apellidos: string | null } | null;
}

interface Props {
  eventos: AvisoEvento[];
}

const iconFor = (t: EventoTipo) => {
  switch (t) {
    case 'creado': return <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'asignado': return <UserPlus className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'iniciado': return <Play className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'pausado': return <Pause className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'completado': return <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'facturado': return <Receipt className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'cancelado': return <XCircle className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'foto_anadida': return <Camera className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'firma_anadida': return <PenLine className="w-3.5 h-3.5" strokeWidth={2.5} />;
    case 'comentario': return <MessageCircle className="w-3.5 h-3.5" strokeWidth={2.5} />;
    default: return <Activity className="w-3.5 h-3.5" strokeWidth={2.5} />;
  }
};

const toneFor = (t: EventoTipo): { bg: string; fg: string } => {
  switch (t) {
    case 'completado':
    case 'facturado':
      return { bg: 'var(--color-success-soft)', fg: 'var(--color-success)' };
    case 'iniciado':
      return { bg: 'var(--color-warning-soft)', fg: 'var(--color-warning)' };
    case 'asignado':
    case 'foto_anadida':
    case 'firma_anadida':
      return { bg: 'var(--color-info-soft)', fg: 'var(--color-info)' };
    case 'cancelado':
      return { bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)' };
    case 'creado':
      return { bg: 'var(--color-brand-100)', fg: 'var(--color-brand-700)' };
    default:
      return { bg: 'var(--color-cream-3)', fg: 'var(--color-text-soft)' };
  }
};

const labelFor = (t: EventoTipo): string => {
  const map: Record<EventoTipo, string> = {
    creado: 'Aviso creado',
    asignado: 'Técnico asignado',
    iniciado: 'Trabajo iniciado',
    pausado: 'Trabajo pausado',
    completado: 'Trabajo completado',
    facturado: 'Facturado',
    cancelado: 'Aviso cancelado',
    foto_anadida: 'Foto añadida',
    firma_anadida: 'Firma añadida',
    comentario: 'Comentario',
    estado_cambiado: 'Cambio de estado',
  };
  return map[t];
};

const humanTime = (iso: string) => {
  const d = new Date(iso);
  const now = Date.now();
  const diff = (now - d.getTime()) / 1000;
  if (diff < 60) return 'hace unos segundos';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 86400 * 7) return `hace ${Math.floor(diff / 86400)} d`;
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
};

const AvisoTimeline = ({ eventos }: Props) => {
  if (eventos.length === 0) {
    return (
      <div className="card p-6">
        <h3 className="text-lg font-bold mb-3">Timeline</h3>
        <p className="text-sm text-[var(--color-text-mute)]">Sin eventos registrados.</p>
      </div>
    );
  }

  return (
    <div className="card p-5 md:p-6">
      <h3 className="text-lg font-bold mb-4">Timeline</h3>
      <ol className="relative">
        {eventos.map((e, idx) => {
          const tone = toneFor(e.tipo);
          const isLast = idx === eventos.length - 1;
          const autor = e.usuario
            ? `${e.usuario.nombre}${e.usuario.apellidos ? ` ${e.usuario.apellidos}` : ''}`
            : null;
          return (
            <li key={e.id} className="flex gap-3 pb-5 last:pb-0 relative">
              {!isLast && (
                <span
                  className="absolute left-3.5 top-7 bottom-0 w-px bg-[var(--color-border)]"
                  aria-hidden
                />
              )}
              <div
                className="w-7 h-7 shrink-0 rounded-full grid place-items-center z-10"
                style={{ backgroundColor: tone.bg, color: tone.fg }}
              >
                {iconFor(e.tipo)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-semibold">{labelFor(e.tipo)}</span>
                  <span className="text-xs text-[var(--color-text-mute)]">{humanTime(e.created_at)}</span>
                </div>
                {e.mensaje && (
                  <p className="text-sm text-[var(--color-text-soft)] mt-0.5 break-words">{e.mensaje}</p>
                )}
                {autor && (
                  <p className="text-xs text-[var(--color-text-mute)] mt-0.5">
                    por <span className="font-medium">{autor}</span>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default AvisoTimeline;
