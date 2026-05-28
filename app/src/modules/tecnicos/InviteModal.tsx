import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, MailPlus } from 'lucide-react';
import Modal from './Modal';
import { ROLE_LABELS, ROLE_ORDER, inviteSchema, type InviteValues } from './schemas';

interface InviteModalProps {
  open: boolean;
  orgId: string | null;
  onClose: () => void;
  /**
   * Callback al "enviar". Como el envío real por email todavía no está
   * implementado, el modal pasa a modo "SQL manual" y notifica al padre.
   */
  onSubmitted: (values: InviteValues) => void;
}

const escapeSql = (raw: string): string => raw.replace(/'/g, "''");

const InviteModal = ({ open, orgId, onClose, onSubmitted }: InviteModalProps) => {
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '', nombre: '', apellidos: '', role: 'tecnico' },
  });

  // Resetear estado cada vez que se abre.
  useEffect(() => {
    if (open) {
      reset({ email: '', nombre: '', apellidos: '', role: 'tecnico' });
      setSubmitted(false);
      setCopied(false);
    }
  }, [open, reset]);

  const values = watch();

  const sql = useMemo(() => {
    const email = escapeSql(values.email?.trim() ?? '');
    const nombre = escapeSql(values.nombre?.trim() ?? '');
    const apellidos = values.apellidos?.trim();
    const apellidosSql = apellidos ? `'${escapeSql(apellidos)}'` : 'null';
    const role = values.role ?? 'tecnico';
    const org = orgId ?? '<org_id>';
    return [
      'insert into public.profiles (id, org_id, email, nombre, apellidos, role)',
      `values ('<user_id>', '${escapeSql(org)}', '${email}', '${nombre}', ${apellidosSql}, '${role}');`,
    ].join('\n');
  }, [values.email, values.nombre, values.apellidos, values.role, orgId]);

  const onSubmit = handleSubmit((vals) => {
    setSubmitted(true);
    onSubmitted(vals);
  });

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Silenciar — algunos navegadores rechazan clipboard sin gesto del usuario.
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Invitar miembro al equipo"
      description="Crea una nueva cuenta para tu organización."
      size="lg"
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <Field label="Email" error={errors.email?.message} required>
          <input
            type="email"
            autoComplete="email"
            placeholder="nombre@empresa.com"
            disabled={submitted}
            className={inputCls(!!errors.email)}
            {...register('email')}
          />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Nombre" error={errors.nombre?.message} required>
            <input
              type="text"
              autoComplete="given-name"
              disabled={submitted}
              className={inputCls(!!errors.nombre)}
              {...register('nombre')}
            />
          </Field>
          <Field label="Apellidos" error={errors.apellidos?.message}>
            <input
              type="text"
              autoComplete="family-name"
              disabled={submitted}
              className={inputCls(!!errors.apellidos)}
              {...register('apellidos')}
            />
          </Field>
        </div>

        <Field label="Rol" error={errors.role?.message}>
          <select disabled={submitted} className={inputCls(!!errors.role)} {...register('role')}>
            {ROLE_ORDER.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </Field>

        {submitted ? (
          <div className="space-y-3">
            <div className="card-soft p-4 text-sm text-[var(--color-text-soft)] space-y-2">
              <p className="font-semibold text-[var(--color-text)]">
                Funcionalidad de invitación por email en preparación.
              </p>
              <p>
                De momento, crea el usuario manualmente en el dashboard de Supabase Auth y luego
                ejecuta este SQL sustituyendo <code className="font-mono">&lt;user_id&gt;</code> por
                el ID generado.
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-border-2)] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 bg-[var(--color-cream-2)] border-b border-[var(--color-border)]">
                <span className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
                  SQL a ejecutar
                </span>
                <button
                  type="button"
                  onClick={copySql}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-brand-700)] hover:text-[var(--color-brand-600)] focus-ring rounded-md px-2 py-1"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={2.5} />
                      Copiar SQL
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono whitespace-pre-wrap break-words text-[var(--color-text)] bg-[var(--color-surface)] overflow-x-auto">
                {sql}
              </pre>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
          >
            {submitted ? 'Cerrar' : 'Cancelar'}
          </button>
          {submitted ? null : (
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
            >
              <MailPlus className="w-4 h-4" strokeWidth={2.5} />
              Generar invitación
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
};

// ── Helpers locales ──────────────────────────────────────────────

interface FieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

const Field = ({ label, error, required, children }: FieldProps) => (
  <label className="block">
    <span className="block text-sm font-semibold mb-1.5">
      {label}
      {required ? <span className="text-[var(--color-danger)] ml-0.5">*</span> : null}
    </span>
    {children}
    {error ? (
      <span className="block text-xs text-[var(--color-danger)] mt-1">{error}</span>
    ) : null}
  </label>
);

const baseInput =
  'w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[var(--color-surface)] focus-ring transition-colors disabled:opacity-60';

const inputCls = (hasError: boolean): string =>
  `${baseInput} ${
    hasError
      ? 'border-[var(--color-danger)]'
      : 'border-[var(--color-border-2)] hover:border-[var(--color-brand-400)]'
  }`;

export default InviteModal;
