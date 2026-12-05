"use client";
/** 语音房视图：完整接入 @astro/sdk 信令 + rtcSig + TRTC/Agora/Zego 真实音频推拉流、多房切换与管理员控麦。 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  Headphones,
  LogOut,
  Mic,
  MicOff,
  Radio,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { pickAvatarColor, resolveUserProfiles } from "@/adapters/sdk/mistoSdkSync";
import { hasPermission } from "@/features/cosmos/permissions";
import {
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  channelsAtom,
  cosmosListAtom,
  cosmosMembersAtom,
  personaAtom,
  profileInfoAtom,
  rolesAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";
import { getRoomCredential } from "../vendor/roomCredential";
import { createVendorRoom, type VendorRoom } from "../vendor/createVendorRoom";

export function VoiceRoomView() {
  const { client, user } = useMistoSdk();
  const [activeChannelId, setActiveChannelId] = useAtom(activeChannelIdAtom);
  const channels = useAtomValue(channelsAtom);
  const cosmosList = useAtomValue(cosmosListAtom);
  const activeKey = useAtomValue(activeCosmosKeyAtom);
  const members = useAtomValue(cosmosMembersAtom);
  const persona = useAtomValue(personaAtom);
  const roles = useAtomValue(rolesAtom);
  const profile = useAtomValue(profileInfoAtom);
  const setToast = useSetAtom(toastAtom);

  const voiceChannels = channels.filter((c) => c.channelType === "voice");
  const activeVoiceChannel =
    voiceChannels.find((c) => c.id === activeChannelId) ?? voiceChannels[0] ?? null;
  const targetChId = activeVoiceChannel?.id || activeChannelId;
  const currentCosmos = cosmosList.find((c) => c.key === activeKey) ?? cosmosList[0];
  const canMuteOthers =
    persona === "owner" || hasPermission(persona, "manage_channels", roles);

  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [resolvedProfiles, setResolvedProfiles] = useState<
    Record<string, { nickname: string; avatar?: string }>
  >({});

  const [joinedChannelId, setJoinedChannelId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [rtcProvider, setRtcProvider] = useState<string | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [resumeAudioFn, setResumeAudioFn] = useState<(() => Promise<void>) | null>(null);

  const vendorRoomRef = useRef<VendorRoom | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const joinedIdRef = useRef<string | null>(null);

  const isJoinedCurrent = Boolean(targetChId && joinedChannelId === targetChId);

  const refreshRoster = useCallback(
    async (channelId: string) => {
      if (!client || !channelId) {
        setOnlineUserIds([]);
        return;
      }
      try {
        const res = await client.cmch.getOnlineUsers(channelId);
        const ids = res.userIds ?? [];
        setOnlineUserIds(ids);
        if (ids.length > 0) {
          const map = await resolveUserProfiles(client, ids);
          setResolvedProfiles(Object.fromEntries(map.entries()));
        }
      } catch {
        setOnlineUserIds([]);
      }
    },
    [client],
  );

  // 拉取当前语音频道在线名单，进房后每 8 秒刷新一次
  useEffect(() => {
    if (!targetChId) {
      setOnlineUserIds([]);
      return;
    }
    void refreshRoster(targetChId);
    if (!isJoinedCurrent) return;
    const timer = window.setInterval(() => {
      void refreshRoster(targetChId);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [targetChId, isJoinedCurrent, refreshRoster]);

  // 监听管理员强制闭麦推送 voice:muteOthers
  useEffect(() => {
    if (!client || !user) return;
    const handler = (evt: { channelId: string; userId: string; muted: boolean }) => {
      if (evt.channelId !== joinedIdRef.current) return;
      if (evt.userId === user.userId && evt.muted) {
        setPublishing(false);
        void vendorRoomRef.current?.setPublishing(false).catch(() => {});
        setToast("管理员已将你的麦克风静音");
      }
    };
    client.cmch.on("voice:muteOthers", handler);
    return () => {
      client.cmch.off("voice:muteOthers", handler);
    };
  }, [client, user, setToast]);

  const leaveVoiceRoom = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;

    const room = vendorRoomRef.current;
    vendorRoomRef.current = null;
    if (room) {
      await room.leave().catch(() => {});
    }

    const prevCh = joinedIdRef.current;
    joinedIdRef.current = null;
    setJoinedChannelId(null);
    setPublishing(false);
    setRtcProvider(null);
    setMediaNotice(null);
    setResumeAudioFn(null);

    if (client && prevCh) {
      await client.cmch.leaveChannel(prevCh).catch(() => {});
      void refreshRoster(prevCh);
    }
  }, [client, refreshRoster]);

  // 组件卸载时自动释放麦克风与房间连接
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      const room = vendorRoomRef.current;
      vendorRoomRef.current = null;
      if (room) void room.leave().catch(() => {});
      const prevCh = joinedIdRef.current;
      joinedIdRef.current = null;
      if (client && prevCh) void client.cmch.leaveChannel(prevCh).catch(() => {});
    };
  }, [client]);

  const joinVoiceRoom = async (channelId: string) => {
    if (!client || !user || !channelId || joining) return;
    if (joinedIdRef.current && joinedIdRef.current !== channelId) {
      await leaveVoiceRoom();
    }
    setJoining(true);
    setMediaNotice(null);
    setResumeAudioFn(null);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      await client.cmch.enterChannel(channelId);
      joinedIdRef.current = channelId;
      setJoinedChannelId(channelId);
      void refreshRoster(channelId);

      // 尝试拉取真实 RTC 媒体凭证并接入 TRTC/Agora/Zego 音频流
      try {
        const credential = await getRoomCredential(client.rtc, channelId, false, abort.signal);
        const mediaRoom = await createVendorRoom(
          credential,
          user.userId,
          {
            playbackBlocked: (resume) => setResumeAudioFn(() => resume),
            playbackFailed: () => setToast("远端音频播放受阻，请检查浏览器音频权限"),
            participantsChanged: () => void refreshRoster(channelId),
          },
          abort.signal,
        );
        vendorRoomRef.current = mediaRoom;
        setRtcProvider(credential.channelType.toUpperCase());
        setToast(`已进入语音房（${credential.channelType.toUpperCase()} 实时音频已连接）`);
      } catch (rtcErr) {
        const msg = rtcErr instanceof Error ? rtcErr.message : String(rtcErr);
        if (msg.includes("rtc_config") || msg.includes("current_channel") || msg.includes("9009010")) {
          setMediaNotice(
            "语音房信令已连接；当前应用后台尚未配置 rtc_config.current_channel（TRTC / Agora / Zego），后台配齐后即可实时出声连麦。",
          );
        } else {
          setMediaNotice(`信令已进入房间，但音频流未就绪：${msg}`);
        }
      }
    } catch (err) {
      setToast(err instanceof Error ? `进入语音房失败：${err.message}` : "进入语音房失败");
    } finally {
      setJoining(false);
    }
  };

  const toggleMicrophone = async () => {
    if (!client || !targetChId || !isJoinedCurrent) return;
    const next = !publishing;
    try {
      if (next) {
        await client.cmch.speak(targetChId);
      }
      if (vendorRoomRef.current) {
        await vendorRoomRef.current.setPublishing(next);
      }
      setPublishing(next);
      setToast(next ? "已开启麦克风发言" : "已静音麦克风");
    } catch (err) {
      setToast(err instanceof Error ? `麦克风切换失败：${err.message}` : "麦克风切换失败");
    }
  };

  const handleMuteParticipant = async (targetUserId: string, targetName: string) => {
    if (!client || !targetChId || !canMuteOthers) return;
    try {
      await client.cmch.muteOthers(targetChId, targetUserId, true);
      setToast(`已将 ${targetName} 静音`);
    } catch (err) {
      setToast(err instanceof Error ? `静音操作失败：${err.message}` : "静音操作失败");
    }
  };

  const participants = onlineUserIds
    .filter((id) => id !== user?.userId)
    .map((id) => {
      const m = members.find((item) => item.id === id);
      const prof = resolvedProfiles[id];
      const name = m?.name || prof?.nickname || id;
      return {
        id,
        name,
        role: m?.roleName || "在房成员",
        avatar: Array.from(name.trim())[0] || "M",
        avatarUrl: m?.avatarUrl || prof?.avatar,
        color: m?.color || pickAvatarColor(id),
        speaking: false,
        isMe: false,
      };
    });

  const speakers = isJoinedCurrent
    ? [
        {
          id: user?.userId || "me",
          name: `${user?.nickname || profile.name || "我"}（我）`,
          role: publishing ? "发言中" : "旁听中（静音）",
          avatar: Array.from((user?.nickname || profile.name || "我").trim())[0] || "我",
          avatarUrl: user?.avatar,
          color: "#5B5BF0",
          speaking: publishing,
          isMe: true,
        },
        ...participants,
      ]
    : participants;

  return (
    <section className="mx-auto w-full max-w-[1080px] space-y-4 px-5 py-7">
      {/* 多语音频道快速切换条 */}
      {voiceChannels.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {voiceChannels.map((vc) => {
            const active = vc.id === targetChId;
            const liveHere = vc.id === joinedChannelId;
            return (
              <button
                key={vc.id}
                type="button"
                onClick={() => {
                  setActiveChannelId(vc.id);
                  if (joinedChannelId && joinedChannelId !== vc.id) {
                    void joinVoiceRoom(vc.id);
                  }
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                  active
                    ? "border-[var(--e-accent)] bg-[var(--e-active)] text-[var(--e-accent)]"
                    : "border-[var(--e-border)] bg-[var(--e-glass)] text-[var(--e-ink2)] hover:bg-[var(--e-surface)]"
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                <span>{vc.name}</span>
                {liveHere && (
                  <span className="h-2 w-2 rounded-full bg-[var(--e-online)]" />
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-6 backdrop-blur-xl shadow-[var(--e-shadow)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--e-success-soft)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--e-success)]">
                <Radio className="h-3.5 w-3.5" />
                {isJoinedCurrent ? "已连接语音房" : "语音交流房"} · {speakers.length} 人在房
              </span>
              {rtcProvider && (
                <span className="rounded-full bg-[var(--e-active)] px-2 py-0.5 text-[11px] font-medium text-[var(--e-accent)]">
                  {rtcProvider} 实时音频
                </span>
              )}
            </div>
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--e-text)]">
              {activeVoiceChannel?.name ?? currentCosmos?.voiceTitle ?? "主题语音交流房"}
            </h1>
            {activeVoiceChannel?.description && (
              <p className="mt-1 text-[12.5px] text-[var(--e-text-3)]">
                {activeVoiceChannel.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isJoinedCurrent ? (
              <Button
                variant="primary"
                size="md"
                disabled={joining || !targetChId}
                onClick={() => targetChId && void joinVoiceRoom(targetChId)}
              >
                <Headphones className="h-4 w-4" />
                <span>{joining ? "正在进入…" : "进入语音房"}</span>
              </Button>
            ) : (
              <>
                <Button
                  variant={publishing ? "primary" : "soft"}
                  size="md"
                  onClick={() => void toggleMicrophone()}
                >
                  {publishing ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  <span>{publishing ? "麦克风：发言中" : "开麦发言"}</span>
                </Button>
                <Button variant="danger" size="md" onClick={() => void leaveVoiceRoom()}>
                  <LogOut className="h-4 w-4" />
                  <span>退出房间</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {resumeAudioFn && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[12px] border border-[var(--e-accent)]/30 bg-[var(--e-active)] px-4 py-2.5 text-[12.5px]">
            <span className="text-[var(--e-ink)]">浏览器拦截了自动播放，点击恢复远端语音声音。</span>
            <Button
              variant="primary"
              size="sm"
              onClick={async () => {
                await resumeAudioFn().catch(() => {});
                setResumeAudioFn(null);
              }}
            >
              <Volume2 className="h-3.5 w-3.5" />
              恢复声音
            </Button>
          </div>
        )}

        {mediaNotice && (
          <div className="mt-4 rounded-[12px] border border-[rgba(217,119,6,0.22)] bg-[rgba(217,119,6,0.08)] px-4 py-2.5 text-[12.5px] leading-relaxed text-[var(--e-ink2)]">
            {mediaNotice}
          </div>
        )}

        {speakers.length === 0 ? (
          <div className="mt-6 rounded-[16px] border border-dashed border-[var(--e-border)] bg-[var(--e-surface)]/60 py-14 text-center">
            <p className="text-[13.5px] font-medium text-[var(--e-ink2)]">当前房间还没有人在房</p>
            <p className="mt-1 text-[12px] text-[var(--e-muted)]">
              点击右上角「进入语音房」加入旁听或开麦发言。
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            {speakers.map((s) => (
              <div
                key={s.id}
                className="relative flex flex-col items-center rounded-[16px] border border-[var(--e-border)] bg-[var(--e-surface)] px-3 py-5 text-center"
              >
                <MistoAvatar
                  src={s.avatarUrl}
                  fallback={s.avatar}
                  bg={s.color}
                  alt={s.name}
                  className={`h-12 w-12 rounded-full text-[16px] transition-shadow ${
                    s.speaking ? "ring-4 ring-[var(--e-accent-soft)]" : ""
                  }`}
                />
                <div className="mt-2.5 max-w-full truncate text-[13.5px] font-semibold text-[var(--e-text)]">
                  {s.name}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[var(--e-text-3)]">{s.role}</div>

                {canMuteOthers && !s.isMe && isJoinedCurrent && (
                  <button
                    type="button"
                    onClick={() => void handleMuteParticipant(s.id, s.name)}
                    title={`将 ${s.name} 静音`}
                    className="mt-2.5 inline-flex cursor-pointer items-center gap-1 rounded-[7px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-2 py-0.5 text-[11px] text-[var(--e-text-2)] transition hover:border-[var(--e-danger)] hover:text-[var(--e-danger)]"
                  >
                    <VolumeX className="h-3 w-3" />
                    <span>闭麦</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
