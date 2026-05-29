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

const buildEvents = (avisos: AvisoWithRelations[]): CalendarEvent[] => {
  return avisos
    .filter((a) => a.fecha_prevista)
    .map((a) => {
      // Si no hay hora_inicio, asumimos 9:00. Duración default = 1h.
      const baseDate = new Date(a.fecha_prevista as string);
      const start = new Date(baseDate);
      if (a.hora_inicio) {
        const [h, m] = a.hora_inicio.split(':').map(Number);
        start.setHours(h ?? 9, m ?? 0, 0, 0);
      } else {
        start.setHours(9, 0, 0, 0);
      }
      const end = new Date(start);
      if (a.hora_fin) {
        const [h, m] = a.hora_fin.split(':').map(Number);
        end.setHours(h ?? 10, m ?? 0, 0, 0);
      } else {
        end.setHours(start.getHours() + 1);
      }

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
        onView={() => {
          /* controlado desde fuera; no-op */
        }}
        onNavigate={(newDate) => onNavigate(newDate)}
        onSelectEvent={(event) => navigate(`/avisos/${(event as CalendarEvent).id}`)}
        onDrillDown={(d) => onSwitchToDay(d)}
        eventPropGetter={eventPropGetter}
        defaultView={Views.DAY}
        views={[Views.DAY, Views.MONTH]}
        step={30}
        timeslots={2}
        min={new Date(0, 0, 0, 7, 0)}
        max={new Date(0, 0, 0, 21, 0)}
        style={{ height: '70vh' }}
        toolbar={false} // usamos nuestro propio header
        popup
      />
    </div>
  );
};

export default CalendarView;
