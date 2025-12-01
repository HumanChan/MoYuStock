// Yahoo Finance Manager
// Handles Crumb/Cookie management and data fetching

let yahooCrumb: string | null = null;
let yahooCookie: string | null = null;

// Helper to fetch with timeout
const fetchWithTimeout = async (url: string, options: RequestInit = {}, timeout = 5000) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        throw error;
    }
};

// 1. Get Crumb and Cookie
const refreshYahooSession = async () => {
    try {
        console.log('[Yahoo] Refreshing session...');
        // Step 1: Hit homepage to get cookies
        const homeRes = await fetch('https://fc.yahoo.com', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });

        // In Chrome Extension, cookies are automatically handled by the browser's cookie jar for the domain.
        // We just need to ensure the request is made so cookies are set.

        // Step 2: Get Crumb
        const crumbRes = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });

        if (!crumbRes.ok) {
            throw new Error(`Failed to get crumb: ${crumbRes.status}`);
        }

        const crumb = await crumbRes.text();
        if (crumb) {
            yahooCrumb = crumb;
            console.log('[Yahoo] Session refreshed. Crumb:', crumb);
            return true;
        }
    } catch (e) {
        console.error('[Yahoo] Session refresh failed:', e);
    }
    return false;
};

// 2. Fetch Quotes
const fetchYahooQuotes = async (symbols: string[]) => {
    if (!yahooCrumb) {
        await refreshYahooSession();
    }

    if (!yahooCrumb) {
        throw new Error('Failed to initialize Yahoo session');
    }

    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbols.join(',')}&crumb=${yahooCrumb}`;
    const res = await fetch(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
    });

    if (res.status === 401 || res.status === 403) {
        // Retry once if unauthorized
        console.log('[Yahoo] 401/403 encountered, retrying session...');
        await refreshYahooSession();
        const retryRes = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });
        return await retryRes.json();
    }

    return await res.json();
};

// 3. Search Stocks
const fetchYahooSearch = async (query: string) => {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0`;
    const res = await fetch(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
    });
    return await res.json();
};

// Message Listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'FETCH_YAHOO_QUOTES') {
        fetchYahooQuotes(request.symbols)
            .then(data => sendResponse({ success: true, data }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // Keep channel open
    }

    if (request.type === 'SEARCH_YAHOO') {
        fetchYahooSearch(request.query)
            .then(data => sendResponse({ success: true, data }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // Keep channel open
    }
});

console.log('[Background] Yahoo Finance Manager initialized');
