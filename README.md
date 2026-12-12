# 声笺 Soundnote

单用户的语音转写与声音档案。录音、上传、转写、按时间回听、分组、日历与全文搜索，全部跑在自己的服务器上。

后端本身**不做语音识别**：你把任意 HTTP/HTTPS 语音识别服务配置成「连接器」，声笺负责保存原始音频、调度任务、接收带时间戳的转写，并把它变成可搜索、可回听、可逐句跳转的文字。

---

## 功能

- **录制与上传**：浏览器直接录音，或上传 webm / ogg / mp3 / m4a / wav / flac / mp4，单个文件最大 512 MB。
- **连接器转写**：连接器声明流式能力后，转写逐句出现；非流式则整段完成后一次性写入。
- **时间戳回听**：每段转写都有起止时间，点击任意一句，播放器跳到对应位置；播放时自动跟随高亮。
- **分组与日历**：录音可自由分组，首页日历按天展示归档，点日期只看当天。
- **全文搜索**：同时匹配标题与转写正文，命中片段保留时间点，可直接跳转。
- **隐私模式**：`private`（默认）、`public_read`（未登录只读）、`public`（无需登录即完全权限）。
- **任务持久化**：转写任务写入 SQLite，重启后自动恢复排队中的任务。
- **深色 / 浅色主题**：基于 Fluent UI 设计令牌，一键切换并记住选择；`Ctrl / Cmd + K` 聚焦全局搜索。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | React 19 + Vite 7 + TypeScript + React Router 7 |
| UI | Fluent UI React v9（Griffel 样式、自定义品牌主题） |
| 后端 | Fastify 5 |
| 数据库 | `node:sqlite`（Node 内置，无第三方依赖） |
| 音频 | 浏览器 MediaRecorder + HTTP Range 流式播放 |

界面全部由 `@fluentui/react-components` 构建：按钮、输入框、下拉框、开关、对话框、Toast、抽屉导航与折叠面板都使用官方组件，视觉层通过 Fluent 设计令牌（`tokens`）表达，因此深色与浅色主题可以完整切换，不依赖任何手写的全局配色变量。

## 快速开始

要求 **Node.js >= 22.13**（`node:sqlite` 从此版本起无需实验性参数）。

```bash
npm install
npm run dev          # 同时启动 API(3001) 与 Vite(5173)
```

打开 <http://127.0.0.1:5173>，首次访问会引导创建唯一的管理员账号，随后自动登录。

想先看转写效果，另开一个终端启动内置的模拟连接器：

```bash
npm run connector    # http://127.0.0.1:9100
```

然后在「连接器」页新增一个地址为 `http://127.0.0.1:9100` 的连接器。模拟连接器不会真的识别音频，而是按录音时长生成演示文字，用来验证流式输出、时间戳与搜索。

### 生产运行

```bash
npm run build        # tsc --noEmit && vite build
npm start            # Fastify 同时提供 API 与 dist 静态资源
```

默认监听 `127.0.0.1:3001`。放在 Nginx / Caddy 之后时：

- 反向代理到 `127.0.0.1:3001`；
- 为 SSE（`/api/recordings/:id/events`）关闭响应缓冲（Nginx：`proxy_buffering off;`）；
- 使用 HTTPS 时设置 `COOKIE_SECURE=1`；
- 设置 `TRUST_PROXY=1`，并且确保代理会覆盖（而不是追加）`X-Forwarded-For`，否则登录限流会按代理 IP 计算；直连部署时保持 `0`。

服务端会为所有响应附加 CSP、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy` 等安全头。CSP 允许内联样式是因为 Fluent UI 的 Griffel 在运行时注入 `<style>`；脚本仍然只允许同源。

## 配置

复制 `.env.example` 为 `.env`：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3001` | 后端端口 |
| `HOST` | `127.0.0.1` | 监听地址 |
| `DATA_DIR` | `./data` | 数据库与录音目录 |
| `COOKIE_SECURE` | `0` | HTTPS 部署时设为 `1` |
| `TRUST_PROXY` | `0` | 位于反向代理之后设为 `1`，信任 `X-Forwarded-For` |
| `SESSION_DAYS` | `30` | 登录会话有效天数 |

前端开发服务器在 `vite.config.ts` 中把 `/api` 代理到 `http://127.0.0.1:3001`。

## 隐私模式

| 模式 | 未登录访问者 | 登录用户 |
| --- | --- | --- |
| `private` | 只能看到登录页 | 全部权限 |
| `public_read` | 可浏览、播放、搜索（所有 GET 与音频） | 全部权限 |
| `public` | 拥有读写权限（上传、编辑、删除） | 全部权限 |

任何模式下，**修改隐私模式本身始终要求登录**。

## 界面与主题

