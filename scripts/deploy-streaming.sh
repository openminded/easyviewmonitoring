#!/bin/bash
# =============================================================================
# DEPLOY STREAMING - Script Otomatis Deploy MediaMTX + FFmpeg
# =============================================================================
# Script ini akan:
#   1. Bertanya konfigurasi DVR (jika .env.streaming belum ada)
#   2. Menjalankan container MediaMTX (server streaming)
#   3. Menjalankan container FFmpeg untuk setiap kamera
#
# Penggunaan:
#   bash scripts/deploy-streaming.sh          # Deploy (interaktif jika belum ada config)
#   bash scripts/deploy-streaming.sh --force  # Hapus container lama & deploy ulang
#   bash scripts/deploy-streaming.sh --setup  # Paksa setup ulang konfigurasi
# =============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env.streaming"

# Warna untuk output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${CYAN}"
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║        CCTV STREAMING - DEPLOYMENT SCRIPT                ║"
echo "║        Telaju Network Monitoring System                  ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo -e "${NC}"

# =============================================================================
# INTERACTIVE SETUP - Jika .env.streaming belum ada atau --setup
# =============================================================================
run_setup() {
    echo -e "${CYAN}═══ Setup Konfigurasi Streaming ═══${NC}"
    echo -e "Jawab pertanyaan berikut untuk mengonfigurasi sistem streaming CCTV Anda."
    echo ""

    # --- DVR Config ---
    echo -e "${BOLD}── DVR / NVR ──${NC}"
    read -p "  IP Address DVR [192.168.1.253]: " INPUT_DVR_IP
    DVR_IP="${INPUT_DVR_IP:-192.168.1.253}"

    read -p "  Port RTSP DVR [554]: " INPUT_DVR_PORT
    DVR_PORT="${INPUT_DVR_PORT:-554}"

    read -p "  Username DVR [admin]: " INPUT_DVR_USER
    DVR_USER="${INPUT_DVR_USER:-admin}"

    read -sp "  Password DVR: " INPUT_DVR_PASS
    DVR_PASS="${INPUT_DVR_PASS}"
    echo ""

    if [ -z "$DVR_PASS" ]; then
        echo -e "${RED}  [ERROR] Password DVR wajib diisi!${NC}"
        exit 1
    fi

    # --- Format RTSP ---
    echo ""
    echo -e "${BOLD}── Format RTSP ──${NC}"
    echo "  Pilih format RTSP sesuai merk DVR Anda:"
    echo "    1) Generic  : rtsp://IP:PORT/user=USER&password=PASS&channel=CH&stream=1.sdp"
    echo "    2) Dahua    : rtsp://USER:PASS@IP:PORT/cam/realmonitor?channel=CH&subtype=0"
    echo "    3) Hikvision: rtsp://USER:PASS@IP:PORT/Streaming/Channels/CH01"
    echo "    4) Custom   : Masukkan format sendiri"
    read -p "  Pilihan [1]: " RTSP_CHOICE
    RTSP_CHOICE="${RTSP_CHOICE:-1}"

    case "$RTSP_CHOICE" in
        1) RTSP_FORMAT='rtsp://{ip}:{port}/user={user}&password={pass}&channel={channel}&stream=1.sdp' ;;
        2) RTSP_FORMAT='rtsp://{user}:{pass}@{ip}:{port}/cam/realmonitor?channel={channel}&subtype=0' ;;
        3) RTSP_FORMAT='rtsp://{user}:{pass}@{ip}:{port}/Streaming/Channels/{channel}01' ;;
        4)
            echo "  Gunakan placeholder: {user}, {pass}, {ip}, {port}, {channel}"
            read -p "  Format RTSP: " RTSP_FORMAT
            ;;
        *) RTSP_FORMAT='rtsp://{ip}:{port}/user={user}&password={pass}&channel={channel}&stream=1.sdp' ;;
    esac

    # --- Jumlah Kamera ---
    echo ""
    echo -e "${BOLD}── Kamera ──${NC}"
    read -p "  Berapa jumlah kamera? [4]: " INPUT_CAM_COUNT
    CAM_COUNT="${INPUT_CAM_COUNT:-4}"

    # Validasi angka
    if ! [[ "$CAM_COUNT" =~ ^[0-9]+$ ]] || [ "$CAM_COUNT" -lt 1 ] || [ "$CAM_COUNT" -gt 32 ]; then
        echo -e "${RED}  [ERROR] Jumlah kamera harus angka 1-32!${NC}"
        exit 1
    fi

    # Generate daftar kamera otomatis
    CAMERAS=""
    echo ""
    echo -e "  ${CYAN}Konfigurasi per kamera:${NC}"
    echo -e "  ${YELLOW}(Tekan Enter untuk menggunakan nilai default)${NC}"
    echo ""
    
    for i in $(seq 1 $CAM_COUNT); do
        DEFAULT_CHANNEL="$i"
        DEFAULT_NAME="cam${i}"
        
        read -p "  Kamera $i - Channel DVR [$DEFAULT_CHANNEL]: " INPUT_CHANNEL
        CHANNEL="${INPUT_CHANNEL:-$DEFAULT_CHANNEL}"
        
        read -p "  Kamera $i - Nama Stream [$DEFAULT_NAME]: " INPUT_NAME
        NAME="${INPUT_NAME:-$DEFAULT_NAME}"
        
        if [ -z "$CAMERAS" ]; then
            CAMERAS="${CHANNEL}:${NAME}"
        else
            CAMERAS="${CAMERAS} ${CHANNEL}:${NAME}"
        fi
        echo ""
    done

    # --- FFmpeg Settings ---
    echo -e "${BOLD}── Pengaturan FFmpeg (Opsional) ──${NC}"
    echo -e "  ${YELLOW}(Tekan Enter untuk menggunakan nilai default)${NC}"
    
    read -p "  Preset encoding [ultrafast]: " INPUT_PRESET
    FFMPEG_PRESET="${INPUT_PRESET:-ultrafast}"
    
    read -p "  FPS [20]: " INPUT_FPS
    FFMPEG_FPS="${INPUT_FPS:-20}"
    
    read -p "  Transport (tcp/udp) [tcp]: " INPUT_TRANSPORT
    FFMPEG_TRANSPORT="${INPUT_TRANSPORT:-tcp}"

    # --- MediaMTX Settings ---
    echo ""
    echo -e "${BOLD}── Pengaturan MediaMTX ──${NC}"
    read -p "  Nama container MediaMTX [cctv-server-v2]: " INPUT_MTX_NAME
    MEDIAMTX_CONTAINER_NAME="${INPUT_MTX_NAME:-cctv-server-v2}"

    # --- Simpan ke file ---
    echo ""
    echo -e "${CYAN}Menyimpan konfigurasi ke .env.streaming ...${NC}"
    
    cat > "$ENV_FILE" << ENVEOF
