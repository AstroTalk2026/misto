"use client";
/** 万人社群级风控与审批面板：按 ID 快捷风控 + 独立分页的入宇审批队列、封禁名单、禁言名单。 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAtom, useSetAtom } from "jotai";
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserMinus,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { joinRequestsAtom, toastAtom } from "@/features/cosmos/model/mistoStore";

type SdkClient = NonNullable<ReturnType<typeof useMistoSdk>["client"]>;
type CmtyMemberRow = Awaited<ReturnType<SdkClient["cmty"]["listMembers"]>>["members"][number];
type CmtyJoinRow = Awaited<ReturnType<SdkClient["cmty"]["listJoins"]>>["records"][number];

const PAGE_SIZE = 20;

type SafetySubTab = "joins" | "bans" | "mutes";
type JoinStatusFilter = "pending" | "approved" | "rejected";

const JOIN_STATUS_CODE: Record<JoinStatusFilter, number> = {
  pending: 0,
  approved: 1,
  rejected: 2,
};

function formatTime(ts?: number): string | null {
  if (!ts || ts <= 0) return null;
  const ms = ts < 1e12 ? ts * 1000 : ts;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

interface ManageSafetyPanelProps {
  communityId: string;
  communityName: string;
  canApproveJoin: boolean;
  canModerate: boolean;
}

export function ManageSafetyPanel({
  communityId,
  communityName,
  canApproveJoin,
  canModerate,
}: ManageSafetyPanelProps) {
  const { client } = useMistoSdk();
  const [globalJoinRequests, setGlobalJoinRequests] = useAtom(joinRequestsAtom);
  const globalJoinRequestsRef = useRef(globalJoinRequests);
  globalJoinRequestsRef.current = globalJoinRequests;
  const setToast = useSetAtom(toastAtom);

  const [subTab, setSubTab] = useState<SafetySubTab>(canApproveJoin ? "joins" : "bans");

  // 按 ID 快捷风控
  const [quickUserId, setQuickUserId] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);

  // 入宇审批（服务端分页）
  const [joinStatus, setJoinStatus] = useState<JoinStatusFilter>("pending");
  const [joinPage, setJoinPage] = useState(1);
  const [joinRecords, setJoinRecords] = useState<CmtyJoinRow[]>([]);
  const [joinTotal, setJoinTotal] = useState(globalJoinRequests.length);
  const [joinLoading, setJoinLoading] = useState(false);

  // 封禁名单（服务端分页）
  const [banPage, setBanPage] = useState(1);
  const [bannedRows, setBannedRows] = useState<CmtyMemberRow[]>([]);
  const [bannedTotal, setBannedTotal] = useState(0);
  const [banLoading, setBanLoading] = useState(false);

  // 禁言名单（服务端分页 + 关键词搜索）
  const [muteKeywordInput, setMuteKeywordInput] = useState("");
  const [muteKeyword, setMuteKeyword] = useState("");
  const [mutePage, setMutePage] = useState(1);
  const [mutedRows, setMutedRows] = useState<CmtyMemberRow[]>([]);
  const [mutedTotal, setMutedTotal] = useState(0);
  const [muteLoading, setMuteLoading] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMuteKeyword(muteKeywordInput.trim());
      setMutePage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [muteKeywordInput]);

  const fetchJoins = useCallback(async () => {
    if (!communityId || !canApproveJoin) return;
    if (!client) {
      const fallbackList = globalJoinRequestsRef.current;
      setJoinTotal(fallbackList.length);
      setJoinRecords(
        fallbackList.map((r, idx) => ({
          requestId: r.numericRequestId ?? idx + 1,
          cmtyId: communityId,
          userId: r.id,
          nickname: r.name,
          requestMessage: r.note,
          requestTime: Date.now(),
          status: 0,
        })),
      );
      return;
    }
    setJoinLoading(true);
    try {
      const res = await client.cmty.listJoins(communityId, {
        status: JOIN_STATUS_CODE[joinStatus],
        page: joinPage,
        pageSize: PAGE_SIZE,
      });
      const records = res.records ?? [];
      setJoinRecords(records);
      setJoinTotal(res.total ?? records.length);
      if (joinStatus === "pending" && joinPage === 1) {
        setGlobalJoinRequests(
          records.map((r) => ({
            id: String(r.requestId),
            numericRequestId: r.requestId,
            name: r.nickname?.trim() || r.userId,
            cosmosName: communityName,
            note: r.requestMessage?.trim() || "申请加入社群",
            time: formatTime(r.requestTime) ?? "刚刚",
          })),
        );
      }
    } catch (err) {
      setToast(err instanceof Error ? `拉取审批列表失败：${err.message}` : "拉取审批列表失败");
    } finally {
      setJoinLoading(false);
    }
  }, [
    canApproveJoin,
    client,
    communityId,
    communityName,
    joinPage,
    joinStatus,
    setGlobalJoinRequests,
    setToast,
  ]);

  const fetchBans = useCallback(async () => {
    if (!communityId || !client) return;
    setBanLoading(true);
    try {
      const res = await client.cmty.bannedMembers(communityId, {
        page: banPage,
        pageSize: PAGE_SIZE,
      });
      setBannedRows(res.members ?? []);
      setBannedTotal(res.total ?? (res.members?.length ?? 0));
    } catch (err) {
      setToast(err instanceof Error ? `拉取封禁名单失败：${err.message}` : "拉取封禁名单失败");
    } finally {
      setBanLoading(false);
    }
  }, [banPage, client, communityId, setToast]);

  const fetchMutes = useCallback(async () => {
    if (!communityId || !client) return;
    setMuteLoading(true);
    try {
      const res = await client.cmty.listMembers({
        communityId,
        isMuted: true,
        keyword: muteKeyword || undefined,
        page: mutePage,
        pageSize: PAGE_SIZE,
      });
      const rawMembers = res.members ?? [];
      const onlyMuted = rawMembers.filter((m) => Boolean(m.isMuted));
      setMutedRows(onlyMuted);
      setMutedTotal(
        onlyMuted.length < rawMembers.length ? onlyMuted.length : (res.total ?? onlyMuted.length),
      );
    } catch (err) {
      setToast(err instanceof Error ? `拉取禁言名单失败：${err.message}` : "拉取禁言名单失败");
    } finally {
      setMuteLoading(false);
    }
  }, [client, communityId, muteKeyword, mutePage, setToast]);

  useEffect(() => {
    if (subTab === "joins") void fetchJoins();
  }, [subTab, fetchJoins]);

  useEffect(() => {
    if (subTab === "bans") void fetchBans();
  }, [subTab, fetchBans]);

  useEffect(() => {
    if (subTab === "mutes") void fetchMutes();
  }, [subTab, fetchMutes]);

  async function handleReviewJoin(rec: CmtyJoinRow, approve: boolean) {
    if (client) {
      try {
        if (approve) {
          await client.cmty.approveJoin(communityId, rec.requestId);
        } else {
          await client.cmty.rejectJoin(communityId, rec.requestId);
        }
      } catch (err) {
        setToast(err instanceof Error ? `审批失败：${err.message}` : "审批失败");
        return;
      }
    }
    setGlobalJoinRequests((prev) =>
      prev.filter((r) => r.numericRequestId !== rec.requestId && r.id !== String(rec.requestId)),
    );
    setToast(
      approve
        ? `已通过 ${rec.nickname || rec.userId} 的入群申请`
        : `已拒绝 ${rec.nickname || rec.userId} 的入群申请`,
    );
    void fetchJoins();
  }

  async function handleQuickModerate(action: "mute" | "kick" | "ban") {
    const uid = quickUserId.trim();
    if (!uid || !client) return;
    setQuickBusy(true);
    try {
      if (action === "mute") {
        const oneHourLater = Math.floor(Date.now() / 1000) + 3600;
        await client.cmty.mute(communityId, uid, true, oneHourLater);
        setToast(`已对 ${uid} 执行 1 小时禁言`);
        if (subTab === "mutes") void fetchMutes();
      } else if (action === "kick") {
        await client.cmty.kick(communityId, uid);
        setToast(`已将 ${uid} 移出社群`);
      } else {
        await client.cmty.ban(communityId, uid, true, undefined, "管理员快捷风控封禁");
        setToast(`已永久封禁 ${uid}`);
        if (subTab === "bans") void fetchBans();
      }
      setQuickUserId("");
    } catch (err) {
      setToast(err instanceof Error ? `处置失败：${err.message}` : "风控处置失败");
    } finally {
      setQuickBusy(false);
    }
  }

  const joinTotalPages = Math.max(1, Math.ceil(joinTotal / PAGE_SIZE));
  const banTotalPages = Math.max(1, Math.ceil(bannedTotal / PAGE_SIZE));
  const muteTotalPages = Math.max(1, Math.ceil(mutedTotal / PAGE_SIZE));

  const subTabOptions: { value: SafetySubTab; label: string }[] = [
    ...(canApproveJoin
      ? [
          {
            value: "joins" as const,
            label:
              joinStatus === "pending" && joinTotal > 0
                ? `入群审批 (${joinTotal})`
                : "入群审批",
          },
        ]
      : []),
    { value: "bans", label: bannedTotal > 0 ? `封禁名单 (${bannedTotal})` : "封禁名单" },
    { value: "mutes", label: mutedTotal > 0 ? `禁言名单 (${mutedTotal})` : "禁言名单" },
  ];

  return (
    <div className="space-y-4">
      {/* 万人社群按用户 ID 快捷风控栏 */}
      {canModerate && (
        <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--e-text)]">
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--e-accent)]" />
            按用户 ID 快捷风控
            <span className="font-normal text-[var(--e-text-3)]">
              （无需翻页，收到举报 ID 即可秒级处置）
            </span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <input
              value={quickUserId}
              onChange={(e) => setQuickUserId(e.target.value)}
              placeholder="输入目标用户 ID…"
              className="h-8.5 min-w-0 w-full rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-3 text-[12.5px] text-[var(--e-text)] placeholder:text-[var(--e-text-3)] focus:border-[var(--e-accent)] focus:outline-none sm:min-w-[200px] sm:flex-1"
            />
            <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="soft"
              size="sm"
              disabled={!quickUserId.trim() || quickBusy || !client}
              onClick={() => void handleQuickModerate("mute")}
            >
              <VolumeX className="h-3 w-3" />
              禁言 1h
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!quickUserId.trim() || quickBusy || !client}
              onClick={() => void handleQuickModerate("kick")}
            >
              <UserMinus className="h-3 w-3" />
              踢出
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={!quickUserId.trim() || quickBusy || !client}
              onClick={() => void handleQuickModerate("ban")}
            >
              <Ban className="h-3 w-3" />
              永久封禁
            </Button>
            </div>
          </div>
        </div>
      )}

      {/* 子队列切换：入宇审批 / 封禁名单 / 禁言名单 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl value={subTab} onChange={setSubTab} options={subTabOptions} />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (subTab === "joins") void fetchJoins();
            else if (subTab === "bans") void fetchBans();
            else void fetchMutes();
          }}
          disabled={joinLoading || banLoading || muteLoading}
          aria-label="刷新当前风控队列"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${joinLoading || banLoading || muteLoading ? "animate-spin" : ""}`}
          />
          刷新
        </Button>
      </div>

      {/* 1. 入宇审批队列 */}
      {subTab === "joins" && canApproveJoin && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: "pending", label: "待审批" },
                  { id: "approved", label: "已通过" },
                  { id: "rejected", label: "已拒绝" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setJoinStatus(s.id);
                    setJoinPage(1);
                  }}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    joinStatus === s.id
                      ? "bg-[var(--e-accent-soft)] text-[var(--e-accent)]"
                      : "bg-[var(--e-surface-soft)] text-[var(--e-text-2)] hover:text-[var(--e-text)]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <span className="text-[var(--e-text-3)]">共 {joinTotal.toLocaleString()} 条记录</span>
          </div>

          <div className="divide-y divide-[var(--e-border-subtle)] rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-solid)]">
            {joinLoading && joinRecords.length === 0 ? (
              <div className="p-8 text-center text-[12.5px] text-[var(--e-text-3)]">
                正在加载审批记录…
              </div>
            ) : joinRecords.length === 0 ? (
              <div className="p-8 text-center text-[12.5px] text-[var(--e-text-3)]">
                <UserCheck className="mx-auto mb-2 h-5 w-5 text-[var(--e-text-3)] opacity-60" />
                当前筛选下没有入群申请记录
              </div>
            ) : (
              joinRecords.map((rec) => {
                const reqTime = formatTime(rec.requestTime);
                return (
                  <div
                    key={rec.requestId}
                    className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[13px] font-semibold text-[var(--e-text)]">
                          {rec.nickname?.trim() || rec.userId}
                        </span>
                        <span className="text-[11px] text-[var(--e-text-3)]">ID: {rec.userId}</span>
                        {reqTime && (
                          <span className="text-[11px] text-[var(--e-text-3)]">· {reqTime}</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[12px] text-[var(--e-text-2)]">
                        {rec.requestMessage?.trim() || "未填写申请附言"}
                      </div>
                    </div>

                    {joinStatus === "pending" && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleReviewJoin(rec, false)}
                        >
                          拒绝
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => void handleReviewJoin(rec, true)}
                        >
                          通过
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {joinTotalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-[12px]">
              <Button
                variant="ghost"
                size="sm"
                disabled={joinPage <= 1 || joinLoading}
                onClick={() => setJoinPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一页
              </Button>
              <span className="tabular-nums text-[var(--e-text-3)]">
                第 {joinPage} / {joinTotalPages} 页
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={joinPage >= joinTotalPages || joinLoading}
                onClick={() => setJoinPage((p) => Math.min(joinTotalPages, p + 1))}
              >
                下一页
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 2. 封禁名单 */}
      {subTab === "bans" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-[var(--e-text-3)]">
            <span className="inline-flex items-center gap-1.5">
              <Ban className="h-3.5 w-3.5 text-[var(--e-danger)]" />
              共 <strong className="font-semibold text-[var(--e-text)]">{bannedTotal.toLocaleString()}</strong> 位已封禁成员
            </span>
          </div>

          <div className="divide-y divide-[var(--e-border-subtle)] rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-solid)]">
            {banLoading && bannedRows.length === 0 ? (
              <div className="p-8 text-center text-[12.5px] text-[var(--e-text-3)]">
                正在加载封禁名单…
              </div>
            ) : bannedRows.length === 0 ? (
              <div className="p-8 text-center text-[12.5px] text-[var(--e-text-3)]">
                当前没有被封禁的成员
              </div>
            ) : (
              bannedRows.map((bm) => {
                const untilStr = formatTime(bm.banUntil);
                return (
                  <div
                    key={bm.userId}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-[var(--e-text)]">
                          {bm.nickname?.trim() || bm.userId}
                        </span>
                        <span className="rounded bg-[var(--e-danger-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--e-danger)]">
                          {untilStr ? `封禁至 ${untilStr}` : "永久封禁"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--e-text-3)]">ID: {bm.userId}</div>
                    </div>
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={async () => {
                        if (!client) return;
                        try {
                          await client.cmty.ban(communityId, bm.userId, false);
                          setToast(`已解除 ${bm.nickname || bm.userId} 的封禁`);
                          void fetchBans();
                        } catch (err) {
                          setToast(err instanceof Error ? `解封失败：${err.message}` : "解封失败");
                        }
                      }}
                    >
                      解除封禁
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {banTotalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-[12px]">
              <Button
                variant="ghost"
                size="sm"
                disabled={banPage <= 1 || banLoading}
                onClick={() => setBanPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一页
              </Button>
              <span className="tabular-nums text-[var(--e-text-3)]">
                第 {banPage} / {banTotalPages} 页
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={banPage >= banTotalPages || banLoading}
                onClick={() => setBanPage((p) => Math.min(banTotalPages, p + 1))}
              >
                下一页
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 3. 禁言名单 */}
      {subTab === "mutes" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--e-text-3)]" />
              <input
                value={muteKeywordInput}
                onChange={(e) => setMuteKeywordInput(e.target.value)}
                placeholder="在禁言名单中搜索昵称或 ID…"
                className="h-8.5 w-full rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] pr-8 pl-8.5 text-[12.5px] text-[var(--e-text)] placeholder:text-[var(--e-text-3)] focus:border-[var(--e-accent)] focus:outline-none"
              />
              {muteKeywordInput && (
                <button
                  type="button"
                  onClick={() => setMuteKeywordInput("")}
                  aria-label="清空搜索"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[var(--e-text-3)] hover:text-[var(--e-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <span className="text-[12px] text-[var(--e-text-3)]">
              共 {mutedTotal.toLocaleString()} 位已禁言
            </span>
          </div>

          <div className="divide-y divide-[var(--e-border-subtle)] rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-solid)]">
            {muteLoading && mutedRows.length === 0 ? (
              <div className="p-8 text-center text-[12.5px] text-[var(--e-text-3)]">
                正在加载禁言名单…
              </div>
            ) : mutedRows.length === 0 ? (
              <div className="p-8 text-center text-[12.5px] text-[var(--e-text-3)]">
                当前没有被禁言的成员
              </div>
            ) : (
              mutedRows.map((m) => {
                const untilStr = formatTime(m.muteUntil);
                return (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-[var(--e-text)]">
                          {m.nickname?.trim() || m.userId}
                        </span>
                        <span className="rounded bg-[rgba(217,119,6,0.12)] px-1.5 py-0.5 text-[10px] font-medium text-[#b45309]">
                          {untilStr ? `禁言至 ${untilStr}` : "永久禁言"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--e-text-3)]">ID: {m.userId}</div>
                    </div>
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={async () => {
                        if (!client) return;
                        try {
                          await client.cmty.mute(communityId, m.userId, false);
                          setToast(`已解除 ${m.nickname || m.userId} 的禁言`);
                          void fetchMutes();
                        } catch (err) {
                          setToast(err instanceof Error ? `解禁失败：${err.message}` : "解禁失败");
                        }
                      }}
                    >
                      解除禁言
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {muteTotalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-[12px]">
              <Button
                variant="ghost"
                size="sm"
                disabled={mutePage <= 1 || muteLoading}
                onClick={() => setMutePage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一页
              </Button>
              <span className="tabular-nums text-[var(--e-text-3)]">
                第 {mutePage} / {muteTotalPages} 页
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={mutePage >= muteTotalPages || muteLoading}
                onClick={() => setMutePage((p) => Math.min(muteTotalPages, p + 1))}
              >
                下一页
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
