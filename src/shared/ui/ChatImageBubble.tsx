"use client";
/** 统一聊天图片消息气泡：支持 AES-256-GCM 加密图自动解密下载、加载骨架占位、加载失败默认占位卡片（点击重新拉取）、自己发图保留本地预览并在图上叠加发送中/失败重发标记。 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Image as ImageIcon, ImageOff, Loader2, RefreshCw, X } from "lucide-react";
import { BACK_PRIORITY, useBackLayer } from "@/shared/lib/backNavigation";

export interface ChatImageBubbleProps {
  /** 主图片地址（远端 URL 或本地 blob: URL） */
  src: string;
  /** 本端刚发送时的本地 blob: 兜底预览，远端地址加载失败或加密图本地直显时自动使用 */
  localFallbackUrl?: string;
  /** 是否优先通过 SDK downloadChatAttachment 拉取（AES-256-GCM 加密图片必须走 SDK 解密，不能直接交给 <img>） */
  preferSdkDownload?: boolean;
  alt?: string;
  /** 发送状态：上传/发送中 或 发送失败 */
  sendStatus?: "sending" | "failed";
  sendError?: string;
  /** 点击图片上的「重发」按钮回调 */
  onRetrySend?: () => void;
  /** 通过 SDK 拉取/解密图片字节并返回本地 blob: URL */
  onReloadRemote?: () => Promise<string | null>;
  /** 会话序号等下载前置条件补齐后变化，用于让首帧失败的加密图自动重拉 */
  reloadKey?: string | number;
  onImageLoad?: () => void;
  maxClassName?: string;
}