# =============================================================================
# KONFIGURASI SERVER STREAMING CCTV
# =============================================================================
# File ini dibuat otomatis oleh deploy-streaming.sh pada $(date)
# Untuk setup ulang: bash scripts/deploy-streaming.sh --setup
# =============================================================================

# --- DVR / NVR ---
DVR_IP=${DVR_IP}
DVR_PORT=${DVR_PORT}
DVR_USER=${DVR_USER}
DVR_PASS=${DVR_PASS}

# --- Format URL RTSP DVR ---
RTSP_FORMAT="${RTSP_FORMAT}"

# --- Daftar Kamera (CHANNEL:STREAM_NAME) ---
CAMERAS="${CAMERAS}"

# --- Pengaturan FFmpeg ---
FFMPEG_IMAGE=jrottenberg/ffmpeg
FFMPEG_PRESET=${FFMPEG_PRESET}
FFMPEG_FPS=${FFMPEG_FPS}
FFMPEG_GOP=$((${FFMPEG_FPS} * 2))
FFMPEG_TRANSPORT=${FFMPEG_TRANSPORT}
# FFmpeg 8.0+: menggunakan -timeout (bukan -stimeout yang sudah dihapus)
FFMPEG_STIMEOUT=10000000

# --- Pengaturan MediaMTX ---
MEDIAMTX_IMAGE=bluenviron/mediamtx:latest
MEDIAMTX_CONTAINER_NAME=${MEDIAMTX_CONTAINER_NAME}
ENVEOF

    echo -e "${GREEN}[OK] Konfigurasi berhasil disimpan!${NC}"
    echo ""

    # --- Konfirmasi ---
    echo -e "${CYAN}─── Ringkasan Konfigurasi ───${NC}"
    echo "  DVR IP        : ${DVR_IP}:${DVR_PORT}"
    echo "  DVR User      : ${DVR_USER}"
    echo "  Jumlah Kamera : ${CAM_COUNT} kamera"
    echo "  Kamera        : ${CAMERAS}"
    echo "  FFmpeg Preset : ${FFMPEG_PRESET}"
    echo "  Transport     : ${FFMPEG_TRANSPORT}"
    echo "  MediaMTX Name : ${MEDIAMTX_CONTAINER_NAME}"
    echo ""
    
    read -p "Lanjutkan deploy? (y/n) [y]: " CONFIRM
    CONFIRM="${CONFIRM:-y}"
    if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
        echo "Deploy dibatalkan. Konfigurasi tetap tersimpan di .env.streaming"
        echo "Jalankan kembali: bash scripts/deploy-streaming.sh"
        exit 0
    fi
}

