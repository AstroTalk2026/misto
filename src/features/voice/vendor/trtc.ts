import TRTC from "trtc-sdk-v5";
import type { CallSurface, MediaOwner, VendorRoom, VoiceCredential, VoiceMediaEvents } from "./createVendorRoom";

export async function joinTrtc(c: VoiceCredential, userId: string, events: VoiceMediaEvents,
  owner: MediaOwner, call?: CallSurface): Promise<VendorRoom> {
  const sdkAppId = Number(c.sdkAppId);
  if (!Number.isSafeInteger(sdkAppId) || sdkAppId <= 0) throw new Error("Invalid RTC app ID");
  const client = TRTC.create();
  const captured = new Map<"audio" | "video", MediaStreamTrack>();
  const status = { audio: 0, video: 0 };
  let preferredMicId = "";
  const leave = async () => {
    for (const track of captured.values()) track.stop();
    captured.clear();
    try { await client.exitRoom(); } finally { client.destroy(); }
  };
  owner.cleanup(leave);
  client.on(TRTC.EVENT.AUTOPLAY_FAILED, ({ resume }) => events.playbackBlocked(resume));
  client.on(TRTC.EVENT.REMOTE_USER_ENTER, events.participantsChanged);
  client.on(TRTC.EVENT.AUDIO_VOLUME, (event) => {
    if (owner.closed() || !events.audioVolume) return;
    const levels: Record<string, number> = {};
    for (const item of event.result ?? []) {
      const uid = item.userId || userId;
      levels[uid] = item.volume ?? 0;
    }
    events.audioVolume(levels);
  });
  client.on(TRTC.EVENT.REMOTE_USER_EXIT, event => {
    events.participantsChanged();
    if (call && event.userId === call.peerId) {
      status.audio++; status.video++;
      call.remoteTrack("audio", false);
      call.remoteTrack("video", false);
    }
  });
  if (call) {
    client.on(TRTC.EVENT.KICKED_OUT, () => call.onError("connection"));
    client.on(TRTC.EVENT.CONNECTION_STATE_CHANGED, event => {
      if (!owner.closed() && event.state === "DISCONNECTED" && !event.isReconnecting) call.onError("connection");
    });
    client.on(TRTC.EVENT.REMOTE_AUDIO_AVAILABLE, async event => {
      if (event.userId !== call.peerId || owner.closed()) return;
      const revision = ++status.audio;
      try {
        await client.muteRemoteAudio(call.peerId, false);
        if (!owner.closed() && revision === status.audio) call.remoteTrack("audio", true);
      } catch { if (!owner.closed()) events.playbackFailed(); }
    });
    client.on(TRTC.EVENT.REMOTE_AUDIO_UNAVAILABLE, event => {
      if (event.userId === call.peerId) { status.audio++; call.remoteTrack("audio", false); }
    });
    client.on(TRTC.EVENT.REMOTE_VIDEO_AVAILABLE, async event => {
      if (owner.closed() || !call.video || !call.remoteView || event.userId !== call.peerId ||
          event.streamType !== TRTC.TYPE.STREAM_TYPE_MAIN) return;
      const revision = ++status.video;
      try {
        await client.startRemoteVideo({ ...event, view: call.remoteView });
        if (!owner.closed() && revision === status.video) call.remoteTrack("video", true);
      } catch { if (!owner.closed()) events.playbackFailed(); }
    });
    client.on(TRTC.EVENT.REMOTE_VIDEO_UNAVAILABLE, event => {
      if (event.userId === call.peerId && event.streamType === TRTC.TYPE.STREAM_TYPE_MAIN) {
        status.video++; call.remoteTrack("video", false);
      }
    });
    // 取上下行较差值：任一路变差都值得提示；0 是 UNKNOWN，不覆盖已有提示。
    client.on(TRTC.EVENT.NETWORK_QUALITY, event => {
      if (owner.closed() || !call.networkQuality) return;
      const worst = Math.max(Number(event.uplinkNetworkQuality), Number(event.downlinkNetworkQuality));
      if (!Number.isFinite(worst) || worst <= 0) return;
      const level = worst === 1 ? "excellent"
        : worst === 2 ? "good"
        : worst === 3 ? "poor"
        : worst === 4 || worst === 5 ? "bad" : "disconnected";
      call.networkQuality(level);
    });
  }
  const privateMapKey = call?.privateMapKey ?? c.privateMapKey;
  // The signing service encodes decimal room IDs as uint32 in the permission ticket.
  let room: { roomId: number } | { strRoomId: string } = { strRoomId: c.roomId };
  if (privateMapKey && /^[+-]?\d+$/.test(c.roomId)) {
    const numeric = BigInt(c.roomId);
    if (numeric >= -(1n << 63n) && numeric < (1n << 63n)) {
      if (numeric < 1n || numeric > 0xffffffffn) throw new Error("Invalid numeric RTC room");
      room = { roomId: Number(numeric) };
    }
  }
  await client.enterRoom({ sdkAppId, ...room, userId, userSig: c.userSig,
    ...(privateMapKey && { privateMapKey }), autoReceiveAudio: !call });
  try {
    client.enableAudioVolumeEvaluation(200);
  } catch {
    /* 音量回调初始化失败不影响通话主链路 */
  }
  const toggle = async (kind: "audio" | "video", on: boolean, deviceId?: string) => {
    if (kind === "audio" && deviceId !== undefined) {
      preferredMicId = deviceId;
    }
    const previous = captured.get(kind);
    if (owner.closed()) throw new Error("Room left");
    if (!on) {
      if (!previous) return;
      await (kind === "audio" ? client.stopLocalAudio() : client.stopLocalVideo());
      previous.stop();
      captured.delete(kind);
      return;
    }
    if (previous) return;
    const audioConstraint: boolean | MediaTrackConstraints =
      kind === "audio"
        ? preferredMicId
          ? { deviceId: { exact: preferredMicId } }
          : true
        : false;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: kind === "video" });
    const [track] = stream.getTracks();
    if (owner.closed() || !track) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error("Capture unavailable");
    }
    captured.set(kind, track);
    track.onended = () => { if (!owner.closed()) call?.onError("capture"); };
    try {
      if (kind === "audio") await client.startLocalAudio({ option: { audioTrack: track } });
      else await client.startLocalVideo({ view: call?.localView, option: { videoTrack: track } });
    } catch (error) { captured.delete(kind); track.stop(); throw error; }
  };
  const setInputDevice = async (deviceId: string) => {
    preferredMicId = deviceId;
    const previous = captured.get("audio");
    if (!previous || owner.closed()) return;
    const audioConstraint: boolean | MediaTrackConstraints = deviceId
      ? { deviceId: { exact: deviceId } }
      : true;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: false });
    const [track] = stream.getTracks();
    if (owner.closed() || !track) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error("Capture unavailable");
    }
    await client.updateLocalAudio({ option: { audioTrack: track } });
    previous.stop();
    captured.set("audio", track);
    track.onended = () => { if (!owner.closed()) call?.onError("capture"); };
  };
  return {
    setPublishing: (on, deviceId) => toggle("audio", on, deviceId),
    setInputDevice,
    setCamera: on => toggle("video", on),
    leave,
  };
}
