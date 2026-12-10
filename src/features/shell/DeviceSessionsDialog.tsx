"use client";
/** 登录设备管理：展示多端登录情况与在线状态，并支持移除（踢下线）其他设备。 */
import { useCallback, useEffect, useState } from "react";
import { Globe, Monitor, RefreshCw, ShieldAlert, Smartphone } from "lucide-react";
import type { IMClient } from "@astro/sdk/browser";
import { useSetAtom } from "jotai";
import { useI18n, type MessageKey } from "@/shared/i18n";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { toastAtom } from "@/features/cosmos/model/mistoStore";
import {
  CurrentDeviceKickError,
  kickDeviceSession,
  listDeviceSessions,
  type DeviceKind,
  type DeviceSession,
  type DeviceSessionsSnapshot,
} from "@/adapters/sdk/deviceSessions";

const KIND_ICON: Record<DeviceKind, typeof Monitor> = {
  mobile: Smartphone,
  desktop: Monitor,
  web: Globe,
  unknown: Globe,
};

const KIND_LABEL_KEY: Record<DeviceKind, MessageKey> = {
  mobile: "devices_type_mobile",
  desktop: "devices_type_desktop",
  web: "devices_type_web",
  unknown: "devices_type_unknown",
};

const INTL_LOCALE: Record<string, string> = {
  zh: "zh-CN",
  en: "en-US",
  ja: "ja-JP",
};

function formatTime(ms: number | undefined, locale: string): string | null {
  if (!ms) return null;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? "zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function errorText(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return "";
}

export interface DeviceSessionsDialogProps {
  open: boolean;
  onClose: () => void;
  client: IMClient | null;
  /** 列表刷新后同步给设置页入口，用于展示“N 台在线”。 */
  onSnapshot?: (snapshot: DeviceSessionsSnapshot) => void;
}

