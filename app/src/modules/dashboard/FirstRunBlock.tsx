import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardList,
  Cpu,
  Rocket,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { loadFirstRunState } from '../../lib/db/firstRun';

interface Step {
  key: string;
  done: boolean;
  title: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  icon: typeof Users;
}

/**
 * Muestra una checklist de configuración inicial cuando la organización
 * está vacía o casi vacía. Se oculta cuando todos los pasos están completos.
 */
const FirstRunBlock = () => {
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadFirstRunState()
      .then((state) => {
        if (cancelled) return;
        const next: Step[] = [
          {
            key: 'cliente',
            done: state.hasClientes,
            title: 'Crea tu primer cliente',
            description: 'Da de alta una empresa para empezar a registrar avisos.',
            ctaLabel: 'Nuevo cliente',
            ctaTo: '/clientes',
            icon: Users,
          },
          {
            key: 'maquina',
            done: state.hasMaquinas,
            title: 'Registra una máquina',
            description: 'Asocia los equipos instalados a sus clientes. Opcional pero útil.',
            ctaLabel: 'Ir a máquinas',
            ctaTo: '/maquinas',
            icon: Cpu,
          },
          {
            key: 'aviso',
            done: state.hasAvisos,
            title: 'Crea tu primer aviso',
            description: 'Registra un trabajo a realizar para arrancar el flujo.',
            ctaLabel: 'Nuevo aviso',
            ctaTo: '/avisos',
            icon: ClipboardList,
          },
          {
            key: 'equipo',
            done: state.hasTeam,
            title: 'Invita a tu equipo',
            description: 'Añade técnicos y personal de oficina para que puedan acceder.',
            ctaLabel: 'Invitar miembros',
            ctaTo: '/tecnicos',
            icon: UserPlus,
          },
        ];
        setSteps(next);
      })
      .catch(() => {
        if (!cancelled) setSteps(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!steps) return null;

  const doneCount = steps.filter((s) => s.done).length;
  const total = steps.length;
  // Si el equipo ha completado todos los pasos, no mostramos el bloque.
  if (doneCount === total || hidden) return null;

  const nextStep = steps.find((s) => !s.done);
  const progress = Math.round((doneCount / total) * 100);

  return (
    <section className="card overflow-hidden">
      <header className="flex items-start gap-3 p-5 md:p-6 border-b border-[var(--color-border)]">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center shrink-0">
          <Rocket className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold">Empezar con OFISAT</h2>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
              {doneCount} de {total}
            </span>
          </div>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            {nextStep
              ? `Sigue estos pasos para tener todo listo. Te quedan ${total - doneCount}.`
              : 'Todo configurado.'}
          </p>
          {/* Progress bar */}
          <div className="mt-3 h-1.5 rounded-full bg-[var(--color-cream-2)] overflow-hidden">
            <div
              className="h-full brand-gradient transition-all duration-500"
              style={{ width: `${progress}%` }}
              aria-label={`Progreso: ${progress}%`}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setHidden(true)}
          className="text-xs text-[var(--color-text-mute)] hover:text-[var(--color-text)] font-semibold focus-ring rounded px-2 py-1 shrink-0"
          aria-label="Ocultar guía de inicio"
        >
          Ocultar
        </button>
      </header>

      <ul className="divide-y divide-[var(--color-border)]">
        {steps.map((step) => (
          <li
            key={step.key}
            className={`flex items-center gap-4 p-4 md:p-5 ${
              step.done ? 'opacity-60' : ''
            }`}
          >
            <div className="shrink-0">
              {step.done ? (
                <CheckCircle2 className="w-6 h-6 text-[var(--color-success)]" strokeWidth={2.25} />
              ) : (
                <Circle className="w-6 h-6 text-[var(--color-text-mute)]" strokeWidth={2.25} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <step.icon className="w-4 h-4 text-[var(--color-text-mute)] shrink-0" />
                <h3
                  className={`font-semibold ${step.done ? 'line-through text-[var(--color-text-soft)]' : 'text-[var(--color-text)]'}`}
                >
                  {step.title}
                </h3>
              </div>
              <p className="text-sm text-[var(--color-text-soft)] mt-0.5 hidden sm:block">
                {step.description}
              </p>
            </div>
            {!step.done && (
              <Link
                to={step.ctaTo}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-brand-50)] text-[var(--color-brand-700)] font-semibold text-sm hover:bg-[var(--color-brand-100)] focus-ring shrink-0"
              >
                {step.ctaLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </li>
        ))}
      </ul>

      {doneCount === total - 1 && (
        <div className="flex items-center gap-2 px-5 py-3 bg-[var(--color-cream-2)] text-sm text-[var(--color-text-soft)]">
          <Sparkles className="w-4 h-4 text-[var(--color-brand-600)]" />
          ¡Casi! Un paso más y tu organización estará lista.
        </div>
      )}
    </section>
  );
};

export default FirstRunBlock;
