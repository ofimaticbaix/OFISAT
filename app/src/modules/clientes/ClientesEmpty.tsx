import { Building2, Plus } from 'lucide-react';

interface ClientesEmptyProps {
  filtered: boolean;
  canCreate: boolean;
  onCreate?: () => void;
  onClearFilters?: () => void;
}

const ClientesEmpty = ({ filtered, canCreate, onCreate, onClearFilters }: ClientesEmptyProps) => (
  <div className="card p-10 text-center space-y-4">
    <div className="mx-auto w-14 h-14 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center">
      <Building2 className="w-7 h-7" strokeWidth={2} />
    </div>
    <div>
      <h3 className="font-bold text-lg">
        {filtered ? 'Sin resultados' : 'No hay clientes'}
      </h3>
      <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto">
        {filtered
          ? 'Prueba a cambiar el término de búsqueda o el filtro de archivados.'
          : 'Crea el primer cliente para empezar a registrar avisos y emitir facturas.'}
      </p>
    </div>
    <div className="flex items-center justify-center gap-2">
      {filtered && onClearFilters ? (
        <button
          type="button"
          onClick={onClearFilters}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
        >
          Limpiar filtros
        </button>
      ) : null}
      {!filtered && canCreate && onCreate ? (
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Nuevo cliente
        </button>
      ) : null}
    </div>
  </div>
);

export default ClientesEmpty;
