#!/bin/bash
# =============================================================================
# WATCHDOG CCTV - Auto-Restart Streaming saat Jaringan Pulih
# =============================================================================
# Jalankan via crontab setiap menit:
#   crontab -e
#   * * * * * /bin/bash /www/wwwroot/home.telaju.com/scripts/watchdog-streaming.sh >> /var/log/cctv-watchdog.log 2>&1
#
# Script ini akan:
#   1. Mengecek koneksi internet
#   2. Jika jaringan baru pulih dari DOWN → restart semua container streaming
#   3. Mengecek apakah ada container stream yang mati & restart otomatis
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env.streaming"

PING_TARGET="8.8.8.8"
STATUS_FILE="/tmp/cctv_network_status"

# Load konfigurasi
if [ -f "$ENV_FILE" ]; then
    source "$ENV_FILE"
fi

MTX_NAME="${MEDIAMTX_CONTAINER_NAME:-cctv-server-v2}"

# --- Cek Koneksi Internet ---
if ping -c 1 -W 2 $PING_TARGET &> /dev/null; then
    # Jaringan UP
    if [ -f "$STATUS_FILE" ]; then
        LAST_STATUS=$(cat "$STATUS_FILE")
        if [ "$LAST_STATUS" == "DOWN" ]; then
            echo "$(date): Jaringan kembali UP. Merestart semua container streaming..."
            
            # Restart MediaMTX
            docker restart "$MTX_NAME" 2>/dev/null
            sleep 3
            
            # Restart semua FFmpeg stream
            STREAM_CONTAINERS=$(docker ps -a --format '{{.Names}}' | grep "^stream-")
            for CONTAINER in $STREAM_CONTAINERS; do
                docker restart "$CONTAINER" 2>/dev/null
                echo "$(date): Restart $CONTAINER"
            done
            
            echo "UP" > "$STATUS_FILE"
        fi
    else
        echo "UP" > "$STATUS_FILE"
    fi
    
    # --- Cek Container yang Mati (Health Check) ---
    # Cek MediaMTX
    if ! docker ps --format '{{.Names}}' | grep -q "^${MTX_NAME}$"; then
        echo "$(date): [WATCHDOG] ${MTX_NAME} mati! Menjalankan ulang..."
        docker start "$MTX_NAME" 2>/dev/null
        sleep 3
    fi
    
    # Cek semua FFmpeg stream
    STREAM_CONTAINERS=$(docker ps -a --format '{{.Names}}' | grep "^stream-")
    for CONTAINER in $STREAM_CONTAINERS; do
        if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER}$"; then
            echo "$(date): [WATCHDOG] ${CONTAINER} mati! Menjalankan ulang..."
            docker restart "$CONTAINER" 2>/dev/null
        fi
    done
    
else
    # Jaringan DOWN
    echo "$(date): Jaringan terputus (DOWN)."
    echo "DOWN" > "$STATUS_FILE"
fi
