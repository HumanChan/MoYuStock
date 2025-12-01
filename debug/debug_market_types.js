
async function search(keyword, type) {
    const url = `https://searchapi.eastmoney.com/api/suggest/get?input=${encodeURIComponent(keyword)}&type=${type}`;
    try {
        const res = await fetch(url);
        const text = await res.text();
        const data = JSON.parse(text);
        return data.QuotationCodeTable.Data || [];
    } catch (e) {
        console.error(e);
        return [];
    }
}

async function run() {
    console.log("--- US Stock (AAPL) Type 41 ---");
    const us = await search('AAPL', 41);
    console.log(us[0]);

    console.log("\n--- HK Stock (00700) Type 31 ---");
    const hk = await search('00700', 31);
    console.log(hk[0]);

    console.log("\n--- A Share (600519) Type 14 ---");
    const cn = await search('600519', 14);
    console.log(cn[0]);
}

run();
