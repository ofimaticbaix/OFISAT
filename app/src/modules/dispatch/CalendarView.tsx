import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, dateFnsLocalizer, Views, type View, type Event } from 'react-big-calendar';
import * as DnDAddonModule from 'react-big-calendar/lib/addons/dragAndDrop';
import type { EventInteractionArgs } from 'react-big-calendar/lib/addons/dragAndDrop';

// CJS↔ESM interop bajo Vite: el bundle real del addon es CJS y Vite lo
// envuelve. Según la versión, el HOC vive en `default` o en
// `default.default`. Importarlo como default directo crashea con
// "withDragAndDrop is not a function" al cargar el módulo. Unwrap
// defensivo: probamos function-en-default → function-en-default.default.
type WithDnDHOC = typeof import('react-big-calendar/lib/addons/dragAndDrop').default;
const dndDefault = (
  DnDAddonModule as unknown as { default: WithDnDHOC | { default: WithDnDHOC } }
).default;
const withDragAndDrop: WithDnDHOC =
  typeof dndDefault === 'function'
    ? dndDefault
    : (dndDefault as { default: WithDnDHOC }).default;
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import type { AvisoWithRelations } from '../../lib/db/avisos';
import type { Profile } from '../../types/database';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import './calendar.css';

// ─── Localizer ────────────────────────────────────────────────
const locales = { es };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }),
  getDay,
  locales,
});

// Mensajes en castellano que react-big-calendar usa para botones y headers.
const messages = {
  allDay: 'Todo el día',
  previous: '<',
  next: '>',
  today: 'Hoy',
  month: 'Mes',
  week: 'Semana',
  day: 'Día',
  agenda: 'Agenda',
  date: 'Fecha',
  time: 'Hora',
  event: 'Aviso',
  noEventsInRange: 'Sin avisos en este período.',
  showMore: (n: number) => `+${n} más`,
};

// ─── Tipos ────────────────────────────────────────────────────
interface CalendarEvent extends Event {
  id: string;
  resource: AvisoWithRelations;
  resourceId?: string | null;
}

// Centinela usado por el resource "Sin asignar". Cuando el operador
// arrastra un evento a esta columna, lo desasignamos: tecnico_id_principal=null
// + estado='pendiente'.
const UNASSIGNED = '__unassigned__';

export interface ReschedulePatch {
  /** YYYY-MM-DD, hora local. */
  fecha_prevista: string;
  /** ISO timestamp (timestamptz en BD). */
  hora_inicio: string;
  /** ISO timestamp (timestamptz en BD). */
  hora_fin: string;
  /** null = mover a "Sin asignar". */
  tecnico_id_principal: string | null;
}

interface CalendarViewProps {
  view: 'day' | 'month';
  /** Fecha actualmente seleccionada (puede ser cualquier día). */
  date: Date;
  /** Cambia la fecha (botones prev/next/today o click en mes). */
  onNavigate: (newDate: Date) => void;
  /** Pide cambiar a vista día (por ejemplo cuando se clica un día en vista mes). */
  onSwitchToDay: (date: Date) => void;
  /** Avisos a pintar como eventos. Se filtran internamente al rango visible. */
  avisos: AvisoWithRelations[];
  /** Técnicos para vista día (cada técnico = columna). */
  tecnicos: Profile[];
  /**
   * Llamado cuando el operador suelta o redimensiona un evento en la vista
   * día. El padre persiste el cambio. Si se omite, drag&drop queda
   * desactivado (vista mes no es draggable, sólo lectura/drill-down).
   */
  onReschedule?: (avisoId: string, patch: ReschedulePatch) => void;
}

// Color del evento por estado del aviso.
const ESTADO_COLOR: Record<string, { bg: string; text: string; border: string }> = {
  pendiente:   { bg: '#fef3c7', text: '#92400e', border: '#f59e0b' }, // amber
  asignado:    { bg: '#dbeafe', text: '#1e3a8a', border: '#3b82f6' }, // blue
  en_curso:    { bg: '#ede9fe', text: '#5b21b6', border: '#8b5cf6' }, // violet
  completado:  { bg: '#dcfce7', text: '#14532d', border: '#22c55e' }, // green
  facturado:   { bg: '#e0e7ff', text: '#3730a3', border: '#6366f1' }, // indigo
  cancelado:   { bg: '#fee2e2', text: '#7f1d1d', border: '#ef4444' }, // red
};

