import fetch from 'node-fetch';

// 1. Get Cookie
const getCookie = async () => {
    try {
        const res = await fetch('https://fc.yahoo.com', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            redirect: 'manual' // Don't follow redirects automatically to capture set-cookie
        });
        const cookie = res.headers.get('set-cookie');
        console.log("Cookie found:", !!cookie);
        return cookie;
    } catch (e) {
        console.error("Error getting cookie:", e);
        return null;
    }
};

// 2. Get Crumb
const getCrumb = async (cookie) => {
    try {
        const res = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Cookie': cookie
            }
        });
        const crumb = await res.text();
        console.log("Crumb:", crumb);
        return crumb;
    } catch (e) {
        console.error("Error getting crumb:", e);
        return null;
    }
};

// 3. Get Quote
const getQuote = async (cookie, crumb) => {
    const symbols = '005930.KS,2337.TW'; // Samsung, Macronix
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbols}&crumb=${crumb}`;
    console.log(`Fetching quotes for ${symbols}...`);

    try {
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Cookie': cookie
            }
        });

        if (!res.ok) {
            console.log(`Status: ${res.status} ${res.statusText}`);
            const text = await res.text();
            console.log("Response:", text.substring(0, 200));
            return;
        }

        const data = await res.json();
        if (data.quoteResponse && data.quoteResponse.result) {
            console.log("\n--- Results ---");
            data.quoteResponse.result.forEach(q => {
                console.log(`[${q.symbol}] ${q.shortName}`);
                console.log(`  Price: ${q.regularMarketPrice} ${q.currency}`);
                console.log(`  Change: ${q.regularMarketChange} (${q.regularMarketChangePercent}%)`);
                console.log(`  Volume: ${q.regularMarketVolume}`);
                console.log(`  Market: ${q.fullExchangeName}`);
                console.log("----------------");
            });
        } else {
            console.log("No data found in response");
        }
    } catch (e) {
        console.error("Error getting quote:", e);
    }
};

(async () => {
    // Try to get cookie from yahoo.com homepage if fc.yahoo.com fails or as alternative
    // But let's try the standard flow first.
    let cookie = await getCookie();

    // Fallback: sometimes we need to hit finance.yahoo.com to get the right cookies
    if (!cookie) {
        console.log("Retrying cookie fetch from finance.yahoo.com...");
        const res = await fetch('https://finance.yahoo.com', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });
        cookie = res.headers.get('set-cookie');
    }

    if (cookie) {
        const crumb = await getCrumb(cookie);
        if (crumb) {
            await getQuote(cookie, crumb);
        } else {
            console.log("Failed to get crumb");
        }
    } else {
        console.log("Failed to get cookie");
    }
})();
