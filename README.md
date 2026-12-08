# Misto · 奇点俱乐部

> **少爬楼，多同频，找到一起聊、一起玩的人。**

- **英文品牌 / 仓库名**：`Misto`
- **中文简称**：奇点俱乐部
- **App 上架 / 备案全称**：奇点俱乐部
- **在线 Demo 体验**：https://misto.astro.codepixel.top/
- **技术栈**：Next.js 15（静态导出）+ React 19 + TypeScript + Tailwind CSS 4 + Jotai + `@astro/sdk`

---

## 在线 Demo 与凭证申请

- **在线体验（Demo）**：直接访问 [https://misto.astro.codepixel.top/](https://misto.astro.codepixel.top/)（支持桌面端与移动端浏览器，免安装直接体验社群频道、干货沉淀、语音房、1 对 1 私聊与实时通知）。
- **本地运行 / 私有部署凭证申请**：本客户端基于 `@astro/sdk` 连接后端 IM 与社群服务，本地跑通需要配置以下凭证（详见下文 `.env.local` 说明）：
  - `NEXT_PUBLIC_IM_APP_ID`（应用 ID）
  - `NEXT_PUBLIC_IM_CLIENT_SECRET`（Web 客户端密钥）
  - `NEXT_PUBLIC_IM_NAV_HTTP_URLS` / `NEXT_PUBLIC_IM_NAV_WS_URLS`（导航网关地址）

如需获取测试环境 `AppID` / `Client Secret`、接入文档或合作交流，请扫码添加 **代码像素** 微信（添加时请备注 **`Misto 申请 Key`**）：

<p align="left">
  <img src="./docs/wechat-contact.jpg" width="220" alt="代码像素微信二维码" />
</p>

> 也可以在 GitHub 仓库提交 Issue 或联系 `@Jarven89`。

---

## 仓库定位与边界

- **`misto`（本仓库）**：独立面向终端用户的轻兴趣社群 Web 客户端。视觉采用「晨雾星尘 · Ethereal Aura」，去掉传统 IM 的重左侧栏、群聊与钱包负担，聚焦 **宇宙（公开/私密）× 频道 × 干货区 × 语音房 × 1 对 1 私聊**。
- **`../im-web`**：完整的 IM / SDK 全能力演示与工程验证端，两边完全独立，底层复用同一套 `@astro/sdk` 能力层（本地 `vendor/` 离线包）。

---

## 环境要求

- **Node.js**：`>= 20`（推荐 `v22`）
- **包管理器**：`pnpm 9.12.2`（支持通过 `corepack pnpm` 直接调用，无需全局安装）

---

## 项目配置说明

项目所有构建期公开配置统一由环境变量驱动，模板见 [`.env.example`](./.env.example)。

### 1. 创建本地配置文件

```bash
cp .env.example .env.local
```

> `.env.local` 已加入 `.gitignore`，严禁将真实应用密钥或用户令牌提交到 Git 仓库。

### 2. 环境变量说明

| 变量名 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | 否 | `奇点俱乐部` | 顶部栏与标题简称 |
| `NEXT_PUBLIC_APP_FULL_NAME` | 否 | `奇点俱乐部` | 登录页与合规协议全称 |
| `NEXT_PUBLIC_ASTRO_ENVIRONMENT` | 是 | `test` | 运行环境：`test`（测试）或 `prod`（生产） |
| `NEXT_PUBLIC_IM_APP_ID` | 是 | — | `@astro/sdk` 应用 ID |
| `NEXT_PUBLIC_IM_CLIENT_SECRET` | 是 | — | `@astro/sdk` Web 客户端应用凭证 |
| `NEXT_PUBLIC_IM_NAV_HTTP_URLS` | 条件必填 | — | HTTP 导航地址，多个以英文逗号分隔（与直连地址二选一） |
| `NEXT_PUBLIC_IM_NAV_WS_URLS` | 条件必填 | — | WebSocket 导航地址，多个以英文逗号分隔 |
| `NEXT_PUBLIC_IM_SERVER_URL` | 否 | — | 可选直连网关地址（跳过导航时填写） |
| `NEXT_PUBLIC_IM_ALLOW_INSECURE_TRANSPORT` | 否 | `false` | 是否允许 `http://` / `ws://` 明文联调（测试环境可设为 `true`） |
| `NEXT_PUBLIC_ENABLE_AI` | 否 | `true` | 是否开启轻量 AI 入口与提示（中国大陆 iOS 首发可按需关闭） |
| `NEXT_PUBLIC_ENABLE_PUBLIC_VOICE` | 否 | `true` | 是否展示公开语音房入口 |
| `NEXT_PUBLIC_ENABLE_OAUTH` | 否 | `false` | 是否展示微信 / Apple 等三方登录入口 |
| `NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN` | 否 | `false` | 是否展示海外 Google 登录入口 |

> **提示**：修改 `.env.local` 后，需要**重启开发服务器**才会重新加载新配置。

---

## 安装与启动脚本

### 1. 安装依赖

```bash
corepack pnpm install
```

### 2. 常用脚本一览

| 命令 | 实际执行 | 说明 |
| --- | --- | --- |
| `corepack pnpm dev` | `next dev -p 3010` | 启动本地开发服务器，访问 `http://localhost:3010`（未登录自动跳转 `/login`） |
| `corepack pnpm build` | `next build` | 执行 Next.js 生产构建并静态导出至 `out/` 目录 |
| `corepack pnpm start` | `serve out -l 3010` | 在 `3010` 端口静态预览 `build` 产物 |
| `corepack pnpm typecheck` | `tsc --noEmit --incremental false` | 全量 TypeScript 类型检查 |
| `corepack pnpm lint` | `eslint src --max-warnings=0` | 严格 ESLint 静态检查（0 warning 门禁） |
| `corepack pnpm test` | `vitest run` | 运行 Vitest 单元测试（权限矩阵与核心逻辑） |

### 3. 一键全量校验

```bash
corepack pnpm typecheck && corepack pnpm lint && corepack pnpm test && corepack pnpm build
```

> **开发注意事项**：请勿在 `pnpm dev` 运行期间同时执行 `pnpm build`，两者共用 `.next/` 缓存目录，混跑会导致开发服静态资源 404；如遇异常可先停止 dev，执行 `rm -rf .next` 后重启 `corepack pnpm dev`。

---

## 目录结构

```text
misto/
├── src/
│   ├── app/                 # Next.js App Router（/ 主工作区、/login 登录注册、globals.css）
│   ├── adapters/sdk/        # @astro/sdk 窄契约适配、会话管理、实时事件同步与业务桥接
│   ├── features/
│   │   ├── shell/           # 顶栏极简主壳、右侧 IM/联系人/通知/设置抽屉
│   │   ├── cosmos/          # 宇宙首页、切换器、发现/创建、简报、频道工作台、管理弹窗与权限引擎
│   │   ├── forum/           # 干货沉淀区（列表、详情、发帖、评论与治理）
│   │   ├── voice/           # 语音交流房（实时在线成员、上麦/下麦）
│   │   ├── safety/          # 统一举报与拉黑弹窗
│   │   └── ai/              # 冷启动个人空间与悬浮指令光球（按特性开关控制）
│   └── shared/              # 共享 UI（Button / Dialog / SegmentedControl / Switch）、提示音与全局状态
├── public/sounds/           # 3 套无损 WAV 消息提示音（晨露 / 星尘 / 轻木）
├── vendor/                  # 本地 @astro/sdk 与 @astro/proto 离线包
└── prototype/               # 冻结版静态高保真交互原型
```

---

## 文档索引

- [PRODUCT.md](./PRODUCT.md) — 产品定位、核心能力清单（MVP / V1.5）与冷启动策略
- [DESIGN.md](./DESIGN.md) — 「晨雾星尘 · Ethereal Aura」视觉规范与弹窗/列表标准
- [CODING_STANDARDS.md](./CODING_STANDARDS.md) — 目录分层、单向依赖、权限隔离与代码质量门禁
- [prototype/index.html](./prototype/index.html) — 模块化完整交互原型
