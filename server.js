const express = require('express');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/bahlil_idul_adha.png', (req, res) => {
    res.sendFile('C:\\Users\\zk\\.gemini\\antigravity-ide\\brain\\fa60e8f5-f2a5-4605-a755-edba8821742f\\bahlil_adha_desktop_1779874000226.png');
});

app.get('/prabowo_rocker.png', (req, res) => {
    res.sendFile('C:\\Users\\zk\\.gemini\\antigravity-ide\\brain\\fa60e8f5-f2a5-4605-a755-edba8821742f\\prabowo_rocker_desktop_1779874025689.png');
});

app.get('/bahlil_adha_desktop.png', (req, res) => {
    res.sendFile('C:\\Users\\zk\\.gemini\\antigravity-ide\\brain\\fa60e8f5-f2a5-4605-a755-edba8821742f\\bahlil_adha_desktop_1779874000226.png');
});

app.get('/bahlil_adha_mobile.png', (req, res) => {
    res.sendFile('C:\\Users\\zk\\.gemini\\antigravity-ide\\brain\\fa60e8f5-f2a5-4605-a755-edba8821742f\\bahlil_adha_mobile_1779873190580.png');
});

app.get('/prabowo_rocker_desktop.png', (req, res) => {
    res.sendFile('C:\\Users\\zk\\.gemini\\antigravity-ide\\brain\\fa60e8f5-f2a5-4605-a755-edba8821742f\\prabowo_rocker_desktop_1779874025689.png');
});

app.get('/prabowo_rocker_mobile.png', (req, res) => {
    res.sendFile('C:\\Users\\zk\\.gemini\\antigravity-ide\\brain\\fa60e8f5-f2a5-4605-a755-edba8821742f\\prabowo_rocker_mobile_1779873221400.png');
});


const dataFile = process.env.DATA_FILE_PATH 
    ? path.resolve(__dirname, process.env.DATA_FILE_PATH) 
    : path.join(__dirname, 'data.json');

// Read data
const readData = () => {
    if (!fs.existsSync(dataFile)) {
        return { settings: {}, cameras: [], users: [], chats: [], donations: [], pendingDonations: [], umkms: [], banners: [] };
    }
    const rawData = fs.readFileSync(dataFile);
    const data = JSON.parse(rawData);
    if (!data.users) data.users = [];
    if (!data.chats) data.chats = [];
    if (!data.donations) data.donations = [];
    if (!data.umkms) data.umkms = [];
    if (!data.banners) data.banners = [];
    if (!data.pendingDonations) data.pendingDonations = [];
    return data;
};

// Write data
const writeData = (data) => {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
};

// API Endpoints
app.get('/api/data', (req, res) => {
    const data = readData();
    // Don't send passwords to frontend
    const safeUsers = data.users.map(u => ({ id: u.id, name: u.name, totalDonations: u.totalDonations }));
    res.json({
        settings: data.settings,
        cameras: data.cameras,
        translations: data.translations,
        chats: data.chats.slice(-50), // Send last 50 chats
        leaderboard: safeUsers.sort((a, b) => b.totalDonations - a.totalDonations).slice(0, 10), // Top 10
        umkms: data.umkms,
        donations: data.donations,
        banners: data.banners || []
    });
});

app.post('/api/register', (req, res) => {
    const data = readData();
    if (data.settings && data.settings.hideRegistration) {
        return res.status(403).json({ error: "Pendaftaran pengguna baru sedang dinonaktifkan!" });
    }
    const { name, phone, password } = req.body;
    if (data.users.find(u => u.phone === phone)) {
        return res.status(400).json({ error: "Nomor HP sudah terdaftar!" });
    }
    const newUser = { id: Date.now().toString(), name, phone, password, totalDonations: 0, lastLogin: new Date().toISOString() };
    data.users.push(newUser);
    writeData(data);
    res.json({ success: true, user: { id: newUser.id, name: newUser.name } });
});

app.post('/api/login', (req, res) => {
    const data = readData();
    const { phone, password } = req.body;
    const user = data.users.find(u => u.phone === phone && u.password === password);
    if (!user) {
        return res.status(401).json({ error: "Nomor HP atau Password salah!" });
    }
    user.lastLogin = new Date().toISOString();
    writeData(data);
    res.json({ success: true, user: { id: user.id, name: user.name } });
});

app.post('/api/chat', (req, res) => {
    const data = readData();
    const { userId, userName, message } = req.body;
    const chat = { id: Date.now().toString(), userId, userName, message, timestamp: new Date().toISOString() };
    data.chats.push(chat);
    if (data.chats.length > 200) data.chats.shift(); // keep max 200
    writeData(data);
    res.json({ success: true });
});

app.post('/api/donate-click', (req, res) => {
    const data = readData();
    const { userId, userName } = req.body;
    if (!userId || !userName) {
        return res.status(400).json({ error: "Missing userId or userName" });
    }
    
    // Purge pending donations older than 15 minutes
    const now = Date.now();
    data.pendingDonations = data.pendingDonations.filter(p => now - p.timestamp < 15 * 60 * 1000);
    
    // Add new pending donation click
    data.pendingDonations.push({
        userId,
        userName,
        timestamp: now
    });
    
    writeData(data);
    res.json({ success: true });
});

