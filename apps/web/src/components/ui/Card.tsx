import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  readonly title?: string;
  readonly subtitle?: string;
  readonly action?: ReactNode;
  readonly interactive?: boolean;
}

export function Card({
  title,
  subtitle,
  action,
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-lg border border-outline-variant bg-surface-lowest p-5 text-on-surface transition-colors duration-150 ${interactive ? 'cursor-pointer hover:border-primary' : ''} ${className}`.trim()}
      {...rest}
    >
      {title || subtitle || action ? (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title ? (
              <h3 className="text-base font-semibold text-on-surface">
                {title}
              </h3>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 text-sm text-on-surface-variant">
                {subtitle}
              </p>
            ) : null}
          </div>
          {action ? <div>{action}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}
