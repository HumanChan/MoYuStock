
import { searchStocks } from './src/services/eastMoneyService';

// Mock fetch for node environment if needed, or run with ts-node/vite-node
// Assuming we run this in a way that supports fetch (Node 18+)

async function testSearch() {
    console.log("Searching for AAPL...");
    try {
        const results = await searchStocks('AAPL');
        console.log("Results for AAPL:", JSON.stringify(results, null, 2));

        const apple = results.find(r => r.code === 'AAPL' || r.name.includes('Apple'));
        if (apple) {
            console.log("Found Apple:", apple);
            if (apple.market === 'US' && apple.secid.includes('.')) {
                console.log("SUCCESS: US Stock found with correct format.");
            } else {
                console.error("FAILURE: US Stock found but format is unexpected.");
            }
        } else {
            console.error("FAILURE: AAPL not found.");
        }
    } catch (e) {
        console.error("Error:", e);
    }
}

testSearch();
