import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  RefreshCw, 
  CreditCard, 
  Truck, 
  ArrowRight, 
  Check, 
  Store, 
  Layers, 
  Globe, 
  MessageSquare,
  HelpCircle
} from 'lucide-react';

export default function LandingPage() {
  const features = [
    {
      icon: <RefreshCw className="w-8 h-8 text-indigo-400" />,
      title: "Sinkronisasi POS Real-Time",
      description: "Stok produk fisik di kasir toko (InKasir) dan e-commerce online Anda selalu terhubung otomatis. Cegah overselling secara instan."
    },
    {
      icon: <Layers className="w-8 h-8 text-emerald-400" />,
      title: "Integrasi Multi-Channel",
      description: "Hubungkan toko Anda dengan TikTok Shop. Tarik katalog, sinkronisasi stok real-time, dan import pesanan langsung dari satu tempat."
    },
    {
      icon: <CreditCard className="w-8 h-8 text-purple-400" />,
      title: "Pembayaran Otomatis QRIS",
      description: "Layanan checkout online aman yang mendukung QRIS Nobu via Duitku Gateway. Pembayaran pembeli langsung diverifikasi oleh sistem."
    },
    {
      icon: <Truck className="w-8 h-8 text-sky-400" />,
      title: "Ongkir Real-Time Otomatis",
      description: "Perhitungan tarif ongkos kirim otomatis yang terintegrasi kurir lokal ternama Indonesia seperti JNE, POS, TIKI, SiCepat, dan J&T."
    }
  ];

  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(true);

  useEffect(() => {
    fetch('http://localhost:8001/api/public/plans')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setPlans(data);
        }
      })
      .catch(err => console.error('Error fetching plans:', err))
      .finally(() => setLoadingPlans(false));
  }, []);

  const fallbackPlans = [
    {
      name: "Starter Trial",
      price: "0",
      period: "30 Hari Pertama",
      description: "Mulai merambah dunia digital dan rasakan kemudahan e-commerce instan tanpa biaya.",
      features: [
        "1 Outlet / Cabang Utama",
        "Hingga 100 Produk Aktif",
        "E-Commerce Storefront Instan",
        "Metode Pembayaran Demo/Manual",
        "Sertifikat SSL & Subdomain Standar"
      ],
      buttonText: "Coba Gratis Sekarang",
      link: "#/register?plan=starter-trial",
      primary: false
    },
    {
      name: "Premium Merchant",
      price: "50.000",
      period: "bulan",
      description: "Solusi lengkap dan terintegrasi untuk melipatgandakan omset penjualan digital Anda.",
      features: [
        "Semua fitur paket Starter",
        "Produk & Varian Tanpa Batas",
        "Integrasi Penuh TikTok Shop",
        "Gateway Pembayaran QRIS & Duitku",
        "Ongkir Otomatis RajaOngkir",
        "Statistik Penjualan & Omset Real-time",
        "Dukungan WhatsApp Notification"
      ],
      buttonText: "Mulai Langganan",
      link: "#/register?plan=premium-merchant",
      primary: true
    },
    {
      name: "Enterprise Custom",
      price: "Custom",
      period: "tahunan",
      description: "Performa maksimal dan branding eksklusif untuk korporasi ritel multi-cabang.",
      features: [
        "Semua fitur paket Premium",
        "Custom Domain Pribadi (contoh.com)",
        "Custom Layout & Tema Storefront",
        "Prioritas Server Bandwidth Tinggi",
        "API Akses Khusus untuk Integrasi",
        "Dedicated Account Manager 24/7"
      ],
      buttonText: "Hubungi Penjualan",
      link: "mailto:sales@pos-system.id?subject=Tanya%20InMarketplace%20Enterprise",
      primary: false
    }
  ];

  const displayPlans = plans.length > 0 ? plans.map(p => {
    let priceText = new Intl.NumberFormat('id-ID').format(parseFloat(p.price_monthly));
    let periodText = 'bulan';
    let btnText = 'Mulai Langganan';
    let btnLink = `#/register?plan=${p.slug}`;

    if (parseFloat(p.price_monthly) === 0) {
      priceText = '0';
      periodText = p.has_trial ? `${p.trial_days} Hari` : 'selamanya';
      btnText = 'Coba Gratis Sekarang';
    } else if (p.slug === 'enterprise-custom') {
      priceText = 'Custom';
      periodText = 'tahunan';
      btnText = 'Hubungi Penjualan';
      btnLink = 'mailto:sales@pos-system.id?subject=Tanya%20InMarketplace%20Enterprise';
    }

    return {
      name: p.name,
      price: priceText,
      period: periodText,
      description: p.description,
      features: Array.isArray(p.features) ? p.features : [],
      buttonText: btnText,
      link: btnLink,
      primary: p.slug === 'premium-merchant'
    };
  }) : fallbackPlans;

  return (
    <div className="min-h-screen bg-[#0b0f19] text-gray-100 font-sans selection:bg-indigo-500 selection:text-white">
      {/* Background decorations */}
      <div className="absolute top-[-10%] left-[-15%] w-[50%] h-[50%] rounded-full bg-indigo-500/10 blur-[150px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-15%] w-[50%] h-[50%] rounded-full bg-purple-500/5 blur-[150px] pointer-events-none"></div>

      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-[#0b0f19]/80 backdrop-blur-md border-b border-white/5 py-4 px-6 md:px-12 flex justify-between items-center transition-all">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-xl">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-white">InMarketplace</span>
        </div>
        
        <div className="hidden md:flex items-center gap-8 text-sm font-semibold text-gray-400">
          <a href="#features" className="hover:text-white transition-colors">Fitur</a>
          <a href="#integrations" className="hover:text-white transition-colors">Integrasi</a>
          <a href="#pricing" className="hover:text-white transition-colors">Harga</a>
          <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
        </div>

        <div className="flex items-center gap-4">
          <a 
            href="#/login" 
            className="px-4 py-2 text-sm font-bold text-gray-300 hover:text-white transition-colors"
          >
            Masuk
          </a>
          <a 
            href="#/register" 
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
          >
            Daftar Gratis
          </a>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-20 pb-24 px-6 md:px-12 text-center max-w-5xl mx-auto space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-indigo-400 bg-indigo-500/10 rounded-full border border-indigo-500/20">
          <Globe className="w-3.5 h-3.5" />
          PLATFORM E-COMMERCE INSTAN SEBAGAI SAAS & ADD-ON
        </div>
        
        <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-none">
          Ubah Toko Fisik Anda Menjadi <br />
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-400 bg-clip-text text-transparent">
            E-Commerce Instan Siap Pakai
          </span>
        </h1>
        
        <p className="text-base md:text-lg text-gray-400 max-w-2xl mx-auto font-light leading-relaxed">
          Hubungkan stok toko POS kasir Anda dengan e-commerce online secara real-time. Kelola produk, inventaris fisik, penjualan e-commerce, dan integrasi TikTok Shop dalam satu dasbor terpusat.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <a 
            href="#/register" 
            className="w-full sm:w-auto px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-md transition-all shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 active:scale-95"
          >
            Coba 30 Hari Trial Gratis
            <ArrowRight className="w-5 h-5" />
          </a>
          <a 
            href="#features" 
            className="w-full sm:w-auto px-8 py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold rounded-2xl text-md transition-all flex items-center justify-center"
          >
            Pelajari Fitur
          </a>
        </div>

        {/* High fidelity mockup decoration */}
        <div className="pt-12 relative">
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19] to-transparent z-10 h-32 bottom-0"></div>
          <div className="bg-white/5 border border-white/10 p-2 rounded-3xl overflow-hidden shadow-2xl relative">
            <div className="bg-slate-950/80 rounded-2xl overflow-hidden aspect-[16/9] flex items-center justify-center">
              <img 
                src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&q=80&w=1200" 
                alt="InMarketplace SaaS Dashboard Mockup" 
                className="w-full h-full object-cover opacity-60 filter saturate-100"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 space-y-4">
                <Store className="w-16 h-16 text-indigo-400 animate-pulse" />
                <h3 className="text-xl md:text-2xl font-bold text-white">Visualisasikan Katalog & Penjualan Digital</h3>
                <p className="text-xs md:text-sm text-gray-400 max-w-md">Koneksi API real-time menyuplai stok kasir fisik Anda langsung ke halaman web toko online.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flexible Model Section */}
      <section className="bg-white/5 border-y border-white/5 py-20 px-6 md:px-12">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h2 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
              Satu Platform SaaS, <br/>Dua Pilihan Penggunaan
            </h2>
            <p className="text-gray-400 font-light leading-relaxed">
              InMarketplace didesain fleksibel agar cocok untuk bisnis e-commerce murni maupun merchant offline retail yang ingin Go-Digital.
            </p>
            <div className="space-y-4 pt-2">
              <div className="flex gap-4">
                <div className="p-2 h-fit bg-indigo-500/10 text-indigo-400 rounded-lg">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-white">1. Akun Standalone InMarketplace</h4>
                  <p className="text-xs text-gray-400 mt-1">Daftar secara mandiri, unggah katalog, kelola pemesanan, dan gunakan e-commerce instan Anda sebagai web toko online utama.</p>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="p-2 h-fit bg-emerald-500/10 text-emerald-400 rounded-lg">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-white">2. Integrasi Add-On Modul InKasir</h4>
                  <p className="text-xs text-gray-400 mt-1">Gunakan InMarketplace sebagai modul tambahan di dalam POS kasir Anda. Semua interaksi disuplai melalui API sehingga produk & transaksi sinkron otomatis.</p>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-indigo-950/20 border border-indigo-500/10 p-8 rounded-3xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl"></div>
            <h3 className="font-bold text-lg text-white">Ingin Integrasi Dengan InKasir?</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Jika Anda merupakan pelanggan InKasir POS, Anda hanya perlu pergi ke menu **Modul / Add-ons** pada dasbor admin InKasir Anda, aktifkan **InMarketplace (E-Commerce)**, dan kelola modul secara langsung tanpa mendaftar ulang.
            </p>
            <div className="pt-2">
              <a 
                href="http://localhost:8000" 
                target="_blank" 
                rel="noreferrer" 
                className="inline-flex items-center gap-1.5 text-xs text-indigo-400 font-bold hover:text-indigo-300"
              >
                Buka Aplikasi InKasir
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-6 md:px-12 max-w-6xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <h2 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight">Fitur Unggulan Platform</h2>
          <p className="text-sm md:text-base text-gray-400 max-w-xl mx-auto font-light">
            InMarketplace dilengkapi beragam fitur premium untuk meningkatkan efisiensi operasional penjualan online Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feat, idx) => (
            <div 
              key={idx} 
              className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-4 hover:border-white/10 transition-all group"
            >
              <div className="p-3 bg-white/5 rounded-2xl w-fit group-hover:scale-110 transition-transform">
                {feat.icon}
              </div>
              <h3 className="font-bold text-white text-md">{feat.title}</h3>
              <p className="text-xs text-gray-400 font-light leading-relaxed">{feat.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Integrations Section */}
      <section id="integrations" className="bg-white/5 border-y border-white/5 py-20 px-6 md:px-12 text-center">
        <div className="max-w-4xl mx-auto space-y-8">
          <h2 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">Koneksi Otomatis ke TikTok Shop</h2>
          <p className="text-sm text-gray-400 font-light leading-relaxed">
            InMarketplace terhubung secara resmi ke TikTok Shop API. Anda dapat mengimpor produk dari TikTok ke e-commerce Anda, lalu disinkronkan ke POS InKasir secara real-time. Pesanan dari TikTok juga otomatis terdata di menu kasir POS.
          </p>
          <div className="flex flex-wrap justify-center items-center gap-8 pt-4 opacity-75">
            <span className="font-extrabold text-xl tracking-tight text-white flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-indigo-400" /> TikTok Shop
            </span>
            <span className="text-gray-600 text-2xl font-light">|</span>
            <span className="font-extrabold text-xl tracking-tight text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-400" /> InKasir POS
            </span>
            <span className="text-gray-600 text-2xl font-light">|</span>
            <span className="font-extrabold text-xl tracking-tight text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-purple-400" /> Duitku QRIS
            </span>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 px-6 md:px-12 max-w-6xl mx-auto space-y-16">
        <div className="text-center space-y-4">
          <h2 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight">Pilih Paket Langganan</h2>
          <p className="text-sm md:text-base text-gray-400 max-w-xl mx-auto font-light">
            Mulai dengan trial gratis dan pilih paket yang sesuai dengan volume transaksi bisnis digital Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {displayPlans.map((plan, idx) => (
            <div 
              key={idx}
              className={`rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden transition-all ${
                plan.primary 
                  ? 'bg-indigo-950/20 border-2 border-indigo-500 shadow-xl shadow-indigo-500/5' 
                  : 'bg-white/5 border border-white/5 hover:border-white/10'
              }`}
            >
              {plan.primary && (
                <div className="absolute top-4 right-4 bg-indigo-500 text-white font-extrabold text-[9px] px-2.5 py-1 rounded-full uppercase tracking-wider">
                  Terpopuler
                </div>
              )}
              
              <div className="space-y-6">
                <div>
                  <h3 className="font-bold text-white text-lg">{plan.name}</h3>
                  <p className="text-xs text-gray-400 font-light mt-1.5 leading-relaxed">{plan.description}</p>
                </div>

                <div className="flex items-baseline gap-1 text-white border-b border-white/5 pb-6">
                  {plan.price !== 'Custom' && <span className="text-xs text-gray-400 font-bold">Rp</span>}
                  <span className="text-3xl font-extrabold">{plan.price}</span>
                  <span className="text-xs text-gray-400 font-semibold">/ {plan.period}</span>
                </div>

                <ul className="space-y-3.5 text-xs text-gray-300">
                  {plan.features.map((feat, fidx) => (
                    <li key={fidx} className="flex gap-2.5 items-center">
                      <Check className={`w-4 h-4 shrink-0 ${plan.primary ? 'text-indigo-400' : 'text-emerald-400'}`} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-8">
                <a 
                  href={plan.link}
                  className={`w-full py-3 px-4 rounded-xl text-xs font-bold text-center block transition-all active:scale-95 ${
                    plan.primary 
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/20' 
                      : 'bg-white/5 hover:bg-white/10 text-white border border-white/10'
                  }`}
                >
                  {plan.buttonText}
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="bg-white/5 border-t border-white/5 py-24 px-6 md:px-12">
        <div className="max-w-4xl mx-auto space-y-12">
          <div className="text-center space-y-4">
            <h2 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">Pertanyaan Umum (FAQ)</h2>
            <p className="text-xs text-gray-400 max-w-md mx-auto">Jawaban singkat untuk beberapa pertanyaan paling umum mengenai InMarketplace.</p>
          </div>

          <div className="space-y-6">
            <div className="p-6 bg-white/5 border border-white/5 rounded-2xl">
              <h4 className="font-bold text-white text-sm flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                Bagaimana cara menghubungkan InMarketplace dengan InKasir?
              </h4>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Anda hanya perlu login ke dasbor InKasir, masuk ke menu **Modul**, lalu klik tombol aktifkan pada modul **InMarketplace**. Setelah pembayaran lisensi dikonfirmasi, data outlet Anda akan langsung tersinkronisasi.
              </p>
            </div>

            <div className="p-6 bg-white/5 border border-white/5 rounded-2xl">
              <h4 className="font-bold text-white text-sm flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                Apakah saya harus menggunakan InKasir untuk menggunakan InMarketplace?
              </h4>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Tidak. Anda dapat menggunakan InMarketplace secara **standalone** (mandiri). Cukup klik tombol daftar gratis di landing page ini untuk membuat toko online instan terpisah.
              </p>
            </div>

            <div className="p-6 bg-white/5 border border-white/5 rounded-2xl">
              <h4 className="font-bold text-white text-sm flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                Metode pembayaran apa saja yang didukung oleh checkout toko online?
              </h4>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Toko online Anda mendukung opsi QRIS Nobu otomatis, Transfer Bank VA, dan Mock pembayaran demo jika Anda ingin melakukan pengujian tanpa uang sungguhan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Bottom */}
      <section className="py-20 px-6 text-center space-y-6 max-w-xl mx-auto">
        <h2 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">Siap Kembangkan Bisnis Anda?</h2>
        <p className="text-xs text-gray-400 leading-relaxed">
          Bergabunglah dengan ribuan merchant lainnya yang telah mendigitalisasi outlet penjualan mereka secara efisien.
        </p>
        <div>
          <a 
            href="#/register" 
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
          >
            Mulai Registrasi Sekarang
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 px-6 text-center text-xs text-gray-500 space-y-2">
        <p className="font-semibold text-gray-400">© 2026 InMarketplace SaaS Platform. All rights reserved.</p>
        <p>Didukung oleh infrastruktur pembayaran Duitku & notifikasi otomatis InWhatsApp.</p>
      </footer>
    </div>
  );
}
