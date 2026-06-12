# Panduan Replikasi Project CCTV Monitoring (Server & Client)

Dokumentasi ini menjelaskan langkah-langkah komprehensif untuk membangun ulang sistem pemantauan CCTV (Telaju Network Monitoring) dari awal, mulai dari penarikan stream CCTV di server (backend streaming) hingga pemasangan antarmuka web (client dashboard).

## Arsitektur Sistem

Untuk memastikan tayangan stabil dan tidak membebani PC klien, sistem ini menggunakan arsitektur berikut:

1. **DVR/NVR (Sumber CCTV):** Menghasilkan stream RTSP mentah (biasanya berformat H.265 atau H.264).
2. **FFmpeg (via Docker):** Berjalan di latar belakang server untuk menarik (pull) stream RTSP dari DVR, melakukan penyesuaian stabilitas (transcode/copy), dan mendorongnya (push) ke server MediaMTX secara terus menerus (24/7).
3. **MediaMTX (Server Streaming):** Menerima stream RTMP dari FFmpeg dan secara otomatis mengubahnya menjadi format WebRTC atau HLS yang ringan dan bisa diputar langsung di browser web tanpa plugin tambahan.
4. **Web Client (Node.js/Express):** Aplikasi ini menyediakan antarmuka (dashboard) untuk pengguna menonton CCTV, berinteraksi di live chat, berdonasi, serta menyediakan panel admin (GUI) untuk mengonfigurasi URL setiap kamera.

---

## Tahap 1: Persiapan Server Streaming (Ubuntu Server)

Di tahap ini, kita menyiapkan engine pemrosesan video yang berjalan di server Ubuntu Anda (biasanya diletakkan satu jaringan dengan DVR).

### 1. Install & Jalankan MediaMTX
MediaMTX berfungsi sebagai jembatan pengubah protokol dari RTMP menjadi WebRTC/HLS.

1. Download versi terbaru dari [repositori resmi MediaMTX GitHub](https://github.com/bluenviron/mediamtx/releases).
2. Ekstrak file dan jalankan binary `mediamtx` (disarankan dibuatkan service `systemd` agar otomatis menyala saat server reboot).
3. **Penting:** Pastikan port berikut terbuka di Firewall (UFW) atau MikroTik Anda:
   - `1935` (Protokol RTMP - Digunakan untuk menerima video masuk dari FFmpeg)
   - `8888` / `8889` (WebRTC/HLS API - Digunakan oleh web client untuk menonton video)

### 2. Konfigurasi FFmpeg (Menggunakan Docker)
Kita menggunakan FFmpeg di dalam Docker agar rapi dan tidak mengotori sistem utama. Tugasnya menarik RTSP dan "melemparnya" ke MediaMTX.

- Pastikan Docker sudah terinstall: `sudo apt install docker.io`
- Buat satu container untuk setiap kamera. Contoh perintah untuk **Kamera 1**:

```bash
docker run -d --network host --name stream-cam1 --restart unless-stopped jrottenberg/ffmpeg \
  -stimeout 10000000 \
  -rtsp_transport udp \
  -thread_queue_size 1024 \
  -i "rtsp://[USER_DVR]:[PASS_DVR]@[IP_DVR]:554/user=[USER]&password=[PASS]&channel=1&stream=1.sdp" \
  -an \
  -c:v libx264 -preset ultrafast -pix_fmt yuv420p -r 25 -g 50 \
  -f flv "rtmp://127.0.0.1:1935/live/cam1"
```

> [!NOTE] 
> Pada perintah di atas, sesuaikan link `-i` dengan format RTSP DVR Anda. Bagian akhir URL `-f flv "rtmp://127.0.0.1:1935/live/cam1"` menandakan bahwa stream ini diberi ID (Path) bernama `live/cam1`. ID ini harus diingat untuk dikonfigurasi di Web Client nanti.

---

## Tahap 2: Persiapan Web Client (Aplikasi Node.js)

Tahap ini adalah memasang aplikasi dashboard (kode sumber yang saat ini sedang kita kembangkan). Aplikasi ini bisa diinstal di server yang sama dengan MediaMTX, ataupun di server Cloud terpisah.

### 1. Persyaratan Sistem
- Node.js (direkomendasikan versi 16 ke atas)
- NPM (Node Package Manager)

### 2. Instalasi Aplikasi
1. Upload folder source code project ini ke server Anda.
2. Buka terminal, masuk ke folder project tersebut, dan install semua library:
   ```bash
   npm install
   ```
3. (Opsional) Jika ingin mengubah port atau letak database, buat file `.env` di folder root:
   ```env
   PORT=3000
   DATA_FILE_PATH=data.json
   ```
4. Jalankan aplikasi menggunakan PM2 agar web terus hidup meskipun terminal ditutup:
   ```bash
   sudo npm install -g pm2
   pm2 start server.js --name "cctv-web-client"
   pm2 save
   ```

---

## Tahap 3: Konfigurasi via Admin Panel

Setelah aplikasi Node.js berjalan, Anda harus menghubungkannya ke MediaMTX agar video bisa muncul di layar.

1. Buka browser dan akses URL Admin Web Client: `http://[IP_SERVER_NODEJS]:3000/admin.html`
2. Masukkan Admin Access Code (Default: `admin` atau sesuai settingan `adminAccessCode` di `data.json`).
3. Pada bagian **Global Settings**, atur Base Stream URL yang mengarah ke IP Server MediaMTX Anda. Karena kita sudah mensupport multi-environment, isilah:
   - **Base Stream URL (Local):** `http://192.168.x.x:8889/` *(Gunakan IP Lokal server MediaMTX)*
   - **Base Stream URL (Public):** `http://IP_PUBLIK_ATAU_DOMAIN:8889/` *(Jika diakses dari internet)*
   - **Base Stream URL (VPN):** `http://10.8.0.x:8889/` *(Jika menggunakan jaringan VPN)*
4. Gulir ke bawah pada bagian **Cameras Configuration**.
   - Tambahkan Kamera Baru.
   - **Camera Name:** Bebas (misalnya: CAM 1 - PARKIR)
   - **Stream ID:** Isi dengan path ID yang kita buat di FFmpeg tadi, yaitu `live/cam1`.
   *(Sistem web akan secara otomatis menggabungkan Base URL dan Stream ID menjadi `http://192.168.x.x:8889/live/cam1` saat diputar).*
5. Klik tombol **Save Settings** dan **Save Cameras**.

---

## Tahap 4: Pengujian & Troubleshooting (Testing)

1. Buka halaman utama aplikasi pemantau: `http://[IP_SERVER_NODEJS]:3000/`
2. Masukkan Kode Akses masuk (Default: `zxcv`).
3. Di kanan atas header (di sebelah logo bahasa), pastikan untuk memilih **Environment Jaringan (🌐)** yang sesuai dengan koneksi internet Anda saat ini (Local/Public/VPN).
4. Klik Play (▶️) pada kamera untuk memulai stream.

> [!TIP]
> **Kendala Umum & Solusi:**
> - **Video hanya muter (Loading terus):** Cek apakah proses stream FFmpeg di server macet dengan perintah `docker logs -f stream-cam1`. Jika diam saja, matikan lalu nyalakan ulang DVR Anda.
> - **MediaMTX menolak koneksi (Connection Refused):** Pastikan port `8888` / `8889` di server Ubuntu Anda terbuka (Cek aturan ufw atau firewall MikroTik).
> - **Gagal Login (Kode Akses Salah):** Cek file `data.json` di server Node.js dan lihat value dari `"accessCode"`.
