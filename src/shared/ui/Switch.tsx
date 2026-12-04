"use client";
/** 标准左右滑动开关（用于深色模式、通知提醒、角色权限矩阵）。 */
import { cn } from "@/shared/lib/cn";

export function Switch({
  checked,
  onChange,
  disabled = false,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        "relative w-[38px] h-[22px] rounded-full shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
        checked ? "bg-[var(--e-accent)]" : "bg-[rgba(128,136,160,0.32)]",
      )}
    >
      <span
        className={cn(
          "absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-all",
          checked ? "left-[18px]" : "left-[2px]",
        )}
      />
    </button>
  );
}
