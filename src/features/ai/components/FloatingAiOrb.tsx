"use client";
/** 悬浮奇点 AI 光球与 ⌘K 指令面板（按 NEXT_PUBLIC_ENABLE_AI 开关控制）。 */
import { useEffect, useState } from "react";
import { useSetAtom } from "jotai";
import { Command, Sparkles } from "lucide-react";
import { featureFlags } from "@/shared/config/features";
import { activeSpaceTabAtom } from "@/shared/state/appAtoms";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { toastAtom } from "@/features/cosmos/model/mistoStore";

const QUICK_ACTIONS = [
  { id: "digest", label: "总结当前频道最近 20 条讨论要点", reply: "已提炼 3 条共识：前 3 秒钩子、角色三视图锚点、今晚 21:00 语音复盘。" },
  { id: "translate", label: "开启当前会话自动双语翻译", reply: "已为你标记自动翻译偏好，外语消息将默认展示中文译文。" },
  { id: "post", label: "把今天精华讨论整理成干货草稿", reply: "已为你切换至干货区，点击「发布干货」即可继续润色发布。" },
];

export function FloatingAiOrb() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<string>("");
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setToast = useSetAtom(toastAtom);

  useEffect(() => {
    if (!featureFlags.enableAi) return;
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!featureFlags.enableAi) return null;

  function runAction(text: string, customReply?: string, gotoForum?: boolean) {
    setAnswer(
      customReply ??
        `奇点 AI：针对「${text}」，已结合当前社群上下文整理出可执行建议（接入后端 LLM 后将返回实时流式回答）。`,
    );
    if (gotoForum) {
      setSpaceTab("forum");
      setToast("已跳转至干货沉淀区");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="唤起奇点 AI 指令面板（⌘K）"
        title="奇点 AI（⌘K）"
        className="misto-orb fixed right-4 bottom-[84px] z-30 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white shadow-lg transition hover:scale-105 md:right-6 md:bottom-24 md:h-12 md:w-12"
      >
        <Sparkles className="h-5 w-5" />
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="奇点 AI 指令面板"
        subtitle="随时总结频道、翻译对话或整理干货（快捷键 ⌘K）"
        size="md"
        footer={
          <Button variant="ghost" onClick={() => setOpen(false)}>
            关闭
          </Button>
        }
      >
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 rounded-[10px] border border-[var(--e-border)] bg-[var(--e-subtle)] px-3">
            <Command className="h-4 w-4 text-[var(--e-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && query.trim()) {
                  e.preventDefault();
                  runAction(query.trim());
                  setQuery("");
                }
              }}
              placeholder="输入指令或问题，回车执行…"
              className="h-10 flex-1 bg-transparent text-[13px] text-[var(--e-ink)] outline-none"
            />
          </div>

          <div className="space-y-1.5">
            {QUICK_ACTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => runAction(item.label, item.reply, item.id === "post")}
                className="flex w-full cursor-pointer items-center justify-between rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface)] px-3 py-2.5 text-left text-[12.5px] text-[var(--e-ink)] transition hover:border-[var(--e-accent)] hover:bg-[var(--e-hover)]"
              >
                <span>{item.label}</span>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--e-accent)]" />
              </button>
            ))}
          </div>

          {answer && (
            <div className="rounded-[12px] border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] p-3.5 text-[12.5px] leading-relaxed text-[var(--e-ink)]">
              {answer}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
