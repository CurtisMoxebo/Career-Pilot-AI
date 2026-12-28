import type { ReactNode } from 'react';

export interface TabItem<T extends string = string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  readonly items: readonly TabItem<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly ariaLabel: string;
  readonly fullWidth?: boolean;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={
        fullWidth
          ? 'grid w-full grid-cols-2 gap-1 rounded-[8px] border border-outline-variant bg-surface-tab-track p-1'
          : 'inline-flex gap-1 rounded-[8px] border border-outline-variant bg-surface-tab-track p-1'
      }
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[6px] px-3 py-1.5 text-sm font-semibold transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-primary ${
              isActive
                ? 'bg-surface-tab-active text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
