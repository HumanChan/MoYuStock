
export interface Stock {
  code: string;
  name: string;
  secid: string; // EastMoney format: 1.600000 or 0.000001, OR Binance Symbol: BTCUSDT
  type?: 'stock' | 'crypto'; // Defaults to 'stock' if undefined
  price?: number;
  change?: number;
  percent?: number;
  high?: number;
  low?: number;
  open?: number;
  preClose?: number;
  amount?: number; // Turnover amount in yuan or quote asset volume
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