// Parsea hora local desde varios formatos: "HH:MM", "HH:MM:SS", o un
// ISO timestamp (lo que escribe changeEstadoAviso y, tras este bloque,
// también el reschedule por DnD). Devuelve [hour, minute] en hora local.
// CRÍTICO: con un ISO timestamp NO se puede hacer split(':') sobre el
// string crudo porque la "T" hace que [0] sea "2026-05-29T08" → NaN → 9h
// por fallback. Eso era un bug visible: todos los avisos iniciados o
// completados se pintaban a las 9:00 en la vista día.
const parseHHMM = (s: string | null, fallback: [number, number]): [number, number] => {
  if (!s) return fallback;
  // ISO con T → convertir a Date para obtener hora LOCAL.
  if (s.includes('T')) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return [d.getHours(), d.getMinutes()];
    return fallback;
  }
  const [hRaw, mRaw] = s.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  return [
    Number.isFinite(h) ? h : fallback[0],
    Number.isFinite(m) ? m : fallback[1],
  ];
};

// Estados sobre los que NO permitimos drag&drop: ya no tiene sentido
// reasignarlos / mover sus franjas. Coincide con el gate de "Editar"
// en AvisoDetalle para mantener UX consistente.
const DRAGGABLE_BLOCKED: ReadonlySet<string> = new Set([
  'cancelado',
  'completado',
  'facturado',
]);

const buildEvents = (avisos: AvisoWithRelations[]): CalendarEvent[] => {
  return avisos
    .filter((a) => a.fecha_prevista)
    .map((a) => {
      // CRÍTICO: `fecha_prevista` es un DATE de Postgres ("YYYY-MM-DD").
      // `new Date("YYYY-MM-DD")` lo parsea como UTC midnight, así que
      // usuarios al oeste de UTC ven el evento el día anterior. Forzamos
      // construcción LOCAL component-by-component.
      const dateStr = (a.fecha_prevista as string).slice(0, 10);
      const [yy, mm, dd] = dateStr.split('-').map(Number);
      const [sh, sm] = parseHHMM(a.hora_inicio ?? null, [9, 0]);
      const [eh, em] = parseHHMM(a.hora_fin ?? null, [sh + 1, sm]);
      const start = new Date(yy, mm - 1, dd, sh, sm, 0, 0);
      const end = new Date(yy, mm - 1, dd, eh, em, 0, 0);

      const cliente = a.cliente?.razon_social ?? 'Sin cliente';
      const title = `${a.serie}-${a.numero} · ${cliente}`;

      return {
        id: a.id,
        title,
        start,
        end,
        resourceId: a.tecnico_id_principal ?? UNASSIGNED,
        resource: a,
      };
    });
};

// `withDragAndDrop` envuelve el Calendar y expone onEventDrop /
// onEventResize. Se crea una sola vez por module-load para evitar
// re-renders en cascada (el HOC genera un componente distinto en cada
// llamada).
const DnDCalendar = withDragAndDrop<CalendarEvent, { resourceId: string; resourceTitle: string }>(
  Calendar,
);

