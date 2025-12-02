import { Stock, ChartPoint, KLinePoint } from '../types';

// Safe float parser
const safeFloat = (v: any): number | undefined => {
    if (v === undefined || v === null || v === '-' || v === '') return undefined;
    const f = parseFloat(v);
    return isNaN(f) ? undefined : f;
};

// Helper to infer market from secid
export const getMarketFromSecid = (secid: string): 'CN' | 'HK' | 'US' | 'Other' => {
    const [type] = secid.split('.');
    if (['0', '1'].includes(type)) return 'CN';
    if (type === '116') return 'HK';
    if (['105', '106', '107'].includes(type)) return 'US';
    return 'CN'; // Default fallback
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
                if (!text) return { QuotationCodeTable: { Data: [] }, Type: t };
                const json = JSON.parse(text);
                return { ...json, Type: t };
            })
            .then(res => {
                const data = res?.QuotationCodeTable?.Data || [];
                return data.map((item: any) => ({ ...item, _searchType: res.Type }));
            })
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

            let market: 'CN' | 'HK' | 'US' | 'Other' = 'CN';
            const secidPrefix = secid.split('.')[0];

            if (['105', '106', '107'].includes(secidPrefix)) {
                market = 'US';
            } else if (secidPrefix === '116') {
                market = 'HK';
            } else if (item._searchType === 14) {
                market = 'CN';
            } else if (item._searchType === 31) {
                market = 'HK';
            } else if (item._searchType === 41) {
                market = 'US';
            }

            return {
                code: item.Code,
                name: item.Name,
                secid: secid,
                market: market,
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
    // f51: time, f53: price, f58: avg_price, f55: volume
    // NOTE: API returns fields sorted by ID, so order is f51, f53, f55, f58
    const fields = 'f51,f53,f58,f55';
    // trends2 used for min chart
    const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secid}&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13&fields2=${fields}&iscr=0`;

    try {
        const response = await fetch(url);
        const res = await response.json();
        if (res && res.data && res.data.trends) {
            return res.data.trends.map((line: string) => {
                // API returns sorted fields: f51(time), f53(price), f55(volume), f58(avg)
                const [time, price, volume, avg] = line.split(',');
                return {
                    time: time.substring(11, 16), // "2023-01-01 09:30" -> "09:30"
                    price: safeFloat(price) || 0,
                    avg: safeFloat(avg) || 0,
                    volume: safeFloat(volume) || 0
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
                    open: safeFloat(open) || 0,
                    close: safeFloat(close) || 0,
                    high: safeFloat(high) || 0,
                    low: safeFloat(low) || 0,
                    volume: safeFloat(volume) || 0,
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
