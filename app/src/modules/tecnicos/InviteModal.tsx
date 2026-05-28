import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2, MailPlus } from 'lucide-react';
import Modal from './Modal';
import { ROLE_LABELS, ROLE_ORDER, inviteSchema, type InviteValues } from './schemas';
import { supabase } from '../../lib/supabase';

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
  /** Se llama tras invitación exitosa para que el listado se refresque. */
  onInvited: (email: string) => void;
  /** Se llama si hay error (toast en padre). */
  onError: (message: string) => void;
}

const InviteModal = ({ open, onClose, onInvited, onError }: InviteModalProps) => {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '', nombre: '', apellidos: '', role: 'tecnico' },
  });

  useEffect(() => {
    if (open) {
      reset({ email: '', nombre: '', apellidos: '', role: 'tecnico' });
      setSubmitting(false);
      setDone(null);
    }
  }, [open, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean;
        message: string;
        reinvited?: boolean;
        error?: string;
      }>('invite-user', {
        body: {
          email: values.email.trim().toLowerCase(),
          nombre: values.nombre.trim(),
          apellidos: values.apellidos?.trim() || null,
          role: values.role,
        },
      });

      if (error) {
        // FunctionsHttpError.context es el Response real — hay que await
        // .clone().json() para acceder al body { error: '...' }.
        const ctx = (error as { context?: Response }).context;
        let serverMsg: string | null = null;
        if (ctx && typeof ctx.json === 'function') {
          try {
            const parsed = (await ctx.clone().json()) as { error?: string };
            serverMsg = parsed?.error ?? null;
          } catch {
            // ignore
          }
        }
        throw new Error(serverMsg ?? error.message ?? 'Error desconocido');
      }
      if (!data?.ok) {
        throw new Error(data?.error ?? 'No se pudo invitar al usuario');
      }

      setDone(data.message);
      onInvited(values.email);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo enviar la invitación';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title="Invitar miembro al equipo"
      description="Recibirá un email para fijar su contraseña y acceder a la organización."
      size="lg"
    >
      {done ? (
        <div className="space-y-4 text-center py-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--color-success-soft)] text-[var(--color-success)] grid place-items-center">
            <CheckCircle2 className="w-7 h-7" strokeWidth={2.25} />
          </div>
          <h3 className="font-bold text-lg">Invitación enviada</h3>
          <p className="text-sm text-[var(--color-text-soft)] max-w-md mx-auto">{done}</p>
          <button
            type="button"
            onClick={onClose}
            className="brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring"
          >
            Hecho
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <Field label="Email" error={errors.email?.message} required>
            <input
              type="email"
              autoComplete="email"
              placeholder="nombre@empresa.com"
              disabled={submitting}
              className={inputCls(!!errors.email)}
              {...register('email')}
            />
          </Field>

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Nombre" error={errors.nombre?.message} required>
              <input
                type="text"
                autoComplete="given-name"
                disabled={submitting}
                className={inputCls(!!errors.nombre)}
                {...register('nombre')}
              />
            </Field>
            <Field label="Apellidos" error={errors.apellidos?.message}>
              <input
                type="text"
                autoComplete="family-name"
                disabled={submitting}
                className={inputCls(!!errors.apellidos)}
                {...register('apellidos')}
              />
            </Field>
          </div>

          <Field label="Rol" error={errors.role?.message}>
            <select disabled={submitting} className={inputCls(!!errors.role)} {...register('role')}>
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </Field>

          <p className="text-xs text-[var(--color-text-mute)]">
            El nuevo miembro recibirá un email con un enlace para crear su contraseña y empezar a usar OFISAT.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MailPlus className="w-4 h-4" strokeWidth={2.5} />
              )}
              {submitting ? 'Enviando…' : 'Enviar invitación'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

// ── Helpers ──────────────────────────────────────────────────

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
