const secid = '1.603986'; // 兆易创新
// Requesting a wide range of fields to find the ones we need
// Common fields:
// f5: volume, f6: amount, f8: turnover rate, f9: pe dynamic?
// f20: market cap? f21: flow market cap?
// f115: pe ttm?
// Let's fetch f1-f200 roughly
const fields = Array.from({ length: 200 }, (_, i) => `f${i + 1}`).join(',');
const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?secids=${secid}&fields=${fields}&fltt=2&invt=2`;

console.log(`Fetching...`);

fetch(url)
    .then(res => res.json())
    .then(data => {
        if (data.data && data.data.diff) {
            const item = data.data.diff[0];
            console.log("Data:", JSON.stringify(item, null, 2));
        } else {
            console.log("No data found");
        }
    })
    .catch(err => console.error(err));
