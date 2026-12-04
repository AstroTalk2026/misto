"use client";
/** 全站统一的举报与拉黑弹窗（满足国内安全合规与 Apple 1.2 UGC 审核要求）。 */
import { useState } from "react";
import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/lib/cn";

const REASONS = [
  "涉嫌诈骗 / 引流转账",
  "垃圾广告 / 刷屏",
  "人身攻击 / 骚扰",
  "违法违规内容",
] as const;

export function ReportDialog({
  open,
  target,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  target: string;
  onClose: () => void;
  onSubmitted: (reason: string, alsoBlock: boolean) => void;
}) {
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);

  const handleConfirm = () => {
    onSubmitted(reason, alsoBlock);
    setNote("");
    setAlsoBlock(false);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="举报与安全处理"
      subtitle={`举报对象：${target}`}
      size="md"
      footer={
        <>
          <Button variant="glass" onClick={onClose}>
            取消
          </Button>
          <Button variant="primary" onClick={handleConfirm}>
            提交举报
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2">
          {REASONS.map((item) => {
            const active = item === reason;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setReason(item)}
                className={cn(
                  "p-2.5 rounded-lg border text-left cursor-pointer transition",
                  active
                    ? "border-[var(--e-accent)] bg-[var(--e-active)] text-[var(--e-accent)] font-semibold"
                    : "border-[var(--e-border)] bg-[var(--e-bg)] text-[var(--e-ink2)] hover:bg-[var(--e-hover)]",
                )}
              >
                {item}
              </button>
            );
          })}
        </div>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="补充说明（选填，平台将在 24 小时内核实处理）…"
          className="w-full p-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)] outline-none resize-none text-xs text-[var(--e-ink)]"
        />
        <label className="flex items-center gap-2 cursor-pointer text-[var(--e-ink2)]">
          <input
            type="checkbox"
            checked={alsoBlock}
            onChange={(e) => setAlsoBlock(e.target.checked)}
            className="accent-[var(--e-accent)]"
          />
          <span>提交举报的同时屏蔽 / 拉黑该用户</span>
        </label>
      </div>
    </Dialog>
  );
}
