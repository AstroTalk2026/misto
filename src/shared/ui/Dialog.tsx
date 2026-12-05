"use client";
/** Misto 统一三级弹窗（Portal 至 body，三段式 Header / Body / Footer + 常用分辨率自适应）。 */
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export type DialogSize = "sm" | "md" | "lg" | "xl";

const sizeMap: Record<DialogSize, string> = {
  sm: "max-w-[min(92vw,420px)]",
  md: "max-w-[min(92vw,520px)]",
  lg: "max-w-[min(92vw,680px)]",
  xl: "max-w-[min(94vw,940px)] h-[min(84vh,720px)]",
};

export function Dialog({
  open,
  onClose,
  title,
  subtitle,
  size = "md",
  bodyClassName,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: DialogSize;
  bodyClassName?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 bg-[rgba(15,18,30,0.32)] backdrop-blur-[6px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "w-full max-h-[calc(100vh-48px)] rounded-2xl overflow-hidden bg-[var(--e-surface)] border border-[var(--e-border-strong)] shadow-[var(--e-dialog-shadow)] flex flex-col",
          sizeMap[size],
        )}
      >
        <div className="px-5 pt-4 pb-3.5 border-b border-[var(--e-border)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-snug text-[var(--e-ink)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--e-muted)] mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--e-muted)] hover:bg-[var(--e-hover)] hover:text-[var(--e-ink)] cursor-pointer transition shrink-0"
          >
            <X size={15} strokeWidth={1.9} />
          </button>
        </div>

        <div
          className={cn(
            "px-5 py-[18px] flex-1 min-h-0 overflow-y-auto flex flex-col gap-3.5",
            bodyClassName,
          )}
        >
          {children}
        </div>

        {footer && (
          <div className="px-5 py-3 border-t border-[var(--e-border)] bg-[var(--e-bg)] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
