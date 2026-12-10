/** 多端登录设备：把 @astro/sdk 的 device 模块映射成设置页可直接渲染的视图模型。 */
import type { IMClient } from "@astro/sdk/browser";

/** 设备形态，仅用于选图标，服务端枚举细节不外泄到 UI。 */
export type DeviceKind = "mobile" | "desktop" | "web" | "unknown";

/** 设备可用状态：在线 / 离线 / 已封禁 / 已失效（归档）。 */
export type DeviceState = "online" | "offline" | "banned" | "archived";

export interface DeviceSession {
  deviceId: string;
  /** 服务端设备名，可能为空，由 UI 兜底“未知设备”。 */
  name: string;
  kind: DeviceKind;
  state: DeviceState;
  /** 是否为当前浏览器这一台，本机不可“移除”。 */
  isCurrent: boolean;
  /** 系统名 + 版本，例如 “Windows 11”。 */
  system?: string;
  appVersion?: string;
  ip?: string;
  /** 统一成毫秒时间戳；服务端可能回秒。 */
  lastActiveAt?: number;
}

export interface DeviceSessionsSnapshot {
  devices: DeviceSession[];
  /** 服务端总数（可能大于当前页）。 */
  total: number;
  onlineCount: number;
}

/** 与服务端 im.device.DeviceType 对齐。 */
const DEVICE_TYPE_MOBILE = new Set([1, 2]);
const DEVICE_TYPE_DESKTOP = 3;
const DEVICE_TYPE_WEB = 4;
/** 与服务端 im.device.DeviceStatus 对齐。 */
const DEVICE_STATUS_BANNED = 3;
const DEVICE_STATUS_ARCHIVED = 4;

const DEFAULT_PAGE_SIZE = 50;

export class CurrentDeviceKickError extends Error {
  readonly code = "CURRENT_DEVICE";

  constructor() {
    super("当前设备请使用退出登录");
    this.name = "CurrentDeviceKickError";
  }
}

export function deviceKindOf(deviceType?: number): DeviceKind {
  if (deviceType !== undefined && DEVICE_TYPE_MOBILE.has(deviceType)) return "mobile";
  if (deviceType === DEVICE_TYPE_DESKTOP) return "desktop";
  if (deviceType === DEVICE_TYPE_WEB) return "web";
  return "unknown";
}

export function deviceStateOf(online: boolean | undefined, status?: number): DeviceState {
  if (status === DEVICE_STATUS_BANNED) return "banned";
  if (status === DEVICE_STATUS_ARCHIVED) return "archived";
  return online ? "online" : "offline";
}

/** 服务端 lastActiveTime 单位不统一（秒 / 毫秒都有），统一成毫秒。 */
export function normalizeLastActive(raw?: number): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return undefined;
  return raw < 1e12 ? raw * 1000 : raw;
}

type DeviceLike = {
  deviceId?: string;
  deviceName?: string;
  deviceType?: number;
  status?: number;
  online?: boolean;
  appVersion?: string;
  clientIp?: string;
  lastActiveTime?: number;
  systemName?: string;
  systemVersion?: string;
  brand?: string;
  model?: string;
};

export function toDeviceSession(device: DeviceLike, currentDeviceId: string): DeviceSession {
  const system = [device.systemName, device.systemVersion]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return {
    deviceId: device.deviceId ?? "",
    name: device.deviceName?.trim() || "",
    kind: deviceKindOf(device.deviceType),
    state: deviceStateOf(device.online, device.status),
    isCurrent: Boolean(device.deviceId) && device.deviceId === currentDeviceId,
    system: system || undefined,
    appVersion: device.appVersion?.trim() || undefined,
    ip: device.clientIp?.trim() || undefined,
    lastActiveAt: normalizeLastActive(device.lastActiveTime),
  };
}

/** 本机置顶，其余按在线优先、最近活跃排序。 */
export function sortDeviceSessions(devices: DeviceSession[]): DeviceSession[] {
  return [...devices].sort((a, b) => {
    if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
    const aOnline = a.state === "online";
    const bOnline = b.state === "online";
    if (aOnline !== bOnline) return aOnline ? -1 : 1;
    return (b.lastActiveAt ?? 0) - (a.lastActiveAt ?? 0);
  });
}

export function currentDeviceIdOf(client: IMClient): string {
  try {
    return client.getDeviceInfo().deviceId ?? "";
  } catch {
    return "";
  }
}

export async function listDeviceSessions(client: IMClient): Promise<DeviceSessionsSnapshot> {
  const userId = client.user.getCurrentUser()?.userId ?? "";
  const response = await client.device.getList({ userId, pageSize: DEFAULT_PAGE_SIZE });
  const currentDeviceId = currentDeviceIdOf(client);
  const devices = sortDeviceSessions(
    response.devices.map((device) => toDeviceSession(device, currentDeviceId)),
  );
  return {
    devices,
    total: response.totalCount > 0 ? response.totalCount : devices.length,
    onlineCount: devices.filter((device) => device.state === "online").length,
  };
}

/** 移除（踢下线）其他设备；本机必须走“退出登录”，SDK 也拒绝对本机调用。 */
export async function kickDeviceSession(client: IMClient, deviceId: string): Promise<void> {
  const target = deviceId.trim();
  if (!target) throw new Error("设备 ID 不能为空");
  if (target === currentDeviceIdOf(client)) throw new CurrentDeviceKickError();
  await client.device.remove(target);
}

/** 把 SDK 的踢下线原因翻成登录页可读文案。 */
export function describeKickReason(event: {
  kickReason?: string;
  userMessage?: string;
  reasonDesc?: string;
}): string {
  switch (event.kickReason) {
    case "DEVICE_COUNT_LIMIT":
      return "登录设备数已达上限，当前设备已被挤下线";
    case "SINGLE_DEVICE_LIMIT":
      return "账号已在其他设备登录，当前设备已下线";
    case "DEVICE_TYPE_LIMIT":
      return "同类型设备登录数已达上限，当前设备已下线";
    case "ADMIN_KICK":
      return "当前设备已被管理员强制下线";
    case "USER_DISCONNECT":
      return "当前设备已退出登录";
    default:
      return (
        event.userMessage?.trim() ||
        event.reasonDesc?.trim() ||
        "你已在其他设备登录，或当前设备已被移除，请重新登录"
      );
  }
}
