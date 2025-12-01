const secid = '1.600519'; // Kweichow Moutai (Should have all data)
// Fetch a wide range of fields to find the correct ones
const fields = Array.from({ length: 300 }, (_, i) => `f${i + 1}`).join(',');
const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?secids=${secid}&fields=${fields}&fltt=2&invt=2`;

console.log(`Fetching ${url}`);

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
