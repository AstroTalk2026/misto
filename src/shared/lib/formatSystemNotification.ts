/** 将服务端站内通知 DTO（templateKey / operation / templateArgs）格式化为可读中文标题与正文。 */
import type { SystemNotifItem } from "@/features/cosmos/model/mistoStore";

export interface FormattedSystemNotification {
  kindLabel: string;
  actorName: string;
  title: string;
  body: string;
}

const TEMPLATE_TITLES: Record<string, string> = {
  "notification.contact.requestReceived": "新的好友申请",
  "notification.contact.requestAccepted": "好友申请已通过",
  "notification.contact.requestRejected": "好友申请未通过",
  "notification.contact.deleted": "联系人关系变更",
  "notification.universe.member.joinApproved": "社群加入申请已通过",
  "notification.universe.member.joinRejected": "社群加入申请未通过",
  "notification.universe.member.joinRequested": "收到新的入群申请",
  "notification.universe.member.invited": "收到社群邀请",
  "notification.universe.member.kicked": "已被移出社群",
  "notification.universe.member.banned": "社群封禁通知",
  "notification.universe.member.muted": "社群禁言通知",
  "notification.universe.member.roleChanged": "社群身份变更",
  "notification.cmty.member.joinApproved": "社群加入申请已通过",
  "notification.cmty.member.joinRejected": "社群加入申请未通过",
  "notification.cmty.member.joinRequested": "收到新的入群申请",
  "notification.cmty.member.invited": "收到社群邀请",
  "notification.cmty.member.kicked": "已被移出社群",
  "notification.cmty.member.banned": "社群封禁通知",
  "notification.cmty.member.muted": "社群禁言通知",
  "notification.cmty.member.roleChanged": "社群身份变更",
  "notification.group.invited": "收到群组邀请",
  "notification.group.joinApproved": "入群申请已通过",
  "notification.group.joinRejected": "入群申请未通过",
  "notification.group.kicked": "已被移出群组",
};

const OPERATION_TITLES: Record<string, string> = {
  request: "新的好友申请",
  acceptresponse: "好友申请已通过",
  rejectresponse: "好友申请未通过",
  accept: "好友申请已通过",
  reject: "好友申请未通过",
  joinrequest: "收到新的入群申请",
  joinapproved: "社群加入申请已通过",
  joinrejected: "社群加入申请未通过",
  approvejoin: "社群加入申请已通过",
  rejectjoin: "社群加入申请未通过",
  invite: "收到加入邀请",
  kick: "成员移出通知",
  ban: "封禁通知",
  unban: "解封通知",
  mute: "禁言通知",
  unmute: "解除禁言通知",
  rolechange: "身份角色变更",
};

const ACTION_VERBS: Record<string, string> = {
  "notification.contact.requestReceived": "申请添加你为好友",
  "notification.contact.requestAccepted": "已同意你的好友申请，现在可以开始私聊了",
  "notification.contact.requestRejected": "未通过你的好友申请",
  "notification.universe.member.joinApproved": "已通过你的社群加入申请",
  "notification.universe.member.joinRejected": "未通过你的社群加入申请",
  "notification.universe.member.joinRequested": "申请加入社群",
  "notification.universe.member.invited": "邀请你加入社群",
  "notification.universe.member.kicked": "将你移出了社群",
  "notification.cmty.member.joinApproved": "已通过你的社群加入申请",
  "notification.cmty.member.joinRejected": "未通过你的社群加入申请",
  "notification.cmty.member.joinRequested": "申请加入社群",
  "notification.cmty.member.invited": "邀请你加入社群",
  "notification.cmty.member.kicked": "将你移出了社群",
};

export function formatSystemNotification(item: SystemNotifItem): FormattedSystemNotification {
  const args = item.templateArgs ?? {};
  const kindLabel =
    item.kind === "cmty"
      ? "社群"
      : item.kind === "contact"
        ? "联系人"
        : item.kind === "group"
          ? "群组"
          : "系统";

  const actorName =
    item.actor?.nickname?.trim() ||
    args.actorName?.trim() ||
    item.actor?.userId?.trim() ||
    "系统";

  const opKey = (item.operation || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  const title =
    TEMPLATE_TITLES[item.templateKey] ||
    OPERATION_TITLES[opKey] ||
    (item.kind === "contact"
      ? "联系人动态"
      : item.kind === "cmty"
        ? "社群通知"
        : item.kind === "group"
          ? "群组通知"
          : "系统通知");

  const targetPlace =
    args.communityName?.trim() ||
    args.universeName?.trim() ||
    args.groupName?.trim() ||
    args.channelName?.trim() ||
    "";

  const note =
    args.rejectReason?.trim() ||
    args.reason?.trim() ||
    args.message?.trim() ||
    args.body?.trim() ||
    args.content?.trim() ||
    args.remark?.trim() ||
    args.title?.trim() ||
    "";

  // 组装自然中文描述，避免只重复显示发送者昵称
  let actionSentence = ACTION_VERBS[item.templateKey] || "";
  if (!actionSentence) {
    if (opKey === "request") actionSentence = "申请添加你为好友";
    else if (opKey === "acceptresponse" || opKey === "accept") {
      actionSentence = "已同意你的好友申请，现在可以开始私聊了";
    } else if (opKey === "rejectresponse" || opKey === "reject") {
      actionSentence = "未通过你的好友申请";
    } else if (opKey === "joinapproved" || opKey === "approvejoin") {
      actionSentence = "已通过你的社群加入申请";
    } else if (opKey === "joinrejected" || opKey === "rejectjoin") {
      actionSentence = "未通过你的社群加入申请";
    } else if (opKey === "invite") {
      actionSentence = "向你发送了加入邀请";
    }
  }

  const parts: string[] = [];
  if (actionSentence) {
    parts.push(`${actorName} ${actionSentence}`);
  } else if (targetPlace) {
    parts.push(`${actorName} · ${targetPlace}`);
  }
  if (targetPlace && actionSentence && !actionSentence.includes(targetPlace)) {
    parts.push(`社群：${targetPlace}`);
  }
  if (note && note !== actorName) {
    parts.push(
      item.templateKey.includes("Rejected") || opKey.includes("reject")
        ? `原因：${note}`
        : `附言：${note}`,
    );
  }

  // 若仍无详细描述，补充非重复的有效参数值（跳过 actorName / userId 等内部键）
  if (parts.length === 0) {
    const ignoredKeys = new Set(["actorName", "actorId", "userId", "targetId", "internalId"]);
    const extras = Object.entries(args)
      .filter(([k, v]) => !ignoredKeys.has(k) && String(v ?? "").trim() && String(v).trim() !== actorName)
      .map(([, v]) => String(v).trim());
    if (extras.length > 0) {
      parts.push(`${actorName} · ${extras.join(" · ")}`);
    } else {
      parts.push(`${actorName} · ${title}`);
    }
  }

  return {
    kindLabel,
    actorName,
    title,
    body: parts.join(" · "),
  };
}
