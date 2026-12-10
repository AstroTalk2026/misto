/** 单聊通话状态机单测：来电识别、主叫接通、终态匹配与忙线保护。 */
import { describe, expect, it } from "vitest";
import type { ActiveCallState } from "@/features/cosmos/model/mistoStore";
import {
  applyCallPush,
  callEndNotice,
  formatCallDuration,
  isIncomingCall,
  outgoingCallFromView,
  parseCallStatus,
  pickPendingCall,
  toCallKind,
  type RtcCallLike,
} from "./callFlow";

const ME = "u_me";
const PEER = "u_peer";

function call(partial: Partial<RtcCallLike> = {}): RtcCallLike {
  return {
    callId: "call_1",
    roomId: "room_1",
    callType: "VIDEO",
    status: "RINGING",
    creatorUserId: PEER,
    targetId: ME,
    ...partial,
  };
}

function state(partial: Partial<ActiveCallState> = {}): ActiveCallState {
  return {
    callId: "call_1",
    roomId: "room_1",
    peerId: PEER,
    peerName: "小星",
    kind: "视频",
    direction: "incoming",
    status: "ringing",
    ...partial,
  };
}

const resolveName = (id: string) => (id === PEER ? "小星" : "");

describe("toCallKind / parseCallStatus", () => {
  it("maps SDK enum values and tolerates lowercase legacy values", () => {
    expect(toCallKind("VIDEO")).toBe("视频");
    expect(toCallKind("video")).toBe("视频");
    expect(toCallKind("VOICE")).toBe("语音");
    expect(toCallKind(undefined)).toBe("语音");
  });

  it("normalizes ringing/active aliases and unknown statuses", () => {
    expect(parseCallStatus("RINGING")).toBe("ringing");
    expect(parseCallStatus("calling")).toBe("ringing");
    expect(parseCallStatus("ACTIVE")).toBe("active");
    expect(parseCallStatus("accepted")).toBe("active");
    expect(parseCallStatus("ARCHIVED")).toBe("unknown");
  });
});

describe("isIncomingCall", () => {
  it("treats only pushes created by the other side as incoming", () => {
    expect(isIncomingCall(call(), ME)).toBe(true);
    expect(isIncomingCall(call({ creatorUserId: ME, targetId: PEER }), ME)).toBe(false);
  });
});

describe("applyCallPush", () => {
  it("does not turn the caller's own RINGING echo into an incoming call", () => {
    const transition = applyCallPush(
      null,
      call({ creatorUserId: ME, targetId: PEER }),
      ME,
      resolveName,
    );
    expect(transition).toEqual({ action: "ignore" });
  });

  it("creates an incoming ringing state with the resolved contact name", () => {
    const transition = applyCallPush(null, call(), ME, resolveName);
    expect(transition).toMatchObject({
      action: "update",
      incomingRing: true,
      call: {
        callId: "call_1",
        roomId: "room_1",
        peerId: PEER,
        peerName: "小星",
        kind: "视频",
        direction: "incoming",
        status: "ringing",
      },
    });
  });

  it("moves the caller from ringing to connected when the callee accepts (ACTIVE)", () => {
    const current = state({ direction: "outgoing", status: "ringing" });
    const transition = applyCallPush(
      current,
      call({ status: "ACTIVE", creatorUserId: ME, targetId: PEER }),
      ME,
      resolveName,
    );
    expect(transition).toMatchObject({
      action: "update",
      call: { callId: "call_1", status: "connected", direction: "outgoing", peerId: PEER },
    });
  });

  it("keeps the incoming direction when the callee receives ACTIVE", () => {
    const transition = applyCallPush(state(), call({ status: "ACTIVE" }), ME, resolveName);
    expect(transition).toMatchObject({
      action: "update",
      call: { status: "connected", direction: "incoming", peerName: "小星" },
    });
  });

  it("ignores a repeated RINGING after the call is connected", () => {
    const current = state({ status: "connected" });
    expect(applyCallPush(current, call(), ME, resolveName)).toEqual({ action: "ignore" });
  });

  it("rejects a second incoming call while already in a call", () => {
    const current = state({ callId: "call_active", status: "connected" });
    expect(applyCallPush(current, call({ callId: "call_2" }), ME, resolveName)).toEqual({
      action: "busy",
      callId: "call_2",
    });
  });

  it("ignores terminal pushes for a different call id", () => {
    const current = state({ callId: "call_2", status: "ringing" });
    expect(applyCallPush(current, call({ status: "ENDED" }), ME, resolveName)).toEqual({
      action: "ignore",
    });
  });

  it("clears the matching call and explains a rejection to the caller", () => {
    const current = state({ direction: "outgoing", status: "ringing" });
    expect(
      applyCallPush(
        current,
        call({ status: "REJECTED", creatorUserId: ME, targetId: PEER }),
        ME,
        resolveName,
      ),
    ).toEqual({ action: "clear", callId: "call_1", toast: "对方已拒绝接听" });
  });

  it("silently clears a locally ended call", () => {
    expect(applyCallPush(state({ status: "connected" }), call({ status: "ENDED" }), ME, resolveName))
      .toEqual({ action: "clear", callId: "call_1", toast: undefined });
  });
});

