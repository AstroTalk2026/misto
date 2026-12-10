import type { IMClient } from "@astro/sdk/browser";

export type VoiceCredential = Pick<Awaited<ReturnType<IMClient["rtc"]["rtcSig"]>>, "channelType" | "roomId" | "sdkAppId" | "userSig"> & { privateMapKey?: string };
export interface VendorRoom {
  setPublishing(on: boolean, deviceId?: string): Promise<void>;
  setInputDevice?(deviceId: string): Promise<void>;
  setCamera?(on: boolean): Promise<void>;
  leave(): Promise<void>;
}
export interface VoiceMediaEvents {
  playbackBlocked(resume: () => Promise<void>): void;
  playbackFailed(): void;
  participantsChanged(): void;
  audioVolume?(levels: Record<string, number>): void;
}
export interface CallSurface {
  peerId: string;
  video: boolean;
  localView: HTMLElement | null;
  remoteView: HTMLElement | null;
  privateMapKey?: string;
  remoteTrack(kind: "audio" | "video", available: boolean): void;
  onError(kind: "playback" | "connection" | "capture"): void;
  /** 本地上下行综合网络质量；仅在厂商适配器支持时回调 */
  networkQuality?(level: "excellent" | "good" | "poor" | "bad" | "disconnected"): void;
}
export interface MediaOwner {
  cleanup(action: () => Promise<void>): void;
  closed(): boolean;
}
export class MediaBusyError extends Error {
  constructor() { super("Media is already in use"); this.name = "MediaBusyError"; }
}
let owner: symbol | undefined;

/** Both call surfaces share one browser media lease. Install native cleanup before async login. */
export async function createVendorRoom(
  credential: VoiceCredential, userId: string, events: VoiceMediaEvents,
  signal?: AbortSignal, call?: CallSurface,
): Promise<VendorRoom> {
  signal?.throwIfAborted();
  if (!credential.roomId || !credential.sdkAppId || !credential.userSig || !userId) throw new Error("Missing RTC credentials");
  if (owner) throw new MediaBusyError();
  const lease = Symbol();
  owner = lease;
  let teardown: (() => Promise<void>) | undefined;
  let closing: Promise<void> | undefined;
  let closed = false;
  let abortJoin!: (reason: unknown) => void;
  const cancelled = new Promise<never>((_, reject) => { abortJoin = reject; });
  const leave = () => {
    if (closing) return closing;
    closed = true;
    signal?.removeEventListener("abort", abort);
    closing = Promise.resolve().then(() => teardown?.()).finally(() => { if (owner === lease) owner = undefined; });
    return closing;
  };
  const abort = () => {
    abortJoin(new DOMException("Media closed", "AbortError"));
    void leave().catch(() => {});
  };
  const lifetime: MediaOwner = { cleanup: action => { teardown = action; }, closed: () => closed };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    const join = async () => {
      const kind = credential.channelType.trim().toUpperCase();
      const start = kind === "TRTC" ? (await import("./trtc")).joinTrtc
        : kind === "AGORA" ? (await import("./agora")).joinAgora
        : kind === "ZEGO" ? (await import("./zego")).joinZego : null;
      signal?.throwIfAborted();
      if (!start) throw new Error("Unsupported RTC provider");
      return start(credential, userId, events, lifetime, call);
    };
    const room = await Promise.race([join(), cancelled]);
    signal?.throwIfAborted();
    return { ...room, leave };
  } catch (error) {
    await leave().catch(() => {});
    throw error;
  }
}
