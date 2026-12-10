/** 1v1 通话状态机：将 RTC/s_call 推送收敛为私聊通话条的唯一状态来源。 */
import type { ActiveCallState } from "@/features/cosmos/model/mistoStore";
export { formatCallDuration } from "@/shared/lib/callRecord";

export type CallKind = ActiveCallState["kind"];

/** SDK 推送 / 邀请回执里的通话对象（只取状态机关心的字段）。 */
export interface RtcCallLike {
  callId?: string;
  roomId?: string;
  callType?: string;
  status?: string;
  creatorUserId?: string;
  targetId?: string;
}

export type ParsedCallStatus =
  | "ringing"
  | "active"
  | "ended"
  | "busy"
  | "rejected"
  | "cancelled"
  | "timeout"
  | "interrupted"
  | "other_device"
  | "unknown";

export type CallPushTransition =
  | { action: "ignore" }
  | { action: "busy"; callId: string }
  | { action: "clear"; callId: string; toast?: string }
  | { action: "update"; call: ActiveCallState; incomingRing: boolean };

const VIDEO_TOKENS = ["VIDEO", "视频"];

/** SDK 的 callType 是 VOICE/VIDEO；兼容历史小写值与中文展示值。 */
export function toCallKind(callType: unknown): CallKind {
  const raw = String(callType ?? "").trim().toUpperCase();
  return VIDEO_TOKENS.some((token) => raw.includes(token)) ? "视频" : "语音";
}

/** 兼容后端可能出现的 CALLING/INVITING/ACCEPTED 等别名。 */
export function parseCallStatus(status: unknown): ParsedCallStatus {
  switch (String(status ?? "").trim().toUpperCase()) {
    case "RINGING":
    case "CALLING":
    case "INVITING":
      return "ringing";
    case "ACTIVE":
    case "ACCEPTED":
    case "CONNECTED":
      return "active";
    case "ENDED":
      return "ended";
    case "BUSY":
      return "busy";
    case "REJECTED":
      return "rejected";
    case "CANCELLED":
    case "CANCELED":
      return "cancelled";
    case "TIMEOUT":
      return "timeout";
    case "INTERRUPTED":
      return "interrupted";
    case "OTHER_DEVICE":
      return "other_device";
    default:
      return "unknown";
  }
}

export function isIncomingCall(call: RtcCallLike, myUserId: string): boolean {
  return Boolean(call.creatorUserId) && call.creatorUserId !== myUserId;
}

/** 终态时给发起方/被叫方各自的提示；本地主动挂断不应再弹提示。 */
export function callEndNotice(status: ParsedCallStatus, isCreator: boolean): string | undefined {
  switch (status) {
    case "busy":
      return isCreator ? "对方正在通话中" : "你正在通话中";
    case "rejected":
      return isCreator ? "对方已拒绝接听" : undefined;
    case "timeout":
      return isCreator ? "对方未接听，通话已超时" : "来电已超时";
    case "cancelled":
      return isCreator ? "通话已取消" : "对方已取消呼叫";
    case "interrupted":
      return "通话已中断";
    case "other_device":
      return "通话已在其他设备处理";
    default:
      return undefined;
  }
}

/**
 * 单步归约一次 RTC 推送。
 * - 自己的 RINGING 回显不能变成“来电”（否则主叫会看到接听按钮）
 * - ACTIVE 必须把主叫从响铃切到通话中，否则媒体永远不会接入
 * - 终态只清理同一个 callId，避免上一通电话的 ENDED 误清新电话
 * - 已在呼叫/通话时收到新来电 → busy，由调用方自动拒接
 */
