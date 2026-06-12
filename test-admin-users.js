const fs = require('fs');
const path = require('path');
const http = require('http');

const PORT = 3100; // From .env

// Helper to send HTTP requests
function sendRequest(method, path, body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: PORT,
            path: path,
            method: method,
            headers: {}
        };
        
        let payload = '';
        if (body) {
            payload = JSON.stringify(body);
            options.headers['Content-Type'] = 'application/json';
            options.headers['Content-Length'] = Buffer.byteLength(payload);
        }
        
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body: JSON.parse(data || '{}') }));
        });
        req.on('error', reject);
        if (body) {
            req.write(payload);
        }
        req.end();
    });
}

async function runTests() {
    console.log("=== STARTING ADMIN USER LIST & LAST LOGIN TESTS ===");
    
    // Step 1: Register a new test user
    const randPhone = "0899" + Math.floor(100000 + Math.random() * 900000);
    console.log(`\nStep 1: Registering new test user with phone ${randPhone}...`);
    let testUser;
    try {
        const res = await sendRequest('POST', '/api/register', {
            name: "Test Admin List",
            phone: randPhone,
            password: "testpassword"
        });
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Response body:`, res.body);
        if (res.statusCode !== 200 || !res.body.success) {
            throw new Error(`Registration failed: ${JSON.stringify(res.body)}`);
        }
        testUser = res.body.user;
    } catch (err) {
        console.error("Error in Step 1:", err.message);
        console.log("\n[!] IMPORTANT: Make sure the server is running on port " + PORT + " before running this test script (run: npm start).");
        process.exit(1);
    }
    
    // Step 2: Simulate Login to update lastLogin
    console.log(`\nStep 2: Simulating login for user with phone ${randPhone} to update lastLogin...`);
    try {
        const res = await sendRequest('POST', '/api/login', {
            phone: randPhone,
            password: "testpassword"
        });
        console.log(`Response: ${res.statusCode}`);
        if (res.statusCode !== 200) {
            throw new Error(`Login failed`);
        }
    } catch (err) {
        console.error("Error in Step 2:", err.message);
        process.exit(1);
    }

    // Step 3: Fetch Admin Users List
    console.log(`\nStep 3: Fetching admin users list...`);
    try {
        const res = await sendRequest('GET', '/api/admin/users');
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Total users found: ${res.body.length}`);
        
        const matchedUser = res.body.find(u => u.id === testUser.id);
        if (matchedUser) {
            console.log("\nFound newly created user in list:");
            console.log(JSON.stringify(matchedUser, null, 2));
            
            const hasLastLogin = matchedUser.lastLogin !== null && matchedUser.lastLogin !== undefined;
            const isPasswordHidden = matchedUser.password === undefined;
            
            if (hasLastLogin && isPasswordHidden) {
                console.log("\n✅ SUCCESS: Admin User list fetched successfully, passwords are secure, and lastLogin was updated!");
            } else {
                console.log("\n❌ FAILED: lastLogin was missing or password field was exposed.");
            }
        } else {
            console.log("\n❌ FAILED: Newly registered user was not found in the admin users list.");
        }
    } catch (err) {
        console.error("Error in Step 3:", err.message);
        process.exit(1);
    }

    // Step 4: Clean up test user from data.json
    console.log(`\nStep 4: Cleaning up test user from database...`);
    try {
        const dataPath = path.resolve(__dirname, 'data.json');
        const rawData = fs.readFileSync(dataPath);
        const data = JSON.parse(rawData);
        
        const originalLength = data.users.length;
        data.users = data.users.filter(u => u.id !== testUser.id);
        
        if (data.users.length < originalLength) {
            fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
            console.log("✅ Successfully cleaned up database.");
        } else {
            console.log("❌ Test user not found during database cleanup.");
        }
    } catch (err) {
        console.error("Error in Step 4:", err.message);
    }
}

runTests();
