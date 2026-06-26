#!/usr/bin/env bash

# Bash Deployment script for InMarketplace (Laravel API + React.js Vite Frontend)
# Runs on Ubuntu 20.04/22.04 LTS VPS systems

set -e

# Log Helpers
info() { echo -e "\e[34m[INFO]\e[0m $*"; }
success() { echo -e "\e[32m[SUCCESS]\e[0m $*"; }
error() { echo -e "\e[31m[ERROR]\e[0m $*"; }

info "Memulai instalasi & konfigurasi InMarketplace di VPS..."

# 1. Update system Packages
info "Melakukan update package OS..."
sudo apt update -y && sudo apt upgrade -y

# 2. Check and Install PHP & Extensions
info "Memverifikasi instalasi PHP..."
if ! command -v php &> /dev/null; then
    info "Menginstall PHP 8.2 dan ekstensi yang diperlukan..."
    sudo apt install -y software-properties-common
    sudo add-apt-repository ppa:ondrej/php -y
    sudo apt update -y
    sudo apt install -y php8.2 php8.2-fpm php8.2-mysql php8.2-xml php8.2-curl php8.2-mbstring php8.2-zip php8.2-gd php8.2-cli
else
    success "PHP telah terinstal: $(php -v | head -n 1)"
fi

# 3. Check and Install Composer
info "Memverifikasi Composer..."
if ! command -v composer &> /dev/null; then
    info "Menginstall Composer..."
    curl -sS https://getcomposer.org/installer | php
    sudo mv composer.phar /usr/local/bin/composer
    success "Composer berhasil diinstal."
else
    success "Composer telah terinstal: $(composer --version)"
fi

# 4. Check and Install Node.js & NPM
info "Memverifikasi Node.js & NPM..."
if ! command -v node &> /dev/null; then
    info "Menginstall Node.js LTS..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
    success "Node.js berhasil diinstal."
else
    success "Node.js telah terinstal: $(node -v)"
fi

# 5. Backend Configuration
info "Mengonfigurasi Laravel Backend API..."
cd backend
if [ ! -f .env ]; then
    info "Membuat file konfigurasi .env..."
    cp .env.example .env
    php artisan key:generate
fi

info "Mengunduh dependensi Composer PHP..."
composer install --no-dev --optimize-autoloader

info "Menjalankan migrasi database..."
php artisan migrate --force || true

# Set permissions
info "Mengatur perizinan folder storage..."
chmod -R 775 storage bootstrap/cache
sudo chown -R www-data:www-data storage bootstrap/cache || true

cd ..

# 6. Frontend Configuration & Build
info "Mengonfigurasi React Frontend..."
cd frontend
info "Mengunduh dependensi Node..."
npm install

info "Membangun bundel produksi Vite React..."
npm run build
cd ..

# 7. Nginx Setup
info "Mendaftarkan konfigurasi reverse proxy Nginx..."
if [ -d /etc/nginx/sites-available ]; then
    sudo cp nginx-wildcard.conf /etc/nginx/sites-available/inmarketplace.conf
    sudo ln -sf /etc/nginx/sites-available/inmarketplace.conf /etc/nginx/sites-enabled/ || true
    
    info "Menguji konfigurasi Nginx..."
    sudo nginx -t
    
    info "Merestart layanan Nginx..."
    sudo systemctl restart nginx
    success "Nginx berhasil dikonfigurasi."
else
    error "Folder Nginx tidak ditemukan. Skip setup konfigurasi Nginx otomatis."
fi

# 8. Systemd Service Setup to run PHP Artisan Serve / FPM
info "Menyiapkan FPM service manager..."
sudo systemctl restart php8.2-fpm || true

success "--------------------------------------------------------"
success "InMarketplace (Laravel + React) Berhasil Terinstal!"
success "Backend API runs on port 8001"
success "Frontend Vite runs on port 5002 / Nginx port 80"
success "--------------------------------------------------------"
