"use client";
/** 统一聊天图片消息气泡：加载骨架占位、加载失败默认占位卡片（点击重新拉取）、自己发图保留本地预览并在图上叠加发送中/失败重发标记。 */
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Image as ImageIcon, ImageOff, Loader2, RefreshCw } from "lucide-react";

export interface ChatImageBubbleProps {
  /** 主图片地址（远端 URL 或本地 blob: URL） */
  src: string;
  /** 本端刚发送时的本地 blob: 兜底预览，远端地址加载失败时自动回退，避免自己发的图裂开 */
  localFallbackUrl?: string;
  alt?: string;
  /** 发送状态：上传/发送中 或 发送失败 */
  sendStatus?: "sending" | "failed";
  sendError?: string;
  /** 点击图片上的「重发」按钮回调 */
  onRetrySend?: () => void;
  /** 图片加载失败点击「重新拉取」时的自定义刷新回调（如重新向 SDK 换取签名 URL 或下载字节转 blob） */
  onReloadRemote?: () => Promise<string | null>;
  onImageLoad?: () => void;
  maxClassName?: string;
}

function appendRetryParam(url: string, attempt: number): string {
  if (!url || url.startsWith("blob:") || url.startsWith("data:")) return url;
  try {
    const u = new URL(url, typeof window !== "undefined" ? window.location.origin : "http://localhost");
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
  alt = "图片消息",
  sendStatus,
  sendError,
  onRetrySend,
  onReloadRemote,
  onImageLoad,
  maxClassName = "max-h-[240px] max-w-[240px]",
}: ChatImageBubbleProps) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [loadState, setLoadState] = useState<"loading" | "loaded" | "error">(
    src.startsWith("blob:") ? "loaded" : "loading",
  );
  const [reloading, setReloading] = useState(false);
  const attemptRef = useRef(0);
  const usedLocalFallbackRef = useRef(false);
  const ownedBlobUrlRef = useRef<string | null>(null);

  // 当外部 src 变化（例如从 blob: 切到远端 URL）时同步状态，但保留已展示的画面避免闪烁
  useEffect(() => {
    usedLocalFallbackRef.current = false;
    attemptRef.current = 0;
    setActiveSrc(src);
    setLoadState(src.startsWith("blob:") ? "loaded" : "loading");
  }, [src]);

  // 卸载时释放组件内部通过 onReloadRemote 生成的 blob URL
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

  const handleImgError = () => {
    // 自己刚发的图片如果远端 URL 暂时加载失败，自动回退到本地 blob: 预览，绝不裂图
    if (localFallbackUrl && !usedLocalFallbackRef.current && activeSrc !== localFallbackUrl) {
      usedLocalFallbackRef.current = true;
      setActiveSrc(localFallbackUrl);
      setLoadState("loaded");
      return;
    }
    setLoadState("error");
    setReloading(false);
  };

  const handleImgLoad = () => {
    setLoadState("loaded");
    setReloading(false);
    onImageLoad?.();
  };

  const handleReload = async () => {
    if (reloading) return;
    setReloading(true);
    setLoadState("loading");
    attemptRef.current += 1;

    try {
      if (onReloadRemote) {
        const refreshed = await onReloadRemote();
        if (refreshed) {
          if (ownedBlobUrlRef.current && ownedBlobUrlRef.current !== refreshed) {
            try {
              URL.revokeObjectURL(ownedBlobUrlRef.current);
            } catch {
              /* ignore */
            }
          }
          if (refreshed.startsWith("blob:")) {
            ownedBlobUrlRef.current = refreshed;
          }
          setActiveSrc(refreshed);
          return;
        }
      }
    } catch {
      /* 回退到带防缓存参数的原地址重试 */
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
          {reloading ? (
            <Loader2 className="h-5 w-5 animate-spin text-[var(--e-accent)]" />
          ) : (
            <ImageIcon className="h-5 w-5 opacity-60" />
          )}
          <span className="text-[11px]">{reloading ? "重新拉取中…" : "图片加载中…"}</span>
        </div>
      )}

      {/* 实际图片：发送失败时不包链接，避免误触跳转；正常状态下可点击新窗口查看大图 */}
      {sendStatus === "failed" ? (
        <img
          src={activeSrc}
          alt={alt}
          loading={activeSrc.startsWith("blob:") ? "eager" : "lazy"}
          onLoad={handleImgLoad}
          onError={handleImgError}
          className={`block ${maxClassName} rounded-[10px] object-cover transition ${
            loadState === "loading" ? "pointer-events-none absolute inset-0 opacity-0" : "opacity-85"
          }`}
        />
      ) : (
        <a
          href={activeSrc}
          target="_blank"
          rel="noopener noreferrer"
          className={loadState === "loading" ? "pointer-events-none" : "block"}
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
        </a>
      )}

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
    </div>
  );
}
