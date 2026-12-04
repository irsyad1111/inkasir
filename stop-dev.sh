#!/bin/bash

# Port definitions
PORT_KASIR_BACKEND=8001
PORT_KASIR_FRONTEND=5173
PORT_MARKET_BACKEND=8002
PORT_MARKET_FRONTEND=5002

echo "=================================================="
echo "Menghentikan seluruh service POS..."
echo "=================================================="

# Quit screen sessions
screen -X -S pos_backend quit 2>/dev/null
screen -X -S pos_frontend quit 2>/dev/null
screen -X -S market_backend quit 2>/dev/null
screen -X -S market_frontend quit 2>/dev/null

stop_port() {
    local port=$1
    local name=$2
    local pids=$(lsof -t -i:$port 2>/dev/null)
    if [ -n "$pids" ]; then
        echo "Killing $name on port $port (PIDs: $pids)..."
        for pid in $pids; do
            local ppid=$(ps -o ppid= -p $pid 2>/dev/null | tr -d ' ')
            if [ -n "$ppid" ] && [ "$ppid" -gt 1 ]; then
                local comm=$(ps -o comm= -p $ppid 2>/dev/null)
                if [[ "$comm" =~ (php|node|npm) ]]; then
                    kill -9 $ppid 2>/dev/null
                fi
            fi
            kill -9 $pid 2>/dev/null
        done
    else
        echo "$name on port $port is not running."
    fi
}

stop_port $PORT_KASIR_BACKEND "InKasir Backend"
stop_port $PORT_KASIR_FRONTEND "InKasir Frontend"
stop_port $PORT_MARKET_BACKEND "InMarketplace Backend"
stop_port $PORT_MARKET_FRONTEND "InMarketplace Frontend"

echo "=================================================="
echo "Seluruh service berhasil dihentikan."
echo "=================================================="
