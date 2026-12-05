"use client";
/** 冷启动 0 宇宙首页（晨雾启程空间）：呼吸光球 Hero + 3 张交错入场启程卡（邀请码直达 / 创建社群 / 1v1 好友私聊）+ 真实公开社群推荐。 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAtom, useSetAtom } from "jotai";
import {
  ArrowRight,
  Compass,
  Link2,
  MessageSquare,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import {
  activeCosmosKeyAtom,
  coldStartModeAtom,
  cosmosListAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";
import { activeSpaceTabAtom, drawerAtom } from "@/shared/state/appAtoms";
import { useI18n } from "@/shared/i18n";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";

interface ColdStartSpaceProps {
  onOpenCreate: () => void;
  onOpenDiscover: () => void;
}

export function ColdStartSpace({ onOpenCreate, onOpenDiscover }: ColdStartSpaceProps) {
  const router = useRouter();
  const { t } = useI18n();
  const { client } = useMistoSdk();
  const [cosmosList, setCosmosList] = useAtom(cosmosListAtom);
  const setActiveCosmosKey = useSetAtom(activeCosmosKeyAtom);
  const setColdStart = useSetAtom(coldStartModeAtom);
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setDrawer = useSetAtom(drawerAtom);
  const setToast = useSetAtom(toastAtom);

  const [inviteCode, setInviteCode] = useState("");
  const [joiningKey, setJoiningKey] = useState<string | null>(null);

  const recommended = cosmosList.filter((c) => !c.joined).slice(0, 6);

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteCode.trim();
    if (!cleaned) return;
    router.push(`/invite/?code=${encodeURIComponent(cleaned)}`);
  };

  const handleQuickJoin = async (key: string) => {
    const target = cosmosList.find((c) => c.key === key);
    setJoiningKey(key);
    try {
      if (client) {
        await client.cmty.join({ communityId: key });
      }
      setCosmosList((prev) =>
        prev.map((c) => (c.key === key ? { ...c, joined: true, members: c.members + 1 } : c)),
      );
      setActiveCosmosKey(key);
      setColdStart(false);
      setSpaceTab("brief");
      if (target) setToast(`已加入「${target.name}」`);
    } catch (err) {
      setToast(err instanceof Error ? `加入失败：${err.message}` : "加入社群失败");
    } finally {
      setJoiningKey(null);
    }
  };

  return (
    <section className="mx-auto flex w-full max-w-[1040px] flex-col gap-7 px-5 py-10 sm:px-8">
      {/* 居中呼吸星尘光球 Hero */}
      <div className="misto-enter flex flex-col items-center text-center">
        <div className="relative mb-4 flex h-16 w-16 items-center justify-center">
          <span className="misto-orb absolute inset-0 rounded-full opacity-95" />
          <Sparkles className="relative h-7 w-7 text-white" />
        </div>
        <h1 className="text-[26px] font-bold tracking-tight text-[var(--e-ink)] sm:text-[30px]">
          {t("cold_welcome_title")}
        </h1>
        <p className="mt-2 max-w-[540px] text-[13.5px] leading-relaxed text-[var(--e-muted)]">
          {t("cold_welcome_subtitle")}
        </p>
      </div>

      {/* 3 张交错入场启程卡片 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* 卡片 1：凭邀请码直达 */}
        <div
          className="misto-enter flex flex-col justify-between rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:border-[var(--e-accent)]/40"
          style={{ animationDelay: "50ms" }}
        >
          <div>
            <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--e-active)] text-[var(--e-accent)]">
              <Link2 className="h-5 w-5" />
            </span>
            <h2 className="text-[15.5px] font-bold text-[var(--e-ink)]">
              {t("cold_card_invite_title")}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--e-muted)]">
              {t("cold_card_invite_desc")}
            </p>
          </div>
          <form onSubmit={handleInviteSubmit} className="mt-4 flex items-center gap-1.5">
            <input
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder={t("hub_invite_placeholder")}
              className="h-9 min-w-0 flex-1 rounded-[10px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] px-3 text-[12.5px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
            />
            <Button type="submit" variant="primary" size="sm" className="h-9">
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </div>

        {/* 卡片 2：创建我的社群 */}
        <button
          type="button"
          onClick={onOpenCreate}
          style={{ animationDelay: "100ms" }}
          className="misto-enter group flex cursor-pointer flex-col justify-between rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 text-left backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-1 hover:border-[var(--e-accent)]/45 hover:shadow-lg"
        >
          <div>
            <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--e-success-soft)] text-[var(--e-success)]">
              <Plus className="h-5 w-5" />
            </span>
            <h2 className="text-[15.5px] font-bold text-[var(--e-ink)] group-hover:text-[var(--e-accent)]">
              {t("cold_card_create_title")}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--e-muted)]">
              {t("cold_card_create_desc")}
            </p>
          </div>
          <div className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--e-accent)]">
            <span>{t("switcher_create")}</span>
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </div>
        </button>

        {/* 卡片 3：1 对 1 好友私聊 */}
        <button
          type="button"
          onClick={() => setDrawer("messages")}
          style={{ animationDelay: "150ms" }}
          className="misto-enter group flex cursor-pointer flex-col justify-between rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-5 text-left backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-1 hover:border-[var(--e-accent)]/45 hover:shadow-lg"
        >
          <div>
            <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--e-subtle)] text-[var(--e-ink2)]">
              <MessageSquare className="h-5 w-5" />
            </span>
            <h2 className="text-[15.5px] font-bold text-[var(--e-ink)] group-hover:text-[var(--e-accent)]">
              {t("cold_card_dm_title")}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--e-muted)]">
              {t("cold_card_dm_desc")}
            </p>
          </div>
          <div className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--e-accent)]">
            <span>{t("brief_open_dm")}</span>
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
          </div>
        </button>
      </div>

      {/* 底部真实公开社群推荐 */}
      <div className="misto-enter space-y-3" style={{ animationDelay: "190ms" }}>
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[var(--e-accent)]" />
            <h2 className="text-[15px] font-bold text-[var(--e-ink)]">
              {t("cold_recommended_title")}
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onOpenDiscover}>
            {t("brief_view_all")}
          </Button>
        </div>

        {recommended.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-[var(--e-border)] bg-[var(--e-glass)] py-10 text-center text-[12.5px] text-[var(--e-muted)]">
            <Button variant="glass" size="sm" onClick={onOpenDiscover}>
              <Compass className="h-4 w-4" />
              <span>{t("switcher_discover")}</span>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((c) => (
              <div
                key={c.key}
                className="flex flex-col justify-between rounded-[18px] border border-[var(--e-border)] bg-[var(--e-glass)] p-4 backdrop-blur-xl shadow-[var(--e-shadow)] transition hover:-translate-y-0.5 hover:border-[var(--e-accent)]/40"
              >
                <div className="flex items-start gap-3">
                  <MistoAvatar
                    src={c.avatarUrl}
                    fallback={c.avatar}
                    bg={c.themeColor || c.gradient}
                    alt={c.name}
                    className="h-11 w-11 shrink-0 rounded-[13px] text-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-bold text-[var(--e-ink)]">
                      {c.name}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-[var(--e-muted)]">
                      {c.desc}
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 flex items-center justify-between border-t border-[var(--e-border)] pt-2.5">
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--e-muted)]">
                    <Users className="h-3.5 w-3.5" />
                    {t("brief_members_count", { count: c.members })}
                  </span>
                  <Button
                    variant="soft"
                    size="sm"
                    disabled={joiningKey === c.key}
                    onClick={() => void handleQuickJoin(c.key)}
                  >
                    {joiningKey === c.key ? t("common_loading") : t("hub_join_now")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
