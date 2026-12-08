/** 浏览器后台桌面通知：在页面切到后台或窗口失焦时弹出系统通知，点击可聚焦窗口并定位到目标会话。 */

export interface DesktopNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  /** 强制展示（用于授权成功确认或手动测试弹窗） */
  force?: boolean;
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
  if (window.Notification.permission !== "granted") return false;

  // 页面切到后台（document.hidden）或用户切到其他窗口/应用（!document.hasFocus()）时触发桌面通知
  const isUnfocused = document.hidden || !document.hasFocus();
  if (!opts.force && !isUnfocused) return false;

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
    // 部分移动浏览器要求通过 ServiceWorkerRegistration.showNotification 发送
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.ready
        .then((reg) =>
          reg.showNotification(opts.title, {
            body: opts.body,
            icon: "/icons/icon-192.png",
            badge: "/icons/icon-192.png",
            tag: opts.tag,
          }),
        )
        .catch(() => {});
      return true;
    }
    return false;
  }
}
