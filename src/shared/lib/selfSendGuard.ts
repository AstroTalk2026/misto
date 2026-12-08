/** 记录本端刚发出的消息时间戳与消息 ID，彻底防止自己发消息时触发提示音或弹窗。 */

const SELF_SEND_WINDOW_MS = 4500;
const channelSendTimestamps = new Map<string, number>();
const recentSelfMsgIds = new Set<string>();
let lastGlobalSelfSendAt = 0;

export function markSelfMessageSent(targetId?: string) {
  const now = Date.now();
  lastGlobalSelfSendAt = now;
  const key = (targetId ?? "").trim();
  if (key) {
    channelSendTimestamps.set(key, now);
  }
}

export function markSelfMessageId(msgId?: string) {
  const id = (msgId ?? "").trim();
  if (!id) return;
  recentSelfMsgIds.add(id);
  if (recentSelfMsgIds.size > 200) {
    const first = recentSelfMsgIds.values().next().value;
    if (first) recentSelfMsgIds.delete(first);
  }
}

export function isKnownSelfMessageId(msgId?: string): boolean {
  const id = (msgId ?? "").trim();
  return Boolean(id && recentSelfMsgIds.has(id));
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

export function isRecentlySelfSentGlobal(windowMs = 2500): boolean {
  return Date.now() - lastGlobalSelfSendAt < windowMs;
}

export function isSelfUserId(senderId: unknown, ...currentUserIds: unknown[]): boolean {
  const a = String(senderId ?? "").trim();
  if (!a) return false;
  for (const candidate of currentUserIds) {
    const b = String(candidate ?? "").trim();
    if (!b) continue;
    if (a === b) return true;
    // 兼容可能带租户/应用前缀的 ID 形态（如 appId:userId）
    if (a.endsWith(`:${b}`) || b.endsWith(`:${a}`)) return true;
  }
  return false;
}
