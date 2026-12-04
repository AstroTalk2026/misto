"use client";
/** 宇宙管理弹窗：宇宙设置、频道分组与私有授权、角色权限矩阵、帖子治理与成员审批。 */
import { useEffect, useMemo, useState } from "react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { Lock, Plus, Shield, Trash2, Users, X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Switch } from "@/shared/ui/Switch";
import {
  hasPermission,
  type CosmosRole,
  type PermissionCode,
} from "@/features/cosmos/permissions";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import {
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  channelGroupsAtom,
  channelsAtom,
  coldStartModeAtom,
  cosmosListAtom,
  cosmosMembersAtom,
  forumPostsAtom,
  joinRequestsAtom,
  personaAtom,
  rolesAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";

export type ManageTab = "general" | "channels" | "roles" | "posts" | "members";

interface CosmosManageModalProps {
  open: boolean;
  initialTab?: ManageTab;
  onClose: () => void;
}

const PERMISSION_LABELS: { code: PermissionCode; label: string; desc: string }[] = [
  { code: "manage_channels", label: "频道与分组管理", desc: "创建、编辑、删除频道及设置私有授权" },
  { code: "manage_posts", label: "干货区治理", desc: "置顶、加精、锁评、删帖与同步语音纪要" },
  { code: "manage_roles", label: "角色与权限分配", desc: "新增自定义角色并调整成员身份" },
  { code: "approve_join", label: "入宇审批", desc: "审核私密宇宙的新成员加入申请" },
  { code: "post_in_readonly", label: "只读频道发言", desc: "在「仅管理员发言」频道发送公告消息" },
];

export function CosmosManageModal({ open, initialTab = "general", onClose }: CosmosManageModalProps) {
  const { client } = useMistoSdk();
  const [cosmosList, setCosmosList] = useAtom(cosmosListAtom);
  const [activeKey, setActiveKey] = useAtom(activeCosmosKeyAtom);
  const persona = useAtomValue(personaAtom);
  const [roles, setRoles] = useAtom(rolesAtom);
  const [groups, setGroups] = useAtom(channelGroupsAtom);
  const [channels, setChannels] = useAtom(channelsAtom);
  const setActiveChannelId = useSetAtom(activeChannelIdAtom);
  const [posts, setPosts] = useAtom(forumPostsAtom);
  const [members, setMembers] = useAtom(cosmosMembersAtom);
  const [joinRequests, setJoinRequests] = useAtom(joinRequestsAtom);
  const setColdStart = useSetAtom(coldStartModeAtom);
  const setToast = useSetAtom(toastAtom);

  const canManageChannels = hasPermission(persona, "manage_channels", roles);
  const canManagePosts = hasPermission(persona, "manage_posts", roles);
  const canManageRoles = hasPermission(persona, "manage_roles", roles);
  const canApproveJoin = hasPermission(persona, "approve_join", roles);
  const isOwner = persona === "owner";

  const availableTabs = useMemo(() => {
    const tabs: { value: ManageTab; label: string }[] = [];
    if (canManageChannels || isOwner) tabs.push({ value: "general", label: "宇宙设置" });
    if (canManageChannels) tabs.push({ value: "channels", label: "频道与授权" });
    if (canManageRoles) tabs.push({ value: "roles", label: "角色权限" });
    if (canManagePosts) tabs.push({ value: "posts", label: "帖子管理" });
    if (canApproveJoin || canManageRoles) tabs.push({ value: "members", label: "成员审批" });
    return tabs;
  }, [canApproveJoin, canManageChannels, canManagePosts, canManageRoles, isOwner]);

  const [tab, setTab] = useState<ManageTab>(initialTab);

  useEffect(() => {
    if (!open) return;
    if (availableTabs.some((t) => t.value === initialTab)) {
      setTab(initialTab);
    } else if (availableTabs[0]) {
      setTab(availableTabs[0].value);
    }
  }, [open, initialTab, availableTabs]);

  const currentCosmos = cosmosList.find((c) => c.key === activeKey) ?? cosmosList[0];

  // General tab state
  const [cosmosNameDraft, setCosmosNameDraft] = useState(currentCosmos?.name ?? "");
  const [cosmosVisDraft, setCosmosVisDraft] = useState<"公开" | "私密">(currentCosmos?.vis ?? "公开");
  const [dangerAction, setDangerAction] = useState<"transfer" | "dissolve" | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>("u_su");

  useEffect(() => {
    if (currentCosmos) {
      setCosmosNameDraft(currentCosmos.name);
      setCosmosVisDraft(currentCosmos.vis);
    }
  }, [currentCosmos]);

  // Channels tab state
  const [newGroupName, setNewGroupName] = useState("");
  const [newChName, setNewChName] = useState("");
  const [newChGroupId, setNewChGroupId] = useState(groups[0]?.id ?? "");
  const [newChPrivate, setNewChPrivate] = useState(false);
  const [newChSpeakMode, setNewChSpeakMode] = useState<"all" | "admin_only">("all");
  const [grantModeByCh, setGrantModeByCh] = useState<Record<string, "role" | "user">>({});
  const [grantTargetByCh, setGrantTargetByCh] = useState<Record<string, string>>({});

  useEffect(() => {
    if (groups.length > 0 && !groups.some((g) => g.id === newChGroupId)) {
      setNewChGroupId(groups[0].id);
    }
  }, [groups, newChGroupId]);

  // Roles tab state
  const [newRoleName, setNewRoleName] = useState("");
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>("admin");

  const selectedRole = roles.find((r) => r.code === selectedRoleCode) ?? roles[0];

  if (!open || availableTabs.length === 0 || !currentCosmos) return null;

  async function saveGeneral() {
    const trimmed = cosmosNameDraft.trim();
    if (!trimmed) {
      setToast("宇宙名称不能为空");
      return;
    }
    if (client) {
      try {
        await client.cmty.update(currentCosmos.key, { name: trimmed });
      } catch (err) {
        setToast(err instanceof Error ? `保存失败：${err.message}` : "保存宇宙设置失败");
        return;
      }
    }
    setCosmosList((prev) =>
      prev.map((c) => (c.key === currentCosmos.key ? { ...c, name: trimmed, vis: cosmosVisDraft } : c)),
    );
    setToast("宇宙设置已保存");
  }

  async function confirmDanger() {
    if (dangerAction === "transfer") {
      const target = members.find((m) => m.id === transferTargetId);
      if (client && target) {
        try {
          await client.cmty.transfer(currentCosmos.key, target.id);
        } catch (err) {
          setToast(err instanceof Error ? `转让失败：${err.message}` : "转让社群主失败");
          return;
        }
      }
      setToast(`已向 ${target?.name ?? "目标成员"} 完成社群主转让`);
      setDangerAction(null);
      return;
    }
    if (dangerAction === "dissolve") {
      if (client) {
        try {
          await client.cmty.dissolve(currentCosmos.key);
        } catch (err) {
          setToast(err instanceof Error ? `解散失败：${err.message}` : "解散宇宙失败");
          return;
        }
      }
      const remaining = cosmosList.filter((c) => c.key !== currentCosmos.key);
      setCosmosList(remaining);
      const nextJoined = remaining.find((c) => c.joined);
      if (nextJoined) {
        setActiveKey(nextJoined.key);
      } else {
        setColdStart(true);
      }
      setDangerAction(null);
      onClose();
      setToast(`宇宙「${currentCosmos.name}」已解散`);
    }
  }

  async function addGroup() {
    const name = newGroupName.trim();
    if (!name) return;
    let id = `g_${Date.now()}`;
    if (client) {
      try {
        const created = await client.cmch.createGroup(currentCosmos.key, name);
        id = created.groupId;
      } catch (err) {
        setToast(err instanceof Error ? `新建分组失败：${err.message}` : "新建分组失败");
        return;
      }
    }
    setGroups((prev) => [...prev.filter((g) => g.id !== "default"), { id, name }]);
    setNewChGroupId(id);
    setNewGroupName("");
    setToast(`已新建分组「${name}」`);
  }

  async function deleteGroup(groupId: string) {
    const count = channels.filter((c) => c.groupId === groupId).length;
    if (count > 0) {
      setToast(`该分组下仍有 ${count} 个频道，请先移走或删除频道后再删分组`);
      return;
    }
    if (client) {
      try {
        await client.cmch.deleteGroup(currentCosmos.key, groupId);
      } catch (err) {
        setToast(err instanceof Error ? `删除分组失败：${err.message}` : "删除分组失败");
        return;
      }
    }
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setToast("空分组已删除");
  }

  async function addChannel() {
    const name = newChName.trim();
    if (!name) return;
    let groupId = newChGroupId || groups[0]?.id || "";
    let id = `ch_${Date.now()}`;
    if (client) {
      try {
        // 若当前仅有本地占位分组，先在后端创建真实分组
        if (!groupId || groupId === "default") {
          const createdGroup = await client.cmch.createGroup(currentCosmos.key, "交流频道");
          groupId = createdGroup.groupId;
          setGroups((prev) => [
            ...prev.filter((g) => g.id !== "default"),
            { id: groupId, name: createdGroup.groupName },
          ]);
          setNewChGroupId(groupId);
        }
        const created = await client.cmch.createChannel({
          communityId: currentCosmos.key,
          groupId,
          channelName: name,
          channelType: 0,
          isPrivate: newChPrivate,
        });
        id = created.channelId;
        if (newChSpeakMode === "admin_only") {
          await client.cmch.updateChannel(id, { muteAll: true }).catch(() => {});
        }
      } catch (err) {
        setToast(err instanceof Error ? `创建频道失败：${err.message}` : "创建频道失败");
        return;
      }
    }
    setChannels((prev) => [
      ...prev,
      {
        id,
        groupId,
        name,
        isPrivate: newChPrivate,
        speakMode: newChSpeakMode,
        access: newChPrivate ? [{ type: "role", id: "admin" }] : [],
      },
    ]);
    setNewChName("");
    setActiveChannelId(id);
    setToast(`已创建频道 #${name}`);
  }

  async function addChannelGrant(channelId: string) {
    const mode = grantModeByCh[channelId] ?? "role";
    const defaultTarget = mode === "role" ? "creator" : members[0]?.id ?? "u_zhe";
    const targetId = grantTargetByCh[channelId] ?? defaultTarget;
    if (client) {
      try {
        await client.cmch.grantAccess(channelId, [
          { subjectType: (mode === "role" ? 1 : 0) as never, subjectId: targetId },
        ]);
      } catch (err) {
        setToast(err instanceof Error ? `授权失败：${err.message}` : "添加授权失败");
        return;
      }
    }
    setChannels((prev) =>
      prev.map((ch) => {
        if (ch.id !== channelId) return ch;
        if (ch.access.some((a) => a.type === mode && a.id === targetId)) return ch;
        return { ...ch, access: [...ch.access, { type: mode, id: targetId }] };
      }),
    );
    setToast("已添加私有频道访问授权");
  }

  async function removeChannelGrant(channelId: string, type: "role" | "user", id: string) {
    if (client) {
      try {
        await client.cmch.revokeAccess(channelId, [
          { subjectType: (type === "role" ? 1 : 0) as never, subjectId: id },
        ]);
      } catch (err) {
        setToast(err instanceof Error ? `撤销授权失败：${err.message}` : "撤销授权失败");
        return;
      }
    }
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId
          ? { ...ch, access: ch.access.filter((a) => !(a.type === type && a.id === id)) }
          : ch,
      ),
    );
    setToast("已撤销访问授权");
  }

  async function addRole() {
    const name = newRoleName.trim();
    if (!name) return;
    let code = `role_${Date.now()}`;
    if (client) {
      try {
        const created = await client.cmty.createRole(currentCosmos.key, {
          roleName: name,
          roleCode: code,
        } as never);
        code = created.roleCode || code;
      } catch (err) {
        setToast(err instanceof Error ? `新建角色失败：${err.message}` : "新建角色失败");
        return;
      }
    }
    const nextRole: CosmosRole = {
      code,
      name,
      priority: 40,
      locked: false,
      permissions: [],
    };
    setRoles((prev) => [...prev, nextRole]);
    setSelectedRoleCode(code);
    setNewRoleName("");
    setToast(`已新建角色「${name}」`);
  }

  function toggleRolePermission(roleCode: string, perm: PermissionCode) {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.code !== roleCode || r.locked) return r;
        const exists = r.permissions.includes(perm);
        return {
          ...r,
          permissions: exists
            ? r.permissions.filter((p) => p !== perm)
            : [...r.permissions, perm],
        };
      }),
    );
  }

  async function handleJoinRequest(reqId: string, approve: boolean) {
    const req = joinRequests.find((r) => r.id === reqId);
    if (client && req?.numericRequestId) {
      try {
        if (approve) {
          await client.cmty.approveJoin(currentCosmos.key, req.numericRequestId);
        } else {
          await client.cmty.rejectJoin(currentCosmos.key, req.numericRequestId);
        }
      } catch (err) {
        setToast(err instanceof Error ? `审批失败：${err.message}` : "入宇审批失败");
        return;
      }
    }
    setJoinRequests((prev) => prev.filter((r) => r.id !== reqId));
    if (approve && req) {
      setMembers((prev) => [
        ...prev,
        {
          id: `u_${Date.now()}`,
          name: req.name,
          avatar: req.name.slice(0, 1),
          color: "#10B981",
          roleCode: "member",
        },
      ]);
      setToast(`已通过 ${req.name} 的入宇申请`);
    } else if (req) {
      setToast(`已忽略 ${req.name} 的入宇申请`);
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={`管理 · ${currentCosmos.name}`}
        subtitle="基于当前角色权限展示可治理项，变更即时生效"
        size="lg"
        footer={
          <Button variant="primary" onClick={onClose}>
            完成
          </Button>
        }
      >
        <div className="space-y-5">
          <div className="overflow-x-auto pb-1">
            <SegmentedControl value={tab} onChange={setTab} options={availableTabs} />
          </div>

          {tab === "general" && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-medium text-[var(--e-text-2)]">
                    宇宙名称
                  </span>
                  <input
                    value={cosmosNameDraft}
                    onChange={(e) => setCosmosNameDraft(e.target.value)}
                    className="h-9 w-full rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-3 text-[13px] text-[var(--e-text)] outline-none focus:border-[var(--e-accent)]"
                  />
                </label>

                <div>
                  <span className="mb-1.5 block text-[12px] font-medium text-[var(--e-text-2)]">
                    可见范围
                  </span>
                  <SegmentedControl
                    value={cosmosVisDraft}
                    onChange={setCosmosVisDraft}
                    options={[
                      { value: "公开", label: "公开（可被发现）" },
                      { value: "私密", label: "私密（需审批）" },
                    ]}
                  />
                </div>
              </div>

              <div>
                <Button variant="primary" size="md" onClick={saveGeneral}>
                  保存基础设置
                </Button>
              </div>

              {isOwner && (
                <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-danger-soft)] p-4">
                  <div className="text-[13px] font-semibold text-[var(--e-danger)]">社群主高危操作</div>
                  <p className="mt-1 text-[12px] text-[var(--e-text-2)]">
                    仅社群主可见。转让社群主或解散宇宙均需要二次确认。
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setDangerAction("transfer")}>
                      转让社群主
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setDangerAction("dissolve")}>
                      解散当前宇宙
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "channels" && canManageChannels && (
            <div className="space-y-5">
              <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] p-3.5">
                <div className="mb-2 text-[12.5px] font-semibold text-[var(--e-text)]">频道分组</div>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => {
                    const chCount = channels.filter((c) => c.groupId === g.id).length;
                    return (
                      <div
                        key={g.id}
                        className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-2.5 py-1 text-[12px]"
                      >
                        <span className="font-medium text-[var(--e-text)]">{g.name}</span>
                        <span className="text-[11px] text-[var(--e-text-3)]">{chCount} 频道</span>
                        <button
                          type="button"
                          onClick={() => deleteGroup(g.id)}
                          aria-label={`删除分组 ${g.name}`}
                          className="text-[var(--e-text-3)] hover:text-[var(--e-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="输入新分组名称…"
                    className="h-8 flex-1 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-2.5 text-[12.5px] text-[var(--e-text)] outline-none focus:border-[var(--e-accent)]"
                  />
                  <Button variant="soft" size="sm" onClick={addGroup}>
                    <Plus className="h-3.5 w-3.5" />
                    新建分组
                  </Button>
                </div>
              </div>

              <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] p-3.5">
                <div className="mb-2.5 text-[12.5px] font-semibold text-[var(--e-text)]">新建频道</div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    value={newChName}
                    onChange={(e) => setNewChName(e.target.value)}
                    placeholder="频道名称（无需输入 #）"
                    className="h-8 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-2.5 text-[12.5px] text-[var(--e-text)] outline-none focus:border-[var(--e-accent)]"
                  />
                  <select
                    value={newChGroupId}
                    onChange={(e) => setNewChGroupId(e.target.value)}
                    className="h-8 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-2.5 text-[12.5px] text-[var(--e-text)] outline-none"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        分组：{g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--e-text-2)]">
                    <label className="inline-flex items-center gap-1.5">
                      <Switch
                        checked={newChPrivate}
                        onChange={setNewChPrivate}
                        label="私有频道"
                      />
                      私有频道
                    </label>
                    <SegmentedControl
                      value={newChSpeakMode}
                      onChange={setNewChSpeakMode}
                      options={[
                        { value: "all", label: "全员发言" },
                        { value: "admin_only", label: "仅管理员" },
                      ]}
                    />
                  </div>
                  <Button variant="primary" size="sm" onClick={addChannel}>
                    <Plus className="h-3.5 w-3.5" />
                    创建频道
                  </Button>
                </div>
              </div>

              <div className="space-y-2.5">
                {channels.map((ch) => {
                  const grantMode = grantModeByCh[ch.id] ?? "role";
                  const defaultTarget = grantMode === "role" ? "creator" : members[0]?.id ?? "u_zhe";
                  const grantTarget = grantTargetByCh[ch.id] ?? defaultTarget;
                  return (
                    <div
                      key={ch.id}
                      className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--e-text)]">
                          {ch.isPrivate && <Lock className="h-3.5 w-3.5 text-[var(--e-accent)]" />}
                          <span>#{ch.name}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <SegmentedControl
                            value={ch.isPrivate ? "private" : "public"}
                            onChange={(v) =>
                              setChannels((prev) =>
                                prev.map((item) =>
                                  item.id === ch.id ? { ...item, isPrivate: v === "private" } : item,
                                ),
                              )
                            }
                            options={[
                              { value: "public", label: "公开" },
                              { value: "private", label: "私有" },
                            ]}
                          />
                          <SegmentedControl
                            value={ch.speakMode}
                            onChange={(v) => {
                              if (client) {
                                void client.cmch
                                  .updateChannel(ch.id, { muteAll: v === "admin_only" })
                                  .catch((err) =>
                                    setToast(
                                      err instanceof Error ? `更新失败：${err.message}` : "更新频道失败",
                                    ),
                                  );
                              }
                              setChannels((prev) =>
                                prev.map((item) =>
                                  item.id === ch.id ? { ...item, speakMode: v } : item,
                                ),
                              );
                            }}
                            options={[
                              { value: "all", label: "全员" },
                              { value: "admin_only", label: "仅管理员" },
                            ]}
                          />
                          {channels.length > 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                if (client) {
                                  try {
                                    await client.cmch.deleteChannel(ch.id);
                                  } catch (err) {
                                    setToast(
                                      err instanceof Error ? `删除失败：${err.message}` : "删除频道失败",
                                    );
                                    return;
                                  }
                                }
                                setChannels((prev) => prev.filter((item) => item.id !== ch.id));
                                setToast(`已删除频道 #${ch.name}`);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--e-danger)]" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {ch.isPrivate && (
                        <div className="mt-3 rounded-[10px] border border-[var(--e-border-subtle)] bg-[var(--e-surface-soft)] p-2.5">
                          <div className="mb-2 text-[11.5px] font-medium text-[var(--e-text-2)]">
                            私有频道访问授权（社群主默认可见）
                          </div>
                          <div className="mb-2 flex flex-wrap gap-1.5">
                            {ch.access.length === 0 ? (
                              <span className="text-[11.5px] text-[var(--e-text-3)]">
                                尚未额外授权任何角色或成员
                              </span>
                            ) : (
                              ch.access.map((grant) => {
                                const label =
                                  grant.type === "role"
                                    ? `角色：${roles.find((r) => r.code === grant.id)?.name ?? grant.id}`
                                    : `成员：${members.find((m) => m.id === grant.id)?.name ?? grant.id}`;
                                return (
                                  <span
                                    key={`${grant.type}_${grant.id}`}
                                    className="inline-flex items-center gap-1 rounded-[7px] bg-[var(--e-accent-soft)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--e-accent)]"
                                  >
                                    {label}
                                    <button
                                      type="button"
                                      onClick={() => removeChannelGrant(ch.id, grant.type, grant.id)}
                                      aria-label={`撤销 ${label}`}
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                );
                              })
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <SegmentedControl
                              value={grantMode}
                              onChange={(v) => {
                                setGrantModeByCh((prev) => ({ ...prev, [ch.id]: v }));
                                setGrantTargetByCh((prev) => ({
                                  ...prev,
                                  [ch.id]: v === "role" ? "creator" : members[0]?.id ?? "u_zhe",
                                }));
                              }}
                              options={[
                                { value: "role", label: "按角色" },
                                { value: "user", label: "按成员" },
                              ]}
                            />
                            <select
                              value={grantTarget}
                              onChange={(e) =>
                                setGrantTargetByCh((prev) => ({ ...prev, [ch.id]: e.target.value }))
                              }
                              className="h-8 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-2 text-[12px] text-[var(--e-text)]"
                            >
                              {grantMode === "role"
                                ? roles
                                    .filter((r) => r.code !== "owner")
                                    .map((r) => (
                                      <option key={r.code} value={r.code}>
                                        {r.name}
                                      </option>
                                    ))
                                : members.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.name}
                                    </option>
                                  ))}
                            </select>
                            <Button variant="soft" size="sm" onClick={() => addChannelGrant(ch.id)}>
                              <Plus className="h-3.5 w-3.5" />
                              授权
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "roles" && canManageRoles && selectedRole && (
            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              <div className="space-y-2">
                {roles.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => setSelectedRoleCode(r.code)}
                    className={`flex w-full items-center justify-between rounded-[9px] px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${
                      selectedRole.code === r.code
                        ? "bg-[var(--e-accent-soft)] text-[var(--e-accent)]"
                        : "bg-[var(--e-surface-soft)] text-[var(--e-text-2)] hover:text-[var(--e-text)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5" />
                      {r.name}
                    </span>
                    {r.locked && <Lock className="h-3 w-3 opacity-60" />}
                  </button>
                ))}
                <div className="flex gap-1.5 pt-2">
                  <input
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    placeholder="新角色名…"
                    className="h-8 min-w-0 flex-1 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-2 text-[12px] text-[var(--e-text)] outline-none"
                  />
                  <Button variant="soft" size="sm" onClick={addRole}>
                    +
                  </Button>
                </div>
              </div>

              <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold text-[var(--e-text)]">
                    {selectedRole.name} · 权限配置
                  </span>
                  {selectedRole.locked && (
                    <span className="text-[11.5px] text-[var(--e-text-3)]">社群主权限已锁定</span>
                  )}
                </div>
                <div className="divide-y divide-[var(--e-border-subtle)]">
                  {PERMISSION_LABELS.map((item) => (
                    <div key={item.code} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--e-text)]">
                          {item.label}
                        </div>
                        <div className="text-[11.5px] text-[var(--e-text-3)]">{item.desc}</div>
                      </div>
                      <Switch
                        checked={selectedRole.permissions.includes(item.code)}
                        disabled={selectedRole.locked}
                        onChange={() => toggleRolePermission(selectedRole.code, item.code)}
                        label={item.label}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "posts" && canManagePosts && (
            <div className="divide-y divide-[var(--e-border-subtle)] rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-solid)]">
              {posts.length === 0 ? (
                <div className="p-6 text-center text-[12.5px] text-[var(--e-text-3)]">暂无帖子</div>
              ) : (
                posts.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-[var(--e-text)]">
                        {p.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--e-text-3)]">
                        {p.author} · {p.tag} · {p.comments.length} 评
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant={p.pinned ? "soft" : "ghost"}
                        size="sm"
                        onClick={() =>
                          setPosts((prev) =>
                            prev.map((item) =>
                              item.id === p.id ? { ...item, pinned: !item.pinned } : item,
                            ),
                          )
                        }
                      >
                        置顶
                      </Button>
                      <Button
                        variant={p.essence ? "soft" : "ghost"}
                        size="sm"
                        onClick={() =>
                          setPosts((prev) =>
                            prev.map((item) =>
                              item.id === p.id ? { ...item, essence: !item.essence } : item,
                            ),
                          )
                        }
                      >
                        精华
                      </Button>
                      <Button
                        variant={p.locked ? "soft" : "ghost"}
                        size="sm"
                        onClick={() =>
                          setPosts((prev) =>
                            prev.map((item) =>
                              item.id === p.id ? { ...item, locked: !item.locked } : item,
                            ),
                          )
                        }
                      >
                        锁评
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setPosts((prev) => prev.filter((item) => item.id !== p.id));
                          setToast("已删除帖子");
                        }}
                      >
                        删除
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "members" && (canApproveJoin || canManageRoles) && (
            <div className="space-y-4">
              {canApproveJoin && (
                <div className="rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--e-text)]">
                    <Users className="h-3.5 w-3.5 text-[var(--e-accent)]" />
                    待处理入宇申请（{joinRequests.length}）
                  </div>
                  {joinRequests.length === 0 ? (
                    <p className="text-[12px] text-[var(--e-text-3)]">当前没有待审批的入宇申请。</p>
                  ) : (
                    <div className="space-y-2">
                      {joinRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--e-border)] bg-[var(--e-surface-solid)] px-3 py-2"
                        >
                          <div>
                            <div className="text-[13px] font-semibold text-[var(--e-text)]">
                              {req.name} · <span className="font-normal text-[var(--e-text-3)]">{req.cosmosName}</span>
                            </div>
                            <div className="text-[12px] text-[var(--e-text-2)]">{req.note}</div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button variant="ghost" size="sm" onClick={() => handleJoinRequest(req.id, false)}>
                              忽略
                            </Button>
                            <Button variant="primary" size="sm" onClick={() => handleJoinRequest(req.id, true)}>
                              通过
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="divide-y divide-[var(--e-border-subtle)] rounded-[12px] border border-[var(--e-border)] bg-[var(--e-surface-solid)]">
                {members.map((m) => {
                  const roleName = roles.find((r) => r.code === m.roleCode)?.name ?? "普通成员";
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                          style={{ background: m.color }}
                        >
                          {m.avatar}
                        </span>
                        <span className="text-[13px] font-medium text-[var(--e-text)]">{m.name}</span>
                      </div>

                      {canManageRoles && m.roleCode !== "owner" ? (
                        <select
                          value={m.roleCode}
                          onChange={async (e) => {
                            const nextRole = e.target.value;
                            if (client) {
                              try {
                                await client.cmty.assignRole(currentCosmos.key, m.id, nextRole);
                              } catch (err) {
                                setToast(
                                  err instanceof Error ? `分配角色失败：${err.message}` : "分配角色失败",
                                );
                                return;
                              }
                            }
                            setMembers((prev) =>
                              prev.map((item) =>
                                item.id === m.id ? { ...item, roleCode: nextRole } : item,
                              ),
                            );
                            setToast(`已更新 ${m.name} 的角色`);
                          }}
                          className="h-8 rounded-[8px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-2 text-[12px] text-[var(--e-text)]"
                        >
                          {roles
                            .filter((r) => r.code !== "owner")
                            .map((r) => (
                              <option key={r.code} value={r.code}>
                                {r.name}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <span className="rounded-[7px] bg-[var(--e-surface-soft)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--e-text-2)]">
                          {roleName}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={Boolean(dangerAction)}
        onClose={() => setDangerAction(null)}
        title={dangerAction === "transfer" ? "转让社群主" : "确认解散宇宙"}
        subtitle={
          dangerAction === "transfer"
            ? "转让后你将变更为普通管理员，对方将拥有最高治理权。"
            : "解散后该宇宙将从列表移除，请谨慎操作。"
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDangerAction(null)}>
              取消
            </Button>
            <Button variant="danger" onClick={confirmDanger}>
              {dangerAction === "transfer" ? "确认转让" : "确认解散"}
            </Button>
          </>
        }
      >
        {dangerAction === "transfer" ? (
          <label className="block">
            <span className="mb-1.5 block text-[12px] text-[var(--e-text-2)]">选择接任成员</span>
            <select
              value={transferTargetId}
              onChange={(e) => setTransferTargetId(e.target.value)}
              className="h-9 w-full rounded-[9px] border border-[var(--e-border)] bg-[var(--e-surface-soft)] px-3 text-[13px] text-[var(--e-text)]"
            >
              {members
                .filter((m) => m.roleCode !== "owner")
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <p className="text-[13px] leading-relaxed text-[var(--e-text-2)]">
            确认要解散「{currentCosmos.name}」吗？
          </p>
        )}
      </Dialog>
    </>
  );
}
