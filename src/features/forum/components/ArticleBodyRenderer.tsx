"use client";
/** 帖子正文渲染器：安全解析 Markdown 图片、纯图片链接、标题、列表、加粗与外链，支持图片加载骨架与点击放大灯箱。 */
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, ImageOff, X, ZoomIn } from "lucide-react";
import { BACK_PRIORITY, useBackLayer } from "@/shared/lib/backNavigation";

const MD_IMAGE_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/;
const BARE_IMAGE_URL_RE =
  /^https?:\/\/\S+\.(?:png|jpe?g|gif|webp|avif|svg)(?:\?\S*)?$/i;
const INLINE_TOKEN_RE =
  /(!\[[^\]]*\]\([^)\s]+(?:\s+"[^"]*")?\)|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;

function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  );
}

function ArticleImageCard({
  src,
  alt,
  onZoom,
}: {
  src: string;
  alt: string;
  onZoom: (src: string, alt: string) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!isSafeMediaUrl(src)) return null;

  if (failed) {
    return (
      <div className="my-3 flex items-center justify-between gap-3 rounded-[12px] border border-dashed border-[var(--e-border)] bg-[var(--e-surface-soft)] px-4 py-3 text-[12px] text-[var(--e-muted)]">
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          <ImageOff className="h-4 w-4 shrink-0" />
          <span className="truncate">{alt || "图片加载失败"}</span>
        </span>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[var(--e-accent)] hover:underline"
        >
          <span>查看原图</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    );
  }

  return (
    <figure className="my-3">
      <div className="group relative inline-block max-w-full overflow-hidden rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)]">
        {!loaded && (
          <div className="h-48 w-80 max-w-full animate-pulse bg-[var(--e-subtle)]" />
        )}
        <img
          src={src}
          alt={alt || "帖子图片"}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          onClick={() => onZoom(src, alt || "帖子图片")}
          className={`max-h-[460px] w-auto max-w-full cursor-zoom-in object-contain transition-opacity ${
            loaded ? "opacity-100" : "h-0 opacity-0"
          }`}
        />
        {loaded && (
          <button
            type="button"
            onClick={() => onZoom(src, alt || "帖子图片")}
            aria-label="放大查看图片"
            className="absolute right-2 bottom-2 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {alt && alt !== "图片" && alt !== "帖子图片" && (
        <figcaption className="mt-1 text-[11.5px] text-[var(--e-muted)]">{alt}</figcaption>
      )}
    </figure>
  );
}

function renderInline(
  text: string,
  onZoom: (src: string, alt: string) => void,
): ReactNode[] {
  const parts = text.split(INLINE_TOKEN_RE);
  return parts.map((part, idx) => {
    if (!part) return null;
    const imgMatch = part.match(MD_IMAGE_LINE_RE);
    if (imgMatch) {
      return (
        <ArticleImageCard
          key={`img_${idx}`}
          alt={imgMatch[1]}
          src={imgMatch[2]}
          onZoom={onZoom}
        />
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={`lnk_${idx}`}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--e-accent)] underline decoration-[var(--e-accent)]/40 underline-offset-2 hover:decoration-[var(--e-accent)]"
        >
          {linkMatch[1]}
        </a>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`b_${idx}`} className="font-semibold text-[var(--e-ink)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={`c_${idx}`}
          className="rounded bg-[var(--e-subtle)] px-1.5 py-0.5 font-mono text-[12.5px] text-[var(--e-ink)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={`t_${idx}`}>{part}</Fragment>;
  });
}

export function ArticleBodyRenderer({ body }: { body: string }) {
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  // 图片大图预览叠在正文与弹窗之上，返回时优先关闭
  useBackLayer(Boolean(lightbox), () => setLightbox(null), BACK_PRIORITY.lightbox);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const handleZoom = (src: string, alt: string) => setLightbox({ src, alt });
  const lines = body.split(/\r?\n/);

  return (
    <>
      <div className="mt-5 space-y-2 text-[14px] leading-7 text-[var(--e-text)]">
        {lines.map((rawLine, idx) => {
          const trimmed = rawLine.trim();
          if (!trimmed) {
            return <div key={idx} className="h-2" />;
          }

          const mdImg = trimmed.match(MD_IMAGE_LINE_RE);
          if (mdImg) {
            return (
              <ArticleImageCard
                key={idx}
                alt={mdImg[1]}
                src={mdImg[2]}
                onZoom={handleZoom}
              />
            );
          }

          if (BARE_IMAGE_URL_RE.test(trimmed)) {
            return (
              <ArticleImageCard
                key={idx}
                alt="帖子图片"
                src={trimmed}
                onZoom={handleZoom}
              />
            );
          }

          if (trimmed.startsWith("### ")) {
            return (
              <h3 key={idx} className="pt-2 text-[15px] font-bold text-[var(--e-ink)]">
                {renderInline(trimmed.slice(4), handleZoom)}
              </h3>
            );
          }
          if (trimmed.startsWith("## ")) {
            return (
              <h2 key={idx} className="pt-2.5 text-[16.5px] font-bold text-[var(--e-ink)]">
                {renderInline(trimmed.slice(3), handleZoom)}
              </h2>
            );
          }
          if (trimmed.startsWith("# ")) {
            return (
              <h2 key={idx} className="pt-3 text-[18px] font-bold text-[var(--e-ink)]">
                {renderInline(trimmed.slice(2), handleZoom)}
              </h2>
            );
          }

          if (trimmed.startsWith("> ")) {
            return (
              <blockquote
                key={idx}
                className="border-l-2 border-[var(--e-accent)]/50 bg-[var(--e-surface-soft)]/70 py-1.5 pr-3 pl-3.5 text-[13.5px] text-[var(--e-text-2)]"
              >
                {renderInline(trimmed.slice(2), handleZoom)}
              </blockquote>
            );
          }

          if (/^[-*•]\s+/.test(trimmed)) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-1">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--e-accent)]/70" />
                <span className="flex-1">
                  {renderInline(trimmed.replace(/^[-*•]\s+/, ""), handleZoom)}
                </span>
              </div>
            );
          }

          return (
            <p key={idx} className="whitespace-pre-wrap break-words">
              {renderInline(rawLine, handleZoom)}
            </p>
          );
        })}
      </div>

      {lightbox &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightbox.alt}
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="关闭大图预览"
              className="fixed top-5 right-5 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[92vw] rounded-[12px] object-contain shadow-2xl"
            />
          </div>,
          document.body,
        )}
    </>
  );
}
