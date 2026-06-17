# Panduan Replikasi Project CCTV Monitoring (Server & Client)

Dokumentasi ini menjelaskan langkah-langkah komprehensif untuk membangun ulang sistem pemantauan CCTV (Telaju Network Monitoring) dari awal, mulai dari penarikan stream CCTV di server (backend streaming) hingga pemasangan antarmuka web (client dashboard).

## Arsitektur Sistem

```
┌─────────────┐     RTSP      ┌──────────────┐     RTMP       ┌──────────────┐     WebRTC     ┌──────────────┐
│  DVR / NVR  │ ────────────► │   FFmpeg      │ ─────────────► │  MediaMTX    │ ─────────────► │   Browser    │
│ (Sumber     │               │  (Docker)     │               │  (Docker)    │               │  (Web App)   │
│  CCTV)      │               │ 1 per kamera  │               │  1 server    │               │              │
└─────────────┘               └──────────────┘               └──────────────┘               └──────────────┘
```

1. **DVR/NVR (Sumber CCTV):** Menghasilkan stream RTSP mentah (biasanya berformat H.265 atau H.264).
2. **FFmpeg (via Docker):** Berjalan di latar belakang server untuk menarik (pull) stream RTSP dari DVR, melakukan penyesuaian stabilitas (transcode/copy), dan mendorongnya (push) ke server MediaMTX secara terus menerus (24/7).
3. **MediaMTX (Server Streaming):** Menerima stream RTMP dari FFmpeg dan secara otomatis mengubahnya menjadi format WebRTC atau HLS yang ringan dan bisa diputar langsung di browser web tanpa plugin tambahan.
4. **Web Client (Node.js/Express):** Aplikasi ini menyediakan antarmuka (dashboard) untuk pengguna menonton CCTV, berinteraksi di live chat, berdonasi, serta menyediakan panel admin (GUI) untuk mengonfigurasi URL setiap kamera.

---

## Quick Start (Deploy Cepat)

Bagi yang ingin langsung deploy tanpa membaca detail, cukup jalankan 3 perintah ini di server:

```bash
# 1. Install dependencies web app
cd /path/to/easyviewmonitoring
npm install

# 2. Deploy streaming (interaktif — akan ditanya konfigurasi DVR & jumlah kamera)
bash scripts/deploy-streaming.sh

# 3. Jalankan web app
pm2 start server.js --name "cctv-web-client"
```

Script `deploy-streaming.sh` akan secara **interaktif** menanyakan:
- IP, username, & password DVR Anda
- Format RTSP sesuai merk DVR (Generic/Dahua/Hikvision/Custom)
- **Berapa jumlah kamera** yang ingin di-deploy
- Nama stream untuk setiap kamera

Lalu script secara otomatis membuat semua container Docker yang diperlukan.

---

## Tahap 1: Persyaratan Sistem

### Server
- **OS:** Ubuntu 20.04+ (atau distro Linux lainnya)
- **Docker:** Wajib terinstall (`sudo apt install docker.io`)
- **Node.js:** Versi 16+ (`sudo apt install nodejs npm` atau via NVM)
- **Jaringan:** Server harus satu jaringan dengan DVR/NVR, atau bisa mengakses RTSP DVR

### Port yang Harus Terbuka (Firewall)
```bash
sudo ufw allow 1935/tcp    # RTMP (FFmpeg → MediaMTX)
sudo ufw allow 8889/tcp    # WebRTC (Browser → MediaMTX)
sudo ufw allow 8888/tcp    # HLS (Browser → MediaMTX)
sudo ufw allow 3000/tcp    # Web App Node.js
```

---

## Tahap 2: Deploy Server Streaming (Otomatis & Interaktif)

### Cara 1: Setup Interaktif (Recommended untuk Server Baru)

```bash
bash scripts/deploy-streaming.sh
```

Jika file `.env.streaming` belum ada, script akan otomatis masuk ke **mode setup interaktif**:

