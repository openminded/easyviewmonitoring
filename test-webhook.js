const fs = require('fs');
const path = require('path');
const http = require('http');

const PORT = 3100; // From .env
const WEBHOOK_TOKEN = "trhk-vKJiMI5u2UDvRCsQ1h03kyM5"; // From .env

// Helper to send HTTP requests
function sendPost(path, body, headers = {}) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body);
        const req = http.request({
            hostname: 'localhost',
            port: PORT,
            path: path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
                ...headers
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
        });
        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

async function runTests() {
    console.log("=== STARTING DONATION WEBHOOK MATCHING TESTS ===");
    
    // Read from data.json to find user with phone number "082288993664"
    const dataPath = path.resolve(__dirname, 'data.json');
    const rawData = fs.readFileSync(dataPath);
    const data = JSON.parse(rawData);
    const targetUser = data.users.find(u => u.phone === "082288993664");
    if (!targetUser) {
        console.error("User with phone number 082288993664 not found in data.json!");
        process.exit(1);
    }
    
    const testUser = { id: targetUser.id, name: targetUser.name };
    const mockAmount = 25000;
    const mockMessage = "Test Donation Message from Trakteer Webhook!";
    
    // Step 1: Simulate user clicking "Beri Dukungan"
    console.log(`\nStep 1: Simulating user '${testUser.name}' clicking 'Beri Dukungan'...`);
    try {
        const clickRes = await sendPost('/api/donate-click', {
            userId: testUser.id,
            userName: testUser.name
        });
        console.log(`Response status: ${clickRes.statusCode}`);
        console.log(`Response body: ${clickRes.body}`);
        if (clickRes.statusCode !== 200) {
            throw new Error(`Failed to register donation click: ${clickRes.body}`);
        }
    } catch (err) {
        console.error("Error in Step 1:", err.message);
        console.log("\n[!] IMPORTANT: Make sure the server is running on port " + PORT + " before running this test script (run: npm start).");
        process.exit(1);
    }
    
    // Step 2: Simulate Trakteer sending webhook request
    console.log(`\nStep 2: Simulating Trakteer sending webhook request for donation...`);
    const webhookPayload = {
        transaction_id: "test-tr-id-" + Date.now(),
        supporter_name: "Anonymous", // Different name entered on Trakteer
        supporter_message: mockMessage,
        price: mockAmount
    };
    
    try {
        const webhookRes = await sendPost('/api/webhook/trakteer', webhookPayload, {
            'X-Webhook-Token': WEBHOOK_TOKEN
        });
        console.log(`Response status: ${webhookRes.statusCode}`);
        console.log(`Response body: ${webhookRes.body}`);
        if (webhookRes.statusCode !== 200) {
            throw new Error(`Webhook failed: ${webhookRes.body}`);
        }
    } catch (err) {
        console.error("Error in Step 2:", err.message);
        process.exit(1);
    }

    // Step 3: Verify data.json contents
    console.log(`\nStep 3: Verifying data.json output...`);
    try {
        const dataPath = path.resolve(__dirname, 'data.json');
        const rawData = fs.readFileSync(dataPath);
        const data = JSON.parse(rawData);
        
        // Find the donation we just created
        const latestDonation = data.donations[data.donations.length - 1];
        console.log("Latest Donation in data.json:", JSON.stringify(latestDonation, null, 2));
        
        const isMatchedCorrectly = latestDonation.userId === testUser.id && latestDonation.userName === testUser.name;
        const isMessageCorrect = latestDonation.message === mockMessage;
        
        if (isMatchedCorrectly && isMessageCorrect) {
            console.log("\n✅ SUCCESS: Donation successfully mapped to the logged-in user ('" + testUser.name + "') and message correctly retrieved!");
        } else {
            console.log("\n❌ FAILED: Matched user or message does not match expectations.");
            if (!isMatchedCorrectly) {
                console.log(`Expected User ID: ${testUser.id}, Name: ${testUser.name}`);
                console.log(`Actual User ID: ${latestDonation.userId}, Name: ${latestDonation.userName}`);
            }
            if (!isMessageCorrect) {
                console.log(`Expected Message: "${mockMessage}"`);
                console.log(`Actual Message: "${latestDonation.message}"`);
            }
        }
    } catch (err) {
        console.error("Error in Step 3:", err.message);
        process.exit(1);
    }
}

runTests();
