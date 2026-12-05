"use client";
/** 网站首页（晨雾星图总控台）：收拢跨社群个人关系（1v1 私聊与好友申请）、我的社群卡片墙、邀请码直达与公开社群发现，带柔和渐入动效。 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  Link2,
  MessageSquare,
  Plus,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import {
  activeCosmosKeyAtom,
  activeDmPeerIdAtom,
  coldStartModeAtom,
  cosmosListAtom,
  dmPeersAtom,
  friendRequestsAtom,
  profileInfoAtom,
  toastAtom,
} from "../model/mistoStore";
import { activeSpaceTabAtom, drawerAtom } from "@/shared/state/appAtoms";
import { useI18n } from "@/shared/i18n";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";

function getGreeting(locale: string): string {
  const h = new Date().getHours();
  if (locale === "en") {
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  }
  if (locale === "ja") {
    if (h < 11) return "おはようございます";
    if (h < 18) return "こんにちは";
    return "こんばんは";
  }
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
  const router = useRouter();
  const { locale, t } = useI18n();
  const { client, user } = useMistoSdk();
  const [cosmosList, setCosmosList] = useAtom(cosmosListAtom);
  const [activeKey] = useAtom(activeCosmosKeyAtom);
  const [peers, setPeers] = useAtom(dmPeersAtom);
  const [friendRequests, setFriendRequests] = useAtom(friendRequestsAtom);
  const profile = useAtomValue(profileInfoAtom);
  const setColdStart = useSetAtom(coldStartModeAtom);
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setDrawer = useSetAtom(drawerAtom);
  const setActiveDmPeerId = useSetAtom(activeDmPeerIdAtom);
  const setToast = useSetAtom(toastAtom);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState("");

  const joined = cosmosList.filter((c) => c.joined);
  const discoverable = cosmosList.filter((c) => !c.joined).slice(0, 6);
  const displayName = user?.nickname || profile.name || "Misto";
  const unreadDmCount = peers.reduce((sum, p) => sum + p.unread, 0);
  const recentPeers = peers
    .slice()
    .sort((a, b) => b.unread - a.unread || Number(b.pinned) - Number(a.pinned))
    .slice(0, 6);

  async function handleJoinAndEnter(key: string) {
    const target = cosmosList.find((c) => c.key === key);
    if (client) {
      try {
        await client.cmty.join({ communityId: key });
      } catch (err) {
        setToast(err instanceof Error ? `加入失败：${err.message}` : "加入社群失败");
        return;
      }
    }
    setCosmosList((prev) =>
      prev.map((c) => (c.key === key ? { ...c, joined: true, members: c.members + 1 } : c)),
    );
    setColdStart(false);
    setSpaceTab("brief");
    onEnterCosmos(key);
    if (target) setToast(`已加入「${target.name}」`);
  }

  async function handleFriendReq(id: string, requesterId: string, name: string, approve: boolean) {
    if (client) {
      try {
        if (approve) {
          await client.contact.acceptFriendRequest(id);
        } else {
          await client.contact.rejectFriendRequest(id);
        }
      } catch (err) {
        setToast(err instanceof Error ? `操作失败：${err.message}` : "处理好友申请失败");
        return;
      }
    }
    setFriendRequests((prev) => prev.filter((r) => r.id !== id));
    if (approve) {
      setPeers((prev) =>
        prev.some((p) => p.id === requesterId)
          ? prev
          : [
              {
                id: requesterId,
                name,
                avatar: Array.from(name.trim())[0] || "友",
                color: "#5B5BF0",
                online: true,
                unread: 0,
                pinned: false,
                preview: "已成为好友，打个招呼吧",
                time: "刚刚",
                msgs: [],
              },
              ...prev,
            ],
      );
      setToast(`已同意 ${name} 的好友申请`);
    } else {
      setToast("已忽略该好友申请");
    }
  }

  function submitInviteJump(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = inviteCodeInput.trim();
    if (!cleaned) return;
    router.push(`/invite/?code=${encodeURIComponent(cleaned)}`);
  }

  return (
    <section className="mx-auto w-full max-w-[1180px] space-y-6 px-5 py-7 sm:px-8">
      {/* 1. 顶部晨雾星图 Hero */}
      <div className="misto-enter relative overflow-hidden rounded-[22px] border border-[var(--e-border)] bg-[var(--e-glass)] p-6 backdrop-blur-xl shadow-[var(--e-shadow)]">
        <div
          className="misto-drift pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full opacity-75 blur-2xl"
          style={{ background: "var(--e-aura-1)" }}
        />
        <div
          className="misto-drift pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full opacity-60 blur-2xl"
          style={{ background: "var(--e-aura-2)", animationDelay: "-6s" }}
        />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] px-3 py-1 text-[11.5px] font-medium text-[var(--e-ink2)]">
              <span className="misto-orb h-2 w-2 rounded-full" />
              <span>Misto · {t("brand_name")}</span>
            </div>
            <h1 className="text-[26px] font-bold tracking-tight text-[var(--e-ink)]">
              {getGreeting(locale)}，{displayName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[12px]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--e-subtle)] px-3 py-1 font-medium text-[var(--e-ink2)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--e-accent)]" />
                {t("hub_joined_count", { count: joined.length })}
              </span>
              <button
                type="button"
                onClick={() => setDrawer("messages")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--e-subtle)] px-3 py-1 font-medium text-[var(--e-ink2)] transition hover:bg-[var(--e-active)] hover:text-[var(--e-accent)]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[var(--e-accent)]" />
                {unreadDmCount > 0
                  ? t("brief_unread_count", { count: unreadDmCount })
                  : t("brief_all_read")}
              </button>
              {friendRequests.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(217,119,6,0.12)] px-3 py-1 font-medium text-[#b45309]">
                  <UserPlus className="h-3.5 w-3.5" />
                  {t("drawer_friend_requests", { count: friendRequests.length })}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="glass"
              size="md"
              onClick={() => setInviteOpen((v) => !v)}
            >
              <Link2 className="h-4 w-4" />
              <span>{t("hub_enter_invite_code")}</span>
            </Button>
            <Button variant="glass" size="md" onClick={onOpenDiscover}>
              <Compass className="h-4 w-4" />
              <span>{t("switcher_discover")}</span>
            </Button>
            <Button variant="primary" size="md" onClick={onOpenCreate}>
              <Plus className="h-4 w-4" />
              <span>{t("switcher_create")}</span>
            </Button>
          </div>
        </div>

        {/* 快捷邀请码直达条 */}
        {inviteOpen && (
          <form
            onSubmit={submitInviteJump}
            className="misto-enter relative mt-4 flex items-center gap-2 rounded-[12px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] p-1.5 pl-3.5"
          >
            <Link2 className="h-4 w-4 shrink-0 text-[var(--e-accent)]" />
            <input
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              autoFocus
              placeholder={t("hub_invite_placeholder")}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--e-ink)] outline-none"
            />
            <Button type="submit" variant="primary" size="sm">
              <span>{t("hub_go")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </form>
        )}
      </div>

      {/* 2. 主 Bento 网格：左 2/3 我的社群与发现 + 右 1/3 1v1 私聊与好友动态 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* 左侧：我的社群卡片墙 + 发现推荐 */}
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[15px] font-bold text-[var(--e-ink)]">
                {t("hub_my_communities")}
              </h2>
              <span className="text-[12px] tabular-nums text-[var(--e-muted)]">
                {joined.length}
              </span>
            </div>

            {joined.length === 0 ? (
              <div className="misto-enter rounded-[20px] border border-dashed border-[var(--e-border)] bg-[var(--e-glass)] p-10 text-center backdrop-blur-xl">
                <p className="text-[14px] font-semibold text-[var(--e-ink)]">
                  {t("hub_no_joined")}
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--e-muted)]">
                  {t("hub_no_joined_hint")}
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button variant="glass" size="sm" onClick={onOpenDiscover}>
                    {t("switcher_discover")}
                  </Button>
                  <Button variant="primary" size="sm" onClick={onOpenCreate}>
                    {t("switcher_create")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {joined.map((c, idx) => {
                  const isCurrent = c.key === activeKey;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => onEnterCosmos(c.key)}
                      style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
                      className={`misto-enter group flex cursor-pointer flex-col overflow-hidden rounded-[20px] border bg-[var(--e-glass)] text-left backdrop-blur-xl shadow-[var(--e-shadow)] transition duration-200 hover:-translate-y-1 hover:border-[var(--e-accent)]/45 hover:shadow-lg ${
                        isCurrent ? "border-[var(--e-accent)]/40" : "border-[var(--e-border)]"
                      }`}
                    >
                      <div
                        className="relative h-22 w-full overflow-hidden"
                        style={{ background: c.gradient }}
                      >
                        {c.bannerUrl && (
                          <img
                            src={c.bannerUrl}
                            alt={c.name}
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          {isCurrent && (
                            <span className="rounded-full bg-[var(--e-accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
                              {t("hub_current_badge")}
                            </span>
                          )}
                          {c.cat && (
                            <span className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                              {c.cat}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4 pt-0">
                        <div>
                          <div className="-mt-6 mb-2 flex items-end justify-between">
                            <MistoAvatar
                              src={c.avatarUrl}
                              fallback={c.avatar}
                              bg={c.themeColor || c.gradient}
                              alt={c.name}
                              className="h-12 w-12 rounded-[14px] text-base ring-3 ring-[var(--e-surface)] shadow-sm"
                            />
                            <ArrowUpRight className="h-4 w-4 text-[var(--e-muted)] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--e-accent)]" />
                          </div>
                          <h3 className="truncate text-[15px] font-bold text-[var(--e-ink)] transition group-hover:text-[var(--e-accent)]">
                            {c.name}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--e-muted)]">
                            {c.desc}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-[var(--e-border)] pt-2.5 text-[11px] text-[var(--e-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {t("brief_members_count", { count: c.members })}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[var(--e-success)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--e-online)]" />
                            {t("brief_online_count", { count: c.online || 1 })}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 发现更多公开社群 */}
          {discoverable.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[15px] font-bold text-[var(--e-ink)]">
                  {t("hub_discover_more")}
                </h2>
                <button
                  type="button"
                  onClick={onOpenDiscover}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-[12px] font-medium text-[var(--e-accent)] hover:underline"
                >
                  <span>{t("brief_view_all")}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {discoverable.map((c, idx) => (
                  <div
                    key={c.key}
                    style={{ animationDelay: `${Math.min(idx + 2, 8) * 45}ms` }}
                    className="misto-enter flex items-center justify-between gap-3 rounded-[16px] border border-[var(--e-border)] bg-[var(--e-glass)] p-3.5 backdrop-blur-xl transition hover:border-[var(--e-accent)]/35"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <MistoAvatar
                        src={c.avatarUrl}
                        fallback={c.avatar}
                        bg={c.themeColor || c.gradient}
                        alt={c.name}
                        className="h-10 w-10 shrink-0 rounded-[12px] text-sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-semibold text-[var(--e-ink)]">
                          {c.name}
                        </div>
                        <div className="truncate text-[11.5px] text-[var(--e-muted)]">
                          {c.members} · {c.desc}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => void handleJoinAndEnter(c.key)}
                    >
                      {t("hub_join_now")}
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* 右侧：1 对 1 私聊 & 好友申请（跨社群个人关系） */}
        <aside className="space-y-5">
          {friendRequests.length > 0 && (
            <div className="misto-enter rounded-[20px] border border-[rgba(217,119,6,0.25)] bg-[rgba(217,119,6,0.06)] p-4 backdrop-blur-xl">
              <div className="mb-2.5 flex items-center gap-1.5 text-[13px] font-bold text-[#b45309]">
                <UserPlus className="h-4 w-4" />
                <span>{t("drawer_friend_requests", { count: friendRequests.length })}</span>
              </div>
              <div className="space-y-2">
                {friendRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface)] p-3"
                  >
                    <div className="text-[13px] font-semibold text-[var(--e-ink)]">{req.name}</div>
                    <p className="mt-0.5 text-[11.5px] text-[var(--e-muted)]">{req.note}</p>
                    <div className="mt-2 flex justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleFriendReq(req.id, req.requesterId, req.name, false)}
                      >
                        {t("drawer_ignore")}
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void handleFriendReq(req.id, req.requesterId, req.name, true)}
                      >
                        {t("drawer_approve")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div
            className="misto-enter flex flex-col rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 backdrop-blur-xl shadow-[var(--e-shadow)]"
            style={{ animationDelay: "70ms" }}
          >
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--e-active)] text-[var(--e-accent)]">
                  <MessageSquare className="h-4 w-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[var(--e-ink)]">
                  {t("brief_dm_title")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawer("contacts")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] px-2 py-1 text-[11.5px] font-medium text-[var(--e-accent)] transition hover:bg-[var(--e-active)]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{t("drawer_contacts")}</span>
              </button>
            </div>

            {recentPeers.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--e-border)] bg-[var(--e-surface-soft)]/50 py-10 text-center">
                <p className="text-[12.5px] text-[var(--e-muted)]">
                  {t("drawer_no_conversations")}
                </p>
                <Button
                  variant="soft"
                  size="sm"
                  className="mt-3"
                  onClick={() => setDrawer("contacts")}
                >
                  {t("drawer_add_friend")}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentPeers.map((peer) => (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => {
                      setActiveDmPeerId(peer.id);
                      setDrawer("messages");
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-[13px] border border-[var(--e-border)] bg-[var(--e-surface)] px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-[var(--e-accent)]/40 hover:shadow-xs"
                  >
                    <div className="relative shrink-0">
                      <MistoAvatar
                        src={peer.avatarUrl}
                        fallback={peer.avatar}
                        bg={peer.color}
                        alt={peer.name}
                        className="h-9 w-9 rounded-full text-[12px]"
                      />
                      {peer.online && (
                        <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--e-surface)] bg-[var(--e-online)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold text-[var(--e-ink)]">
                          {peer.name}
                        </span>
                        <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--e-muted)]">
                          {peer.time}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[var(--e-muted)]">
                        {peer.preview}
                      </p>
                    </div>
                    {peer.unread > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[var(--e-accent)] px-1 text-[10px] font-semibold text-white">
                        {peer.unread}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setDrawer("messages")}
              className="mt-3.5 inline-flex cursor-pointer items-center justify-end gap-0.5 border-t border-[var(--e-border)] pt-3 text-[12px] font-medium text-[var(--e-accent)] hover:underline"
            >
              <span>{t("brief_open_dm")}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
