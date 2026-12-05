"use client";
/** 今日宇宙简报：完全基于当前宇宙的真实频道、干货与私聊数据动态汇总。 */
import { useAtomValue, useSetAtom } from "jotai";
import { ChevronRight, Link2, Mic } from "lucide-react";
import {
  activeCosmosKeyAtom,
  channelsAtom,
  cosmosListAtom,
  dmPeersAtom,
  forumPostsAtom,
  toastAtom,
} from "../model/mistoStore";
import { activeSpaceTabAtom, drawerAtom } from "@/shared/state/appAtoms";
import { useMistoT } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { featureFlags } from "@/shared/config/features";

export function CosmosBriefView({ onOpenInvite }: { onOpenInvite?: () => void }) {
  const t = useMistoT();
  const cosmosList = useAtomValue(cosmosListAtom);
  const activeKey = useAtomValue(activeCosmosKeyAtom);
  const channels = useAtomValue(channelsAtom);
  const posts = useAtomValue(forumPostsAtom);
  const peers = useAtomValue(dmPeersAtom);
  const setTab = useSetAtom(activeSpaceTabAtom);
  const setDrawer = useSetAtom(drawerAtom);
  const setToast = useSetAtom(toastAtom);

  const current = cosmosList.find((c) => c.key === activeKey) ?? cosmosList[0];
  if (!current) return null;

  const latestPost = posts[0] ?? null;
  const unreadDmCount = peers.reduce((sum, p) => sum + p.unread, 0);
  const latestPeer = peers.find((p) => p.unread > 0) ?? peers[0] ?? null;

  const notify = (msg: string) => {
    setToast(msg);
  };

  return (
    <section className="mx-auto w-full max-w-[1120px] space-y-6 overflow-y-auto px-5 py-7 sm:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex items-start gap-4">
          <MistoAvatar
            src={current.avatarUrl}
            fallback={current.avatar}
            bg={current.gradient}
            alt={current.name}
            className="h-14 w-14 rounded-[16px] text-lg shadow-sm"
          />
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] px-3 py-0.5 text-xs font-medium">
              <span className="misto-orb h-2 w-2 rounded-full" />
              <span>{current.cat || "宇宙动态概览"}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">{current.name}</h1>
            <p className="text-[13px] text-[var(--e-muted)]">{current.desc}</p>
          </div>
        </div>
        <Button
          variant="glass"
          onClick={() => {
            if (onOpenInvite) {
              onOpenInvite();
            } else {
              void navigator.clipboard?.writeText(`${window.location.origin}/?cosmos=${current.key}`);
              notify(`已复制「${current.name}」邀请链接`);
            }
          }}
        >
          <Link2 size={14} />
          <span>{t.brief.inviteFriends}</span>
        </Button>
      </div>

      {featureFlags.enablePublicVoice && (
        <div
          onClick={() => setTab("voice")}
          className="flex cursor-pointer flex-col justify-between gap-4 rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-0.5 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--e-success-soft)] text-[var(--e-online)]">
              <Mic size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--e-online)]">{t.brief.voiceChannel}</div>
              <div className="mt-0.5 truncate text-base font-semibold">{current.voiceTitle}</div>
              <div className="mt-1 truncate text-xs text-[var(--e-muted)]">
                {t.brief.voiceHint}
              </div>
            </div>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--e-online)] px-4 text-xs font-semibold text-white">
            {t.brief.enterVoice}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article
          onClick={() => setTab("forum")}
          className="flex cursor-pointer flex-col justify-between gap-3 rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-0.5"
        >
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-[var(--e-muted)]">
              <span className="font-medium text-[var(--e-accent)]">{t.brief.forumTitle}</span>
              <span>{t.brief.postsCount(posts.length)}</span>
            </div>
            <h3 className="text-[15px] font-semibold leading-snug">
              {latestPost ? latestPost.title : t.brief.noPosts}
            </h3>
            <p className="line-clamp-2 text-xs leading-relaxed text-[var(--e-ink2)]">
              {latestPost ? latestPost.aiSummary : t.brief.noPostsHint}
            </p>
          </div>
          <div className="flex justify-between border-t border-[var(--e-border)] pt-2 text-xs text-[var(--e-muted)]">
            <span>{latestPost ? latestPost.time : "—"}</span>
            <span className="inline-flex items-center gap-0.5 text-[var(--e-accent)]">
              <span>{t.brief.enterForum}</span>
              <ChevronRight size={13} />
            </span>
          </div>
        </article>

        <article
          onClick={() => setTab("channel")}
          className="flex cursor-pointer flex-col justify-between gap-3 rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-0.5"
        >
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-[var(--e-muted)]">
              <span className="font-medium text-[var(--e-accent)]">交流频道</span>
              <span>{channels.length} 个频道</span>
            </div>
            <h3 className="text-[15px] font-semibold leading-snug">
              {channels[0] ? `# ${channels[0].name}` : "暂无频道"}
            </h3>
            <p className="line-clamp-2 text-xs leading-relaxed text-[var(--e-ink2)]">
              {channels.length > 0
                ? `当前宇宙共有 ${channels.length} 个可用频道，${current.members} 位成员。`
                : "管理员可在管理面板中创建首个交流频道。"}
            </p>
          </div>
          <div className="flex justify-between border-t border-[var(--e-border)] pt-2 text-xs text-[var(--e-muted)]">
            <span>{current.online} 人在线</span>
            <span className="inline-flex items-center gap-0.5 text-[var(--e-accent)]">
              <span>进频道</span>
              <ChevronRight size={13} />
            </span>
          </div>
        </article>

        <article
          onClick={() => setDrawer("messages")}
          className="flex cursor-pointer flex-col justify-between gap-3 rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-0.5"
        >
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-[var(--e-muted)]">
              <span className="font-medium text-[var(--e-accent)]">1 对 1 私聊</span>
              <span>{unreadDmCount > 0 ? `${unreadDmCount} 条未读` : `${peers.length} 位好友`}</span>
            </div>
            <h3 className="text-[15px] font-semibold leading-snug">
              {latestPeer ? latestPeer.name : "暂无私聊会话"}
            </h3>
            <p className="line-clamp-2 text-xs leading-relaxed text-[var(--e-ink2)]">
              {latestPeer ? latestPeer.preview : "在右上角「联系人」中添加好友即可开始 1 对 1 私聊。"}
            </p>
          </div>
          <div className="flex justify-between border-t border-[var(--e-border)] pt-2 text-xs text-[var(--e-muted)]">
            <span>{latestPeer ? latestPeer.time : "右上角抽屉"}</span>
            <span className="inline-flex items-center gap-0.5 text-[var(--e-accent)]">
              <span>打开私聊</span>
              <ChevronRight size={13} />
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
