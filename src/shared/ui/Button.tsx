"use client";
/** Misto 共享按钮组件：严格遵循 DESIGN.md 五档语义变体与 8px-9px 圆角规范。 */
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export type ButtonVariant = "primary" | "soft" | "glass" | "ghost" | "danger" | "ai";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--e-accent)] text-[var(--e-accent-fg)] shadow-[0_4px_12px_rgba(91,91,240,0.22)] hover:brightness-105",
  soft: "bg-[var(--e-active)] text-[var(--e-accent)] hover:brightness-95",
  glass:
    "bg-[var(--e-glass)] text-[var(--e-ink)] border border-[var(--e-border)] hover:bg-[var(--e-surface)]",
  ghost:
    "bg-transparent text-[var(--e-ink2)] hover:bg-[var(--e-hover)] hover:text-[var(--e-ink)]",
  danger: "bg-[var(--e-danger)] text-white hover:brightness-95",
  ai: "text-[var(--e-ink)] border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] hover:brightness-98",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-xs rounded-[7px] gap-1.5",
  md: "h-8 px-3.5 text-[12.5px] rounded-[9px] gap-1.5",
};

export function Button({
  variant = "glass",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center font-medium whitespace-nowrap select-none cursor-pointer transition active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...rest}
    />
  );
}
