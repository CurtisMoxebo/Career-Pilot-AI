import type { HTMLAttributes } from 'react';

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  readonly lines?: number;
}

export function Skeleton({
  lines = 1,
  className = '',
  ...rest
}: SkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className={`flex flex-col gap-2 ${className}`.trim()}
      {...rest}
    >
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className="h-4 w-full rounded bg-surface-high opacity-75"
        />
      ))}
    </div>
  );
}
