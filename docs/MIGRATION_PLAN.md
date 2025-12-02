# Chrome 扩展迁移方案 (MoYuStock)

## 1. 可行性评估

**结论**: **完全可行**，且迁移成本较低。

当前 Demo 项目是一个标准的 React SPA (单页应用)，其 "Widget" 风格的 UI (宽度 400px) 非常适合移植为 Chrome 扩展的 **Side Panel (侧边栏)** 或 **Popup (弹窗)**。

| 维度 | 评估 | 备注 |
| :--- | :--- | :--- |
| **UI/UX** | ⭐⭐⭐⭐⭐ (完美适配) | 当前 400px 宽度设计直接契合 Side Panel/Popup 容器。 |
| **技术栈** | ⭐⭐⭐⭐⭐ (无缝迁移) | Vite + React 是开发 Chrome 扩展的主流选择。 |
| **功能** | ⭐⭐⭐⭐ (需微调) | 需处理网络请求 (CORS) 和数据持久化方式。 |

## 2. 架构设计 (Manifest V3)

### 2.1 核心组件
- **Side Panel (侧边栏)**: 作为主交互界面。支持用户在浏览网页时持续挂载在侧边，实现 "摸鱼" 监控。
- **Popup (点击弹窗)**: 作为快速查看入口 (可选，可复用同一套 UI)。
- **Background Service Worker**: 
  - 负责处理跨域请求 (如果 Side Panel 直接请求受限)。
  - (可选) 负责 WebSocket 长连接保活。
  - (可选) 实现价格预警通知。

### 2.2 关键技术调整

#### A. 构建系统
- 引入 `@crxjs/vite-plugin`。它能让 Vite 直接支持 `manifest.json` 配置，实现 HMR (热更新) 和自动构建。

#### B. 网络请求 (CORS & JSONP)
- **现状**: `eastMoneyService.ts` 使用 `jsonp` 绕过浏览器 CORS。
- **问题**: Manifest V3 禁止远程代码执行 (CSP 策略)，**`jsonp` 方案将失效**。
- **方案**: 
  - 在 `manifest.json` 中申请 `host_permissions` (如 `*://*.eastmoney.com/*`, `*://*.binance.vision/*`)。
  - 直接使用 `fetch` 替代 `jsonp`。拥有 Host Permissions 的扩展页面通常可以绕过 CORS 限制。
  - 如果仍遇 CORS 问题 (极少见)，则将请求代理到 Background Service Worker 中执行。

#### C. 数据持久化
- **现状**: 使用 `localStorage`。
- **方案**: 建议迁移至 `chrome.storage.local`。
  - `localStorage` 在扩展中虽然可用，但在 Service Worker 中无法访问。
  - `chrome.storage` 支持跨组件同步 (如 Popup 和 Side Panel 之间)，且容量更大。

#### D. 路由与导航
- **现状**: `App.tsx` 使用内部 State 控制视图 (`view` state)。
- **方案**: 保持现状。这种轻量级路由非常适合扩展。

## 3. 详细迁移步骤

### 阶段一：环境搭建与配置
1.  **安装依赖**: `npm install @crxjs/vite-plugin -D`
2.  **创建 Manifest**: 新建 `manifest.json` (MV3)。
    ```json
    {
      "manifest_version": 3,
      "name": "MoYuStock",
      "version": "1.0.0",
      "permissions": ["storage", "sidePanel"],
      "host_permissions": [
        "*://*.eastmoney.com/*",
        "*://*.binance.vision/*"
      ],
      "side_panel": { "default_path": "index.html" },
      "action": { "default_popup": "index.html" }
    }
    ```
3.  **配置 Vite**: 修改 `vite.config.ts` 引入 CRX 插件。

### 阶段二：代码重构
1.  **移除 JSONP**: 重写 `eastMoneyService.ts`，删除 JSONP 相关代码，改为标准 `fetch`。
2.  **存储层适配**: 创建一个 `storageAdapter` hook，兼容 `localStorage` (开发环境) 和 `chrome.storage` (生产环境)，或直接替换为 `chrome.storage`。
3.  **样式微调**: 确保 `body` 宽高适配 Side Panel (通常 `width: 100%`, `height: 100vh`)。

### 阶段三：功能增强 (可选)
1.  **图标适配**: 添加扩展图标。
2.  **右键菜单**: 添加 "Add to MoYuStock" 右键菜单功能。

## 4. 风险与对策

- **风险**: 东方财富 API 接口变动。
  - **对策**: 封装统一的数据适配层，便于维护。
- **风险**: WebSocket 连接在 Service Worker 休眠时断开。
  - **对策**: 在 Side Panel 中建立 WS 连接 (Side Panel 打开时才需要实时数据)，或者使用 Chrome 的 `offscreen` API (如果必须后台保活，但对于"摸鱼"场景，前台可见时更新即可)。

## 5. 结论

迁移工作量预计在 **4-8 小时**。主要工作在于构建配置调整和网络请求层的重写。UI 部分几乎可以 100% 复用。
