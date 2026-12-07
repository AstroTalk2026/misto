"use client";
/** 全站个人「我的收藏」独立弹窗：集中查看跨社群收藏的干货帖子、阅读全文并支持一键取消收藏。 */
import { useCallback, useEffect, useState } from "react";
import { useSetAtom } from "jotai";
import { ArrowLeft, Bookmark, BookmarkX, Loader2, RefreshCw } from "lucide-react";
import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { formatShortTime, resolveUserNames } from "@/adapters/sdk/mistoSdkSync";
import { createRequestId } from "@/adapters/sdk/mistoBridge";
import { toastAtom } from "@/features/cosmos/model/mistoStore";

interface GlobalBookmarkItem {
  id: string;
  channelId: string;
  title: string;
  authorId: string;
  authorName: string;
  time: string;
  excerpt: string;
  tags: string[];
  likes: number;
  commentCount: number;
}

export function GlobalBookmarksDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { client } = useMistoSdk();
  const setToast = useSetAtom(toastAtom);

  const [items, setItems] = useState<GlobalBookmarkItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<GlobalBookmarkItem | null>(null);
  const [detailBody, setDetailBody] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);

  const loadBookmarks = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    try {
      const page = await client.cmch.listMyBookmarks({ limit: 50 });
      const raw = page.items ?? [];
      const authorIds = Array.from(new Set(raw.map((a) => a.authorId).filter(Boolean)));
      const nameMap =
        authorIds.length > 0 ? await resolveUserNames(client, authorIds) : new Map<string, string>();
      setItems(
        raw.map((a) => ({
          id: a.articleId,
          channelId: a.channelId,
          title: a.title || "未命名干货帖",
          authorId: a.authorId,
          authorName: nameMap.get(a.authorId) || a.authorId,
          time: formatShortTime(a.createdAt),
          excerpt: a.excerpt || "",
          tags: (a.tags ?? []).filter(Boolean),
          likes: a.reactionCount ?? 0,
          commentCount: a.commentCount ?? 0,
        })),
      );
    } catch (err) {
      setToast(err instanceof Error ? `加载收藏失败：${err.message}` : "加载收藏失败");
    } finally {
      setLoading(false);
    }
  }, [client, setToast]);

  useEffect(() => {
    if (!open) {
      setActiveItem(null);
      setDetailBody("");
      return;
    }
    void loadBookmarks();
  }, [open, loadBookmarks]);

  const handleOpenDetail = async (item: GlobalBookmarkItem) => {
    setActiveItem(item);
    setDetailBody(item.excerpt);
    if (!client || !item.channelId) return;
    setDetailLoading(true);
    try {
      const full = await client.cmch.getArticle(item.channelId, item.id);
      if (full?.body?.trim()) {
        setDetailBody(full.body);
      } else if (full?.excerpt?.trim()) {
        setDetailBody(full.excerpt);
      }
    } catch {
      /* 保留摘要兜底 */
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRemoveBookmark = async (item: GlobalBookmarkItem) => {
    if (!client || removingId) return;
    setRemovingId(item.id);
    try {
      await client.cmch.removeMyBookmark({
        articleId: item.id,
        requestId: createRequestId("unbm"),
      });
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      if (activeItem?.id === item.id) {
        setActiveItem(null);
        setDetailBody("");
      }
      setToast("已取消收藏");
    } catch (err) {
      setToast(err instanceof Error ? `取消收藏失败：${err.message}` : "取消收藏失败");
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={activeItem ? activeItem.title : "我的收藏"}
      subtitle={
        activeItem
          ? `${activeItem.authorName} · ${activeItem.time}`
          : "跨社群收藏的全部干货帖，集中归档随时回看"
      }
      size="lg"
      footer={
        activeItem ? (
          <div className="flex w-full items-center justify-between gap-2">
            <Button
              variant="glass"
              size="sm"
              onClick={() => {
                setActiveItem(null);
                setDetailBody("");
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回收藏列表</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={removingId === activeItem.id}
              onClick={() => void handleRemoveBookmark(activeItem)}
            >
              <BookmarkX className="h-3.5 w-3.5" />
              <span>{removingId === activeItem.id ? "处理中…" : "取消收藏"}</span>
            </Button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => void loadBookmarks()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>刷新</span>
            </Button>
            <Button variant="primary" size="sm" onClick={onClose}>
              关闭
            </Button>
          </div>
        )
      }
    >
      {activeItem ? (
        <div className="max-h-[58vh] space-y-3 overflow-y-auto pr-1">
          {activeItem.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activeItem.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[var(--e-active)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--e-accent)]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
          {detailLoading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-[var(--e-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>正在加载正文…</span>
            </div>
          ) : (
            <div className="whitespace-pre-wrap rounded-[12px] border border-[var(--e-border)] bg-[var(--e-bg)] p-4 text-[13px] leading-relaxed text-[var(--e-ink)]">
              {detailBody || "暂无正文内容"}
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--e-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>正在加载全站收藏…</span>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--e-border)] bg-[var(--e-bg)] py-12 text-center">
          <Bookmark className="mb-2 h-6 w-6 text-[var(--e-muted)]/60" />
          <p className="text-[13px] font-medium text-[var(--e-ink2)]">还没有收藏任何干货帖</p>
          <p className="mt-1 text-[11.5px] text-[var(--e-muted)]">
            在任意社群的干货区点击「收藏」，都会统一汇总到这里
          </p>
        </div>
      ) : (
        <div className="max-h-[58vh] space-y-2.5 overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="group flex items-start justify-between gap-3 rounded-[14px] border border-[var(--e-border)] bg-[var(--e-surface)] p-3.5 transition hover:border-[var(--e-accent)]/40"
            >
              <button
                type="button"
                onClick={() => void handleOpenDetail(item)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-[13.5px] font-semibold text-[var(--e-ink)] group-hover:text-[var(--e-accent)]">
                    {item.title}
                  </span>
                  {item.tags.slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-[var(--e-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--e-muted)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                {item.excerpt && (
                  <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--e-ink2)]">
                    {item.excerpt}
                  </p>
                )}
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[var(--e-muted)]">
                  <span>{item.authorName}</span>
                  <span>·</span>
                  <span>{item.time}</span>
                  <span>·</span>
                  <span>{item.likes} 赞</span>
                  <span>·</span>
                  <span>{item.commentCount} 评论</span>
                </div>
              </button>
              <button
                type="button"
                disabled={removingId === item.id}
                onClick={() => void handleRemoveBookmark(item)}
                title="取消收藏"
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-bg)] px-2 py-1 text-[11px] text-[var(--e-ink2)] transition hover:border-[var(--e-danger)] hover:text-[var(--e-danger)] disabled:opacity-45"
              >
                <BookmarkX className="h-3 w-3" />
                <span>取消</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
