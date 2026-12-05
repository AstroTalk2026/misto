"use client";
/** 1 对 1 实时音视频通话组件：接入 @astro/sdk RTC 信令 + TRTC（trtc-sdk-v5）真实推拉流，支持接听/拒绝/挂断/静音/开关摄像头。 */
import { useEffect, useRef, useState } from "react";
import { useAtom, useSetAtom } from "jotai";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { activeCallAtom, toastAtom } from "@/features/cosmos/model/mistoStore";
import { getRoomCredential } from "../vendor/roomCredential";
import { createVendorRoom, type VendorRoom } from "../vendor/createVendorRoom";

export function ActiveCallOverlay() {
  const { client, user } = useMistoSdk();
  const [activeCall, setActiveCall] = useAtom(activeCallAtom);
  const setToast = useSetAtom(toastAtom);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mediaState, setMediaState] = useState<"idle" | "connecting" | "live" | "fallback">("idle");
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [resumeAudioFn, setResumeAudioFn] = useState<(() => Promise<void>) | null>(null);
  const [remoteVideoReady, setRemoteVideoReady] = useState(false);

  const roomRef = useRef<VendorRoom | null>(null);
  const localVideoRef = useRef<HTMLDivElement | null>(null);
  const remoteVideoRef = useRef<HTMLDivElement | null>(null);

  const isVideo = activeCall?.kind === "视频";
  const isConnected = activeCall?.status === "connected";
  const callId = activeCall?.callId;
  const peerId = activeCall?.peerId;

  // 通话进入 connected 状态后自动接入 TRTC 音视频流
  useEffect(() => {
    if (!isConnected || !client || !user || !callId) return;
    const abort = new AbortController();
    let disposed = false;

    setMediaState("connecting");
    setMediaNotice(null);
    setResumeAudioFn(null);
    setRemoteVideoReady(false);

    void (async () => {
      try {
        const credential = await getRoomCredential(
          client.rtc,
          callId,
          isVideo,
          abort.signal,
          "TRTC",
        );
        const mediaRoom = await createVendorRoom(
          credential,
          user.userId,
          {
            playbackBlocked: (resume) => setResumeAudioFn(() => resume),
            playbackFailed: () => setToast("远端音频播放受阻，请点击恢复声音"),
            participantsChanged: () => {},
          },
          abort.signal,
          {
            peerId: peerId || "",
            video: isVideo,
            localView: localVideoRef.current,
            remoteView: remoteVideoRef.current,
            remoteTrack: (kind, available) => {
              if (kind === "video") setRemoteVideoReady(available);
            },
            onError: () => {
              if (!disposed) setToast("TRTC 通话连接波动，请检查网络或设备权限");
            },
          },
        );
        if (disposed) {
          await mediaRoom.leave().catch(() => {});
          return;
        }
        roomRef.current = mediaRoom;
        await mediaRoom.setPublishing(true).catch(() => {});
        setMicOn(true);
        if (isVideo) {
          await mediaRoom.setCamera?.(true).catch(() => {});
          setCamOn(true);
        }
        setMediaState("live");
      } catch (err) {
        if (abort.signal.aborted || disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        setMediaState("fallback");
        if (msg.includes("rtc_config") || msg.includes("current_channel") || msg.includes("9009010")) {
          setMediaNotice("信令已接通；后台配置 rtc_config.current_channel=TRTC 后即可实时出声/出画");
        } else {
          setMediaNotice(`TRTC 媒体未就绪：${msg}`);
        }
      }
    })();

    return () => {
      disposed = true;
      abort.abort();
      const r = roomRef.current;
      roomRef.current = null;
      if (r) void r.leave().catch(() => {});
      setMediaState("idle");
      setMediaNotice(null);
      setResumeAudioFn(null);
      setRemoteVideoReady(false);
    };
  }, [isConnected, client, user, callId, peerId, isVideo, setToast]);

  if (!activeCall) return null;

  const isIncomingRinging =
    activeCall.direction === "incoming" && activeCall.status === "ringing";

  const handleHangup = async () => {
    const r = roomRef.current;
    roomRef.current = null;
    if (r) await r.leave().catch(() => {});

    if (client && activeCall.callId) {
      try {
        if (isIncomingRinging) {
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
  };

  const handleToggleMic = async () => {
    const next = !micOn;
    try {
      await roomRef.current?.setPublishing(next);
      setMicOn(next);
    } catch (err) {
      setToast(err instanceof Error ? `麦克风切换失败：${err.message}` : "麦克风切换失败");
    }
  };

  const handleToggleCam = async () => {
    const next = !camOn;
    try {
      await roomRef.current?.setCamera?.(next);
      setCamOn(next);
    } catch (err) {
      setToast(err instanceof Error ? `摄像头切换失败：${err.message}` : "摄像头切换失败");
    }
  };

  return (
    <div className="relative z-20 shrink-0 border-b border-[var(--e-border)] bg-[var(--e-success-soft)] px-5 py-2 text-[12.5px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--e-online)]" />
          <span className="truncate font-medium text-[var(--e-ink)]">
            {isIncomingRinging
              ? `收到来自 ${activeCall.peerName} 的 1 对 1 ${activeCall.kind}通话邀请…`
              : activeCall.status === "ringing"
                ? `正在呼叫 ${activeCall.peerName}（${activeCall.kind}通话）…`
                : `正在与 ${activeCall.peerName} 进行 1 对 1 ${activeCall.kind}通话`}
          </span>
          {mediaState === "live" && (
            <span className="rounded-full bg-[var(--e-surface)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--e-success)]">
              TRTC 已连接
            </span>
          )}
          {mediaState === "connecting" && (
            <span className="text-[11px] text-[var(--e-muted)]">正在连接 TRTC…</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {resumeAudioFn && (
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
          )}
          {isConnected && (
            <>
              <Button variant={micOn ? "glass" : "soft"} size="sm" onClick={() => void handleToggleMic()}>
                {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                <span>{micOn ? "静音" : "开麦"}</span>
              </Button>
              {isVideo && (
                <Button variant={camOn ? "glass" : "soft"} size="sm" onClick={() => void handleToggleCam()}>
                  {camOn ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                  <span>{camOn ? "关摄像头" : "开摄像头"}</span>
                </Button>
              )}
            </>
          )}
          {isIncomingRinging && (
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
          <Button variant="danger" size="sm" onClick={() => void handleHangup()}>
            <PhoneOff className="h-3.5 w-3.5" />
            {isIncomingRinging ? "拒绝" : "挂断"}
          </Button>
        </div>
      </div>

      {mediaNotice && (
        <div className="mt-1.5 text-[11.5px] text-[var(--e-ink2)]">{mediaNotice}</div>
      )}

      {/* 1v1 视频画面预览区（TRTC localView / remoteView） */}
      {isConnected && isVideo && (
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <div className="relative h-36 w-56 overflow-hidden rounded-[12px] border border-[var(--e-border)] bg-slate-900">
            <div ref={remoteVideoRef} className="h-full w-full" />
            {!remoteVideoReady && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11.5px] text-white/75">
                等待 {activeCall.peerName} 视频画面…
              </div>
            )}
          </div>
          <div className="relative h-36 w-48 overflow-hidden rounded-[12px] border border-[var(--e-border)] bg-slate-900">
            <div ref={localVideoRef} className="h-full w-full" />
            <span className="pointer-events-none absolute bottom-1.5 left-2 rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-white">
              我
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
