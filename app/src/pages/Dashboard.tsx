import { Link } from 'react-router-dom';
import { Plus, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import FirstRunBlock from '../modules/dashboard/FirstRunBlock';
import KpisBlock from '../modules/dashboard/KpisBlock';
import ProximosAvisosBlock from '../modules/dashboard/ProximosAvisosBlock';
import EquipoBlock from '../modules/dashboard/EquipoBlock';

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
            {greeting()}, {profile?.nombre}
          </p>
          <h1 className="text-3xl md:text-4xl font-bold text-[var(--color-text)] mt-1">
            Resumen de actividad
          </h1>
          <p className="text-[var(--color-text-soft)] mt-2 max-w-xl">
            Estado actual de los avisos, técnicos y facturación pendiente en {org?.name}.
          </p>
          <div className="flex flex-wrap gap-3 mt-6">
            <Link
              to="/avisos"
              className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              Nuevo aviso
            </Link>
            <Link
              to="/dispatch"
              className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] font-semibold px-5 py-2.5 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring"
            >
              Ver planificación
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

      {/* Guía de primeros pasos (solo aparece si faltan cosas por configurar) */}
      <FirstRunBlock />

      {/* KPIs */}
      <KpisBlock />

      {/* Próximos avisos + Tu equipo */}
      <section className="grid lg:grid-cols-3 gap-6">
        <ProximosAvisosBlock />
        <EquipoBlock />
      </section>
    </div>
  );
};

export default Dashboard;
