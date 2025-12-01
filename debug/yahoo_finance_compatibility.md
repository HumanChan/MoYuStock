# Yahoo Finance API 接口兼容性测试报告

## 1. 测试环境
- **API Endpoint**: `https://query1.finance.yahoo.com/v7/finance/quote`
- **测试对象**:
    - 韩股: `005930.KS` (Samsung Electronics)
    - 台股: `2330.TW` (TSMC)
    - 美股: `AAPL` (Apple Inc.)

## 2. 字段兼容性映射表

| 应用字段 (`Stock`) | Yahoo API 字段 | 兼容性 | 备注 |
| :--- | :--- | :--- | :--- |
| `code` | `symbol` | ✅ 支持 | 例如 `005930.KS` |
| `name` | `shortName` / `longName` | ✅ 支持 | 可能是英文名，需前端处理显示 |
| `price` | `regularMarketPrice` | ✅ 支持 | 实时/延迟价格 |
| `change` | `regularMarketChange` | ✅ 支持 | |
| `percent` | `regularMarketChangePercent` | ✅ 支持 | |
| `high` | `regularMarketDayHigh` | ✅ 支持 | |
| `low` | `regularMarketDayLow` | ✅ 支持 | |
| `open` | `regularMarketOpen` | ✅ 支持 | |
| `preClose` | `regularMarketPreviousClose` | ✅ 支持 | |
| `volume` | `regularMarketVolume` | ✅ 支持 | 成交量 (股/手需确认单位) |
| `amount` | ❌ 无直接字段 | ⚠️ 部分支持 | 需通过 `price * volume` 估算，或无此数据 |
| `turnoverRate` | ❌ 无直接字段 | ❌ 不支持 | 换手率通常不提供 |
| `peDynamic` | `forwardPE` | ✅ 支持 | 预测市盈率 |
| `peStatic` | `trailingPE` | ✅ 支持 | 静态/TTM 市盈率 |
| `peTTM` | `trailingPE` | ✅ 支持 | |
| `pb` | `priceToBook` | ✅ 支持 | 市净率 |
| `marketCap` | `marketCap` | ✅ 支持 | 总市值 |
| `volumeRatio` | ❌ 无直接字段 | ❌ 不支持 | 量比 |

## 3. 结论与限制
1.  **基础行情 (价格/涨跌/K线)**: 完美支持。
2.  **衍生数据 (成交额/换手率/量比)**: Yahoo Finance 通常不直接提供，需要前端自行计算或留空 (`--`)。
3.  **名称显示**: 韩股/台股返回的 `shortName` 通常是英文 (如 "SAMSUNG ELEC")，可能需要额外的映射表或接受英文显示。
4.  **延迟**: 免费接口通常有 15 分钟延迟 (QuoteType 会标识 `marketState`)。

## 4. 技术实现注意
- **Crumb 机制**: 必须在 Background Service Worker 中维护 Cookie 和 Crumb，否则 API 会返回 401/403。
- **CORS**: 必须在 `manifest.json` 中声明 `host_permissions`。
