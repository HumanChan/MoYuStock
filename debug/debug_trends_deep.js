const secid = '1.600519'; // Kweichow Moutai
// Requesting potential fields: f53 (price), f57, f58
const fields = 'f51,f53,f57,f58';
const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secid}&fields1=f1,f2,f3,f4,f5&fields2=${fields}&iscr=0`;

console.log(`Fetching ${url}`);

fetch(url)
    .then(res => res.json())
    .then(data => {
        if (data.data && data.data.trends) {
            const trends = data.data.trends;
            console.log(`Total points: ${trends.length}`);

            // Check first point
            console.log("Point 0:", trends[0]);

            // Check middle point
            const mid = Math.floor(trends.length / 2);
            if (mid > 0) console.log(`Point ${mid}:`, trends[mid]);

            // Check last point
            const last = trends.length - 1;
            if (last > 0) console.log(`Point ${last}:`, trends[last]);
        } else {
            console.log("No data found");
        }
    })
    .catch(err => console.error(err));
