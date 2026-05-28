import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound, Loader2, Save } from 'lucide-react';
import { passwordSchema, type PasswordValues } from './schemas';
import { supabase } from '../../lib/supabase';

interface PasswordCardProps {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const PasswordCard = ({ onSuccess, onError }: PasswordCardProps) => {
  const [submitting, setSubmitting] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: '', next: '', confirm: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: values.next });
      if (error) {
        onError(error.message);
        return;
      }
      reset({ current: '', next: '', confirm: '' });
      onSuccess('Contraseña actualizada correctamente.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] grid place-items-center shrink-0">
          <KeyRound className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Cambiar contraseña</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Utiliza una contraseña fuerte con al menos 8 caracteres.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" autoComplete="off">
        <PasswordField
          label="Contraseña actual"
          error={errors.current?.message}
          show={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          autoComplete="current-password"
          disabled={submitting}
          required
          registration={register('current')}
        />

        <PasswordField
          label="Nueva contraseña"
          error={errors.next?.message}
          show={showNext}
          onToggle={() => setShowNext((v) => !v)}
          autoComplete="new-password"
          disabled={submitting}
          required
          registration={register('next')}
        />

        <PasswordField
          label="Confirmar nueva contraseña"
          error={errors.confirm?.message}
          show={showConfirm}
          onToggle={() => setShowConfirm((v) => !v)}
          autoComplete="new-password"
          disabled={submitting}
          required
          registration={register('confirm')}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" strokeWidth={2.5} />
            )}
            Actualizar contraseña
          </button>
        </div>
      </form>
    </section>
  );
};

// ── Helpers de UI locales ────────────────────────────────────────

type RHFRegistration = ReturnType<ReturnType<typeof useForm<PasswordValues>>['register']>;

interface PasswordFieldProps {
  label: string;
  error?: string;
  show: boolean;
  onToggle: () => void;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  registration: RHFRegistration;
}

const PasswordField = ({
  label,
  error,
  show,
  onToggle,
  required,
  disabled,
  autoComplete,
  registration,
}: PasswordFieldProps) => {
  const hasError = !!error;
  const { ref, onChange, onBlur, name } = registration;
  return (
    <label className="block">
      <span className="block text-sm font-semibold mb-1.5">
        {label}
        {required ? <span className="text-[var(--color-danger)] ml-0.5">*</span> : null}
      </span>
      <div className="relative">
        <input
          ref={ref}
          name={name}
          onChange={onChange}
          onBlur={onBlur}
          disabled={disabled}
          autoComplete={autoComplete}
          type={show ? 'text' : 'password'}
          className={`${baseInput} pr-12 ${
            hasError
              ? 'border-[var(--color-danger)] focus:border-[var(--color-danger)]'
              : 'border-stone-300 focus:border-[var(--color-brand-500)]'
          }`}
        />
        <button
          type="button"
          onClick={onToggle}
          tabIndex={-1}
          aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 grid place-items-center rounded-lg text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)] focus-ring"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error ? (
        <span className="block text-xs text-[var(--color-danger)] mt-1">{error}</span>
      ) : null}
    </label>
  );
};

const baseInput =
  'w-full px-4 py-3 border-2 rounded-xl bg-[var(--color-surface)] placeholder:text-[var(--color-text-mute)] text-[var(--color-text)] shadow-sm transition-all hover:border-stone-400 focus:outline-none focus:ring-4 focus:ring-[var(--color-brand-100)] disabled:opacity-60';

export default PasswordCard;
