const secid = '1.600519'; // Kweichow Moutai
// Request fields in a specific, non-sorted order: f58 (Avg), f53 (Price), f51 (Time)
const fields = 'f58,f53,f51';
const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secid}&fields1=f1,f2,f3,f4,f5&fields2=${fields}&iscr=0`;

console.log(`Fetching ${url}`);
console.log(`Requested Order: ${fields}`);

fetch(url)
    .then(res => res.json())
    .then(data => {
        if (data.data && data.data.trends) {
            const firstPoint = data.data.trends[0];
            console.log(`First Point: ${firstPoint}`);

            const parts = firstPoint.split(',');
            console.log(`Part 1: ${parts[0]}`);
            console.log(`Part 2: ${parts[1]}`);
            console.log(`Part 3: ${parts[2]}`);

            // Analysis
            if (parts[0].includes(':')) console.log("Part 1 looks like Time (f51)");
            else if (parts[2].includes(':')) console.log("Part 3 looks like Time (f51)");

        } else {
            console.log("No data found");
        }
    })
    .catch(err => console.error(err));
