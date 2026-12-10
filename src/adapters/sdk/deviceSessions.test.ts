/** 多端登录设备 adapter 单测：类型映射、排序、列表汇总与“本机不可踢”。 */
import { describe, expect, it, vi } from "vitest";
import type { IMClient } from "@astro/sdk/browser";
import {
  CurrentDeviceKickError,
  describeKickReason,
  deviceKindOf,
  deviceStateOf,
  kickDeviceSession,
  listDeviceSessions,
  normalizeLastActive,
  sortDeviceSessions,
  toDeviceSession,
  type DeviceSession,
} from "./deviceSessions";

function fakeClient(options: {
  currentDeviceId?: string;
  userId?: string;
  list?: unknown;
  remove?: (deviceId: string) => Promise<void>;
}): IMClient {
  const client = {
    getDeviceInfo: () => ({ deviceId: options.currentDeviceId ?? "dev-self" }),
    user: {
      getCurrentUser: () => ({ userId: options.userId ?? "user-1" }),
    },
    device: {
      getList: vi.fn(async () => options.list),
      remove: vi.fn(options.remove ?? (async () => undefined)),
    },
  };
  return client as unknown as IMClient;
}

describe("deviceKindOf / deviceStateOf", () => {
  it("maps sdk device types to mobile / desktop / web", () => {
    expect(deviceKindOf(1)).toBe("mobile");
    expect(deviceKindOf(2)).toBe("mobile");
    expect(deviceKindOf(3)).toBe("desktop");
    expect(deviceKindOf(4)).toBe("web");
    expect(deviceKindOf(0)).toBe("unknown");
    expect(deviceKindOf(undefined)).toBe("unknown");
  });

  it("lets banned / archived status win over the online flag", () => {
    expect(deviceStateOf(true)).toBe("online");
    expect(deviceStateOf(false)).toBe("offline");
    expect(deviceStateOf(true, 3)).toBe("banned");
    expect(deviceStateOf(true, 4)).toBe("archived");
  });
});

describe("normalizeLastActive", () => {
  it("treats small numbers as seconds and keeps millis as-is", () => {
    expect(normalizeLastActive(1_700_000_000)).toBe(1_700_000_000_000);
    expect(normalizeLastActive(1_700_000_000_000)).toBe(1_700_000_000_000);
  });

  it("drops empty or invalid timestamps", () => {
    expect(normalizeLastActive(0)).toBeUndefined();
    expect(normalizeLastActive(undefined)).toBeUndefined();
    expect(normalizeLastActive(Number.NaN)).toBeUndefined();
  });
});

describe("toDeviceSession", () => {
  it("joins system name and version, keeps optional fields", () => {
    const session = toDeviceSession(
      {
        deviceId: "dev-1",
        deviceName: " Dylan 的 MacBook ",
        deviceType: 3,
        online: true,
        status: 1,
        systemName: "macOS",
        systemVersion: "15.1",
        appVersion: "1.1.5",
        clientIp: " 1.2.3.4 ",
        lastActiveTime: 1_700_000_000,
      },
      "dev-self",
    );
    expect(session).toEqual({
      deviceId: "dev-1",
      name: "Dylan 的 MacBook",
      kind: "desktop",
      state: "online",
      isCurrent: false,
      system: "macOS 15.1",
      appVersion: "1.1.5",
      ip: "1.2.3.4",
      lastActiveAt: 1_700_000_000_000,
    });
  });

  it("marks the current device and tolerates an empty payload", () => {
    expect(toDeviceSession({ deviceId: "dev-self" }, "dev-self").isCurrent).toBe(true);
    const empty = toDeviceSession({}, "dev-self");
    expect(empty.isCurrent).toBe(false);
    expect(empty.name).toBe("");
    expect(empty.system).toBeUndefined();
  });
});

describe("sortDeviceSessions", () => {
  it("puts the current device first, then online devices, then recent activity", () => {
    const base: Omit<DeviceSession, "deviceId" | "isCurrent" | "state" | "lastActiveAt"> = {
      name: "",
      kind: "web",
    };
    const sorted = sortDeviceSessions([
      { ...base, deviceId: "offline-new", isCurrent: false, state: "offline", lastActiveAt: 300 },
      { ...base, deviceId: "online-old", isCurrent: false, state: "online", lastActiveAt: 100 },
      { ...base, deviceId: "self", isCurrent: true, state: "online", lastActiveAt: 1 },
      { ...base, deviceId: "online-new", isCurrent: false, state: "online", lastActiveAt: 200 },
    ]);
    expect(sorted.map((device) => device.deviceId)).toEqual([
      "self",
      "online-new",
      "online-old",
      "offline-new",
    ]);
  });
});

describe("listDeviceSessions", () => {
  it("maps devices, counts online ones and falls back to the page length", async () => {
    const client = fakeClient({
      list: {
        devices: [
          { deviceId: "dev-self", deviceName: "This browser", deviceType: 4, online: true },
          { deviceId: "dev-2", deviceName: "iPhone", deviceType: 2, online: false },
        ],
        totalCount: 0,
      },
    });

    const snapshot = await listDeviceSessions(client);

    expect(snapshot.total).toBe(2);
    expect(snapshot.onlineCount).toBe(1);
    expect(snapshot.devices[0]).toMatchObject({ deviceId: "dev-self", isCurrent: true });
    expect(client.device.getList).toHaveBeenCalledWith({ userId: "user-1", pageSize: 50 });
  });

  it("keeps the server total when it is larger than the page", async () => {
    const client = fakeClient({
      list: { devices: [{ deviceId: "dev-self", online: true }], totalCount: 7 },
    });
    await expect(listDeviceSessions(client)).resolves.toMatchObject({ total: 7 });
  });
});

describe("kickDeviceSession", () => {
  it("refuses to remove the current device", async () => {
    const client = fakeClient({ currentDeviceId: "dev-self" });
    await expect(kickDeviceSession(client, "dev-self")).rejects.toBeInstanceOf(
      CurrentDeviceKickError,
    );
    expect(client.device.remove).not.toHaveBeenCalled();
  });

  it("trims the id and removes other devices", async () => {
    const client = fakeClient({ currentDeviceId: "dev-self" });
    await kickDeviceSession(client, " dev-2 ");
    expect(client.device.remove).toHaveBeenCalledWith("dev-2");
  });

  it("propagates sdk errors so the caller can show them", async () => {
    const client = fakeClient({
      remove: async () => {
        throw new Error("设备移除失败");
      },
    });
    await expect(kickDeviceSession(client, "dev-2")).rejects.toThrow("设备移除失败");
  });
});

describe("describeKickReason", () => {
  it("maps known kick reasons to readable copy", () => {
    expect(describeKickReason({ kickReason: "DEVICE_COUNT_LIMIT" })).toContain("上限");
    expect(describeKickReason({ kickReason: "SINGLE_DEVICE_LIMIT" })).toContain("其他设备");
    expect(describeKickReason({ kickReason: "ADMIN_KICK" })).toContain("管理员");
  });

  it("prefers the server message and otherwise falls back", () => {
    expect(describeKickReason({ userMessage: " 已被移除 " })).toBe("已被移除");
    expect(describeKickReason({ reasonDesc: "removed" })).toBe("removed");
    expect(describeKickReason({})).toContain("重新登录");
  });
});
