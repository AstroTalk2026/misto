"use client";
/** 左上角 Logo 点击进入的晨雾首页：自适应单/多宇宙布局，摒弃后台表格感。 */
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { ArrowUpRight, Compass, Plus, Sparkles, Users } from "lucide-react";
import {
  activeCosmosKeyAtom,
  coldStartModeAtom,
  cosmosListAtom,
  profileInfoAtom,
  toastAtom,
} from "../model/mistoStore";
import { activeSpaceTabAtom } from "@/shared/state/appAtoms";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "夜深了";
  if (h < 12) return "早安";
  if (h < 18) return "下午好";
  return "晚上好";
}

export function CosmosHubView({
  onOpenDiscover,
  onOpenCreate,
  onEnterCosmos,
}: {
  onOpenDiscover: () => void;
  onOpenCreate: () => void;
  onEnterCosmos: (key: string) => void;
}) {
  const { client, user } = useMistoSdk();
  const [cosmosList, setCosmosList] = useAtom(cosmosListAtom);
  const [activeKey] = useAtom(activeCosmosKeyAtom);
  const profile = useAtomValue(profileInfoAtom);
  const setColdStart = useSetAtom(coldStartModeAtom);
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setToast = useSetAtom(toastAtom);

  const joined = cosmosList.filter((c) => c.joined);
  const discoverable = cosmosList.filter((c) => !c.joined).slice(0, 6);
  const displayName = user?.nickname || profile.name;

  async function handleJoinAndEnter(key: string) {
    const target = cosmosList.find((c) => c.key === key);
    if (client) {
      try {
        await client.cmty.join({ communityId: key });
      } catch (err) {
        setToast(err instanceof Error ? `加入失败：${err.message}` : "加入宇宙失败");
        return;
      }
    }
    setCosmosList((prev) =>
      prev.map((c) => (c.key === key ? { ...c, joined: true, members: c.members + 1 } : c)),
    );
    setColdStart(false);
    setSpaceTab("channel");
    onEnterCosmos(key);
    if (target) setToast(`已加入「${target.name}」`);
  }

  return (
    <section className="mx-auto w-full max-w-[1080px] space-y-9 px-6 py-10 sm:px-8">
      {/* 顶部轻盈问候区 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] px-3 py-1 text-[11.5px] font-medium text-[var(--e-ink2)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--e-accent)]" />
            <span>Misto · 雾语社</span>
          </div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--e-ink)]">
            {getGreeting()}，{displayName}
          </h1>
          <p className="text-[13.5px] text-[var(--e-muted)]">
            {joined.length > 0
              ? `你当前加入了 ${joined.length} 个宇宙，选一个开始今天的交流吧。`
              : "还没有加入任何宇宙，可以先创建一个小空间，或去发现页逛逛。"}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="glass" size="md" onClick={onOpenDiscover}>
            <Compass className="h-4 w-4" />
            <span>发现宇宙</span>
          </Button>
          <Button variant="primary" size="md" onClick={onOpenCreate}>
            <Plus className="h-4 w-4" />
            <span>新建宇宙</span>
          </Button>
        </div>
      </div>

      {/* 我的宇宙区：1~2 个时走宽幅聚光卡 + 新建伴生卡，3+ 时走匀称网格 */}
      {joined.length === 0 ? (
        <div className="rounded-[24px] border border-[var(--e-border)] bg-[var(--e-glass)] p-12 text-center backdrop-blur-xl shadow-[var(--e-shadow)]">
          <span className="misto-orb mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="text-[16px] font-semibold text-[var(--e-ink)]">开启你的第一个宇宙</div>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[var(--e-muted)]">
            不管是 6 人周末搭子私密空间，还是公开的兴趣干货社群，10 秒即可建好。
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Button variant="glass" onClick={onOpenDiscover}>
              发现公开宇宙
            </Button>
            <Button variant="primary" onClick={onOpenCreate}>
              创建我的宇宙
            </Button>
          </div>
        </div>
      ) : joined.length <= 2 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {joined.map((c) => {
            const isCurrent = c.key === activeKey;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => onEnterCosmos(c.key)}
                className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[22px] border p-6 text-left backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--e-shadow)] ${
                  isCurrent
                    ? "border-[var(--e-accent)]/40 bg-[var(--e-glass)] shadow-[var(--e-shadow)]"
                    : "border-[var(--e-border)] bg-[var(--e-glass)]"
                }`}
              >
                {/* 若后端下发封面 banner 则柔光叠底，否则使用右上柔光点缀 */}
                {c.bannerUrl ? (
                  <img
                    src={c.bannerUrl}
                    alt=""
                    className="pointer-events-none absolute inset-x-0 top-0 h-24 w-full object-cover opacity-15 [mask-image:linear-gradient(to_bottom,black,transparent)]"
                  />
                ) : (
                  <div
                    className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-20 blur-2xl transition group-hover:opacity-35"
                    style={{ background: c.gradient }}
                  />
                )}

                <div className="relative">
                  <div className="flex items-start justify-between gap-3">
                    <MistoAvatar
                      src={c.avatarUrl}
                      fallback={c.avatar}
                      bg={c.gradient}
                      alt={c.name}
                      className="h-12 w-12 rounded-[14px] text-[17px] shadow-sm"
                    />
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-medium ${
                          c.vis === "公开"
                            ? "bg-[var(--e-success-soft)] text-[var(--e-success)]"
                            : "bg-[var(--e-active)] text-[var(--e-accent)]"
                        }`}
                      >
                        {c.vis}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-[var(--e-subtle)] px-2.5 py-0.5 font-medium text-[var(--e-ink2)]">
                          当前所在
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 text-[18px] font-semibold tracking-tight text-[var(--e-ink)] group-hover:text-[var(--e-accent)]">
                    {c.name}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--e-ink2)]">
                    {c.desc}
                  </p>
                </div>

                <div className="relative mt-6 flex items-center justify-between pt-3 text-[12px] text-[var(--e-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--e-online)]" />
                    <span>{c.online} 人在线</span>
                    <span className="opacity-40">·</span>
                    <span>{c.members} 位成员</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--e-accent)]">
                    进入空间
                    <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </button>
            );
          })}

          {joined.length === 1 && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[22px] border border-dashed border-[var(--e-border-strong)] bg-[var(--e-glass)]/60 p-6 text-center backdrop-blur-md transition hover:border-[var(--e-accent)] hover:bg-[var(--e-glass)]"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--e-active)] text-[var(--e-accent)] transition group-hover:scale-105">
                <Plus className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[14.5px] font-semibold text-[var(--e-ink)]">新建一个专属宇宙</div>
                <p className="mt-1 text-[12.5px] text-[var(--e-muted)]">
                  拉上朋友建一个安静的私密空间，或发起公开兴趣社
                </p>
              </div>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {joined.map((c) => {
            const isCurrent = c.key === activeKey;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => onEnterCosmos(c.key)}
                className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[20px] border p-5 text-left backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--e-shadow)] ${
                  isCurrent
                    ? "border-[var(--e-accent)]/40 bg-[var(--e-glass)] shadow-[var(--e-shadow)]"
                    : "border-[var(--e-border)] bg-[var(--e-glass)]"
                }`}
              >
                <div
                  className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full opacity-18 blur-2xl transition group-hover:opacity-30"
                  style={{ background: c.gradient }}
                />
                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <MistoAvatar
                      src={c.avatarUrl}
                      fallback={c.avatar}
                      bg={c.gradient}
                      alt={c.name}
                      className="h-11 w-11 rounded-[13px] text-[15px] shadow-sm"
                    />
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        c.vis === "公开"
                          ? "bg-[var(--e-success-soft)] text-[var(--e-success)]"
                          : "bg-[var(--e-active)] text-[var(--e-accent)]"
                      }`}
                    >
                      {c.vis}
                    </span>
                  </div>
                  <div className="mt-3.5 truncate text-[15.5px] font-semibold text-[var(--e-ink)] group-hover:text-[var(--e-accent)]">
                    {c.name}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--e-ink2)]">
                    {c.desc}
                  </p>
                </div>

                <div className="relative mt-5 flex items-center justify-between text-[11.5px] text-[var(--e-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" />
                    {c.members} · {c.online} 在线
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--e-accent)] opacity-70 group-hover:opacity-100" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 探索发现 */}
      {discoverable.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-[var(--e-ink2)]">探索更多宇宙</h2>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="cursor-pointer text-[12.5px] font-medium text-[var(--e-accent)] hover:underline"
            >
              全部发现
            </button>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {discoverable.map((c) => (
              <div
                key={c.key}
                className="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--e-border)] bg-[var(--e-glass)] p-4 backdrop-blur-xl transition hover:bg-[var(--e-surface)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MistoAvatar
                    src={c.avatarUrl}
                    fallback={c.avatar}
                    bg={c.gradient}
                    alt={c.name}
                    className="h-10 w-10 rounded-[12px] text-[14px]"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-semibold text-[var(--e-ink)]">
                      {c.name}
                    </div>
                    <div className="truncate text-[11.5px] text-[var(--e-muted)]">
                      {c.members} 成员 · {c.desc}
                    </div>
                  </div>
                </div>
                <Button variant="soft" size="sm" onClick={() => void handleJoinAndEnter(c.key)}>
                  加入
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
