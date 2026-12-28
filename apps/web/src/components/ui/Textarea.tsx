import { useId, type TextareaHTMLAttributes } from 'react';

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly label: string;
  readonly error?: string;
}

export function Textarea({
  label,
  error,
  id,
  className = '',
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={textareaId}
        className="text-xs font-semibold text-on-surface"
      >
        {label}
      </label>
      <textarea
        id={textareaId}
        aria-invalid={error ? true : undefined}
        className={`rounded-[6px] border bg-surface-field px-3 py-2 text-sm text-on-surface placeholder:text-outline focus-visible:outline-2 focus-visible:outline-primary ${
          error ? 'border-error' : 'border-outline-variant'
        } ${className}`.trim()}
        {...rest}
      />
      {error ? (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
