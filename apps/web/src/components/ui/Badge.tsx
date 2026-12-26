import type { HTMLAttributes } from 'react';

export type BadgeTone = 'neutral' | 'primary' | 'secondary' | 'success' | 'error';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-container text-on-surface-variant',
  primary: 'bg-primary-container text-on-primary',
  secondary: 'bg-secondary-container text-on-secondary-container',
  success: 'bg-success-container text-success',
  error: 'bg-error-container text-on-error-container',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  readonly tone?: BadgeTone;
}

export function Badge({
  tone = 'neutral',
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${TONE_CLASSES[tone]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </span>
  );
}
