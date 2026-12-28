import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
  readonly labelAction?: ReactNode;
  readonly rightElement?: ReactNode;
  readonly error?: string;
  readonly hint?: string;
}

export function Input({
  label,
  labelAction,
  rightElement,
  error,
  hint,
  id,
  className = '',
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-on-surface"
        >
          {label}
        </label>
        {labelAction ?? null}
      </div>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`w-full rounded-[6px] border bg-surface-field px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary ${
            rightElement ? 'pr-10' : ''
          } ${error ? 'border-error' : 'border-outline-variant'} ${className}`.trim()}
          {...rest}
        />
        {rightElement ? (
          <div className="absolute inset-y-0 right-2.5 flex items-center">
            {rightElement}
          </div>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-error">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-on-surface-variant">{hint}</p>
      ) : null}
    </div>
  );
}
