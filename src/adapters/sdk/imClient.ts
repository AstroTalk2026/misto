/** @astro/sdk 窄契约配置读取与持久化会话检查。 */

export type ConnectionAvailability = "online" | "connecting" | "offline" | "unconfigured";

export interface NavSource {
  type: "http" | "ws";
  url: string;
}

export interface MistoSdkConfig {
  appId: string;
  clientSecret: string;
  environment: "test" | "prod";
  serverUrl?: string;
  allowInsecureTransport: boolean;
  navigation?: { sources: NavSource[] };
}

function splitUrls(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function readSdkConfig(): MistoSdkConfig {
  const httpUrls = splitUrls(process.env.NEXT_PUBLIC_IM_NAV_HTTP_URLS);
  const wsUrls = splitUrls(process.env.NEXT_PUBLIC_IM_NAV_WS_URLS);
  const sources: NavSource[] = [
    ...httpUrls.map((url) => ({ type: "http" as const, url })),
    ...wsUrls.map((url) => ({ type: "ws" as const, url })),
  ];
  const serverUrl = process.env.NEXT_PUBLIC_IM_SERVER_URL?.trim() || undefined;
  const hasInsecureUrl =
    [...httpUrls, ...wsUrls, serverUrl ?? ""].some(
      (u) => u.startsWith("http://") || u.startsWith("ws://"),
    );

  return {
    appId: process.env.NEXT_PUBLIC_IM_APP_ID?.trim() ?? "",
    clientSecret: process.env.NEXT_PUBLIC_IM_CLIENT_SECRET?.trim() ?? "",
    environment: process.env.NEXT_PUBLIC_ASTRO_ENVIRONMENT === "prod" ? "prod" : "test",
    serverUrl,
    allowInsecureTransport:
      process.env.NEXT_PUBLIC_IM_ALLOW_INSECURE_TRANSPORT === "true" || hasInsecureUrl,
    navigation: sources.length > 0 ? { sources } : undefined,
  };
}

export function isSdkConfigured(cfg: MistoSdkConfig = readSdkConfig()): boolean {
  const hasEndpoint = Boolean(cfg.serverUrl || (cfg.navigation?.sources.length ?? 0) > 0);
  return Boolean(cfg.appId && cfg.clientSecret && hasEndpoint);
}

/** 读取 @astro/sdk 写入 localStorage 的本机会话标识，用于刷新后自动恢复。 */
export function readPersistedUserId(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const userId = localStorage.getItem("im_user_id")?.trim();
    if (!userId) return null;
    if (!localStorage.getItem("im_token") && !localStorage.getItem("im_refresh_token")) {
      return null;
    }
    return userId;
  } catch {
    return null;
  }
}
