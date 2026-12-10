interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction
}: EmptyStateProps) {
  return (
    <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
      <p className="text-[0.875rem] font-semibold text-[var(--text-primary)]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-[0.84375rem] text-[var(--text-muted)]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="kumi-pressable mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingState({ label = 'Memuat data kuliah...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
    >
      <p className="text-[0.84375rem] font-semibold text-[var(--text-primary)]">{label}</p>
      <div className="space-y-2.5" aria-hidden="true">
        <div className="h-4 w-3/4 rounded-full bg-[var(--bg-elevated)]" />
        <div className="h-4 w-1/2 rounded-full bg-[var(--bg-elevated)]" />
        <div className="h-4 w-2/3 rounded-full bg-[var(--bg-elevated)]" />
      </div>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-[20px] border border-[var(--danger)] bg-[var(--danger-bg)] p-6 text-[var(--danger)]"
    >
      <p className="text-[0.875rem] font-semibold">Terjadi kendala saat memuat data</p>
      <p className="mt-1 text-[0.84375rem]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="kumi-pressable mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[var(--cta-bg)] px-5 py-2 text-[0.84375rem] font-semibold text-[var(--cta-fg)] cursor-pointer"
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}
