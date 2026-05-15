import { Link } from 'react-router-dom';
import { Hammer, ArrowLeft } from 'lucide-react';

interface Props {
  title: string;
  description?: string;
  semana?: string;
}

const Placeholder = ({ title, description, semana }: Props) => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="text-[var(--color-text-soft)] mt-1">{description}</p>
        )}
      </div>

      <div className="card warm-gradient relative overflow-hidden">
        <div className="p-10 md:p-14 text-center relative z-10">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-brand-100)] grid place-items-center mb-4">
            <Hammer className="w-6 h-6 text-[var(--color-brand-700)]" strokeWidth={2.25} />
          </div>
          <h2 className="text-xl font-bold mb-1">Estamos construyéndolo</h2>
          <p className="text-sm text-[var(--color-text-soft)] max-w-md mx-auto mb-6">
            Este módulo todavía no está disponible.
            {semana && (
              <> Llega en <strong className="text-[var(--color-brand-700)]">{semana}</strong> según el roadmap.</>
            )}
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] font-semibold px-5 py-2.5 rounded-xl hover:bg-[var(--color-cream-2)] transition-colors focus-ring"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al inicio
          </Link>
        </div>
        <div
          className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, #fdba74 0%, transparent 70%)' }}
          aria-hidden
        />
      </div>
    </div>
  );
};

export default Placeholder;
