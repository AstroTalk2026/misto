/** 成员名片权限文案单元测试：确保服务端内部标识不会直接展示给用户。 */
import { describe, expect, it } from "vitest";
import { describeMemberDmDenial } from "./memberPolicy";

describe("member dm denial copy", () => {
  it("never leaks raw setting keys as the denial reason", () => {
    const text = describeMemberDmDenial("allow_private_chat=false");
    expect(text).not.toContain("allow_private_chat");
    expect(text).not.toContain("=");
    expect(text).toContain("加好友");
  });

  it("explains blocked members explicitly", () => {
    expect(describeMemberDmDenial("member_blocked")).toContain("屏蔽");
  });

  it("prefers the community-level explanation when non-friend DM is off", () => {
    const text = describeMemberDmDenial("allow_private_chat=false", {
      communityPrivateChatOff: true,
    });
    expect(text).toContain("当前社群");
    expect(text).toContain("非好友私聊");
  });

  it("does not assume the current community when the check fails but settings say allowed", () => {
    const text = describeMemberDmDenial("allow_private_chat=false", {
      communityPrivateChatOff: false,
    });
    expect(text).toContain("共同社群");
    expect(text).toContain("可能是当前社群设置未生效");
  });

  it("keeps human-readable Chinese reasons from the server", () => {
    const reason = "对方设置了仅好友可私信";
    expect(describeMemberDmDenial(reason)).toBe(reason);
  });

  it("falls back to friendly copy for unknown technical reasons", () => {
    const text = describeMemberDmDenial("ERR_4031");
    expect(text).not.toContain("ERR_4031");
    expect(text).toContain("私聊");
  });

  it("does not suggest adding a friend when friend requests are closed", () => {
    const text = describeMemberDmDenial("not_friend", { allowAddFriend: false });
    expect(text).toContain("无法添加");
    expect(text).not.toContain("可以先");
  });
});
