#!/bin/bash
# =============================================================================
# MANAGE STREAMS - Kelola Container Streaming CCTV
# =============================================================================
# Penggunaan:
#   bash scripts/manage-streams.sh status     # Lihat status semua container
#   bash scripts/manage-streams.sh restart    # Restart semua stream
#   bash scripts/manage-streams.sh stop       # Hentikan semua stream
#   bash scripts/manage-streams.sh start      # Jalankan semua stream
#   bash scripts/manage-streams.sh logs cam1  # Lihat log kamera tertentu
#   bash scripts/manage-streams.sh cleanup    # Hapus semua container streaming
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env.streaming"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# Load konfigurasi jika ada
if [ -f "$ENV_FILE" ]; then
    source "$ENV_FILE"
fi

MTX_NAME="${MEDIAMTX_CONTAINER_NAME:-cctv-server-v2}"
ACTION="${1:-status}"

show_help() {
    echo "Penggunaan: bash scripts/manage-streams.sh [perintah] [opsi]"
    echo ""
    echo "Perintah:"
    echo "  status    Tampilkan status semua container streaming"
    echo "  restart   Restart semua container (MediaMTX + FFmpeg)"
    echo "  stop      Hentikan semua container streaming"
    echo "  start     Jalankan semua container streaming"
    echo "  logs      Lihat log container. Contoh: manage-streams.sh logs cam1"
    echo "  cleanup   Hapus semua container streaming (HATI-HATI!)"
    echo "  info      Tampilkan informasi konfigurasi saat ini"
    echo ""
}

do_status() {
    echo -e "${CYAN}═══ Status Container Streaming CCTV ═══${NC}"
    echo ""
    
    # MediaMTX
    echo -e "${CYAN}[MediaMTX Server]${NC}"
    if docker ps --format '{{.Names}} {{.Status}}' | grep -q "^${MTX_NAME}"; then
        STATUS=$(docker ps --format '{{.Status}}' --filter "name=^${MTX_NAME}$")
        echo -e "  ${MTX_NAME}: ${GREEN}RUNNING${NC} (${STATUS})"
    elif docker ps -a --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        echo -e "  ${MTX_NAME}: ${RED}STOPPED${NC}"
    else
        echo -e "  ${MTX_NAME}: ${RED}NOT FOUND${NC}"
    fi
    echo ""

    # FFmpeg Streams
    echo -e "${CYAN}[FFmpeg Camera Streams]${NC}"
    STREAM_CONTAINERS=$(docker ps -a --format '{{.Names}}' | grep "^stream-" | sort)
    if [ -z "$STREAM_CONTAINERS" ]; then
        echo -e "  ${YELLOW}Tidak ada container stream ditemukan.${NC}"
        echo "  Jalankan: bash scripts/deploy-streaming.sh"
    else
        for CONTAINER in $STREAM_CONTAINERS; do
            if docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
                STATUS=$(docker ps --format '{{.Status}}' --filter "name=^${CONTAINER}$")
                echo -e "  ${CONTAINER}: ${GREEN}RUNNING${NC} (${STATUS})"
            else
                echo -e "  ${CONTAINER}: ${RED}STOPPED${NC}"
            fi
        done
    fi
    echo ""
}

do_restart() {
    echo -e "${YELLOW}Merestart semua container streaming...${NC}"
    
    # Restart MediaMTX
    if docker ps -a --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        docker restart "$MTX_NAME"
        echo -e "  ${GREEN}[OK] ${MTX_NAME} di-restart${NC}"
    fi
    
    sleep 2
    
    # Restart semua stream
    STREAM_CONTAINERS=$(docker ps -a --format '{{.Names}}' | grep "^stream-" | sort)
    for CONTAINER in $STREAM_CONTAINERS; do
        docker restart "$CONTAINER"
        echo -e "  ${GREEN}[OK] ${CONTAINER} di-restart${NC}"
    done
    
    echo -e "${GREEN}Semua container berhasil di-restart!${NC}"
}

do_stop() {
    echo -e "${YELLOW}Menghentikan semua container streaming...${NC}"
    
    STREAM_CONTAINERS=$(docker ps --format '{{.Names}}' | grep "^stream-" | sort)
    for CONTAINER in $STREAM_CONTAINERS; do
        docker stop "$CONTAINER"
        echo -e "  ${GREEN}[OK] ${CONTAINER} dihentikan${NC}"
    done
    
    if docker ps --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        docker stop "$MTX_NAME"
        echo -e "  ${GREEN}[OK] ${MTX_NAME} dihentikan${NC}"
    fi
    
    echo -e "${GREEN}Semua container berhasil dihentikan.${NC}"
}

