
import { Stock, ChartPoint, KLinePoint } from '../types';

const BASE_URL = 'https://data-api.binance.vision/api/v3';

// Top crypto pairs for local filtering (Full list is too heavy for client-side search without proxy)
const TOP_PAIRS = [
  { s: 'BTCUSDT', n: 'Bitcoin' },
  { s: 'ETHUSDT', n: 'Ethereum' },
  { s: 'BNBUSDT', n: 'BNB' },
  { s: 'SOLUSDT', n: 'Solana' },
  { s: 'XRPUSDT', n: 'XRP' },
  { s: 'DOGEUSDT', n: 'Dogecoin' },
  { s: 'ADAUSDT', n: 'Cardano' },
  { s: 'AVAXUSDT', n: 'Avalanche' },
  { s: 'TRXUSDT', n: 'Tron' },
  { s: 'DOTUSDT', n: 'Polkadot' },
  { s: 'LINKUSDT', n: 'Chainlink' },
  { s: 'MATICUSDT', n: 'Polygon' },
  { s: 'LTCUSDT', n: 'Litecoin' },
  { s: 'BCHUSDT', n: 'Bitcoin Cash' },
  { s: 'NEARUSDT', n: 'NEAR Protocol' },
  { s: 'SHIBUSDT', n: 'Shiba Inu' },
  { s: 'PEPEUSDT', n: 'Pepe' },
  { s: 'SUIUSDT', n: 'Sui' },
  { s: 'APTUSDT', n: 'Aptos' },
  { s: 'FILUSDT', n: 'Filecoin' },
  { s: 'UNIUSDT', n: 'Uniswap' },
  { s: 'ATOMUSDT', n: 'Cosmos' }
];

export const searchCrypto = async (keyword: string): Promise<Stock[]> => {
  if (!keyword) return [];
  const upperKey = keyword.toUpperCase();

  // 1. Local Search
  const matches = TOP_PAIRS.filter(p => p.s.includes(upperKey) || p.n.toUpperCase().includes(upperKey))
    .map(p => ({
      code: p.s,
      name: p.n,
      secid: p.s,
      type: 'crypto' as const
    }));

  // 2. Direct exact match check if not found locally and length > 3
  if (matches.length === 0 && upperKey.length >= 3) {
    try {
      const res = await fetch(`${BASE_URL}/ticker/price?symbol=${upperKey}USDT`);
      if (res.ok) {
        return [{
          code: `${upperKey}USDT`,
          name: `${upperKey}/USDT`,
          secid: `${upperKey}USDT`,
          type: 'crypto'
        }];
      }
    } catch (e) {
      // ignore
    }
  }

  return matches;
};

export const getCryptoQuotes = async (symbols: string[]): Promise<Partial<Stock>[]> => {
  if (symbols.length === 0) return [];
  
  // Binance doesn't support batch query well via REST public endpoint for specific subset easily without loop
  // or getting ALL tickers. 
  // Optimization: If < 3 symbols, fetch individually. If more, fetch all 24hr and filter (heavy but 1 request).
  // Actually, for a widget, parallel fetch is okay.
  
  const promises = symbols.map(async (symbol): Promise<Partial<Stock> | null> => {
    try {
      const res = await fetch(`${BASE_URL}/ticker/24hr?symbol=${symbol}`);
      if (!res.ok) return null;
      const data = await res.json();
      return {
        code: data.symbol,
        name: data.symbol.replace('USDT', ''), // Simple name display
        price: parseFloat(data.lastPrice),
        percent: parseFloat(data.priceChangePercent),
        change: parseFloat(data.priceChange),
        high: parseFloat(data.highPrice),
        low: parseFloat(data.lowPrice),
        open: parseFloat(data.openPrice),
        preClose: parseFloat(data.prevClosePrice),
        amount: parseFloat(data.quoteVolume), // Volume in USDT
        type: 'crypto' as const
      };
    } catch (e) {
      return null;
    }
  });

  const results = await Promise.all(promises);
  return results.filter((r): r is Partial<Stock> => r !== null);
};

// Map ChartType to Binance Interval
const getInterval = (type: string) => {
  switch(type) {
    case 'INTRADAY': return '1m'; // Simulate intraday with 1m klines
    case 'DAYK': return '1d';
    case 'WEEKK': return '1w';
    case 'MONTHK': return '1M';
    default: return '1d';
  }
};

export const getCryptoChartData = async (symbol: string, type: string): Promise<KLinePoint[] | ChartPoint[]> => {
  const interval = getInterval(type);
  const limit = type === 'INTRADAY' ? 240 : 200; // 4 hours for intraday, 200 candles for others (to support MA)
  
  const url = `${BASE_URL}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    
    // Binance format: 
    // [
    //   0: Open time,
    //   1: Open,
    //   2: High,
    //   3: Low,
    //   4: Close,
    //   5: Volume,
    //   ...
    // ]

    if (type === 'INTRADAY') {
        // Map to ChartPoint
        return data.map((d: any) => {
            const date = new Date(d[0]);
            const hours = date.getHours().toString().padStart(2, '0');
            const minutes = date.getMinutes().toString().padStart(2, '0');
            return {
                time: `${hours}:${minutes}`,
                price: parseFloat(d[4]),
                avg: parseFloat(d[4]), // Binance doesn't give avg price in kline, use close approximation
                volume: parseFloat(d[5])
            };
        });
    } else {
        // Map to KLinePoint
        return data.map((d: any) => ({
            date: new Date(d[0]).toISOString().split('T')[0],
            open: parseFloat(d[1]),
            high: parseFloat(d[2]),
            low: parseFloat(d[3]),
            close: parseFloat(d[4]),
            volume: parseFloat(d[5])
        }));
    }

  } catch (e) {
    console.error("Binance chart fetch error", e);
    return [];
  }
};
