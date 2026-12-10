import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CloseIcon } from './Icons';

export interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-24 left-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:bottom-6 sm:w-96"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--cta-bg)] px-4 py-3 text-[var(--cta-fg)] shadow-[var(--shadow-elevated)]"
          >
            <span className="text-[0.84375rem] font-normal">{toast.message}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    onDismiss(toast.id);
                  }}
                  className="kumi-pressable min-h-[36px] rounded-full bg-[var(--accent)] px-3.5 py-1 text-[0.8125rem] font-semibold text-[var(--on-accent)] cursor-pointer"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Tutup notifikasi"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--cta-fg)]/80 hover:text-[var(--cta-fg)] cursor-pointer"
              >
                <CloseIcon size={16} />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
