"use client";
/** 悬浮奇点 AI 光球与 ⌘K 指令面板（支持触屏/鼠标自由拖动、边缘磁吸与位置记忆）。 */
import { useEffect, useRef, useState } from "react";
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

const POS_STORAGE_KEY = "misto.ai_orb.pos.v1";
const EDGE_MARGIN = 12;
const TOP_SAFE = 68;
const BOTTOM_SAFE = 72;

interface OrbPos {
  x: number;
  y: number;
}

function getOrbSize() {
  if (typeof window === "undefined") return 44;
  return window.innerWidth >= 768 ? 48 : 44;
}

function clampPos(x: number, y: number): OrbPos {
  if (typeof window === "undefined") return { x, y };
  const size = getOrbSize();
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - size - EDGE_MARGIN);
  const maxY = Math.max(TOP_SAFE, window.innerHeight - size - BOTTOM_SAFE);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, x), maxX),
    y: Math.min(Math.max(TOP_SAFE, y), maxY),
  };
}

function getDefaultPos(): OrbPos {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  const size = getOrbSize();
  const isMobile = window.innerWidth < 768;
  // 默认放在右侧偏上，完全避开移动端底部导航栏与聊天发送按钮
  const defaultBottom = isMobile ? 156 : 112;
  return clampPos(
    window.innerWidth - size - (isMobile ? 14 : 24),
    window.innerHeight - size - defaultBottom,
  );
}

export function FloatingAiOrb() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<string>("");
  const [pos, setPos] = useState<OrbPos | null>(null);
  const [dragging, setDragging] = useState(false);
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setToast = useSetAtom(toastAtom);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  // 初始化位置（优先读本地记忆，否则落在避开发送按钮的默认位）
  useEffect(() => {
    if (!featureFlags.enableAi || typeof window === "undefined") return;
    let initial = getDefaultPos();
    try {
      const raw = window.localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { side?: "left" | "right"; yRatio?: number };
        if (typeof saved.yRatio === "number" && (saved.side === "left" || saved.side === "right")) {
          const size = getOrbSize();
          const x = saved.side === "left" ? EDGE_MARGIN : window.innerWidth - size - EDGE_MARGIN;
          initial = clampPos(x, saved.yRatio * window.innerHeight);
        }
      }
    } catch {
      /* ignore invalid storage */
    }
    setPos(initial);

    const onResize = () => {
      setPos((prev) => (prev ? clampPos(prev.x, prev.y) : getDefaultPos()));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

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

  function persistPos(next: OrbPos) {
    if (typeof window === "undefined") return;
    try {
      const size = getOrbSize();
      const side = next.x + size / 2 < window.innerWidth / 2 ? "left" : "right";
      const yRatio = next.y / Math.max(1, window.innerHeight);
      window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify({ side, yRatio }));
    } catch {
      /* ignore quota errors */
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const current = pos ?? getDefaultPos();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: current.x,
      originY: current.y,
      moved: false,
    };
    suppressClickRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 6) {
      state.moved = true;
      setDragging(true);
    }
    if (state.moved) {
      setPos(clampPos(state.originX + dx, state.originY + dy));
    }
  }

  function finishDrag(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (state.moved) {
      suppressClickRef.current = true;
      setDragging(false);
      // 松手时自动吸附到最近的左/右边缘，不遮挡中间消息流
      const size = getOrbSize();
      const cur = clampPos(
        state.originX + (e.clientX - state.startX),
        state.originY + (e.clientY - state.startY),
      );
      const snapX =
        cur.x + size / 2 < window.innerWidth / 2
          ? EDGE_MARGIN
          : window.innerWidth - size - EDGE_MARGIN;
      const snapped = clampPos(snapX, cur.y);
      setPos(snapped);
      persistPos(snapped);
    }
  }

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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClick={() => {
          if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
          }
          setOpen(true);
        }}
        style={
          pos
            ? {
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                right: "auto",
                bottom: "auto",
              }
            : undefined
        }
        aria-label="唤起奇点 AI 指令面板（⌘K，可拖动）"
        title="奇点 AI（⌘K，可拖动位置）"
        className={`misto-orb fixed z-30 flex h-11 w-11 touch-none select-none items-center justify-center rounded-full text-white shadow-lg md:h-12 md:w-12 ${
          pos ? "" : "right-3.5 bottom-[156px] md:right-6 md:bottom-28"
        } ${
          dragging
            ? "scale-105 cursor-grabbing opacity-90"
            : "cursor-grab transition-[left,top,transform] duration-200 ease-out hover:scale-105"
        }`}
      >
        <Sparkles className="pointer-events-none h-5 w-5" />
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
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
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
