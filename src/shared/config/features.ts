/** 按发行渠道固化的特性开关（应对大陆 iOS 首发与 Web/海外版差异）。 */

function readFlag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return value !== "false" && value !== "0";
}

export const featureFlags = {
  /** 是否开启 AI 助理（个人空间、悬浮光球、@奇点、一句话建宇宙） */
  enableAi: readFlag(process.env.NEXT_PUBLIC_ENABLE_AI, true),
  /** 是否开启公开多人语音房 */
  enablePublicVoice: readFlag(process.env.NEXT_PUBLIC_ENABLE_PUBLIC_VOICE, true),
  /** 是否开启第三方登录（微信 / Apple / Google；待开放平台资质就绪后再开启） */
  enableOAuth: readFlag(process.env.NEXT_PUBLIC_ENABLE_OAUTH, false),
  /** 是否在第三方登录中显示 Google（海外/Web 常用） */
  enableGoogleLogin: readFlag(process.env.NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN, false),
} as const;
