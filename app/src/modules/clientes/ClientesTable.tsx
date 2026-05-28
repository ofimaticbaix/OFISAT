import { ChevronRight, Mail, MapPin, Phone, Pencil, Archive, ArchiveRestore } from 'lucide-react';
import type { Cliente } from '../../types/database';

interface ClientesTableProps {
  rows: Cliente[];
  canEdit: boolean;
  onRowClick: (id: string) => void;
  onEdit: (cliente: Cliente) => void;
  onToggleArchivado: (cliente: Cliente) => void;
  togglingId: string | null;
}

const ClientesTable = ({
  rows,
  canEdit,
  onRowClick,
  onEdit,
  onToggleArchivado,
  togglingId,
}: ClientesTableProps) => {
  return (
    <>
      {/* Mobile: cards apiladas */}
      <ul className="md:hidden grid gap-3">
        {rows.map((c) => (
          <li key={c.id}>
            <ClienteCard
              cliente={c}
              canEdit={canEdit}
              onClick={() => onRowClick(c.id)}
              onEdit={() => onEdit(c)}
              onToggleArchivado={() => onToggleArchivado(c)}
              toggling={togglingId === c.id}
            />
          </li>
        ))}
      </ul>

      {/* Desktop: tabla */}
      <div className="hidden md:block card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[var(--color-cream-2)]/70">
                <Th>Razón social</Th>
                <Th>CIF</Th>
                <Th>Población</Th>
                <Th>Teléfono</Th>
                <Th>Email</Th>
                <Th className="text-right">Acciones</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => onRowClick(c.id)}
                  className="border-t border-[var(--color-border)] hover:bg-[var(--color-cream-2)]/40 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--color-text)]">
                      {c.razon_social}
                      {c.archivado ? (
                        <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--color-cream-3)] text-[var(--color-text-soft)] px-2 py-0.5 rounded-full">
                          Archivado
                        </span>
                      ) : null}
                    </div>
                    {c.contacto_principal ? (
                      <div className="text-xs text-[var(--color-text-soft)] mt-0.5">
                        {c.contacto_principal}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 text-sm text-[var(--color-text-soft)] font-mono">
                    {c.cif ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-sm text-[var(--color-text-soft)]">
                    {c.poblacion ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-sm text-[var(--color-text-soft)]">
                    {c.telefono ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-sm text-[var(--color-text-soft)] truncate max-w-[220px]">
                    {c.email ?? '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {canEdit ? (
                        <>
                          <IconBtn
                            label="Editar"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEdit(c);
                            }}
                          >
                            <Pencil className="w-4 h-4" strokeWidth={2.25} />
                          </IconBtn>
                          <IconBtn
                            label={c.archivado ? 'Desarchivar' : 'Archivar'}
                            disabled={togglingId === c.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleArchivado(c);
                            }}
                          >
                            {c.archivado ? (
                              <ArchiveRestore className="w-4 h-4" strokeWidth={2.25} />
                            ) : (
                              <Archive className="w-4 h-4" strokeWidth={2.25} />
                            )}
                          </IconBtn>
                        </>
                      ) : null}
                      <ChevronRight className="w-4 h-4 text-[var(--color-text-mute)] ml-1" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};

// ── Subcomponentes ───────────────────────────────────────────────

const Th = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <th
    className={`py-3 px-4 text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)] ${className}`}
  >
    {children}
  </th>
);

interface IconBtnProps {
  label: string;
  onClick: (e: React.MouseEvent) => void;
  disabled?: boolean;
  children: React.ReactNode;
}

const IconBtn = ({ label, onClick, disabled, children }: IconBtnProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled}
    onClick={onClick}
    className="w-9 h-9 grid place-items-center rounded-lg hover:bg-[var(--color-cream-2)] text-[var(--color-text-soft)] focus-ring disabled:opacity-50"
  >
    {children}
  </button>
);

interface ClienteCardProps {
  cliente: Cliente;
  canEdit: boolean;
  onClick: () => void;
  onEdit: () => void;
  onToggleArchivado: () => void;
  toggling: boolean;
}

const ClienteCard = ({
  cliente,
  canEdit,
  onClick,
  onEdit,
  onToggleArchivado,
  toggling,
}: ClienteCardProps) => (
  <article className="card p-4">
    <button
      type="button"
      onClick={onClick}
      className="block w-full text-left focus-ring rounded-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-[var(--color-text)] truncate">{cliente.razon_social}</h3>
          {cliente.cif ? (
            <div className="text-xs text-[var(--color-text-soft)] font-mono mt-0.5">
              {cliente.cif}
            </div>
          ) : null}
        </div>
        {cliente.archivado ? (
          <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[var(--color-cream-3)] text-[var(--color-text-soft)] px-2 py-0.5 rounded-full">
            Archivado
          </span>
        ) : null}
      </div>

      <div className="mt-3 space-y-1.5 text-sm text-[var(--color-text-soft)]">
        {cliente.poblacion ? (
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[var(--color-text-mute)]" />
            <span className="truncate">{cliente.poblacion}</span>
          </div>
        ) : null}
        {cliente.telefono ? (
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-[var(--color-text-mute)]" />
            <span className="truncate">{cliente.telefono}</span>
          </div>
        ) : null}
        {cliente.email ? (
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 text-[var(--color-text-mute)]" />
            <span className="truncate">{cliente.email}</span>
          </div>
        ) : null}
      </div>
    </button>

    {canEdit ? (
      <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] text-xs font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
        >
          <Pencil className="w-3.5 h-3.5" strokeWidth={2.25} />
          Editar
        </button>
        <button
          type="button"
          onClick={onToggleArchivado}
          disabled={toggling}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-2)] text-xs font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-60"
        >
          {cliente.archivado ? (
            <>
              <ArchiveRestore className="w-3.5 h-3.5" strokeWidth={2.25} />
              Desarchivar
            </>
          ) : (
            <>
              <Archive className="w-3.5 h-3.5" strokeWidth={2.25} />
              Archivar
            </>
          )}
        </button>
      </div>
    ) : null}
  </article>
);

export default ClientesTable;
