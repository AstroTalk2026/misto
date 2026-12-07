"use client";
/** PWA 启动注册器：注册轻量 Service Worker 并捕获浏览器原生安装事件（beforeinstallprompt）。 */
import { useEffect } from "react";
import { atom, useSetAtom } from "jotai";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const pwaInstallPromptAtom = atom<BeforeInstallPromptEvent | null>(null);
export const pwaIsStandaloneAtom = atom<boolean>(false);

export function PwaBootstrap() {
  const setPrompt = useSetAtom(pwaInstallPromptAtom);
  const setStandalone = useSetAtom(pwaIsStandaloneAtom);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setStandalone(standalone);

    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        /* 非 HTTPS 远端或浏览器禁用 SW 时静默降级 */
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setPrompt(null);
      setStandalone(true);
    };

    // 微信内置浏览器（Android X5 / iOS WKWebView）锁定标准字体缩放，避免页面整体偏大
    type WeixinBridge = {
      invoke?: (api: string, params: Record<string, unknown>) => void;
      on?: (event: string, cb: () => void) => void;
    };
    const lockWeChatFontSize = () => {
      const bridge = (window as Window & { WeixinJSBridge?: WeixinBridge }).WeixinJSBridge;
      if (!bridge?.invoke) return;
      try {
        bridge.invoke("setFontSizeCallback", { fontSize: 0 });
        bridge.on?.("menu:setfont", () => {
          bridge.invoke?.("setFontSizeCallback", { fontSize: 0 });
        });
      } catch {
        /* 非微信环境忽略 */
      }
    };
    if ((window as Window & { WeixinJSBridge?: WeixinBridge }).WeixinJSBridge) {
      lockWeChatFontSize();
    } else {
      document.addEventListener("WeixinJSBridgeReady", lockWeChatFontSize, false);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      document.removeEventListener("WeixinJSBridgeReady", lockWeChatFontSize, false);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [setPrompt, setStandalone]);

  return null;
}