function appendRetryParam(url: string, attempt: number): string {
  if (!url || url.startsWith("blob:") || url.startsWith("data:")) return url;
  try {
    const u = new URL(
      url,
      typeof window !== "undefined" ? window.location.origin : "http://localhost",
    );
    u.searchParams.set("_retry", `${attempt}_${Date.now()}`);
    return u.toString();
  } catch {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}_retry=${attempt}_${Date.now()}`;
  }
}

export function ChatImageBubble({
  src,
  localFallbackUrl,
  preferSdkDownload = false,
  alt = "图片消息",
  sendStatus,
  sendError,
  onRetrySend,
  onReloadRemote,
  reloadKey,
  onImageLoad,
  maxClassName = "max-h-[240px] max-w-[240px]",
}: ChatImageBubbleProps) {
  // 如果有本地 blob 预览且是加密图，直接优先展示本地明文预览（发图零延迟且绝不裂图）
  const initialDirectSrc =
    src.startsWith("blob:")
      ? src
      : preferSdkDownload && localFallbackUrl
        ? localFallbackUrl
        : preferSdkDownload
          ? ""
          : src;

  const [activeSrc, setActiveSrc] = useState(initialDirectSrc);
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">(
    initialDirectSrc.startsWith("blob:") ? "loaded" : "loading",
  );
  const [reloading, setReloading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // 站内大图预览：支持返回手势 / Esc / 点击遮罩关闭
  useBackLayer(previewOpen, () => setPreviewOpen(false), BACK_PRIORITY.lightbox);
  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [previewOpen]);

  const attemptRef = useRef(0);
  const autoRefreshTriedRef = useRef(false);
  const usedLocalFallbackRef = useRef(false);
  const ownedBlobUrlRef = useRef<string | null>(null);
  const onReloadRemoteRef = useRef(onReloadRemote);
  onReloadRemoteRef.current = onReloadRemote;

  const replaceOwnedBlob = useCallback((nextUrl: string) => {
    if (ownedBlobUrlRef.current && ownedBlobUrlRef.current !== nextUrl) {
      try {
        URL.revokeObjectURL(ownedBlobUrlRef.current);
      } catch {
        /* ignore */
      }
    }
    if (nextUrl.startsWith("blob:")) {
      ownedBlobUrlRef.current = nextUrl;
    }
  }, []);

  // 卸载时释放内部通过 SDK 下载解密生成的 blob URL
  useEffect(() => {
    return () => {
      if (ownedBlobUrlRef.current) {
        try {
          URL.revokeObjectURL(ownedBlobUrlRef.current);
        } catch {
          /* ignore */
        }
        ownedBlobUrlRef.current = null;
      }
    };
  }, []);

  // 当 src 或 preferSdkDownload 变化时初始化加载
  useEffect(() => {
    let cancelled = false;
    usedLocalFallbackRef.current = false;
    autoRefreshTriedRef.current = false;
    attemptRef.current = 0;

    if (src.startsWith("blob:")) {
      setActiveSrc(src);
      setLoadState("loaded");
      return;
    }

    if (preferSdkDownload && localFallbackUrl) {
      usedLocalFallbackRef.current = true;
      setActiveSrc(localFallbackUrl);
      setLoadState("loaded");
      return;
    }

    if (preferSdkDownload && onReloadRemoteRef.current) {
      setActiveSrc("");
      setLoadState("loading");
      autoRefreshTriedRef.current = true;
      void onReloadRemoteRef
        .current()
        .then((resolved) => {
          if (cancelled) return;
          if (resolved) {
            replaceOwnedBlob(resolved);
            setActiveSrc(resolved);
          } else {
            setLoadState("error");
          }
        })
        .catch(() => {
          if (!cancelled) setLoadState("error");
        });
      return () => {
        cancelled = true;
      };
    }

    setActiveSrc(src);
    setLoadState("loading");
    return () => {
      cancelled = true;
    };
  }, [src, preferSdkDownload, localFallbackUrl, replaceOwnedBlob, reloadKey]);

  const handleImgError = () => {
    // 1. 本端刚发的图若远端加载失败，直接回退本地 blob 预览
    if (localFallbackUrl && !usedLocalFallbackRef.current && activeSrc !== localFallbackUrl) {
      usedLocalFallbackRef.current = true;
      setActiveSrc(localFallbackUrl);
      setLoadState("loaded");
      return;
    }
    // 2. 首次加载失败时自动静默尝试 1 次 SDK downloadChatAttachment（命中本地缓存或自动刷新过期签名）
    if (!autoRefreshTriedRef.current && onReloadRemoteRef.current) {
      autoRefreshTriedRef.current = true;
      setLoadState("loading");
      void onReloadRemoteRef
        .current()
        .then((refreshed) => {
          if (refreshed) {
            replaceOwnedBlob(refreshed);
            setActiveSrc(refreshed);
          } else {
            setLoadState("error");
          }
        })
        .catch(() => {
          setLoadState("error");
        });
      return;
    }
    setLoadState("error");
    setReloading(false);
  };

  const handleImgLoad = () => {
    setLoadState("loaded");
    setReloading(false);
    // 加载态下图片是绝对定位+透明，等 React 切回正常布局后再通知外部滚动，
    // 否则会按骨架高度计算，图片下半截可能露不出来。
    window.setTimeout(() => onImageLoad?.(), 0);
  };

  const handleReload = async () => {
    if (reloading) return;
    setReloading(true);
    setLoadState("loading");
    attemptRef.current += 1;

    try {
      if (onReloadRemoteRef.current) {
        const refreshed = await onReloadRemoteRef.current();
        if (refreshed) {
          replaceOwnedBlob(refreshed);
          setActiveSrc(refreshed);
          return;
        }
      }
    } catch {
      /* 忽略并判断是否可回退裸链 */
    }

    // 加密图密文不可裸链交给 <img>，拉取失败保持失败占位态
    if (preferSdkDownload) {
      setLoadState("error");
      setReloading(false);
      return;
    }
    setActiveSrc(appendRetryParam(src, attemptRef.current));
  };

  // 加载失败：展示默认失败占位图卡片，点击重新拉取
  if (loadState === "error") {
    return (
      <button
        type="button"
        onClick={() => void handleReload()}
        title="图片加载失败，点击重新拉取"
        className="group flex h-[136px] w-[196px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-[var(--e-border-strong)] bg-[var(--e-subtle)] px-3 text-center transition hover:border-[var(--e-accent)] hover:bg-[var(--e-hover)]"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--e-surface)] text-[var(--e-muted)] shadow-xs transition group-hover:text-[var(--e-accent)]">
          <ImageOff className="h-5 w-5" />
        </div>
        <div className="space-y-0.5">
          <div className="text-[12px] font-medium text-[var(--e-ink2)]">图片加载失败</div>
          <div className="inline-flex items-center gap-1 text-[11px] text-[var(--e-accent)]">
            <RefreshCw className="h-3 w-3" />
            <span>点击重新拉取</span>
          </div>
        </div>
      </button>
    );
  }

  return (
    <div className="relative inline-block overflow-hidden rounded-[10px] bg-[var(--e-subtle)]">
      {/* 加载中骨架占位 */}
      {loadState === "loading" && (
        <div className="flex h-[148px] w-[196px] animate-pulse flex-col items-center justify-center gap-1.5 rounded-[10px] bg-[var(--e-subtle)] text-[var(--e-muted)]">
          {reloading || preferSdkDownload ? (
            <Loader2 className="h-5 w-5 animate-spin text-[var(--e-accent)]" />
          ) : (
            <ImageIcon className="h-5 w-5 opacity-60" />
          )}
          <span className="text-[11px]">{reloading ? "重新拉取中…" : "图片加载中…"}</span>
        </div>
      )}

      {/* 实际图片：仅在 activeSrc 非空时渲染 <img>，避免空 src 报错 */}
      {activeSrc &&
        (sendStatus === "failed" ? (
          <img
            src={activeSrc}
            alt={alt}
            loading={activeSrc.startsWith("blob:") ? "eager" : "lazy"}
            onLoad={handleImgLoad}
            onError={handleImgError}
            className={`block ${maxClassName} rounded-[10px] object-cover transition ${
              loadState === "loading"
                ? "pointer-events-none absolute inset-0 opacity-0"
                : "opacity-85"
            }`}
          />
        ) : (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            aria-label="查看大图"
            className={`block cursor-zoom-in border-0 bg-transparent p-0 ${
              loadState === "loading" ? "pointer-events-none" : ""
            }`}
          >
            <img
              src={activeSrc}
              alt={alt}
              loading={activeSrc.startsWith("blob:") ? "eager" : "lazy"}
              onLoad={handleImgLoad}
              onError={handleImgError}
              className={`block ${maxClassName} rounded-[10px] object-cover transition ${
                loadState === "loading"
                  ? "pointer-events-none absolute inset-0 opacity-0"
                  : sendStatus === "sending"
                    ? "opacity-75"
                    : ""
              }`}
            />
          </button>
        ))}

      {/* 发送中遮罩 */}
      {sendStatus === "sending" && loadState === "loaded" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>上传中…</span>
          </span>
        </div>
      )}

      {/* 发送失败遮罩：保留图片预览，直接在图上叠加失败标记与重发按钮 */}
      {sendStatus === "failed" && loadState === "loaded" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/45 p-2 text-center backdrop-blur-[1px]">
          <span className="inline-flex items-center gap-1 rounded-full bg-red-600/90 px-2 py-0.5 text-[10.5px] font-medium text-white shadow-sm">
            <AlertCircle className="h-3 w-3" />
            <span>发送失败</span>
          </span>
          {onRetrySend && (
            <button
              type="button"
              title={sendError ? `发送失败：${sendError}（点击重发）` : "点击重发"}
              onClick={onRetrySend}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 shadow transition hover:bg-red-50"
            >
              <RefreshCw className="h-3 w-3" />
              <span>重发</span>
            </button>
          )}
        </div>
      )}

      {/* 站内大图预览：点击遮罩 / 右上角关闭 / 返回手势 / Esc 均可收起，不新开浏览器 tab */}
      {previewOpen &&
        activeSrc &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={alt}
            onClick={() => setPreviewOpen(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setPreviewOpen(false);
              }}
              aria-label="关闭图片预览"
              title="关闭"
              className="fixed right-4 top-[max(1rem,env(safe-area-inset-top))] z-[121] inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={activeSrc}
              alt={alt}
              onClick={(event) => event.stopPropagation()}
              className="max-h-[90dvh] max-w-[94vw] rounded-[12px] object-contain shadow-2xl"
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