```
═══ Setup Konfigurasi Streaming ═══

── DVR / NVR ──
  IP Address DVR [192.168.1.253]: 192.168.1.100
  Port RTSP DVR [554]: 554
  Username DVR [admin]: admin
  Password DVR: ********

── Format RTSP ──
  1) Generic  2) Dahua  3) Hikvision  4) Custom
  Pilihan [1]: 2

── Kamera ──
  Berapa jumlah kamera? [4]: 6

  Kamera 1 - Channel DVR [1]: 1
  Kamera 1 - Nama Stream [cam1]: cam1
  Kamera 2 - Channel DVR [2]: 2
  Kamera 2 - Nama Stream [cam2]: cam2
  ... (otomatis sebanyak jumlah yang dimasukkan)

Lanjutkan deploy? (y/n) [y]: y

─── Step 1: MediaMTX Server ───
  [OK] cctv-server-v2 berhasil berjalan!

─── Step 2: FFmpeg Stream Cameras ───
  [CAM 1] cam1 → [OK] Berhasil berjalan!
  [CAM 2] cam2 → [OK] Berhasil berjalan!
  ... dst

Deployment selesai! 🎉
```

Setelah setup, konfigurasi otomatis disimpan ke file `.env.streaming` sehingga deploy berikutnya tidak perlu menjawab pertanyaan lagi.

### Cara 2: Deploy Ulang (Force)
```bash
bash scripts/deploy-streaming.sh --force
```
Menghapus semua container lama dan membuat ulang dari awal.

### Cara 3: Setup Ulang Konfigurasi
```bash
bash scripts/deploy-streaming.sh --setup
```
Memaksa masuk ke mode setup interaktif meskipun `.env.streaming` sudah ada.

---

## Tahap 3: Deploy Web Client (Aplikasi Node.js)

### 1. Instalasi
```bash
# Upload folder source code ke server
cd /www/wwwroot/home.telaju.com/  # atau path Anda
npm install
```

### 2. Konfigurasi Environment
```bash
cp .env.example .env
nano .env
```
```env
PORT=3000
DATA_FILE_PATH=data.json
```

### 3. Jalankan Aplikasi

**Via aaPanel (Recommended):**
- Buka aaPanel → Website → Nodejs Project → Add Nodejs Project
- Pilih folder project, pilih `server.js` sebagai entry point

**Via PM2 (Manual):**
```bash
sudo npm install -g pm2
pm2 start server.js --name "cctv-web-client"
pm2 save
pm2 startup  # Agar otomatis start saat server reboot
```

---

## Tahap 4: Konfigurasi via Admin Panel

1. Buka browser: `http://[IP_SERVER]:3000/admin.html`
2. Masukkan Admin Access Code (lihat `adminAccessCode` di `data.json`)
3. Pada bagian **Global Settings**, atur Base Stream URL:

| Field | Nilai | Keterangan |
|---|---|---|
| Base Stream URL (Local) | `http://192.168.x.x:8889/` | IP Lokal server MediaMTX |
| Base Stream URL (Public) | `https://stream.domain.com/` | Untuk akses dari internet |
| Base Stream URL (VPN) | `http://10.8.0.x:8889/` | Untuk akses via VPN |

4. Pada bagian **Cameras Configuration**:
   - **Stream CID:** Isi dengan nama stream yang sama dengan di `.env.streaming` (misal: `cam1`)
   - Sistem otomatis menggabungkan: `Base URL + CID` → `http://192.168.x.x:8889/cam1`
5. Klik **Save Settings** dan **Save Cameras**

---

## Tahap 5: Manajemen Harian

Script `manage-streams.sh` menyediakan perintah untuk operasi sehari-hari:

| Perintah | Fungsi |
|---|---|
| `bash scripts/manage-streams.sh status` | Lihat status semua container |
| `bash scripts/manage-streams.sh restart` | Restart semua stream |
| `bash scripts/manage-streams.sh stop` | Hentikan semua stream |
| `bash scripts/manage-streams.sh start` | Jalankan semua stream |
| `bash scripts/manage-streams.sh logs cam1` | Lihat log kamera tertentu |
| `bash scripts/manage-streams.sh logs mediamtx` | Lihat log MediaMTX |
| `bash scripts/manage-streams.sh cleanup` | Hapus semua container (hati-hati!) |
| `bash scripts/manage-streams.sh info` | Tampilkan konfigurasi saat ini |

---

## Tahap 6: Auto-Recovery (Watchdog)

Pasang watchdog agar stream otomatis pulih saat jaringan gangguan atau container crash:

```bash
crontab -e
```

