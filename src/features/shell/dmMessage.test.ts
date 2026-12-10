/** 私聊历史行映射单测：文本、图片与 NET_CALL 通话记录。 */
import { describe, expect, it } from "vitest";
import { dmMessageFromRow } from "./dmMessage";
import type { DmHistoryRow } from "./dmHistory";

const base: DmHistoryRow = {
  serverMsgId: "s1",
  senderUserId: "u_peer",
  conversationSeq: 3,
  sentAtMs: 1_700_000_000_000,
};

describe("dmMessageFromRow", () => {
  it("maps plain text rows", () => {
    const message = dmMessageFromRow(
      { ...base, payload: { content: "晚上好" } },
      "u_me",
      "zh",
    );
    expect(message).toMatchObject({ from: "peer", text: "晚上好" });
    expect(message.callKind).toBeUndefined();
  });

  it("keeps image rows as an image message", () => {
    const message = dmMessageFromRow(
      { ...base, payload: { originalUrl: "https://cdn/a.jpg", thumbnailUrl: "https://cdn/t.jpg" } },
      "u_me",
      "zh",
    );
    expect(message.imageUrl).toBe("https://cdn/a.jpg");
    expect(message.text).toBe("[图片]");
    expect(message.callKind).toBeUndefined();
  });

  it("turns NET_CALL payloads into a call record bubble", () => {
    const message = dmMessageFromRow(
      {
        ...base,
        messageType: 14,
        payload: { callId: "call_1", callType: 1, status: 4, duration: 72 },
      },
      "u_me",
      "zh",
    );
    expect(message.callKind).toBe("视频");
    expect(message.callStatus).toBe(4);
    expect(message.text).toBe("视频通话 · 通话时长 1:12");
    expect(message.imageUrl).toBeUndefined();
  });

  it("does not mark a recalled call record as a call bubble", () => {
    const message = dmMessageFromRow(
      { ...base, recalled: true, payload: { callId: "call_1", status: 2, duration: 0 } },
      "u_me",
      "zh",
    );
    expect(message.callKind).toBeUndefined();
    expect(message.text).toBe("消息已撤回");
  });

  it("marks messages sent by me", () => {
    const message = dmMessageFromRow(
      { ...base, senderUserId: "u_me", payload: { content: "在" } },
      "u_me",
      "zh",
    );
    expect(message.from).toBe("me");
  });
});