# =============================================================================
# CEK ARGUMEN
# =============================================================================
FORCE_MODE=false

for arg in "$@"; do
    case "$arg" in
        --force) FORCE_MODE=true ;;
        --setup) run_setup ;;
    esac
done

# Jika .env.streaming belum ada, jalankan setup interaktif
if [ ! -f "$ENV_FILE" ]; then
    echo -e "${YELLOW}[!] File .env.streaming belum ada. Memulai setup interaktif...${NC}"
    echo ""
    run_setup
fi

# --- Load konfigurasi ---
source "$ENV_FILE"
echo -e "${GREEN}[OK]${NC} Konfigurasi dimuat dari .env.streaming"
echo ""

# --- Validasi konfigurasi ---
ERRORS=0
if [ -z "$DVR_IP" ]; then echo -e "${RED}[ERROR] DVR_IP belum diisi!${NC}"; ERRORS=1; fi
if [ -z "$DVR_USER" ]; then echo -e "${RED}[ERROR] DVR_USER belum diisi!${NC}"; ERRORS=1; fi
if [ -z "$DVR_PASS" ]; then echo -e "${RED}[ERROR] DVR_PASS belum diisi!${NC}"; ERRORS=1; fi
if [ -z "$CAMERAS" ]; then echo -e "${RED}[ERROR] CAMERAS belum diisi!${NC}"; ERRORS=1; fi
if [ -z "$RTSP_FORMAT" ]; then echo -e "${RED}[ERROR] RTSP_FORMAT belum diisi!${NC}"; ERRORS=1; fi
if [ "$ERRORS" -eq 1 ]; then
    echo -e "${RED}Deployment dibatalkan. Jalankan: bash scripts/deploy-streaming.sh --setup${NC}"
    exit 1
fi

# --- Tampilkan ringkasan ---
echo -e "${CYAN}─── Ringkasan Konfigurasi ───${NC}"
echo "  DVR IP        : $DVR_IP:${DVR_PORT:-554}"
echo "  DVR User      : $DVR_USER"
echo "  Jumlah Kamera : $(echo $CAMERAS | wc -w) kamera"
echo "  FFmpeg Preset : ${FFMPEG_PRESET:-ultrafast}"
echo "  MediaMTX Image: ${MEDIAMTX_IMAGE:-bluenviron/mediamtx:latest}"
echo "  Container Name: ${MEDIAMTX_CONTAINER_NAME:-cctv-server-v2}"
echo ""

