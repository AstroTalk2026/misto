"use client";
/** Misto 全局 @astro/sdk 会话 Provider：管理认证、活连接交接、刷新自动恢复与连接状态。 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { IMClient } from "@astro/sdk/browser";
import {
  isSdkConfigured,
  readPersistedUserId,
  readSdkConfig,
  type ConnectionAvailability,
} from "./imClient";

export interface MistoUser {
  userId: string;
  nickname: string;
  avatar?: string;
}

export interface MistoSdkContextValue {
  configured: boolean;
  availability: ConnectionAvailability;
  latencyMs: number | null;
  restoring: boolean;
  user: MistoUser | null;
  client: IMClient | null;
  error: string | null;
  loginWithAccount: (account: string, password: string) => Promise<void>;
  registerWithAccount: (account: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const MistoSdkContext = createContext<MistoSdkContextValue | null>(null);

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}

export function MistoSdkProvider({ children }: { children: ReactNode }) {
  const config = useMemo(() => readSdkConfig(), []);
  const configured = useMemo(() => isSdkConfigured(config), [config]);

  const [availability, setAvailability] = useState<ConnectionAvailability>(
    configured ? "connecting" : "unconfigured",
  );
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [restoring, setRestoring] = useState<boolean>(configured);
  const [user, setUser] = useState<MistoUser | null>(null);
  const [client, setClient] = useState<IMClient | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clientRef = useRef<IMClient | null>(null);
  const unwatchRef = useRef<() => void>(() => {});

  const bindImClient = useCallback((im: IMClient, fallbackUserId: string) => {
    unwatchRef.current();
    clientRef.current?.dispose();
    // 防止连接中断/重连期间 EventEmitter 未监听 'error' 导致未捕获异常
    im.on("error", () => {});
    clientRef.current = im;
    setClient(im);

    const stopWatch = im.connection.watch((snapshot) => {
      const mapped: ConnectionAvailability =
        snapshot.availability === "online"
          ? "online"
          : snapshot.availability === "connecting" || snapshot.availability === "reconnecting"
            ? "connecting"
            : "offline";
      setAvailability(mapped);
      const hb = snapshot.stats.heartbeat;
      setLatencyMs(
        snapshot.availability === "online" &&
          hb.receivedCount > 0 &&
          Number.isFinite(hb.avgResponseTime)
          ? Math.round(hb.avgResponseTime)
          : null,
      );
    });
    unwatchRef.current = stopWatch;

    const current = im.user.getCurrentUser();
    const uid = current?.userId || fallbackUserId;
    setUser({
      userId: uid,
      nickname: current?.nickname || uid,
      avatar: current?.avatar || undefined,
    });
    setError(null);
    void im.openUserStore(uid).catch(() => {
      /* 本地存储打开失败不阻塞已认证会话 */
    });
  }, []);

  // 冷启动检查本机持久化 Token 并尝试 smartLogin 恢复会话
  useEffect(() => {
    if (!configured) {
      setRestoring(false);
      setAvailability("unconfigured");
      return;
    }

    let cancelled = false;
    const savedUserId = readPersistedUserId();
    if (!savedUserId) {
      setRestoring(false);
      setAvailability("offline");
      return;
    }

    void (async () => {
      try {
        const { createClient } = await import("@astro/sdk/browser");
        if (cancelled) return;
        const im = createClient(config);
        im.on("error", () => {});
        await im.connect();
        await im.user.smartLogin();
        if (cancelled) {
          im.dispose();
          return;
        }
        bindImClient(im, savedUserId);
      } catch (err) {
        if (!cancelled) {
          setAvailability("offline");
          setError(extractErrorMessage(err, "会话恢复失败，请重新登录"));
        }
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();

    return () => {
      cancelled = true;
      unwatchRef.current();
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, [configured, config, bindImClient]);

  const loginWithAccount = useCallback(
    async (account: string, password: string) => {
      if (!configured) {
        throw new Error(
          "尚未在 .env.local 配置 NEXT_PUBLIC_IM_APP_ID、NEXT_PUBLIC_IM_CLIENT_SECRET 与导航地址",
        );
      }
      setError(null);
      setAvailability("connecting");
      const [{ createAuthClient }, { createClient }] = await Promise.all([
        import("@astro/sdk/browser/auth"),
        import("@astro/sdk/browser"),
      ]);
      const auth = createAuthClient(config);
      auth.on?.("error", () => {});
      try {
        await auth.connect();
        await auth.user.login(account.trim(), password);
        const handoff = auth.detachForHandoff();
        const im = createClient({ ...config, serverUrl: handoff.serverUrl }, { handoff });
        bindImClient(im, handoff.session.user.userId);
      } catch (err) {
        auth.dispose();
        const msg = extractErrorMessage(err, "账号或密码错误，登录失败");
        setAvailability("offline");
        setError(msg);
        throw new Error(msg);
      }
    },
    [configured, config, bindImClient],
  );

  const registerWithAccount = useCallback(
    async (account: string, password: string) => {
      if (!configured) {
        throw new Error(
          "尚未在 .env.local 配置 NEXT_PUBLIC_IM_APP_ID、NEXT_PUBLIC_IM_CLIENT_SECRET 与导航地址",
        );
      }
      setError(null);
      setAvailability("connecting");
      const [{ createAuthClient }, { createClient }] = await Promise.all([
        import("@astro/sdk/browser/auth"),
        import("@astro/sdk/browser"),
      ]);
      const auth = createAuthClient(config);
      auth.on?.("error", () => {});
      try {
        await auth.connect();
        await auth.user.register(account.trim(), password, { registerType: 0 });
        if (auth.user.isLoggedIn()) {
          const handoff = auth.detachForHandoff();
          const im = createClient({ ...config, serverUrl: handoff.serverUrl }, { handoff });
          bindImClient(im, handoff.session.user.userId);
        } else {
          auth.dispose();
          setAvailability("offline");
        }
      } catch (err) {
        auth.dispose();
        const msg = extractErrorMessage(err, "注册失败，请检查账号格式或稍后重试");
        setAvailability("offline");
        setError(msg);
        throw new Error(msg);
      }
    },
    [configured, config, bindImClient],
  );

  const logout = useCallback(async () => {
    const im = clientRef.current;
    unwatchRef.current();
    clientRef.current = null;
    setClient(null);
    setUser(null);
    setAvailability(configured ? "offline" : "unconfigured");
    if (im) {
      try {
        await im.user.logout();
      } catch {
        await im.user.clearLocalSession().catch(() => {});
      } finally {
        im.dispose();
      }
    }
  }, [configured]);

  const value = useMemo<MistoSdkContextValue>(
    () => ({
      configured,
      availability,
      latencyMs,
      restoring,
      user,
      client,
      error,
      loginWithAccount,
      registerWithAccount,
      logout,
    }),
    [
      configured,
      availability,
      latencyMs,
      restoring,
      user,
      client,
      error,
      loginWithAccount,
      registerWithAccount,
      logout,
    ],
  );

  return <MistoSdkContext.Provider value={value}>{children}</MistoSdkContext.Provider>;
}

export function useMistoSdk(): MistoSdkContextValue {
  const ctx = useContext(MistoSdkContext);
  if (!ctx) {
    throw new Error("useMistoSdk 必须在 MistoSdkProvider 内使用");
  }
  return ctx;
}
