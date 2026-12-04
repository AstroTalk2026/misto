"use client";
/** Misto 消息提示音播放器：优先播放 /sounds/ 无损 WAV 资产，自动尊重免打扰开关。 */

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

export function playMistoSound(sound: MistoSoundId, enabled = true) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const audio = new Audio(SOUND_FILES[sound]);
    audio.volume = 0.65;
    void audio.play().catch(() => {
      /* 浏览器未交互前自动播放被拦截时静默忽略 */
    });
  } catch {
    /* 静默降级 */
  }
}
