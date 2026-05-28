import { Hash } from 'lucide-react';

const NumeracionCard = () => {
  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] grid place-items-center shrink-0">
          <Hash className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Numeración</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Las facturas y avisos se numeran automáticamente por serie y número correlativo.
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <SerieRow label="Serie por defecto · Avisos" value="A" />
        <SerieRow label="Serie por defecto · Facturas" value="F" />
      </div>

      <p className="text-xs text-[var(--color-text-mute)] mt-4">
        Series personalizadas en próxima actualización.
      </p>
    </section>
  );
};

interface SerieRowProps {
  label: string;
  value: string;
}

const SerieRow = ({ label, value }: SerieRowProps) => (
  <div className="flex items-center justify-between gap-3 p-4 card-soft">
    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-soft)]">
      {label}
    </div>
    <div className="text-base font-mono font-bold text-[var(--color-text)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-1">
      {value}
    </div>
  </div>
);

export default NumeracionCard;
