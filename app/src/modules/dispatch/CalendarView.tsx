import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, dateFnsLocalizer, Views, type View, type Event } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import type { AvisoWithRelations } from '../../lib/db/avisos';
import type { Profile } from '../../types/database';
import 'react-big-calendar/lib/css/react-big-calendar.css';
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

// Parsea "HH:MM" o "HH:MM:SS" → [hour, minute] con guard contra NaN.
const parseHHMM = (s: string | null, fallback: [number, number]): [number, number] => {
  if (!s) return fallback;
  const [hRaw, mRaw] = s.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  return [
    Number.isFinite(h) ? h : fallback[0],
    Number.isFinite(m) ? m : fallback[1],
  ];
};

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
        resourceId: a.tecnico_id_principal ?? '__unassigned__',
        resource: a,
      };
    });
};

const CalendarView = ({
  view,
  date,
  onNavigate,
  onSwitchToDay,
  avisos,
  tecnicos,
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

  return (
    <div className="card overflow-hidden">
      <Calendar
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
        selectable
        eventPropGetter={eventPropGetter}
        views={[Views.DAY, Views.MONTH]}
        step={30}
        timeslots={2}
        min={new Date(0, 0, 0, 7, 0)}
        max={new Date(0, 0, 0, 21, 0)}
        style={{ height: '70vh' }}
        toolbar={false}
        popup
      />
    </div>
  );
};

export default CalendarView;
