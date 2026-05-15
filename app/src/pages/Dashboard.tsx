import { Link } from 'react-router-dom';
import {
  Plus,
  ClipboardList,
  Wrench,
  Receipt,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 20) return 'Buenas tardes';
  return 'Buenas noches';
};

const Dashboard = () => {
  const profile = useAuthStore((s) => s.profile);
  const org = useAuthStore((s) => s.organization);

  return (
    <div className="space-y-8">
      {/* Hero saludo */}
      <section className="relative overflow-hidden rounded-2xl warm-gradient border border-[var(--color-border)] p-6 md:p-8">
        <div className="relative z-10">
          <p className="text-sm text-[var(--color-text-soft)] font-medium">
            {greeting()},
          </p>
          <h1 className="text-3xl md:text-4xl font-bold text-[var(--color-text)] mt-1">
            {profile?.nombre} 👋
          </h1>
          <p className="text-[var(--color-text-soft)] mt-2 max-w-md">
            Hoy hay <strong className="text-[var(--color-brand-700)]">12 avisos</strong> por
            asignar y <strong className="text-[var(--color-brand-700)]">5 técnicos</strong>
            {' '}trabajando en {org?.name}.
          </p>
          <div className="flex flex-wrap gap-3 mt-6">
            <Link
              to="/avisos"
              className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Crear aviso
            </Link>
            <Link
              to="/dispatch"
              className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] font-semibold px-5 py-2.5 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring"
            >
              Ver calendario
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
        {/* Decoración blob */}
        <div
          className="absolute -right-12 -top-12 w-64 h-64 rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, #fdba74 0%, transparent 70%)' }}
          aria-hidden
        />
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPI
          icon={<ClipboardList className="w-5 h-5" />}
          label="Por asignar"
          value="12"
          tone="info"
        />
        <KPI
          icon={<Clock className="w-5 h-5" />}
          label="En curso"
          value="5"
          tone="warning"
        />
        <KPI
          icon={<CheckCircle2 className="w-5 h-5" />}
          label="Completados hoy"
          value="8"
          tone="success"
        />
        <KPI
          icon={<Receipt className="w-5 h-5" />}
          label="Por facturar"
          value="1 250 €"
          tone="purple"
        />
      </section>

      {/* Próximos avisos + Tu equipo */}
      <section className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold">Próximos avisos</h2>
            <Link
              to="/avisos"
              className="text-sm font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <ul className="space-y-3">
            {sampleAvisos.map((a) => (
              <li
                key={a.id}
                className="flex items-center gap-4 p-3 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-mono font-semibold text-[var(--color-text-mute)] w-12">
                  {a.id}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{a.cliente}</div>
                  <div className="text-xs text-[var(--color-text-mute)] truncate">
                    {a.tipo} · {a.tecnico}
                  </div>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${badgeClass(a.estado)}`}>
                  {a.estado}
                </span>
                <div className="text-xs font-mono text-[var(--color-text-mute)] hidden md:block">
                  {a.hora}
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-6">
          <h2 className="text-lg font-bold mb-5">Tu equipo hoy</h2>
          <ul className="space-y-4">
            {sampleEquipo.map((t) => (
              <li key={t.nombre} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
                  {t.nombre[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{t.nombre}</div>
                  <div className="text-xs text-[var(--color-text-mute)]">
                    {t.estado}
                  </div>
                </div>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: t.color }}
                  aria-hidden
                />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Aviso de bienvenida MVP */}
      <section className="card-soft p-5 flex items-start gap-3">
        <Wrench className="w-5 h-5 text-[var(--color-brand-600)] mt-0.5 shrink-0" strokeWidth={2.25} />
        <div className="text-sm">
          <div className="font-semibold mb-1">Estás en una vista demo</div>
          <p className="text-[var(--color-text-soft)]">
            Los números que ves son de ejemplo. En cuanto conectes Supabase, OFISAT
            empezará a mostrar tus avisos, técnicos y clientes reales.
          </p>
        </div>
      </section>
    </div>
  );
};

interface KPIProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'info' | 'warning' | 'success' | 'purple';
}

const KPI = ({ icon, label, value, tone }: KPIProps) => {
  const tones: Record<KPIProps['tone'], string> = {
    info: 'bg-[var(--color-info-soft)] text-[var(--color-info)]',
    warning: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
    success: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
    purple: 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
  };
  return (
    <div className="card p-5">
      <div className={`w-10 h-10 rounded-xl grid place-items-center mb-3 ${tones[tone]}`}>
        {icon}
      </div>
      <div className="text-2xl font-bold tracking-tight">{value}</div>
      <div className="text-xs text-[var(--color-text-mute)] uppercase tracking-wider mt-1 font-semibold">
        {label}
      </div>
    </div>
  );
};

const badgeClass = (estado: string) => {
  switch (estado) {
    case 'pendiente':
      return 'bg-[var(--color-cream-3)] text-[var(--color-text-soft)]';
    case 'asignado':
      return 'bg-[var(--color-info-soft)] text-[var(--color-info)]';
    case 'en curso':
      return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
    case 'completado':
      return 'bg-[var(--color-success-soft)] text-[var(--color-success)]';
    default:
      return 'bg-[var(--color-cream-3)] text-[var(--color-text-soft)]';
  }
};

const sampleAvisos = [
  { id: 'A-101', cliente: 'Fricor Serveis Integral', tipo: 'Reparación', tecnico: 'Martí Gómez', estado: 'en curso', hora: '10:00' },
  { id: 'A-102', cliente: 'Mensa Catalunya', tipo: 'Mantenimiento', tecnico: 'Joan Riba', estado: 'asignado', hora: '11:30' },
  { id: 'A-103', cliente: 'Aldi Barcelona', tipo: 'Urgencia', tecnico: 'Martí Gómez', estado: 'en curso', hora: '13:00' },
  { id: 'A-104', cliente: 'Tecno Solutions SL', tipo: 'Instalación', tecnico: 'Roser Vidal', estado: 'asignado', hora: '15:30' },
  { id: 'A-105', cliente: 'Carrefour Cornellà', tipo: 'Reparación', tecnico: '—', estado: 'pendiente', hora: 'mañana' },
];

const sampleEquipo = [
  { nombre: 'Martí Gómez', estado: 'En aviso A-101', color: '#d97706' },
  { nombre: 'Joan Riba', estado: 'Disponible', color: '#65a30d' },
  { nombre: 'Roser Vidal', estado: 'En camino', color: '#0891b2' },
  { nombre: 'Lluís Cabré', estado: 'Sin actividad', color: '#a8a29e' },
  { nombre: 'Aitor Mas', estado: 'Disponible', color: '#65a30d' },
];

export default Dashboard;
