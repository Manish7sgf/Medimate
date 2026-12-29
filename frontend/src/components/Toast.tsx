import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

interface ToastItem {
  id: number;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextValue {
  notify: (type: ToastType, title: string, description?: string, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_STYLES: Record<
  ToastType,
  {
    accent: string;
    bg: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: { accent: 'var(--color-accent)', bg: 'var(--color-accent-soft)', Icon: CheckCircle2 },
  info: { accent: 'var(--color-primary)', bg: 'var(--color-primary-soft)', Icon: Info },
  warning: { accent: 'var(--color-warning)', bg: 'var(--color-warning-soft)', Icon: AlertTriangle },
  error: { accent: 'var(--color-danger)', bg: 'var(--color-danger-soft)', Icon: XCircle },
};

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastType, title: string, description?: string, durationMs = 3600) => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}

      {/* Top-right floating notification stack */}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed top-[4.5rem] sm:top-4 left-4 sm:left-auto right-4 z-[70] flex flex-col gap-2.5 sm:w-[340px] pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          const Icon = style.Icon;
          return (
            <div
              key={toast.id}
              role={toast.type === 'error' ? 'alert' : 'status'}
              className="toast-enter pointer-events-auto relative overflow-hidden rounded-xl border p-3.5 pl-4 flex items-start gap-3 backdrop-blur-md"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              {/* Left semantic color indicator bar */}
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
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { notify: () => {} };
  }
  return ctx;
}
