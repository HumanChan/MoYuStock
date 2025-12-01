const secid = '1.600519'; // Kweichow Moutai
const fields = 'f51,f53,f57,f58,f55,f56';
const url = `https://push2.eastmoney.com/api/qt/stock/trends2/get?secid=${secid}&fields1=f1,f2,f3,f4,f5&fields2=${fields}&iscr=0`;

console.log(`Fetching ${url}`);

fetch(url)
    .then(res => res.json())
    .then(data => {
        if (data.data && data.data.trends) {
            console.log("Fields:", fields);
            console.log("First trend point:", data.data.trends[0]);
        } else {
            console.log("No data found");
        }
    })
    .catch(err => console.error(err));
