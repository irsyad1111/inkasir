#!/bin/bash

# Port definitions
PORT_KASIR_BACKEND=8001
PORT_KASIR_FRONTEND=5173
PORT_MARKET_BACKEND=8002
PORT_MARKET_FRONTEND=5002

echo "=================================================="
echo "Stopping existing services on ports..."
echo "=================================================="

stop_port() {
    local port=$1
    local name=$2
    local session_name=$3
    if [ -n "$session_name" ]; then
        screen -X -S "$session_name" quit 2>/dev/null
    fi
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
        sleep 1
    else
        echo "$name on port $port is not running."
    fi
}

stop_port $PORT_KASIR_BACKEND "InKasir Backend" "pos_backend"
stop_port $PORT_KASIR_FRONTEND "InKasir Frontend" "pos_frontend"
stop_port $PORT_MARKET_BACKEND "InMarketplace Backend" "market_backend"
stop_port $PORT_MARKET_FRONTEND "InMarketplace Frontend" "market_frontend"

echo ""
echo "=================================================="
echo "Starting services..."
echo "=================================================="

PHP_BIN=$(which php 2>/dev/null || echo "/Applications/MAMP/bin/php/php8.3.30/bin/php")
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Start InKasir Backend
echo "Starting InKasir Backend (Laravel) on port $PORT_KASIR_BACKEND using $PHP_BIN..."
screen -dmS pos_backend bash -c "cd '$SCRIPT_DIR/backend' && PHP_CLI_SERVER_WORKERS=4 $PHP_BIN artisan serve --host=0.0.0.0 --port=$PORT_KASIR_BACKEND > '$SCRIPT_DIR/backend.log' 2>&1"

# Start InKasir Frontend
echo "Starting InKasir Frontend (Vite) on port $PORT_KASIR_FRONTEND..."
screen -dmS pos_frontend bash -c "cd '$SCRIPT_DIR/admin-panel' && npm run dev -- --host --port $PORT_KASIR_FRONTEND > '$SCRIPT_DIR/frontend.log' 2>&1"

# Wait a couple of seconds for servers to initialize
sleep 3

PID_KASIR_BACKEND=$(lsof -t -i:$PORT_KASIR_BACKEND 2>/dev/null | head -n 1)
PID_KASIR_FRONTEND=$(lsof -t -i:$PORT_KASIR_FRONTEND 2>/dev/null | head -n 1)

echo ""
echo "=================================================="
echo "Services status:"
echo "=================================================="
echo "1. InKasir Backend     : http://127.0.0.1:$PORT_KASIR_BACKEND (PID: ${PID_KASIR_BACKEND:-not running})"
echo "2. InKasir Frontend    : http://localhost:$PORT_KASIR_FRONTEND (PID: ${PID_KASIR_FRONTEND:-not running})"
echo "=================================================="
echo "Backend screen session : screen -r pos_backend"
echo "Frontend screen session: screen -r pos_frontend"
echo "Log backend            : tail -f backend.log"
echo "Log frontend           : tail -f frontend.log"
echo "=================================================="
echo "Gunakan './run-dev.sh' untuk restart atau hentikan service."
