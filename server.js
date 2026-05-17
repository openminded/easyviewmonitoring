const express = require('express');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const dataFile = process.env.DATA_FILE_PATH 
    ? path.resolve(__dirname, process.env.DATA_FILE_PATH) 
    : path.join(__dirname, 'data.json');

// Read data
const readData = () => {
    if (!fs.existsSync(dataFile)) {
        return { settings: {}, cameras: [], users: [], chats: [], donations: [] };
    }
    const rawData = fs.readFileSync(dataFile);
    const data = JSON.parse(rawData);
    if (!data.users) data.users = [];
    if (!data.chats) data.chats = [];
    if (!data.donations) data.donations = [];
    if (!data.umkms) data.umkms = [];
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
        donations: data.donations
    });
});

app.post('/api/register', (req, res) => {
    const data = readData();
    const { name, phone, password } = req.body;
    if (data.users.find(u => u.phone === phone)) {
        return res.status(400).json({ error: "Nomor HP sudah terdaftar!" });
    }
    const newUser = { id: Date.now().toString(), name, phone, password, totalDonations: 0 };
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

// Endpoint untuk menerima notifikasi otomatis dari Trakteer (Webhook)
app.post('/api/webhook/trakteer', (req, res) => {
    try {
        const payload = req.body;
        console.log("Menerima Webhook Trakteer:", payload);

        // Ekstrak data dari Trakteer
        const userName = payload.supporter_name || 'Seseorang';
        const message = payload.supporter_message || 'Terima kasih dukungannya!';
        let amount = payload.price || 0;
        
        // Jika price kosong, coba hitung dari quantity
        if (!amount && payload.quantity) {
            amount = Number(payload.quantity) * 5000; 
        }

        const donationId = payload.transaction_id || payload.order_id || Date.now().toString();

        const data = readData();

        // Cek apakah sudah pernah diproses
        if (data.donations.find(d => d.id === donationId)) {
            return res.json({ success: true, message: 'Already processed' });
        }

        const donation = { 
            id: donationId, 
            userId: 'trakteer_' + Date.now().toString(), 
            userName: userName, 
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
            message: `Makasih ${userName} udah trakteer Rp ${Number(amount).toLocaleString('id-ID')}! "${message}"`, 
            timestamp: new Date().toISOString() 
        });

        // Masukkan ke Leaderboard (cari user atau buat baru)
        let user = data.users.find(u => u.name.toLowerCase() === userName.toLowerCase());
        if (!user) {
            user = { 
                id: 'trk_' + Date.now().toString(), 
                name: userName, 
                phone: 'Trakteer', 
                password: '-', 
                totalDonations: 0 
            };
            data.users.push(user);
        }
        user.totalDonations += Number(amount);
        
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

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`Access the monitoring app at: http://localhost:${PORT}`);
    console.log(`Access the admin panel at: http://localhost:${PORT}/admin.html`);
});
