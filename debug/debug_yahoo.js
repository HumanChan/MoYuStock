const symbols = ['005930.KS', '2330.TW', 'AAPL'];
const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${symbols.join(',')}`;

console.log(`Fetching ${url}`);

fetch(url, {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
})
    .then(async res => {
        console.log(`Status: ${res.status} ${res.statusText}`);
        const text = await res.text();
        console.log(`Raw Response: ${text.substring(0, 500)}...`); // Print first 500 chars
        return JSON.parse(text);
    })
    .then(data => {
        if (data.quoteResponse && data.quoteResponse.result) {
            data.quoteResponse.result.forEach(quote => {
                console.log(`\n--- ${quote.symbol} (${quote.shortName}) ---`);
                console.log(`Price: ${quote.regularMarketPrice}`);
                console.log(`Change: ${quote.regularMarketChange}`);
                console.log(`Percent: ${quote.regularMarketChangePercent}%`);
                console.log(`High: ${quote.regularMarketDayHigh}`);
                console.log(`Low: ${quote.regularMarketDayLow}`);
                console.log(`Open: ${quote.regularMarketOpen}`);
                console.log(`PrevClose: ${quote.regularMarketPreviousClose}`);
                console.log(`Volume: ${quote.regularMarketVolume}`);
                console.log(`Amount (Turnover): Not directly available, usually Price * Volume`);
                console.log(`MarketCap: ${quote.marketCap}`);
                console.log(`PE (TTM): ${quote.trailingPE}`);
                console.log(`PE (Forward): ${quote.forwardPE}`);
                console.log(`PB: ${quote.priceToBook}`);
                console.log(`EPS (TTM): ${quote.epsTrailingTwelveMonths}`);
                // Check for other fields
                console.log("Raw Quote Keys:", Object.keys(quote).join(', '));
            });
        } else {
            console.log("No data found");
        }
    })
    .catch(err => console.error("Fetch error:", err));
