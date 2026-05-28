import { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastState {
  id: number;
  tone: ToastTone;
  message: string;
  durationMs?: number;
}

interface ToastProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

const TONE_STYLES: Record<ToastTone, { wrap: string; icon: React.ReactNode }> = {
  success: {
    wrap: 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-[var(--color-success)]/30',
    icon: <CheckCircle2 className="w-5 h-5" strokeWidth={2.25} />,
  },
  error: {
    wrap: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-[var(--color-danger)]/30',
    icon: <AlertTriangle className="w-5 h-5" strokeWidth={2.25} />,
  },
  info: {
    wrap: 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info)]/30',
    icon: <Info className="w-5 h-5" strokeWidth={2.25} />,
  },
};

const Toast = ({ toast, onDismiss }: ToastProps) => {
  useEffect(() => {
    if (!toast) return;
    const ms = toast.durationMs ?? 4000;
    const handle = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(handle);
  }, [toast, onDismiss]);

  if (!toast) return null;
  const style = TONE_STYLES[toast.tone];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-[60] max-w-sm fade-in"
    >
      <div
        className={`flex items-start gap-3 border rounded-xl p-4 shadow-lg bg-[var(--color-surface)] ${style.wrap}`}
      >
        <div className="shrink-0 mt-0.5">{style.icon}</div>
        <p className="text-sm font-medium flex-1 text-[var(--color-text)]">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 -mr-1 -mt-1 w-7 h-7 grid place-items-center rounded-md hover:bg-black/5 focus-ring text-[var(--color-text-soft)]"
          aria-label="Cerrar notificación"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Toast;
