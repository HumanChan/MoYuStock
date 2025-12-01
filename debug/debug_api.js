const secid = '1.603986'; // 兆易创新
// Requesting many fields to see what we get
const fields = 'f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11,f12,f13,f14,f15,f16,f17,f18,f19,f20,f43,f44,f45,f46,f57,f58,f60';
const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?secids=${secid}&fields=${fields}&fltt=2&invt=2`;

console.log(`Fetching ${url}`);

fetch(url)
    .then(res => res.json())
    .then(data => {
        console.log(JSON.stringify(data, null, 2));
    })
    .catch(err => console.error(err));
