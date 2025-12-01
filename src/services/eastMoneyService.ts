
import { Stock, ChartPoint, KLinePoint } from '../types';

// Safe float parser
const safeFloat = (val: string | number | undefined): number => {
    if (val === '-' || val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return val;
    const parsed = parseFloat(val as string);
    return isNaN(parsed) ? 0 : parsed;
};

// Search Stocks
export const searchStocks = async (keyword: string): Promise<Stock[]> => {
    if (!keyword) return [];

    // EastMoney Suggest API requires 'type'. 
    // We fetch multiple types in parallel to support Global Markets:
    // 14: A-Share
    // 31: HK Stock
    // 41: US Stock
    const types = [14, 31, 41];

    const promises = types.map(t => {
        const url = `https://searchapi.eastmoney.com/api/suggest/get?input=${encodeURIComponent(keyword)}&type=${t}`;
        return fetch(url)
            .then(async res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const text = await res.text();
                if (!text) return { QuotationCodeTable: { Data: [] } };
                return JSON.parse(text);
            })
            .then(res => res?.QuotationCodeTable?.Data || [])
            .catch(e => {
                // Suppress warnings for empty responses or known issues
                if (e instanceof SyntaxError && e.message.includes('JSON')) {
                    // Empty or invalid JSON, treat as no results
                    return [];
                }
                console.warn(`Search type ${t} failed`, e);
                return [];
            });
    });

    try {
        const results = await Promise.all(promises);
        const allData = results.flat();

        // Map and Deduplicate
        const mapped = allData.map((item: any) => {
            // Determine secid fallback (1 for SH, 0 for SZ/BJ usually)
            let secidType = '0';
            if (item.Code.startsWith('6') || item.Code.startsWith('9')) secidType = '1'; // SH
            if (item.Code.startsWith('4') || item.Code.startsWith('8')) secidType = '0'; // BJ

            // Use QuoteID if available (e.g., "105|AAPL" -> "105.AAPL"), else guess
            const secid = item.QuoteID ? item.QuoteID.replace('|', '.') : `${secidType}.${item.Code}`;

            return {
                code: item.Code,
                name: item.Name,
                secid: secid,
            };
        });

        // Dedup by secid
        const seen = new Set();
        return mapped.filter((item: Stock) => {
            if (seen.has(item.secid)) return false;
            seen.add(item.secid);
            return true;
        });

    } catch (e) {
        console.error("Search failed", e);
        return [];
    }
};

// Get Real-time Data for a list of stocks
export const getStockQuotes = async (secids: string[]): Promise<Partial<Stock>[]> => {
    if (secids.length === 0) return [];
    const secidsStr = secids.join(',');
    // fields: f12 code, f14 name, f2 price, f3 percent, f4 change, f15 high, f16 low, f17 open, f18 preClose, f6 amount, f5 volume, f8 turnoverRate, f9 peDynamic, f23 pb, f20 marketCap, f115 peTTM, f114 peStatic, f10 volumeRatio
    // fltt=2 forces float return for some endpoints to avoid x100 integer scaling issues
    const fields = 'f12,f14,f2,f3,f4,f15,f16,f17,f18,f6,f5,f8,f9,f23,f20,f115,f114,f10';
    const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?secids=${secidsStr}&fields=${fields}&fltt=2&invt=2`;

    try {
        const response = await fetch(url);
        const res = await response.json();
        if (res && res.data && res.data.diff) {
            // res.data.diff can be an array or object depending on endpoint version, usually object with index or array
            const list = Array.isArray(res.data.diff) ? res.data.diff : Object.values(res.data.diff);
            return list.map((item: any) => {
                return {
                    code: item.f12,
                    name: item.f14,
                    price: safeFloat(item.f2),
                    percent: safeFloat(item.f3),
                    change: safeFloat(item.f4),
                    high: safeFloat(item.f15),
                    low: safeFloat(item.f16),
                    open: safeFloat(item.f17),
                    preClose: safeFloat(item.f18),
                    amount: safeFloat(item.f6),
                    volume: safeFloat(item.f5),
                    turnoverRate: safeFloat(item.f8),
                    peDynamic: safeFloat(item.f9),
                    pb: safeFloat(item.f23),
                    marketCap: safeFloat(item.f20),
                    peTTM: safeFloat(item.f115),
                    peStatic: safeFloat(item.f114),
                    volumeRatio: safeFloat(item.f10),
                };
            });
        }
        return [];
    } catch (e) {
        console.error("Quote fetch failed", e);
        return [];
    }
};

// Get Intraday Chart Data (Time Sharing)
export const getIntradayChart = async (secid: string): Promise<ChartPoint[]> => {
    // f51: time, f53: price, f58: avg_price
    const fields = 'f51,f53,f58';
    // trends2 used for min chart
    const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secid}&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13&fields2=${fields}&iscr=0`;

    try {
        const response = await fetch(url);
        const res = await response.json();
        if (res && res.data && res.data.trends) {
            return res.data.trends.map((line: string) => {
                const [time, price, avg] = line.split(',');
                return {
                    time: time.substring(11, 16), // "2023-01-01 09:30" -> "09:30"
                    price: safeFloat(price),
                    avg: safeFloat(avg),
                };
            });
        }
        return [];
    } catch (e) {
        return [];
    }
};

// Get K-Line Data (Day/Week/Month)
export const getKLineChart = async (secid: string, period: number = 101): Promise<KLinePoint[]> => {
    // klt: 101=Day, 102=Week, 103=Month
    // f51: date, f52: open, f53: close, f54: high, f55: low, f56: volume
    const fields = 'f51,f52,f53,f54,f55,f56';
    // Use push2his for more reliable historical/kline data
    // Increased limit to 200 to allow calculation of MA60 (60-day moving average)
    const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secid}&fields1=f1,f2,f3,f4,f5,f6&fields2=${fields}&klt=${period}&fqt=1&end=20500101&lmt=200`;

    try {
        console.log(`Fetching KLine: ${url}`);
        const response = await fetch(url);
        const res = await response.json();

        if (res && res.data && res.data.klines) {
            return res.data.klines.map((line: string) => {
                const [date, open, close, high, low, volume] = line.split(',');
                return {
                    date: date,
                    open: safeFloat(open),
                    close: safeFloat(close),
                    high: safeFloat(high),
                    low: safeFloat(low),
                    volume: safeFloat(volume),
                };
            });
        }
        console.warn("KLine fetch returned no data structure", res);
        return [];
    } catch (e) {
        console.error("KLine fetch failed", e);
        return [];
    }
};
