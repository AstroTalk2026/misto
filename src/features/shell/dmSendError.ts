/** 1v1 发送失败归因：把服务端的 307/308/309/310 翻译成可操作的中文，避免把网络超时误判成“不允许私信”。 */
import {
  contactGroupPrivateChatNotAllowed,
  communityPrivateChatNotAllowed,
  messageRequestTooMany,
  privacyPrivateChatNotAllowed,
  rejectedByPeer,
} from "@astro/sdk";

export type DmSendFailureKind =
  | "group_private_chat"
  | "community_private_chat"
  | "privacy_private_chat"
  | "message_request_limited"
  | "rejected"
  | "unknown";

export interface DmSendFailure {
  kind: DmSendFailureKind;
  /** 失败气泡 / 消息状态上展示的文案 */
  message: string;
  /** 是否应把会话切到“先加好友”的阻塞态 */
  needsFriend: boolean;
  /** 顶部 toast 文案 */
  toast: string;
}

const CJK_PATTERN = /[\u3400-\u9fff]/;

function readErrorCode(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  if (typeof code === "number" && Number.isFinite(code)) return code;
  if (typeof code === "string" && /^\d+$/.test(code.trim())) return Number(code.trim());
  return null;
}

function readErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = String((error as { message?: unknown }).message ?? "").trim();
    if (message) return message;
  }
  return fallback;
}

/** 错误对象没带 code 时，从文案里捞 CONTACT 模块完整码（11xxxxxx）。 */
function readCodeFromText(text: string): number | null {
  const matched = text.match(/\b11\d{6}\b/);
  return matched ? Number(matched[0]) : null;
}

function detectKind(code: number | null, text: string): DmSendFailureKind {
  if (code !== null) {
    if (communityPrivateChatNotAllowed(code)) return "community_private_chat";
    if (privacyPrivateChatNotAllowed(code)) return "privacy_private_chat";
    if (contactGroupPrivateChatNotAllowed(code)) return "group_private_chat";
    if (messageRequestTooMany(code)) return "message_request_limited";
    if (rejectedByPeer(code)) return "rejected";
  }
  if (/该社群不允许与成员私聊|社群.*不允许.*私聊/.test(text)) return "community_private_chat";
  if (/该群不允许与成员私聊|群内.*不允许.*私聊/.test(text)) return "group_private_chat";
  if (/对方不允许非好友私信|仅好友.*私信|非好友.*私信/.test(text)) return "privacy_private_chat";
  if (/消息请求过多|请求箱已满|消息请求.*上限/.test(text)) return "message_request_limited";
  if (/拒收/.test(text)) return "rejected";
  return "unknown";
}

export function classifyDmSendFailure(error: unknown, fallback: string): DmSendFailure {
  const raw = readErrorMessage(error, fallback);
  const code = readErrorCode(error) ?? readCodeFromText(raw);
  const kind = detectKind(code, raw);

  switch (kind) {
    case "community_private_chat":
      return {
        kind,
        message: "社群限制了非好友私聊，添加好友后可继续。",
        needsFriend: true,
        toast: "社群限制了非好友私聊，可先「发送好友申请」",
      };
    case "privacy_private_chat":
      return {
        kind,
        message: "对方设置了仅好友可私信，添加好友后可继续。",
        needsFriend: true,
        toast: "对方设置了仅好友可私信，可先「发送好友申请」",
      };
    case "group_private_chat":
      return {
        kind,
        message: "共同群限制了群内私聊，添加好友后可继续。",
        needsFriend: true,
        toast: "共同群限制了群内私聊，可先「发送好友申请」",
      };
    case "message_request_limited":
      return {
        kind,
        message: "对方消息请求箱已满，暂时无法发送。",
        needsFriend: false,
        toast: "对方消息请求已满，请稍后再试",
      };
    case "rejected":
      return {
        kind,
        message: "对方拒收了你的消息。",
        needsFriend: false,
        toast: "对方拒收了你的消息",
      };
    default:
      return {
        kind,
        message: CJK_PATTERN.test(raw) ? raw : "消息发送失败，请稍后重试。",
        needsFriend: false,
        toast: CJK_PATTERN.test(raw) ? `私聊发送失败：${raw}` : "私聊发送失败，请检查网络后重试",
      };
  }
}
