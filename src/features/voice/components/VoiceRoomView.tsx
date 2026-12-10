"use client";
/** 语音房视图：消费壳体级 VoiceRoomProvider 持久会话，切走页面不掉线，支持多房切换与管理员控麦。 */
import { useCallback, useEffect, useState } from "react";
import { useAtom, useAtomValue } from "jotai";
import {
  ArrowUpRight,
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
import { useMistoT } from "@/shared/i18n/messages";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { pickAvatarColor, resolveUserProfiles } from "@/adapters/sdk/mistoSdkSync";
import { hasPermission, resolveCommunityRoleName } from "@/features/cosmos/permissions";
import {
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  channelsAtom,
  cosmosListAtom,
  cosmosMembersAtom,
  personaAtom,
  profileInfoAtom,
  rolesAtom,
} from "@/features/cosmos/model/mistoStore";
import { useVoiceRoom } from "../model/VoiceRoomProvider";

interface VoiceRoomViewProps {
  onReturnToVoice?: (cosmosKey: string, channelId: string) => void;
  /** 当前社群没有语音频道时，引导有管理权限的用户去「频道与分组」创建。 */
  onManageChannels?: () => void;
}

export function VoiceRoomView({ onReturnToVoice, onManageChannels }: VoiceRoomViewProps) {
  const t = useMistoT();
  const { client, user } = useMistoSdk();
  const [activeChannelId, setActiveChannelId] = useAtom(activeChannelIdAtom);
  const channels = useAtomValue(channelsAtom);
  const cosmosList = useAtomValue(cosmosListAtom);
  const activeKey = useAtomValue(activeCosmosKeyAtom);
  const members = useAtomValue(cosmosMembersAtom);
  const persona = useAtomValue(personaAtom);
  const roles = useAtomValue(rolesAtom);
  const profile = useAtomValue(profileInfoAtom);

  const {
    joinedRoom,
    joining,
    publishing,
    rtcProvider,
    mediaNotice,
    resumeAudioFn,
    joinedOnlineUserIds,
    joinedProfiles,
    speakingLevels,
    audioInputs,
    selectedMicId,
    mutedUserIds,
    joinRoom,
    leaveRoom,
    toggleMicrophone,
    selectMicrophone,
    muteParticipant,
    resumeAudio,
  } = useVoiceRoom();

  const voiceChannels = channels.filter((c) => c.channelType === "voice");
  const activeVoiceChannel =
    voiceChannels.find((c) => c.id === activeChannelId) ??
    (joinedRoom ? voiceChannels.find((c) => c.id === joinedRoom.channelId) : undefined) ??
    voiceChannels[0] ??
    null;
  // 只在真正的语音频道上进房/开麦；绝不回退到当前文字频道，
  // 否则会对文字频道调服务端仅限 VOICE 的 cmch.speak 并报「频道类型无效」。
  const targetChId = activeVoiceChannel?.id ?? null;
  const currentCosmos = cosmosList.find((c) => c.key === activeKey) ?? cosmosList[0];
  const canMuteOthers =
    persona === "owner" || hasPermission(persona, "manage_channels", roles);
  const canManageChannels =
    persona === "owner" || hasPermission(persona, "manage_channels", roles);

  const isJoinedCurrent = Boolean(targetChId && joinedRoom?.channelId === targetChId);
  const isJoinedElsewhere = Boolean(joinedRoom && joinedRoom.channelId !== targetChId);

  // 浏览未加入的语音频道时单独拉取该频道在线名单
  const [previewOnlineIds, setPreviewOnlineIds] = useState<string[]>([]);
  const [previewProfiles, setPreviewProfiles] = useState<
    Record<string, { nickname: string; avatar?: string }>
  >({});

  const fetchPreviewRoster = useCallback(
    async (channelId: string) => {
      if (!client || !channelId) {
        setPreviewOnlineIds([]);
        return;
      }
      try {
        const res = await client.cmch.getOnlineUsers(channelId);
        const ids = res.userIds ?? [];
        setPreviewOnlineIds(ids);
        if (ids.length > 0) {
          const map = await resolveUserProfiles(client, ids);
          setPreviewProfiles(Object.fromEntries(map.entries()));
        }
      } catch {
        setPreviewOnlineIds([]);
      }
    },
    [client],
  );

  useEffect(() => {
    if (!targetChId || isJoinedCurrent) return;
    void fetchPreviewRoster(targetChId);
  }, [targetChId, isJoinedCurrent, fetchPreviewRoster]);

  const handleJoinTarget = (channelId: string) => {
    // 双重保险：只允许加入当前社群的语音频道，文字频道直接忽略。
    const ch = voiceChannels.find((c) => c.id === channelId);
    if (!ch) return;
    void joinRoom({
      channelId,
      channelName: ch.name,
      cosmosKey: activeKey,
      cosmosName: currentCosmos?.name ?? "当前社群",
      description: ch.description,
    });
  };

  const onlineUserIds = isJoinedCurrent ? joinedOnlineUserIds : previewOnlineIds;
  const resolvedProfiles = isJoinedCurrent ? joinedProfiles : previewProfiles;

  const myUserId = user?.userId || "me";
  const isMeActivelySpeaking =
    isJoinedCurrent && publishing && (speakingLevels[myUserId] ?? 0) >= 6;
  const meMember = members.find((item) => item.id === user?.userId);
  const myCommunityRole = resolveCommunityRoleName(
    roles,
    meMember?.roleCode ?? persona,
    meMember?.roleName,
  );

  const participants = onlineUserIds
    .filter((id) => id !== user?.userId)
    .map((id) => {
      const m = members.find((item) => item.id === id);
      const prof = resolvedProfiles[id];
      const name = m?.name || prof?.nickname || id;
      const volume = speakingLevels[id] ?? 0;
      return {
        id,
        name,
        role: resolveCommunityRoleName(roles, m?.roleCode, m?.roleName),
        avatar: Array.from(name.trim())[0] || "M",
        avatarUrl: m?.avatarUrl || prof?.avatar,
        color: m?.color || pickAvatarColor(id),
        speaking: isJoinedCurrent && volume >= 6,
        volume,
        isMe: false,
      };
    });

  const speakers = isJoinedCurrent
    ? [
        {
          id: myUserId,
          name: user?.nickname || profile.name || "我",
          role: myCommunityRole,
          avatar: Array.from((user?.nickname || profile.name || "我").trim())[0] || "我",
          avatarUrl: user?.avatar,
          color: "#5B5BF0",
          speaking: isMeActivelySpeaking,
          volume: speakingLevels[myUserId] ?? 0,
          isMe: true,
        },
        ...participants,
      ]
    : participants;

  const joinedElsewhereNotice =
    isJoinedElsewhere && joinedRoom ? (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--e-success)]/25 bg-[var(--e-success-soft)] px-4 py-2.5 text-[12.5px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--e-online)]" />
          <span className="truncate font-medium text-[var(--e-ink)]">
            你当前正在「{joinedRoom.cosmosName} · {joinedRoom.channelName}」语音房中
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onReturnToVoice && (
            <Button
              variant="glass"
              size="sm"
              onClick={() => onReturnToVoice(joinedRoom.cosmosKey, joinedRoom.channelId)}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span>{t.voice.returnToRoom}</span>
            </Button>
          )}
          <Button variant="danger" size="sm" onClick={() => void leaveRoom()}>
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.voice.leaveRoom}</span>
          </Button>
        </div>
      </div>
    ) : null;

  if (voiceChannels.length === 0) {
    return (
      <section className="mx-auto w-full max-w-[1080px] space-y-4 px-3.5 py-4 sm:px-5 sm:py-7">
        {joinedElsewhereNotice}
        <div className="rounded-[20px] border border-dashed border-[var(--e-border-strong)] bg-[var(--e-glass)] px-6 py-12 text-center backdrop-blur-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--e-active)] text-[var(--e-accent)]">
            <Mic className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-[16px] font-bold text-[var(--e-text)]">
            {t.voice.noChannelTitle}
          </h2>
          <p className="mx-auto mt-1.5 max-w-[460px] text-[12.5px] leading-relaxed text-[var(--e-text-3)]">
            {t.voice.noChannelHint}
          </p>
          {canManageChannels && onManageChannels && (
            <Button variant="primary" size="md" className="mt-4" onClick={onManageChannels}>
              <Mic className="h-4 w-4" />
              <span>{t.voice.createChannel}</span>
            </Button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[1080px] space-y-4 px-3.5 py-4 sm:px-5 sm:py-7">
      {joinedElsewhereNotice}

      {/* 多语音频道快速切换条 */}
      {voiceChannels.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {voiceChannels.map((vc) => {
            const active = vc.id === targetChId;
            const liveHere = vc.id === joinedRoom?.channelId;
            return (
              <button
                key={vc.id}
                type="button"
                onClick={() => {
                  setActiveChannelId(vc.id);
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

      <div className="rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-4 sm:p-6 backdrop-blur-xl shadow-[var(--e-shadow)]">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 w-full md:flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--e-success-soft)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--e-success)]">
                <Radio className="h-3.5 w-3.5" />
                {isJoinedCurrent ? t.voice.connected : t.voice.roomTitle} ·{" "}
                {t.voice.inRoomCount(speakers.length)}
              </span>
              {isJoinedCurrent && rtcProvider && (
                <span className="rounded-full bg-[var(--e-active)] px-2 py-0.5 text-[11px] font-medium text-[var(--e-accent)]">
                  {rtcProvider}
                </span>
              )}
              {isJoinedCurrent && (
                <span className="text-[11px] text-[var(--e-muted)]">
                  {t.voice.floatingHint}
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

          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:shrink-0 md:justify-end">
            {!isJoinedCurrent ? (
              <Button
                variant="primary"
                size="md"
                disabled={joining || !targetChId}
                onClick={() => targetChId && handleJoinTarget(targetChId)}
              >
                <Headphones className="h-4 w-4" />
                <span>
                  {joining
                    ? t.voice.entering
                    : isJoinedElsewhere
                      ? t.voice.switchRoom
                      : t.voice.enterRoom}
                </span>
              </Button>
            ) : (
              <>
                {audioInputs.length > 0 && (
                  <select
                    aria-label="选择麦克风"
                    value={selectedMicId}
                    onChange={(e) => void selectMicrophone(e.target.value)}
                    className="h-9 min-w-[140px] flex-1 truncate rounded-[10px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] pl-3 text-[12px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)] sm:max-w-[200px] sm:flex-none"
                  >
                    <option value="">默认麦克风</option>
                    {audioInputs.map((mic) => (
                      <option key={mic.deviceId} value={mic.deviceId}>
                        {mic.label}
                      </option>
                    ))}
                  </select>
                )}
                <div className="relative inline-flex">
                  {isMeActivelySpeaking && (
                    <>
                      <span className="misto-voice-ripple pointer-events-none absolute inset-0 rounded-[10px] border-2 border-[var(--e-online)]" />
                      <span className="misto-voice-ripple-delay pointer-events-none absolute inset-0 rounded-[10px] border-2 border-[var(--e-online)]" />
                    </>
                  )}
                  <Button
                    variant={publishing ? "primary" : "soft"}
                    size="md"
                    onClick={() => void toggleMicrophone()}
                    className="relative z-10"
                  >
                    {publishing ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    <span>{publishing ? t.voice.micOn : t.voice.openMic}</span>
                  </Button>
                </div>
                <Button variant="danger" size="md" onClick={() => void leaveRoom()}>
                  <LogOut className="h-4 w-4" />
                  <span>{t.voice.leaveRoom}</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {isJoinedCurrent && resumeAudioFn && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[12px] border border-[var(--e-accent)]/30 bg-[var(--e-active)] px-4 py-2.5 text-[12.5px]">
            <span className="text-[var(--e-ink)]">浏览器拦截了自动播放，点击恢复远端语音声音。</span>
            <Button variant="primary" size="sm" onClick={() => void resumeAudio()}>
              <Volume2 className="h-3.5 w-3.5" />
              恢复声音
            </Button>
          </div>
        )}

        {mediaNotice && (
          <div className="mt-4 rounded-[12px] border border-[rgba(239,68,68,0.28)] bg-[var(--e-danger-soft)] px-4 py-2.5 text-[12.5px] leading-relaxed text-[var(--e-danger)]">
            {mediaNotice}
          </div>
        )}

        {speakers.length === 0 ? (
          <div className="mt-6 rounded-[16px] border border-dashed border-[var(--e-border)] bg-[var(--e-surface)]/60 py-14 text-center">
            <p className="text-[13.5px] font-medium text-[var(--e-ink2)]">{t.voice.emptyRoom}</p>
            <p className="mt-1 text-[12px] text-[var(--e-muted)]">{t.voice.emptyRoomHint}</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {speakers.map((s) => {
              const isMutedByAdmin = Boolean(mutedUserIds[s.id]);
              const isMuted = s.isMe ? !publishing : isMutedByAdmin;
              const barWeights = [0.42, 0.78, 1, 0.72, 0.48];
              const levelNorm = Math.min(1, Math.max(0, (s.volume ?? 0) / 45));

              return (
                <div
                  key={s.id}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-[20px] border bg-[var(--e-surface)] transition-all duration-200 ${
                    s.speaking
                      ? "border-[var(--e-online)]/60 shadow-[0_10px_28px_-10px_rgba(16,185,129,0.32)]"
                      : "border-[var(--e-border)] shadow-[0_4px_16px_-6px_rgba(20,22,31,0.06)] hover:border-[var(--e-border-strong)]"
                  }`}
                >
                  {/* 顶部成员主题色柔光氛围层 */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-90 transition-opacity duration-300"
                    style={{
                      background: s.speaking
                        ? "radial-gradient(85% 110% at 50% 0%, rgba(16,185,129,0.22) 0%, rgba(16,185,129,0.05) 55%, transparent 100%)"
                        : `radial-gradient(85% 110% at 50% 0%, ${s.color}22 0%, ${s.color}08 55%, transparent 100%)`,
                    }}
                  />

                  {/* 顶部角标行：左身份胶囊 + 右实时语音状态 */}
                  <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3.5">
                    <span className="inline-flex max-w-[55%] items-center truncate rounded-full border border-[var(--e-border)] bg-[var(--e-glass)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--e-ink2)] backdrop-blur-md">
                      {s.role}
                    </span>

                    {s.speaking ? (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--e-success-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--e-online)]">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--e-online)]" />
                        <span>正在说话</span>
                      </span>
                    ) : isMuted ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--e-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--e-muted)]">
                        <MicOff className="h-3 w-3" />
                        <span>{s.isMe ? "已静音" : "已闭麦"}</span>
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--e-active)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--e-accent)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--e-online)]" />
                        <span>{s.isMe ? "已开麦" : "在房中"}</span>
                      </span>
                    )}
                  </div>

                  {/* 中央主体：大头像 + 声纹扩散 + 名称 + 实时音量条 */}
                  <div className="relative z-10 flex flex-col items-center px-4 pt-4 pb-4 text-center">
                    <div className="relative flex h-16 w-16 items-center justify-center">
                      {s.speaking && (
                        <>
                          <span className="misto-voice-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--e-online)]" />
                          <span className="misto-voice-ripple-delay pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--e-online)]" />
                        </>
                      )}
                      <MistoAvatar
                        src={s.avatarUrl}
                        fallback={s.avatar}
                        bg={s.color}
                        alt={s.name}
                        className={`relative z-10 h-16 w-16 rounded-full text-[20px] shadow-sm transition-shadow ${
                          s.speaking
                            ? "ring-2 ring-[var(--e-online)] ring-offset-2 ring-offset-[var(--e-surface)]"
                            : "ring-2 ring-white/80 dark:ring-white/10"
                        }`}
                      />
                      {/* 头像右下角麦克风状态角标 */}
                      <span
                        className={`absolute -right-0.5 -bottom-0.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--e-surface)] text-white shadow-xs ${
                          s.speaking
                            ? "bg-[var(--e-online)]"
                            : isMuted
                              ? "bg-[var(--e-muted)]"
                              : "bg-[var(--e-accent)]"
                        }`}
                      >
                        {isMuted ? <MicOff className="h-2.5 w-2.5" /> : <Mic className="h-2.5 w-2.5" />}
                      </span>
                    </div>

                    <div className="mt-3 flex max-w-full items-center justify-center gap-1.5">
                      <span className="truncate text-[14.5px] font-semibold tracking-tight text-[var(--e-text)]">
                        {s.name}
                      </span>
                      {s.isMe && (
                        <span className="shrink-0 rounded-[6px] bg-[var(--e-active)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--e-accent)]">
                          我
                        </span>
                      )}
                    </div>

                    {/* 5 段实时声波律动条 */}
                    <div
                      className="mt-2.5 flex h-4 items-center justify-center gap-1"
                      aria-hidden="true"
                    >
                      {barWeights.map((weight, idx) => {
                        const heightPx = s.speaking
                          ? Math.round(5 + levelNorm * weight * 11)
                          : 4;
                        return (
                          <span
                            key={idx}
                            style={{ height: `${heightPx}px` }}
                            className={`w-1 rounded-full transition-all duration-150 ${
                              s.speaking
                                ? "bg-[var(--e-online)]"
                                : isMuted
                                  ? "bg-[var(--e-border-strong)]"
                                  : "bg-[var(--e-accent)]/35"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* 统一底部操作/状态栏，保证所有卡片高度一致、层次饱满 */}
                  <div className="relative z-10 flex items-center justify-between border-t border-[var(--e-border)] bg-[var(--e-subtle)]/55 px-4 py-2.5 text-[11.5px]">
                    <span className="text-[var(--e-muted)]">
                      {s.speaking
                        ? "实时音频传输中"
                        : isMuted
                          ? s.isMe
                            ? "当前为旁听模式"
                            : "已被管理员静音"
                          : "语音已连通"}
                    </span>

                    {s.isMe && isJoinedCurrent ? (
                      <button
                        type="button"
                        onClick={() => void toggleMicrophone()}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-[8px] border px-2.5 py-1 text-[11.5px] font-medium transition ${
                          publishing
                            ? "border-[var(--e-border-strong)] bg-[var(--e-surface)] text-[var(--e-ink2)] hover:border-[var(--e-danger)] hover:text-[var(--e-danger)]"
                            : "border-[var(--e-accent)]/30 bg-[var(--e-active)] text-[var(--e-accent)] hover:border-[var(--e-accent)]"
                        }`}
                      >
                        {publishing ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                        <span>{publishing ? "静音" : "开麦"}</span>
                      </button>
                    ) : canMuteOthers && !s.isMe && isJoinedCurrent ? (
                      <button
                        type="button"
                        onClick={() => void muteParticipant(s.id, s.name, !isMutedByAdmin)}
                        title={isMutedByAdmin ? `为 ${s.name} 解除静音` : `将 ${s.name} 静音`}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-[8px] border px-2.5 py-1 text-[11.5px] font-medium transition ${
                          isMutedByAdmin
                            ? "border-[var(--e-online)]/40 bg-[var(--e-success-soft)] text-[var(--e-online)] hover:border-[var(--e-online)]"
                            : "border-[var(--e-border-strong)] bg-[var(--e-surface)] text-[var(--e-ink2)] hover:border-[var(--e-danger)] hover:text-[var(--e-danger)]"
                        }`}
                      >
                        {isMutedByAdmin ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                        <span>{isMutedByAdmin ? "解麦" : "闭麦"}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--e-online)]">
                        <Headphones className="h-3 w-3" />
                        <span>在线</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
