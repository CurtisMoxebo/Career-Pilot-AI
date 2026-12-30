import { useEffect, type ReactNode } from 'react';

export interface ModalProps {
  readonly open: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly closeLabel?: string;
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  closeLabel = 'Close',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-outline-variant bg-surface-field p-6 text-on-surface shadow-lg">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-serif text-2xl text-on-surface">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded px-2 py-1 text-sm text-on-surface-variant hover:bg-surface-low focus-visible:outline-2 focus-visible:outline-primary"
          >
            ✕
          </button>
        </div>
        <div>{children}</div>
        {footer ? (
          <div className="mt-6 flex justify-end gap-2">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
