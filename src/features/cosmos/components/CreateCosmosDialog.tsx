"use client";
/** 创建社群弹窗：支持「AI 一句话自动填表 → 人工审核微调 → 确认创建」，完整覆盖 CreateCommunityOptions 硬性配置。 */
import { useEffect, useRef, useState } from "react";
import { useSetAtom } from "jotai";
import { Hash, ImagePlus, Loader2, Mic, Plus, Sparkles, Trash2 } from "lucide-react";
import type { TopicCategory } from "@astro/sdk/browser";
import { Dialog } from "@/shared/ui/Dialog";
import { Button } from "@/shared/ui/Button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { featureFlags } from "@/shared/config/features";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { mapCommunityToCosmos } from "@/adapters/sdk/mistoSdkSync";
import {
  cosmosListAtom,
  personaAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";

export interface DraftChannelItem {
  id: string;
  groupName: string;
  channelName: string;
  channelType: 0 | 1;
}

const DEFAULT_CHANNELS: DraftChannelItem[] = [
  { id: "ch_1", groupName: "交流频道", channelName: "综合大厅", channelType: 0 },
  { id: "ch_2", groupName: "交流频道", channelName: "干货沉淀", channelType: 0 },
  { id: "ch_3", groupName: "语音交流", channelName: "主题语音房", channelType: 1 },
];

const THEME_COLORS = [
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#EF4444",
] as const;

const LANGUAGE_OPTIONS = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en-US", label: "English" },
  { value: "ja-JP", label: "日本語" },
] as const;

interface CreateCosmosDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (cosmosKey: string) => void;
}

