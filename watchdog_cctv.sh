#!/bin/bash
# CCTV Stream Watchdog
# Script ini akan mengecek koneksi internet dan merestart docker cctv-server otomatis
# jika terdeteksi jaringan sempat terputus.

DOCKER_CONTAINER_NAME="cctv-server"
PING_TARGET="8.8.8.8"

# File untuk menyimpan status jaringan terakhir
STATUS_FILE="/tmp/cctv_network_status"

# Cek apakah bisa ping ke internet
if ping -c 1 -W 2 $PING_TARGET &> /dev/null; then
    # Jaringan UP
    if [ -f "$STATUS_FILE" ]; then
        LAST_STATUS=$(cat "$STATUS_FILE")
        if [ "$LAST_STATUS" == "DOWN" ]; then
            echo "$(date): Jaringan kembali UP. Merestart container $DOCKER_CONTAINER_NAME..."
            docker restart $DOCKER_CONTAINER_NAME
            echo "UP" > "$STATUS_FILE"
        fi
    else
        echo "UP" > "$STATUS_FILE"
    fi
else
    # Jaringan DOWN
    echo "$(date): Jaringan terputus (DOWN)."
    echo "DOWN" > "$STATUS_FILE"
fi
