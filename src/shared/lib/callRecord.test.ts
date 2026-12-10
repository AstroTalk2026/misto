/** NET_CALL 通话记录解析单测：识别语音/视频、状态文案与时长格式。 */
import { describe, expect, it } from "vitest";
import {
  describeCallRecord,
  formatCallDuration,
  parseCallRecord,
} from "./callRecord";

const netCall = (partial: Record<string, unknown> = {}) => ({
  callId: "call_1",
  roomId: "room_1",
  callType: 0,
  status: 4,
  duration: 72,
  ...partial,
});

describe("parseCallRecord", () => {
  it("recognizes a voice call record and reads duration", () => {
    expect(parseCallRecord(netCall())).toEqual({
      kind: "语音",
      status: 4,
      durationSeconds: 72,
    });
  });

  it("recognizes video call records from numeric or enum-style callType", () => {
    expect(parseCallRecord(netCall({ callType: 1 }))?.kind).toBe("视频");
    expect(parseCallRecord(netCall({ callType: "VIDEO" }))?.kind).toBe("视频");
  });

  it("treats a missing callType as voice because proto3 omits the default", () => {
    expect(parseCallRecord(netCall({ callType: undefined }))?.kind).toBe("语音");
  });

  it("rejects ordinary text payloads", () => {
    expect(parseCallRecord({ content: "你好" })).toBeNull();
    expect(parseCallRecord({ callId: "call_1" })).toBeNull();
    expect(parseCallRecord(null)).toBeNull();
  });

  it("clamps absent or negative duration to zero", () => {
    expect(parseCallRecord(netCall({ duration: undefined }))?.durationSeconds).toBe(0);
    expect(parseCallRecord(netCall({ duration: -5 }))?.durationSeconds).toBe(0);
  });
});

describe("describeCallRecord", () => {
  it("prefers duration for connected calls", () => {
    expect(describeCallRecord({ kind: "语音", status: 4, durationSeconds: 72 })).toBe(
      "语音通话 · 通话时长 1:12",
    );
  });

  it("explains missed/rejected/cancelled/interrupted records", () => {
    expect(describeCallRecord({ kind: "语音", status: 2, durationSeconds: 0 })).toBe(
      "语音通话 · 未接来电",
    );
    expect(describeCallRecord({ kind: "视频", status: 3, durationSeconds: 0 })).toBe(
      "视频通话 · 已拒绝",
    );
    expect(describeCallRecord({ kind: "语音", status: 1, durationSeconds: 0 })).toBe(
      "语音通话 · 已取消",
    );
    expect(describeCallRecord({ kind: "视频", status: 6, durationSeconds: 0 })).toBe(
      "视频通话 · 通话中断",
    );
  });

  it("falls back to a neutral label for unknown status", () => {
    expect(describeCallRecord({ kind: "语音", status: 99, durationSeconds: 0 })).toBe("语音通话");
  });
});

describe("formatCallDuration", () => {
  it("formats mm:ss and clamps negative values", () => {
    expect(formatCallDuration(0)).toBe("0:00");
    expect(formatCallDuration(75)).toBe("1:15");
    expect(formatCallDuration(-3)).toBe("0:00");
  });

  it("adds the hour segment only when needed", () => {
    expect(formatCallDuration(3725)).toBe("1:02:05");
  });
});
