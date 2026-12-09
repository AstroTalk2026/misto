"use client";
/** 新消息到达顶部浮窗：支持私聊 / 频道 / 系统通知即时弹窗预览与一键直达。 */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Bell, Hash, MessageCircle, X } from "lucide-react";
import { formatMessagePreview } from "@/shared/lib/formatMessagePreview";
import {
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  activeDmPeerIdAtom,
  channelsAtom,
  coldStartModeAtom,
  dmPeersAtom,
  incomingAlertsAtom,
  type IncomingMessageAlert,
} from "@/features/cosmos/model/mistoStore";
import { activeSpaceTabAtom, drawerAtom, hubOpenAtom, localeAtom } from "@/shared/state/appAtoms";

const ALERT_TTL_MS = 5200;

export function IncomingMessageBanner() {
  const [alerts, setAlerts] = useAtom(incomingAlertsAtom);
  const locale = useAtomValue(localeAtom);
  const setDrawer = useSetAtom(drawerAtom);
  const setActivePeerId = useSetAtom(activeDmPeerIdAtom);
  const setPeers = useSetAtom(dmPeersAtom);
  const setActiveCosmosKey = useSetAtom(activeCosmosKeyAtom);
  const setActiveChannelId = useSetAtom(activeChannelIdAtom);
  const setChannels = useSetAtom(channelsAtom);
  const setSpaceTab = useSetAtom(activeSpaceTabAtom);
  const setHubOpen = useSetAtom(hubOpenAtom);
  const setColdStart = useSetAtom(coldStartModeAtom);

  // 自动清理过期弹窗
  useEffect(() => {
    if (alerts.length === 0) return;
    const now = Date.now();
    const soonestRemaining = alerts.reduce((min, item) => {
      const left = item.createdAt + ALERT_TTL_MS - now;
      return Math.min(min, Math.max(80, left));
    }, ALERT_TTL_MS);
    const timer = window.setTimeout(() => {
      const cutoff = Date.now() - ALERT_TTL_MS;
      setAlerts((prev) => prev.filter((item) => item.createdAt > cutoff));
    }, soonestRemaining);
    return () => window.clearTimeout(timer);
  }, [alerts, setAlerts]);

  if (alerts.length === 0 || typeof document === "undefined") return null;

  const dismiss = (id: string) => {
    setAlerts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleOpen = (item: IncomingMessageAlert) => {
    dismiss(item.id);
    if (item.kind === "dm" && item.peerId) {
      setActivePeerId(item.peerId);
      setPeers((prev) => prev.map((p) => (p.id === item.peerId ? { ...p, unread: 0 } : p)));
      setDrawer("messages");
      return;
    }
    if (item.kind === "channel" && item.channelId) {
      if (item.cosmosKey) {
        setActiveCosmosKey(item.cosmosKey);
      }
      setActiveChannelId(item.channelId);
      setChannels((prev) =>
        prev.map((ch) => (ch.id === item.channelId ? { ...ch, unread: 0 } : ch)),
      );
      setColdStart(false);
      setHubOpen(false);
      setDrawer(null);
      setSpaceTab("channel");
      return;
    }
    setDrawer("notifications");
  };

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-[62px] right-3 left-3 z-[95] flex flex-col items-end gap-2 sm:left-auto sm:w-[348px]"
    >
      {alerts.slice(0, 3).map((item) => {
        const Icon =
          item.kind === "dm" ? MessageCircle : item.kind === "channel" ? Hash : Bell;
        const badgeLabel =
          item.kind === "dm" ? "私聊" : item.kind === "channel" ? "频道" : "通知";
        return (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => handleOpen(item)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleOpen(item);
              }
            }}
            className="pointer-events-auto flex w-full cursor-pointer items-start gap-3 rounded-[14px] border border-[var(--e-border)] bg-[var(--e-surface-solid)]/95 p-3 shadow-[0_12px_32px_rgba(15,23,42,0.16)] backdrop-blur-xl transition hover:border-[var(--e-accent)]/50"
          >
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--e-active)] text-[var(--e-accent)]">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="shrink-0 rounded bg-[var(--e-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--e-accent)]">
                    {badgeLabel}
                  </span>
                  <span className="truncate text-[12.5px] font-semibold text-[var(--e-ink)]">
                    {item.title}
                  </span>
                </div>
                <span className="shrink-0 text-[10px] text-[var(--e-muted)]">{item.time}</span>
              </div>
              {item.subtitle && (
                <div className="mt-0.5 truncate text-[11px] text-[var(--e-muted)]">
                  {item.subtitle}
                </div>
              )}
              <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-[var(--e-ink2)]">
                {formatMessagePreview(item.body, locale)}
              </p>
            </div>
            <button
              type="button"
              aria-label="关闭通知弹窗"
              onClick={(e) => {
                e.stopPropagation();
                dismiss(item.id);
              }}
              className="shrink-0 cursor-pointer rounded-full p-1 text-[var(--e-muted)] transition hover:bg-[var(--e-hover)] hover:text-[var(--e-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
