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
                
                <!-- Fitur 1: Omnichannel POS -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-6">
                        <!-- Icon Shopping Cart -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Kasir POS Multi-Outlet</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Sistem kasir super cepat terintegrasi barcode scanner, multi-terminal, split bills, kustomisasi struk thermal, dan pengelolaan stok real-time antar cabang.
                    </p>
                </div>

                <!-- Fitur 2: Personal WhatsApp Gateway (InWhatsApp) -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-emerald-600/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6">
                        <!-- Icon Phone -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">WhatsApp & Email Gateway</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Gunakan akun WhatsApp toko Anda sendiri untuk mengirim struk transaksi digital, kode kupon diskon, dan nota berdesain premium langsung ke WhatsApp pelanggan.
                    </p>
                </div>

                <!-- Fitur 3: Loyalty Program & Member Point -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-amber-600/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-6">
                        <!-- Icon Trophy -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5a2 2 0 10-2 2h2zm-2 4h4M9 16h6"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Loyalty Program (Member Poin)</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Sistem loyalitas otomatis dengan pembagian tingkat tiering (Silver, Gold, Platinum). Dapatkan cashback poin dan kalkulasi otomatis potongan harga saat checkout kasir.
                    </p>
                </div>

                <!-- Fitur 4: WhatsApp Blast Aman & Terjadwal -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-6">
                        <!-- Icon Chat Alt -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Safe WhatsApp Blast</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Kirim promosi massal aman ke semua pelanggan dengan jeda delay dinamis pencegah blokir. Dilengkapi tag personalisasi otomatis seperti nama dan total poin member.
                    </p>
                </div>

                <!-- Fitur 5: Smart Inventory & Stock Alert -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-rose-600/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-6">
                        <!-- Icon Exclamation -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Analisis & Peringatan Stok</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Pantau pergerakan inventori secara cerdas. Dapatkan notifikasi WhatsApp dan email otomatis ketika stok produk menipis agar rantai pasokan toko tetap terjaga.
                    </p>
                </div>

                <!-- Fitur 6: Layanan PPOB & Top Up Digital -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-sky-600/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                        <!-- Icon Lightning Bolt -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Integrasi PPOB Digiflazz</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Jual pulsa, paket data, token listrik, dan pembayaran tagihan bulanan langsung di meja kasir Anda. Dapatkan margin tambahan untuk keuntungan toko.
                    </p>
                </div>

                <!-- Fitur 7: Kemitraan Sales & Referral -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-6">
                        <!-- Icon Users -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Sistem Mitra Sales & Kupon</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Sistem komisi agen sales terafiliasi dengan pencatatan rekening bank lengkap, penarikan saldo saldo komisi terjadwal, dan diskon kupon bagi registrasi tenant baru.
                    </p>
                </div>

                <!-- Fitur 8: QRIS Dinamis & Gerbang Pembayaran -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-teal-600/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-6">
                        <!-- Icon Credit Card -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">QRIS & Payment Gateway</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Terima pembayaran digital QRIS manual terupload maupun auto-generate via iPaymu untuk kenyamanan pembeli melakukan transaksi nontunai yang instan.
                    </p>
                </div>

                <!-- Fitur 9: Laporan Finansial Komprehensif -->
                <div class="glass-card p-8 rounded-2xl glow-effect">
                    <div class="h-12 w-12 rounded-xl bg-pink-600/10 border border-pink-500/20 flex items-center justify-center text-pink-400 mb-6">
                        <!-- Icon Presentation -->
                        <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
                        </svg>
                    </div>
                    <h3 class="text-xl font-bold text-white mb-3">Laporan Laba/Rugi & Grafik</h3>
                    <p class="text-gray-400 text-sm leading-relaxed">
                        Lihat omset kotor, keuntungan bersih, grafik komparatif mingguan, performa kasir harian, serta produk paling laku di setiap cabang outlet usaha Anda.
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
