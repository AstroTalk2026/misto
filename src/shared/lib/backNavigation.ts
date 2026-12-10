"use client";
/** 浏览器返回手势 / 返回键的层级导航：用历史护栏避免误退出站点，并按层级从高到低逐级关闭。 */
import { useEffect, useRef } from "react";

/** 层级优先级：数字越大越先被返回手势关闭。 */
export const BACK_PRIORITY = {
  lightbox: 120,
  dialog: 100,
  overlay: 80,
  detail: 70,
  drawer: 60,
  hub: 50,
  menu: 40,
} as const;

interface BackLayer {
  id: symbol;
  priority: number;
  close: () => void;
}

const layers: BackLayer[] = [];
const GUARD_STATE_KEY = "__mistoBackGuard";
/** 首页再次返回的确认窗口：窗口内再返回即离开，窗口结束后重新补护栏。 */
const ROOT_EXIT_WINDOW_MS = 2600;

/** 只有主壳挂载且已登录时才启用历史护栏，登录/邀请页不拦截返回。 */
let guardEnabled = false;

function isGuardActive(): boolean {
  const state = window.history.state as Record<string, unknown> | null;
  return Boolean(state && state[GUARD_STATE_KEY]);
}

/** 补一条同 URL 的历史护栏，让下一次返回先落到本页而不是直接离开站点。 */
function ensureGuard(): void {
  if (typeof window === "undefined" || isGuardActive()) return;
  const state = window.history.state;
  const base = state && typeof state === "object" ? state : {};
  window.history.pushState({ ...base, [GUARD_STATE_KEY]: true }, "", window.location.href);
}

/**
 * 注册一个可被返回手势关闭的层级；active 变为 false 或组件卸载时自动移除。
 * 同优先级时后注册的层级优先（更上层）。
 */
export function registerBackLayer(priority: number, close: () => void): () => void {
  const layer: BackLayer = { id: Symbol("mistoBackLayer"), priority, close };
  layers.push(layer);
  if (guardEnabled) ensureGuard();
  return () => {
    const index = layers.findIndex((item) => item.id === layer.id);
    if (index >= 0) layers.splice(index, 1);
  };
}

/** 触发当前最上层级的关闭动作；没有层级时返回 false。 */
export function closeTopBackLayer(): boolean {
  if (layers.length === 0) return false;
  let topIndex = 0;
  for (let i = 1; i < layers.length; i += 1) {
    if (layers[i].priority >= layers[topIndex].priority) topIndex = i;
  }
  const [top] = layers.splice(topIndex, 1);
  top.close();
  return true;
}

export function useBackLayer(active: boolean, close: () => void, priority: number): void {
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    if (!active) return;
    return registerBackLayer(priority, () => closeRef.current());
  }, [active, priority]);
}

/**
 * 主壳的返回守卫：
 * - 挂载后保留一条历史护栏，避免首次返回直接退出站点；
 * - 每次返回先关闭最上层级，并重新补护栏；
 * - 已无层级可关时提示“再按一次退出”，窗口内再次返回才真正离开。
 */
export function useBackGuard(onRootBack: () => void, enabled = true): void {
  const onRootBackRef = useRef(onRootBack);
  onRootBackRef.current = onRootBack;

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    guardEnabled = true;
    ensureGuard();

    let armTimer: number | null = null;
    let rootTimer: number | null = null;

    const armGuardSoon = () => {
      if (armTimer !== null) window.clearTimeout(armTimer);
      // 等本次 popstate 的历史游标稳定后再补，避免 iOS 侧滑动画被打断
      armTimer = window.setTimeout(() => {
        armTimer = null;
        ensureGuard();
      }, 0);
    };

    const onPopState = () => {
      if (closeTopBackLayer()) {
        armGuardSoon();
        return;
      }
      onRootBackRef.current();
      if (rootTimer !== null) window.clearTimeout(rootTimer);
      rootTimer = window.setTimeout(() => {
        rootTimer = null;
        ensureGuard();
      }, ROOT_EXIT_WINDOW_MS);
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      guardEnabled = false;
      window.removeEventListener("popstate", onPopState);
      if (armTimer !== null) window.clearTimeout(armTimer);
      if (rootTimer !== null) window.clearTimeout(rootTimer);
    };
  }, [enabled]);
}
