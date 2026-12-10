/** 1 对 1 通话记录（NET_CALL 消息）解析与展示文案：SDK 只下发原始 payload，这里统一成可渲染信息。 */

export type CallRecordKind = "语音" | "视频";

export interface CallRecordInfo {
  kind: CallRecordKind;
  /** 对应 im.message.NetCallStatus：0 发起 / 1 取消 / 2 超时 / 3 拒接 / 4 挂断 / 5 接通 / 6 中断 / 7 其他设备 / 8-9 入房 / 10 结束 */
  status: number;
  /** 通话时长（秒）；0 表示服务端未给出 */
  durationSeconds: number;
}

const NET_CALL_STATUS = {
  INITIATED: 0,
  CANCELLED: 1,
  TIMEOUT: 2,
  REJECTED: 3,
  HANGUP: 4,
  ACCEPTED: 5,
  INTERRUPTED: 6,
  OTHER_DEVICE_ANSWERED: 7,
  INVITE_JOIN: 8,
  ACTIVE_JOIN: 9,
  ENDED: 10,
} as const;

function asFiniteNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * 从 NET_CALL 的 payload 中识别通话记录。
 * 协议里 voice 的 callType=0 在 proto3 下可能被省略，因此不能只靠 callType；
 * 但 callId + status 是本类型独有的稳定组合，避免把普通文本消息误判成通话记录。
 */
export function parseCallRecord(payload?: Record<string, unknown> | null): CallRecordInfo | null {
  if (!payload || typeof payload !== "object") return null;
  const callId = typeof payload.callId === "string" ? payload.callId.trim() : "";
  if (!callId) return null;
  const status = asFiniteNumber(payload.status);
  // INITIATED 等 0 值在 proto3 下可能被省略，因此 callType/duration 也能作为记录标识。
  const hasCallField = payload.callType !== undefined || payload.duration !== undefined;
  if (status === undefined && !hasCallField) return null;

  const rawType = payload.callType;
  const typeText = String(rawType ?? "").trim().toUpperCase();
  const kind: CallRecordKind =
    typeText === "VIDEO" || asFiniteNumber(rawType) === 1 ? "视频" : "语音";
  const duration = asFiniteNumber(payload.duration);
  return {
    kind,
    status: status ?? 0,
    durationSeconds: duration && duration > 0 ? Math.floor(duration) : 0,
  };
}

/** 通话计时展示：分:秒，超过一小时才带小时。 */
export function formatCallDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}

/** 私聊气泡与会话预览共用的通话记录文案。 */
export function describeCallRecord(record: CallRecordInfo): string {
  const prefix = `${record.kind}通话`;
  if (record.durationSeconds > 0) {
    return `${prefix} · 通话时长 ${formatCallDuration(record.durationSeconds)}`;
  }
  switch (record.status) {
    case NET_CALL_STATUS.INITIATED:
      return `${prefix} · 已发起`;
    case NET_CALL_STATUS.CANCELLED:
      return `${prefix} · 已取消`;
    case NET_CALL_STATUS.TIMEOUT:
      return `${prefix} · 未接来电`;
    case NET_CALL_STATUS.REJECTED:
      return `${prefix} · 已拒绝`;
    case NET_CALL_STATUS.HANGUP:
    case NET_CALL_STATUS.ENDED:
      return `${prefix} · 已结束`;
    case NET_CALL_STATUS.ACCEPTED:
    case NET_CALL_STATUS.INVITE_JOIN:
    case NET_CALL_STATUS.ACTIVE_JOIN:
      return `${prefix} · 已接通`;
    case NET_CALL_STATUS.INTERRUPTED:
      return `${prefix} · 通话中断`;
    case NET_CALL_STATUS.OTHER_DEVICE_ANSWERED:
      return `${prefix} · 已在其他设备接听`;
    default:
      return prefix;
  }
}
