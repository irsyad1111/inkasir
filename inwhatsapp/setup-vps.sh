#!/usr/bin/env bash

# InWhatsApp VPS Auto Installer Script
# Designed for Ubuntu 20.04 / 22.04 / 24.04 LTS

set -e

# Colors for terminal output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}=====================================================${NC}"
echo -e "${GREEN}      InWhatsApp Gateway Auto Installer for VPS      ${NC}"
echo -e "${BLUE}=====================================================${NC}"

# Check if running as root
if [ "$EUID" -ne 0 ]; then
  echo -e "${RED}Error: Harap jalankan script ini sebagai root atau menggunakan sudo!${NC}"
  echo -e "Contoh: sudo ./setup-vps.sh"
  exit 1
fi

# Detect OS
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$NAME
    VER=$VERSION_ID
else
    echo -e "${RED}Error: Tidak dapat mendeteksi Sistem Operasi VPS Anda.${NC}"
    exit 1
fi

echo -e "${YELLOW}Deteksi OS: ${OS} ${VER}${NC}"

# 1. Update APT Repository
echo -e "\n${YELLOW}[1/6] Memperbarui repositori sistem (apt update)...${NC}"
apt-get update -y

# 2. Check & Install Node.js
if ! command -v node &> /dev/null; then
    echo -e "${YELLOW}[2/6] Node.js tidak terdeteksi. Memulai instalasi Node.js 20...${NC}"
    apt-get install -y curl gnupg
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
    echo -e "${GREEN}✓ Node.js $(node -v) berhasil diinstal.${NC}"
else
    echo -e "${GREEN}✓ Node.js terdeteksi: $(node -v)${NC}"
fi

# 3. Check & Install PM2
if ! command -v pm2 &> /dev/null; then
    echo -e "${YELLOW}[3/6] PM2 tidak terdeteksi. Memasang PM2 secara global...${NC}"
    npm install -g pm2
    echo -e "${GREEN}✓ PM2 $(pm2 -v) berhasil diinstal.${NC}"
else
    echo -e "${GREEN}✓ PM2 terdeteksi: v$(pm2 -v)${NC}"
fi

# 4. Install Dependencies
echo -e "\n${YELLOW}[4/6] Menginstal dependensi NPM (omit devDependencies)...${NC}"
npm install --omit=dev
echo -e "${GREEN}✓ Dependensi berhasil dipasang.${NC}"

# 5. Configuration .env
echo -e "\n${YELLOW}[5/6] Memeriksa file konfigurasi (.env)...${NC}"
if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        cp .env.example .env
        echo -e "${YELLOW}Menyalin .env.example ke .env.${NC}"
        
        # Generate random API key and password
        RANDOM_KEY=$(openssl rand -hex 12)
        RANDOM_PASS=$(openssl rand -hex 6)
        
        # Replace default secrets in the newly created .env file
        sed -i "s/API_KEY=inwhatsapp_secret/API_KEY=inwa_$RANDOM_KEY/g" .env
        sed -i "s/DASHBOARD_PASSWORD=admin/DASHBOARD_PASSWORD=$RANDOM_PASS/g" .env
        
        echo -e "${GREEN}✓ File .env berhasil dibuat dengan API Key dan Password Dashboard acak:${NC}"
        echo -e "  - ${YELLOW}API_KEY:${NC} inwa_$RANDOM_KEY"
        echo -e "  - ${YELLOW}DASHBOARD_PASSWORD:${NC} $RANDOM_PASS"
        echo -e "${YELLOW}Silakan simpan kredensial di atas untuk integrasi Laravel dan login panel!${NC}"
    else
        echo -e "${RED}Error: File .env.example tidak ditemukan. Membuat .env default...${NC}"
        echo -e "PORT=5001\nAPI_KEY=inwhatsapp_secret\nDEFAULT_DELAY_SEC=5\nDASHBOARD_PASSWORD=admin" > .env
    fi
else
    echo -e "${GREEN}✓ File .env sudah ada.${NC}"
fi

# Load port from .env
APP_PORT=$(grep -E "^PORT=" .env | cut -d'=' -f2 || echo "5001")
APP_PORT=$(echo $APP_PORT | xargs) # trim whitespace

# 6. Start Application with PM2
echo -e "\n${YELLOW}[6/6] Menjalankan InWhatsApp dengan PM2...${NC}"
# Stop if already running to prevent duplicates
pm2 stop inwhatsapp &> /dev/null || true
pm2 delete inwhatsapp &> /dev/null || true

pm2 start index.js --name "inwhatsapp"
pm2 save

echo -e "\n${GREEN}=====================================================${NC}"
echo -e "${GREEN}      Instalasi InWhatsApp Selesai & Berhasil!       ${NC}"
echo -e "${GREEN}=====================================================${NC}"
echo -e "Aplikasi berjalan di background menggunakan PM2 pada port: ${YELLOW}${APP_PORT}${NC}"
echo -e "\n${BLUE}Detail Konfigurasi Anda (.env):${NC}"
cat .env
echo -e "\n${BLUE}Log aplikasi saat ini:${NC}"
pm2 status inwhatsapp

echo -e "\n${YELLOW}Rekomendasi konfigurasi Nginx Reverse Proxy:${NC}"
cat << 'EOF'
-----------------------------------------------------
server {
    listen 80;
    server_name wa.domainanda.com;

    location / {
        proxy_pass http://127.0.0.1:5001; # Ubah port jika Anda mengubah PORT di .env
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
-----------------------------------------------------
EOF
echo -e "${YELLOW}Setelah Nginx dikonfigurasi, pasang SSL menggunakan: ${NC}sudo certbot --nginx -d wa.domainanda.com"
echo -e "${BLUE}=====================================================${NC}"
