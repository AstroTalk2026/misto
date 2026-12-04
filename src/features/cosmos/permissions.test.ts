/** 权限隔离单元测试：验证普通成员零管理泄露、私有频道授权及只读公告限制。 */
import { describe, expect, it } from "vitest";
import {
  canAccessChannel,
  canSpeakInChannel,
  hasPermission,
  type CosmosChannel,
} from "./permissions";

const privateChannel: CosmosChannel = {
  id: "ch-priv",
  groupId: "g2",
  name: "头部编剧私享会",
  isPrivate: true,
  speakMode: "all",
  access: [
    { type: "role", id: "admin" },
    { type: "user", id: "u-special" },
  ],
};

const announcementChannel: CosmosChannel = {
  id: "ch-notice",
  groupId: "g1",
  name: "官方公告",
  isPrivate: false,
  speakMode: "admin_only",
  access: [],
};

describe("cosmos permissions", () => {
  it("keeps member isolated from management permissions", () => {
    expect(hasPermission("member", "manage_channels")).toBe(false);
    expect(hasPermission("member", "manage_posts")).toBe(false);
    expect(hasPermission("member", "manage_roles")).toBe(false);
    expect(hasPermission("member", "approve_join")).toBe(false);
  });

  it("allows admin operational permissions but blocks role management", () => {
    expect(hasPermission("admin", "manage_channels")).toBe(true);
    expect(hasPermission("admin", "manage_posts")).toBe(true);
    expect(hasPermission("admin", "manage_roles")).toBe(false);
  });

  it("enforces private channel access by role and user grants", () => {
    expect(canAccessChannel(privateChannel, "u-owner", "owner")).toBe(true);
    expect(canAccessChannel(privateChannel, "u-admin", "admin")).toBe(true);
    expect(canAccessChannel(privateChannel, "u-special", "member")).toBe(true);
    expect(canAccessChannel(privateChannel, "u-member", "member")).toBe(false);
  });

  it("restricts speaking in announcement channels to authorized roles", () => {
    expect(canSpeakInChannel(announcementChannel, "member")).toBe(false);
    expect(canSpeakInChannel(announcementChannel, "admin")).toBe(true);
    expect(canSpeakInChannel(announcementChannel, "owner")).toBe(true);
  });
});
