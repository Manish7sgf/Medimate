import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  description?: string;
  durationMs: number;
}

interface ToastContextValue {
  notify: (type: ToastType, title: string, description?: string, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_STYLES: Record<
  ToastType,
  { accent: string; bg: string; border: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    accent: '#059669',
    bg: 'var(--color-accent-soft)',
    border: 'rgba(5, 150, 105, 0.35)',
    Icon: CheckCircle2,
  },
  info: {
    accent: '#0284c7',
    bg: 'var(--color-primary-soft)',
    border: 'rgba(2, 132, 199, 0.35)',
    Icon: Info,
  },
  warning: {
    accent: '#d97706',
    bg: 'var(--color-warning-soft)',
    border: 'rgba(217, 119, 6, 0.35)',
    Icon: AlertTriangle,
  },
  error: {
    accent: '#dc2626',
    bg: 'var(--color-danger-soft)',
    border: 'rgba(220, 38, 38, 0.38)',
    Icon: XCircle,
  },
};

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastType, title: string, description?: string, durationMs = 3400) => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-2), { id, type, title, description, durationMs }]);
      window.setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}

      {/* Positioned cleanly below the navbar so Export & Theme stay unobstructed */}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed top-[4.5rem] left-4 sm:left-auto right-4 z-[70] flex flex-col gap-2.5 sm:w-[330px] pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          const Icon = style.Icon;
          return (
            <div
              key={toast.id}
              role={toast.type === 'error' ? 'alert' : 'status'}
              className="toast-enter pointer-events-auto relative overflow-hidden rounded-xl border p-3 pl-3.5 flex items-start gap-3 backdrop-blur-md"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: style.border,
                boxShadow: '0 8px 28px -6px rgba(0, 0, 0, 0.25)',
              }}
            >
              {/* Left color bar */}
              <span
                className="absolute left-0 top-0 bottom-0 w-1"
                style={{ backgroundColor: style.accent }}
                aria-hidden="true"
              />

              {/* Color-coded icon badge */}
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: style.bg, color: style.accent }}
              >
                <Icon className="w-4 h-4" strokeWidth={2.1} aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-xs font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {toast.title}
                </div>
                {toast.description && (
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="p-1 rounded-lg hover:bg-slate-500/10 cursor-pointer shrink-0"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Animated auto-dismiss progress bar */}
              <span
                className="toast-progress absolute left-0 bottom-0 h-[2px] w-full origin-left"
                style={{
                  backgroundColor: style.accent,
                  animationDuration: `${toast.durationMs}ms`,
                }}
                aria-hidden="true"
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) return { notify: () => {} };
  return ctx;
}
