/** 记录本端刚发出的消息时间戳，防止服务端回推 channel:unread 或回显时误触发自己的提示音与弹窗。 */

const SELF_SEND_WINDOW_MS = 4500;
const channelSendTimestamps = new Map<string, number>();
let lastGlobalSelfSendAt = 0;

export function markSelfMessageSent(targetId?: string) {
  const now = Date.now();
  lastGlobalSelfSendAt = now;
  const key = (targetId ?? "").trim();
  if (key) {
    channelSendTimestamps.set(key, now);
  }
}

export function isRecentlySelfSent(targetId?: string, windowMs = SELF_SEND_WINDOW_MS): boolean {
  const now = Date.now();
  const key = (targetId ?? "").trim();
  if (key) {
    const ts = channelSendTimestamps.get(key);
    if (ts && now - ts < windowMs) return true;
  }
  return false;
}

export function isRecentlySelfSentGlobal(windowMs = 2000): boolean {
  return Date.now() - lastGlobalSelfSendAt < windowMs;
}

export function isSelfUserId(senderId: unknown, currentUserId: unknown): boolean {
  const a = String(senderId ?? "").trim();
  const b = String(currentUserId ?? "").trim();
  return Boolean(a && b && a === b);
}
