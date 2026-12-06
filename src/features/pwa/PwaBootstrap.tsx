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

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [setPrompt, setStandalone]);

  return null;
}