if [ "$FORCE_MODE" = true ]; then
    echo -e "${YELLOW}[MODE] Force deploy - container lama akan dihapus${NC}"
    echo ""
fi

# =============================================================================
# STEP 1: Deploy MediaMTX
# =============================================================================
echo -e "${CYAN}─── Step 1: MediaMTX Server ───${NC}"

MTX_NAME="${MEDIAMTX_CONTAINER_NAME:-cctv-server-v2}"
MTX_IMAGE="${MEDIAMTX_IMAGE:-bluenviron/mediamtx:latest}"

SKIP_MTX_CREATE=false

if docker ps -a --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
    if [ "$FORCE_MODE" = true ]; then
        echo -e "  ${YELLOW}[!] Menghentikan & menghapus container lama: ${MTX_NAME}${NC}"
        docker stop "$MTX_NAME" 2>/dev/null || true
        docker rm "$MTX_NAME" 2>/dev/null || true
    else
        if docker ps --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
            echo -e "  ${GREEN}[OK] ${MTX_NAME} sudah berjalan. Skip.${NC}"
            echo "      (Gunakan --force untuk deploy ulang)"
            SKIP_MTX_CREATE=true
        else
            echo -e "  ${YELLOW}[!] ${MTX_NAME} ada tapi tidak berjalan. Menjalankan...${NC}"
            docker start "$MTX_NAME"
            echo -e "  ${GREEN}[OK] ${MTX_NAME} berhasil dijalankan${NC}"
            SKIP_MTX_CREATE=true
        fi
    fi
fi

if [ "$SKIP_MTX_CREATE" = false ]; then
    if ! docker ps -a --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        echo "  Membuat container MediaMTX..."
        docker run -d \
            --name "$MTX_NAME" \
            --restart unless-stopped \
            --network host \
            "$MTX_IMAGE"

        sleep 3
        if docker ps --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
            echo -e "  ${GREEN}[OK] ${MTX_NAME} berhasil berjalan!${NC}"
        else
            echo -e "  ${RED}[ERROR] ${MTX_NAME} gagal berjalan!${NC}"
            echo "  Log error:"
            docker logs "$MTX_NAME" --tail 10
            exit 1
        fi
    fi
fi

# =============================================================================
# STEP 2: Deploy FFmpeg untuk setiap kamera
# =============================================================================
echo ""
echo -e "${CYAN}─── Step 2: FFmpeg Stream Cameras ───${NC}"

FFmpeg_IMAGE="${FFMPEG_IMAGE:-jrottenberg/ffmpeg}"
PRESET="${FFMPEG_PRESET:-ultrafast}"
FPS="${FFMPEG_FPS:-20}"
GOP="${FFMPEG_GOP:-40}"
TRANSPORT="${FFMPEG_TRANSPORT:-tcp}"
STIMEOUT="${FFMPEG_STIMEOUT:-10000000}"
PORT="${DVR_PORT:-554}"

SUCCESS_COUNT=0
SKIP_COUNT=0
FAIL_COUNT=0

