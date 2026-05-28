import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock, Settings } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import OrgDataCard from '../modules/configuracion/OrgDataCard';
import FacturacionCard from '../modules/configuracion/FacturacionCard';
import PlanCard from '../modules/configuracion/PlanCard';
import Toast, { type ToastState } from '../modules/configuracion/Toast';

const Configuracion = () => {
  const profile = useAuthStore((s) => s.profile);
  const organization = useAuthStore((s) => s.organization);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (state: Omit<ToastState, 'id'>) => {
    setToast({ id: Date.now(), ...state });
  };

  // Guard: solo admin puede acceder a esta sección.
  if (profile && profile.role !== 'admin') {
    return (
      <div className="max-w-2xl mx-auto">
        <section className="card p-8 md:p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center mb-4">
            <Lock className="w-7 h-7" strokeWidth={2.25} />
          </div>
          <h1 className="text-2xl font-bold mb-2">Acceso restringido</h1>
          <p className="text-[var(--color-text-soft)] mb-6">
            No tienes permisos para acceder a esta sección.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border-2)] font-semibold px-5 py-2.5 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al inicio
          </Link>
        </section>
      </div>
    );
  }

  if (!profile || !organization) {
    return (
      <div className="p-8 text-[var(--color-text-mute)]">Cargando configuración…</div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-8">
      {/* Header */}
      <section className="relative overflow-hidden rounded-2xl warm-gradient border border-[var(--color-border)] p-6 md:p-7">
        <div className="relative z-10 flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center shrink-0">
            <Settings className="w-6 h-6" strokeWidth={2.25} />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--color-text)]">
              Configuración
            </h1>
            <p className="text-sm text-[var(--color-text-soft)] mt-1">
              Ajustes generales de {organization.name}.
            </p>
          </div>
        </div>
        <div
          className="absolute -right-10 -top-10 w-56 h-56 rounded-full opacity-30 blur-3xl"
          style={{ background: 'radial-gradient(circle, #fdba74 0%, transparent 70%)' }}
          aria-hidden
        />
      </section>

      {/* Secciones */}
      <OrgDataCard
        organization={organization}
        onSuccess={(message) => showToast({ tone: 'success', message })}
        onError={(message) => showToast({ tone: 'error', message })}
      />

      <FacturacionCard
        organization={organization}
        onSuccess={(message) => showToast({ tone: 'success', message })}
        onError={(message) => showToast({ tone: 'error', message })}
      />

      <PlanCard
        organization={organization}
        onUpgradeClick={() =>
          showToast({ tone: 'info', message: 'Actualización de plan próximamente.' })
        }
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};

export default Configuracion;
