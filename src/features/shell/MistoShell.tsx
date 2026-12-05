"use client";
/** Misto · 雾语社（晨雾语社）纯顶部极简主壳体，串联全部宇宙工作区与右侧抽屉。 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  Bell,
  MessageSquare,
  Phone,
  PhoneOff,
  Settings2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  activeSpaceTabAtom,
  drawerAtom,
  localeAtom,
  type SpaceTab,
} from "@/shared/state/appAtoms";
import { featureFlags } from "@/shared/config/features";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { bridgeSubmitReport } from "@/adapters/sdk/mistoBridge";
import { useMistoSdkSync } from "@/adapters/sdk/mistoSdkSync";
import { hasPermission } from "@/features/cosmos/permissions";
import {
  activeCallAtom,
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  blockedUsersAtom,
  channelsAtom,
  coldStartModeAtom,
  cosmosListAtom,
  dmPeersAtom,
  joinRequestsAtom,
  personaAtom,
  profileInfoAtom,
  rolesAtom,
  sdkSyncingAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";
import { CosmosSwitcher } from "@/features/cosmos/components/CosmosSwitcher";
import { CosmosInviteDialog } from "@/features/cosmos/components/CosmosInviteDialog";
import { CosmosHubView } from "@/features/cosmos/components/CosmosHubView";
import { CosmosBriefView } from "@/features/cosmos/components/CosmosBriefView";
import { ChannelWorkspace } from "@/features/cosmos/components/ChannelWorkspace";
import { CosmosManageModal, type ManageTab } from "@/features/cosmos/components/CosmosManageModal";
import { ForumWorkspace } from "@/features/forum/components/ForumWorkspace";
import { VoiceRoomView } from "@/features/voice/components/VoiceRoomView";
import { FloatingVoiceDock } from "@/features/voice/components/FloatingVoiceDock";
import { VoiceRoomProvider, useVoiceRoom } from "@/features/voice/model/VoiceRoomProvider";
import { ColdStartSpace } from "@/features/ai/components/ColdStartSpace";
import { FloatingAiOrb } from "@/features/ai/components/FloatingAiOrb";
import { ReportDialog } from "@/features/safety/ReportDialog";
import { SettingsDrawer } from "./SettingsDrawer";
import { MistoShellSkeleton } from "./MistoShellSkeleton";

const NAV_LABELS = {
  zh: { brief: "简报", channel: "频道", forum: "干货", voice: "语音房" },
  en: { brief: "Brief", channel: "Channels", forum: "Posts", voice: "Voice" },
  ja: { brief: "ダイジェスト", channel: "チャンネル", forum: "ナレッジ", voice: "音声" },
} as const;

export function MistoShell() {
  return (
    <VoiceRoomProvider>
      <MistoShellInner />
    </VoiceRoomProvider>
  );
}

function MistoShellInner() {
  useMistoSdkSync();
  const router = useRouter();
  const { client, user, restoring } = useMistoSdk();
  const { joinedRoom } = useVoiceRoom();
  const [spaceTab, setSpaceTab] = useAtom(activeSpaceTabAtom);
  const locale = useAtomValue(localeAtom);
  const setDrawer = useSetAtom(drawerAtom);

  const persona = useAtomValue(personaAtom);
  const roles = useAtomValue(rolesAtom);
  const channels = useAtomValue(channelsAtom);
  const cosmosList = useAtomValue(cosmosListAtom);
  const sdkSyncing = useAtomValue(sdkSyncingAtom);
  const [coldStart, setColdStart] = useAtom(coldStartModeAtom);
  const [activeCosmosKey, setActiveCosmosKey] = useAtom(activeCosmosKeyAtom);
  const [activeChannelId, setActiveChannelId] = useAtom(activeChannelIdAtom);
  const peers = useAtomValue(dmPeersAtom);
  const joinRequests = useAtomValue(joinRequestsAtom);
  const profile = useAtomValue(profileInfoAtom);
  const [activeCall, setActiveCall] = useAtom(activeCallAtom);
  const setBlockedUsers = useSetAtom(blockedUsersAtom);
  const [toast, setToast] = useAtom(toastAtom);

  const [hubOpen, setHubOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<ManageTab>("general");
  const [reportTarget, setReportTarget] = useState<string | null>(null);

  const openDiscoverRef = useRef<() => void>(() => {});
  const openCreateRef = useRef<() => void>(() => {});
  const deepLinkCosmosRef = useRef<string>("");

  // 支持从邀请页跳回时通过 ?cosmos=<id> 直达目标社群
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const targetCosmos = params.get("cosmos")?.trim() || "";
    if (targetCosmos) {
      deepLinkCosmosRef.current = targetCosmos;
      setActiveCosmosKey(targetCosmos);
      setColdStart(false);
      setHubOpen(false);
      params.delete("cosmos");
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }
  }, [setActiveCosmosKey, setColdStart]);

  useEffect(() => {
    const pending = deepLinkCosmosRef.current;
    if (!pending || cosmosList.length === 0) return;
    if (cosmosList.some((c) => c.key === pending)) {
      setActiveCosmosKey(pending);
      deepLinkCosmosRef.current = "";
    }
  }, [cosmosList, setActiveCosmosKey]);

  useEffect(() => {
    if (!restoring && !user) {
      router.replace("/login");
    }
  }, [restoring, user, router]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timer);
  }, [toast, setToast]);

  const canManageAny =
    persona === "owner" ||
    hasPermission(persona, "manage_channels", roles) ||
    hasPermission(persona, "manage_posts", roles) ||
    hasPermission(persona, "manage_roles", roles) ||
    hasPermission(persona, "approve_join", roles);

  const canApproveJoin = hasPermission(persona, "approve_join", roles);
  const totalUnreadDm = peers.reduce((sum, p) => sum + p.unread, 0);

  const labels = NAV_LABELS[locale];
  const tabs: readonly { key: SpaceTab; label: string }[] = [
    { key: "brief", label: labels.brief },
    { key: "channel", label: labels.channel },
    { key: "forum", label: labels.forum },
    ...(featureFlags.enablePublicVoice ? [{ key: "voice" as const, label: labels.voice }] : []),
  ];

  function openManage(tab: ManageTab = "general") {
    setManageTab(tab);
    setManageOpen(true);
  }

  function returnToVoiceRoom(cosmosKey: string, channelId: string) {
    if (cosmosKey) setActiveCosmosKey(cosmosKey);
    if (channelId) setActiveChannelId(channelId);
    setColdStart(false);
    setHubOpen(false);
    setSpaceTab("voice");
  }

  const isViewingJoinedVoiceRoom = Boolean(
    joinedRoom &&
      !hubOpen &&
      !coldStart &&
      spaceTab === "voice" &&
      activeCosmosKey === joinedRoom.cosmosKey &&
      (activeChannelId === joinedRoom.channelId ||
        !channels.some((c) => c.channelType === "voice" && c.id === activeChannelId)),
  );

  async function handleReportSubmit(reason: string, alsoBlock: boolean) {
    const target = reportTarget ?? "目标内容";
    const cleanName = target.replace(/^私聊对象：/, "").replace(/ 的.*$/, "").trim();
    const matchedPeer = peers.find((p) => p.name === cleanName || p.id === cleanName);

    try {
      await bridgeSubmitReport(
        client,
        target,
        reason,
        alsoBlock ? "同时屏蔽对方" : "",
        matchedPeer?.id,
      );
      if (alsoBlock && cleanName) {
        if (client && matchedPeer?.id) {
          await client.contact.blockContact(matchedPeer.id);
        }
        const userId = matchedPeer?.id || cleanName;
        setBlockedUsers((prev) =>
          prev.some((b) => b.userId === userId) ? prev : [...prev, { userId, name: cleanName }],
        );
      }
      setToast(`已提交举报（${reason}）${alsoBlock ? "，并已屏蔽对方" : ""}`);
    } catch (err) {
      setToast(err instanceof Error ? `举报提交失败：${err.message}` : "举报提交失败");
    }
  }

  const currentCosmos =
    cosmosList.find((c) => c.key === activeCosmosKey) ?? cosmosList.find((c) => c.joined) ?? null;

  // 刷新恢复登录态或首次同步社群列表时展示完整壳体骨架图，消除闪烁与白屏
  if (restoring || (Boolean(user) && sdkSyncing && cosmosList.length === 0)) {
    return <MistoShellSkeleton />;
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-[var(--e-bg)] text-[var(--e-ink)]">
      {/* 晨雾双柔光晕 */}
      <div
        className="pointer-events-none absolute -top-24 right-8 h-[560px] w-[560px] rounded-full opacity-90 blur-2xl"
        style={{ background: "var(--e-aura-1)" }}
      />
      <div
        className="pointer-events-none absolute -bottom-28 left-1/5 h-[500px] w-[500px] rounded-full opacity-85 blur-2xl"
        style={{ background: "var(--e-aura-2)" }}
      />

      {/* 纯顶部极简导航（无左侧主轨，1280~2560px 全分辨率居中对称） */}
      <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--e-border)] bg-[var(--e-glass)] px-4 backdrop-blur-xl sm:px-6 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setHubOpen((v) => !v)}
            title="查看我的社群列表"
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-[10px] px-1.5 py-1 transition hover:bg-[var(--e-hover)]"
          >
            <span className="misto-orb h-7 w-7 shrink-0 rounded-full" />
            <span className="hidden shrink-0 text-[15px] font-semibold tracking-tight sm:inline">
              雾语社
            </span>
          </button>
          <span className="hidden opacity-20 sm:inline shrink-0">/</span>
          <CosmosSwitcher
            onOpenDiscoverRef={openDiscoverRef}
            onOpenCreateRef={openCreateRef}
          />
          {!coldStart && !hubOpen && currentCosmos && (
            <Button variant="glass" size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">邀请</span>
            </Button>
          )}
          {!coldStart && !hubOpen && canManageAny && (
            <Button variant="glass" size="sm" onClick={() => openManage("general")}>
              <Settings2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">管理</span>
            </Button>
          )}
        </div>

        {!coldStart && !hubOpen ? (
          <nav className="flex items-center justify-self-center gap-1 rounded-full bg-[var(--e-subtle)] p-1">
            {tabs.map((t) => {
              const active = spaceTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setHubOpen(false);
                    setSpaceTab(t.key);
                  }}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs transition sm:px-3.5 ${
                    active
                      ? "bg-[var(--e-surface)] font-semibold text-[var(--e-ink)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
                      : "text-[var(--e-muted)] hover:text-[var(--e-ink)]"
                  }`}
                >
                  <span>{t.label}</span>
                  {t.key === "voice" && joinedRoom && (
                    <span
                      className="relative flex h-2 w-2"
                      title={`正在语音房：${joinedRoom.channelName}`}
                    >
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--e-online)] opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--e-online)]" />
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <div />
        )}

        <div className="flex items-center justify-self-end gap-1">
          <button
            type="button"
            onClick={() => setDrawer("messages")}
            aria-label="1 对 1 私聊"
            className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--e-ink2)] hover:bg-[var(--e-hover)]"
          >
            <MessageSquare size={17} strokeWidth={1.9} />
            {totalUnreadDm > 0 && (
              <span className="absolute top-1 right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--e-accent)] px-1 text-[10px] font-semibold text-white">
                {totalUnreadDm}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDrawer("contacts")}
            aria-label="联系人"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--e-ink2)] hover:bg-[var(--e-hover)]"
          >
            <Users size={17} strokeWidth={1.9} />
          </button>

          <button
            type="button"
            onClick={() => setDrawer("notifications")}
            aria-label="通知"
            className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--e-ink2)] hover:bg-[var(--e-hover)]"
          >
            <Bell size={17} strokeWidth={1.9} />
            {canApproveJoin && joinRequests.length > 0 && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[var(--e-danger)]" />
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => setDrawer("settings")}
              className="ml-1 flex h-9 cursor-pointer items-center gap-2 rounded-full bg-[var(--e-subtle)] pr-2.5 pl-1 hover:bg-[var(--e-hover)]"
            >
              <MistoAvatar
                src={user.avatar}
                fallback={Array.from(user.nickname.trim())[0] || "M"}
                alt={user.nickname}
                className="h-7 w-7 rounded-full text-xs"
              />
              <span className="hidden max-w-[96px] truncate text-xs font-medium sm:inline">
                {user.nickname}
              </span>
            </button>
          ) : (
            <div className="ml-1 flex items-center gap-1.5">
              <Link
                href="/login"
                className="inline-flex h-8 items-center rounded-[9px] bg-[var(--e-accent)] px-3 text-xs font-medium text-[var(--e-accent-fg)] transition hover:brightness-105"
              >
                {restoring ? "恢复中…" : "登录"}
              </Link>
              <button
                type="button"
                onClick={() => setDrawer("settings")}
                aria-label="个人与偏好设置"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--e-subtle)] text-xs font-semibold hover:bg-[var(--e-hover)]"
              >
                {profile.name.slice(0, 1) || "M"}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* 1v1 实时通话条 */}
      {activeCall && (
        <div className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b border-[var(--e-border)] bg-[var(--e-success-soft)] px-5 py-2 text-[12.5px]">
          <span className="font-medium text-[var(--e-ink)]">
            {activeCall.direction === "incoming" && activeCall.status === "ringing"
              ? `收到来自 ${activeCall.peerName} 的 1 对 1 ${activeCall.kind}通话邀请…`
              : `正在与 ${activeCall.peerName} 进行 1 对 1 ${activeCall.kind}通话…`}
          </span>
          <div className="flex items-center gap-2">
            {activeCall.direction === "incoming" && activeCall.status === "ringing" && (
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  if (client && activeCall.callId) {
                    try {
                      await client.rtc.accept(activeCall.callId);
                    } catch (err) {
                      setToast(err instanceof Error ? `接听失败：${err.message}` : "接听失败");
                      return;
                    }
                  }
                  setActiveCall((prev) => (prev ? { ...prev, status: "connected" } : null));
                }}
              >
                <Phone className="h-3.5 w-3.5" />
                接听
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                if (client && activeCall.callId) {
                  try {
                    if (activeCall.direction === "incoming" && activeCall.status === "ringing") {
                      await client.rtc.reject(activeCall.callId);
                    } else if (activeCall.direction === "outgoing" && activeCall.status === "ringing") {
                      await client.rtc.cancel(activeCall.callId);
                    } else {
                      await client.rtc.hangup(activeCall.callId);
                    }
                  } catch {
                    /* 对端已挂断时静默清理本地通话条 */
                  }
                }
                setActiveCall(null);
                setToast("通话已结束");
              }}
            >
              <PhoneOff className="h-3.5 w-3.5" />
              {activeCall.direction === "incoming" && activeCall.status === "ringing" ? "拒绝" : "挂断"}
            </Button>
          </div>
        </div>
      )}

      {/* 主工作区 */}
      <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto">
        {hubOpen ? (
          <CosmosHubView
            onOpenCreate={() => openCreateRef.current()}
            onOpenDiscover={() => openDiscoverRef.current()}
            onEnterCosmos={(key) => {
              setActiveCosmosKey(key);
              setColdStart(false);
              setHubOpen(false);
              setSpaceTab("channel");
            }}
          />
        ) : coldStart ? (
          <ColdStartSpace
            onOpenCreate={() => openCreateRef.current()}
            onOpenDiscover={() => openDiscoverRef.current()}
          />
        ) : spaceTab === "brief" ? (
          <CosmosBriefView />
        ) : spaceTab === "channel" ? (
          <ChannelWorkspace
            onOpenReport={(t) => setReportTarget(t)}
            onOpenAi={(prefill) =>
              setToast(prefill ? `已向雾语 AI 发送：${prefill}` : "可按 ⌘K 或点右下角光球唤起雾语 AI")
            }
            onOpenManageChannels={() => openManage("channels")}
          />
        ) : spaceTab === "forum" ? (
          <ForumWorkspace
            onOpenManagePosts={() => openManage("posts")}
            onReportPost={(title) => setReportTarget(`干货帖：${title}`)}
          />
        ) : (
          <VoiceRoomView onReturnToVoice={returnToVoiceRoom} />
        )}
      </main>

      <FloatingVoiceDock
        visible={Boolean(joinedRoom && !isViewingJoinedVoiceRoom)}
        onReturnToVoice={returnToVoiceRoom}
      />

      <FloatingAiOrb />

      <CosmosInviteDialog
        open={inviteOpen}
        cosmos={currentCosmos}
        onClose={() => setInviteOpen(false)}
      />

      <CosmosManageModal
        open={manageOpen}
        initialTab={manageTab}
        onClose={() => setManageOpen(false)}
      />

      <SettingsDrawer onOpenReport={(t) => setReportTarget(t)} />

      <ReportDialog
        open={Boolean(reportTarget)}
        target={reportTarget ?? ""}
        onClose={() => setReportTarget(null)}
        onSubmitted={(reason, blocked) => {
          void handleReportSubmit(reason, blocked);
        }}
      />

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