app.get('/api/profile', (req, res) => {
    const data = readData();
    const { userId } = req.query;
    const user = data.users.find(u => u.id === userId);
    if (!user) {
        return res.status(404).json({ error: "Pengguna tidak ditemukan!" });
    }
    res.json({ id: user.id, name: user.name, phone: user.phone, password: user.password });
});

app.get('/api/admin/users', (req, res) => {
    const data = readData();
    const safeUsers = data.users.map(u => ({
        id: u.id,
        name: u.name,
        phone: u.phone,
        totalDonations: u.totalDonations || 0,
        lastLogin: u.lastLogin || null
    }));
    res.json(safeUsers);
});

app.post('/api/profile/update', (req, res) => {
    const data = readData();
    const { userId, name, phone, password } = req.body;
    
    if (!userId || !name || !phone) {
        return res.status(400).json({ error: "Data tidak lengkap!" });
    }
    
    const userIndex = data.users.findIndex(u => u.id === userId);
    if (userIndex === -1) {
        return res.status(404).json({ error: "Pengguna tidak ditemukan!" });
    }
    
    // Check if phone number is registered by another user
    const existingUser = data.users.find(u => u.phone === phone && u.id !== userId);
    if (existingUser) {
        return res.status(400).json({ error: "Nomor HP sudah terdaftar oleh pengguna lain!" });
    }
    
    // Update user info
    data.users[userIndex].name = name;
    data.users[userIndex].phone = phone;
    if (password && password.trim() !== '') {
        data.users[userIndex].password = password;
    }
    
    writeData(data);
    res.json({ success: true, user: { id: userId, name: name } });
});

app.post('/api/donate', (req, res) => {
    const data = readData();
    const { userId, userName, amount, message } = req.body;
    const donation = { id: Date.now().toString(), userId, userName, amount: Number(amount), message, timestamp: new Date().toISOString() };
    data.donations.push(donation);
    
    // Add fake system message for donation
    data.chats.push({ 
        id: Date.now().toString() + '_sys', 
        userId: 'system', 
        userName: '🌟 SYSTEM', 
        message: `${userName} baru saja berdonasi sebesar Rp ${Number(amount).toLocaleString('id-ID')}! "${message}"`, 
        timestamp: new Date().toISOString() 
    });

    // Update user total
    const user = data.users.find(u => u.id === userId);
    if (user) {
        user.totalDonations = (user.totalDonations || 0) + Number(amount);
    }
    
    writeData(data);
    res.json({ success: true });
});

// Middleware to read raw body if express.json/urlencoded didn't parse it
const rawBodyParser = (req, res, next) => {
    if (req.body && Object.keys(req.body).length > 0) {
        return next();
    }
    let data = '';
    req.on('data', chunk => {
        data += chunk;
    });
    req.on('end', () => {
        if (data) {
            try {
                req.body = JSON.parse(data);
            } catch (e) {
                try {
                    const params = new URLSearchParams(data);
                    const parsed = {};
                    for (const [key, value] of params.entries()) {
                        parsed[key] = value;
                    }
                    req.body = parsed;
                } catch (err) {
                    req.body = data;
                }
            }
        }
        next();
    });
};

