"use client";
/** 语音房视图：完全基于 @astro/sdk 在线频道成员与实时上麦/下麦接口，无内置测试假数据。 */
import { useEffect, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { Mic, MicOff, Radio } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { useMistoSdk } from "@/adapters/sdk/MistoSdkProvider";
import { pickAvatarColor, resolveUserNames } from "@/adapters/sdk/mistoSdkSync";
import {
  activeChannelIdAtom,
  activeCosmosKeyAtom,
  cosmosListAtom,
  cosmosMembersAtom,
  profileInfoAtom,
  toastAtom,
} from "@/features/cosmos/model/mistoStore";

export function VoiceRoomView() {
  const { client, user } = useMistoSdk();
  const activeChannelId = useAtomValue(activeChannelIdAtom);
  const cosmosList = useAtomValue(cosmosListAtom);
  const activeKey = useAtomValue(activeCosmosKeyAtom);
  const members = useAtomValue(cosmosMembersAtom);
  const profile = useAtomValue(profileInfoAtom);
  const setToast = useSetAtom(toastAtom);

  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [resolvedNames, setResolvedNames] = useState<Record<string, string>>({});
  const [onStage, setOnStage] = useState(false);
  const [muted, setMuted] = useState(false);

  const currentCosmos = cosmosList.find((c) => c.key === activeKey) ?? cosmosList[0];

  useEffect(() => {
    if (!client || !activeChannelId) {
      setOnlineUserIds([]);
      return;
    }
    let cancelled = false;
    void client.cmch
      .getOnlineUsers(activeChannelId)
      .then(async (res) => {
        const ids = res.userIds ?? [];
        if (cancelled) return;
        setOnlineUserIds(ids);
        const map = await resolveUserNames(client, ids);
        if (!cancelled) setResolvedNames(Object.fromEntries(map.entries()));
      })
      .catch(() => {
        if (!cancelled) setOnlineUserIds([]);
      });
    return () => {
      cancelled = true;
    };
  }, [client, activeChannelId]);

  const participants = onlineUserIds
    .filter((id) => id !== user?.userId)
    .map((id) => {
      const m = members.find((item) => item.id === id);
      const name = m?.name || resolvedNames[id] || id;
      return {
        id,
        name,
        role: "在线成员",
        avatar: Array.from(name.trim())[0] || "M",
        color: m?.color || pickAvatarColor(id),
        speaking: false,
      };
    });

  const speakers = onStage
    ? [
        ...participants,
        {
          id: user?.userId || "me",
          name: `${user?.nickname || profile.name || "我"}（我）`,
          role: muted ? "已静音" : "发言中",
          avatar: Array.from((user?.nickname || profile.name || "我").trim())[0] || "我",
          color: "#5B5BF0",
          speaking: !muted,
        },
      ]
    : participants;

  return (
    <section className="mx-auto w-full max-w-[1040px] px-5 py-7">
      <div className="rounded-[20px] border border-[var(--e-border)] bg-[var(--e-glass)] p-6 backdrop-blur-xl shadow-[var(--e-shadow)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--e-success-soft)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--e-success)]">
              <Radio className="h-3.5 w-3.5" />
              语音交流房 · {speakers.length} 人在线
            </div>
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--e-text)]">
              {currentCosmos?.voiceTitle ?? "主题语音交流房"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onStage && (
              <Button
                variant={muted ? "danger" : "soft"}
                size="md"
                onClick={() => setMuted((v) => !v)}
              >
                {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {muted ? "麦克风：静音" : "麦克风：开启"}
              </Button>
            )}
            <Button
              variant={onStage ? "ghost" : "primary"}
              size="md"
              onClick={async () => {
                const next = !onStage;
                if (client && activeChannelId) {
                  try {
                    if (next) {
                      await client.cmch.speak(activeChannelId);
                    } else {
                      await client.cmch.leaveChannel(activeChannelId);
                    }
                  } catch (err) {
                    setToast(
                      err instanceof Error ? `语音频道操作失败：${err.message}` : "语音频道操作失败",
                    );
                    return;
                  }
                }
                setOnStage(next);
                if (!next) setMuted(false);
                setToast(next ? "已上麦，可以开始发言" : "已下麦切换为旁听");
              }}
            >
              {onStage ? "下麦旁听" : "申请上麦"}
            </Button>
          </div>
        </div>

        {speakers.length === 0 ? (
          <div className="mt-6 rounded-[16px] border border-dashed border-[var(--e-border)] bg-[var(--e-surface)]/60 py-14 text-center">
            <p className="text-[13.5px] font-medium text-[var(--e-ink2)]">当前房间还没有人上麦</p>
            <p className="mt-1 text-[12px] text-[var(--e-muted)]">
              点击右上角「申请上麦」开启本场语音交流。
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            {speakers.map((s) => (
              <div
                key={s.id}
                className="flex flex-col items-center rounded-[16px] border border-[var(--e-border)] bg-[var(--e-surface)] px-3 py-5 text-center"
              >
                <span
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-full text-[16px] font-bold text-white transition-shadow ${
                    s.speaking ? "ring-4 ring-[var(--e-accent-soft)]" : ""
                  }`}
                  style={{ background: s.color }}
                >
                  {s.avatar}
                </span>
                <div className="mt-2.5 text-[13.5px] font-semibold text-[var(--e-text)]">
                  {s.name}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[var(--e-text-3)]">{s.role}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
