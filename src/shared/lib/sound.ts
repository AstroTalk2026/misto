"use client";
/** Misto 提示音与音视频通话铃声播放器：消息提示音与通话铃声/回铃音/接通挂断音完全独立，避免复用消息音造成割裂感。 */

export type MistoSoundId = "dewdrop" | "starlight" | "marimba";

export const MISTO_SOUNDS: readonly { id: MistoSoundId; label: string }[] = [
  { id: "dewdrop", label: "晨露" },
  { id: "starlight", label: "星尘" },
  { id: "marimba", label: "轻木" },
];

const SOUND_FILES: Record<MistoSoundId, string> = {
  dewdrop: "/sounds/misto-dewdrop.wav",
  starlight: "/sounds/misto-starlight.wav",
  marimba: "/sounds/misto-marimba.wav",
};

export type CallRingtoneKind = "incoming" | "outgoing";
export type CallToneKind = "connected" | "ended";

const CALL_SOUND_FILES: Record<CallRingtoneKind | CallToneKind, string> = {
  incoming: "/sounds/misto-call-incoming.wav",
  outgoing: "/sounds/misto-call-outgoing.wav",
  connected: "/sounds/misto-call-connected.wav",
  ended: "/sounds/misto-call-ended.wav",
};

const audioPool = new Map<MistoSoundId, HTMLAudioElement>();
const callTonePool = new Map<CallToneKind, HTMLAudioElement>();
let activeRingtone: HTMLAudioElement | null = null;

function getPooledAudio(sound: MistoSoundId): HTMLAudioElement {
  let audio = audioPool.get(sound);
  if (!audio) {
    audio = new Audio(SOUND_FILES[sound]);
    audio.preload = "auto";
    audio.volume = 0.65;
    audioPool.set(sound, audio);
  }
  return audio;
}

export function playMistoSound(sound: MistoSoundId, enabled = true) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const audio = getPooledAudio(sound);
    audio.currentTime = 0;
    void audio.play().catch(() => {
      /* 浏览器未交互前自动播放被拦截时静默忽略 */
    });
  } catch {
    /* 静默降级 */
  }
}

/** 停止当前正在播放的通话来电铃声 / 主叫等待回铃音。 */
export function stopCallRingtone() {
  if (!activeRingtone) return;
  try {
    activeRingtone.pause();
    activeRingtone.currentTime = 0;
  } catch {
    /* ignore */
  }
  activeRingtone = null;
}

/** 循环播放专属音视频通话铃声（incoming 来电和弦铃声 / outgoing 柔和等待回铃音），返回停止函数。 */
export function startCallRingtone(kind: CallRingtoneKind, enabled = true): () => void {
  stopCallRingtone();
  if (!enabled || typeof window === "undefined") return () => {};
  try {
    const audio = new Audio(CALL_SOUND_FILES[kind]);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = kind === "incoming" ? 0.68 : 0.42;
    activeRingtone = audio;
    void audio.play().catch(() => {
      /* 浏览器自动播放策略拦截时静默忽略 */
    });
    return () => {
      if (activeRingtone === audio) {
        stopCallRingtone();
      } else {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          /* ignore */
        }
      }
    };
  } catch {
    return () => {};
  }
}

/** 播放单次通话事件提示音（接通 / 挂断）。 */
export function playCallTone(kind: CallToneKind, enabled = true) {
  if (!enabled || typeof window === "undefined") return;
  try {
    let audio = callTonePool.get(kind);
    if (!audio) {
      audio = new Audio(CALL_SOUND_FILES[kind]);
      audio.preload = "auto";
      audio.volume = 0.55;
      callTonePool.set(kind, audio);
    }
    audio.currentTime = 0;
    void audio.play().catch(() => {
      /* ignore */
    });
  } catch {
    /* ignore */
  }
}