for CAM_ENTRY in $CAMERAS; do
    CHANNEL=$(echo "$CAM_ENTRY" | cut -d: -f1)
    STREAM_NAME=$(echo "$CAM_ENTRY" | cut -d: -f2)
    CONTAINER_NAME="stream-${STREAM_NAME}"

    # Build RTSP URL dari format template
    RTSP_URL=$(echo "$RTSP_FORMAT" | \
        sed "s|{user}|${DVR_USER}|g" | \
        sed "s|{pass}|${DVR_PASS}|g" | \
        sed "s|{ip}|${DVR_IP}|g" | \
        sed "s|{port}|${PORT}|g" | \
        sed "s|{channel}|${CHANNEL}|g")

    RTMP_DEST="rtmp://127.0.0.1:1935/${STREAM_NAME}"

    echo ""
    echo -e "  ${CYAN}[CAM ${CHANNEL}] ${STREAM_NAME}${NC}"
    echo "    RTSP : rtsp://${DVR_IP}:${PORT}/...channel=${CHANNEL}..."
    echo "    RTMP : ${RTMP_DEST}"

    # Cek apakah container sudah ada
    if docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
        if [ "$FORCE_MODE" = true ]; then
            echo -e "    ${YELLOW}[!] Menghapus container lama...${NC}"
            docker stop "$CONTAINER_NAME" 2>/dev/null || true
            docker rm "$CONTAINER_NAME" 2>/dev/null || true
        else
            if docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
                echo -e "    ${GREEN}[OK] Sudah berjalan. Skip.${NC}"
                SKIP_COUNT=$((SKIP_COUNT + 1))
                continue
            else
                echo -e "    ${YELLOW}[!] Ada tapi tidak berjalan. Menjalankan...${NC}"
                docker start "$CONTAINER_NAME"
                SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
                continue
            fi
        fi
    fi

    # Buat container FFmpeg baru
    docker run -d \
        --network host \
        --name "$CONTAINER_NAME" \
        --restart unless-stopped \
        "$FFmpeg_IMAGE" \
        -fflags nobuffer \
        -flags low_delay \
        -timeout "$STIMEOUT" \
        -rtsp_transport "$TRANSPORT" \
        -thread_queue_size 1024 \
        -i "$RTSP_URL" \
        -an \
        -c:v libx264 -preset "$PRESET" -tune zerolatency -bf 0 -pix_fmt yuv420p -r "$FPS" -g "$GOP" \
        -f flv "$RTMP_DEST"

    # Cek apakah berhasil
    sleep 2
    if docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
        echo -e "    ${GREEN}[OK] Berhasil berjalan!${NC}"
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    else
        echo -e "    ${RED}[ERROR] Gagal berjalan!${NC}"
        echo "    Log:"
        docker logs "$CONTAINER_NAME" --tail 5
        FAIL_COUNT=$((FAIL_COUNT + 1))
    fi
done

# =============================================================================
# Ringkasan
# =============================================================================
echo ""
echo -e "${CYAN}═══════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}  RINGKASAN DEPLOYMENT${NC}"
echo -e "${CYAN}═══════════════════════════════════════════════════════════${NC}"
echo -e "  Berhasil  : ${GREEN}${SUCCESS_COUNT}${NC}"
echo -e "  Dilewati  : ${YELLOW}${SKIP_COUNT}${NC} (sudah berjalan)"
echo -e "  Gagal     : ${RED}${FAIL_COUNT}${NC}"
echo ""
echo -e "  Cek status lengkap : ${CYAN}bash scripts/manage-streams.sh status${NC}"
echo -e "  Lihat log kamera   : ${CYAN}docker logs -f stream-cam1${NC}"
echo -e "  Tes di browser     : ${CYAN}http://$(hostname -I 2>/dev/null | awk '{print $1}'):8889/cam1${NC}"
echo -e "  Setup ulang config : ${CYAN}bash scripts/deploy-streaming.sh --setup${NC}"
echo ""

if [ "$FAIL_COUNT" -gt 0 ]; then
    echo -e "${YELLOW}[TIPS] Jika ada kamera gagal, cek:${NC}"
    echo "  1. Apakah DVR bisa diakses dari server ini?"
    echo "  2. Apakah format RTSP sudah benar?"
    echo "  3. Coba: docker logs stream-camX"
    exit 1
fi

echo -e "${GREEN}Deployment selesai! Selamat menonton CCTV! 🎉${NC}"
