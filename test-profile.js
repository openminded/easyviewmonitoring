const fs = require('fs');
const path = require('path');
const http = require('http');

const PORT = 3100; // From .env

// Helper to send HTTP requests (GET and POST)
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
    console.log("=== STARTING USER PROFILE API TESTS ===");
    
    // We'll test using user '1001' ("Sultan Andalan")
    const testUserId = "1001";
    
    // Step 1: Fetch Profile
    console.log(`\nStep 1: Fetching profile of user ID '${testUserId}'...`);
    let originalProfile;
    try {
        const res = await sendRequest('GET', `/api/profile?userId=${testUserId}`);
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Response body:`, res.body);
        if (res.statusCode !== 200) {
            throw new Error(`Failed to fetch profile: ${JSON.stringify(res.body)}`);
        }
        originalProfile = res.body;
    } catch (err) {
        console.error("Error in Step 1:", err.message);
        console.log("\n[!] IMPORTANT: Make sure the server is running on port " + PORT + " before running this test script (run: npm start).");
        process.exit(1);
    }
    
    // Step 2: Update Profile
    console.log(`\nStep 2: Updating profile of user ID '${testUserId}'...`);
    const updatePayload = {
        userId: testUserId,
        name: "Sultan Hebat",
        phone: "081111-updated",
        password: "new-secure-password"
    };
    
    try {
        const res = await sendRequest('POST', '/api/profile/update', updatePayload);
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Response body:`, res.body);
        if (res.statusCode !== 200 || !res.body.success) {
            throw new Error(`Profile update failed: ${JSON.stringify(res.body)}`);
        }
    } catch (err) {
        console.error("Error in Step 2:", err.message);
        process.exit(1);
    }

    // Step 3: Fetch Profile again and verify changes
    console.log(`\nStep 3: Fetching profile again to verify updates...`);
    try {
        const res = await sendRequest('GET', `/api/profile?userId=${testUserId}`);
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Response body:`, res.body);
        
        const isUpdated = res.body.name === updatePayload.name && 
                          res.body.phone === updatePayload.phone && 
                          res.body.password === updatePayload.password;
                          
        if (isUpdated) {
            console.log("✅ Profile successfully updated!");
        } else {
            console.log("❌ Profile update mismatch!");
            process.exit(1);
        }
    } catch (err) {
        console.error("Error in Step 3:", err.message);
        process.exit(1);
    }

    // Step 4: Test phone number collision validation
    console.log(`\nStep 4: Testing phone number collision validation (using another registered user's phone)...`);
    // User 1002 has phone "082222"
    const duplicatePayload = {
        userId: testUserId,
        name: "Sultan Hebat",
        phone: "082222", // Should trigger error
        password: ""
    };
    
    try {
        const res = await sendRequest('POST', '/api/profile/update', duplicatePayload);
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Response body:`, res.body);
        if (res.statusCode === 400 && res.body.error) {
            console.log("✅ Collision check works correctly! (Returned 400 Bad Request with error message)");
        } else {
            console.log("❌ Collision check failed (Should have blocked the update and returned 400)");
            process.exit(1);
        }
    } catch (err) {
        console.error("Error in Step 4:", err.message);
        process.exit(1);
    }

    // Step 5: Reset profile data to original state
    console.log(`\nStep 5: Resetting user profile back to original values...`);
    try {
        const res = await sendRequest('POST', '/api/profile/update', {
            userId: testUserId,
            name: originalProfile.name,
            phone: originalProfile.phone,
            password: originalProfile.password
        });
        if (res.statusCode === 200 && res.body.success) {
            console.log("✅ Profile successfully restored to original state.");
        } else {
            console.log("❌ Failed to restore original profile values!");
        }
    } catch (err) {
        console.error("Error in Step 5:", err.message);
        process.exit(1);
    }
    
    console.log("\n=== ALL TESTS PASSED SUCCESSFULLY! ===");
}

runTests();
