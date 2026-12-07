"use client";
/** Misto 消息提示音播放器：内存复用预加载的 /sounds/ WAV 音频实例，避免每次来消息重复拉取。 */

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

const audioPool = new Map<MistoSoundId, HTMLAudioElement>();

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
