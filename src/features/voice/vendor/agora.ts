import AgoraRTC, { type IAgoraRTCRemoteUser, type IMicrophoneAudioTrack, type ICameraVideoTrack } from "agora-rtc-sdk-ng";
import type { VendorRoom, VoiceCredential, VoiceMediaEvents, MediaOwner, CallSurface } from "./createVendorRoom";

export async function joinAgora(c: VoiceCredential, userId: string, events: VoiceMediaEvents,
  owner: MediaOwner, call?: CallSurface): Promise<VendorRoom> {
  const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
  let mic: IMicrophoneAudioTrack | null = null;
  let camera: ICameraVideoTrack | null = null;
  const subscribe = async (user: IAgoraRTCRemoteUser, media: "audio" | "video" | "datachannel") => {
    if (owner.closed() || media === "datachannel" || (media === "video" && !call?.video) ||
        (call && String(user.uid) !== call.peerId)) return;
    try {
      await client.subscribe(user, media);
      if (owner.closed()) return;
      if (media === "audio" && user.hasAudio && user.audioTrack) {
        user.audioTrack.play();
        call?.remoteTrack("audio", true);
      }
      if (media === "video" && user.hasVideo && user.videoTrack && call?.remoteView) {
        user.videoTrack.play(call.remoteView);
        call.remoteTrack("video", true);
      }
    } catch { if (!owner.closed()) events.playbackFailed(); }
  };
  const autoplay = () => events.playbackBlocked(async () => { AgoraRTC.resumeAudioContext(); });
  client.on("user-published", subscribe);
  client.on("user-unpublished", (user, media) => {
    if (call && String(user.uid) === call.peerId && media !== "datachannel") call.remoteTrack(media, false);
  });
  client.on("user-joined", events.participantsChanged);
  client.on("user-left", user => {
    events.participantsChanged();
    if (call && String(user.uid) === call.peerId) {
      call.remoteTrack("audio", false); call.remoteTrack("video", false);
    }
  });
  client.on("connection-state-change", (state, prev) => {
    if (!owner.closed() && state === "DISCONNECTED" && prev !== "DISCONNECTED") call?.onError("connection");
  });
  AgoraRTC.on("autoplay-failed", autoplay);
  async function leave() {
    AgoraRTC.off("autoplay-failed", autoplay);
    client.removeAllListeners();
    for (const peer of client.remoteUsers) { peer.audioTrack?.stop(); peer.videoTrack?.stop(); }
    mic?.close(); camera?.close();
    mic = null; camera = null;
    await client.leave();
  }
  owner.cleanup(leave);
  await client.join(c.sdkAppId, c.roomId, c.userSig, userId);
  async function toggle(kind: "audio" | "video", on: boolean) {
    if (owner.closed()) throw new Error("Room left");
    const old = kind === "audio" ? mic : camera;
    if (!on) {
      if (!old) return;
      await client.unpublish(old);
      old.close();
      if (kind === "audio") mic = null; else camera = null;
      return;
    }
    if (old) return;
    const captured = kind === "audio" ? await AgoraRTC.createMicrophoneAudioTrack() : await AgoraRTC.createCameraVideoTrack();
    try {
      if (owner.closed()) throw new Error("Room left");
      if (kind === "audio") mic = captured as IMicrophoneAudioTrack;
      else {
        camera = captured as ICameraVideoTrack;
        if (call?.localView) camera.play(call.localView);
      }
      captured.on?.("track-ended", () => { if (!owner.closed()) call?.onError("capture"); });
      await client.publish(captured);
      if (owner.closed()) throw new Error("Room left");
    } catch (error) {
      captured.close();
      if (kind === "audio") mic = null; else camera = null;
      throw error;
    }
  }
  return { setPublishing: on => toggle("audio", on), setCamera: on => toggle("video", on), leave };
}
