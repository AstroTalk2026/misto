/** 业务动作到 @astro/sdk 的真实强类型桥接：在线时调用真实 SDK，未登录时保持本地预览降级。 */
import type { IMClient } from "@astro/sdk/browser";

const COMPLAINT_TYPE_MAP: Record<string, number> = {
  "人身攻击 / 骚扰": 0,
  "涉嫌诈骗 / 引流转账": 1,
  "垃圾广告 / 刷屏": 2,
  "违法违规内容": 5,
};

export function createRequestId(prefix = "req"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function bridgeTranslate(
  client: IMClient | null,
  content: string,
  targetLang: string,
): Promise<string> {
  if (!client) {
    return `（译文预览）${content}`;
  }
  const res = await client.translate.translate({ content, targetLang });
  return res.translatedText || content;
}

export async function bridgeSubmitReport(
  client: IMClient | null,
  target: string,
  reason: string,
  note: string,
  targetUserId?: string,
): Promise<void> {
  if (!client) return;
  const type = COMPLAINT_TYPE_MAP[reason] ?? 5;
  const description = [target, note].filter(Boolean).join(" | ").slice(0, 480);
  if (targetUserId) {
    await client.complaint.reportUser(targetUserId, { type, description });
  } else {
    await client.complaint.reportApp({ type, description });
  }
}

export async function bridgeUpdateNickname(
  client: IMClient | null,
  nickname: string,
  signature?: string,
): Promise<void> {
  if (!client) return;
  await client.user.updateUserInfo({
    nickname,
    ...(signature !== undefined ? { signature } : {}),
  });
}

export async function bridgeDeactivateAccount(
  client: IMClient | null,
  reason = "用户主动申请注销",
): Promise<void> {
  if (!client) return;
  await client.deactivate.request(reason);
}
