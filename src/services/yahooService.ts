import { Stock } from '../types';

// Map Yahoo Quote to Stock interface
const mapYahooQuoteToStock = (q: any): Stock => {
    let market: Stock['market'] = 'US'; // Default to US
    if (q.symbol.endsWith('.KS')) market = 'KR';
    else if (q.symbol.endsWith('.TW')) market = 'TW';
    else if (q.symbol.endsWith('.HK')) market = 'HK';
    else if (q.symbol.endsWith('.T')) market = 'JP';
    else if (q.symbol.endsWith('.SS') || q.symbol.endsWith('.SZ')) market = 'CN';

    return {
        code: q.symbol,
        name: q.shortName || q.longName || q.symbol,
        secid: q.symbol, // Use symbol as secid for Yahoo stocks
        market: market,
        price: q.regularMarketPrice,
        change: q.regularMarketChange,
        percent: q.regularMarketChangePercent,
        high: q.regularMarketDayHigh,
        low: q.regularMarketDayLow,
        open: q.regularMarketOpen,
        preClose: q.regularMarketPreviousClose,
        volume: q.regularMarketVolume,
        amount: q.regularMarketPrice * q.regularMarketVolume, // Estimate amount
        marketCap: q.marketCap,
        peTTM: q.trailingPE,
        peDynamic: q.forwardPE,
        pb: q.priceToBook,
        // Yahoo specific fields can be added if needed, but Stock interface is strict
    };
};

export const fetchYahooStocks = async (codes: string[]): Promise<Stock[]> => {
    if (codes.length === 0) return [];

    return new Promise((resolve, reject) => {
        if (!chrome.runtime) {
            console.warn('Yahoo Finance service requires Chrome Extension environment');
            resolve([]);
            return;
        }

        chrome.runtime.sendMessage(
            { type: 'FETCH_YAHOO_QUOTES', symbols: codes },
            (response) => {
                if (chrome.runtime.lastError) {
                    console.error('Yahoo Service Error:', chrome.runtime.lastError);
                    resolve([]); // Fail gracefully
                    return;
                }

                if (response && response.success && response.data && response.data.quoteResponse && response.data.quoteResponse.result) {
                    const stocks = response.data.quoteResponse.result.map(mapYahooQuoteToStock);
                    resolve(stocks);
                } else {
                    console.error('Yahoo Service Failed:', response?.error);
                    resolve([]);
                }
            }
        );
    });
};

export const searchYahooStocks = async (query: string): Promise<Stock[]> => {
    if (!query) return [];

    return new Promise((resolve, reject) => {
        if (!chrome.runtime) {
            resolve([]);
            return;
        }

        chrome.runtime.sendMessage(
            { type: 'SEARCH_YAHOO', query },
            (response) => {
                if (chrome.runtime.lastError) {
                    console.error('Yahoo Search Error:', chrome.runtime.lastError);
                    resolve([]);
                    return;
                }

                if (response && response.success && response.data && response.data.quotes) {
                    const stocks = response.data.quotes
                        .filter((q: any) => q.quoteType === 'EQUITY' || q.quoteType === 'ETF' || q.quoteType === 'INDEX')
                        .map((q: any) => ({
                            code: q.symbol,
                            name: q.shortname || q.longname || q.symbol,
                            secid: q.symbol,
                            market: q.exchange,
                            type: 'stock',
                            // Add dummy price data or leave undefined
                            price: undefined,
                            percent: undefined
                        }));
                    resolve(stocks);
                } else {
                    resolve([]);
                }
            }
        );
    });
};

export const isYahooStock = (code: string): boolean => {
    // Check for Yahoo style suffixes: .KS (Korea), .TW (Taiwan), .T (Japan), etc.
    // We now want US stocks (pure alpha) to be handled by EastMoney, so we remove the /^[A-Z]+$/ check.
    return /\.(KS|TW|T|HK)$/.test(code);
};
