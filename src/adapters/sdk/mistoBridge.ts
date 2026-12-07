/** 业务动作到 @astro/sdk 的真实强类型桥接：在线时调用真实 SDK，未登录时保持本地预览降级。 */
import type { IMClient } from "@astro/sdk/browser";

const COMPLAINT_TYPE_MAP: Record<string, number> = {
  "人身攻击 / 骚扰": 0,
  "涉嫌诈骗 / 引流转账": 1,
  "垃圾广告 / 刷屏": 2,
  "色情低俗内容": 3,
  "违法违规内容": 4,
  "其他违规问题": 5,
};

export interface BridgeReportInput {
  kind: "user" | "community" | "app";
  label: string;
  targetId?: string;
  reason: string;
  note?: string;
  evidenceImages?: string[];
  messageIds?: string[];
}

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

const REPORT_TIMEOUT_MS = 10_000;

function withRpcTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export async function bridgeSubmitReport(
  client: IMClient | null,
  input: BridgeReportInput,
): Promise<{ complaintId?: string }> {
  if (!client) return {};
  const type = COMPLAINT_TYPE_MAP[input.reason] ?? 5;
  const description = [input.label, input.note?.trim()].filter(Boolean).join(" | ").slice(0, 480);
  const commonOptions = {
    type,
    description,
    ...(input.evidenceImages?.length ? { evidenceImages: input.evidenceImages.slice(0, 9) } : {}),
    ...(input.messageIds?.length ? { messageIds: input.messageIds } : {}),
  };

  const rpc =
    input.kind === "user" && input.targetId?.trim()
      ? client.complaint.reportUser(input.targetId.trim(), commonOptions)
      : input.kind === "community" && input.targetId?.trim()
        ? client.complaint.reportCommunity(input.targetId.trim(), commonOptions)
        : client.complaint.reportApp(commonOptions);

  const res = await withRpcTimeout(rpc, REPORT_TIMEOUT_MS, "请求超时，服务端未响应，请稍后重试");
  return { complaintId: res?.complaintId };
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