describe("callEndNotice", () => {
  it("speaks to the caller and callee differently", () => {
    expect(callEndNotice("busy", true)).toBe("对方正在通话中");
    expect(callEndNotice("timeout", false)).toBe("来电已超时");
    expect(callEndNotice("ended", true)).toBeUndefined();
  });
});

describe("outgoingCallFromView", () => {
  it("keeps roomId/kind from the invite response and maps status", () => {
    expect(
      outgoingCallFromView(
        { callId: "call_9", roomId: "room_9", callType: "VIDEO", status: "RINGING" },
        PEER,
        "小星",
      ),
    ).toEqual({
      callId: "call_9",
      roomId: "room_9",
      peerId: PEER,
      peerName: "小星",
      kind: "视频",
      direction: "outgoing",
      status: "ringing",
    });

    expect(
      outgoingCallFromView(
        { callId: "call_9", callType: "VOICE", status: "ACTIVE" },
        PEER,
        "小星",
      ).status,
    ).toBe("connected");
  });
});

describe("formatCallDuration", () => {
  it("formats mm:ss and clamps negative values", () => {
    expect(formatCallDuration(0)).toBe("0:00");
    expect(formatCallDuration(9)).toBe("0:09");
    expect(formatCallDuration(75)).toBe("1:15");
    expect(formatCallDuration(-3)).toBe("0:00");
  });

  it("adds the hour segment only when needed", () => {
    expect(formatCallDuration(3600)).toBe("1:00:00");
    expect(formatCallDuration(3725)).toBe("1:02:05");
  });
});

describe("pickPendingCall", () => {
  it("prefers an active call over a ringing one", () => {
    const restored = pickPendingCall(
      [
        call({ callId: "call_ring", status: "RINGING" }),
        call({ callId: "call_live", status: "ACTIVE" }),
      ],
      ME,
      resolveName,
    );
    expect(restored).toMatchObject({
      callId: "call_live",
      status: "connected",
      direction: "incoming",
      peerName: "小星",
    });
  });

  it("restores an outgoing ringing call when the creator is me", () => {
    const restored = pickPendingCall(
      [call({ status: "RINGING", creatorUserId: ME, targetId: PEER })],
      ME,
      resolveName,
    );
    expect(restored).toMatchObject({
      status: "ringing",
      direction: "outgoing",
      peerId: PEER,
    });
  });

  it("ignores ended calls and empty lists", () => {
    expect(pickPendingCall([call({ status: "ENDED" })], ME, resolveName)).toBeNull();
    expect(pickPendingCall([], ME, resolveName)).toBeNull();
  });
});
