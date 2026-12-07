"use client";
/** 可拖拽语音房悬浮胶囊（参考 Discord / QQ频道 / 飞书语音浮窗）：离开语音房页面时保持通话状态、支持随时开关麦/挂断或一键回到语音房。 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  GripVertical,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Volume2,
} from "lucide-react";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { useMistoT } from "@/shared/i18n/messages";
import { useVoiceRoom } from "../model/VoiceRoomProvider";

interface FloatingVoiceDockProps {
  visible: boolean;
  onReturnToVoice: (cosmosKey: string, channelId: string) => void;
}

const MARGIN = 12;

export function FloatingVoiceDock({
  visible,
  onReturnToVoice,
}: FloatingVoiceDockProps) {
  const { user } = useMistoSdk();
  const t = useMistoT();
  const {
    joinedRoom,
    publishing,
    joinedOnlineUserIds,
    resumeAudioFn,
    toggleMicrophone,
    leaveRoom,
    resumeAudio,
  } = useVoiceRoom();

  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  // 窗口缩放时自动把浮窗钳位在可视区域内
  useEffect(() => {
    const handleResize = () => {
      setPos((prev) => {
        if (!prev) return prev;
        const rect = cardRef.current?.getBoundingClientRect();
        const w = rect?.width ?? 300;
        const h = rect?.height ?? 64;
        return {
          x: Math.min(Math.max(MARGIN, prev.x), Math.max(MARGIN, window.innerWidth - w - MARGIN)),
          y: Math.min(Math.max(MARGIN, prev.y), Math.max(MARGIN, window.innerHeight - h - MARGIN)),
        };
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (!visible || !joinedRoom || typeof document === "undefined") {
    return null;
  }

  // 在房人数（确保自己计入在内）
  const inRoomCount = Math.max(
    1,
    joinedOnlineUserIds.includes(user?.userId ?? "")
      ? joinedOnlineUserIds.length
      : joinedOnlineUserIds.length + 1,
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;

    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) >= 5) {
      drag.moved = true;
      setDragging(true);
    }
    if (!drag.moved) return;

    const rect = cardRef.current?.getBoundingClientRect();
    const w = rect?.width ?? 272;
    const h = rect?.height ?? 64;
    const nextX = Math.min(
      Math.max(MARGIN, drag.originX + dx),
      Math.max(MARGIN, window.innerWidth - w - MARGIN),
    );
    const nextY = Math.min(
      Math.max(MARGIN, drag.originY + dy),
      Math.max(MARGIN, window.innerHeight - h - MARGIN),
    );
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const wasMoved = drag.moved;
    dragStateRef.current = null;
    setDragging(false);
    try {
      if (cardRef.current?.hasPointerCapture(e.pointerId)) {
        cardRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* 忽略已释放的 pointer capture */
    }
    if (!wasMoved) {
      onReturnToVoice(joinedRoom.cosmosKey, joinedRoom.channelId);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setDragging(false);
    try {
      if (cardRef.current?.hasPointerCapture(e.pointerId)) {
        cardRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }
  };

  const positionStyle = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, right: "auto", bottom: "auto" }
    : undefined;

  return createPortal(
    <div
      ref={cardRef}
      role="region"
      aria-label="正在语音房通话中，可拖动或点击返回"
      style={positionStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      className={`fixed z-[50] w-[272px] sm:w-[308px] max-w-[calc(100vw-24px)] touch-none select-none rounded-[16px] border border-[var(--e-border-strong)] bg-[var(--e-glass)] backdrop-blur-xl shadow-[var(--e-dialog-shadow)] transition-shadow ${
        pos ? "" : "left-3 bottom-[76px] md:left-5 md:bottom-5"
      } ${
        dragging ? "scale-[1.02] cursor-grabbing shadow-2xl" : "cursor-grab hover:border-[var(--e-accent)]/40"
      }`}
    >
      {resumeAudioFn && (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--e-border)] bg-[var(--e-active)] px-3 py-1.5 rounded-t-[15px]">
          <span className="text-[11px] font-medium text-[var(--e-ink)]">远端音频已暂停</span>
          <button
            type="button"
            onClick={() => void resumeAudio()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--e-accent)] px-2 py-0.5 text-[10.5px] font-semibold text-white transition hover:brightness-105"
          >
            <Volume2 className="h-3 w-3" />
            恢复声音
          </button>
        </div>
      )}

      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span
          aria-hidden="true"
          className="shrink-0 text-[var(--e-muted)]/70"
          title="拖动移动位置"
        >
          <GripVertical className="h-4 w-4" />
        </span>

        {/* 动态在线语音徽章 */}
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--e-success-soft)] text-[var(--e-success)]">
          <Radio className="h-4 w-4" />
          <span className="absolute -right-0.5 -bottom-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--e-online)] opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--e-online)] ring-2 ring-[var(--e-surface)]" />
          </span>
        </div>

        {/* 房间信息：点击回到语音房 */}
        <div className="min-w-0 flex-1" title="点击回到语音房">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-[var(--e-ink)]">
              {joinedRoom.channelName}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--e-muted)]">
            <span className="truncate max-w-[100px]">{joinedRoom.cosmosName}</span>
            <span>·</span>
            <span className="shrink-0">{t.voice.inRoomCount(inRoomCount)}</span>
            <span>·</span>
            <span
              className={`shrink-0 font-medium ${
                publishing ? "text-[var(--e-success)]" : "text-[var(--e-muted)]"
              }`}
            >
              {publishing ? t.voice.speaking : t.voice.muted}
            </span>
          </div>
        </div>

        {/* 快捷控麦与挂断按钮 */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => void toggleMicrophone()}
            title={publishing ? "点击静音" : "点击开麦"}
            aria-label={publishing ? "静音麦克风" : "开启麦克风"}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
              publishing
                ? "bg-[var(--e-accent)] text-white shadow-sm hover:brightness-105"
                : "bg-[var(--e-subtle)] text-[var(--e-ink2)] hover:bg-[var(--e-hover)]"
            }`}
          >
            {publishing ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => void leaveRoom()}
            title="退出语音房"
            aria-label="退出语音房"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--e-subtle)] text-[var(--e-ink2)] transition hover:bg-[var(--e-danger)] hover:text-white"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
