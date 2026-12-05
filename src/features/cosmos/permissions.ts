/** 宇宙角色与频道权限判断：全站权限收敛到此模块，禁止在页面硬编码角色判断。 */

export type PermissionCode =
  | "manage_channels"
  | "manage_posts"
  | "manage_roles"
  | "approve_join"
  | "post_in_readonly";

export interface CosmosRole {
  code: string;
  /** 后端真实 roleCode（例如 cmty_owner / cmty_admin / cmty_member 或自定义角色码） */
  serverCode?: string;
  name: string;
  priority: number;
  locked: boolean;
  isSystem?: boolean;
  permissions: readonly PermissionCode[];
}

export interface ChannelAccessGrant {
  type: "role" | "user";
  id: string;
}

export interface CosmosChannel {
  id: string;
  groupId: string;
  name: string;
  description?: string;
  channelType?: "text" | "voice";
  /** 服务端是否已为该频道开通频道帖（通过 listArticles 探测） */
  articleEnabled?: boolean;
  /** 已开通频道帖时的帖子数 */
  articleCount?: number;
  isPrivate: boolean;
  speakMode: "all" | "admin_only";
  access: readonly ChannelAccessGrant[];
}

export const DEFAULT_ROLES: readonly CosmosRole[] = [
  {
    code: "owner",
    name: "社群主",
    priority: 100,
    locked: true,
    permissions: [
      "manage_channels",
      "manage_posts",
      "manage_roles",
      "approve_join",
      "post_in_readonly",
    ],
  },
  {
    code: "admin",
    name: "社群管理员",
    priority: 80,
    locked: false,
    permissions: ["manage_channels", "manage_posts", "approve_join", "post_in_readonly"],
  },
  {
    code: "creator",
    name: "特邀创作者",
    priority: 50,
    locked: false,
    permissions: ["manage_posts"],
  },
  {
    code: "member",
    name: "普通成员",
    priority: 10,
    locked: false,
    permissions: [],
  },
];

export function hasPermission(
  roleCode: string,
  perm: PermissionCode,
  roles: readonly CosmosRole[] = DEFAULT_ROLES,
): boolean {
  const role = roles.find((r) => r.code === roleCode);
  return role ? role.permissions.includes(perm) : false;
}

export function canAccessChannel(
  channel: CosmosChannel,
  userId: string,
  roleCode: string,
): boolean {
  if (!channel.isPrivate || roleCode === "owner") return true;
  return channel.access.some(
    (grant) =>
      (grant.type === "role" && grant.id === roleCode) ||
      (grant.type === "user" && grant.id === userId),
  );
}

export function canSpeakInChannel(
  channel: CosmosChannel,
  roleCode: string,
  roles: readonly CosmosRole[] = DEFAULT_ROLES,
): boolean {
  if (channel.speakMode === "all") return true;
  return hasPermission(roleCode, "post_in_readonly", roles);
}
