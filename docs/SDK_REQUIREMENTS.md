# Misto · SDK 能力需求与边界

> 适用依赖：`@astro/sdk@1.1.5` / `@astro/proto@1.1.5`。本文把 Misto 在 1 对 1 音视频通话落地过程中确认的 SDK 能力边界，整理为可交付给 AstroIM 团队的需求清单，并标注 Misto 客户端已经采用的临时方案。
>
> 编写约定沿用 [CODING_STANDARDS.md](../CODING_STANDARDS.md)：需求必须可验收；客户端兜底必须说明 why；不在前端伪造 SDK 未提供的能力。

---

## 1. 结论先行

- **1 对 1 通话主链路已具备**：邀请、接听、拒绝、取消、挂断、查询、待接通话、RTC 进房凭证（`invite/accept/reject/cancel/hangup/info/pending/rtcSig`）。
- **真正缺失的能力集中在四类**：群通话、通话记录写入、离线/后台来电、媒体端到端加密。
- **另有部分能力 SDK 有、Misto 此前未接**：`pending()` 刷新恢复、`NET_CALL` 通话记录展示、来电者资料、网络质量、RTC 通道泛化。本次已在仓库补齐，不构成 SDK 需求。
- **Web 端平台限制**：浏览器/PWA 关闭、锁屏、标签页挂起时无法可靠响铃；SDK 目前没有 Web Push，也没有系统级来电 UI（CallKit）。

---

## 2. 需求清单

优先级定义：**P0** 阻塞对用户承诺；**P1** 影响体验或运营能力；**P2** 增强项。

### P0

| 编号 | 能力 | 当前现状 | 需求 | 验收标准 |
| --- | --- | --- | --- | --- |
| SDK-RTC-001 | 群组/多人通话 | `RtcInvite` 的 `scene` 在 SDK 内部写死 `P2P`；`RtcInviteRequest` 无 `roomUsers`；`decodeRtcCallPush` 只接受 `scene=P2P`；`RtcCallView` 丢弃 `roomUsers` | 提供 `inviteGroup({ targetIds/roomUsers, callType, timeout })`；推送与视图保留 `scene`、`roomUsers`；提供成员进出事件 | 3 人以上可入同一通话；任一成员进出可实时感知；视图能取到完整成员列表 |
| SDK-RTC-002 | 通话记录写入 | `message.send()` 不支持 `NET_CALL`（默认抛“暂不支持的消息类型”）；无 `sendNetCallMessage`；服务端是否自动落库未文档化 | 由服务端在通话结束时自动写入标准 `NET_CALL` 消息（`callType/status/duration/callTime`），或提供 SDK 发送方法 | 每通电话结束后，双方会话各出现一条记录；`duration` 单位明确；重复写入可幂等 |
| SDK-RTC-003 | 离线/后台/锁屏来电 | `PushService` 仅支持 APNS/FCM/华为/小米/OPPO/vivo/魅族/荣耀/极光/个推/友盟/百度/信鸽，无 Web Push | 提供 Web Push（Service Worker + VAPID）或明确 Web 端仅支持前台来电 | 浏览器关闭/锁屏时能收到来电通知；点击通知进入页面后可继续接听（或明确降级为“未接来电”） |
| SDK-RTC-004 | 漏接来电/通话事件通知 | 通知服务只映射 `contact/group/cmty`，其他 `ntfKind` 被丢弃；无独立通话通知 | 增加 `kind: 'call'` 的通知 DTO（主叫、类型、状态、时间），支持未读与点击动作 | 被叫未接/拒接/主叫取消时，双方都能在通知中心看到可点击的通话事件 |
| SDK-RTC-005 | 媒体端到端加密 | `RtcCredential` 仅含 `userSig/sdkAppId/roomId/channelType`，无媒体密钥；SDK 不提供密钥协商 | 提供可选的 E2EE 密钥协商/下发接口（或明确只承诺传输加密） | 双端可协商同一会话密钥；中途加入者无法解密；密钥轮换/断线恢复有明确行为 |
| SDK-RTC-006 | 新通话状态前向兼容 | `decodeRtcCallPush` 仅接受 9 个固定状态，其他数值直接丢弃推送 | 对未知 `status` 保留原始值透传，或在协议中增加 `statusName` | 服务端新增状态时，旧客户端至少能收到并展示“通话状态更新”，不必升级 SDK |