// Endpoint untuk menerima notifikasi otomatis dari Trakteer (Webhook)
app.post('/api/webhook/trakteer', rawBodyParser, (req, res) => {
    try {
        let payload = req.body;
        console.log("Menerima Webhook Trakteer:", payload);

        // Simpan payload mentah ke file debug log
        try {
            const debugFile = path.join(__dirname, 'trakteer_webhook_debug.json');
            let logData = [];
            if (fs.existsSync(debugFile)) {
                logData = JSON.parse(fs.readFileSync(debugFile, 'utf8') || '[]');
            }
            logData.push({
                timestamp: new Date().toISOString(),
                headers: req.headers,
                body: req.body
            });
            if (logData.length > 20) logData.shift(); // Batasi 20 request terakhir
            fs.writeFileSync(debugFile, JSON.stringify(logData, null, 2));
        } catch (logErr) {
            console.error("Gagal menyimpan debug log Trakteer:", logErr);
        }

        // Verifikasi token keamanan (X-Webhook-Token)
        const expectedToken = process.env.TRAKTEER_WEBHOOK_TOKEN
            ? process.env.TRAKTEER_WEBHOOK_TOKEN.trim().replace(/^["']|["']$/g, '')
            : null;
        if (expectedToken) {
            const receivedToken = req.headers['x-webhook-token']
                ? req.headers['x-webhook-token'].trim().replace(/^["']|["']$/g, '')
                : null;
            if (receivedToken !== expectedToken) {
                console.warn("Permintaan Webhook Trakteer tidak sah. Expected:", expectedToken, "Received:", receivedToken);
                return res.status(401).json({ error: "Unauthorized: Invalid webhook token" });
            }
        }

        // 1. Jika body berupa string, parse ke JSON
        if (typeof payload === 'string') {
            try {
                payload = JSON.parse(payload);
            } catch (e) {
                // Abaikan jika bukan JSON
            }
        }

        // 2. Jika payload dibungkus dalam field 'payload'
        if (payload && payload.payload) {
            let innerPayload = payload.payload;
            if (typeof innerPayload === 'string') {
                try {
                    payload = JSON.parse(innerPayload);
                } catch (e) {
                    // Abaikan
                }
            } else if (typeof innerPayload === 'object' && innerPayload !== null) {
                payload = innerPayload;
            }
        }

        if (!payload || typeof payload !== 'object') {
            return res.status(400).json({ error: "Invalid payload format" });
        }

        // Ekstrak data dari Trakteer dengan fallback key lengkap
        const userName = payload.supporter_name || payload.name || 'Seseorang';
        const message = payload.supporter_message || payload.message || 'Terima kasih dukungannya!';
        
        let amount = payload.price || payload.amount || payload.net_amount || 0;
        
        // Jika price kosong, coba hitung dari quantity
        if (!amount && payload.quantity) {
            amount = Number(payload.quantity) * 5000; 
        }

        let donationId = payload.transaction_id || payload.tr_id || payload.order_id || payload.reference || Date.now().toString();

        // Agar webhook test dari Trakteer (yang ID-nya selalu sama "test-xxx") bisa dijalankan berulang kali
        if (typeof donationId === 'string' && donationId.startsWith('test-')) {
            donationId = donationId + '_' + Date.now();
        }

        const data = readData();

        // Cek apakah sudah pernah diproses
        if (data.donations.find(d => d.id === donationId)) {
            return res.json({ success: true, message: 'Already processed' });
        }

        // Cari pending donation click dalam 15 menit terakhir
        let finalUserId = 'trakteer_' + Date.now().toString();
        let finalUserName = userName;
        
        const now = Date.now();
        // Bersihkan data pending yang sudah kedaluwarsa (> 15 menit)
        data.pendingDonations = data.pendingDonations.filter(p => now - p.timestamp < 15 * 60 * 1000);
        
        if (data.pendingDonations.length > 0) {
            // Coba cari pending yang nama user-nya mirip (case-insensitive) dengan supporter_name dari Trakteer
            const cleanTrakteerName = String(userName).trim().toLowerCase();
            let matchedIndex = data.pendingDonations.findIndex(p => p.userName.trim().toLowerCase() === cleanTrakteerName);
            
            // Jika tidak ada yang mirip namanya, ambil klik paling lama (FIFO)
            if (matchedIndex === -1) {
                matchedIndex = 0;
            }
            
            const matchedPending = data.pendingDonations[matchedIndex];
            finalUserId = matchedPending.userId;
            finalUserName = matchedPending.userName;
            
            // Hapus dari daftar pending
            data.pendingDonations.splice(matchedIndex, 1);
        }

        const donation = { 
            id: donationId, 
            userId: finalUserId, 
            userName: finalUserName, 
            amount: Number(amount), 
            message: message, 
            timestamp: new Date().toISOString() 
        };
        data.donations.push(donation);
        
        // Tambahkan chat notifikasi
        data.chats.push({ 
            id: Date.now().toString() + '_trakteer', 
            userId: 'system', 
            userName: '🌟 Trakteer', 
            message: `Makasih ${finalUserName} udah trakteer Rp ${Number(amount).toLocaleString('id-ID')}! "${message}"`, 
            timestamp: new Date().toISOString() 
        });

        // Masukkan ke Leaderboard (cari user atau buat baru)
        const cleanUserName = String(finalUserName).trim();
        let user = data.users.find(u => u.id === finalUserId);
        if (!user) {
            user = data.users.find(u => u.name && u.name.trim().toLowerCase() === cleanUserName.toLowerCase());
        }
        if (!user) {
            user = { 
                id: finalUserId, 
                name: cleanUserName, 
                phone: 'Trakteer', 
                password: '-', 
                totalDonations: 0 
            };
            data.users.push(user);
        }
        user.totalDonations = (user.totalDonations || 0) + Number(amount);
        
        writeData(data);
        res.json({ success: true });
    } catch (error) {
        console.error("Error Trakteer Webhook:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

app.post('/api/settings', (req, res) => {
    const data = readData();
    data.settings = { ...data.settings, ...req.body };
    writeData(data);
    res.json({ success: true, settings: data.settings });
});

app.post('/api/cameras', (req, res) => {
    const data = readData();
    data.cameras = req.body; 
    writeData(data);
    res.json({ success: true });
});

app.post('/api/umkms', (req, res) => {
    const data = readData();
    data.umkms = req.body;
    writeData(data);
    res.json({ success: true });
});

app.post('/api/translations', (req, res) => {
    const data = readData();
    data.translations = req.body;
    writeData(data);
    res.json({ success: true });
});

app.post('/api/banners', (req, res) => {
    const data = readData();
    data.banners = req.body;
    writeData(data);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Access the monitoring app at: http://localhost:${PORT}`);
    console.log(`Access the admin panel at: http://localhost:${PORT}/admin.html`);
});
