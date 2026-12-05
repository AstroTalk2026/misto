import { ZegoExpressEngine } from "zego-express-engine-webrtc";
import type { CallSurface, MediaOwner, VendorRoom, VoiceCredential, VoiceMediaEvents } from "./createVendorRoom";

export async function joinZego(c: VoiceCredential, userId: string, events: VoiceMediaEvents,
  owner: MediaOwner, call?: CallSurface): Promise<VendorRoom> {
  const appId = Number(c.sdkAppId);
  if (!Number.isSafeInteger(appId) || appId <= 0) throw new Error("Invalid RTC app ID");
  const engine = new ZegoExpressEngine(appId, `wss://webliveroom${appId}-api.zego.im/ws`);
  const players = new Map<string, HTMLMediaElement>();
  const remote = new Map<string, { audio: boolean; video: boolean }>();
  const streamId = `${c.roomId}-${userId}`;
  let cancelPublishing: (() => void) | undefined;
  let local: MediaStream | null = null;
  let preview: HTMLVideoElement | null = null;
  let cameraEnabled = false;
  function videoView(parent: HTMLElement, muted: boolean) {
    const video = document.createElement("video");
    video.playsInline = true;
    video.muted = muted;
    video.className = "h-full w-full object-contain";
    parent.appendChild(video);
    return video;
  }
  function availability() {
    if (owner.closed() || !call) return;
    const streams = [...remote.values()];
    call.remoteTrack("audio", streams.some(s => s.audio));
    call.remoteTrack("video", call.video && streams.some(s => s.video));
  }
  function remove(id: string) {
    const player = players.get(id);
    if (!player) return;
    players.delete(id);
    remote.delete(id);
    player.pause(); player.srcObject = null; player.remove();
    engine.stopPlayingStream(id);
    availability();
  }
  async function listen(id: string) {
    if (players.has(id)) return;
    const player = call?.video && call.remoteView ? videoView(call.remoteView, false) : new Audio();
    players.set(id, player);
    try {
      const media = await engine.startPlayingStream(id);
      if (players.get(id) !== player || owner.closed()) return;
      player.srcObject = media;
      if (call) {
        remote.set(id, { audio: media.getAudioTracks().length > 0, video: media.getVideoTracks().length > 0 });
        availability();
      }
      try { await player.play(); }
      catch {
        if (players.get(id) === player) events.playbackBlocked(async () => {
          if (players.get(id) === player) await player.play();
        });
      }
    } catch {
      if (players.get(id) === player) { remove(id); events.playbackFailed(); }
    }
  }
  engine.on("roomStreamUpdate", (room, action, streams) => {
    if (owner.closed() || room !== c.roomId) return;
    for (const stream of streams) {
      if (stream.user.userID === userId || (call && call.peerId !== stream.user.userID)) continue;
      if (action === "ADD") void listen(stream.streamID);
      else remove(stream.streamID);
    }
  });
  engine.on("roomUserUpdate", room => { if (room === c.roomId) events.participantsChanged(); });
  if (call) {
    engine.on("roomStateUpdate", (room, state, code) => {
      if (!owner.closed() && room === c.roomId && state === "DISCONNECTED" && code) call.onError("connection");
    });
    engine.on("remoteCameraStatusUpdate", (streamID, status) => {
      const flags = remote.get(streamID);
      if (flags) { flags.video = status === "OPEN"; availability(); }
    });
    engine.on("remoteMicStatusUpdate", (streamID, status) => {
      const flags = remote.get(streamID);
      if (flags) { flags.audio = status === "OPEN"; availability(); }
    });
  }
  const stopCapture = () => {
    if (preview) { preview.pause(); preview.srcObject = null; preview.remove(); preview = null; }
    if (!local) return;
    try { engine.stopPublishingStream(streamId); }
    finally { engine.destroyStream(local); local = null; cameraEnabled = false; }
  };
  const leave = async () => {
    cancelPublishing?.();
    try {
      stopCapture();
      for (const id of players.keys()) remove(id);
      engine.logoutRoom(c.roomId);
    } finally { await engine.destroyEngine(); }
  };
  owner.cleanup(leave);
  if (!(await engine.loginRoom(c.roomId, c.userSig, { userID: userId, userName: userId }, { userUpdate: true }))) {
    throw new Error("Room login failed");
  }

  async function publish(stream: MediaStream) {
    // Wait for the actual published state, including when the SDK accepts a request that later fails.
    await new Promise<void>((resolve, reject) => {
      const finish = (ok: boolean) => {
        cancelPublishing = undefined;
        clearTimeout(timer);
        engine.off("publisherStateUpdate", state);
        if (ok) resolve(); else reject(new Error("Publish failed"));
      };
      const state = (result: { streamID: string; state: string; errorCode: number }) => {
        if (result.streamID !== streamId || result.state === "PUBLISH_REQUESTING") return;
        finish(result.state === "PUBLISHING" && result.errorCode === 0);
      };
      const timer = setTimeout(() => finish(false), 15000);
      cancelPublishing = () => finish(false);
      engine.on("publisherStateUpdate", state);
      try { if (!engine.startPublishingStream(streamId, stream)) finish(false); }
      catch { finish(false); }
    });
  }
  return {
    async setPublishing(on) {
      if (owner.closed()) throw new Error("Room left");
      if (local && call?.video) {
        if (!engine.mutePublishStreamAudio(local, !on)) throw new Error("Microphone switch failed");
        local.getAudioTracks().forEach(track => { track.enabled = on; });
        return;
      }
      if (!on) { stopCapture(); return; }
      if (local) return;
      const captured = await engine.createStream({ camera: { audio: true, video: !!call?.video } });
      if (owner.closed()) {
        captured.getTracks().forEach(track => track.stop());
        throw new Error("Room left");
      }
      local = captured;
      try {
        if (call) {
          for (const track of captured.getTracks()) track.onended = () => {
            if (!owner.closed() && (track.kind !== "video" || cameraEnabled)) call.onError("capture");
          };
        }
        if (call?.video && call.localView) {
          cameraEnabled = true;
          preview = videoView(call.localView, true);
          preview.srcObject = captured;
          await preview.play();
        }
        if (owner.closed()) throw new Error("Room left");
        await publish(captured);
      } catch (error) { stopCapture(); throw error; }
    },
    async setCamera(on) {
      if (owner.closed() || !call?.video || !local) throw new Error("Camera unavailable");
      if (on === cameraEnabled) return;
      const prev = cameraEnabled;
      cameraEnabled = on;
      try {
        if (!(await engine.enableVideoCaptureDevice(local, on))) throw new Error("Camera switch failed");
        if (preview) preview.hidden = !on;
      } catch (error) { cameraEnabled = prev; throw error; }
    },
    leave,
  };
}
