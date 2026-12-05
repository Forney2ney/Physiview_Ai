import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { playSound } from '../../services/sound';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

const TOAST_DURATION_MS = 3200;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      if (variant === 'success' || variant === 'info') {
        playSound('notify');
      }
      setTimeout(() => {
        dismiss(id);
      }, TOAST_DURATION_MS);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const borderCls =
              toast.variant === 'success'
                ? 'border-emerald-600/35 dark:border-emerald-500/40 bg-white dark:bg-[#0D1420] text-slate-900 dark:text-slate-100'
                : toast.variant === 'warning'
                  ? 'border-amber-600/35 dark:border-amber-500/40 bg-white dark:bg-[#0D1420] text-slate-900 dark:text-slate-100'
                  : toast.variant === 'error'
                    ? 'border-rose-600/35 dark:border-rose-500/40 bg-white dark:bg-[#0D1420] text-slate-900 dark:text-slate-100'
                    : 'border-blue-600/35 dark:border-sky-500/40 bg-white dark:bg-[#0D1420] text-slate-900 dark:text-slate-100';

            const Icon =
              toast.variant === 'success'
                ? CheckCircle2
                : toast.variant === 'warning' || toast.variant === 'error'
                  ? AlertCircle
                  : Info;

            const iconCls =
              toast.variant === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : toast.variant === 'warning'
                  ? 'text-amber-600 dark:text-amber-400'
                  : toast.variant === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-blue-700 dark:text-sky-400';

            const barCls =
              toast.variant === 'success'
                ? 'bg-emerald-600 dark:bg-emerald-400'
                : toast.variant === 'warning'
                  ? 'bg-amber-600 dark:bg-amber-400'
                  : toast.variant === 'error'
                    ? 'bg-rose-600 dark:bg-rose-400'
                    : 'bg-blue-700 dark:bg-sky-400';

            return (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto relative overflow-hidden flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-md text-xs font-medium ${borderCls}`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${iconCls}`} aria-hidden="true" />
                <span className="flex-1 leading-snug">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <motion.span
                  aria-hidden="true"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: TOAST_DURATION_MS / 1000, ease: 'linear' }}
                  style={{ transformOrigin: '0% 50%' }}
                  className={`absolute bottom-0 left-0 right-0 h-[2px] opacity-65 ${barCls}`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