Tambahkan baris ini:
```
* * * * * /bin/bash /www/wwwroot/home.telaju.com/scripts/watchdog-streaming.sh >> /var/log/cctv-watchdog.log 2>&1
```

> [!NOTE]
> Watchdog berjalan setiap menit dan otomatis:
> - Mendeteksi jaringan yang baru pulih → restart semua container
> - Mendeteksi container yang mati/crash → restart otomatis

---

## Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| "Stream not found" | FFmpeg container belum jalan | `bash scripts/manage-streams.sh status` lalu `bash scripts/deploy-streaming.sh` |
| "502 Bad Gateway" (Cloudflare) | MediaMTX mati/crash | `docker logs cctv-server-v2` lalu `bash scripts/manage-streams.sh restart` |
| MediaMTX crash loop (Restarting) | `sourceOnDemand` di config | **JANGAN** tambahkan `sourceOnDemand` di mode publisher! |
| 2 MediaMTX tidak bisa jalan bareng | Port bentrok (8889, 1935) | Hanya boleh 1 MediaMTX per server dengan `--network host` |
| FFmpeg crash: "Unrecognized option 'stimeout'" | FFmpeg 8.0 menghapus opsi lama | Gunakan `-timeout` (script sudah otomatis) |
| Video loading terus / buffering | FFmpeg macet atau DVR lambat | `docker restart stream-cam1` atau restart DVR |
| "Connection Refused" (lokal) | Port 8889 tidak terbuka | `sudo ufw allow 8889/tcp` |
| Kamera mati-hidup bergantian | FFmpeg timeout / jaringan tidak stabil | Pasang watchdog (Tahap 6) |
| Login/Daftar tidak bisa di web | Permission `data.json` | `chown www:www data.json` di server |
| Tombol tidak merespon di web | JavaScript error / cache browser | Buka via Incognito atau hard refresh (Ctrl+Shift+R) |

---

## Struktur File Project

```
easyviewmonitoring/
├── .env.example                    # Template konfigurasi web app
├── .env                            # Konfigurasi web app aktif (JANGAN COMMIT)
├── .env.streaming.example          # Template konfigurasi streaming (DI-COMMIT)
├── .env.streaming                  # Konfigurasi streaming aktif (JANGAN COMMIT)
├── .gitignore                      # Daftar file yang tidak di-commit
├── server.js                       # Server Node.js (web app)
├── data.json                       # Database (users, cameras, settings)
├── mediamtx.yml                    # Referensi konfigurasi MediaMTX
├── package.json                    # Dependencies Node.js
├── README_CCTV_DEPLOYMENT.md       # Dokumentasi ini
├── public/
│   ├── index.html                  # Halaman utama CCTV monitoring
│   └── admin.html                  # Panel admin
└── scripts/
    ├── deploy-streaming.sh         # Deploy otomatis (interaktif)
    ├── manage-streams.sh           # Manajemen container harian
    └── watchdog-streaming.sh       # Auto-recovery (crontab)
```

> [!CAUTION]
> **JANGAN COMMIT** file berikut ke Git (berisi kredensial):
> - `.env.streaming` — kredensial DVR
> - `.env` — konfigurasi server
> - `data.json` — data pengguna & password

---

## Catatan Penting

> [!WARNING]
> **FFmpeg 8.0+ Compatibility:**
> Opsi `-stimeout` sudah **DIHAPUS** di FFmpeg 8.0 (Docker image `jrottenberg/ffmpeg:latest`).
> Gunakan `-timeout` sebagai pengganti. Script `deploy-streaming.sh` sudah menangani ini secara otomatis.

> [!WARNING]
> **MediaMTX sourceOnDemand:**
> **JANGAN** tambahkan `sourceOnDemand: yes` di `mediamtx.yml` jika menggunakan mode Publisher (FFmpeg push).
> Ini akan menyebabkan MediaMTX **CRASH** pada versi terbaru!

> [!TIP]
> **Deploy ke Server Baru:**
> Cukup clone/copy project ini ke server baru, lalu jalankan:
> ```bash
> npm install
> bash scripts/deploy-streaming.sh
> pm2 start server.js --name "cctv-web-client"
> ```
> Script akan interaktif menanyakan semua konfigurasi yang diperlukan.
