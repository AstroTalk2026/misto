"use client";
/** 壳体级语音房会话上下文：切换标签/频道/社群时保持语音房连接与 RTC 音轨不中断。 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSetAtom } from "jotai";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { resolveUserProfiles } from "@/adapters/sdk/mistoSdkSync";
import { toastAtom } from "@/features/cosmos/model/mistoStore";
import { getRoomCredential } from "../vendor/roomCredential";
import { createVendorRoom, type VendorRoom } from "../vendor/createVendorRoom";

export interface JoinedVoiceRoom {
  channelId: string;
  channelName: string;
  cosmosKey: string;
  cosmosName: string;
  description?: string;
}

interface VoiceRoomContextValue {
  joinedRoom: JoinedVoiceRoom | null;
  joining: boolean;
  publishing: boolean;
  rtcProvider: string | null;
  mediaNotice: string | null;
  resumeAudioFn: (() => Promise<void>) | null;
  joinedOnlineUserIds: string[];
  joinedProfiles: Record<string, { nickname: string; avatar?: string }>;
  joinRoom: (target: JoinedVoiceRoom) => Promise<void>;
  leaveRoom: () => Promise<void>;
  toggleMicrophone: () => Promise<void>;
  muteParticipant: (targetUserId: string, targetName: string) => Promise<void>;
  resumeAudio: () => Promise<void>;
  refreshJoinedRoster: () => Promise<void>;
}

const VoiceRoomContext = createContext<VoiceRoomContextValue | null>(null);

export function VoiceRoomProvider({ children }: { children: ReactNode }) {
  const { client, user } = useMistoSdk();
  const setToast = useSetAtom(toastAtom);

  const [joinedRoom, setJoinedRoom] = useState<JoinedVoiceRoom | null>(null);
  const [joining, setJoining] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [rtcProvider, setRtcProvider] = useState<string | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [resumeAudioFn, setResumeAudioFn] = useState<(() => Promise<void>) | null>(null);
  const [joinedOnlineUserIds, setJoinedOnlineUserIds] = useState<string[]>([]);
  const [joinedProfiles, setJoinedProfiles] = useState<
    Record<string, { nickname: string; avatar?: string }>
  >({});

  const vendorRoomRef = useRef<VendorRoom | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const joinedRoomRef = useRef<JoinedVoiceRoom | null>(null);
  const joinEpochRef = useRef(0);
  const clientRef = useRef(client);
  clientRef.current = client;

  const fetchRoster = useCallback(
    async (channelId: string) => {
      const c = clientRef.current;
      if (!c || !channelId) return;
      try {
        const res = await c.cmch.getOnlineUsers(channelId);
        const ids = res.userIds ?? [];
        if (joinedRoomRef.current?.channelId !== channelId) return;
        setJoinedOnlineUserIds(ids);
        if (ids.length > 0) {
          const map = await resolveUserProfiles(c, ids);
          if (joinedRoomRef.current?.channelId !== channelId) return;
          setJoinedProfiles(Object.fromEntries(map.entries()));
        }
      } catch {
        /* 轮询失败时保留上一帧在线名单 */
      }
    },
    [],
  );

  const refreshJoinedRoster = useCallback(async () => {
    const chId = joinedRoomRef.current?.channelId;
    if (chId) {
      await fetchRoster(chId);
    }
  }, [fetchRoster]);

  // 进房后每 8 秒刷新一次在房成员，确保浮窗与语音房视图人数实时同步
  useEffect(() => {
    if (!joinedRoom?.channelId) return;
    const chId = joinedRoom.channelId;
    void fetchRoster(chId);
    const timer = window.setInterval(() => {
      void fetchRoster(chId);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [joinedRoom?.channelId, fetchRoster]);

  // 全局监听管理员强制闭麦推送 voice:muteOthers（即使已切去其他页面也生效）
  useEffect(() => {
    if (!client || !user) return;
    const handler = (evt: { channelId: string; userId: string; muted: boolean }) => {
      if (evt.channelId !== joinedRoomRef.current?.channelId) return;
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

  const leaveRoom = useCallback(async () => {
    joinEpochRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;

    const prevCh = joinedRoomRef.current?.channelId ?? null;
    joinedRoomRef.current = null;
    setJoinedRoom(null);
    setJoining(false);
    setPublishing(false);
    setRtcProvider(null);
    setMediaNotice(null);
    setResumeAudioFn(null);
    setJoinedOnlineUserIds([]);

    const room = vendorRoomRef.current;
    vendorRoomRef.current = null;
    if (room) {
      await room.leave().catch(() => {});
    }

    const c = clientRef.current;
    if (c && prevCh) {
      await c.cmch.leaveChannel(prevCh).catch(() => {});
    }
  }, []);

  // 退出登录时自动离开语音房
  useEffect(() => {
    if (!user && joinedRoomRef.current) {
      void leaveRoom();
    }
  }, [user, leaveRoom]);

  // 壳体卸载（离开应用/关闭标签页）时释放麦克风与信令房间
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      const room = vendorRoomRef.current;
      vendorRoomRef.current = null;
      if (room) void room.leave().catch(() => {});
      const prevCh = joinedRoomRef.current?.channelId ?? null;
      joinedRoomRef.current = null;
      const c = clientRef.current;
      if (c && prevCh) void c.cmch.leaveChannel(prevCh).catch(() => {});
    };
  }, []);

  const joinRoom = useCallback(
    async (target: JoinedVoiceRoom) => {
      const c = clientRef.current;
      if (!c || !user || !target.channelId || joining) return;
      if (joinedRoomRef.current?.channelId === target.channelId) return;
      if (joinedRoomRef.current) {
        await leaveRoom();
      }
      const epoch = ++joinEpochRef.current;
      setJoining(true);
      setMediaNotice(null);
      setResumeAudioFn(null);

      const abort = new AbortController();
      abortRef.current = abort;

      try {
        await c.cmch.enterChannel(target.channelId);
        if (abort.signal.aborted || joinEpochRef.current !== epoch) {
          void c.cmch.leaveChannel(target.channelId).catch(() => {});
          return;
        }
        joinedRoomRef.current = target;
        setJoinedRoom(target);
        void fetchRoster(target.channelId);

        try {
          const credential = await getRoomCredential(
            c.rtc,
            target.channelId,
            false,
            abort.signal,
          );
          if (abort.signal.aborted || joinEpochRef.current !== epoch) return;
          const mediaRoom = await createVendorRoom(
            credential,
            user.userId,
            {
              playbackBlocked: (resume) => setResumeAudioFn(() => resume),
              playbackFailed: () => setToast("远端音频播放受阻，请检查浏览器音频权限"),
              participantsChanged: () => void fetchRoster(target.channelId),
            },
            abort.signal,
          );
          if (abort.signal.aborted || joinEpochRef.current !== epoch) {
            void mediaRoom.leave().catch(() => {});
            return;
          }
          vendorRoomRef.current = mediaRoom;
          setRtcProvider(credential.channelType.toUpperCase());
          setToast(`已进入语音房（${credential.channelType.toUpperCase()} 实时音频已连接）`);
        } catch (rtcErr) {
          if (abort.signal.aborted || joinEpochRef.current !== epoch) return;
          const msg = rtcErr instanceof Error ? rtcErr.message : String(rtcErr);
          if (
            msg.includes("rtc_config") ||
            msg.includes("current_channel") ||
            msg.includes("9009010")
          ) {
            setMediaNotice(
              "语音房信令已连接；当前应用后台尚未配置 rtc_config.current_channel（TRTC / Agora / Zego），后台配齐后即可实时出声连麦。",
            );
          } else {
            setMediaNotice(`信令已进入房间，但音频流未就绪：${msg}`);
          }
        }
      } catch (err) {
        if (abort.signal.aborted || joinEpochRef.current !== epoch) return;
        setToast(err instanceof Error ? `进入语音房失败：${err.message}` : "进入语音房失败");
      } finally {
        if (joinEpochRef.current === epoch) {
          setJoining(false);
        }
      }
    },
    [user, joining, leaveRoom, fetchRoster, setToast],
  );

  const toggleMicrophone = useCallback(async () => {
    const c = clientRef.current;
    const chId = joinedRoomRef.current?.channelId;
    if (!c || !chId) return;
    const next = !publishing;
    try {
      if (next) {
        await c.cmch.speak(chId);
      }
      if (vendorRoomRef.current) {
        await vendorRoomRef.current.setPublishing(next);
      }
      setPublishing(next);
      setToast(next ? "已开启麦克风发言" : "已静音麦克风");
    } catch (err) {
      setToast(err instanceof Error ? `麦克风切换失败：${err.message}` : "麦克风切换失败");
    }
  }, [publishing, setToast]);

  const muteParticipant = useCallback(
    async (targetUserId: string, targetName: string) => {
      const c = clientRef.current;
      const chId = joinedRoomRef.current?.channelId;
      if (!c || !chId) return;
      try {
        await c.cmch.muteOthers(chId, targetUserId, true);
        setToast(`已将 ${targetName} 静音`);
      } catch (err) {
        setToast(err instanceof Error ? `静音操作失败：${err.message}` : "静音操作失败");
      }
    },
    [setToast],
  );

  const resumeAudio = useCallback(async () => {
    if (!resumeAudioFn) return;
    await resumeAudioFn().catch(() => {});
    setResumeAudioFn(null);
  }, [resumeAudioFn]);

  const value = useMemo<VoiceRoomContextValue>(
    () => ({
      joinedRoom,
      joining,
      publishing,
      rtcProvider,
      mediaNotice,
      resumeAudioFn,
      joinedOnlineUserIds,
      joinedProfiles,
      joinRoom,
      leaveRoom,
      toggleMicrophone,
      muteParticipant,
      resumeAudio,
      refreshJoinedRoster,
    }),
    [
      joinedRoom,
      joining,
      publishing,
      rtcProvider,
      mediaNotice,
      resumeAudioFn,
      joinedOnlineUserIds,
      joinedProfiles,
      joinRoom,
      leaveRoom,
      toggleMicrophone,
      muteParticipant,
      resumeAudio,
      refreshJoinedRoster,
    ],
  );

  return <VoiceRoomContext.Provider value={value}>{children}</VoiceRoomContext.Provider>;
}

export function useVoiceRoom() {
  const ctx = useContext(VoiceRoomContext);
  if (!ctx) {
    throw new Error("useVoiceRoom must be used within VoiceRoomProvider");
  }
  return ctx;
}
