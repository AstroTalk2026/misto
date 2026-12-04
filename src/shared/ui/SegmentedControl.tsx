"use client";
/** 同心圆角分段开关（10px 外槽 + 7px 选中滑块），彻底避免外圆内方。 */
import { cn } from "@/shared/lib/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex items-center gap-0.5 p-[3px] h-[34px] rounded-[10px] bg-[var(--e-subtle)] border border-[var(--e-border)]",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "h-[26px] px-2.5 rounded-[7px] text-xs font-medium whitespace-nowrap cursor-pointer transition",
              active
                ? "bg-[var(--e-surface)] text-[var(--e-ink)] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                : "text-[var(--e-muted)] hover:text-[var(--e-ink)]",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