do_start() {
    echo -e "${CYAN}Menjalankan semua container streaming...${NC}"
    
    # Start MediaMTX dulu
    if docker ps -a --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        docker start "$MTX_NAME"
        echo -e "  ${GREEN}[OK] ${MTX_NAME} dijalankan${NC}"
        sleep 2
    else
        echo -e "  ${RED}[ERROR] ${MTX_NAME} tidak ditemukan. Jalankan deploy-streaming.sh dulu.${NC}"
        exit 1
    fi
    
    # Start semua stream
    STREAM_CONTAINERS=$(docker ps -a --format '{{.Names}}' | grep "^stream-" | sort)
    for CONTAINER in $STREAM_CONTAINERS; do
        docker start "$CONTAINER"
        echo -e "  ${GREEN}[OK] ${CONTAINER} dijalankan${NC}"
    done
    
    echo -e "${GREEN}Semua container berhasil dijalankan!${NC}"
}

do_logs() {
    CAM_NAME="${2}"
    if [ -z "$CAM_NAME" ]; then
        echo "Penggunaan: manage-streams.sh logs [cam_name]"
        echo "Contoh    : manage-streams.sh logs cam1"
        echo "            manage-streams.sh logs mediamtx"
        exit 1
    fi
    
    if [ "$CAM_NAME" == "mediamtx" ] || [ "$CAM_NAME" == "mtx" ]; then
        docker logs -f --tail 50 "$MTX_NAME"
    else
        CONTAINER_NAME="stream-${CAM_NAME}"
        if docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
            docker logs -f --tail 50 "$CONTAINER_NAME"
        else
            echo -e "${RED}Container ${CONTAINER_NAME} tidak ditemukan.${NC}"
        fi
    fi
}

do_cleanup() {
    echo -e "${RED}╔════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║  PERHATIAN: Semua container akan DIHAPUS! ║${NC}"
    echo -e "${RED}╚════════════════════════════════════════════╝${NC}"
    echo ""
    read -p "Ketik 'YA' untuk melanjutkan: " CONFIRM
    if [ "$CONFIRM" != "YA" ]; then
        echo "Dibatalkan."
        exit 0
    fi
    
    # Stop & remove semua stream
    STREAM_CONTAINERS=$(docker ps -a --format '{{.Names}}' | grep "^stream-" | sort)
    for CONTAINER in $STREAM_CONTAINERS; do
        docker stop "$CONTAINER" 2>/dev/null || true
        docker rm "$CONTAINER" 2>/dev/null || true
        echo -e "  ${YELLOW}[!] ${CONTAINER} dihapus${NC}"
    done
    
    # Stop & remove MediaMTX
    if docker ps -a --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        docker stop "$MTX_NAME" 2>/dev/null || true
        docker rm "$MTX_NAME" 2>/dev/null || true
        echo -e "  ${YELLOW}[!] ${MTX_NAME} dihapus${NC}"
    fi
    
    echo -e "${GREEN}Cleanup selesai. Jalankan deploy-streaming.sh untuk deploy ulang.${NC}"
}

do_info() {
    if [ ! -f "$ENV_FILE" ]; then
        echo -e "${RED}File .env.streaming tidak ditemukan!${NC}"
        exit 1
    fi
    
    echo -e "${CYAN}═══ Informasi Konfigurasi Streaming ═══${NC}"
    echo ""
    echo "  DVR IP        : ${DVR_IP}:${DVR_PORT:-554}"
    echo "  DVR User      : ${DVR_USER}"
    echo "  RTSP Format   : ${RTSP_FORMAT}"
    echo "  Kamera        : ${CAMERAS}"
    echo "  FFmpeg Preset : ${FFMPEG_PRESET:-ultrafast}"
    echo "  FFmpeg FPS    : ${FFMPEG_FPS:-20}"
    echo "  Transport     : ${FFMPEG_TRANSPORT:-tcp}"
    echo "  MediaMTX Name : ${MEDIAMTX_CONTAINER_NAME:-cctv-server-v2}"
    echo ""
}

# Main
case "$ACTION" in
    status)  do_status ;;
    restart) do_restart ;;
    stop)    do_stop ;;
    start)   do_start ;;
    logs)    do_logs "$@" ;;
    cleanup) do_cleanup ;;
    info)    do_info ;;
    help|--help|-h) show_help ;;
    *)
        echo -e "${RED}Perintah tidak dikenali: $ACTION${NC}"
        show_help
        exit 1
        ;;
esac
