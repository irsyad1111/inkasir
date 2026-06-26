#!/bin/bash

# Port definitions
PORT_KASIR_BACKEND=8000
PORT_KASIR_FRONTEND=5173
PORT_MARKET_BACKEND=8001
PORT_MARKET_FRONTEND=5002

echo "=================================================="
echo "Stopping existing services on ports..."
echo "=================================================="

stop_port() {
    local port=$1
    local name=$2
    local pids=$(lsof -t -i:$port)
    if [ -n "$pids" ]; then
        echo "Killing $name on port $port (PIDs: $pids)..."
        echo "$pids" | xargs kill -9 2>/dev/null
    else
        echo "$name on port $port is not running."
    fi
}

stop_port $PORT_KASIR_BACKEND "InKasir Backend"
stop_port $PORT_KASIR_FRONTEND "InKasir Frontend"
stop_port $PORT_MARKET_BACKEND "InMarketplace Backend"
stop_port $PORT_MARKET_FRONTEND "InMarketplace Frontend"

echo ""
echo "=================================================="
echo "Starting services..."
echo "=================================================="

# Start InKasir Backend
echo "Starting InKasir Backend (Laravel) on port $PORT_KASIR_BACKEND..."
cd backend
php artisan serve --port=$PORT_KASIR_BACKEND > /dev/null 2>&1 &
PID_KASIR_BACKEND=$!
cd ..

# Start InKasir Frontend
echo "Starting InKasir Frontend (Vite) on port $PORT_KASIR_FRONTEND..."
cd admin-panel
npm run dev -- --port $PORT_KASIR_FRONTEND > /dev/null 2>&1 &
PID_KASIR_FRONTEND=$!
cd ..

# Start InMarketplace Backend
echo "Starting InMarketplace Backend (Laravel) on port $PORT_MARKET_BACKEND..."
cd inmarketplace/backend
php artisan serve --port=$PORT_MARKET_BACKEND > /dev/null 2>&1 &
PID_MARKET_BACKEND=$!
cd ../..

# Start InMarketplace Frontend
echo "Starting InMarketplace Frontend (Vite) on port $PORT_MARKET_FRONTEND..."
cd inmarketplace/frontend
npm run dev > /dev/null 2>&1 &
PID_MARKET_FRONTEND=$!
cd ../..

# Wait a couple of seconds for servers to initialize
sleep 3

echo ""
echo "=================================================="
echo "Services status:"
echo "=================================================="
echo "1. InKasir Backend     : http://127.0.0.1:$PORT_KASIR_BACKEND (PID: $PID_KASIR_BACKEND)"
echo "2. InKasir Frontend    : http://localhost:$PORT_KASIR_FRONTEND (PID: $PID_KASIR_FRONTEND)"
echo "3. InMarketplace Backend  : http://127.0.0.1:$PORT_MARKET_BACKEND (PID: $PID_MARKET_BACKEND)"
echo "4. InMarketplace Frontend : http://localhost:$PORT_MARKET_FRONTEND (PID: $PID_MARKET_FRONTEND)"
echo "=================================================="
echo "Use 'kill -9 <PID>' to stop them individually, or re-run this script to restart all."
