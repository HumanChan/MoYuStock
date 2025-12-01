const secids = ['1.600519', '1.000001', '1.510300']; // Moutai, Index, ETF
const fields = 'f12,f14,f9,f23,f20,f115,f114,f10,f5,f8';
const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?secids=${secids.join(',')}&fields=${fields}&fltt=2&invt=2`;

console.log(`Fetching...`);

fetch(url)
    .then(res => res.json())
    .then(data => {
        if (data.data && data.data.diff) {
            const list = Array.isArray(data.data.diff) ? data.data.diff : Object.values(data.data.diff);
            list.forEach(item => {
                console.log(`\nName: ${item.f14} (${item.f12})`);
                console.log(`PE Dyn (f9): ${item.f9}`);
                console.log(`PE Static (f114): ${item.f114}`);
                console.log(`PE TTM (f115): ${item.f115}`);
                console.log(`PB (f23): ${item.f23}`);
                console.log(`Mkt Cap (f20): ${item.f20}`);
                console.log(`Vol Ratio (f10): ${item.f10}`);
                console.log(`Turnover (f8): ${item.f8}`);
            });
        } else {
            console.log("No data found");
        }
    })
    .catch(err => console.error(err));