- 所有组件来自 Fluent UI React v9，主题令牌集中在 `src/theme.ts`（品牌色阶 + 深色令牌覆盖）。
- 侧边栏底部可切换深色/浅色，偏好保存在 `localStorage` 的 `soundnote:theme`。
- 窄屏下侧栏收起为 Fluent Drawer，顶部保留搜索、主题与录音入口。
- 共享页面原语（页面壳、面板、空状态、只读提示、分组选择器）位于 `src/components/ui.tsx`。

## 连接器协议

连接器是任意可访问的 HTTP/HTTPS 端点，需要实现两个动作，且都使用同一个 URL。

### 1. `GET`：声明能力

```json
{
  "name": "我的识别服务",
  "streaming": true,
  "max_concurrency": 2,
  "recommended_concurrency": 1,
  "language": "zh"
}
```

| 字段 | 说明 |
| --- | --- |
| `streaming` | 是否支持流式输出；`true` 时声笺逐句入库并实时推送 |
| `max_concurrency` | 最大并发任务数，默认 1，声笺不会超过它 |
| `recommended_concurrency` | 推荐并发，仅用于界面展示与提示 |
| `language` | 默认语言，可省略 |

字段也可以放在 `capabilities` 对象里，两种写法都支持。

### 2. `POST`：接收音频并返回转写

`multipart/form-data`，包含：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `file` | 文件 | 原始音频，文件名与 MIME 保留 |
| `stream` | `"true"` / `"false"` | 本次是否要求流式返回 |
| `duration_ms` | 数字字符串 | 客户端记录的时长，可能为 `0` |
| `recording_id` | 字符串 | 声笺内部的录音 ID，便于日志追踪 |
| `language` | 字符串 | 可选，连接器配置的语言 |

认证可按连接器配置为 `Bearer` 令牌或自定义请求头；令牌只保存在服务端，接口不会回传明文。

### 3. 响应格式

支持三种，声笺按 `Content-Type` 自动识别：

**a. JSON（非流式）**

```json
{
  "language": "zh",
  "duration_ms": 42000,
  "segments": [
    { "start_ms": 0, "end_ms": 4200, "text": "第一句话。" },
    { "start_ms": 4200, "end_ms": 8100, "text": "第二句话。" }
  ]
}
```

**b. SSE（流式）**

```
Content-Type: text/event-stream

data: {"type":"segment","start_ms":0,"end_ms":4200,"text":"第一句话。"}

data: {"type":"done","duration_ms":42000}
```

**c. NDJSON / 逐行 JSON（流式）**

每行一个 JSON 对象，结构同上，一行一段。

### 4. 片段字段约定

- `text`（也接受 `transcript`、`content`、`sentence`）必填，空文本会被忽略；
- `start_ms` / `end_ms`（也接受 `startMs`、`start`、`start_time_ms` 等写法）；
- 缺少时间戳时，声笺用上一次的结束时间顺延，保证时间轴单调递增；
- `payload.error` 或 `{ "type": "error", "message": "..." }` 会让任务失败并在界面显示原因。

内置的 `connector/mock-connector.mjs` 是一份可运行的参考实现（同时接受根路径与 `/transcribe`）。

## 数据与备份

- 数据库：`data/soundnote.db`（SQLite，WAL 模式）
- 原始音频：`data/uploads/`
- 整个 `data/` 目录即完整备份；停止服务后直接复制即可。
- 删除录音会同时删除音频文件、转写片段与任务记录；删除分组不会删除录音。

## 目录结构

```
server/
  index.js              Fastify 入口、鉴权钩子、静态资源、错误处理
  db.js                 SQLite 表结构与启动恢复
  auth.js               scrypt 密码、会话 Cookie
  access.js             读/写/仅登录权限判定
  routes/               auth / recordings / groups / connectors / search / settings
  services/             连接器客户端、转写调度、SSE 事件中心
src/
  pages/                首页、录音、详情、搜索、连接器、设置、登录、初始化
  components/           布局、日历、录音卡片、Fluent 对话框与共享 UI 原语
  context/              会话、资料库、提示、主题
  theme.ts              Fluent 品牌色阶与深/浅主题令牌
  components/ui.tsx     基于 Fluent 的页面壳、面板、空状态等共享组件
connector/
  mock-connector.mjs    演示用模拟连接器
```

## 常见问题

**安装时提示 esbuild 的 postinstall 被拦截？**
部分环境会禁用依赖的安装脚本。若 `npm run dev` 报 esbuild 二进制缺失，执行 `npm rebuild esbuild`，或在包管理器设置中允许 `esbuild` 运行脚本。

**上传后一直显示「排队中」？**
检查连接器是否启用、地址是否可达；任务并发由连接器的 `max_concurrency` 限制，达到上限时会排队。

**流式转写不逐句出现？**
连接器需声明 `streaming: true` 并返回 `text/event-stream` 或 NDJSON。若反向代理开启了响应缓冲，SSE 会被攒到最后一起到达。

**想重新开始？**
停止服务，删除 `data/` 目录，再次访问会重新引导创建管理员账号。
