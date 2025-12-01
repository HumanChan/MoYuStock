
export interface Stock {
  code: string;
  name: string;
  secid: string; // EastMoney format: 1.600000 or 0.000001, OR Binance Symbol: BTCUSDT
  market?: 'US' | 'HK' | 'CN' | 'KR' | 'TW' | 'JP' | 'Other'; // Market identifier
  type?: 'stock' | 'crypto'; // Defaults to 'stock' if undefined
  price?: number;
  change?: number;
  percent?: number;
  high?: number;
  low?: number;
  open?: number;
  preClose?: number;
  amount?: number; // Turnover amount in yuan or quote asset volume
  volume?: number; // Volume in hands (100 shares)
  turnoverRate?: number; // 换手率
  peDynamic?: number; // 动态市盈率
  peStatic?: number; // 静态市盈率
  peTTM?: number; // 市盈率TTM
  pb?: number; // 市净率
  marketCap?: number; // 总市值
  volumeRatio?: number; // 量比
}

export interface Group {
  id: string;
  name: string;
  stocks: Stock[];
}

export interface ChartPoint {
  time: string;
  price: number;
  avg?: number;
  volume?: number;
}

export interface KLinePoint {
  date: string;
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
}

export enum ChartType {
  Intraday = 'INTRADAY',
  DayK = 'DAYK',
  WeekK = 'WEEKK',
  MonthK = 'MONTHK'
}
