# Misto · 雾语社（晨雾语社）

> **少爬楼，多同频，找到一起聊、一起玩的人。**

- **英文品牌 / 仓库名**：`Misto`
- **中文简称**：雾语社
- **App 上架 / 备案全称**：晨雾语社

## 仓库定位与边界

- **`misto`（本目录）**：独立面向终端用户的 AI 原生轻兴趣社群产品。视觉采用「晨雾星尘 · Ethereal Aura」，彻底去掉传统 IM 的重侧栏、群聊与钱包负担，聚焦 **AI 助理 × 宇宙（公开/私密）× 1 对 1 私聊**。
- **`../im-web`**：保留作为完整的 IM / SDK 全能力演示与工程验证端，两边互不牵绊，底层复用同一套 `@astro/sdk` 能力层。

## 文档与原型索引

- [PRODUCT.md](./PRODUCT.md) — 产品定位、三大推广点、核心能力清单（MVP / V1.5）与冷启动策略
- [DESIGN.md](./DESIGN.md) — 「晨雾星尘 · Ethereal Aura」设计风格规范（色板、同心圆角、按钮五档、大数据量与反诈合规样式）
- [CODING_STANDARDS.md](./CODING_STANDARDS.md) — 目录分层、单向依赖、权限隔离、渠道特性开关与代码质量规范
- [prototype/index.html](./prototype/index.html) — 模块化完整交互原型（`styles/tokens.css`、`styles/components.css`、`js/store.js`、`js/app.js`）

## 下一步开发路线

1. 初始化 Next.js + Tailwind CSS + TypeScript 前端工程，接入 `@astro/sdk`
2. 按 `DESIGN.md` 与 `CODING_STANDARDS.md` 落地共享组件与「晨雾星尘」壳体
3. 打通真实 SDK：登录合规 → 宇宙（频道/干货/语音房/管理与权限）→ 1 对 1 私聊与举报拉黑
4. 按渠道特性开关接入轻量 AI 助理（个人空间、今日简报、`@雾语` 与一句话建宇宙）