### P1

| 编号 | 能力 | 当前现状 | 需求 | 验收标准 |
| --- | --- | --- | --- | --- |
| SDK-RTC-007 | 通话历史查询 | `RtcService` 只有 `info/pending`，无 `history/list` | 提供按用户/会话分页查询通话历史（含主被叫、类型、状态、时长、时间） | 可分页拉取最近 N 条；支持按会话过滤；与 `NET_CALL` 消息去重 |
| SDK-RTC-008 | 网络质量与统计 | Astro SDK 无 RTC 质量 API；TRTC 有 `NETWORK_QUALITY`，需业务层自行接 | `CallSurface`/RTC 事件暴露上下行质量、RTT、丢包、卡顿率 | 通话中可展示“网络良好/一般/较差”；断开前有可观测指标 |
| SDK-RTC-009 | 媒体设备与屏幕共享 | SDK 只签发凭证；声音房适配器有麦克风切换，通话适配器仅有开/关 | 统一暴露摄像头/麦克风枚举与切换、扬声器路由、屏幕共享（浏览器能力范围内） | 通话中可切换前后摄像头/麦克风；桌面端可共享屏幕；移动端不支持时有明确降级 |
| SDK-RTC-010 | 通话控制 | 无 API：保持/恢复、转移、DTMF、录音、邀请第三方 | 提供相应信令或明确不支持 | 保持时对端收到状态；转移后原/新被叫状态一致；录音有开关与告知 |
| SDK-RTC-011 | 多设备响铃控制 | 仅能收到 `OTHER_DEVICE` 状态，无控制 API | 支持指定响铃设备、接管/停止其他设备响铃 | A 设备接听后 B 设备立即停止响铃并展示“已在其他设备接听” |
| SDK-RTC-012 | 来电资料随推送 | `s_call` 只有 `creatorUserId/targetId`，无昵称头像 | 推送携带 `creatorNickname/creatorAvatar`，或提供批量资料接口的推荐调用方式 | 陌生来电首帧即可显示昵称/头像，无需额外请求 |
| SDK-RTC-013 | 邀请超时语义 | `RtcInviteRequest.timeout` 存在，但单位、默认值、上限未文档化 | 文档化 `timeout` 单位与默认值；提供服务端强制超时事件 | 主叫设置 30s 后，双方在 30s ± 1s 收到 `TIMEOUT` |

### P2

| 编号 | 能力 | 当前现状 | 需求 | 验收标准 |
| --- | --- | --- | --- | --- |
| SDK-RTC-014 | 拒接原因/备注 | 无 | 支持拒接原因枚举（忙线/拒接/勿扰） | 主叫可区分“忙线”和“主动拒接” |
| SDK-RTC-015 | 通话记录删除/清空 | 无 | 提供删除单条/清空会话通话记录能力 | 删除后双方/本端行为明确，且不影响对方 |
| SDK-RTC-016 | 通话事件埋点 | 无 | 提供通话质量与失败原因的结构化事件 | 可统计接通率、失败率、平均时长 |

---

## 3. Misto 已落地的客户端兜底

以下能力 SDK 已支持，Misto 在客户端补齐，不需要 SDK 变更：

