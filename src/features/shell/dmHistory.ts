/** 私聊历史合并：把本地快照与服务端最新页按消息标识去重，并按会话序号稳定排序。 */
import type { DmMessage } from "@/features/cosmos/model/mistoStore";

export interface DmHistoryRow {
  serverMsgId?: string;
  clientMsgId?: string;
  conversationSeq?: number;
  sentAtMs?: number;
  senderUserId?: string;
  payload?: Record<string, unknown>;
  preview?: string;
  recalled?: boolean;
  /** SDK 的数值消息类型（NET_CALL=14）；快照行给 msgType 字符串，历史行给 messageType 数字 */
  messageType?: number | string;
}

function rowKey(row: DmHistoryRow): string {
  if (row.serverMsgId) return `server:${row.serverMsgId}`;
  if (row.clientMsgId) return `client:${row.clientMsgId}`;
  return `seq:${row.conversationSeq ?? 0}:${row.sentAtMs ?? 0}`;
}

/** 把 SDK 的会话快照行 / 服务端历史行统一成同一种结构。 */
export function toDmHistoryRow(message: {
  serverMsgId?: string;
  clientMsgId?: string;
  messageId?: string;
  conversationSeq?: number;
  sentTimeMs?: number;
  sendTime?: number;
  senderUserId?: string;
  from?: string;
  payload?: Record<string, unknown>;
  preview?: string;
  recalled?: boolean;
  messageType?: number | string;
  msgType?: string;
}): DmHistoryRow {
  return {
    serverMsgId: message.serverMsgId,
    clientMsgId: message.clientMsgId || message.messageId,
    conversationSeq: message.conversationSeq,
    sentAtMs: message.sentTimeMs || message.sendTime,
    senderUserId: message.senderUserId || message.from,
    payload: message.payload,
    preview: message.preview,
    recalled: message.recalled,
    messageType: message.messageType ?? message.msgType,
  };
}

/**
 * 合并多来源历史；后传入的来源优先覆盖同一条消息（服务端最新页放在后面）。
 * 没有正序号的消息排在末尾，避免本地待发消息被排到历史中间。
 */
export function mergeDmHistoryRows(...groups: Array<readonly DmHistoryRow[]>): DmHistoryRow[] {
  const byKey = new Map<string, DmHistoryRow>();
  for (const group of groups) {
    for (const row of group) {
      const key = rowKey(row);
      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, row);
        continue;
      }
      byKey.set(key, {
        ...prev,
        ...row,
        // 服务端行通常没有预览文案，保留本地快照里的兜底
        preview: row.preview ?? prev.preview,
        payload: row.payload ?? prev.payload,
        recalled: row.recalled ?? prev.recalled,
        messageType: row.messageType ?? prev.messageType,
      });
    }
  }
  return Array.from(byKey.values()).sort((a, b) => {
    const aSeq = a.conversationSeq ?? Number.MAX_SAFE_INTEGER;
    const bSeq = b.conversationSeq ?? Number.MAX_SAFE_INTEGER;
    if (aSeq !== bSeq) return aSeq - bSeq;
    return (a.sentAtMs ?? 0) - (b.sentAtMs ?? 0);
  });
}

/** 私聊消息时间线排序：已确认消息按序号，待发/无序号消息按发送时间排在后面。 */
export function compareDmMessages(a: DmMessage, b: DmMessage): number {
  const aSeq = a.seq ?? Number.MAX_SAFE_INTEGER;
  const bSeq = b.seq ?? Number.MAX_SAFE_INTEGER;
  if (aSeq !== bSeq) return aSeq - bSeq;
  return (a.sentAtMs ?? 0) - (b.sentAtMs ?? 0);
}
