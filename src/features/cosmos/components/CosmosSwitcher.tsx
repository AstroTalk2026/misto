"use client";
/** 左上角宇宙下拉切换器 + 「发现与搜索宇宙」弹窗 + 「一句话 AI 建宇宙」弹窗。 */
import { useState } from "react";
import { useAtom, useSetAtom } from "jotai";
import { ChevronDown, Search, Sparkles } from "lucide-react";
import {
  activeCosmosKeyAtom,
  coldStartModeAtom,
  cosmosListAtom,
  personaAtom,
  toastAtom,
} from "../model/mistoStore";
import { Button } from "@/shared/ui/Button";
import { Dialog } from "@/shared/ui/Dialog";
import { MistoAvatar } from "@/shared/ui/MistoAvatar";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { featureFlags } from "@/shared/config/features";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { mapCommunityToCosmos } from "@/adapters/sdk/mistoSdkSync";

const ACCESS_RULE_LABEL: Record<"open" | "apply" | "invite", string> = {
  open: "开放加入",
  apply: "需审批",
  invite: "仅邀请",
};

export function CosmosSwitcher({
  onOpenDiscoverRef,
  onOpenCreateRef,
  onEnterCosmos,
  hideTrigger = false,
}: {
  onOpenDiscoverRef?: { current: () => void };
  onOpenCreateRef?: { current: () => void };
  onEnterCosmos?: (key: string) => void;
  hideTrigger?: boolean;
}) {
  const { client } = useMistoSdk();
  const [cosmosList, setCosmosList] = useAtom(cosmosListAtom);
  const [activeKey, setActiveKey] = useAtom(activeCosmosKeyAtom);
  const [persona, setPersona] = useAtom(personaAtom);
  const setColdStart = useSetAtom(coldStartModeAtom);
  const setToast = useSetAtom(toastAtom);

  const [menuOpen, setMenuOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [discoverCat, setDiscoverCat] = useState<string>("全部");
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createPrompt, setCreatePrompt] = useState("");
  const [createVis, setCreateVis] = useState<"私密" | "公开">("私密");
  const [creatingCosmos, setCreatingCosmos] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  if (onOpenDiscoverRef) onOpenDiscoverRef.current = () => setDiscoverOpen(true);
  if (onOpenCreateRef) onOpenCreateRef.current = () => setCreateOpen(true);

  const joined = cosmosList.filter((c) => c.joined);
  const current = cosmosList.find((c) => c.key === activeKey) ?? joined[0];
  const catOptions = [
    { value: "全部", label: "全部" },
    ...Array.from(new Set(cosmosList.map((c) => c.cat).filter(Boolean))).map((cat) => ({
      value: cat,
      label: cat,
    })),
  ];

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2300);
  };

  const enterCosmos = (key: string) => {
    if (onEnterCosmos) {
      onEnterCosmos(key);
    } else {
      setActiveKey(key);
      setColdStart(false);
    }
  };

  const filteredDiscover = cosmosList.filter(
    (c) =>
      (discoverCat === "全部" || c.cat === discoverCat) &&
      (!discoverQuery.trim() ||
        c.name.toLowerCase().includes(discoverQuery.toLowerCase()) ||
        c.desc.toLowerCase().includes(discoverQuery.toLowerCase()) ||
        c.sampleCh.toLowerCase().includes(discoverQuery.toLowerCase())),
  );

  const handleJoin = async (key: string) => {
    const target = cosmosList.find((c) => c.key === key);
    if (client) {
      try {
        await client.cmty.join({ communityId: key });
      } catch (err) {
        notify(err instanceof Error ? `加入失败：${err.message}` : "加入社群失败");
        return;
      }
    }
    setCosmosList((prev) =>
      prev.map((c) => (c.key === key ? { ...c, joined: true, members: c.members + 1 } : c)),
    );
    if (target) notify(`已加入「${target.name}」`);
  };

  const handleCreateCosmos = async () => {
    if (creatingCosmos) return;
    const clean = createPrompt.trim();
    let name = clean ? clean.slice(0, 18) : "我的兴趣社群";
    let description = clean || "由 Misto 创建的专属兴趣空间";
    let channelStructure: Array<{
      groupName: string;
      channelName: string;
      channelType: 0 | 1;
    }> = [
      { groupName: "交流频道", channelName: "综合大厅", channelType: 0 },
      { groupName: "交流频道", channelName: "干货沉淀", channelType: 0 },
      { groupName: "语音交流", channelName: "主题语音房", channelType: 1 },
    ];

    if (client) {
      setCreatingCosmos(true);
      try {
        // 若开启 AI 且用户输入了社群描述，调用 @astro/sdk@1.1.5 client.ai.bootstrapUniverse 生成蓝图
        if (featureFlags.enableAi && clean) {
          try {
            const blueprint = await client.ai.bootstrapUniverse(clean, { timeoutMs: 20_000 });
            const rawJson = blueprint.structuredJson?.trim();
            if (rawJson) {
              const parsed = JSON.parse(rawJson) as {
                name?: string;
                communityName?: string;
                title?: string;
                description?: string;
                desc?: string;
                channels?: Array<{
                  groupName?: string;
                  category?: string;
                  channelName?: string;
                  name?: string;
                  channelType?: number | string;
                  type?: number | string;
                }>;
                channelStructure?: Array<{
                  groupName?: string;
                  channelName?: string;
                  channelType?: number | string;
                }>;
                groups?: Array<{
                  groupName?: string;
                  name?: string;
                  channels?: Array<{
                    channelName?: string;
                    name?: string;
                    channelType?: number | string;
                    type?: number | string;
                  }>;
                }>;
              };
              const aiName = (parsed.name || parsed.communityName || parsed.title || "").trim();
              if (aiName) name = aiName.slice(0, 24);
              const aiDesc = (parsed.description || parsed.desc || "").trim();
              if (aiDesc) description = aiDesc.slice(0, 200);

              const extracted: Array<{
                groupName: string;
                channelName: string;
                channelType: 0 | 1;
              }> = [];
              const flat = parsed.channelStructure ?? parsed.channels ?? [];
              for (const item of flat) {
                const rawItem = item as {
                  groupName?: string;
                  category?: string;
                  channelName?: string;
                  name?: string;
                  channelType?: number | string;
                  type?: number | string;
                };
                const chName = (rawItem.channelName || rawItem.name || "").trim();
                if (!chName) continue;
                const grpName = (rawItem.groupName || rawItem.category || "交流频道").trim();
                const rawType = rawItem.channelType ?? rawItem.type ?? 0;
                const isVoice =
                  rawType === 1 || String(rawType).toLowerCase().includes("voice");
                extracted.push({
                  groupName: grpName,
                  channelName: chName,
                  channelType: isVoice ? 1 : 0,
                });
              }
              if (extracted.length === 0 && Array.isArray(parsed.groups)) {
                for (const g of parsed.groups) {
                  const grpName = (g.groupName || g.name || "交流频道").trim();
                  for (const ch of g.channels ?? []) {
                    const chName = (ch.channelName || ch.name || "").trim();
                    if (!chName) continue;
                    const rawType = ch.channelType ?? ch.type ?? 0;
                    const isVoice =
                      rawType === 1 || String(rawType).toLowerCase().includes("voice");
                    extracted.push({
                      groupName: grpName,
                      channelName: chName,
                      channelType: isVoice ? 1 : 0,
                    });
                  }
                }
              }
              if (extracted.length > 0) {
                channelStructure = extracted.slice(0, 12);
              }
            }
          } catch {
            /* AI 蓝图服务不可用或超时时无缝降级为默认初始频道结构 */
          }
        }

        const created = await client.cmty.create({
          name,
          description,
          visibility: createVis === "私密" ? "private" : "public",
          channelStructure,
        });
        const mapped = mapCommunityToCosmos(created, true, 0);
        setCosmosList((prev) => [mapped, ...prev]);
        setPersona("owner");
        enterCosmos(mapped.key);
        setCreatePrompt("");
        setCreateOpen(false);
        notify(`已创建${createVis}社群「${mapped.name}」`);
        return;
      } catch (err) {
        notify(err instanceof Error ? `创建失败：${err.message}` : "创建社群失败");
        return;
      } finally {
        setCreatingCosmos(false);
      }
    }
    const key = `custom_${Date.now()}`;
    setCosmosList((prev) => [
      {
        key,
        cat: "搭子",
        name,
        avatar: Array.from(name)[0] || "宇",
        gradient: "linear-gradient(135deg,#6366F1,#F472B6)",
        vis: createVis,
        members: 1,
        online: 1,
        joined: true,
        desc: clean || "由 Misto 创建的专属兴趣空间",
        sampleCh: "#综合大厅",
        headline: `欢迎来到「${name}」，开启今天的交流吧。`,
        voiceTitle: `${name} · 语音沙龙`,
      },
      ...prev,
    ]);
    enterCosmos(key);
    setCreatePrompt("");
    setCreateOpen(false);
    notify(`已创建${createVis}社群「${name}」`);
  };

  return (
    <div className={hideTrigger ? "contents" : "relative"}>
      {!hideTrigger && (
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="h-9 pl-1.5 pr-3 rounded-full bg-[var(--e-subtle)] hover:bg-[var(--e-hover)] flex items-center gap-2 text-[13px] font-medium cursor-pointer transition"
      >
        {current ? (
          <MistoAvatar
            src={current.avatarUrl}
            fallback={current.avatar}
            bg={current.gradient}
            alt={current.name}
            className="w-6 h-6 rounded-full text-[11px]"
          />
        ) : (
          <span className="w-2 h-2 ml-1.5 rounded-full bg-[var(--e-online)] shrink-0" />
        )}
        <span className="truncate max-w-[92px] sm:max-w-[116px] xl:max-w-[156px]">{current?.name ?? "我的社群"}</span>
        {current && (
          <span
            className={`hidden xl:inline text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0 ${
              current.vis === "公开"
                ? "bg-[rgba(16,185,129,0.12)] text-[var(--e-online)]"
                : "bg-[var(--e-active)] text-[var(--e-accent)]"
            }`}
          >
            {current.vis}
          </span>
        )}
        <ChevronDown size={13} className="text-[var(--e-muted)]" />
      </button>
      )}

      {!hideTrigger && menuOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
          <div className="fixed left-3 right-3 top-14 z-50 rounded-[14px] bg-[var(--e-surface)] border border-[var(--e-border-strong)] shadow-[var(--e-dialog-shadow)] p-2 space-y-1 sm:absolute sm:left-0 sm:right-auto sm:top-11 sm:w-80">
            <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--e-muted)] flex justify-between">
              <span>我的社群</span>
              <span className="tabular-nums">{joined.length} 个</span>
            </div>

            {joined.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  enterCosmos(item.key);
                  setMenuOpen(false);
                  notify(`已进入「${item.name}」`);
                }}
                className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left cursor-pointer transition ${
                  item.key === activeKey
                    ? "bg-[var(--e-active)]"
                    : "hover:bg-[var(--e-hover)]"
                }`}
              >
                <MistoAvatar
                  src={item.avatarUrl}
                  fallback={item.avatar}
                  bg={item.gradient}
                  alt={item.name}
                  className="w-8 h-8 rounded-[10px] text-xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold truncate text-[var(--e-ink)]">
                      {item.name}
                    </span>
                    <span className="text-[10px] px-1.5 rounded bg-[var(--e-subtle)] text-[var(--e-muted)]">
                      {item.vis}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--e-muted)] truncate">{item.desc}</div>
                </div>
              </button>
            ))}

            <div className="pt-1.5 mt-1 border-t border-[var(--e-border)] flex items-center gap-1.5">
              <Button
                size="sm"
                variant="soft"
                className="flex-1"
                onClick={() => {
                  setMenuOpen(false);
                  setDiscoverOpen(true);
                }}
              >
                <Search size={12} />
                <span>发现与搜索</span>
              </Button>
              {featureFlags.enableAi && (
                <Button
                  size="sm"
                  variant="ai"
                  className="flex-1"
                  onClick={() => {
                    setMenuOpen(false);
                    setCreateOpen(true);
                  }}
                >
                  <Sparkles size={12} />
                  <span>AI 建社群</span>
                </Button>
              )}
            </div>

            {persona !== "owner" && current && (
              <div className="pt-1 border-t border-[var(--e-border)]">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setLeaveConfirmOpen(true);
                  }}
                  className="w-full py-1.5 rounded-lg text-xs text-[var(--e-danger)] hover:bg-[rgba(239,68,68,0.08)] cursor-pointer"
                >
                  退出当前社群
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* 发现与搜索宇宙弹窗 */}
      <Dialog
        open={discoverOpen}
        onClose={() => setDiscoverOpen(false)}
        title="发现与搜索社群"
        subtitle="搜索公开兴趣社群、频道，或输入邀请码加入"
        size="lg"
      >
        <input
          type="text"
          value={discoverQuery}
          onChange={(e) => setDiscoverQuery(e.target.value)}
          placeholder="搜索社群名、频道名（如：游戏 / 摄影 / 设计）…"
          className="w-full h-[38px] px-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)] outline-none text-sm text-[var(--e-ink)]"
        />
        {catOptions.length > 2 && (
          <SegmentedControl<string>
            value={discoverCat}
            options={catOptions}
            onChange={setDiscoverCat}
            className="self-start"
          />
        )}
        <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
          {filteredDiscover.map((item) => (
            <div
              key={item.key}
              className="p-3.5 rounded-xl border border-[var(--e-border)] bg-[var(--e-bg)] flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <MistoAvatar
                  src={item.avatarUrl}
                  fallback={item.avatar}
                  bg={item.gradient}
                  alt={item.name}
                  className="w-10 h-10 rounded-[11px] text-sm mt-0.5"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[13.5px] truncate">{item.name}</span>
                    {item.cat && (
                      <span className="rounded-[5px] bg-[var(--e-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--e-ink2)]">
                        {item.cat}
                      </span>
                    )}
                    {item.accessRule && (
                      <span className="rounded-[5px] bg-[var(--e-active)] px-1.5 py-0.5 text-[10px] text-[var(--e-accent)]">
                        {ACCESS_RULE_LABEL[item.accessRule]}
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--e-muted)]">
                      {item.members} 成员
                    </span>
                  </div>
                  <div className="text-xs text-[var(--e-ink2)] line-clamp-2">{item.desc}</div>
                </div>
              </div>
              {item.joined ? (
                <Button
                  size="sm"
                  variant="glass"
                  onClick={() => {
                    enterCosmos(item.key);
                    setDiscoverOpen(false);
                  }}
                >
                  进入
                </Button>
              ) : (
                <Button size="sm" variant="primary" onClick={() => handleJoin(item.key)}>
                  + 加入
                </Button>
              )}
            </div>
          ))}
          {filteredDiscover.length === 0 && (
            <div className="py-8 text-center text-[var(--e-muted)]">
              未找到匹配的公开社群或频道
            </div>
          )}
        </div>
      </Dialog>

      {/* 一句话 AI 建宇宙弹窗 */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="创建社群"
        subtitle="描述主题与用途，奇点 AI 将自动配置初始频道"
        size="md"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <SegmentedControl<"私密" | "公开">
              value={createVis}
              options={[
                { value: "私密", label: "私密社群" },
                { value: "公开", label: "公开社群" },
              ]}
              onChange={setCreateVis}
            />
            <div className="flex items-center gap-2">
              <Button variant="glass" disabled={creatingCosmos} onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button variant="primary" disabled={creatingCosmos} onClick={() => void handleCreateCosmos()}>
                {creatingCosmos ? "AI 规划并创建中…" : "生成并进入"}
              </Button>
            </div>
          </div>
        }
      >
        <textarea
          rows={3}
          value={createPrompt}
          onChange={(e) => setCreatePrompt(e.target.value)}
          placeholder="例如：创建一个周末露营同好社群，用来约活动、分享路线攻略…"
          className="w-full p-3 rounded-[9px] bg-[var(--e-bg)] border border-[var(--e-border-strong)] outline-none resize-none text-sm text-[var(--e-ink)]"
        />
      </Dialog>

      {/* 退出宇宙二次确认 */}
      <Dialog
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        title="退出当前社群"
        size="sm"
        footer={
          <>
            <Button variant="glass" onClick={() => setLeaveConfirmOpen(false)}>
              取消
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (current && client) {
                  try {
                    await client.cmty.leave(current.key);
                  } catch (err) {
                    notify(err instanceof Error ? `退出失败：${err.message}` : "退出社群失败");
                    return;
                  }
                }
                if (current) {
                  setCosmosList((prev) =>
                    prev.map((c) => (c.key === current.key ? { ...c, joined: false } : c)),
                  );
                }
                setLeaveConfirmOpen(false);
                const nextJoined = cosmosList.find((c) => c.joined && c.key !== current?.key);
                if (nextJoined) {
                  setActiveKey(nextJoined.key);
                } else {
                  setColdStart(true);
                }
                notify("已退出当前社群");
              }}
            >
              确认退出
            </Button>
          </>
        }
      >
        <p className="text-xs text-[var(--e-ink2)] leading-relaxed">
          确认退出「{current?.name}」吗？退出后将不再接收该社群消息。
        </p>
      </Dialog>
    </div>
  );
}
