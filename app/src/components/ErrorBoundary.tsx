import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { reportError } from '../lib/errorReporting';

interface Props {
  children: ReactNode;
  /** Si se proporciona, lo renderiza en vez del fallback por defecto. */
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Error boundary global. Captura los errores que React no puede recuperar
 * (renders rotos, fallos en useEffect síncronos, etc.) y los reporta al
 * sink de Supabase. Muestra una pantalla de fallback con CTA de recarga.
 *
 * Important: los Error Boundaries de React NO capturan:
 *   - errores en event handlers (los maneja window.onerror)
 *   - errores asíncronos no await-eados (los maneja unhandledrejection)
 *   - errores en SSR (no aplica, somos SPA)
 */
class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    void reportError(error, {
      source: 'react-boundary',
      stack: `${error.stack ?? ''}\n\nComponent stack:\n${info.componentStack ?? ''}`,
    });
  }

  reset = (): void => this.setState({ error: null });

  render(): ReactNode {
    if (!this.state.error) return this.props.children;

    if (this.props.fallback) {
      return this.props.fallback(this.state.error, this.reset);
    }

    return (
      <div
        className="min-h-screen grid place-items-center p-6 bg-[var(--color-cream)]"
        role="alert"
        aria-live="assertive"
      >
        <div className="card max-w-lg p-8 text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
            <AlertTriangle className="w-7 h-7" strokeWidth={2.25} />
          </div>
          <div>
            <h1 className="text-xl font-bold">Algo ha fallado</h1>
            <p className="text-[var(--color-text-soft)] text-sm mt-2 max-w-md mx-auto">
              Hemos registrado el error y nuestro equipo lo revisará. Recarga
              la página para volver a OFISAT.
            </p>
            <p className="text-[10px] font-mono text-[var(--color-text-mute)] mt-3 break-all">
              {this.state.error.message?.slice(0, 200)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 focus-ring"
          >
            <RefreshCw className="w-4 h-4" strokeWidth={2.5} />
            Recargar
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
