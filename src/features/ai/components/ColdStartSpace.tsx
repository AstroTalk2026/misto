"use client";
/** 冷启动 0 宇宙空间：新用户专属的个人 AI 对话空间 + 创建/发现宇宙入口。 */
import { useState } from "react";
import { Compass, Plus, Send, Sparkles } from "lucide-react";
import { featureFlags } from "@/shared/config/features";
import { Button } from "@/shared/ui/Button";

interface ColdStartSpaceProps {
  onOpenCreate: () => void;
  onOpenDiscover: () => void;
}

const STARTER_PROMPTS = [
  "帮我起草一个「短剧拉片小宇宙」的频道结构",
  "把我和 5 个周末搭子的约饭群迁过来怎么建最清爽？",
  "如何写一篇高收藏的出海短剧避坑指南？",
];

export function ColdStartSpace({ onOpenCreate, onOpenDiscover }: ColdStartSpaceProps) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<{ role: "ai" | "me"; text: string }[]>([
    {
      role: "ai",
      text: "你好，我是雾语。你还没有加入任何宇宙，可以先在这里和我随时聊灵感、理提纲，或者直接创建一个只属于你和朋友的小宇宙。",
    },
  ]);

  function sendPrompt(raw?: string) {
    const text = (raw ?? prompt).trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      { role: "me", text },
      {
        role: "ai",
        text: `已收到「${text}」。建议先建 2 个核心频道（#交流大厅 与 #干货沉淀），再根据需要添加 1 个私有核心频道；需要的话点下方「创建我的宇宙」即可 10 秒落成。`,
      },
    ]);
    if (!raw) setPrompt("");
  }

  return (
    <section className="mx-auto flex max-w-[780px] flex-col gap-5 px-5 py-8">
      <div className="rounded-[16px] border border-[var(--e-border)] bg-[var(--e-surface)] p-6 shadow-[var(--e-shadow)]">
        <div className="flex items-center gap-3">
          <span className="misto-orb inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-[18px] font-bold tracking-tight text-[var(--e-ink)]">
              你的个人晨雾空间
            </h1>
            <p className="text-[12.5px] text-[var(--e-muted)]">
              拒绝空荡荡的冷启动广场：从这里先聊起来，或随时进入同好宇宙。
            </p>
          </div>
        </div>

        {featureFlags.enableAi && (
          <>
            <div className="mt-5 max-h-[260px] space-y-3 overflow-y-auto rounded-[12px] border border-[var(--e-border)] bg-[var(--e-bg)] p-4">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "me" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-[12px] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      m.role === "me"
                        ? "bg-[var(--e-accent)] text-[var(--e-accent-fg)]"
                        : "border border-[var(--e-border)] bg-[var(--e-surface)] text-[var(--e-ink)]"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => sendPrompt(item)}
                  className="cursor-pointer rounded-[8px] border border-[var(--e-border)] bg-[var(--e-subtle)] px-2.5 py-1 text-[12px] text-[var(--e-ink2)] transition hover:border-[var(--e-accent)] hover:text-[var(--e-ink)]"
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    sendPrompt();
                  }
                }}
                placeholder="问雾语任何事…"
                className="h-10 flex-1 rounded-[9px] border border-[var(--e-border)] bg-[var(--e-bg)] px-3.5 text-[13px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
              />
              <Button variant="primary" size="md" onClick={() => sendPrompt()}>
                <Send className="h-3.5 w-3.5" />
                发送
              </Button>
            </div>
          </>
        )}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenCreate}
          className="flex cursor-pointer flex-col items-start gap-2 rounded-[15px] border border-[var(--e-border)] bg-[var(--e-surface)] p-5 text-left shadow-[var(--e-shadow)] transition hover:border-[var(--e-accent)]"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--e-active)] text-[var(--e-accent)]">
            <Plus className="h-4 w-4" />
          </span>
          <div className="text-[14.5px] font-semibold text-[var(--e-ink)]">创建我的宇宙</div>
          <p className="text-[12.5px] leading-relaxed text-[var(--e-muted)]">
            10 秒创建 6 人搭子私密空间或公开兴趣社群，彻底取代刷屏微信群。
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenDiscover}
          className="flex cursor-pointer flex-col items-start gap-2 rounded-[15px] border border-[var(--e-border)] bg-[var(--e-surface)] p-5 text-left shadow-[var(--e-shadow)] transition hover:border-[var(--e-accent)]"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--e-active)] text-[var(--e-accent)]">
            <Compass className="h-4 w-4" />
          </span>
          <div className="text-[14.5px] font-semibold text-[var(--e-ink)]">发现种子宇宙</div>
          <p className="text-[12.5px] leading-relaxed text-[var(--e-muted)]">
            按短剧、游戏、搭子分类探索已运行的精品宇宙，一键加入交流。
          </p>
        </button>
      </div>
    </section>
  );
}
