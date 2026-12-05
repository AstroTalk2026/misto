"use client";
/** 社群邀请弹窗：签发/复用本社群邀请链接与邀请码、查看邀请统计、配置有效期/次数上限、暂停或重置邀请链接。 */
import { useCallback, useEffect, useState } from "react";
import { useSetAtom } from "jotai";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import {
  InviteSourceType,
  type InviteCode,
  type MyInviteStats,
} from "@astro/sdk/browser";
import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { Switch } from "@/shared/ui/Switch";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { toastAtom, type CosmosItem } from "../model/mistoStore";

interface CosmosInviteDialogProps {
  open: boolean;
  cosmos: CosmosItem | null;
  onClose: () => void;
}

const EXPIRE_OPTIONS = [
  { label: "24 小时", value: "24h", ms: 24 * 60 * 60 * 1000 },
  { label: "7 天", value: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
  { label: "30 天", value: "30d", ms: 30 * 24 * 60 * 60 * 1000 },
  { label: "永不过期", value: "never", ms: 0 },
] as const;

const MAX_USE_OPTIONS = [
  { label: "不限次数", value: 0 },
  { label: "10 次", value: 10 },
  { label: "50 次", value: 50 },
  { label: "100 次", value: 100 },
] as const;

function formatExpireLabel(expireTime: number): string {
  if (!expireTime || expireTime <= 0) return "永不过期";
  const d = new Date(expireTime);
  if (Number.isNaN(d.getTime())) return "永不过期";
  if (d.getTime() < Date.now()) return "已过期";
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} 过期`;
}

export function CosmosInviteDialog({
  open,
  cosmos,
  onClose,
}: CosmosInviteDialogProps) {
  const { client } = useMistoSdk();
  const setToast = useSetAtom(toastAtom);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [invite, setInvite] = useState<InviteCode | null>(null);
  const [stats, setStats] = useState<MyInviteStats | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedTarget, setCopiedTarget] = useState<"link" | "code" | null>(null);

  const [expirePreset, setExpirePreset] = useState<(typeof EXPIRE_OPTIONS)[number]["value"]>("7d");
  const [maxUsePreset, setMaxUsePreset] = useState<number>(0);

  const loadInvite = useCallback(async () => {
    if (!client || !cosmos?.key) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const [issueRes, statsRes] = await Promise.allSettled([
        client.invite.issueCmty(cosmos.key),
        client.invite.getMyStats({
          sourceType: InviteSourceType.CMTY,
          sourceId: cosmos.key,
        }),
      ]);

      if (issueRes.status === "fulfilled" && issueRes.value.successful && issueRes.value.inviteCode) {
        const ic = issueRes.value.inviteCode;
        setInvite(ic);
        setMaxUsePreset(ic.maxUseCount > 0 ? ic.maxUseCount : 0);
        setExpirePreset(ic.expireTime > 0 ? "7d" : "never");
      } else {
        const reason =
          issueRes.status === "fulfilled"
            ? issueRes.value.reason
            : issueRes.reason instanceof Error
              ? issueRes.reason.message
              : "暂无法生成邀请链接";
        setInvite(null);
        setErrorMsg(reason || "暂无法生成社群邀请链接");
      }

      if (statsRes.status === "fulfilled") {
        setStats(statsRes.value);
      } else {
        setStats(null);
      }
    } finally {
      setLoading(false);
    }
  }, [client, cosmos?.key]);

  useEffect(() => {
    if (!open || !cosmos?.key) return;
    void loadInvite();
  }, [open, cosmos?.key, loadInvite]);

  const inviteLink =
    invite?.bizCode && typeof window !== "undefined"
      ? `${window.location.origin}/invite/?code=${encodeURIComponent(invite.bizCode)}`
      : "";

  const copyText = async (text: string, target: "link" | "code") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setToast(target === "link" ? "已复制社群邀请链接" : "已复制社群邀请码");
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      setToast("复制失败，请手动选中复制");
    }
  };

  const handleTogglePaused = async (nextPaused: boolean) => {
    if (!client || !invite) return;
    setSaving(true);
    try {
      const res = await client.invite.update({
        bizCode: invite.bizCode,
        paused: nextPaused,
      });
      if (!res.successful) {
        setToast(res.reason || "更新邀请状态失败");
        return;
      }
      setInvite(res.inviteCode ?? { ...invite, paused: nextPaused });
      setToast(nextPaused ? "已暂停该邀请链接" : "已恢复该邀请链接");
    } catch (err) {
      setToast(err instanceof Error ? `更新失败：${err.message}` : "更新失败");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRules = async () => {
    if (!client || !invite) return;
    const expOption = EXPIRE_OPTIONS.find((o) => o.value === expirePreset);
    const expireTime = expOption && expOption.ms > 0 ? Date.now() + expOption.ms : 0;
    setSaving(true);
    try {
      const res = await client.invite.update({
        bizCode: invite.bizCode,
        maxUseCount: maxUsePreset,
        expireTime,
      });
      if (!res.successful) {
        setToast(res.reason || "保存规则失败");
        return;
      }
      setInvite(
        res.inviteCode ?? {
          ...invite,
          maxUseCount: maxUsePreset,
          expireTime,
        },
      );
      setToast("已更新邀请链接有效期与次数限制");
    } catch (err) {
      setToast(err instanceof Error ? `保存失败：${err.message}` : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleResetInvite = async () => {
    if (!client || !cosmos?.key || !invite) return;
    setRotating(true);
    try {
      await client.invite.batchExpireLinks([invite.bizCode]);
      const expOption = EXPIRE_OPTIONS.find((o) => o.value === expirePreset);
      const expireTime = expOption && expOption.ms > 0 ? Date.now() + expOption.ms : 0;
      const issued = await client.invite.issueCmty(cosmos.key, {
        maxUseCount: maxUsePreset,
        expireTime,
      });
      if (issued.successful && issued.inviteCode) {
        setInvite(issued.inviteCode);
        setToast("旧链接已失效，已为你生成新的邀请链接");
      } else {
        setToast(issued.reason || "重新生成失败");
      }
    } catch (err) {
      setToast(err instanceof Error ? `重置失败：${err.message}` : "重置失败");
    } finally {
      setRotating(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="邀请好友加入社群" size="md">
      {cosmos && (
        <div className="mb-4 flex items-center gap-3 rounded-[14px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-3.5 py-3">
          <MistoAvatar
            src={cosmos.avatarUrl}
            fallback={cosmos.avatar}
            bg={cosmos.themeColor || cosmos.gradient}
            alt={cosmos.name}
            className="h-10 w-10 rounded-[12px] text-sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[14px] font-semibold text-[var(--e-ink)]">
                {cosmos.name}
              </span>
              <span className="rounded-full bg-[var(--e-subtle)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--e-muted)]">
                {cosmos.vis}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[12px] text-[var(--e-muted)]">
              {cosmos.members} 位成员 · 分享链接后，好友可直接打开邀请页加入
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 py-2">
          <div className="h-11 w-full animate-pulse rounded-[12px] bg-[var(--e-subtle)]" />
          <div className="grid grid-cols-3 gap-2.5">
            <div className="h-16 animate-pulse rounded-[12px] bg-[var(--e-subtle)]" />
            <div className="h-16 animate-pulse rounded-[12px] bg-[var(--e-subtle)]" />
            <div className="h-16 animate-pulse rounded-[12px] bg-[var(--e-subtle)]" />
          </div>
          <div className="h-24 w-full animate-pulse rounded-[12px] bg-[var(--e-subtle)]" />
        </div>
      ) : errorMsg ? (
        <div className="rounded-[14px] border border-[rgba(220,38,38,0.2)] bg-[rgba(220,38,38,0.06)] p-4 text-center">
          <ShieldAlert className="mx-auto mb-2 h-6 w-6 text-[var(--e-danger)]" />
          <p className="text-[13px] font-medium text-[var(--e-ink)]">{errorMsg}</p>
          <Button
            variant="soft"
            size="sm"
            className="mt-3"
            onClick={() => void loadInvite()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>重试</span>
          </Button>
        </div>
      ) : invite ? (
        <div className="space-y-4">
          {/* 邀请链接区 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--e-ink2)]">
                <Link2 className="h-3.5 w-3.5 text-[var(--e-accent)]" />
                <span>专属邀请链接</span>
              </label>
              <span className="text-[11px] text-[var(--e-muted)]">
                {invite.paused ? "已暂停" : formatExpireLabel(invite.expireTime)}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-[12px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] p-1.5 pl-3">
              <input
                readOnly
                value={inviteLink}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--e-ink)] outline-none"
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() => void copyText(inviteLink, "link")}
              >
                {copiedTarget === "link" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedTarget === "link" ? "已复制" : "复制链接"}</span>
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <button
                type="button"
                onClick={() => void copyText(invite.bizCode, "code")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] bg-[var(--e-subtle)] px-2.5 py-1 text-[var(--e-ink2)] transition hover:bg-[var(--e-hover)]"
              >
                <span>邀请码：</span>
                <span className="font-mono font-semibold text-[var(--e-ink)]">{invite.bizCode}</span>
                {copiedTarget === "code" ? (
                  <Check className="h-3 w-3 text-[var(--e-success)]" />
                ) : (
                  <Copy className="h-3 w-3 opacity-65" />
                )}
              </button>
              <a
                href={inviteLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--e-accent)] hover:underline"
              >
                <span>预览邀请页</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* 数据统计 */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-3 py-2.5">
              <div className="text-[11px] text-[var(--e-muted)]">本码已用</div>
              <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[var(--e-ink)]">
                {invite.currentUseCount}
                <span className="ml-0.5 text-[11px] font-normal text-[var(--e-muted)]">
                  / {invite.maxUseCount > 0 ? invite.maxUseCount : "∞"}
                </span>
              </div>
            </div>
            <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[11px] text-[var(--e-muted)]">
                <Users className="h-3 w-3" />
                <span>累计邀请</span>
              </div>
              <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[var(--e-ink)]">
                {stats?.totalInvitedCount ?? invite.currentUseCount}
              </div>
            </div>
            <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[11px] text-[var(--e-muted)]">
                <Sparkles className="h-3 w-3" />
                <span>今日新增</span>
              </div>
              <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[var(--e-ink)]">
                {stats?.todayInvitedCount ?? 0}
              </div>
            </div>
          </div>

          {/* 链接规则与控制 */}
          <div className="space-y-3 rounded-[14px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[12.5px] font-semibold text-[var(--e-ink)]">暂停邀请</div>
                <div className="text-[11px] text-[var(--e-muted)]">
                  开启后当前邀请链接暂时不可用，可随时恢复
                </div>
              </div>
              <Switch
                label="暂停邀请"
                checked={invite.paused}
                disabled={saving}
                onChange={(checked) => void handleTogglePaused(checked)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--e-border)] pt-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--e-muted)]">
                  有效期
                </label>
                <select
                  value={expirePreset}
                  onChange={(e) =>
                    setExpirePreset(e.target.value as (typeof EXPIRE_OPTIONS)[number]["value"])
                  }
                  className="h-8 w-full rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface)] px-2.5 text-[12px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
                >
                  {EXPIRE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[var(--e-muted)]">
                  最大使用次数
                </label>
                <select
                  value={maxUsePreset}
                  onChange={(e) => setMaxUsePreset(Number(e.target.value))}
                  className="h-8 w-full rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface)] px-2.5 text-[12px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
                >
                  {MAX_USE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button
                variant="glass"
                size="sm"
                disabled={rotating}
                onClick={() => void handleResetInvite()}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
                <span>{rotating ? "重置中…" : "作废并重新生成"}</span>
              </Button>
              <Button
                variant="soft"
                size="sm"
                disabled={saving}
                onClick={() => void handleSaveRules()}
              >
                <span>{saving ? "保存中…" : "保存规则"}</span>
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
