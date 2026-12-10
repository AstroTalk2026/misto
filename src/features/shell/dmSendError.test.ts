/** 私聊发送失败归因测试：确保不同服务端错误码给出不同修复路径，超时不误判为权限拒绝。 */
import { describe, expect, it } from "vitest";
import { classifyDmSendFailure } from "./dmSendError";

describe("dm send failure classification", () => {
  it("maps community privacy rejection (308) to a community hint", () => {
    const failure = classifyDmSendFailure({ code: 11333080 }, "发送失败");
    expect(failure.kind).toBe("community_private_chat");
    expect(failure.needsFriend).toBe(true);
    expect(failure.message).toContain("社群");
  });

  it("maps personal privacy rejection (310) to a friend-only hint", () => {
    const failure = classifyDmSendFailure({ code: "11333100" }, "发送失败");
    expect(failure.kind).toBe("privacy_private_chat");
    expect(failure.message).toContain("仅好友");
  });

  it("maps group private chat rejection (307) separately from community", () => {
    const failure = classifyDmSendFailure({ code: 11333070 }, "发送失败");
    expect(failure.kind).toBe("group_private_chat");
    expect(failure.message).toContain("群");
  });

  it("does not treat a timeout as a privacy denial", () => {
    const failure = classifyDmSendFailure(new Error("消息发送超时"), "消息发送超时或服务端异常");
    expect(failure.kind).toBe("unknown");
    expect(failure.needsFriend).toBe(false);
    expect(failure.message).not.toContain("不允许");
  });

  it("recognizes the server's Chinese privacy copy when no code is present", () => {
    const failure = classifyDmSendFailure(new Error("对方不允许非好友私信"), "发送失败");
    expect(failure.kind).toBe("privacy_private_chat");
  });

  it("keeps unknown Chinese server errors readable", () => {
    const failure = classifyDmSendFailure(new Error("你已被禁言"), "发送失败");
    expect(failure.kind).toBe("unknown");
    expect(failure.message).toBe("你已被禁言");
  });
});
