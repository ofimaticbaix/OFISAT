import { Percent } from 'lucide-react';

const IvaCard = () => {
  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-success-soft)] text-[var(--color-success)] grid place-items-center shrink-0">
          <Percent className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">IVA por defecto</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Tipo impositivo aplicado por defecto al crear nuevas líneas.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 p-4 card-soft">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-soft)]">
          IVA por defecto
        </div>
        <div className="text-base font-mono font-bold text-[var(--color-text)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-1">
          21%
        </div>
      </div>

      <p className="text-xs text-[var(--color-text-mute)] mt-4">
        Cada cliente puede tener su propio IVA aplicable en su ficha.
      </p>
    </section>
  );
};

export default IvaCard;
