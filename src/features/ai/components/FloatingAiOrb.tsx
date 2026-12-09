"use client";
/** 悬浮奇点 AI 光球与 ⌘K 指令面板：接入 @astro/sdk@1.1.5 AiService（chatReply / summarizeChannel / chatToPost / getPersona / getMyMemory / clearMyMemory）。 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Brain, Command, Copy, Loader2, Sparkles, Square, Trash2 } from "lucide-react";
import { featureFlags } from "@/shared/config/features";
import { activeSpaceTabAtom, aiPanelRequestAtom } from "@/shared/state/appAtoms";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import {
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  channelMessagesAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";

const POS_STORAGE_KEY = "misto.ai_orb.pos.v1";
const EDGE_MARGIN = 12;
const TOP_SAFE = 68;
const BOTTOM_SAFE = 72;

interface OrbPos {
  x: number;
  y: number;
}

interface AiMemoryItem {
  memoryId: string;
  summary: string;
  updateTime: number;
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
  const defaultBottom = isMobile ? 156 : 112;
  return clampPos(
    window.innerWidth - size - (isMobile ? 14 : 24),
    window.innerHeight - size - defaultBottom,
  );
}

export function FloatingAiOrb() {
  const { client } = useMistoSdk();
  const activeCosmosKey = useAtomValue(activeCosmosKeyAtom);
  const activeChannelId = useAtomValue(activeChannelIdAtom);
  const channelMessages = useAtomValue(channelMessagesAtom);
  const [aiRequest, setAiRequest] = useAtom(aiPanelRequestAtom);
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setToast = useSetAtom(toastAtom);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<string>("");
  const [answerMeta, setAnswerMeta] = useState<string>("");
  const [lastMode, setLastMode] = useState<"chat" | "summarize" | "chatToPost">("chat");
  const [running, setRunning] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [persona, setPersona] = useState<{ name: string; bio: string } | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memories, setMemories] = useState<AiMemoryItem[]>([]);
  const [pos, setPos] = useState<OrbPos | null>(null);
  const [dragging, setDragging] = useState(false);

  const abortCtrlRef = useRef<AbortController | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const buildRecentTurns = useCallback(() => {
    return channelMessages
      .filter((m) => !m.recalled && !m.isImage && m.text.trim().length > 0)
      .slice(-20)
      .map((m) => ({
        senderId: m.authorId,
        senderName: m.author,
        role: 0 as const,
        content: m.text.trim(),
        ...(m.sentAtMs ? { sendTime: m.sentAtMs } : {}),
      }));
  }, [channelMessages]);

  const stopInflight = useCallback(() => {
    abortCtrlRef.current?.abort();
    abortCtrlRef.current = null;
    setRunning(false);
  }, []);

  const executeSkill = useCallback(
    async (mode: "chat" | "summarize" | "chatToPost", inputText?: string) => {
      abortCtrlRef.current?.abort();
      const ctrl = new AbortController();
      abortCtrlRef.current = ctrl;
      setRunning(true);
      setErrorText("");
      setLastMode(mode);

      if (!client) {
        setRunning(false);
        setAnswer("请先登录后使用奇点 AI 实时能力。");
        setAnswerMeta("");
        return;
      }

      const recentTurns = buildRecentTurns();
      const cmtyId = activeCosmosKey || undefined;
      const channelId = activeChannelId || undefined;

      try {
        const res =
          mode === "summarize"
            ? await client.ai.summarizeChannel(
                {
                  cmtyId,
                  channelId,
                  ...(inputText?.trim() ? { inputText: inputText.trim() } : {}),
                  ...(recentTurns.length > 0
                    ? { recentTurns }
                    : { inputText: inputText?.trim() || "请总结当前频道讨论要点" }),
                },
                { signal: ctrl.signal },
              )
            : mode === "chatToPost"
              ? await client.ai.chatToPost(
                  {
                    cmtyId,
                    channelId,
                    ...(inputText?.trim() ? { inputText: inputText.trim() } : {}),
                    ...(recentTurns.length > 0
                      ? { recentTurns }
                      : { inputText: inputText?.trim() || "请整理一份结构化干货草稿" }),
                  },
                  { signal: ctrl.signal },
                )
              : await client.ai.chatReply(
                  {
                    cmtyId,
                    channelId,
                    inputText: inputText?.trim() || "你好",
                    ...(recentTurns.length > 0 ? { recentTurns } : {}),
                  },
                  { signal: ctrl.signal },
                );

        if (ctrl.signal.aborted) return;
        const text =
          res.fullText?.trim() ||
          res.segments?.map((s) => s.text).filter(Boolean).join("\n") ||
          "（AI 未返回文本内容）";
        setAnswer(text);
        const metaParts = [
          res.personaName || persona?.name || "奇点 AI",
          res.costMs ? `${(res.costMs / 1000).toFixed(1)}s` : "",
        ].filter(Boolean);
        setAnswerMeta(metaParts.join(" · "));
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "AI 服务暂不可用，请稍后重试";
        setErrorText(msg);
      } finally {
        if (abortCtrlRef.current === ctrl) {
          abortCtrlRef.current = null;
          setRunning(false);
        }
      }
    },
    [client, activeCosmosKey, activeChannelId, buildRecentTurns, persona?.name],
  );

  // 打开面板时拉取当前生效 AI 人设（APP / CMTY / CHANNEL 继承解析）
  useEffect(() => {
    if (!open || !client) return;
    let cancelled = false;
    void client.ai
      .getPersona({
        ...(activeCosmosKey ? { cmtyId: activeCosmosKey } : {}),
        ...(activeChannelId ? { channelId: activeChannelId } : {}),
      })
      .then((p) => {
        if (!cancelled && p?.name) {
          setPersona({ name: p.name, bio: p.bio || "" });
        }
      })
      .catch(() => {
        /* 忽略未配置自定义人设 */
      });
    return () => {
      cancelled = true;
    };
  }, [open, client, activeCosmosKey, activeChannelId]);

  // 响应外部入口（如频道顶栏「AI 摘要」「聊转干货」）唤起并立即执行
  useEffect(() => {
    if (!aiRequest || !featureFlags.enableAi) return;
    setOpen(true);
    const { mode = "chat", prompt } = aiRequest;
    setAiRequest(null);
    void executeSkill(mode, prompt);
  }, [aiRequest, setAiRequest, executeSkill]);

  // 初始化光球位置
  useEffect(() => {
    if (!featureFlags.enableAi || typeof window === "undefined") return;
    let initial = getDefaultPos();
    try {
      const raw = window.localStorage.getItem(POS_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { side?: "left" | "right"; yRatio?: number };
        if (
          typeof saved.yRatio === "number" &&
          (saved.side === "left" || saved.side === "right")
        ) {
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

  async function toggleMemory() {
    if (memoryOpen) {
      setMemoryOpen(false);
      return;
    }
    setMemoryOpen(true);
    if (!client) return;
    setMemoryLoading(true);
    try {
      const list = await client.ai.getMyMemory();
      setMemories(
        (list ?? []).map((m) => ({
          memoryId: m.memoryId,
          summary: m.summary,
          updateTime: m.updateTime,
        })),
      );
    } catch {
      setMemories([]);
    } finally {
      setMemoryLoading(false);
    }
  }

  async function handleClearMemory() {
    if (!client) return;
    try {
      await client.ai.clearMyMemory();
      setMemories([]);
      setToast("已清空我的 AI 记忆");
    } catch (err) {
      setToast(err instanceof Error ? `清空失败：${err.message}` : "清空记忆失败");
    }
  }

  function handleClose() {
    stopInflight();
    setOpen(false);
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
        onClose={handleClose}
        title={persona?.name ? `${persona.name} · AI 指令面板` : "奇点 AI 指令面板"}
        subtitle={
          persona?.bio || "随时总结频道讨论、聊转干货草稿或直接问答（快捷键 ⌘K）"
        }
        size="md"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {client ? (
              <button
                type="button"
                onClick={() => void toggleMemory()}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[var(--e-muted)] transition hover:text-[var(--e-accent)]"
              >
                <Brain className="h-3.5 w-3.5" />
                <span>{memoryOpen ? "收起我的记忆" : "我的 AI 记忆"}</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              {running && (
                <Button variant="glass" size="sm" onClick={stopInflight}>
                  <Square className="h-3 w-3" />
                  停止
                </Button>
              )}
              <Button variant="ghost" onClick={handleClose}>
                关闭
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 rounded-[10px] border border-[var(--e-border)] bg-[var(--e-subtle)] px-3">
            <Command className="h-4 w-4 text-[var(--e-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={running}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === "Enter" && query.trim() && !running) {
                  e.preventDefault();
                  const q = query.trim();
                  setQuery("");
                  void executeSkill("chat", q);
                }
              }}
              placeholder="输入问题或指令，回车调用奇点 AI…"
              className="h-10 flex-1 bg-transparent text-[13px] text-[var(--e-ink)] outline-none disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={running}
              onClick={() => void executeSkill("summarize", "总结当前频道最近 20 条讨论要点")}
              className="flex cursor-pointer items-center justify-between rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface)] px-3 py-2.5 text-left text-[12.5px] text-[var(--e-ink)] transition hover:border-[var(--e-accent)] hover:bg-[var(--e-hover)] disabled:opacity-50"
            >
              <span>总结当前频道最近讨论</span>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--e-accent)]" />
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => void executeSkill("chatToPost", "把今天精华讨论整理成干货草稿")}
              className="flex cursor-pointer items-center justify-between rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface)] px-3 py-2.5 text-left text-[12.5px] text-[var(--e-ink)] transition hover:border-[var(--e-accent)] hover:bg-[var(--e-hover)] disabled:opacity-50"
            >
              <span>精华讨论转干货草稿</span>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--e-accent)]" />
            </button>
          </div>

          {running && (
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] px-3.5 py-3 text-[12.5px] text-[var(--e-ink2)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--e-accent)]" />
              <span>奇点 AI 正在结合上下文思考中…</span>
            </div>
          )}

          {errorText && (
            <div className="rounded-[12px] border border-[var(--e-danger)]/25 bg-[var(--e-danger-soft)] px-3.5 py-2.5 text-[12px] text-[var(--e-danger)]">
              调用失败：{errorText}
            </div>
          )}

          {answer && !running && (
            <div className="space-y-2 rounded-[12px] border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] p-3.5 text-[12.5px] leading-relaxed text-[var(--e-ink)]">
              <div className="max-h-60 overflow-y-auto whitespace-pre-wrap">{answer}</div>
              <div className="flex items-center justify-between border-t border-[var(--e-border)] pt-2 text-[11px] text-[var(--e-muted)]">
                <span>{answerMeta || "奇点 AI"}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(answer);
                      setToast("已复制 AI 生成内容");
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--e-accent)]"
                  >
                    <Copy className="h-3 w-3" />
                    复制
                  </button>
                  {lastMode === "chatToPost" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSpaceTab("forum");
                        setOpen(false);
                        setToast("已切换至干货区，可直接粘贴发布");
                      }}
                      className="cursor-pointer font-medium text-[var(--e-accent)] hover:underline"
                    >
                      前往干货区 →
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {memoryOpen && (
            <div className="space-y-2 rounded-[12px] border border-[var(--e-border)] bg-[var(--e-subtle)] p-3 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--e-ink)]">我的 AI 记忆卡片</span>
                {memories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearMemory()}
                    className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--e-danger)] hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    清空记忆
                  </button>
                )}
              </div>
              {memoryLoading ? (
                <div className="py-3 text-center text-[var(--e-muted)]">正在加载记忆…</div>
              ) : memories.length === 0 ? (
                <div className="py-3 text-center text-[var(--e-muted)]">暂无已记录的记忆卡片</div>
              ) : (
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {memories.map((m) => (
                    <div
                      key={m.memoryId}
                      className="rounded-lg bg-[var(--e-surface)] px-2.5 py-2 text-[11.5px] leading-relaxed text-[var(--e-ink2)]"
                    >
                      {m.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
