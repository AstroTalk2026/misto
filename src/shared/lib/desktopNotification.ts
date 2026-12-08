/** 浏览器后台桌面通知：仅在页面处于后台（document.hidden）且用户已授权时弹出，点击可聚焦窗口并定位到目标会话。 */

export interface DesktopNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}

export function getDesktopNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return window.Notification.permission;
}

export async function requestDesktopNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

export function showDesktopNotification(opts: DesktopNotificationOptions): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (!("Notification" in window)) return false;
  // 仅当页面不在前台（切到其他标签页或最小化）时发系统桌面弹窗；在前台由站内浮窗承载
  if (!document.hidden) return false;
  if (window.Notification.permission !== "granted") return false;

  try {
    const n = new window.Notification(opts.title, {
      body: opts.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: opts.tag,
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        /* 忽略聚焦失败 */
      }
      n.close();
      opts.onClick?.();
    };
    window.setTimeout(() => {
      try {
        n.close();
      } catch {
        /* 忽略关闭失败 */
      }
    }, 6500);
    return true;
  } catch {
    return false;
  }
}