export function applyCallPush(
  current: ActiveCallState | null,
  call: RtcCallLike,
  myUserId: string,
  resolvePeerName: (peerId: string) => string,
): CallPushTransition {
  const callId = String(call.callId ?? "").trim();
  const creator = String(call.creatorUserId ?? "").trim();
  const target = String(call.targetId ?? "").trim();
  if (!callId || !creator || !target) return { action: "ignore" };

  const status = parseCallStatus(call.status);
  const isCreator = creator === myUserId;
  const peerId = isCreator ? target : creator;
  const peerName = resolvePeerName(peerId).trim() || peerId || "对方";
  const matchesCurrent = Boolean(current?.callId) && current?.callId === callId;

  if (status === "ringing") {
    if (isCreator) {
      // 主叫收到自己发起呼叫的回显：只补齐 roomId/类型，不改变方向。
      if (!matchesCurrent || current?.direction !== "outgoing") return { action: "ignore" };
      return {
        action: "update",
        incomingRing: false,
        call: {
          ...current,
          roomId: call.roomId || current.roomId,
          kind: call.callType ? toCallKind(call.callType) : current.kind,
        },
      };
    }
    if (matchesCurrent) {
      // 已接通后重复推送同一条响铃不再回退状态。
      if (current?.status === "connected") return { action: "ignore" };
      return {
        action: "update",
        incomingRing: false,
        call: {
          ...current,
          roomId: call.roomId || current.roomId,
          peerId,
          peerName,
          kind: call.callType ? toCallKind(call.callType) : current.kind,
        },
      };
    }
    if (current) return { action: "busy", callId };
    return {
      action: "update",
      incomingRing: true,
      call: {
        callId,
        roomId: call.roomId || undefined,
        peerId,
        peerName,
        kind: toCallKind(call.callType),
        direction: "incoming",
        status: "ringing",
      },
    };
  }

  if (status === "active") {
    if (current && !matchesCurrent) return { action: "ignore" };
    const base = matchesCurrent ? current : null;
    return {
      action: "update",
      incomingRing: false,
      call: {
        callId,
        roomId: call.roomId || base?.roomId || undefined,
        peerId: base?.peerId || peerId,
        peerName: base?.peerName || peerName,
        kind: call.callType ? toCallKind(call.callType) : base?.kind || "语音",
        direction: base?.direction ?? (isCreator ? "outgoing" : "incoming"),
        status: "connected",
      },
    };
  }

  if (status === "unknown") return { action: "ignore" };
  if (!matchesCurrent) return { action: "ignore" };
  return { action: "clear", callId, toast: callEndNotice(status, isCreator) };
}

/** 由邀请回执构造主叫侧初始状态（正常为 ringing，服务端秒接时直接 connected）。 */
export function outgoingCallFromView(
  view: RtcCallLike,
  peerId: string,
  peerName: string,
): ActiveCallState {
  const connected = parseCallStatus(view.status) === "active";
  return {
    callId: view.callId,
    roomId: view.roomId || undefined,
    peerId,
    peerName,
    kind: toCallKind(view.callType),
    direction: "outgoing",
    status: connected ? "connected" : "ringing",
  };
}


/**
 * 从 rtc.pending() 的三方结果里挑一通要恢复的通话：
 * 优先已接通（页面刷新后媒体可以重连），其次仍在响铃；同优先级取服务端返回的第一条。
 */
export function pickPendingCall(
  calls: readonly RtcCallLike[],
  myUserId: string,
  resolvePeerName: (peerId: string) => string,
): ActiveCallState | null {
  const usable = calls.filter((call) => {
    const status = parseCallStatus(call.status);
    return Boolean(call.callId && call.creatorUserId && call.targetId) &&
      (status === "active" || status === "ringing");
  });
  const chosen =
    usable.find((call) => parseCallStatus(call.status) === "active") ??
    usable.find((call) => parseCallStatus(call.status) === "ringing");
  if (!chosen?.callId) return null;

  const isCreator = chosen.creatorUserId === myUserId;
  const peerId = (isCreator ? chosen.targetId : chosen.creatorUserId) ?? "";
  const status = parseCallStatus(chosen.status);
  return {
    callId: chosen.callId,
    roomId: chosen.roomId || undefined,
    peerId,
    peerName: resolvePeerName(peerId).trim() || peerId || "对方",
    kind: toCallKind(chosen.callType),
    direction: isCreator ? "outgoing" : "incoming",
    status: status === "active" ? "connected" : "ringing",
  };
}
