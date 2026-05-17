const fs = require('fs');
const data = JSON.parse(fs.readFileSync('./data.json'));

data.umkms = [
    {
      "id": "u1",
      "name": "🍜 Bakso Urat Pak Kumis",
      "category": "Makanan Berat",
      "price": "Mulai Rp 15.000",
      "phone": "6281234567890",
      "menu": "Bakso Urat, Mie Ayam, Es Teh, Es Jeruk",
      "image": "https://images.unsplash.com/photo-1599814407338-78ea0b5a3e14?q=80&w=300&auto=format&fit=crop"
    },
    {
      "id": "u2",
      "name": "🍢 Sate Ayam Cak Lontong",
      "category": "Makanan Malam",
      "price": "Mulai Rp 20.000 / 10 Tusuk",
      "phone": "6281234567891",
      "menu": "Sate Ayam, Sate Kambing, Lontong",
      "image": "https://images.unsplash.com/photo-1615486511484-92e172fc34ea?q=80&w=300&auto=format&fit=crop"
    },
    {
      "id": "u3",
      "name": "☕ Warkop Berkah Makmur",
      "category": "Minuman & Nongkrong",
      "price": "Mulai Rp 5.000",
      "phone": "6281234567892",
      "menu": "Kopi Hitam, Kopi Susu, Indomie Telor",
      "image": "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?q=80&w=300&auto=format&fit=crop"
    },
    {
      "id": "u4",
      "name": "🥞 Martabak Manis Bangka",
      "category": "Cemilan Malam",
      "price": "Mulai Rp 25.000",
      "phone": "6281234567893",
      "menu": "Martabak Keju, Coklat Kacang, Telur",
      "image": "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?q=80&w=300&auto=format&fit=crop"
    },
    {
      "id": "u5",
      "name": "🍚 Nasi Goreng Gila Mpok Ati",
      "category": "Makanan Malam",
      "price": "Mulai Rp 18.000",
      "phone": "6281234567894",
      "menu": "Nasi Goreng Spesial, Kwetiau, Ayam Goreng",
      "image": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?q=80&w=300&auto=format&fit=crop"
    },
    {
      "id": "u6",
      "name": "🥤 Jus Buah Segar Berkah",
      "category": "Minuman",
      "price": "Mulai Rp 10.000",
      "phone": "6281234567895",
      "menu": "Jus Alpukat, Mangga, Jeruk, Sop Buah",
      "image": "https://images.unsplash.com/photo-1600271886742-f049cd451bba?q=80&w=300&auto=format&fit=crop"
    }
];

// Add more users
const newUsers = [
    { id: "1005", name: "Ibu Kades", phone: "085555", password: "123", totalDonations: 800000 },
    { id: "1006", name: "Warga Komplek A", phone: "086666", password: "123", totalDonations: 300000 },
    { id: "1007", name: "Joko Satpam", phone: "087777", password: "123", totalDonations: 150000 },
    { id: "1008", name: "Anonim Dermawan", phone: "088888", password: "123", totalDonations: 2500000 },
];
data.users.push(...newUsers);

// Add more chats
const newChats = [
    { id: "msg_sys2", userId: "system", userName: "🌟 SYSTEM", message: "Anonim Dermawan baru saja berdonasi sebesar Rp 2.500.000! \"Untuk pemasangan lampu jalan!\"", timestamp: new Date(Date.now() - 3600000).toISOString() },
    { id: "msg4", userId: "1005", userName: "Ibu Kades", message: "Wah alhamdulillah, terima kasih banyak donatur!", timestamp: new Date(Date.now() - 3500000).toISOString() },
    { id: "msg5", userId: "1008", userName: "Anonim Dermawan", message: "Sama-sama bu, semoga bermanfaat untuk warga.", timestamp: new Date(Date.now() - 3400000).toISOString() },
    { id: "msg6", userId: "1006", userName: "Warga Komplek A", message: "Ada yang tau tukang sampah besok datang jam berapa?", timestamp: new Date(Date.now() - 3300000).toISOString() },
    { id: "msg7", userId: "1007", userName: "Joko Satpam", message: "Tukang sampah jadwalnya pagi pak, sekitar jam 8.", timestamp: new Date(Date.now() - 3200000).toISOString() },
    { id: "msg8", userId: "1001", userName: "Sultan Andalan", message: "Jangan lupa nanti malam ronda gilirannya sapa?", timestamp: new Date(Date.now() - 3100000).toISOString() },
    { id: "msg_sys3", userId: "system", userName: "🌟 SYSTEM", message: "Ibu Kades baru saja berdonasi sebesar Rp 800.000! \"Kas desa bulan ini\"", timestamp: new Date(Date.now() - 3000000).toISOString() },
];
data.chats.push(...newChats);

// Add more donations
const newDonations = [
    { id: "don5", userId: "1008", userName: "Anonim Dermawan", amount: 2500000, message: "Untuk pemasangan lampu jalan!", timestamp: new Date(Date.now() - 3600000).toISOString() },
    { id: "don6", userId: "1005", userName: "Ibu Kades", amount: 800000, message: "Kas desa bulan ini", timestamp: new Date(Date.now() - 3000000).toISOString() },
    { id: "don7", userId: "1006", userName: "Warga Komplek A", amount: 300000, message: "Patungan beli sapu dan cangkul", timestamp: new Date(Date.now() - 2500000).toISOString() },
    { id: "don8", userId: "1007", userName: "Joko Satpam", amount: 150000, message: "Beli kopi untuk ronda", timestamp: new Date(Date.now() - 2000000).toISOString() },
];
data.donations.push(...newDonations);

fs.writeFileSync('./data.json', JSON.stringify(data, null, 2));
console.log("Data seeded!");
