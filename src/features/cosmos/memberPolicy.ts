/** 成员名片的好友/私聊权限文案：服务端 reason 是内部标识（如 allow_private_chat=false / member_blocked），不能直接展示给用户。 */

export interface MemberDmDenialContext {
  /** 当前社群的 allow_private_chat 是否关闭（由 getSettingsList 推导） */
  communityPrivateChatOff?: boolean;
  /** 当前是否允许向该成员发起好友申请 */
  allowAddFriend?: boolean;
}

const CJK_PATTERN = /[\u3400-\u9fff]/;
const BLOCKED_PATTERN = /block|blacklist|屏蔽/i;
const COMMUNITY_FLAG_REASON = /allow_private_chat\s*=\s*false/i;
const FRIEND_ONLY_PATTERN = /friend|private[_ -]?chat|stranger|非好友|仅好友/i;

/**
 * 把 checkPrivateChat 返回的 reason 归一化为可读中文。
 * 服务端可能返回中文说明，也可能返回 `allow_private_chat=false` 这类设置键值；后者一律不直出。
 * 注意：该接口会检查“所有共同社群”，任一社群关闭都会拒绝，所以当前社群允许时仍可能被其他共同社群拦截。
 */
export function describeMemberDmDenial(
  reason: string | undefined,
  context: MemberDmDenialContext = {},
): string {
  const raw = (reason ?? "").trim();
  const normalized = raw.toLowerCase();

  if (BLOCKED_PATTERN.test(normalized)) {
    return "对方已将你屏蔽，暂时无法发起私聊。";
  }

  if (COMMUNITY_FLAG_REASON.test(raw)) {
    return context.communityPrivateChatOff
      ? "当前社群已关闭「非好友私聊」，添加好友后即可继续聊天。"
      : "共同社群限制了非好友私聊（可能是当前社群设置未生效，也可能是其他共同社群），添加好友后即可继续聊天。";
  }

  if (context.communityPrivateChatOff) {
    return "当前社群已关闭「非好友私聊」，添加好友后即可继续聊天。";
  }

  // 中文说明通常是服务端面向用户的文案，可以直接展示
  if (raw && CJK_PATTERN.test(raw)) {
    return raw;
  }

  if (FRIEND_ONLY_PATTERN.test(normalized)) {
    return context.allowAddFriend === false
      ? "对方只允许好友发起私聊，且当前无法添加对方为好友。"
      : "对方只允许好友发起私聊，可以先「加好友」再聊。";
  }

  return context.allowAddFriend === false
    ? "暂时无法向对方发起私聊。"
    : "暂时无法向对方发起私聊，可以先「加好友」再聊。";
}
