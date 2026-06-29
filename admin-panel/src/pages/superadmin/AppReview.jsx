import React, { useState, useEffect } from 'react';
import { Card, Checkbox, Progress, Collapse, Input, Space, Tag, Alert, Row, Col, Typography, Badge, Button, Divider, Tooltip } from 'antd';
import { 
  CheckCircleOutlined, 
  FileSearchOutlined, 
  PlayCircleOutlined, 
  DatabaseOutlined, 
  SearchOutlined, 
  ReloadOutlined,
  InfoCircleOutlined,
  AlertOutlined,
  RocketOutlined,
  WhatsAppOutlined,
  CompassOutlined,
  ShoppingCartOutlined,
  SyncOutlined,
  UserOutlined,
  MobileOutlined
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;
const { Panel } = Collapse;

// Detailed Checklist Data based on app_review_checklist.docx & WhatsApp Gateway
const CHECKLIST_DATA = [
  // 1. Landing Page, Registrasi & Onboarding
  {
    id: 'lnd_1',
    category: '1. Landing Page, Registrasi & Onboarding',
    title: 'Landing Page Premium',
    action: 'Akses root URL http://localhost:5173/',
    expected: 'Landing page premium tampil lengkap dengan daftar paket harga langganan.',
    location: 'LandingPage.jsx',
    type: 'Frontend'
  },
  {
    id: 'lnd_2',
    category: '1. Landing Page, Registrasi & Onboarding',
    title: 'Registrasi Toko Baru',
    action: 'Klik tombol daftar, isi form tenant, email, password, dan nama cabang utama.',
    expected: 'Akun tenant dan cabang utama berhasil terbuat di database.',
    location: 'RegisterPage.jsx, RegistrationController.php',
    type: 'Fullstack'
  },
  {
    id: 'lnd_3',
    category: '1. Landing Page, Registrasi & Onboarding',
    title: 'Pengiriman & Verifikasi OTP',
    action: 'Masukkan nomor WhatsApp, picu kirim OTP, lalu verifikasi menggunakan kode OTP.',
    expected: 'OTP terkirim via gateway (cek log) dan verifikasi status berhasil.',
    location: 'OtpController.php, InWhatsApp',
    type: 'Backend'
  },
  {
    id: 'lnd_4',
    category: '1. Landing Page, Registrasi & Onboarding',
    title: 'Kupon Registrasi',
    action: 'Masukkan kode kupon promo saat registrasi baru.',
    expected: 'Sistem mendeteksi kupon valid/invalid dan memotong biaya langganan awal.',
    location: 'RegistrationController.php, Coupon.php',
    type: 'Backend'
  },

  // 2. Super Admin Panel
  {
    id: 'sad_1',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Manajemen Tenant (Toko)',
    action: 'Lihat daftar tenant, ubah status (active/inactive), reset password tenant.',
    expected: 'Perubahan status tenant memblokir/mengizinkan akses login secara instan.',
    location: 'TenantController.php, TenantManagement.jsx',
    type: 'Fullstack'
  },
  {
    id: 'sad_2',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Login Impersonate',
    action: 'Klik tombol "Impersonate" pada salah satu tenant di tabel.',
    expected: 'Superadmin langsung login ke dashboard tenant terpilih secara otomatis tanpa password.',
    location: 'TenantController.php, TenantManagement.jsx',
    type: 'Fullstack'
  },
  {
    id: 'sad_3',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Paket Langganan & Lisensi',
    action: 'Buat/edit paket subscription, tentukan harga, durasi, dan fitur yang aktif.',
    expected: 'Paket baru langsung muncul di opsi upgrade tenant admin.',
    location: 'SubscriptionController.php, PlanManagement.jsx',
    type: 'Fullstack'
  },
  {
    id: 'sad_4',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Kupon & Diskon Langganan',
    action: 'Tambah kupon baru, batasi jumlah penggunaan, atau tentukan masa kedaluwarsa.',
    expected: 'Kupon hanya bisa digunakan sesuai kriteria yang dibuat.',
    location: 'SubscriptionController.php, CouponManagement.jsx',
    type: 'Fullstack'
  },
  {
    id: 'sad_5',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Integrasi PPOB Digiflazz',
    action: 'Cek saldo Digiflazz, sinkronisasi produk PPOB, atur harga jual default secara bulk.',
    expected: 'Produk PPOB Digiflazz ter-import otomatis beserta kategori & barcode-nya.',
    location: 'PpobController.php, PpobManagement.jsx',
    type: 'Fullstack'
  },
  {
    id: 'sad_6',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Manajemen Agen Sales',
    action: 'Buat akun sales, pantau pencairan komisi (withdrawals), dan konfirmasi pembayaran komisi.',
    expected: 'Status pembayaran komisi berubah menjadi lunas, memotong saldo komisi.',
    location: 'SalesManagementController.php, SalesManagement.jsx',
    type: 'Fullstack'
  },
  {
    id: 'sad_7',
    category: '2. Super Admin Panel (Pengelola SaaS)',
    title: 'Detail Toko Standalone & Statistik Transaksi',
    action: 'Klik tombol detail (Eye icon) di Manajemen Tenant atau nama merchant di Manajemen Produk.',
    expected: 'Membuka halaman detail toko dengan 4 tab: Analisis Transaksi (Grafik, AOV, Rata-rata harian), Profil/Lisensi, Produk Toko, dan Log Transaksi.',
    location: 'TenantDetail.jsx, TenantController.php',
    type: 'Fullstack'
  },

  // 3. Tenant Admin / Owner Panel
  {
    id: 'ten_1',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Manajemen Cabang (Outlets)',
    action: 'Tambah cabang baru, atur status aktif/nonaktif, edit alamat & telepon.',
    expected: 'Cabang baru terdaftar dan siap dipilih sebagai outlet kasir.',
    location: 'BranchController.php, BranchList.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_2',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Pengaturan Struk & QRIS Static',
    action: 'Unggah logo toko, unggah QRIS Static (gambar), tentukan nama struk dan notes footer.',
    expected: 'Logo dan QRIS tersimpan di storage dan dimuat pada struk kasir.',
    location: 'StoreSettingsController.php, StoreSettings.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_3',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Lisensi & Billing Duitku Sandbox',
    action: 'Lakukan simulasi upgrade paket menggunakan integrasi Duitku Sandbox.',
    expected: 'Verifikasi status langganan otomatis aktif setelah callback pembayaran.',
    location: 'SubscriptionController.php, LicensePage.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_4',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Kategori & Satuan Produk',
    action: 'Tambah kategori produk dan satuan (pcs, pak, botol, dll.).',
    expected: 'Kategori dan satuan tersimpan dan muncul di form tambah produk.',
    location: 'CategoryList.jsx, UnitController.php',
    type: 'Fullstack'
  },
  {
    id: 'ten_5',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Daftar Produk (FnB / Retail)',
    action: 'Tambah produk dengan barcode/SKU, HPP, harga jual, tipe produk (FnB/Retail), minimal stok.',
    expected: 'Produk tersimpan di database dan muncul di daftar produk kasir.',
    location: 'ProductController.php, ProductList.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_6',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Purchase Order & Receive Stock',
    action: 'Buat PO ke Supplier -> set status Dikirim -> lakukan Penerimaan Barang (Receive Stock).',
    expected: 'Stok cabang bertambah secara otomatis sesuai jumlah PO yang diterima dan HPP dicatat.',
    location: 'PurchaseOrderController.php, PurchaseOrders.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_7',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Sesi Stock Opname',
    action: 'Buat sesi stock opname, input jumlah stok fisik aktual, selesaikan sesi (complete).',
    expected: 'Selisih stok terhitung otomatis dan stok database langsung ter-adjust.',
    location: 'StockOpnameController.php, StockOpname.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_8',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Peringatan Stok Kritis',
    action: 'Tinjau halaman alert stok kritis untuk produk dengan stok di bawah batas minimum.',
    expected: 'Sistem menampilkan notifikasi visual produk yang stoknya habis/kritis.',
    location: 'InventoryReportController.php, StockAlerts.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_9',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Log Absensi Karyawan',
    action: 'Tambah karyawan ke cabang, monitor log masuk absensi (clock-in / clock-out).',
    expected: 'Waktu absensi tercatat di database lengkap dengan koordinat / status.',
    location: 'EmployeeController.php, EmployeePage.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_10',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Generate Gaji (Payroll)',
    action: 'Picu generate slip gaji bulanan karyawan berdasarkan absensi dan gaji pokok.',
    expected: 'Slip gaji terbit secara otomatis sesuai hitungan absensi.',
    location: 'EmployeeController.php, AttendancePayrollPage.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_11',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Loyalty Points Member',
    action: 'Atur rasio loyalty point member (misal belanja Rp 10.000 = 1 Poin).',
    expected: 'Setiap belanja member di kasir, poin member terakumulasi otomatis.',
    location: 'MemberController.php, LoyaltyPoints.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_12',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Rekap Kas Harian (EOD)',
    action: 'Tinjau log buka/tutup kasir per hari, nominal kas masuk/keluar, dan hitung selisih kas.',
    expected: 'Data cash flow kasir tercatat secara akurat di database.',
    location: 'CashReconciliationController.php, CashReconciliation.jsx',
    type: 'Fullstack'
  },
  {
    id: 'ten_13',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Ekspor Laporan Master',
    action: 'Filter laporan berdasarkan periode tanggal/cabang/kasir/metode bayar, ekspor CSV.',
    expected: 'File CSV berhasil terunduh dengan struktur data yang lengkap.',
    location: 'TransactionReport.jsx, TransactionReportController.php',
    type: 'Fullstack'
  },
  {
    id: 'ten_14',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Log Sinkronisasi Offline',
    action: 'Tinjau menu Riwayat Sinkronisasi Offline untuk melihat log payload transaksi.',
    expected: 'logs status synced, duplicate, atau failed tercatat dengan detail payload JSON.',
    location: 'OfflineSyncReport.jsx, TransactionReportController.php',
    type: 'Fullstack'
  },
  {
    id: 'ten_15',
    category: '3. Tenant Admin / Owner Panel (Dashboard Toko)',
    title: 'Saldo Hutang Konsinyasi Pemasok',
    action: 'Daftarkan pemasok, buat produk titipan (konsinyasi) dengan harga modal, lakukan transaksi POS, lalu cek saldo pemasok.',
    expected: 'Saldo hutang konsinyasi bertambah otomatis saat barang terjual (harga modal * qty) dan berkurang otomatis saat retur.',
    location: 'SupplierList.jsx, PosService.php',
    type: 'Fullstack'
  },

  // 4. Cashier POS Panel
  {
    id: 'pos_1',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'PIN Login Kasir',
    action: 'Input PIN staf kasir yang terdaftar untuk masuk.',
    expected: 'Masuk ke antarmuka kasir cabang terkait.',
    location: 'PosLogin.jsx, AuthController.php',
    type: 'Fullstack'
  },
  {
    id: 'pos_2',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Buka Kas Register',
    action: 'Input jumlah uang modal awal laci kasir saat buka toko.',
    expected: 'Status register menjadi open, siap melayani transaksi.',
    location: 'PosTransactionController.php, PosRegister.jsx',
    type: 'Fullstack'
  },
  {
    id: 'pos_3',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Pencarian & Scan Barcode',
    action: 'Cari produk berdasarkan barcode/SKU scanner atau ketik nama produk.',
    expected: 'Produk langsung masuk ke keranjang belanja kasir.',
    location: 'PosCashier.jsx, ProductController.php',
    type: 'Fullstack'
  },
  {
    id: 'pos_4',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Diskon Item & Struk',
    action: 'Tambah/kurang qty item, beri diskon item, atur diskon nominal/persen pada struk.',
    expected: 'Subtotal dan total bayar terhitung dinamis dan akurat.',
    location: 'PosCashier.jsx',
    type: 'Frontend'
  },
  {
    id: 'pos_5',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Checkout Tunai (Cash)',
    action: 'Klik bayar via cash, masukkan nominal uang bayar kasir.',
    expected: 'Kembalian terhitung otomatis, transaksi disimpan, status selesai.',
    location: 'PosTransactionController.php, PosCashier.jsx',
    type: 'Fullstack'
  },
  {
    id: 'pos_6',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'QRIS Otomatis Dinamis',
    action: 'Pilih metode bayar QRIS, sistem memicu request pembayaran (iPaymu/Duitku).',
    expected: 'Muncul QR code dinamis di layar kasir, status ter-update saat pembayaran lunas.',
    location: 'PosTransactionController.php, PosCashier.jsx',
    type: 'Fullstack'
  },
  {
    id: 'pos_7',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Pembelian PPOB Kasir',
    action: 'Buka menu tagihan/pulsa, masukkan nomor pelanggan, bayar tagihan.',
    expected: 'Pulsa/token terkirim via Digiflazz API (atau simulasi sandbox).',
    location: 'PosTransactionController.php, TenantPpobController.php',
    type: 'Fullstack'
  },
  {
    id: 'pos_8',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Cetak Struk Belanja',
    action: 'Selesaikan transaksi, klik cetak struk belanja thermal.',
    expected: 'Print layout struk tersusun rapi untuk printer thermal bluetooth/USB.',
    location: 'PosPrintReceipt.jsx',
    type: 'Frontend'
  },
  {
    id: 'pos_9',
    category: '4. Cashier POS Panel (Aplikasi Kasir)',
    title: 'Tutup Register (EOD)',
    action: 'Di akhir shift, input jumlah uang fisik aktual di laci, klik tutup kas.',
    expected: 'Sesi kas ditutup, selisih uang langsung dicatat dan kasir ter-logout.',
    location: 'PosTransactionController.php, PosCashier.jsx',
    type: 'Fullstack'
  },

  // 5. Mode Offline & Sinkronisasi
  {
    id: 'off_1',
    category: '5. Mode Offline & Sinkronisasi Data',
    title: 'Penyimpanan Transaksi Offline',
    action: 'Matikan koneksi internet browser, lakukan checkout beberapa transaksi penjualan.',
    expected: 'Transaksi sukses, struk tercetak lokal, dan data tersimpan di LocalStorage / IndexedDB.',
    location: 'PosCashier.jsx, LocalStorage',
    type: 'Frontend'
  },
  {
    id: 'off_2',
    category: '5. Mode Offline & Sinkronisasi Data',
    title: 'Sinkronisasi Otomatis (Auto-sync)',
    action: 'Nyalakan kembali koneksi internet browser.',
    expected: 'Kasir mendeteksi koneksi aktif dan otomatis memicu background sync ke database cloud.',
    location: 'PosCashier.jsx, PosTransactionController.php',
    type: 'Fullstack'
  },
  {
    id: 'off_3',
    category: '5. Mode Offline & Sinkronisasi Data',
    title: 'Validasi Data Duplikat',
    action: 'Lakukan sync ulang untuk transaksi yang sama.',
    expected: 'Sistem mengenali local_id yang sama dan mencegah entri duplikat (status: duplicate).',
    location: 'PosTransactionController.php',
    type: 'Backend'
  },
  {
    id: 'off_4',
    category: '5. Mode Offline & Sinkronisasi Data',
    title: 'Penanganan Konflik / Gagal',
    action: 'Simulasikan payload rusak ke endpoint sync.',
    expected: 'Sistem mencatat status failed di offline_sync_queues dengan pesan error tanpa mematikan aplikasi.',
    location: 'PosTransactionController.php',
    type: 'Backend'
  },

  // 6. Agen Sales Panel
  {
    id: 'sal_1',
    category: '6. Agen Sales Panel',
    title: 'Dashboard Komisi Sales',
    action: 'Pantau jumlah tenant yang diajak mendaftar, total komisi, dan withdrawals.',
    expected: 'Data komisi ter-render dinamis sesuai aktivitas referal.',
    location: 'SalesDashboard.jsx, SalesDashboardController.php',
    type: 'Fullstack'
  },
  {
    id: 'sal_2',
    category: '6. Agen Sales Panel',
    title: 'Registrasi Link Referal',
    action: 'Salin link referal sales, daftarkan tenant baru lewat link tersebut.',
    expected: 'Komisi otomatis tercatat ke dompet sales setelah tenant membayar langganan.',
    location: 'RegisterPage.jsx, SalesCommission.php',
    type: 'Fullstack'
  },
  {
    id: 'sal_3',
    category: '6. Agen Sales Panel',
    title: 'Penarikan Dana (Withdraw)',
    action: 'Input rekening bank, ajukan pencairan komisi (status pending).',
    expected: 'Menunggu persetujuan Superadmin, saldo komisi terpotong sementara.',
    location: 'SalesDashboard.jsx, SalesDashboardController.php',
    type: 'Fullstack'
  },

  // 7. Mobile Owner App
  {
    id: 'mob_1',
    category: '7. Mobile Owner App (Expo)',
    title: 'Login Aplikasi Mobile',
    action: 'Masuk menggunakan kredensial tenant owner di smartphone.',
    expected: 'Masuk ke dashboard mobile owner app dengan lancar.',
    location: 'mobile-owner app',
    type: 'Frontend'
  },
  {
    id: 'mob_2',
    category: '7. Mobile Owner App (Expo)',
    title: 'Laporan Penjualan Harian',
    action: 'Pantau grafik omset harian berjalan dan jumlah transaksi hari ini di HP.',
    expected: 'Data real-time sinkron dengan database cloud.',
    location: 'mobile-owner dashboard',
    type: 'Frontend'
  },
  {
    id: 'mob_3',
    category: '7. Mobile Owner App (Expo)',
    title: 'Notifikasi Transaksi Real-time',
    action: 'Selesaikan transaksi kasir di POS.',
    expected: 'HP owner langsung menerima push notification bahwa transaksi telah sukses.',
    location: 'mobile-owner push services',
    type: 'Fullstack'
  },
  {
    id: 'mob_4',
    category: '7. Mobile Owner App (Expo)',
    title: 'Kustomisasi Icon Bottom Navbar (Flaticon)',
    action: 'Periksa 4 tab di bottom navbar (Home, Cabang, Stok, Profil) pada aplikasi mobile.',
    expected: 'Icon menggunakan style Flaticon (Home, Shop, Boxes, House-User) yang bersih dan berubah warna secara dinamis saat aktif.',
    location: '_layout.tsx, tab-*.png',
    type: 'Frontend'
  },
  {
    id: 'mob_5',
    category: '7. Mobile Owner App (Expo)',
    title: 'Icon Menu Dashboard 3D & Efek Shadow',
    action: 'Buka Dashboard Mobile, periksa semua 15 menu utama dan modal Semua Menu.',
    expected: 'Icon menu menggunakan gambar 3D yang diperbesar (46x46 px), tanpa background rounded di bawahnya, dan memiliki efek shadow (ketinggian 3D) yang premium.',
    location: 'index.tsx, assets/images',
    type: 'Frontend'
  },

  // 8. InWhatsApp Multi-Session Gateway
  {
    id: 'iwa_1',
    category: '8. InWhatsApp Multi-Session Gateway',
    title: 'Multi-Session Device Scanner',
    action: 'Buka pengaturan Modul InWhatsApp pada masing-masing Owner Toko (A, B, dll).',
    expected: 'Owner dapat menautkan perangkat (scan QR Code) menggunakan nomor ponsel mereka masing-masing.',
    location: 'inwhatsapp gateway, ModuleSettings.jsx',
    type: 'Fullstack'
  },
  {
    id: 'iwa_2',
    category: '8. InWhatsApp Multi-Session Gateway',
    title: 'Broadcast System Superadmin',
    action: 'Superadmin mendaftarkan nomor admin untuk pengiriman blas pemberitahuan sistem.',
    expected: 'Nomor admin digunakan eksklusif untuk mengirim notifikasi tagihan / konfirmasi pembayaran kepada owner toko.',
    location: 'SuperAdminSettings.jsx, SubscriptionController.php',
    type: 'Fullstack'
  },
  {
    id: 'iwa_3',
    category: '8. InWhatsApp Multi-Session Gateway',
    title: 'FAQ Disclaimer Unofficial WA',
    action: 'Buka modul InWhatsApp di panel owner toko atau aplikasi mobile.',
    expected: 'Melihat teks FAQ yang menegaskan bahwa Layanan InKasir merupakan layanan unofficial WhatsApp.',
    location: 'ModuleSettings.jsx, mobile-owner',
    type: 'Frontend'
  },
  {
    id: 'iwa_4',
    category: '8. InWhatsApp Multi-Session Gateway',
    title: 'Notifikasi Sukses Otomatis (ACC)',
    action: 'Superadmin menyetujui (ACC) pembayaran manual paket/modul.',
    expected: 'Gateway langsung mengirim pesan WhatsApp sukses pembayaran secara otomatis ke nomor owner toko.',
    location: 'SubscriptionController.php, InWhatsApp Gateway API',
    type: 'Backend'
  }
];

export default function AppReview() {
  const [items, setItems] = useState(CHECKLIST_DATA);
  const [checkedIds, setCheckedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Load checklist state from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('pos_app_review_checklist');
    if (saved) {
      try {
        setCheckedIds(JSON.parse(saved));
      } catch (e) {
        console.error('Error loading checklist state', e);
      }
    }
  }, []);

  // Update check status
  const handleCheck = (id, checked) => {
    let updated;
    if (checked) {
      updated = [...checkedIds, id];
    } else {
      updated = checkedIds.filter(item => item !== id);
    }
    setCheckedIds(updated);
    localStorage.setItem('pos_app_review_checklist', JSON.stringify(updated));
  };

  // Check all / Uncheck all
  const handleCheckAll = (check) => {
    const updated = check ? items.map(i => i.id) : [];
    setCheckedIds(updated);
    localStorage.setItem('pos_app_review_checklist', JSON.stringify(updated));
  };

  // Reset checklist
  const handleReset = () => {
    setCheckedIds([]);
    localStorage.removeItem('pos_app_review_checklist');
  };

  // Filter items by search query
  const filteredItems = items.filter(item => 
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.expected.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.location.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group items by category for rendering
  const groupedCategories = {};
  filteredItems.forEach(item => {
    if (!groupedCategories[item.category]) {
      groupedCategories[item.category] = [];
    }
    groupedCategories[item.category].push(item);
  });

  // Calculate percentage
  const totalItemsCount = items.length;
  const checkedItemsCount = checkedIds.filter(id => items.some(item => item.id === id)).length;
  const percent = totalItemsCount > 0 ? Math.round((checkedItemsCount / totalItemsCount) * 100) : 0;

  // Render tag for types
  const getTypeTag = (type) => {
    switch (type) {
      case 'Frontend': return <Tag color="blue"><RocketOutlined /> Frontend</Tag>;
      case 'Backend': return <Tag color="geekblue"><DatabaseOutlined /> Backend</Tag>;
      default: return <Tag color="purple"><CompassOutlined /> Fullstack</Tag>;
    }
  };

  return (
    <div style={{ padding: '4px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: 20 }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>
            Checklist Review Fitur Aplikasi
          </Title>
          <Paragraph style={{ color: '#64748b', margin: 0, fontSize: 14 }}>
            Kelola pengujian menyeluruh untuk platform SaaS **InKasir** dan **InWhatsApp Gateway**.
          </Paragraph>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ borderRadius: 8 }}>
            Reset Checklist
          </Button>
          <Button type="primary" onClick={() => handleCheckAll(true)} style={{ backgroundColor: '#22c55e', borderColor: '#22c55e', borderRadius: 8, fontWeight: 600 }}>
            Tandai Semua Selesai
          </Button>
        </Space>
      </div>

      {/* Progress Card */}
      <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', marginBottom: 20, background: 'linear-gradient(135deg, #FF750F 0%, #FF8F3B 100%)' }}>
        <Row gutter={24} align="middle">
          <Col xs={24} md={18}>
            <Title level={4} style={{ margin: '0 0 8px 0', color: '#fff', fontWeight: 700 }}>
              Progress Pengujian & Kesiapan Sistem
            </Title>
            <Paragraph style={{ color: 'rgba(255, 255, 255, 0.85)', margin: '0 0 16px 0', fontSize: 13 }}>
              Centang setiap fitur setelah Anda berhasil mengujinya. Targetkan **100% Kesiapan** untuk deploy production.
            </Paragraph>
            <Progress 
              percent={percent} 
              status="active" 
              strokeColor="#ffffff" 
              trailColor="rgba(255, 255, 255, 0.25)"
              percentPosition={{ align: 'start', type: 'outer' }}
              style={{ color: '#fff' }}
              format={(p) => <span style={{ color: '#fff', fontWeight: 800, fontSize: 16 }}>{p}% Selesai ({checkedItemsCount}/{totalItemsCount} Fitur)</span>}
            />
          </Col>
          <Col xs={24} md={6} style={{ textAlign: 'center' }}>
            <div style={{ background: 'rgba(255, 255, 255, 0.15)', padding: '16px 20px', borderRadius: 12, backdropFilter: 'blur(5px)', display: 'inline-block' }}>
              <Title level={1} style={{ margin: 0, color: '#fff', fontWeight: 900, lineHeight: 1 }}>
                {percent}%
              </Title>
              <Text style={{ color: '#fff', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600 }}>
                READY FOR DEPLOY
              </Text>
            </div>
          </Col>
        </Row>
      </Card>

      {/* Search and Toolbar */}
      <Card style={{ marginBottom: 16, borderRadius: 12 }} size="small">
        <Row gutter={16} align="middle">
          <Col xs={24} md={12}>
            <Input 
              placeholder="Cari fitur, cara menguji, lokasi file..." 
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />} 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              allowClear
              style={{ width: '100%', borderRadius: 8 }}
            />
          </Col>
          <Col xs={24} md={12} style={{ textAlign: 'right', marginTop: '8px', marginBottom: '8px' }}>
            <Text type="secondary">
              Menampilkan **{filteredItems.length}** dari **{totalItemsCount}** fitur terdaftar
            </Text>
          </Col>
        </Row>
      </Card>

      {/* Checklist Accordion */}
      {Object.keys(groupedCategories).length === 0 ? (
        <Alert message="Tidak ada fitur yang cocok dengan kata kunci pencarian Anda." type="warning" showIcon style={{ borderRadius: 12 }} />
      ) : (
        <Collapse defaultActiveKey={Object.keys(groupedCategories)} expandIconPosition="start" style={{ background: 'transparent', border: 'none' }}>
          {Object.entries(groupedCategories).map(([categoryName, categoryItems]) => {
            const categoryCheckedCount = categoryItems.filter(i => checkedIds.includes(i.id)).length;
            const categoryPercent = Math.round((categoryCheckedCount / categoryItems.length) * 100);

            return (
              <Panel 
                key={categoryName} 
                header={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>
                      {categoryName}
                    </span>
                    <Space size="middle">
                      <Tag color={categoryPercent === 100 ? 'green' : 'orange'} style={{ fontWeight: 600, borderRadius: 6 }}>
                        {categoryPercent}% ({categoryCheckedCount}/{categoryItems.length})
                      </Tag>
                    </Space>
                  </div>
                }
                style={{ 
                  marginBottom: 16, 
                  background: '#ffffff', 
                  borderRadius: 12, 
                  border: '1px solid #e2e8f0', 
                  boxShadow: '0 4px 12px rgba(0,0,0,0.01)',
                  overflow: 'hidden' 
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {categoryItems.map(item => {
                    const isChecked = checkedIds.includes(item.id);
                    return (
                      <div 
                        key={item.id} 
                        style={{ 
                          padding: '16px', 
                          borderRadius: 8, 
                          background: isChecked ? '#f8fafc' : '#ffffff', 
                          border: isChecked ? '1px solid #cbd5e1' : '1px solid #f1f5f9',
                          transition: 'all 0.2s',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '16px'
                        }}
                      >
                        <Checkbox 
                          checked={isChecked}
                          onChange={(e) => handleCheck(item.id, e.target.checked)}
                          style={{ marginTop: 4 }}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: 8 }}>
                            <Text strong style={{ fontSize: 14, color: isChecked ? '#64748b' : '#0f172a', textDecoration: isChecked ? 'line-through' : 'none' }}>
                              {item.title}
                            </Text>
                            <Space>
                              {getTypeTag(item.type)}
                              <Tooltip title="Lokasi Source Code / Controller">
                                <Tag icon={<DatabaseOutlined />} style={{ borderRadius: 4, fontFamily: 'monospace', fontSize: 11 }}>
                                  {item.location}
                                </Tag>
                              </Tooltip>
                            </Space>
                          </div>
                          
                          <Row gutter={[16, 8]} style={{ marginTop: 8 }}>
                            <Col xs={24} md={12}>
                              <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                                <PlayCircleOutlined style={{ color: '#FF750F', marginTop: 4 }} />
                                <div>
                                  <Text type="secondary" style={{ fontSize: 11, display: 'block', fontWeight: 600, textTransform: 'uppercase' }}>Uji Coba</Text>
                                  <Text style={{ fontSize: 13, color: '#475569' }}>{item.action}</Text>
                                </div>
                              </div>
                            </Col>
                            <Col xs={24} md={12}>
                              <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                                <CheckCircleOutlined style={{ color: '#22c55e', marginTop: 4 }} />
                                <div>
                                  <Text type="secondary" style={{ fontSize: 11, display: 'block', fontWeight: 600, textTransform: 'uppercase' }}>Hasil yang Diharapkan</Text>
                                  <Text style={{ fontSize: 13, color: '#475569' }}>{item.expected}</Text>
                                </div>
                              </div>
                            </Col>
                          </Row>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            );
          })}
        </Collapse>
      )}
    </div>
  );
}
