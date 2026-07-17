<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>InKasir - Sistem Kasir Multi-Tenant & Messaging Otomatis</title>

    <!-- Google Fonts: Outfit & Plus Jakarta Sans -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">

    <!-- TailwindCSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>

    <script>
        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Plus Jakarta Sans', 'Outfit', 'sans-serif'],
                        outfit: ['Outfit', 'sans-serif'],
                    },
                    colors: {
                        primary: '#4f46e5',
                        success: '#25D366',
                        gold: '#f59e0b',
                    }
                }
            }
        }
    </script>

    <style>
        body {
            font-family: 'Plus Jakarta Sans', sans-serif;
            background-color: #030712;
            color: #f3f4f6;
            overflow-x: hidden;
        }

        /* Glassmorphism Classes */
        .glass-nav {
            background: rgba(17, 24, 39, 0.7);
            backdrop-filter: blur(12px);
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .glass-card {
            background: rgba(17, 24, 39, 0.6);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.06);
            transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .glass-card:hover {
            transform: translateY(-6px);
            border-color: rgba(79, 70, 229, 0.4);
            box-shadow: 0 12px 30px -10px rgba(79, 70, 229, 0.2);
        }

        .gradient-text {
            background: linear-gradient(135deg, #a78bfa 0%, #818cf8 50%, #60a5fa 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }

        .glow-effect {
            position: relative;
        }

        .glow-effect::after {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            box-shadow: 0 0 20px rgba(79, 70, 229, 0.15);
            opacity: 0;
            transition: opacity 0.3s ease;
        }

        .glow-effect:hover::after {
            opacity: 1;
        }
    </style>
</head>
<body class="antialiased selection:bg-indigo-500 selection:text-white">

    <!-- Grid Background Decoration -->
    <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#1f293710_1px,transparent_1px),linear-gradient(to_bottom,#1f293710_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"></div>

    <!-- Glowing Orbs -->
    <div class="absolute top-0 left-1/4 -z-10 h-[400px] w-[400px] rounded-full bg-indigo-900/10 blur-[100px]"></div>
    <div class="absolute top-48 right-1/4 -z-10 h-[300px] w-[300px] rounded-full bg-purple-900/10 blur-[100px]"></div>

    <!-- Header / Navigation Bar -->
    <nav class="fixed top-0 inset-x-0 z-50 glass-nav">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex items-center justify-between h-20">
                <!-- Logo -->
                <div class="flex items-center gap-3">
                    <div class="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <span class="text-white font-extrabold text-xl font-outfit">S</span>
                    </div>
                    <div>
                        <span class="font-extrabold text-xl tracking-tight text-white font-outfit">In<span class="text-orange-500">Kasir</span></span>
                        <span class="block text-[9px] text-gray-400 tracking-widest uppercase">Next-Gen POS</span>
                    </div>
                </div>

                <!-- Desktop Navigation Links -->
                <div class="hidden md:flex items-center gap-8">
                    <a href="#fitur" class="text-sm font-medium text-gray-300 hover:text-white transition">Fitur Unggulan</a>
                    <a href="#statistik" class="text-sm font-medium text-gray-300 hover:text-white transition">Statistik</a>
                    <a href="#pricing" class="text-sm font-medium text-gray-300 hover:text-white transition">Paket Lisensi</a>
                </div>

                <!-- CTA Auth Buttons -->
                <div class="flex items-center gap-4">
                    @auth
                        <a href="{{ url('/dashboard') }}" class="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition-all">
                            Buka Dashboard Kasir
                        </a>
                    @else
                        <a href="{{ route('login') }}" class="text-sm font-semibold text-gray-300 hover:text-white transition px-3 py-2">
                            Masuk
                        </a>
                        @if (Route::has('register'))
                            <a href="{{ route('register') }}" class="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all">
                                Coba Gratis
                            </a>
                        @endif
                    @endauth
                </div>
            </div>
        </div>
    </nav>

    <!-- Hero Section -->
    <header class="relative pt-36 pb-20 md:pt-44 md:pb-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <!-- New Feature Alert Tag -->
        <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-950/60 border border-indigo-800/40 text-xs font-semibold text-indigo-300 mb-8 animate-pulse">
            <span class="flex h-2 w-2 rounded-full bg-success"></span>
            <span>Update POS 2026: Sistem Integrasi WhatsApp Blast & Loyalty Point Aktif!</span>
        </div>

        <!-- Main Tagline -->
        <h1 class="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white mb-6 font-outfit max-w-5xl mx-auto leading-tight">
            Sistem Kasir Pintar Multi-Outlet dengan <span class="gradient-text">Personal WhatsApp Blast & Loyalitas Poin</span>
        </h1>

        <!-- Sub Description -->
        <p class="text-lg text-gray-400 max-w-3xl mx-auto mb-10 leading-relaxed">
            InKasir adalah solusi point-of-sale terintegrasi untuk bisnis retail, F&B, dan franchise. Kelola multi-outlet, pantau performa sales partner, kirim blast promosi aman, dan manfaatkan loyalti program untuk tingkatkan penjualan Anda.
        </p>

        <!-- CTA Buttons -->
        <div class="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href="{{ route('register') }}" class="w-full sm:w-auto inline-flex items-center justify-center px-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-base shadow-xl shadow-indigo-600/25 transition-all">
                Mulai Registrasi Toko Baru
            </a>
            <a href="#fitur" class="w-full sm:w-auto inline-flex items-center justify-center px-8 py-4 rounded-xl bg-gray-900 hover:bg-gray-800 text-gray-300 font-bold text-base border border-gray-800 transition-all">
                Pelajari Semua Fitur
            </a>
        </div>
    </header>

    <!-- Mockup Showcase Section -->
    <div class="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 md:-mt-8 mb-28">
        <!-- Background decorative light glow -->
        <div class="absolute -inset-1 rounded-3xl bg-gradient-to-r from-indigo-500 to-purple-600 opacity-20 blur-2xl -z-10"></div>
        <div class="absolute -top-12 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-indigo-500/20 blur-[100px] -z-10"></div>

        <div class="relative glass-card p-4 md:p-6 rounded-3xl overflow-hidden border border-gray-800/80 shadow-2xl">
            <!-- Overlapping Layout: Tablet underneath, mobile floating in front -->
            <div class="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <!-- Tablet Mockup (Left/Center) -->
                <div class="lg:col-span-8 relative">
                    <div class="rounded-2xl overflow-hidden border border-gray-700/50 shadow-2xl bg-gray-900">
                        <!-- Browser Header Control Mockup -->
                        <div class="bg-gray-800/80 px-4 py-3 border-b border-gray-900 flex items-center gap-2">
                            <span class="w-3.5 h-3.5 rounded-full bg-red-500/80"></span>
                            <span class="w-3.5 h-3.5 rounded-full bg-yellow-500/80"></span>
                            <span class="w-3.5 h-3.5 rounded-full bg-green-500/80"></span>
                            <span class="ml-4 text-[11px] text-gray-500 font-mono tracking-wider">app.inkasir.com/super-admin/laporan</span>
                        </div>
                        <img src="{{ asset('images/mockup-tablet.png') }}" alt="InKasir Tablet/Dashboard View" class="w-full object-cover aspect-video select-none pointer-events-none">
                    </div>
                </div>

                <!-- Mobile Mockup (Right) -->
                <div class="lg:col-span-4 flex justify-center lg:justify-end relative">
                    <!-- Elegant Phone Frame wrapper -->
                    <div class="relative w-[280px] sm:w-[300px] border-[6px] border-gray-800 rounded-[38px] shadow-2xl bg-gray-950 overflow-hidden transform lg:rotate-2 hover:rotate-0 transition-transform duration-500 shadow-indigo-500/10">
                        <!-- Speaker & Camera notch -->
                        <div class="absolute top-0 inset-x-0 h-4 bg-gray-800 flex justify-center items-center z-20">
                            <span class="w-16 h-1 rounded-full bg-gray-900"></span>
                        </div>
                        <!-- Screen mockup -->
                        <div class="pt-3 rounded-[32px] overflow-hidden">
                            <img src="{{ asset('images/mockup-mobile.png') }}" alt="InKasir Mobile POS View" class="w-full object-cover select-none pointer-events-none">
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Features highlights floating below the mockups inside the showcase -->
            <div class="mt-8 pt-8 border-t border-gray-800/60 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                <div class="p-4 rounded-xl hover:bg-gray-900/40 transition">
                    <span class="block text-2xl mb-1">📱</span>
                    <span class="text-xs font-bold text-gray-300 block">Responsive Web & Mobile</span>
                    <span class="text-[11px] text-gray-500">Tampilan mobile friendly untuk HP & Tablet</span>
                </div>
                <div class="p-4 rounded-xl hover:bg-gray-900/40 transition">
                    <span class="block text-2xl mb-1">📊</span>
                    <span class="text-xs font-bold text-gray-300 block">Laporan Real-Time</span>
                    <span class="text-[11px] text-gray-500">Omset, laba, stok, dan PPOB terupdate</span>
                </div>
                <div class="p-4 rounded-xl hover:bg-gray-900/40 transition">
                    <span class="block text-2xl mb-1">⚡</span>
                    <span class="text-xs font-bold text-gray-300 block">POS Transaksi Instan</span>
                    <span class="text-[11px] text-gray-500">Sederhana, cepat, dan mudah dipahami</span>
                </div>
                <div class="p-4 rounded-xl hover:bg-gray-900/40 transition">
                    <span class="block text-2xl mb-1">⚙️</span>
                    <span class="text-xs font-bold text-gray-300 block">Pengaturan Pusat</span>
                    <span class="text-[11px] text-gray-500">Semua cabang terhubung otomatis</span>
                </div>
            </div>
        </div>
    </div>

    <!-- Core Features Grid Section -->
    <section id="fitur" class="py-20 bg-gray-950/40 border-y border-gray-900 relative">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <!-- Section Header -->
            <div class="text-center mb-16 max-w-3xl mx-auto">
                <h2 class="text-base font-semibold text-indigo-400 uppercase tracking-widest">Fitur Lengkap Aplikasi</h2>
                <p class="mt-2 text-3xl font-extrabold text-white font-outfit sm:text-4xl">
                    Semua yang Anda Butuhkan untuk Skala Bisnis Lebih Besar
                </p>
                <p class="mt-4 text-gray-400">
                    Dari operasional kasir harian hingga otomatisasi pemasaran WhatsApp dan loyalitas pelanggan, semuanya dalam satu dasbor.
                </p>
            </div>

            <!-- Grid Content -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                
                <!-- Fitur 1: POS Kasir Multi-Outlet -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <rect x="2" y="5" width="20" height="14" rx="2" ry="2"/>
                            <line x1="2" y1="10" x2="22" y2="10"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">POS Kasir Multi-Outlet</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Sistem kasir super cepat, scan barcode, split bills, printer thermal/bluetooth, diskon, dan serah terima shift kasir.
                    </p>
                </div>

                <!-- Fitur 2: Dashboard & Analisis AI -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-purple-600/10 border border-purple-500/20 flex items-center justify-center text-purple-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <rect x="4" y="4" width="16" height="16" rx="2" ry="2"/>
                            <rect x="9" y="9" width="6" height="6"/>
                            <line x1="9" y1="1" x2="9" y2="4"/>
                            <line x1="15" y1="1" x2="15" y2="4"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Dashboard & Analisis AI</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Lacak performa bisnis harian secara terpadu. InKasir AI Analyst memproses omset, laba, dan stok secara cerdas.
                    </p>
                </div>

                <!-- Fitur 3: Multi-Outlet & Cabang -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-orange-600/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                            <polyline points="9 22 9 12 15 12 15 22"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Multi-Outlet & Cabang</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Kelola operasional dan sinkronkan data penjualan banyak cabang toko secara terpusat dalam satu dasbor.
                    </p>
                </div>

                <!-- Fitur 4: F&B QR Order -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-cyan-600/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="3" width="7" height="7" />
                            <rect x="14" y="3" width="7" height="7" />
                            <rect x="3" y="14" width="7" height="7" />
                            <rect x="14" y="14" width="7" height="7" />
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">F&B QR Order (Meja)</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Sistem pemesanan mandiri pelanggan via scan QR meja. Mengurangi antrean dan mempercepat pesanan masuk dapur.
                    </p>
                </div>

                <!-- Fitur 5: Manajemen Produk & Stok -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-emerald-600/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Manajemen Produk & Stok</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Kelola ribuan SKU produk, atur kategori, pantau stok masuk/keluar, dan lacak produk kadaluarsa secara otomatis.
                    </p>
                </div>

                <!-- Fitur 6: Gudang & Purchase Order -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-rose-600/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Gudang & Purchase Order</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Pencatatan Purchase Order (PO) pemasok, stock opname digital tanpa tutup toko, dan riwayat penyesuaian stok.
                    </p>
                </div>

                <!-- Fitur 7: Kepegawaian & Shift -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                            <circle cx="9" cy="7" r="4"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Kepegawaian & Shift</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Kelola data staf kasir dan manajer, pembagian shift kerja, hingga laporan detail serah terima uang masing-masing tim.
                    </p>
                </div>

                <!-- Fitur 8: Absensi Selfie & GPS -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-amber-600/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                            <circle cx="12" cy="13" r="4"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Absensi Selfie & GPS</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Verifikasi kehadiran karyawan dengan foto selfie (face check) dan deteksi GPS presisi langsung dari handphone.
                    </p>
                </div>

                <!-- Fitur 9: Loyalty & Poin Member -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-yellow-600/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="8" r="7"/>
                            <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Loyalty & Poin Member</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Sistem membership otomatis dengan tingkat tiering (Silver, Gold, Platinum) dan kalkulasi cashback poin loyalitas.
                    </p>
                </div>

                <!-- Fitur 10: Kasbon & Piutang -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <line x1="8" y1="6" x2="21" y2="6"/>
                            <line x1="8" y1="12" x2="21" y2="12"/>
                            <line x1="8" y1="18" x2="21" y2="18"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Kasbon & Piutang</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Catat piutang pelanggan (kasbon) secara tertib dengan rekaman history jatuh tempo yang terintegrasi di meja kasir.
                    </p>
                </div>

                <!-- Fitur 11: Keuangan Pribadi (Wallet) -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-1" />
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Keuangan Pribadi (Wallet)</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Catat pengeluaran & pemasukan non-operasional toko secara terpisah untuk menjaga kesehatan finansial owner.
                    </p>
                </div>

                <!-- Fitur 12: WhatsApp Gateway & Blast -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-green-600/10 border border-green-500/20 flex items-center justify-center text-green-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">WhatsApp Gateway & Blast</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Hubungkan WhatsApp toko Anda untuk kirim struk belanja otomatis, notifikasi stok, dan blast promosi massal yang aman.
                    </p>
                </div>

                <!-- Fitur 13: QRIS Terpusat (Xendit) -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-teal-600/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">QRIS Terpusat (Xendit)</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Terima pembayaran digital nontunai (GoPay, OVO, Dana, ShopeePay) dengan QRIS Terpusat yang didukung penuh oleh Xendit.
                    </p>
                </div>

                <!-- Fitur 14: Rekap Kas Harian (EOD) -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-lime-600/10 border border-lime-500/20 flex items-center justify-center text-lime-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="4" width="18" height="16" rx="2" />
                            <line x1="9" y1="9" x2="15" y2="9" />
                            <line x1="9" y1="13" x2="15" y2="13" />
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Rekap Kas Harian (EOD)</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Tutup buku kas harian kasir secara otomatis untuk pencocokan uang fisik dan mendeteksi selisih kas dengan cepat.
                    </p>
                </div>

                <!-- Fitur 15: Sinkronisasi Offline -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-sky-600/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
                            <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
                            <line x1="12" y1="20" x2="12.01" y2="20"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Sinkronisasi Offline</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Tetap bisa bertransaksi kasir meskipun internet terputus. Data otomatis disinkronkan ke cloud saat online kembali.
                    </p>
                </div>

            </div>
        </div>
    </section>

    <!-- Statistik Section -->
    <section id="statistik" class="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="p-8 md:p-12 rounded-3xl bg-gradient-to-tr from-gray-900 via-indigo-950/20 to-gray-900 border border-gray-800 text-center">
            <h2 class="text-base font-semibold text-indigo-400 uppercase tracking-widest mb-2">Skala Pertumbuhan Kami</h2>
            <p class="text-3xl sm:text-4xl font-extrabold text-white mb-12 font-outfit">Telah Dipercaya oleh Ratusan Merchant Indonesia</p>
            
            <div class="grid grid-cols-2 md:grid-cols-4 gap-8">
                <div>
                    <div class="text-4xl lg:text-5xl font-extrabold text-indigo-400 font-outfit">500+</div>
                    <div class="text-sm text-gray-400 mt-2">Outlet Terdaftar</div>
                </div>
                <div>
                    <div class="text-4xl lg:text-5xl font-extrabold text-indigo-400 font-outfit">10K+</div>
                    <div class="text-sm text-gray-400 mt-2">Transaksi Harian</div>
                </div>
                <div>
                    <div class="text-4xl lg:text-5xl font-extrabold text-indigo-400 font-outfit">99.9%</div>
                    <div class="text-sm text-gray-400 mt-2">Server Uptime</div>
                </div>
                <div>
                    <div class="text-4xl lg:text-5xl font-extrabold text-indigo-400 font-outfit">24/7</div>
                    <div class="text-sm text-gray-400 mt-2">Dukungan Responsif</div>
                </div>
            </div>
        </div>
    </section>

    <!-- Pricing Section -->
    <section id="pricing" class="py-20 bg-gray-950/20 border-t border-gray-900">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="text-center mb-16 max-w-3xl mx-auto">
                <h2 class="text-base font-semibold text-indigo-400 uppercase tracking-widest">Pilih Paket Usaha Anda</h2>
                <p class="mt-2 text-3xl font-extrabold text-white font-outfit sm:text-4xl">Skema Lisensi yang Fleksibel & Hemat</p>
                <p class="mt-4 text-gray-400">Gunakan kupon potongan harga saat pendaftaran atau perpanjangan lisensi Anda.</p>
            </div>

            <!-- Plan Cards -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                <!-- Paket Starter -->
                <div class="glass-card p-8 rounded-2xl flex flex-col justify-between">
                    <div>
                        <span class="text-xs font-bold text-indigo-400 uppercase tracking-wider block mb-2">Starter</span>
                        <h4 class="text-3xl font-bold text-white mb-4">Rp 99.000<span class="text-xs text-gray-400 font-normal"> / bulan</span></h4>
                        <p class="text-gray-400 text-sm mb-6">Sangat cocok untuk UMKM baru yang merintis toko tunggal.</p>
                        <ul class="space-y-3 text-sm text-gray-300 mb-8">
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> 1 Outlet Kasir POS</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Laporan Stok Standar</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Pembayaran Tunai & QRIS</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> 50 Member Terdaftar</li>
                        </ul>
                    </div>
                    <a href="{{ route('register') }}" class="w-full text-center py-3 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold transition-all">Pilih Paket Starter</a>
                </div>

                <!-- Paket Pro (Recommended) -->
                <div class="glass-card p-8 rounded-2xl flex flex-col justify-between border-indigo-500/30 shadow-indigo-950/20 shadow-2xl relative overflow-hidden">
                    <div class="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] uppercase font-bold tracking-widest px-4 py-1.5 rounded-bl-xl">Paling Populer</div>
                    <div>
                        <span class="text-xs font-bold text-indigo-400 uppercase tracking-wider block mb-2">Pro Business</span>
                        <h4 class="text-3xl font-bold text-white mb-4">Rp 199.000<span class="text-xs text-gray-400 font-normal"> / bulan</span></h4>
                        <p class="text-gray-400 text-sm mb-6">Pilihan utama bagi bisnis berkembang dengan multi-cabang.</p>
                        <ul class="space-y-3 text-sm text-gray-300 mb-8">
                            <li class="flex items-center gap-2 text-indigo-300 font-medium"><span class="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-ping"></span> Integrasi InWhatsApp Gateway</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Hingga 5 Cabang Outlet</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Sistem Poin & Tiering Member</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Peringatan Inventori Otomatis</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Layanan PPOB Aktif</li>
                        </ul>
                    </div>
                    <a href="{{ route('register') }}" class="w-full text-center py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 transition-all">Pilih Paket Pro</a>
                </div>

                <!-- Paket Enterprise -->
                <div class="glass-card p-8 rounded-2xl flex flex-col justify-between">
                    <div>
                        <span class="text-xs font-bold text-indigo-400 uppercase tracking-wider block mb-2">Enterprise</span>
                        <h4 class="text-3xl font-bold text-white mb-4">Rp 399.000<span class="text-xs text-gray-400 font-normal"> / bulan</span></h4>
                        <p class="text-gray-400 text-sm mb-6">Skala besar, integrasi penuh, API akses, dan dukungan prioritas.</p>
                        <ul class="space-y-3 text-sm text-gray-300 mb-8">
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Outlet Tidak Terbatas</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> WhatsApp Blast Massal</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Custom Branding & Logo</li>
                            <li class="flex items-center gap-2"><span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span> Dedicated Account Manager</li>
                        </ul>
                    </div>
                    <a href="{{ route('register') }}" class="w-full text-center py-3 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold transition-all">Hubungi Tim Sales</a>
                </div>
            </div>
        </div>
    </section>

    <!-- Footer -->
    <footer class="py-12 border-t border-gray-900 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <!-- Logo footer -->
        <div class="flex items-center gap-3">
            <div class="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center">
                <span class="text-white font-extrabold text-sm">S</span>
            </div>
            <span class="font-bold text-sm tracking-tight text-white font-outfit">InKasir &copy; 2026.</span>
        </div>
        <p class="text-xs text-gray-500 text-center md:text-right">
            Dibuat secara profesional untuk memajukan ritel nasional dengan sistem kasir POS, Messaging, dan Loyalitas terintegrasi.
        </p>
    </footer>

</body>
</html>