export function DeviceSessionsDialog({
  open,
  onClose,
  client,
  onSnapshot,
}: DeviceSessionsDialogProps) {
  const { locale, t } = useI18n();
  const setToast = useSetAtom(toastAtom);
  const [snapshot, setSnapshot] = useState<DeviceSessionsSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [kickingId, setKickingId] = useState<string | null>(null);
  const [confirmDevice, setConfirmDevice] = useState<DeviceSession | null>(null);

  const load = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setError("");
    try {
      const next = await listDeviceSessions(client);
      setSnapshot(next);
      onSnapshot?.(next);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [client, onSnapshot]);

  useEffect(() => {
    if (!open) {
      setConfirmDevice(null);
      return;
    }
    void load();
  }, [open, load]);

  const displayName = useCallback(
    (device: DeviceSession) => device.name || t(KIND_LABEL_KEY[device.kind]),
    [t],
  );

  const removeDevice = useCallback(
    async (device: DeviceSession) => {
      if (!client || device.isCurrent) return;
      setKickingId(device.deviceId);
      try {
        await kickDeviceSession(client, device.deviceId);
        setConfirmDevice(null);
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                devices: prev.devices.filter((item) => item.deviceId !== device.deviceId),
                total: Math.max(0, prev.total - 1),
                onlineCount: Math.max(
                  0,
                  prev.onlineCount - (device.state === "online" ? 1 : 0),
                ),
              }
            : prev,
        );
        setToast(t("devices_removed", { name: displayName(device) }));
        // 以服务端为准再静默拉一次，避免分页总数 / 在线数只是本地推算
        try {
          const next = await listDeviceSessions(client);
          setSnapshot(next);
          onSnapshot?.(next);
        } catch {
          /* 本地已移除成功，静默刷新失败不打扰用户 */
        }
      } catch (err) {
        const message = errorText(err) || t("devices_unknown_error");
        if (err instanceof CurrentDeviceKickError) {
          setToast(t("devices_current_cannot_remove"));
        } else {
          setToast(t("devices_remove_failed", { message }));
        }
      } finally {
        setKickingId(null);
      }
    },
    [client, displayName, onSnapshot, setToast, t],
  );

  const total = snapshot?.total ?? 0;
  const online = snapshot?.onlineCount ?? 0;
  const devices = snapshot?.devices ?? [];

  return (
    <>
      <Dialog
        open={open}
        onClose={() => {
          // 确认弹窗在上层时，Esc 只关确认弹窗，避免连带关掉设备列表
          if (!confirmDevice) onClose();
        }}
        title={t("devices_title")}
        subtitle={
          snapshot ? t("devices_subtitle_count", { total, online }) : t("devices_subtitle")
        }
        size="md"
        footer={
          <>
            <Button variant="soft" size="md" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              {t("devices_refresh")}
            </Button>
            <Button variant="primary" onClick={onClose}>
              {t("common_done")}
            </Button>
          </>
        }
      >
        {loading && !snapshot ? (
          <div className="py-10 text-center text-[12.5px] text-[var(--e-muted)] animate-pulse">
            {t("devices_loading")}
          </div>
        ) : error && !snapshot ? (
          <div className="space-y-3 py-8 text-center">
            <p className="text-[12.5px] leading-relaxed text-[var(--e-danger)]">
              {t("devices_load_failed", { message: error })}
            </p>
            <Button variant="soft" size="sm" onClick={() => void load()} disabled={loading}>
              {t("devices_retry")}
            </Button>
          </div>
        ) : devices.length === 0 ? (
          <div className="space-y-1.5 py-10 text-center">
            <ShieldAlert className="mx-auto h-6 w-6 text-[var(--e-muted)]" />
            <p className="text-[13px] font-medium text-[var(--e-ink)]">{t("devices_empty")}</p>
            <p className="text-[11.5px] text-[var(--e-muted)]">{t("devices_empty_hint")}</p>
          </div>
        ) : (
          <>
            {error && (
              <div className="rounded-[10px] bg-[var(--e-danger-soft)] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--e-danger)]">
                {t("devices_load_failed", { message: error })}
              </div>
            )}
            {devices.map((device) => {
              const Icon = KIND_ICON[device.kind];
              const name = displayName(device);
              const lastActive = formatTime(device.lastActiveAt, locale);
              const meta = [
                device.system,
                device.appVersion,
                device.ip ? t("devices_ip", { ip: device.ip }) : undefined,
              ].filter(Boolean) as string[];
              const stateLabel =
                device.state === "banned"
                  ? t("devices_banned")
                  : device.state === "archived"
                    ? t("devices_archived")
                    : device.state === "online"
                      ? t("devices_online")
                      : t("devices_offline");
              const dotClass =
                device.state === "online"
                  ? "bg-[var(--e-online)]"
                  : device.state === "banned"
                    ? "bg-[var(--e-danger)]"
                    : "bg-[var(--e-muted)]";

              return (
                <div
                  key={device.deviceId || `${device.name}-${device.kind}`}
                  className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-subtle)] p-3"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--e-surface)] text-[var(--e-ink2)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-semibold text-[var(--e-ink)]">
                          {name}
                        </span>
                        {device.isCurrent && (
                          <span className="rounded-full bg-[var(--e-active)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--e-accent)]">
                            {t("devices_current")}
                          </span>
                        )}
                        {device.state === "banned" && (
                          <span className="rounded-full bg-[var(--e-danger-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--e-danger)]">
                            {t("devices_banned")}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[var(--e-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <span className={cn("h-1.5 w-1.5 rounded-full", dotClass)} />
                          {stateLabel}
                        </span>
                        {meta.map((item) => (
                          <span key={item} className="inline-flex items-center gap-1.5">
                            <span className="text-[var(--e-border-strong)]">·</span>
                            {item}
                          </span>
                        ))}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--e-muted)]">
                        {lastActive
                          ? t("devices_last_active", { time: lastActive })
                          : t("devices_never_active")}
                      </div>
                    </div>
                    {!device.isCurrent && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0 text-[var(--e-danger)]"
                        disabled={kickingId === device.deviceId}
                        onClick={() => setConfirmDevice(device)}
                      >
                        {t("devices_remove")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </Dialog>

      {/* 移除设备的二次确认：危险操作统一走 Dialog，不直接执行 */}
      <Dialog
        open={Boolean(confirmDevice)}
        onClose={() => {
          if (!kickingId) setConfirmDevice(null);
        }}
        title={t("devices_remove_title")}
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setConfirmDevice(null)}
              disabled={Boolean(kickingId)}
            >
              {t("devices_cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={Boolean(kickingId)}
              onClick={() => confirmDevice && void removeDevice(confirmDevice)}
            >
              {kickingId ? t("devices_removing") : t("devices_remove_confirm_action")}
            </Button>
          </>
        }
      >
        {confirmDevice && (
          <p className="text-[12.5px] leading-relaxed text-[var(--e-ink2)]">
            {t("devices_remove_confirm", { name: displayName(confirmDevice) })}
          </p>
        )}
      </Dialog>
    </>
  );
}
