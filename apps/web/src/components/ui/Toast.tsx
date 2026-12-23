export type ToastTone = 'info' | 'success' | 'warning' | 'error';

const TONE_CLASSES: Record<ToastTone, string> = {
  info: 'border-outline-variant bg-surface-lowest text-on-surface',
  success: 'border-success bg-success-container text-success',
  warning: 'border-secondary bg-secondary-container text-on-secondary-container',
  error: 'border-error bg-error-container text-on-error-container',
};

export interface ToastProps {
  readonly message: string;
  readonly tone?: ToastTone;
  readonly onDismiss?: () => void;
  readonly dismissLabel?: string;
}

export function Toast({
  message,
  tone = 'info',
  onDismiss,
  dismissLabel = 'Dismiss',
}: ToastProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm font-medium shadow-md ${TONE_CLASSES[tone]}`}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="rounded px-1.5 py-0.5 text-xs opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-primary"
        >
          ✕
        </button>
      ) : null}
    </div>
  );
}