const CalendarView = ({
  view,
  date,
  onNavigate,
  onSwitchToDay,
  avisos,
  tecnicos,
  onReschedule,
}: CalendarViewProps) => {
  const navigate = useNavigate();

  const events = useMemo(() => buildEvents(avisos), [avisos]);

  const resources = useMemo(
    () =>
      view === 'day'
        ? [
            ...tecnicos.map((t) => ({
              resourceId: t.id,
              resourceTitle: `${t.nombre}${t.apellidos ? ' ' + t.apellidos : ''}`,
            })),
            { resourceId: '__unassigned__', resourceTitle: 'Sin asignar' },
          ]
        : undefined,
    [view, tecnicos],
  );

  const eventPropGetter = (event: CalendarEvent) => {
    const c = ESTADO_COLOR[event.resource.estado] ?? ESTADO_COLOR.pendiente;
    return {
      style: {
        backgroundColor: c.bg,
        color: c.text,
        borderLeft: `3px solid ${c.border}`,
        borderRadius: 6,
        padding: '2px 6px',
        fontSize: 12,
        fontWeight: 600,
      },
    };
  };

  // Sólo arrastrables en vista día y si no están en estado terminal.
  // También exige que el padre haya proporcionado onReschedule — si no,
  // arrastrar sería un no-op visualmente confuso.
  const draggableAccessor = useCallback(
    (event: CalendarEvent): boolean => {
      if (view !== 'day') return false;
      if (!onReschedule) return false;
      return !DRAGGABLE_BLOCKED.has(event.resource.estado);
    },
    [view, onReschedule],
  );

  // El handler une drop (mover/reasignar) y resize (cambiar duración).
  // react-big-calendar nos pasa Date|string en start/end y opcionalmente
  // un resourceId nuevo cuando el usuario suelta en otra columna.
  const handleEventChange = useCallback(
    ({ event, start, end, resourceId }: EventInteractionArgs<CalendarEvent>) => {
      if (!onReschedule) return;
      // Defensa: aunque el tipado dice id: string, RBC puede pasar eventos
      // sintéticos durante hot-reload con id vacío; abortar silenciosamente
      // mejor que disparar un eq('id', '') contra Supabase.
      if (!event?.id || typeof event.id !== 'string') return;
      const s = start instanceof Date ? start : new Date(start);
      const e = end instanceof Date ? end : new Date(end);
      if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return;
      // Rechazar duraciones <= 0 (resize invertido o drop degenerado).
      if (e.getTime() <= s.getTime()) return;

      // fecha_prevista en LOCAL (no UTC) para alinear con cómo construimos
      // los eventos en buildEvents.
      const yyyy = s.getFullYear();
      const mm = String(s.getMonth() + 1).padStart(2, '0');
      const dd = String(s.getDate()).padStart(2, '0');
      const fecha = `${yyyy}-${mm}-${dd}`;

      const tecnicoId =
        typeof resourceId === 'string' && resourceId !== UNASSIGNED ? resourceId : null;

      onReschedule(event.id, {
        fecha_prevista: fecha,
        hora_inicio: s.toISOString(),
        hora_fin: e.toISOString(),
        tecnico_id_principal: tecnicoId,
      });
    },
    [onReschedule],
  );

  return (
    <div className="card overflow-hidden">
      <DnDCalendar
        localizer={localizer}
        messages={messages}
        culture="es"
        events={events}
        resources={resources}
        resourceIdAccessor={(r: { resourceId: string }) => r.resourceId}
        resourceTitleAccessor={(r: { resourceTitle: string }) => r.resourceTitle}
        view={view as View}
        date={date}
        onNavigate={(newDate) => onNavigate(newDate)}
        onSelectEvent={(event) => navigate(`/avisos/${(event as CalendarEvent).id}`)}
        onDrillDown={(d) => onSwitchToDay(d)}
        // En vista mes, click en cualquier parte de la celda (no solo el
        // número) hace drill-down a vista día. selectable=true habilita
        // el callback; ignoramos drag-to-create.
        onSelectSlot={({ start, action }) => {
          if (action === 'click' || action === 'doubleClick') {
            onSwitchToDay(start);
          }
        }}
        // selectable=true habilita onSelectSlot pero en vista día el
        // valor 'ignoreEvents' previene que clickar un evento dispare
        // un select de slot subyacente (que causaría drill-down indeseado).
        selectable={view === 'month' ? true : 'ignoreEvents'}
        eventPropGetter={eventPropGetter}
        views={[Views.DAY, Views.MONTH]}
        step={30}
        timeslots={2}
        min={new Date(0, 0, 0, 7, 0)}
        max={new Date(0, 0, 0, 21, 0)}
        style={{ height: '70vh' }}
        toolbar={false}
        popup
        draggableAccessor={draggableAccessor}
        resizableAccessor={draggableAccessor}
        onEventDrop={handleEventChange}
        onEventResize={handleEventChange}
        resizable
      />
    </div>
  );
};

export default CalendarView;
