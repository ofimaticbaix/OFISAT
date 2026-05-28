import { type ComponentType, type SVGAttributes } from 'react';

interface EmptyStateProps {
  /** Icono central (lucide-react o cualquier componente con className). */
  icon: ComponentType<SVGAttributes<SVGSVGElement>>;
  title: string;
  description?: string;
  /** Acción primaria. Si se omite no se muestra ningún botón. */
  action?: { label: string; onClick: () => void } | null;
  /** Acción secundaria (texto enlace tipo "limpiar filtros"). */
  secondary?: { label: string; onClick: () => void } | null;
  /** Cuando true, envuelve en card. Cuando false, asume contenedor externo. */
  wrap?: boolean;
}

/**
 * Estado vacío unificado. Mismo look en Avisos, Clientes, Máquinas, Facturas, Tecnicos.
 * Tamaño y tipografía consistentes — la única diferencia entre módulos es el icono.
 */
const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  secondary,
  wrap = true,
}: EmptyStateProps) => {
  const content = (
    <div className="text-center py-14 px-6">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--color-brand-50)] text-[var(--color-brand-600)] grid place-items-center mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-bold text-lg text-[var(--color-text)]">{title}</h3>
      {description ? (
        <p className="text-sm text-[var(--color-text-soft)] max-w-md mx-auto mt-1.5">
          {description}
        </p>
      ) : null}
      {(action || secondary) && (
        <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 focus-ring"
            >
              {action.label}
            </button>
          )}
          {secondary && (
            <button
              type="button"
              onClick={secondary.onClick}
              className="text-sm font-semibold text-[var(--color-text-soft)] hover:text-[var(--color-text)] focus-ring rounded px-2 py-1"
            >
              {secondary.label}
            </button>
          )}
        </div>
      )}
    </div>
  );

  return wrap ? <div className="card">{content}</div> : content;
};

export default EmptyState;