| 场景 | 实现位置 | 说明 |
| --- | --- | --- |
| 刷新/重连恢复通话 | [mistoSdkSync.ts](../src/adapters/sdk/mistoSdkSync.ts) + [callFlow.ts](../src/features/voice/model/callFlow.ts) | 登录后调用 `rtc.pending()`，优先恢复 `ACTIVE`，其次 `RINGING`；不覆盖已有本地通话 |
| 主叫等待接听 | [ActiveCallOverlay.tsx](../src/features/voice/components/ActiveCallOverlay.tsx) | 响铃期间每 3s `rtc.info()` 兜底，避免 `s_call` 的 `ACTIVE` 推送丢失导致永不接通 |
| 通话记录展示 | [callRecord.ts](../src/shared/lib/callRecord.ts) + [dmMessage.ts](../src/features/shell/dmMessage.ts) + [SettingsDrawer.tsx](../src/features/shell/SettingsDrawer.tsx) | 解析 `NET_CALL` 的 `payload`，展示语音/视频、未接/拒接/取消/中断与通话时长 |
| 未知来电资料 | [mistoSdkSync.ts](../src/adapters/sdk/mistoSdkSync.ts) | 来电首帧先用 `dmPeers`，缺失时调用 `resolveUserProfiles()` 异步补齐昵称 |
| 来电桌面通知 | [mistoSdkSync.ts](../src/adapters/sdk/mistoSdkSync.ts) | 页面失焦时复用 `showDesktopNotification()`，点击直达私聊 |
| 来电铃声 | [ActiveCallOverlay.tsx](../src/features/voice/components/ActiveCallOverlay.tsx) | 响铃期间按提示音偏好每 3s 重播；DND 或关闭提示音时不响 |
| 网络质量提示 | [trtc.ts](../src/features/voice/vendor/trtc.ts) + [ActiveCallOverlay.tsx](../src/features/voice/components/ActiveCallOverlay.tsx) | 监听 TRTC `NETWORK_QUALITY`，取上下行较差值展示“网络一般/较差/已断线” |
| RTC 通道泛化 | [roomCredential.ts](../src/features/voice/vendor/roomCredential.ts) + [ActiveCallOverlay.tsx](../src/features/voice/components/ActiveCallOverlay.tsx) | 不再强制 `TRTC`，按 `rtcSig` 返回的 `channelType` 选择 TRTC/Agora/Zego 适配器 |

---

## 4. 非目标与平台限制

1. **Web/PWA 关闭或锁屏时响铃**：在 SDK 提供 Web Push 之前不做承诺；原生壳可走 APNS/FCM。
2. **系统级来电界面（CallKit）**：Web 端不可用，只能使用页内浮层 + 桌面通知。
3. **自动播放策略**：远端音频被浏览器拦截时必须由用户手势恢复，不能静默假装已接通。
4. **移动端音频路由（听筒/扬声器/蓝牙）**：受浏览器实现限制，不保证与原生一致。
5. **通话录音**：涉及合规告知与存储，暂不在 Web 端实现。
6. **群通话**：在 SDK-RTC-001 交付前，多人场景统一走“公开/私密语音房”，不伪装成群呼。

---

## 5. 双账号验收清单

每次通话相关改动合并前，至少完成以下真机/浏览器验收：

1. A 呼叫 B，B 页面失焦：B 收到桌面通知与铃声；点击通知回到私聊。
2. B 接听：A 在 3s 内从“正在呼叫”切到“通话中”，双方 `mediaState=live`。
3. 视频通话：双方看到远端大画面与本地画中画；开关摄像头/静音立即生效。
4. B 拒接 / A 取消 / 无人接听超时：双方浮层在 3s 内消失，并出现对应提示。
5. 通话中刷新 A 页面：A 通过 `pending()` 恢复到通话中，媒体重新接通。
6. 通话结束后：双方私聊各出现一条通话记录，展示类型、状态/时长；列表预览不显示“[消息]”。
7. 弱网：关闭 Wi-Fi/限速，浮层出现网络质量提示；恢复后媒体自动恢复。
8. 已在语音房时发起通话：提示先退出语音房，不出现双媒体占用。
9. 后台配置 `rtc_config.current_channel` 为 TRTC/Agora/Zego 时，通话均能建立（若只支持 TRTC，需在发布说明中标注）。

---

## 6. 参考实现路径

以下路径均相对 `node_modules/@astro/sdk`（`node_modules` 不入库，仅在本地核对时使用）：

- RTC 服务与类型：`dist/types/services/rtc/RtcService.d.ts`
- 邀请/接听命令编码：`dist/esm/core/commands/rtcCommands.js`
- 推送解码与 P2P 过滤：`dist/esm/core/dto/rtcCall.js`
- 通话记录消息类型：`dist/esm/core/dto/message.js`（`NET_CALL = 14`、`netCallKind`）
- 会话摘要 `callKind`：`dist/types/types/conversationSession.d.ts`
- 消息发送类型分派：`dist/esm/services/message/MessageService.js`
- 推送平台枚举：`dist/types/types/push.d.ts`
- 通知类型映射：`dist/esm/core/dto/notification.js`
