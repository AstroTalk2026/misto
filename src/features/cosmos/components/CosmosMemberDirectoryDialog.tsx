"use client";
/** 社群成员列表弹窗（面向全体成员，支持万人社群服务端检索与分页浏览，不跳转管理后台）。 */
import { useCallback, useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import { ChevronLeft, ChevronRight, Search, Users, X } from "lucide-react";
import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { pickAvatarColor } from "@/adapters/sdk/mistoSdkSync";
import { resolveCommunityRoleName, type CosmosRole } from "@/features/cosmos/permissions";
import { cosmosMembersAtom } from "@/features/cosmos/model/mistoStore";

type SdkClient = NonNullable<ReturnType<typeof useMistoSdk>["client"]>;
type CmtyMemberRow = Awaited<ReturnType<SdkClient["cmty"]["listMembers"]>>["members"][number];

const PAGE_SIZE = 20;

function resolveRoleCode(m: CmtyMemberRow, roles: readonly CosmosRole[]): string {
  const candidates = [...(m.roleCodes ?? []), ...(m.roles ?? []).map((r) => r.code)];
  if (m.role === 2 || candidates.some((c) => c === "cmty_owner" || c === "owner")) {
    return "owner";
  }
  for (const code of candidates) {
    const matched = roles.find((r) => r.code === code || r.serverCode === code);
    if (matched) return matched.code;
  }
  if (m.role === 1 || candidates.some((c) => c === "cmty_admin" || c === "admin")) {
    return "admin";
  }
  return "member";
}

interface CosmosMemberDirectoryDialogProps {
  open: boolean;
  onClose: () => void;
  communityId: string;
  communityName: string;
  roles: readonly CosmosRole[];
}

export function CosmosMemberDirectoryDialog({
  open,
  onClose,
  communityId,
  communityName,
  roles,
}: CosmosMemberDirectoryDialogProps) {
  const { client } = useMistoSdk();
  const cachedMembers = useAtomValue(cosmosMembersAtom);

  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<CmtyMemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setKeyword(keywordInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [keywordInput, open]);

  const fetchMembers = useCallback(async () => {
    if (!open || !communityId) return;
    if (!client) {
      const q = keyword.toLowerCase();
      const filtered = cachedMembers.filter((m) =>
        q ? m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) : true,
      );
      const start = (page - 1) * PAGE_SIZE;
      setTotal(filtered.length);
      setRows(
        filtered.slice(start, start + PAGE_SIZE).map((m) => ({
          userId: m.id,
          nickname: m.name,
          avatar: m.avatarUrl,
          role: m.roleCode === "owner" ? 2 : m.roleCode === "admin" ? 1 : 0,
          roleCodes: [m.roleCode],
        })),
      );
      return;
    }

    setLoading(true);
    try {
      const res = await client.cmty.listMembers({
        communityId,
        keyword: keyword || undefined,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(res.members ?? []);
      setTotal(res.total ?? (res.members?.length ?? 0));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [cachedMembers, client, communityId, keyword, open, page]);

  useEffect(() => {
    void fetchMembers();
  }, [fetchMembers]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`${communityName} · 成员列表`}
      subtitle={`共 ${total.toLocaleString()} 位成员`}
      size="lg"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--e-muted)]" />
          <input
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            placeholder="搜索成员昵称或 ID…"
            className="h-9 w-full rounded-[10px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] pr-8 pl-8.5 text-[12.5px] text-[var(--e-ink)] placeholder:text-[var(--e-muted)] focus:border-[var(--e-accent)] focus:outline-none"
          />
          {keywordInput && (
            <button
              type="button"
              onClick={() => setKeywordInput("")}
              aria-label="清空搜索"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[var(--e-muted)] hover:text-[var(--e-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="divide-y divide-[var(--e-border-subtle)] rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface)]">
          {loading && rows.length === 0 ? (
            <div className="p-8 text-center text-[12.5px] text-[var(--e-muted)]">
              正在加载成员列表…
            </div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-[12.5px] text-[var(--e-muted)]">
              <Users className="mx-auto mb-2 h-5 w-5 opacity-50" />
              {keyword ? "未找到匹配的成员" : "暂无成员数据"}
            </div>
          ) : (
            rows.map((m) => {
              const displayName = m.nickname?.trim() || m.userId;
              const roleCode = resolveRoleCode(m, roles);
              const roleLabel = resolveCommunityRoleName(roles, roleCode);
              return (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MistoAvatar
                      src={m.avatar}
                      fallback={Array.from(displayName)[0]?.toUpperCase() || "M"}
                      bg={pickAvatarColor(m.userId)}
                      alt={displayName}
                      className="h-8 w-8 shrink-0 rounded-full text-[12px]"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[var(--e-ink)]">
                        {displayName}
                      </div>
                      {displayName !== m.userId && (
                        <div className="truncate text-[11px] text-[var(--e-muted)]">
                          ID: {m.userId}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-[7px] bg-[var(--e-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--e-ink2)]">
                    {roleLabel}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-1 text-[12px]">
            <Button
              variant="ghost"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              上一页
            </Button>
            <span className="tabular-nums text-[var(--e-muted)]">
              第 {page} / {totalPages} 页
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              下一页
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}