export function CreateCosmosDialog({ open, onClose, onCreated }: CreateCosmosDialogProps) {
  const { client } = useMistoSdk();
  const setCosmosList = useSetAtom(cosmosListAtom);
  const setPersona = useSetAtom(personaAtom);
  const setToast = useSetAtom(toastAtom);

  // AI 一句话填表
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiFilling, setAiFilling] = useState(false);
  const [aiBanner, setAiBanner] = useState("");
  const aiAbortRef = useRef<AbortController | null>(null);

  // 社群硬性配置表单
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "linkOnly" | "private">("public");
  const [accessRule, setAccessRule] = useState<"open" | "apply" | "invite">("open");
  const [topicCategoryId, setTopicCategoryId] = useState("");
  const [topicCategories, setTopicCategories] = useState<TopicCategory[]>([]);
  const [primaryLanguage, setPrimaryLanguage] = useState("zh-CN");
  const [themeColor, setThemeColor] = useState<string>(THEME_COLORS[0]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [channels, setChannels] = useState<DraftChannelItem[]>(DEFAULT_CHANNELS);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // 打开弹窗时拉取后台启用的运营主题目录
  useEffect(() => {
    if (!open || !client) return;
    let cancelled = false;
    void client.cmty
      .listTopicCategories({ page: 1, pageSize: 50 })
      .then((res) => {
        if (cancelled) return;
        const list = (res?.categories ?? []).filter((c) => c.status !== "disabled");
        setTopicCategories(list);
      })
      .catch(() => {
        if (!cancelled) setTopicCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, client]);

  const resetForm = () => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiPrompt("");
    setAiFilling(false);
    setAiBanner("");
    setName("");
    setDescription("");
    setVisibility("public");
    setAccessRule("open");
    setTopicCategoryId("");
    setPrimaryLanguage("zh-CN");
    setThemeColor(THEME_COLORS[0]);
    setAvatarUrl("");
    setChannels(DEFAULT_CHANNELS.map((c) => ({ ...c })));
    setFormError("");
    setSubmitting(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !client) return;
    setUploadingAvatar(true);
    try {
      const up = await client.attachment.uploadFile(file, {
        scene: "community_avatar",
        fileName: file.name,
        mimeType: file.type,
      });
      const url =
        up.url || up.previewUrl || (await client.attachment.getPreviewUrl(up.attachmentId));
      if (url) setAvatarUrl(url);
    } catch (err) {
      setToast(err instanceof Error ? `头像上传失败：${err.message}` : "头像上传失败");
    } finally {
      setUploadingAvatar(false);
    }
  };

  // AI 一句话自动规划并回填表单（不直接创建，交由用户审核后确认）
  const handleAiBootstrap = async () => {
    const prompt = aiPrompt.trim();
    if (!prompt) {
      setFormError("请先输入一句话描述你想创建的社群主题");
      return;
    }
    if (!client) {
      setFormError("请先登录后使用 AI 一键规划");
      return;
    }
    aiAbortRef.current?.abort();
    const ctrl = new AbortController();
    aiAbortRef.current = ctrl;
    setAiFilling(true);
    setFormError("");
    setAiBanner("");

    try {
      const res = await client.ai.bootstrapUniverse(prompt, {
        signal: ctrl.signal,
        timeoutMs: 25_000,
      });
      if (ctrl.signal.aborted) return;

      const rawJson = res.structuredJson?.trim();
      let filledSomething = false;

      if (rawJson) {
        try {
          const parsed = JSON.parse(rawJson) as {
            name?: string;
            communityName?: string;
            title?: string;
            description?: string;
            desc?: string;
            visibility?: string;
            accessRule?: string;
            primaryLanguage?: string;
            topicCategory?: string;
            topicCategoryId?: string;
            channels?: Array<Record<string, unknown>>;
            channelStructure?: Array<Record<string, unknown>>;
            groups?: Array<{
              groupName?: string;
              name?: string;
              channels?: Array<Record<string, unknown>>;
            }>;
          };

          const aiName = (parsed.name || parsed.communityName || parsed.title || "").trim();
          if (aiName) {
            setName(aiName.slice(0, 30));
            filledSomething = true;
          }
          const aiDesc = (parsed.description || parsed.desc || "").trim();
          if (aiDesc) {
            setDescription(aiDesc.slice(0, 200));
            filledSomething = true;
          }

          if (parsed.visibility === "public" || parsed.visibility === "private" || parsed.visibility === "linkOnly") {
            setVisibility(parsed.visibility);
          }
          if (parsed.accessRule === "open" || parsed.accessRule === "apply" || parsed.accessRule === "invite") {
            setAccessRule(parsed.accessRule);
          }
          if (parsed.primaryLanguage && LANGUAGE_OPTIONS.some((l) => l.value === parsed.primaryLanguage)) {
            setPrimaryLanguage(parsed.primaryLanguage);
          }
          if (parsed.topicCategoryId && topicCategories.some((c) => c.categoryId === parsed.topicCategoryId)) {
            setTopicCategoryId(parsed.topicCategoryId);
          } else if (parsed.topicCategory) {
            const matched = topicCategories.find(
              (c) => c.name === parsed.topicCategory || c.name.includes(parsed.topicCategory!),
            );
            if (matched) setTopicCategoryId(matched.categoryId);
          }

          const extracted: DraftChannelItem[] = [];
          const flat = parsed.channelStructure ?? parsed.channels ?? [];
          for (const item of flat) {
            const chName = String(item.channelName || item.name || "").trim();
            if (!chName) continue;
            const grpName = String(item.groupName || item.category || "交流频道").trim();
            const rawType = item.channelType ?? item.type ?? 0;
            const isVoice = rawType === 1 || String(rawType).toLowerCase().includes("voice");
            extracted.push({
              id: `ai_ch_${extracted.length + 1}`,
              groupName: grpName,
              channelName: chName,
              channelType: isVoice ? 1 : 0,
            });
          }
          if (extracted.length === 0 && Array.isArray(parsed.groups)) {
            for (const g of parsed.groups) {
              const grpName = (g.groupName || g.name || "交流频道").trim();
              for (const ch of g.channels ?? []) {
                const chName = String(ch.channelName || ch.name || "").trim();
                if (!chName) continue;
                const rawType = ch.channelType ?? ch.type ?? 0;
                const isVoice = rawType === 1 || String(rawType).toLowerCase().includes("voice");
                extracted.push({
                  id: `ai_ch_${extracted.length + 1}`,
                  groupName: grpName,
                  channelName: chName,
                  channelType: isVoice ? 1 : 0,
                });
              }
            }
          }
          if (extracted.length > 0) {
            setChannels(extracted.slice(0, 12));
            filledSomething = true;
          }
        } catch {
          /* structuredJson 非标准 JSON 时回退用 fullText 填简介 */
        }
      }

      if (!filledSomething) {
        if (!name.trim()) setName(prompt.slice(0, 18));
        if (res.fullText?.trim()) {
          setDescription(res.fullText.trim().slice(0, 200));
        }
      }

      setAiBanner("AI 已为你生成并填充社群名称、简介与初始频道，请检查修改后点击「确认创建」。");
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setFormError(err instanceof Error ? `AI 规划失败：${err.message}` : "AI 规划服务暂不可用，请手动填写");
    } finally {
      if (aiAbortRef.current === ctrl) {
        aiAbortRef.current = null;
        setAiFilling(false);
      }
    }
  };

  const handleConfirmCreate = async () => {
    if (submitting || aiFilling) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("请填写社群名称");
      return;
    }
    const validChannels = channels
      .map((c) => ({
        groupName: c.groupName.trim() || "交流频道",
        channelName: c.channelName.trim(),
        channelType: c.channelType,
      }))
      .filter((c) => c.channelName.length > 0);

    if (validChannels.length === 0) {
      setFormError("请至少保留 1 个初始频道");
      return;
    }

    // 服务端约定每个社群至少有 1 个文字频道和 1 个语音频道；这里提前拦住，
    // 避免建出“没有语音频道”的社群后，语音页把文字频道当成语音房。
    if (!validChannels.some((c) => c.channelType === 0)) {
      setFormError("请至少保留 1 个文字频道");
      return;
    }
    if (!validChannels.some((c) => c.channelType === 1)) {
      setFormError("请至少保留 1 个语音频道，否则语音房无法进房与开麦");
      return;
    }

    setFormError("");
    const trimmedDesc = description.trim() || "由 Misto 创建的专属兴趣空间";

    if (client) {
      setSubmitting(true);
      try {
        const created = await client.cmty.create({
          name: trimmedName,
          description: trimmedDesc,
          ...(avatarUrl ? { avatar: avatarUrl } : {}),
          visibility,
          accessRule,
          primaryLanguage,
          ...(topicCategoryId ? { topicCategoryId } : {}),
          appearance: { themeColor },
          channelStructure: validChannels,
        });
        const mapped = mapCommunityToCosmos(created, true, 0);
        setCosmosList((prev) => [mapped, ...prev]);
        setPersona("owner");
        resetForm();
        onClose();
        onCreated(mapped.key);
        setToast(`社群「${mapped.name}」创建成功`);
      } catch (err) {
        setFormError(err instanceof Error ? `创建失败：${err.message}` : "创建社群失败，请稍后重试");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // 离线预览降级
    const key = `custom_${Date.now()}`;
    setCosmosList((prev) => [
      {
        key,
        cat: topicCategories.find((c) => c.categoryId === topicCategoryId)?.name || "兴趣",
        name: trimmedName,
        avatar: Array.from(trimmedName)[0] || "社",
        avatarUrl: avatarUrl || undefined,
        themeColor,
        gradient: `linear-gradient(135deg, ${themeColor}, #F472B6)`,
        vis: visibility === "private" ? "私密" : "公开",
        accessRule,
        members: 1,
        online: 1,
        joined: true,
        desc: trimmedDesc,
        sampleCh: `#${validChannels[0].channelName}`,
        headline: `欢迎来到「${trimmedName}」，开启今天的交流吧。`,
        voiceTitle: `${trimmedName} · 语音沙龙`,
      },
      ...prev,
    ]);
    resetForm();
    onClose();
    onCreated(key);
    setToast(`已创建社群「${trimmedName}」`);
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="创建新社群"
      subtitle="可先用 AI 一句话自动规划并填表，核对硬性配置后确认创建"
      size="lg"
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button variant="glass" onClick={handleClose}>
            取消
          </Button>
          <Button
            variant="primary"
            disabled={submitting || aiFilling || uploadingAvatar}
            onClick={() => void handleConfirmCreate()}
          >
            {submitting ? "创建中…" : "确认创建"}
          </Button>
        </div>
      }
    >
      <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1 text-xs">
        {/* 1. AI 一句话自动填表区 */}
        {featureFlags.enableAi && (
          <div className="space-y-2 rounded-[12px] border border-[var(--e-ai-border)] [background:var(--e-ai-soft)] p-3">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--e-ai)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI 一句话规划填表（生成后可自由修改）</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === "Enter" && aiPrompt.trim() && !aiFilling) {
                    e.preventDefault();
                    void handleAiBootstrap();
                  }
                }}
                placeholder="例如：做一个周末露营同好社群，用来约活动、分享装备攻略和开语音复盘…"
                className="h-9 min-w-0 flex-1 rounded-[9px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] px-3 text-[12.5px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
              />
              <Button
                variant="ai"
                size="sm"
                disabled={aiFilling || !aiPrompt.trim()}
                onClick={() => void handleAiBootstrap()}
                className="h-9 shrink-0"
              >
                {aiFilling ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>规划中…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI 填表</span>
                  </>
                )}
              </Button>
            </div>
            {aiBanner && (
              <p className="text-[11.5px] font-medium text-[var(--e-accent)]">{aiBanner}</p>
            )}
          </div>
        )}

        {/* 2. 基础信息：头像 + 名称 + 简介 + 主题色 */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={!client || uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              title="上传社群头像（选填）"
              className="relative flex h-16 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-[16px] border border-[var(--e-border-strong)] text-white shadow-sm transition hover:opacity-90 disabled:cursor-default"
              style={{ backgroundColor: themeColor }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="社群头像" className="h-full w-full object-cover" />
              ) : (
                <span className="text-lg font-bold">
                  {Array.from(name.trim())[0] || <ImagePlus className="h-5 w-5" />}
                </span>
              )}
            </button>
            <span className="text-[10.5px] text-[var(--e-muted)]">
              {uploadingAvatar ? "上传中…" : "社群头像"}
            </span>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleUploadAvatar(e)}
            />
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-[var(--e-ink2)]">
                社群名称 <span className="text-[var(--e-danger)]">*</span>
              </label>
              <input
                type="text"
                maxLength={30}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="填写社群名称（必填，最多 30 字）"
                className="h-9 w-full rounded-[9px] border border-[var(--e-border-strong)] bg-[var(--e-bg)] px-3 text-[13px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11.5px] font-medium text-[var(--e-ink2)]">
                社群简介
              </label>
              <textarea
                rows={2}
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="一句话介绍社群定位、讨论主题或加入欢迎语…"
                className="w-full resize-none rounded-[9px] border border-[var(--e-border-strong)] bg-[var(--e-bg)] px-3 py-2 text-[12.5px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
              />
            </div>
          </div>
        </div>

        {/* 3. 硬性访问与发现配置：可见性 / 加入方式 / 运营主题 / 主要语言 / 主题色 */}
        <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[var(--e-border)] bg-[var(--e-subtle)] p-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[11.5px] font-medium text-[var(--e-ink2)]">
              社群可见性
            </div>
            <SegmentedControl<"public" | "linkOnly" | "private">
              value={visibility}
              options={[
                { value: "public", label: "公开" },
                { value: "linkOnly", label: "仅链接" },
                { value: "private", label: "私密" },
              ]}
              onChange={setVisibility}
            />
          </div>

          <div>
            <div className="mb-1.5 text-[11.5px] font-medium text-[var(--e-ink2)]">
              加入方式
            </div>
            <SegmentedControl<"open" | "apply" | "invite">
              value={accessRule}
              options={[
                { value: "open", label: "自由加入" },
                { value: "apply", label: "需审批" },
                { value: "invite", label: "仅邀请" },
              ]}
              onChange={setAccessRule}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[var(--e-ink2)]">
              主题分类
            </label>
            <select
              value={topicCategoryId}
              onChange={(e) => setTopicCategoryId(e.target.value)}
              className="h-9 w-full rounded-[9px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] px-2.5 text-[12.5px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
            >
              <option value="">暂不分类</option>
              {topicCategories.map((cat) => (
                <option key={cat.categoryId} value={cat.categoryId}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[var(--e-ink2)]">
              主要语言
            </label>
            <select
              value={primaryLanguage}
              onChange={(e) => setPrimaryLanguage(e.target.value)}
              className="h-9 w-full rounded-[9px] border border-[var(--e-border-strong)] bg-[var(--e-surface)] px-2.5 text-[12.5px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
            >
              {LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11.5px] font-medium text-[var(--e-ink2)]">主题色</span>
            <div className="flex items-center gap-2">
              {THEME_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setThemeColor(c)}
                  aria-label={`选择主题色 ${c}`}
                  className={`h-5 w-5 cursor-pointer rounded-full transition ${
                    themeColor === c ? "ring-2 ring-[var(--e-ink)] ring-offset-2 ring-offset-[var(--e-subtle)]" : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 4. 初始频道结构审核与编辑 */}
        <div className="space-y-2 rounded-[12px] border border-[var(--e-border)] bg-[var(--e-subtle)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-[var(--e-ink)]">
              初始频道结构（{channels.length}）
            </span>
            <button
              type="button"
              onClick={() =>
                setChannels((prev) => [
                  ...prev,
                  {
                    id: `ch_${Date.now()}`,
                    groupName: prev[prev.length - 1]?.groupName || "交流频道",
                    channelName: "",
                    channelType: 0,
                  },
                ])
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--e-border-strong)] bg-[var(--e-surface)] px-2 py-1 text-[11px] font-medium text-[var(--e-ink2)] hover:border-[var(--e-accent)] hover:text-[var(--e-accent)]"
            >
              <Plus className="h-3 w-3" />
              <span>添加频道</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {channels.map((ch) => (
              <div key={ch.id} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={ch.groupName}
                  onChange={(e) =>
                    setChannels((prev) =>
                      prev.map((item) =>
                        item.id === ch.id ? { ...item, groupName: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="分组名"
                  className="h-8 w-24 shrink-0 rounded-lg border border-[var(--e-border)] bg-[var(--e-surface)] px-2 text-[12px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)] sm:w-28"
                />
                <input
                  type="text"
                  value={ch.channelName}
                  onChange={(e) =>
                    setChannels((prev) =>
                      prev.map((item) =>
                        item.id === ch.id ? { ...item, channelName: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="频道名称"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--e-border)] bg-[var(--e-surface)] px-2.5 text-[12px] text-[var(--e-ink)] outline-none focus:border-[var(--e-accent)]"
                />
                <button
                  type="button"
                  disabled={
                    channels.filter((item) => item.channelType === ch.channelType).length <= 1
                  }
                  onClick={() =>
                    setChannels((prev) =>
                      prev.map((item) =>
                        item.id === ch.id
                          ? { ...item, channelType: item.channelType === 1 ? 0 : 1 }
                          : item,
                      ),
                    )
                  }
                  title={
                    channels.filter((item) => item.channelType === ch.channelType).length <= 1
                      ? ch.channelType === 1
                        ? "至少保留 1 个语音频道"
                        : "至少保留 1 个文字频道"
                      : "切换文字/语音频道"
                  }
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--e-border)] bg-[var(--e-surface)] px-2 text-[11px] text-[var(--e-ink2)] hover:border-[var(--e-accent)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  {ch.channelType === 1 ? (
                    <>
                      <Mic className="h-3 w-3 text-[var(--e-accent)]" />
                      <span>语音</span>
                    </>
                  ) : (
                    <>
                      <Hash className="h-3 w-3 text-[var(--e-muted)]" />
                      <span>文字</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={
                    channels.length <= 1 ||
                    channels.filter((item) => item.channelType === ch.channelType).length <= 1
                  }
                  onClick={() =>
                    setChannels((prev) => prev.filter((item) => item.id !== ch.id))
                  }
                  aria-label="删除频道"
                  title={
                    channels.filter((item) => item.channelType === ch.channelType).length <= 1
                      ? ch.channelType === 1
                        ? "至少保留 1 个语音频道"
                        : "至少保留 1 个文字频道"
                      : "删除频道"
                  }
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--e-muted)] hover:bg-[var(--e-danger-soft)] hover:text-[var(--e-danger)] disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {formError && (
          <p className="rounded-lg border border-[var(--e-danger)]/25 bg-[var(--e-danger-soft)] px-3 py-2 text-[11.5px] text-[var(--e-danger)]">
            {formError}
          </p>
        )}
      </div>
    </Dialog>
  );
}
