/** 私聊历史合并单测：验证去重、服务端覆盖、序号排序与本地待发消息兜底。 */
import { describe, expect, it } from "vitest";
import type { DmMessage } from "@/features/cosmos/model/mistoStore";
import { compareDmMessages, mergeDmHistoryRows, toDmHistoryRow } from "./dmHistory";

function dmMessage(partial: Partial<DmMessage> & Pick<DmMessage, "id">): DmMessage {
  const { id, ...rest } = partial;
  return {
    id,
    text: "消息",
    from: "peer",
    time: "刚刚",
    ...rest,
  };
}

describe("toDmHistoryRow", () => {
  it("normalizes local snapshot and server history rows", () => {
    expect(
      toDmHistoryRow({
        serverMsgId: "s1",
        messageId: "c1",
        conversationSeq: 8,
        sentTimeMs: 1000,
        senderUserId: "u1",
        preview: "hi",
      }),
    ).toEqual({
      serverMsgId: "s1",
      clientMsgId: "c1",
      conversationSeq: 8,
      sentAtMs: 1000,
      senderUserId: "u1",
      payload: undefined,
      preview: "hi",
      recalled: undefined,
    });

    expect(
      toDmHistoryRow({
        serverMsgId: "s2",
        clientMsgId: "c2",
        conversationSeq: 9,
        sendTime: 2000,
        from: "u2",
      }).senderUserId,
    ).toBe("u2");
  });
});

describe("mergeDmHistoryRows", () => {
  it("dedupes by serverMsgId and lets the later source overwrite", () => {
    const merged = mergeDmHistoryRows(
      [{ serverMsgId: "s1", preview: "local", conversationSeq: 2 }],
      [{ serverMsgId: "s1", payload: { content: "remote" }, conversationSeq: 2 }],
    );

    expect(merged).toHaveLength(1);
    expect(merged[0].payload).toEqual({ content: "remote" });
    // 服务端行没有预览文案时保留本地兜底
    expect(merged[0].preview).toBe("local");
  });

  it("sorts by conversation seq and keeps rows without seq at the end", () => {
    const merged = mergeDmHistoryRows(
      [
        { serverMsgId: "s3", conversationSeq: 30 },
        { serverMsgId: "pending" },
        { serverMsgId: "s1", conversationSeq: 10 },
        { serverMsgId: "s2", conversationSeq: 20 },
      ],
    );

    expect(merged.map((row) => row.serverMsgId)).toEqual(["s1", "s2", "s3", "pending"]);
  });
});

describe("compareDmMessages", () => {
  it("orders confirmed messages by seq and pending messages by send time", () => {
    const messages = [
      dmMessage({ id: "pending", sentAtMs: 5000 }),
      dmMessage({ id: "s2", seq: 2, sentAtMs: 2000 }),
      dmMessage({ id: "s1", seq: 1, sentAtMs: 1000 }),
    ];

    expect(messages.sort(compareDmMessages).map((message) => message.id)).toEqual([
      "s1",
      "s2",
      "pending",
    ]);
  });
});
