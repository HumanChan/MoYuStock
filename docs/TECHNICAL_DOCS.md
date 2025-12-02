# MoYuStock Demo 项目技术实现文档

## 1. 项目概述

本项目 (`mini-stock-watcher`) 是一个基于 React 和 Vite 构建的轻量级股票/加密货币行情监控应用。它支持实时行情查看、自选股分组管理、以及交互式的 K 线/分时图表功能。

## 2. 技术栈

- **核心框架**: React 19, TypeScript
- **构建工具**: Vite 6
- **UI 组件**: 自定义组件 + Lucide React (图标)
- **图表库**: Recharts
- **样式**: Tailwind CSS (推测基于类名使用)
- **数据源**:
  - **股票**: 东方财富 (EastMoney) - 使用 JSONP 解决跨域问题
  - **加密货币**: 币安 (Binance) - 使用 REST API 和 WebSocket

## 3. 目录结构

```
demo/
├── components/
│   └── StockChart.tsx       # 核心图表组件 (分时/K线)
├── services/
│   ├── binanceService.ts    # 币安数据服务 (Crypto)
│   └── eastMoneyService.ts  # 东方财富数据服务 (Stock)
├── App.tsx                  # 主应用逻辑 (状态管理、路由、UI)
├── types.ts                 # TypeScript 类型定义
├── vite.config.ts           # Vite 配置
└── package.json             # 项目依赖
```

## 4. 核心功能实现

### 4.1 数据服务层 (Services)

#### 东方财富服务 (`eastMoneyService.ts`)
- **跨域处理**: 封装了 `jsonp` 函数，通过动态创建 `<script>` 标签并利用回调函数获取数据，绕过浏览器同源策略。
- **股票搜索**: 并行请求多种市场类型 (A股、港股、美股)，支持代码或名称搜索。
- **实时行情**: 批量获取股票列表的最新价格、涨跌幅等信息。
- **图表数据**:
  - **分时图**: 获取当日分钟级数据。
  - **K线图**: 获取日/周/月 K线数据，包含开高低收及成交量。

#### 币安服务 (`binanceService.ts`)
- **本地过滤**: 内置主流币种列表 (`TOP_PAIRS`) 以实现快速本地搜索。
- **REST API**: 用于获取 24小时行情快照和历史 K 线数据。
- **WebSocket**: 在 `StockChart` 组件中直接连接币安 WebSocket (`wss://data-stream.binance.vision/ws/...`)，实现秒级的分时图实时推送。

### 4.2 状态管理 (`App.tsx`)

应用采用 React `useState` 和 `useEffect` 进行本地状态管理，主要包含：
- **分组管理 (`groups`)**: 支持多组自选股，数据持久化存储于 `localStorage`。
- **UI 状态**: 主题切换 (Dark/Light)、视图切换 (List/Chart)、搜索模式 (Stock/Crypto)。
- **拖拽排序**: 实现了原生的 HTML5 Drag and Drop API，支持股票在组内排序以及分组之间的排序。
- **轮询机制**: 使用 `setInterval` 每 3 秒轮询一次当前分组的股票价格。

### 4.3 图表系统 (`StockChart.tsx`)

基于 `Recharts` 实现的高级交互式图表：
- **分时图 (Intraday)**: 使用 `AreaChart`，支持渐变填充效果，展示价格走势和均价线。
- **K线图 (Candlestick)**:
  - 使用 `ComposedChart` 组合图表。
  - **自定义形状 (`CandleStickShape`)**: 绘制红涨绿跌的蜡烛图。
  - **移动平均线 (MA)**: 动态计算 MA5, MA10, MA20, MA30, MA60 并绘制折线。
  - **交互**: 支持鼠标滚轮缩放 (Zoom)、自定义 Tooltip 展示详细数据。
- **缓存机制**: 使用全局 `Map` 缓存图表数据，避免切换 Tab 时重复请求。

## 5. 关键特性

1.  **混合数据源**: 无缝集成传统股市和加密货币市场数据。
2.  **高性能**:
    - 虚拟列表 (虽然代码中未显式使用虚拟滚动库，但通过分组分页减少了渲染压力)。
    - 数据缓存与增量更新。
3.  **用户体验**:
    - 极致的暗黑模式设计。
    - 流畅的拖拽交互。
    - 响应式布局与移动端适配优化。

## 6. 待优化项 (建议)

- **虚拟滚动**: 如果自选股数量巨大，建议引入 `react-window`。
- **WebSocket 优化**: 目前仅 Crypto 图表使用了 WS，列表页仍为轮询，可考虑全量 WS 推送。
- **错误处理**: 增强网络异常时的用户提示和重试机制。
