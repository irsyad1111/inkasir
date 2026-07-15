import React, { useState } from 'react';
import { Card, Input, Typography, Row, Col, Space, Tag, Tabs, Collapse, Alert, Divider, Badge, Button, Timeline, Statistic, message } from 'antd';
import {
  BookOutlined,
  SearchOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  BulbOutlined,
  RocketOutlined,
  AppstoreOutlined,
  InfoCircleOutlined,
  TagOutlined,
  PushpinOutlined,
  FileTextOutlined,
  DollarOutlined,
  ShoppingCartOutlined,
  CreditCardOutlined,
  UserOutlined,
  PrinterOutlined,
  QrcodeOutlined,
  MobileOutlined,
  BankOutlined,
  DesktopOutlined,
  TableOutlined,
  HistoryOutlined,
  WifiOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
  WarningOutlined,
  SettingOutlined,
  ArrowRightOutlined,
  LockOutlined,
  ReloadOutlined,
  BarChartOutlined,
  ShopOutlined,
  CopyOutlined,
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { Panel } = Collapse;

// Complete high-fidelity features details data
const FEATURES_GUIDE_DATA = [
  // 1. Landing Page & Onboarding
  {
    category: 'Landing Page & Onboarding',
    id: 'guide_lnd_1',
    title: 'Landing Page Premium',
    type: 'Frontend',
    location: 'LandingPage.jsx',
    description: 'Halaman depan (landing page) platform yang dirancang dengan estetika premium, menyajikan value proposition, daftar fitur unggulan, tabel perbandingan paket harga langganan (Starter, Premium, Enterprise), serta CTA (Call-to-Action) untuk pendaftaran merchant.',
    workflow: 'Pengunjung mengakses root URL -> Sistem memuat LandingPage.jsx -> Menampilkan list plan dinamis -> Tombol "Daftar Sekarang" mengarahkan ke halaman registrasi.',
    benefit: 'Meningkatkan konversi pendaftaran merchant baru dengan visualisasi profesional dan informasi harga yang transparan.',
  },
  {
    category: 'Landing Page & Onboarding',
    id: 'guide_lnd_2',
    title: 'Registrasi Toko & Cabang Utama',
    type: 'Fullstack',
    location: 'RegisterPage.jsx, RegistrationController.php',
    description: 'Proses onboarding mandiri bagi pemilik toko (merchant) baru. Form registrasi mengumpulkan data akun (email, password), informasi profil toko (nama tenant, sub-domain/slug), serta inisialisasi outlet/cabang utama pertama secara otomatis.',
    workflow: 'Merchant mengisi form pendaftaran -> Kirim POST request ke /api/register -> Backend memvalidasi data -> Membuat entri di tabel tenants, branches (cabang utama), users (owner), dan mengaktifkan lisensi trial -> Kembalikan token autentikasi.',
    benefit: 'Mempermudah merchant memulai operasional toko dalam hitungan menit (self-service onboarding).',
  },
  {
    category: 'Landing Page & Onboarding',
    id: 'guide_lnd_3',
    title: 'Pengiriman & Verifikasi OTP WhatsApp',
    type: 'Backend',
    location: 'OtpController.php, OtpVerification.php, InWhatsApp',
    description: 'Sistem pengiriman kode OTP sekali pakai via WhatsApp Gateway (InWhatsApp) untuk memverifikasi keaslian nomor telepon merchant saat mendaftar atau saat melakukan tindakan sensitif (seperti pemotongan poin member).',
    workflow: 'User memicu kirim OTP -> Sistem menggenerasi 4-6 digit angka -> Kirim request ke InWhatsApp API -> WhatsApp terkirim ke ponsel user -> User input kode -> Backend mencocokkan kode dan waktu kedaluwarsa -> Verifikasi sukses.',
    benefit: 'Mencegah spam pendaftaran akun palsu (fraud) dan mengamankan transaksi sensitif merchant.',
  },
  {
    category: 'Landing Page & Onboarding',
    id: 'guide_lnd_4',
    title: 'Kupon Registrasi Awal',
    type: 'Backend',
    location: 'RegistrationController.php, Coupon.php',
    description: 'Fitur input kode kupon promo khusus selama proses pendaftaran akun baru untuk memberikan potongan harga langganan perdana secara instan.',
    workflow: 'Merchant menginput kode kupon -> Sistem memanggil API validasi kupon -> Jika valid, nominal diskon dihitung dan diterapkan ke invoice biaya pendaftaran -> Data kupon dicatat ke riwayat langganan.',
    benefit: 'Menarik minat merchant baru melalui program promosi marketing terarah.',
  },

  // 2. Super Admin Panel
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_1',
    title: 'Manajemen Tenant (Toko)',
    type: 'Fullstack',
    location: 'TenantController.php, TenantManagement.jsx',
    description: 'Pusat kontrol seluruh toko (tenant) yang terdaftar di platform SaaS. Super Admin dapat melihat detail profil toko, memantau status lisensi berjalan, serta menonaktifkan (suspend) atau mengaktifkan kembali akses tenant.',
    workflow: 'Superadmin membuka dashboard -> Load daftar tenant via API -> Memilih salah satu tenant -> Klik toggle status -> Kirim PUT request -> Status terupdate di database -> Akses login tenant langsung terblokir jika inactive.',
    benefit: 'Mempermudah kontrol lisensi, penanganan penyalahgunaan platform, dan monitoring pertumbuhan merchant.',
  },
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_2',
    title: 'Login Impersonate (Login sebagai Tenant)',
    type: 'Fullstack',
    location: 'TenantController.php, TenantManagement.jsx',
    description: 'Fitur bypass autentikasi yang memungkinkan Super Admin masuk langsung ke dashboard admin/owner tenant tertentu secara instan tanpa membutuhkan password mereka untuk keperluan troubleshooting atau bantuan teknis.',
    workflow: 'Superadmin klik tombol "Impersonate" di baris tenant -> Backend menggenerasi token login khusus untuk tenant tersebut -> Browser menyimpan token baru -> Redirect otomatis ke dashboard tenant.',
    benefit: 'Mempercepat bantuan teknis (CS) saat merchant mengalami kendala operasional tanpa melanggar privasi password.',
  },
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_3',
    title: 'Paket Langganan & Lisensi',
    type: 'Fullstack',
    location: 'SubscriptionController.php, PlanManagement.jsx',
    description: 'Manajemen paket harga SaaS (pricing plans). Super Admin dapat membuat paket langganan baru, menentukan limitasi teknis (jumlah maksimal cabang, user kasir, dan produk), serta menetapkan harga bulanan/tahunan.',
    workflow: 'Superadmin input skema paket baru -> Simpan ke tabel subscription_plans -> Skema baru otomatis tersedia secara real-time pada opsi upgrade di halaman Billing / Lisensi setiap tenant.',
    benefit: 'Fleksibilitas dalam merancang strategi monetisasi platform sesuai segmentasi pasar.',
  },
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_4',
    title: 'Manajemen Kupon & Diskon Langganan',
    type: 'Fullstack',
    location: 'SubscriptionController.php, CouponManagement.jsx',
    description: 'Modul pembuatan dan distribusi kode promo potongan biaya langganan. Kupon dapat dikonfigurasi dengan tipe persentase/nominal tetap, limit pemakaian, dan tanggal kedaluwarsa.',
    workflow: 'Superadmin membuat kupon -> Tersimpan di tabel coupons -> Saat tenant menginput kupon saat registrasi/upgrade, sistem memvalidasi limitasi -> Menerapkan potongan harga otomatis.',
    benefit: 'Mendorong retensi perpanjangan lisensi merchant melalui diskon berkala.',
  },
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_5',
    title: 'Integrasi PPOB Digiflazz',
    type: 'Fullstack',
    location: 'PpobController.php, PpobManagement.jsx',
    description: 'Integrasi gateway penjualan produk digital (pulsa, kuota, token PLN, e-money). Superadmin dapat memantau sisa saldo deposit di Digiflazz, mengimpor/sinkronisasi katalog produk PPOB secara berkala, dan menentukan markup harga jual dasar secara bulk.',
    workflow: 'Superadmin memicu tombol sinkronisasi -> Backend menghubungi API Digiflazz -> Menyimpan/memperbarui produk PPOB -> Markup harga default diterapkan -> Produk siap dijual di seluruh kasir merchant.',
    benefit: 'Menmenyediakan tambahan aliran pendapatan (revenue stream) bagi platform dan merchant melalui komisi penjualan produk digital.',
  },
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_6',
    title: 'Kemitraan Sales & Withdrawals',
    type: 'Fullstack',
    location: 'SalesManagementController.php, SalesManagement.jsx',
    description: 'Manajemen program afiliasi/sales platform. Memungkinkan sales mempromosikan InKasir, mencatat komisi dari setiap pembayaran lisensi merchant binaan, serta mengajukan penarikan saldo komisi (withdrawal) yang akan diverifikasi oleh Super Admin.',
    workflow: 'Sales mendaftarkan merchant -> Pembayaran lisensi sukses -> Komisi masuk ke dompet sales -> Sales mengajukan penarikan dana -> Superadmin mentransfer dana -> Superadmin klik konfirmasi lunas -> Saldo dompet sales terpotong.',
    benefit: 'Mendorong ekspansi pemasaran platform secara eksponensial melalui insentif bagi mitra agen sales.',
  },
  {
    category: 'Super Admin Panel',
    id: 'guide_sad_7',
    title: 'Detail Toko Standalone & Statistik Transaksi',
    type: 'Fullstack',
    location: 'TenantDetail.jsx, TenantController.php',
    description: 'Halaman khusus beresolusi tinggi untuk menginspeksi performa bisnis satu toko secara mendalam. Menampilkan informasi detail 4 tab: Analisis Transaksi Lengkap, Profil & Lokasi Maps, Katalog Produk Toko, dan Log Riwayat Transaksi Terbaru.',
    workflow: 'Superadmin klik tombol Eye di daftar tenant -> Membuka halaman detail -> Backend memicu kalkulasi statistik dinamis (Revenue, total transaksi, AOV, rata-rata harian, grafik metode bayar, limitasi produk) -> Menampilkan visual data yang lengkap.',
    benefit: 'Memberikan visibilitas 360 derajat bagi pengelola SaaS mengenai keaktifan transaksi dan kesehatan bisnis setiap merchant.',
  },

  // 3. Tenant Admin / Owner Panel (Dashboard Toko)
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_1',
    title: 'Multi-Outlet / Manajemen Cabang',
    type: 'Fullstack',
    location: 'BranchController.php, BranchList.jsx',
    description: 'Memungkinkan pemilik toko (owner) mengelola banyak outlet/cabang dalam satu akun tenant. Setiap cabang memiliki data stok produk independen, log kasir terpisah, serta laporan omset masing-masing.',
    workflow: 'Owner klik tambah cabang -> Input nama, alamat, telepon, dan tentukan apakah cabang utama -> Tersimpan di tabel branches -> Produk otomatis terasosiasi dengan cabang baru ini dengan stok awal nol.',
    benefit: 'Memfasilitasi ekspansi bisnis merchant yang memiliki banyak toko fisik secara tersentralisasi.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_2',
    title: 'Pengaturan Cetak Struk & QRIS Static',
    type: 'Fullstack',
    location: 'StoreSettingsController.php, StoreSettings.jsx',
    description: 'Menu pengaturan branding struk belanja kasir. Owner dapat mengunggah logo toko, memasukkan teks footer / catatan garansi, serta mengunggah gambar QRIS static toko yang akan ditampilkan di layar kasir untuk pembayaran non-tunai.',
    workflow: 'Owner mengisi form pengaturan struk -> Mengunggah gambar QRIS/Logo -> Backend menyimpan ke public storage -> Saat kasir mencetak struk atau memilih bayar QRIS, file logo dan gambar QRIS akan dimuat otomatis.',
    benefit: 'Meningkatkan profesionalitas toko merchant di mata pelanggan melalui struk berlogo dan pembayaran QRIS yang mudah.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_3',
    title: 'Lisensi & Billing (Duitku Gateway)',
    type: 'Fullstack',
    location: 'SubscriptionController.php, LicensePage.jsx',
    description: 'Halaman manajemen tagihan dan perpanjangan lisensi merchant. Terintegrasi dengan payment gateway Duitku Sandbox untuk memproses pembayaran biaya bulanan/tahunan secara otomatis dan instan.',
    workflow: 'Owner memilih paket upgrade -> Klik bayar -> Backend membuat invoice dan request link bayar Duitku -> Owner bayar via metode pilihan -> Duitku mengirim callback sukses -> Backend memproses perpanjangan durasi lisensi tenant.',
    benefit: 'Menghindari proses perpanjangan lisensi manual yang lambat, mengurangi beban admin SaaS.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_4',
    title: 'Purchase Order & Penerimaan Barang',
    type: 'Fullstack',
    location: 'PurchaseOrderController.php, PurchaseOrders.jsx',
    description: 'Modul rantai pasokan (supply chain). Owner dapat membuat dokumen pesanan pembelian (Purchase Order) kepada Supplier, melacak pengiriman, dan melakukan Receive Stock saat barang pesanan tiba di gudang/cabang.',
    workflow: 'Owner buat PO status Draft -> Kirim ke Supplier (status Sent) -> Barang sampai -> Staf input kuantitas barang diterima (Receive Stock) -> Sistem memperbarui HPP (Harga Pokok Penjualan) dan menambah stok cabang secara otomatis.',
    benefit: 'Mencegah ketidaksesuaian jumlah stok saat memesan barang dari pemasok dan memvalidasi HPP produk secara berkala.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_5',
    title: 'Sesi Stock Opname',
    type: 'Fullstack',
    location: 'StockOpnameController.php, StockOpname.jsx',
    description: 'Sistem audit stok fisik berkala. Owner atau staf kasir dapat membuat sesi stock opname untuk mencocokkan stok teoretis di sistem dengan jumlah fisik asli di toko.',
    workflow: 'Buka sesi stock opname -> Input jumlah fisik aktual produk -> Sistem menghitung selisih stok (loss/surplus) -> Klik selesaikan sesi -> Kuantitas stok produk di tabel stocks otomatis ter-adjust -> Log audit disimpan.',
    benefit: 'Mendeteksi kehilangan barang (shrinkage), kebocoran stok, atau kesalahan pencatatan transaksi kasir.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_6',
    title: 'Loyalty Points Member',
    type: 'Fullstack',
    location: 'MemberController.php, LoyaltyPoints.jsx',
    description: 'Program loyalitas pelanggan. Memungkinkan merchant mengatur konfigurasi perolehan poin belanja member (misal: setiap transaksi kelipatan Rp 10.000 mendapatkan 10 poin) dan nilai tukar poin untuk potongan harga belanja.',
    workflow: 'Owner atur aturan poin di dashboard -> Saat checkout kasir memilih member -> Poin otomatis ditambahkan ke total_points member jika transaksi lunas -> Member juga dapat menukarkan poin untuk memotong total tagihan belanja.',
    benefit: 'Meningkatkan loyalitas pelanggan akhir, mendorong pembelian berulang (customer lifetime value).',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_7',
    title: 'Saldo Hutang Konsinyasi Pemasok',
    type: 'Fullstack',
    location: 'SupplierList.jsx, PosService.php',
    description: 'Mengotomatiskan perhitungan hutang kepada supplier untuk produk titipan (konsinyasi). Nilai saldo hutang dihitung berdasarkan harga beli dasar (base_price / modal) dikali kuantitas barang yang sukses terjual di POS.',
    workflow: 'Produk ditautkan ke supplier dengan base_price tertentu -> Transaksi selesai di POS -> Sistem memicu accrueConsignmentBalance -> Saldo balance supplier bertambah (modal * qty) -> Jika ada transaksi retur, saldo balance berkurang otomatis via deductConsignmentBalance.',
    benefit: 'Mempermudah merchant melakukan bagi hasil atau pembayaran tagihan ke pemilik barang titipan (mitra UMKM) secara transparan dan akurat.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_8',
    title: 'Penyesuaian Stok Manual (Adjustment)',
    type: 'Fullstack',
    location: 'StockAdjustmentController.php, StockAdjustmentPage.jsx, inventory.tsx',
    description: 'Fitur penyesuaian (tambah/kurang) stok produk secara cepat dan mandiri oleh pemilik toko (owner) atau staf yang memiliki akses. Mengubah stok fisik pada cabang tertentu dan merekam mutasi stok internal tanpa mempengaruhi data penjualan, pembelian, atau laba rugi toko.',
    workflow: 'Owner memilih cabang -> Memilih produk & varian -> Memilih jenis penyesuaian (Kurangi/Tambah) -> Input jumlah & alasan (Rusak, Kadaluarsa, Hilang, Koreksi) -> Klik simpan -> Sistem merubah kuantitas di stocks dan membuat entri di stock_mutations.',
    benefit: 'Memudahkan koreksi kesalahan input stok, pencatatan barang rusak/hilang, dan menjaga kebersihan audit trail stok tanpa mengganggu laporan keuangan.',
  },
  {
    category: 'Tenant Admin / Owner Panel',
    id: 'guide_ten_9',
    title: 'Peringatan Kadaluarsa Produk (Mobile & Web)',
    type: 'Fullstack',
    location: 'InventoryReportController.php, LandingPage.jsx, inventory.tsx',
    description: 'Sistem deteksi dini untuk melacak dan menampilkan produk yang telah kadaluarsa atau akan kadaluarsa dalam waktu dekat (<= 30 hari). Di mobile app ditampilkan banner alert oranye dan merah di bagian atas tab Inventori beserta list detail produknya.',
    workflow: 'Aplikasi memicu pengecekan tanggal kedaluwarsa produk -> Memisahkan produk yang expired dan mendekati expired -> Menampilkan banner peringatan dinamis beserta sisa hari kedaluwarsa produk.',
    benefit: 'Menghindari kerugian akibat menjual barang kadaluarsa kepada pelanggan dan mengoptimalkan perputaran stok barang konsumsi.',
  },

  // Menu Web Panel Merchant (Satu Per Satu Menu)
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_1',
    title: '1. Dashboard Toko',
    type: 'Frontend',
    location: 'Dashboard.jsx',
    description: 'Halaman pertama pasca-login merchant. Menyajikan ikhtisar eksekutif omset penjualan, jumlah transaksi, nilai transaksi rata-rata (AOV), grafik tren pendapatan, dan tabel peringkat 5 produk paling laris di seluruh outlet.',
    workflow: 'Frontend me-request data metrik gabungan via API -> Render widget visual interaktif (charts & stats cards) -> Terkoneksi dengan filter tanggal untuk pemantauan real-time.',
    benefit: 'Memberikan wawasan analitis performa harian toko secara cepat guna pengambilan keputusan bisnis cepat oleh owner.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_2',
    title: '2. Buka Kasir (POS)',
    type: 'Frontend',
    location: 'AdminLayout.jsx',
    description: 'Menu pintasan cepat (shortcut) di sidebar berupa tombol hijau yang didesain khusus untuk mengarahkan pengguna secara instan ke antarmuka terminal Point of Sale (POS) kasir secara fullscreen.',
    workflow: 'Pengguna klik menu "Buka Kasir" -> Menginisiasi pemeriksaan sesi kasir -> Mengarahkan browser ke rute /pos/login atau /pos untuk melayani penjualan.',
    benefit: 'Mengurangi langkah navigasi staf kasir agar bisa melayani pelanggan di kasir fisik dengan lebih cepat.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_3',
    title: '3. Daftar Toko / Outlet',
    type: 'Fullstack',
    location: 'BranchList.jsx, BranchController.php',
    description: 'Menu untuk mendaftarkan dan melacak semua lokasi cabang fisik usaha merchant. Owner dapat menambahkan koordinat alamat, nomor telepon cabang, dan membagi stok produk khusus cabang.',
    workflow: 'Owner klik tambah cabang -> Input form isian -> Tersimpan di tabel branches -> Produk global otomatis dialokasikan ke cabang ini di database dengan kuantitas awal nol.',
    benefit: 'Memfasilitasi pengelolaan bisnis multi-cabang (waralaba/retail berantai) secara sentral dari satu akun owner.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_4',
    title: '4. Daftar Produk & Kategori',
    type: 'Fullstack',
    location: 'ProductList.jsx, CategoryList.jsx, ProductController.php',
    description: 'Pusat pengelolaan katalog seluruh barang dagangan. Memungkinkan penentuan barcode, SKU, penandaan produk tipe retail atau FnB/jasa, penetapan HPP (Harga Pokok Penjualan), harga jual eceran, harga grosir bertingkat, serta filter kategori.',
    workflow: 'Admin input data produk dan klik simpan -> Sistem memvalidasi keunikan barcode/SKU -> Menyimpan di database -> Memicu sinkronisasi data produk ke database toko terintegrasi.',
    benefit: 'Menyediakan basis data stok dan harga yang akurat bagi mesin kasir serta memudahkan pembagian kategori barang di toko.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_5',
    title: '5. Pemasok & UMKM (Titipan)',
    type: 'Fullstack',
    location: 'SupplierList.jsx, SupplierController.php',
    description: 'Menu administrasi relasi pemasok (supplier) barang dagangan. Berfungsi mencatat profil kontak supplier dan melacak secara real-time nominal Saldo Hutang Konsinyasi yang otomatis bertambah setiap ada produk titipan mereka yang laku terjual.',
    workflow: 'Registrasi data supplier -> Tautkan supplier ke produk konsinyasi -> Transaksi lunas di kasir -> Sistem menghitung margin modal dan menambah saldo hutang supplier secara otomatis.',
    benefit: 'Mencegah salah hitung bagi hasil/kewajiban bayar kepada mitra titip barang (UMKM) dan meniadakan pencatatan manual.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_6',
    title: '6. Gudang: Purchase Order (PO)',
    type: 'Fullstack',
    location: 'PurchaseOrders.jsx, PurchaseOrderController.php',
    description: 'Menu manajemen rantai pasokan. Digunakan untuk membuat dokumen pemesanan stok barang resmi kepada supplier, melacak status pengiriman PO (Draft, Sent, Received), dan memicu penerimaan barang (Receive Stock) ke gudang cabang.',
    workflow: 'Owner input daftar barang yang dipesan -> Pilih supplier -> Kirim PO -> Saat barang tiba, staf klik "Terima Barang" -> Sistem mencatat stok masuk dan menyesuaikan nilai HPP (modal) produk.',
    benefit: 'Menjaga akurasi pasokan barang masuk, mencatat riwayat pembelian ke supplier, dan mengamankan HPP barang.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_7',
    title: '7. Gudang: Sesi Stock Opname',
    type: 'Fullstack',
    location: 'StockOpname.jsx, StockOpnameController.php',
    description: 'Menu audit internal stok barang. Staf dapat membuka sesi stock opname untuk menginspeksi rak toko, mencatat jumlah fisik produk riil, lalu memasukkannya ke sistem untuk penyesuaian otomatis.',
    workflow: 'Membuka sesi opname -> Mencari produk -> Input jumlah fisik nyata -> Sistem menghitung selisih (kurang/lebih) -> Selesaikan sesi -> Sistem langsung memperbarui angka stok di database -> Menyimpan riwayat audit.',
    benefit: 'Mendeteksi dan mencatat selisih stok akibat pencurian, kebocoran barang, atau kesalahan kasir.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_7_b',
    title: '7b. Gudang: Penyesuaian Stok',
    type: 'Fullstack',
    location: 'StockAdjustmentPage.jsx, StockAdjustmentController.php',
    description: 'Menu khusus untuk melakukan koreksi/penyesuaian stok produk secara langsung. Dilengkapi dengan grafik riwayat mutasi stok (tambah/kurang) beserta live stock preview sebelum data disimpan ke database.',
    workflow: 'Owner masuk menu Penyesuaian Stok -> Klik Tambah Penyesuaian -> Mengisi data form -> Data stok fisik cabang langsung diperbarui secara instan.',
    benefit: 'Proses koreksi stok yang sangat cepat, terdokumentasi rapi, dan laporan keuangan tetap stabil.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_8',
    title: '8. Data Karyawan (Staf & Akses)',
    type: 'Fullstack',
    location: 'EmployeeList.jsx, EmployeeController.php',
    description: 'Menu untuk mendaftarkan staf toko dan menetapkan peranan hak akses (Role) seperti Admin, Kasir, atau Supervisor, serta mengatur PIN login kasir.',
    workflow: 'Owner buat profil karyawan -> Tentukan peranan -> Set PIN unik -> Karyawan dapat masuk menggunakan PIN tersebut di aplikasi kasir POS.',
    benefit: 'Mengamankan dashboard administrasi owner agar tidak disalahgunakan oleh staf kasir biasa.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_9',
    title: '9. Absensi & Payroll Karyawan',
    type: 'Fullstack',
    location: 'AttendanceList.jsx, AttendancePayrollPage.jsx, EmployeeController.php',
    description: 'Sistem pengawasan kehadiran staf berbasis titik GPS outlet cabang. Dilengkapi kalkulator penggajian (Payroll) otomatis yang memicu kalkulasi slip gaji bulanan berdasarkan absensi.',
    workflow: 'Karyawan absen masuk via HP di cabang -> Sistem memvalidasi koordinat lokasi -> Absensi tercatat -> Di akhir bulan, owner klik generate gaji -> Sistem menghitung upah pokok + uang harian kehadiran.',
    benefit: 'Otomatisasi absensi dan penggajian staf toko secara objektif dan transparan tanpa rekap manual.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_10',
    title: '10. Member (CRM Pelanggan)',
    type: 'Fullstack',
    location: 'MemberList.jsx, MemberController.php',
    description: 'Menu basis data profil pelanggan terdaftar (CRM). Digunakan untuk melacak riwayat transaksi belanja pelanggan, mencatat data kontak (email, nomor HP), dan mengelola loyalty points.',
    workflow: 'Kasir mendaftarkan member baru via form kasir -> Tersimpan di database -> Member terpilih saat checkout mendapatkan poin belanja -> Owner dapat memantau akumulasi poin member.',
    benefit: 'Membantu merancang strategi promosi yang ditargetkan untuk meningkatkan kunjungan belanja berulang pelanggan.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_11',
    title: '11. Loyalty & Poin',
    type: 'Fullstack',
    location: 'LoyaltyPoints.jsx, MemberController.php',
    description: 'Menu konfigurasi program hadiah poin pelanggan. Owner dapat mengaktifkan/menonaktifkan poin, menentukan rasio belanja untuk dapat poin (misal: Rp 10.000 = 10 poin), dan nilai tukar poin ke rupiah.',
    workflow: 'Owner menyimpan konfigurasi program poin -> Transaksi POS melacak kelipatan transaksi -> Karyawan kasir dapat memotong harga struk dengan menukarkan poin member yang sah.',
    benefit: 'Memberikan insentif belanja tambahan kepada pelanggan agar lebih loyal terhadap toko merchant.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_12',
    title: '12. PPOB & Tagihan Toko',
    type: 'Fullstack',
    location: 'PpobTransactions.jsx, TenantPpobController.php',
    description: 'Menu khusus untuk memantau sisa saldo deposit PPOB milik toko merchant, melakukan top-up deposit saldo secara instan, serta melihat seluruh riwayat transaksi produk digital yang sukses diproses.',
    workflow: 'Merchant mengajukan deposit saldo -> Melakukan transfer pembayaran -> Saldo PPOB bertambah -> Kasir siap menjual pulsa/token -> Setiap penjualan sukses memotong saldo deposit PPOB.',
    benefit: 'Memberikan transparansi aliran kas penjualan produk digital di toko agar modal deposit tetap terkontrol.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_13',
    title: '13. InKasir AI Analyst',
    type: 'Fullstack',
    location: 'AiAnalyst.jsx, TransactionReportController.php',
    description: 'Konsultan bisnis otomatis bertenaga AI. Menu ini menganalisis semua database transaksi penjualan merchant, kemudian menampilkan laporan insight strategis visual mengenai pola penjualan dan prediksi omset.',
    workflow: 'Owner memicu analisis AI -> Backend mengirim ringkasan data transaksi aman ke model AI -> AI memformulasikan solusi taktis (seperti produk bundling, rekomendasi stok) -> Menampilkan rekomendasi di halaman UI.',
    benefit: 'Membantu pemilik UMKM mengambil keputusan taktis pengembangan toko layaknya memiliki analis bisnis profesional.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_14',
    title: '14. Laporan Master & Analisis Stok',
    type: 'Fullstack',
    location: 'TransactionReport.jsx, StockAlerts.jsx, TransactionReportController.php, InventoryReportController.php',
    description: 'Dashboard analitik finansial dan logistik toko. Owner dapat memfilter semua detail riwayat penjualan, ekspor data ke Excel/CSV, serta meninjau halaman analisis barang lambat laku (slow moving) dan barang kritis stok.',
    workflow: 'Owner memilih parameter filter -> Sistem mencari database -> Menghasilkan ringkasan grafik omset, pajak, diskon, dan file Excel siap unduh -> Halaman stock alert menyajikan list produk kritis stok.',
    benefit: 'Memudahkan pembukuan bulanan, pelaporan pajak usaha, dan mempercepat pemesanan ulang barang kritis.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_15',
    title: '15. Sinkronisasi Offline',
    type: 'Fullstack',
    location: 'OfflineSyncReport.jsx, TransactionReportController.php',
    description: 'Menu pengawasan antrean data yang terunggah dari kasir offline. Menampilkan log detail transaksi yang sukses tersinkronisasi, ditolak karena duplikasi, atau gagal sinkron.',
    workflow: 'Saat kasir online kembali, antrean localstorage dikirim ke backend -> Backend memproses satu per satu dan mencatat lognya -> Owner memantau log sync di menu ini.',
    benefit: 'Menjamin akurasi kecocokan data keuangan cloud dengan transaksi yang sempat terputus koneksi internet di kasir.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_16',
    title: '16. Rekap Kas Harian (EOD)',
    type: 'Fullstack',
    location: 'CashReconciliation.jsx, CashReconciliationController.php',
    description: 'Menu pengawasan uang laci kasir (laporan rekapitulasi kas harian). Menampilkan catatan modal awal laci, uang masuk per metode bayar, dan selisih uang tunai yang diinput oleh staf saat menutup kas.',
    workflow: 'Kasir tutup kas register dan input jumlah uang fisik -> Sesi EOD disimpan -> Owner meninjau riwayat tutup kasir untuk memvalidasi ada/tidaknya selisih uang.',
    benefit: 'Mencegah kebocoran arus kas laci kasir (staf) akibat kelalaian kembalian atau fraud.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_17',
    title: '17. Modul Tambahan (Add-ons)',
    type: 'Fullstack',
    location: 'ModuleList.jsx, ModuleController.php',
    description: 'Halaman toko aplikasi internal. Merchant dapat mengaktifkan modul tambahan sesuai kebutuhan operasional (seperti modul WhatsApp Gateway atau Loyalty Module).',
    workflow: 'Merchant memilih modul -> Klik aktifkan -> Sistem memvalidasi kelayakan modul pada paket lisensi -> Modul aktif dan memunculkan menu terkait di sidebar.',
    benefit: 'Fleksibilitas biaya bagi merchant, hanya perlu membayar fitur tambahan yang benar-benar digunakan.',
  },
  {
    category: 'Menu Web Panel Merchant',
    id: 'merchant_menu_18',
    title: '18. Pengaturan & Lisensi Toko',
    type: 'Fullstack',
    location: 'StoreSettings.jsx, LicensePage.jsx, StoreSettingsController.php, SubscriptionController.php',
    description: 'Pusat administrasi identitas toko dan tagihan billing. Owner dapat mengunggah logo usaha, mengubah nama struk, serta memantau status lisensi aktif beserta tombol upgrade paket.',
    workflow: 'Owner merubah profil/mengunggah logo -> Klik simpan -> Data langsung tersinkronisasi ke mesin kasir dan struk pembayaran thermal.',
    benefit: 'Mempermudah rebranding informasi struk kasir dan menjaga agar perpanjangan sewa SaaS tepat waktu.',
  },

  // 4. Cashier POS Panel
  {
    category: 'Cashier POS Panel',
    id: 'guide_pos_1',
    title: 'PIN Login Kasir',
    type: 'Fullstack',
    location: 'PosLogin.jsx, AuthController.php',
    description: 'Autentikasi cepat untuk staf kasir menggunakan PIN 4-6 digit untuk mempercepat pergantian shift kasir tanpa harus mengetik email dan password yang panjang.',
    workflow: 'Kasir memilih cabang tempat bekerja -> Input PIN unik -> Sistem memvalidasi kesesuaian PIN dengan karyawan cabang -> Login berhasil -> Redirect ke halaman kasir POS.',
    benefit: 'Keamanan cepat di area kasir fisik dan mempermudah pergantian operator mesin kasir (cashier shift switching).',
  },
  {
    category: 'Cashier POS Panel',
    id: 'guide_pos_2',
    title: 'Buka Kas Register (Cash Drawer Opening)',
    type: 'Fullstack',
    location: 'PosTransactionController.php, PosRegister.jsx',
    description: 'Proses wajib sebelum melayani transaksi di awal hari atau awal shift. Kasir harus memasukkan jumlah uang tunai modal awal (opening cash) di laci kasir.',
    workflow: 'Kasir input nominal modal awal -> Klik "Buka Kasir" -> Sistem mencatat sesi baru di tabel cash_registers dengan status open -> Kasir siap memproses pembayaran tunai/non-tunai.',
    benefit: 'Menghindari manipulasi uang modal dan mempermudah rekonsiliasi uang fisik di akhir shift.',
  },
  {
    category: 'Cashier POS Panel',
    id: 'guide_pos_3',
    title: 'Pencarian & Scan Barcode Produk',
    type: 'Fullstack',
    location: 'PosCashier.jsx, ProductController.php',
    description: 'Antarmuka penjualan POS yang responsif. Mendukung pencarian manual mengetik nama produk/SKU, klik visual kategori produk, atau langsung scan barcode produk menggunakan barcode scanner USB/Bluetooth.',
    workflow: 'Scanner membaca barcode produk -> Memicu input pencarian -> Sistem mencocokkan barcode di database -> Produk langsung masuk ke keranjang belanja kasir dengan qty +1 otomatis.',
    benefit: 'Mempercepat antrean pelayanan di kasir fisik, terutama pada tipe bisnis retail kelontong.',
  },
  {
    category: 'Cashier POS Panel',
    id: 'guide_pos_4',
    title: 'QRIS Otomatis Dinamis (Duitku / iPaymu)',
    type: 'Fullstack',
    location: 'PosTransactionController.php, PosCashier.jsx',
    description: 'Sistem pembayaran non-tunai modern. Saat kasir memilih metode QRIS, sistem memicu integrasi API payment gateway untuk menampilkan QR Code dinamis berisi nominal tagihan presisi di layar kasir.',
    workflow: 'Kasir pilih bayar QRIS -> Sistem kirim request nominal ke iPaymu/Duitku -> Menghasilkan gambar QR code dinamis -> Pelanggan scan QR -> Pembayaran lunas -> Webhook/callback terkirim ke backend -> Status transaksi POS berubah otomatis menjadi Completed.',
    benefit: 'Mencegah kesalahan input nominal pembayaran non-tunai oleh pelanggan dan mempercepat verifikasi uang masuk.',
  },
  {
    category: 'Cashier POS Panel',
    id: 'guide_pos_5',
    title: 'Pembelian PPOB Kasir (Pulsa, Token, Tagihan)',
    type: 'Fullstack',
    location: 'PosTransactionController.php, TenantPpobController.php',
    description: 'Menu kasir khusus untuk memproses transaksi produk digital langsung dari mesin kasir toko. Pelanggan bisa membeli token listrik, membayar PDAM, BPJS, atau isi ulang pulsa secara instan.',
    workflow: 'Kasir pilih menu PPOB -> Masukkan nomor meteran/ponsel pelanggan -> Cek Tagihan -> Pelanggan bayar tunai ke kasir -> Kasir klik bayar lunas -> Backend meneruskan request isi ulang ke Digiflazz API -> Produk digital sukses terkirim.',
    benefit: 'Menambah daya tarik toko merchant sebagai one-stop-payment center bagi masyarakat sekitar.',
  },

  // 5. Offline Mode & Sync
  {
    category: 'Offline Mode & Sync',
    id: 'guide_off_1',
    title: 'Penyimpanan Transaksi Offline',
    type: 'Frontend',
    location: 'PosCashier.jsx, LocalStorage / IndexedDB',
    description: 'Menjamin operasional kasir tetap berjalan tanpa gangguan saat koneksi internet terputus secara tiba-tiba. Transaksi tetap diproses secara lokal, struk thermal dicetak, dan data disimpan sementara di memori browser.',
    workflow: 'Internet terputus -> Kasir tetap scan produk -> Klik bayar -> Transaksi disimpan ke LocalStorage browser dengan status pending_sync -> Kasir dapat mencetak struk secara lokal.',
    benefit: 'Operasional pelayanan kasir 100% anti-macet meskipun internet penyedia layanan sedang mati.',
  },
  {
    category: 'Offline Mode & Sync',
    id: 'guide_off_2',
    title: 'Sinkronisasi Latar Belakang (Auto Background Sync)',
    type: 'Fullstack',
    location: 'PosCashier.jsx, PosTransactionController.php',
    description: 'Mekanisme pendeteksian koneksi internet aktif secara periodik. Begitu browser terhubung kembali ke internet, sistem otomatis mengirimkan (upload) antrean transaksi offline ke server cloud.',
    workflow: 'Koneksi internet kembali aktif -> Browser mendeteksi status online -> Mengirimkan seluruh transaksi dari LocalStorage secara bulk ke endpoint /api/pos/sync-offline -> Server mencatat transaksi ke database cloud.',
    benefit: 'Data penjualan di seluruh cabang tetap ter-update ke cloud secara transparan tanpa intervensi manual dari staf kasir.',
  },

  // 6. InWhatsApp Gateway
  {
    category: 'InWhatsApp Gateway',
    id: 'guide_iwa_1',
    title: 'Multi-Session Device Scanner',
    type: 'Fullstack',
    location: 'inwhatsapp gateway, ModuleSettings.jsx',
    description: 'Setiap merchant dapat menautkan nomor WhatsApp bisnis mereka sendiri (independent session) dengan melakukan pemindaian QR Code dari dashboard admin. Memungkinkan pengiriman struk digital menggunakan nomor toko masing-masing.',
    workflow: 'Owner buka menu WhatsApp -> Sistem menampilkan QR Code session dari gateway NodeJS/Baileys -> Owner scan QR via menu Tautkan Perangkat di HP -> Status WhatsApp terhubung -> Struk kasir terkirim menggunakan nomor owner.',
    benefit: 'Meningkatkan kredibilitas toko dengan mengirim struk langsung dari nomor resmi toko, bukan nomor sistem bersama.',
  },
  {
    category: 'InWhatsApp Gateway',
    id: 'guide_iwa_2',
    title: 'Broadcast Pemberitahuan Billing Superadmin',
    type: 'Fullstack',
    location: 'SuperAdminSettings.jsx, SubscriptionController.php',
    description: 'Sistem notifikasi otomatis kepada pemilik toko ketika masa langganan lisensi mereka akan segera berakhir atau ketika tagihan baru terbit.',
    workflow: 'Cron job mendeteksi H-7 lisensi kedalwarsa → Mengambil data kontak owner → Memanggil InWhatsApp API menggunakan nomor official admin → Mengirim pesan pengingat tagihan + link perpanjangan.',
    benefit: 'Meminimalkan keterlambatan pembayaran lisensi tenant dan mengotomatiskan proses penagihan.',
  },

  // ── 8. FITUR MOBILE OWNER APP ──────────────────────────────────────────────
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_1',
    title: '1. Dashboard Owner — Monitor Bisnis Real-Time',
    type: 'Fullstack',
    icon: 'desktop',
    location: '(tabs)/index.tsx · /api/dashboard · /api/dashboard/top-products · /api/user/notifications',
    description: 'Halaman utama aplikasi mobile owner. Menampilkan ringkasan bisnis hari ini (total penjualan, jumlah transaksi, avg per transaksi), grafik perbandingan vs kemarin, 5 produk terlaris, dan ringkasan low stock. Widget swipe-able dengan haptic feedback. Mendukung kamera scan barcode langsung dari home.',
    workflow: 'Buka app → Splash InKasir → Load auth dari SecureStore → Redirect ke (tabs) → Dashboard fetch: GET /api/dashboard, /api/dashboard/top-products, /api/user/notifications → Render kartu statistik hari ini → Widget Recent Transactions → Shortcut menu 17 fitur → Swipe kartu untuk melihat detail.',
    benefit: 'Owner tidak perlu buka laptop untuk memantau performa toko. Semua data kunci bisnis tersedia dalam genggaman.',
    sub_features: [
      '17 shortcut menu fitur dari dashboard home',
      'Statistik hari ini: total penjualan, jumlah transaksi, avg per transaksi',
      'Perbandingan vs kemarin dengan indikator naik/turun berwarna',
      '5 produk terlaris hari ini dengan bar visual',
      'Badge low stock merah di tab Inventori',
      'Kamera scan barcode untuk cek harga produk',
      'Pull-to-refresh update data terkini',
      'Swipe gesture pada kartu statistik',
      'Haptic feedback pada interaksi tombol',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_2',
    title: '2. POS Kasir Mobile (Full-Featured Cashier)',
    type: 'Fullstack',
    icon: 'cart',
    location: '(pos)/cashier.tsx (368KB!) · (pos)/register-check.tsx · (pos)/open-register.tsx',
    description: 'Terminal kasir lengkap dalam genggaman. File cashier.tsx (368KB) adalah komponen kasir mobile terbesar — setara dengan PosCashier.jsx di web. Mendukung scan barcode kamera, multi-metode bayar, QRIS dinamis, member poin, cetak struk Bluetooth/ESC-POS, mode offline, dan FnB table management.',
    workflow: 'Dari home tap "POS Kasir" → (pos)/register-check.tsx cek sesi aktif → Jika belum: open-register.tsx (input opening cash) → Masuk cashier.tsx → Scan produk via kamera → Tambah ke cart → Pilih member → Pilih metode bayar → Checkout → Cetak struk Bluetooth printer → Tutup register.',
    benefit: 'Kasir bisa berjalan dari smartphone Android/iOS tanpa perlu komputer. Ideal untuk merchant warung kecil atau bazaar event.',
    sub_features: [
      'Scan barcode produk via kamera smartphone',
      'Multi-metode bayar: Tunai, QRIS, Transfer, iPaymu dinamis',
      'Member lookup & loyalty poin redeem via OTP WA',
      'Cetak struk thermal via Bluetooth ESC/POS printer',
      'Mode offline: transaksi tersimpan lokal, auto-sync saat online',
      'FnB: pilih tipe order (Dine In/Takeaway) & nomor meja',
      'PPOB dari kasir mobile (pulsa, token, tagihan)',
      'Buka & tutup kas register dengan rekonsiliasi',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_3',
    title: '3. Laporan & Analitik (Reports)',
    type: 'Fullstack',
    icon: 'history',
    location: 'reports.tsx (127KB) · /api/reports/sales · /api/reports/products · /api/reports/payment-methods',
    description: 'Modul laporan multi-tab paling lengkap di mobile. Mencakup laporan penjualan (harian/mingguan/bulanan), laporan produk terlaris, laporan per metode pembayaran, laporan PPOB, laporan kasbon, dan grafik visual. Filter berdasarkan cabang dan rentang tanggal kustom.',
    workflow: 'Tap "Laporan" di home → reports.tsx → Pilih tab laporan: Penjualan / Produk / Metode Bayar / PPOB / Kasbon → Set filter periode (hari ini / minggu ini / bulan ini / custom range) → Set filter cabang → GET /api/reports/sales?branch=X&start=Y&end=Z → Render tabel + grafik → Share/export laporan.',
    benefit: 'Owner dapat mengambil keputusan bisnis berbasis data dari mana saja, kapan saja, tanpa perlu membuka PC.',
    sub_features: [
      'Tab laporan: Penjualan, Produk, Metode Bayar, PPOB, Kasbon',
      'Filter periode: Hari Ini, Minggu Ini, Bulan Ini, Custom Range',
      'Filter cabang untuk bisnis multi-outlet',
      'Grafik penjualan visual (bar chart/line)',
      'Tabel transaksi dengan pagination',
      'Export & share laporan',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_4',
    title: '4. Manajemen Produk & Varian',
    type: 'Fullstack',
    icon: 'cart',
    location: 'product-management.tsx (140KB) · /api/admin/products · /api/admin/categories · /api/admin/variants',
    description: 'Manajemen katalog produk lengkap dari mobile. Buat, edit, hapus produk dengan gambar (kamera/galeri), atur kategori, tambahkan varian (ukuran/warna/rasa), set harga grosir, kelola stok per cabang, dan upload barcode. Mendukung impor produk via CSV.',
    workflow: 'Tap "Produk" → product-management.tsx → List produk dengan search & filter kategori → Tap produk untuk edit → Ubah nama/harga/stok/kategori/gambar → Tambah varian: pilih tipe varian (size/color/taste) → Set harga & stok per varian → Simpan → PATCH /api/admin/products/{id} → Stok ter-update real-time di kasir.',
    benefit: 'Owner tidak perlu ke PC untuk update harga promo atau tambah produk baru. Perubahan langsung terlihat di kasir.',
    sub_features: [
      'CRUD produk: nama, SKU, harga, gambar, kategori, unit',
      'Varian produk: tambah/hapus/edit kombinasi varian',
      'Harga grosir: set minimum qty & harga khusus',
      'Stok per cabang: update stok di masing-masing cabang',
      'Upload foto produk via kamera atau galeri',
      'Scan barcode untuk assign barcode ke produk',
      'Filter & search produk real-time',
      'Import produk via CSV',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_5',
    title: '5. Gudang, Stok Opname & Purchase Order',
    type: 'Fullstack',
    icon: 'lookup',
    location: 'warehouse.tsx (58KB) · opname-session.tsx · po-create.tsx · po-detail.tsx · /api/admin/warehouse',
    description: 'Sistem manajemen gudang dan stok lengkap. Owner dapat membuat sesi stock opname (hitung fisik stok), membuat purchase order (PO) ke supplier, melihat riwayat mutasi stok, dan melacak barang masuk/keluar. Notifikasi otomatis saat stok di bawah minimum.',
    workflow: 'Tap "Gudang & Opname" → warehouse.tsx → Lihat stok semua produk per cabang → Tap "Buat Opname" → opname-session.tsx → Scan/input qty fisik tiap produk → Submit opname → Sistem hitung selisih (expected vs actual) → Catat adjustment → Untuk PO: Tap "Buat PO" → po-create.tsx → Pilih supplier → Pilih produk & qty → Submit PO → Supplier terima notifikasi.',
    benefit: 'Deteksi dini kehilangan stok (shrinkage) melalui selisih opname. PO digital menggantikan pencatatan manual pemesanan barang.',
    sub_features: [
      'Daftar stok semua produk dengan indikator low stock',
      'Sesi stock opname: hitung fisik, catat selisih',
      'Scan barcode saat opname untuk identifikasi cepat',
      'Riwayat mutasi stok (masuk/keluar/adjustment)',
      'Purchase Order: buat PO, pilih supplier & produk',
      'Detail PO: status (draft/sent/received/cancelled)',
      'Notifikasi push saat stok di bawah minimum',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_6',
    title: '6. Manajemen Karyawan & Absensi GPS',
    type: 'Fullstack',
    icon: 'trophy',
    location: 'employee-management.tsx (106KB) · /api/admin/employees · /api/admin/attendance · GPS geofencing',
    description: 'Sistem HR lengkap dalam satu layar. Kelola data karyawan (profil, PIN kasir, role, gaji), buat jadwal kerja, pantau absensi harian dengan validasi GPS (geofencing), hitung gaji otomatis, dan kelola izin/cuti. Badge merah otomatis jika karyawan belum absen hari ini.',
    workflow: 'Tap "Karyawan" → employee-management.tsx → Tab: Karyawan / Absensi / Jadwal / Gaji / Izin → Tab Karyawan: list staf aktif → Tambah karyawan: nama, email, PIN kasir, role, gaji pokok → Tab Absensi: GET /api/admin/attendance?date=today → Tampilkan status clock-in/out per karyawan + koordinat GPS → Karyawan absen via app mobile: POST /api/attendance (+ GPS coords) → Sistem validasi jarak dari lokasi toko (radius geofence) → Tolak jika di luar radius.',
    benefit: 'Eliminasi fraud absensi titip-presensi karena validasi GPS membuktikan kehadiran fisik karyawan di lokasi toko.',
    sub_features: [
      'CRUD karyawan: nama, email, PIN kasir, role, gaji',
      'Absensi GPS: validasi radius dari koordinat toko',
      'Jadwal kerja: atur shift per karyawan per hari',
      'Kalkulasi gaji otomatis berdasarkan kehadiran',
      'Manajemen izin/cuti: ajukan & approve dari mobile',
      'Tampilkan foto selfie absensi karyawan',
      'Laporan absensi bulanan per karyawan',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_7',
    title: '7. CRM Member & Loyalty Program',
    type: 'Fullstack',
    icon: 'trophy',
    location: 'crm.tsx (49KB) · loyalty.tsx · /api/admin/members · /api/admin/loyalty-tiers · /api/admin/point-config',
    description: 'Manajemen data pelanggan (CRM) dan program loyalitas dari mobile. Owner dapat melihat semua member, riwayat transaksi mereka, saldo poin, tier keanggotaan, dan mengkonfigurasi program poin (earn rate, redeem rate, tier otomatis). crm.tsx menampilkan segmentasi pelanggan berdasarkan nilai transaksi.',
    workflow: 'Tap "Member" → crm.tsx → List member + search → Tap member → Detail: profil, total transaksi, total poin, tier, riwayat pembelian → Edit member → Tambah poin manual → Tap "Loyalty" → loyalty.tsx → Konfigurasi: earn_per_rupiah (poin per 1000 rupiah), redeem_rate (1 poin = X rupiah), max_redeem_percent → Buat/edit tier: Bronze/Silver/Gold + discount_rate per tier → Simpan → POST /api/admin/loyalty-tiers.',
    benefit: 'Segmentasi dan retensi pelanggan tanpa software CRM mahal. Program poin mendorong repeat order dan meningkatkan average order value.',
    sub_features: [
      'List member dengan search by nama/nomor HP',
      'Detail member: profil, poin, tier, riwayat transaksi',
      'Tambah/edit/hapus member dari mobile',
      'Konfigurasi earn rate (poin per Rp transaksi)',
      'Konfigurasi redeem rate (nilai tukar poin ke rupiah)',
      'Tier system: Bronze/Silver/Gold dengan discount rate',
      'Auto-upgrade tier berdasarkan akumulasi poin/transaksi',
      'Segmentasi pelanggan berdasarkan nilai transaksi',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_8',
    title: '8. Kasbon (Hutang Pelanggan)',
    type: 'Fullstack',
    icon: 'dollar',
    location: 'debts.tsx (28KB) · /api/admin/debts · /api/admin/debts/{id}/pay',
    description: 'Manajemen hutang pelanggan (kasbon) dari mobile. Owner dapat melihat semua kasbon aktif, total outstanding per member, riwayat pembayaran cicilan, dan mencatat pelunasan. Terintegrasi dengan kasir POS sehingga kasbon baru otomatis terbuat saat kasir memilih metode "Kasbon" saat checkout.',
    workflow: 'Tap "Kasbon" → debts.tsx → List kasbon aktif + total outstanding → Filter: semua/belum lunas/lunas → Tap kasbon → Detail: rincian transaksi asal, jumlah total, riwayat cicilan → Tap "Catat Pembayaran" → Input nominal bayar + metode bayar → POST /api/admin/debts/{id}/pay → Status kasbon ter-update (sebagian/lunas) → Notifikasi WA ke member.',
    benefit: 'Eliminasi buku utang manual yang sering hilang atau salah catat. Riwayat kasbon digital bisa diakses kapan saja oleh owner.',
    sub_features: [
      'List semua kasbon aktif dengan total outstanding',
      'Filter by status: belum lunas / cicilan / lunas',
      'Detail kasbon: asal transaksi, total hutang, riwayat cicilan',
      'Catat pembayaran cicilan dengan metode bayar',
      'Notifikasi WA otomatis ke member saat ada pembayaran',
      'Laporan total kasbon per member',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_9',
    title: '9. Analisis AI (AI Business Analyst)',
    type: 'Fullstack',
    icon: 'desktop',
    location: 'ai-analyst.tsx (44KB) · /api/ai-analyst · /api/ai-analyst/recommendations · Gemini / OpenAI API',
    description: 'Fitur premium AI yang menganalisis data penjualan toko secara otomatis dan memberikan insight bisnis + rekomendasi aksi. Menggunakan LLM (Gemini/OpenAI) untuk memproses data transaksi dan menghasilkan narasi analisis dalam Bahasa Indonesia yang mudah dipahami owner.',
    workflow: 'Tap "Analisis AI" → ai-analyst.tsx → Pilih periode analisis (minggu ini/bulan ini/custom) → POST /api/ai-analyst (kirim data: total_sales, top_products, slow_moving, revenue_trend) → Backend kirim ke Gemini API → Gemini return narrative insights + recommendations JSON → Mobile render: 📊 Summary, 💡 Insights (temuan), ✅ Recommendations (aksi yang disarankan), 📈 Mini bar chart produk → Scroll untuk baca narasi AI.',
    benefit: 'Owner yang tidak punya background analitik mendapat panduan aksi konkret berbasis data, bukan sekadar angka mentah.',
    sub_features: [
      'Analisis tren penjualan harian/mingguan/bulanan',
      'Identifikasi produk laris vs slow-moving stock',
      'Rekomendasi aksi spesifik (restok, promosi, harga)',
      'Narasi AI dalam Bahasa Indonesia',
      'Mini ASCII bar chart visual perbandingan produk',
      'Filter periode custom untuk analisis mendalam',
      'Require plan has_ai_analyst untuk akses fitur',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_10',
    title: '10. Manajemen Supplier & Purchase Order',
    type: 'Fullstack',
    icon: 'settings',
    location: 'suppliers.tsx (28KB) · /api/admin/suppliers · /api/admin/purchase-orders',
    description: 'Kelola database supplier/pemasok dari mobile. Tambah profil supplier (nama, kontak, produk yang dipasok), pantau riwayat PO, dan hitung total hutang konsinyasi ke supplier dari akrual penjualan produk konsinyasi. Terintegrasi dengan modul Purchase Order di gudang.',
    workflow: 'Tap "Supplier" → suppliers.tsx → List supplier aktif → Tap supplier → Detail: profil kontak, daftar produk konsinyasi, saldo hutang konsinyasi, riwayat PO → Tambah supplier baru: nama, HP, alamat, bank account → Buat PO ke supplier dari halaman ini → Catat pembayaran hutang konsinyasi → POST /api/admin/suppliers/{id}/pay-debt.',
    benefit: 'Hubungan supplier terkelola profesional. Hutang konsinyasi terhitung otomatis dari setiap penjualan produk konsinyasi tanpa hitung manual.',
    sub_features: [
      'CRUD supplier: nama, kontak, alamat, bank account',
      'Daftar produk yang dipasok per supplier',
      'Saldo hutang konsinyasi otomatis dari penjualan',
      'Riwayat purchase order per supplier',
      'Catat pembayaran hutang konsinyasi',
      'Filter supplier aktif/non-aktif',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_11',
    title: '11. Kas & Rekonsiliasi Shift (Cash Reconciliation)',
    type: 'Fullstack',
    icon: 'dollar',
    location: 'cash-reconciliation.tsx (25KB) · /api/admin/cash-reconciliation · /api/admin/cash-registers',
    description: 'Dashboard rekonsiliasi kas akhir shift untuk owner. Tampilkan semua sesi register yang sudah ditutup beserta detail: opening cash, total penjualan per metode bayar, actual closing cash yang dilaporkan kasir, dan selisih (difference). Owner dapat mendeteksi ketidaksesuaian kas secara instan dari mobile.',
    workflow: 'Tap "Kas/Rekonsiliasi" → cash-reconciliation.tsx → GET /api/admin/cash-reconciliation?branch=X&date=Y → List sesi register (per kasir, per hari) → Tap sesi → Detail: opening_cash, total_cash_in, total_cash_out, expected_cash, actual_cash, difference → Warna indikator: hijau (sesuai), merah (kurang/selisih negatif), kuning (lebih) → Export laporan.',
    benefit: 'Deteksi fraud kasir dalam hitungan detik. Owner tidak perlu hadir fisik di kasir untuk mengaudit keseimbangan kas.',
    sub_features: [
      'List semua sesi register per cabang per tanggal',
      'Detail sesi: opening, cash-in, cash-out, expected, actual, difference',
      'Indikator warna: hijau/merah/kuning berdasarkan selisih',
      'Summary per metode pembayaran dalam satu sesi',
      'Filter cabang & tanggal',
      'Export laporan rekonsiliasi',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_12',
    title: '12. PPOB Mobile (Top-up & Tagihan Digital)',
    type: 'Fullstack',
    icon: 'mobile',
    location: 'ppob.tsx (45KB) · /api/tenant/ppob · /api/tenant/ppob/balance · Digiflazz API',
    description: 'Modul PPOB khusus untuk owner — berbeda dengan PPOB di kasir. Owner dapat memonitor saldo deposit PPOB (dari Digiflazz), melihat riwayat transaksi PPOB seluruh kasir, dan melakukan top-up saldo deposit langsung dari mobile. Deteksi otomatis operator dari nomor HP.',
    workflow: 'Tap dari Settings/Modul → ppob.tsx → Tab: Saldo / Riwayat / Top-up → Tab Saldo: GET /api/tenant/ppob/balance → Tampilkan saldo deposit Digiflazz → Tab Riwayat: GET /api/tenant/ppob/transactions → Filter by kasir/kategori/tanggal → Tab Top-up: Pilih nominal top-up → POST /api/tenant/ppob/topup → Instruksi transfer ke rekening Digiflazz → Saldo ter-update setelah konfirmasi.',
    benefit: 'Owner dapat memantau & mengisi saldo PPOB dari mana saja tanpa login ke dashboard Digiflazz terpisah.',
    sub_features: [
      'Tampilkan saldo deposit PPOB real-time',
      'Riwayat transaksi PPOB seluruh kasir',
      'Filter riwayat by kasir, kategori, tanggal',
      'Top-up saldo deposit PPOB',
      'Instruksi pembayaran top-up otomatis',
      'Notifikasi saldo PPOB hampir habis',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_13',
    title: '13. Modul Addon & Aktivasi Fitur',
    type: 'Fullstack',
    icon: 'settings',
    location: 'modules.tsx (57KB) · /api/admin/modules · /api/admin/qris-activation · qris-activation.tsx',
    description: 'Panel aktivasi modul tambahan berbayar. Owner dapat mengaktifkan/menonaktifkan fitur-fitur addon berdasarkan paket lisensi: WhatsApp Gateway, QRIS Terpusat, E-Invoice, FnB Features, dll. Modul QRIS memiliki alur aktivasi khusus dengan upload KTP, NPWP, foto selfie untuk verifikasi identitas.',
    workflow: 'Tap "Modul" → modules.tsx → List semua modul available dengan status aktif/tidak → Tap modul → Preview fitur + harga → Aktivasi: POST /api/admin/modules/activate → Untuk QRIS: qris-activation.tsx → Upload KTP + NPWP + selfie holding KTP → Submit → Status: pending_review → Admin InKasir verifikasi → Approved → status=approved → QRIS aktif di kasir.',
    benefit: 'Merchant dapat upgrade fitur secara mandiri tanpa menghubungi CS. Alur KYC QRIS menjamin keamanan dan kepatuhan regulasi PJSP.',
    sub_features: [
      'List semua modul dengan status aktif/nonaktif',
      'Preview detail fitur sebelum aktivasi',
      'Toggle on/off modul (sesuai paket lisensi)',
      'Aktivasi QRIS Terpusat: upload KTP + NPWP + selfie',
      'Status verifikasi QRIS: pending/approved/rejected',
      'WhatsApp gateway: scan QR untuk tautkan nomor WA',
      'FnB features: aktifkan fitur restoran & meja',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_14',
    title: '14. Pengaturan Toko & Konfigurasi Kasir',
    type: 'Fullstack',
    icon: 'settings',
    location: 'store-settings.tsx (74KB) · cashier-customize.tsx (26KB) · /api/admin/store-settings · /api/admin/branches',
    description: 'Kelola semua pengaturan toko dari mobile. Termasuk profil toko (nama, alamat, logo, kontak, jam operasi), konfigurasi struk thermal (header/footer text, tampilkan logo, nomor HP), pengaturan pajak (PPN exclusive/inclusive), dan kustomisasi tampilan kasir (tema warna, dark mode, ukuran kartu produk).',
    workflow: 'Tap "Pengaturan Toko" → store-settings.tsx → Tabs: Profil / Struk / Pajak / Printer / Kasir → Edit nama toko, upload logo (kamera/galeri), set alamat → Konfigurasi struk: header text, footer text, toggle tampilkan elemen → Set pajak: nama (PPN/Pajak Daerah), rate %, jenis (exclusive/inclusive) → Konfigurasi printer: mode (browser/USB), lebar kertas (58mm/80mm), auto-print → Kustomisasi kasir: warna, dark mode, layout, card size.',
    benefit: 'Merchant dapat mengubah tampilan dan konfigurasi kasir secara mandiri tanpa bantuan teknis. Perubahan langsung aktif di semua kasir cabang.',
    sub_features: [
      'Profil toko: nama, logo, alamat, kontak, jam operasi',
      'Konfigurasi struk: header/footer text, toggle elemen',
      'Upload logo toko via kamera atau galeri',
      'Pengaturan pajak: nama, rate, exclusive/inclusive',
      'Konfigurasi printer thermal: mode, lebar kertas, auto-print',
      'Kustomisasi kasir: warna primer, dark mode, card size, button style',
      'Konfigurasi QR self-order (FnB)',
      'Pengaturan metode pembayaran aktif',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_15',
    title: '15. Notifikasi Push (FCM) & In-App Alerts',
    type: 'Fullstack',
    icon: 'mobile',
    location: '_layout.tsx · notifications.tsx · /api/user/fcm-token · Firebase Cloud Messaging',
    description: 'Sistem notifikasi push real-time menggunakan Firebase Cloud Messaging (FCM). Owner menerima push notification untuk: stok produk hampir habis, kasbon jatuh tempo, kasir baru login, transaksi abnormal, atau pembaruan dari admin InKasir. Riwayat notifikasi tersimpan dan bisa dibaca di menu Notifikasi.',
    workflow: 'App pertama kali dibuka → _layout.tsx request permission notifikasi → Dapatkan FCM device token → POST /api/user/fcm-token (simpan token ke backend) → Server mau kirim notif → Buat notifikasi di Firebase → FCM kirim ke device → App tampilkan push notification dengan title + body + action → Tap notifikasi → Buka halaman relevan (deep link).',
    benefit: 'Owner selalu aware kondisi bisnis secara real-time tanpa harus aktif buka aplikasi setiap saat.',
    sub_features: [
      'FCM push notification untuk iOS & Android',
      'Kategori notifikasi: stok, kasbon, transaksi, sistem',
      'In-app notification badge di header',
      'Halaman riwayat notifikasi (notifications.tsx)',
      'Deep link: tap notifikasi langsung buka halaman relevan',
      'Bypass notifikasi pada Expo Go (development mode)',
      'Register FCM token ke backend saat login',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_16',
    title: '16. Force Update & Version Control',
    type: 'Fullstack',
    icon: 'wifi',
    location: '_layout.tsx · /api/public/system-settings · mobile_app_version · mobile_force_update',
    description: 'Mekanisme paksa update versi aplikasi yang dikendalikan SuperAdmin. Saat mobile_force_update=1 di system settings dan versi app user lebih lama dari mobile_app_version, aplikasi menampilkan layar blokir yang memaksa user mengunduh versi terbaru dari Play Store sebelum dapat digunakan.',
    workflow: 'App buka → _layout.tsx → GET /api/public/system-settings (timeout 4s) → Bandingkan: app_version vs mobile_app_version dari server → Jika mobile_force_update=1 AND current_version < server_version → Set mustUpdate=true → Render layar blokir update → User tidak dapat akses fitur apapun → Tombol "Perbarui Sekarang" → Linking.openURL(mobile_playstore_url) → Buka Play Store.',
    benefit: 'SuperAdmin InKasir dapat memaksa semua merchant update ke versi app terbaru untuk keamanan atau breaking changes, tanpa perlu komunikasi manual.',
    sub_features: [
      'Cek versi otomatis saat buka app',
      'Layar blokir jika versi outdated + force_update aktif',
      'URL Play Store dikonfigurasi dari SuperAdmin panel',
      'Tidak mengganggu jika server tidak dapat dijangkau (timeout 4s)',
      'Bypass pada Expo Go (development)',
      'Target versi minimum dikonfigurasi dari SystemSettings',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_17',
    title: '17. Keuangan Pribadi Owner',
    type: 'Fullstack',
    icon: 'dollar',
    location: 'personal-finance.tsx (27KB) · /api/admin/personal-finance · /api/admin/personal-finance/categories',
    description: 'Fitur pencatatan keuangan pribadi untuk owner, terpisah dari keuangan toko. Owner dapat mencatat pemasukan dan pengeluaran pribadi, mengkategorikannya, dan melihat ringkasan bulanan. Berguna untuk owner yang ingin memisahkan kas toko dan kas pribadi secara rapi.',
    workflow: 'Tap "Keuangan Pribadi" → personal-finance.tsx → Tab: Ringkasan / Transaksi / Kategori → Tab Ringkasan: total pemasukan, total pengeluaran, saldo bersih bulan ini → Tab Transaksi: list semua transaksi + filter periode → Tambah transaksi: pilih tipe (income/expense), nominal, kategori, tanggal, catatan → POST /api/admin/personal-finance → Saldo ter-update.',
    benefit: 'Bantu owner memisahkan keuangan bisnis dan pribadi sehingga laporan laba rugi toko lebih akurat dan pengelolaan gaji dari bisnis lebih transparan.',
    sub_features: [
      'Catat pemasukan & pengeluaran pribadi',
      'Kategori kustom (gaji, belanja, investasi, dll.)',
      'Ringkasan bulanan: income, expense, net balance',
      'Filter periode: bulan ini, bulan lalu, custom range',
      'Tampilkan chart distribusi pengeluaran',
      'Require plan has_personal_finance untuk akses',
    ],
  },
  {
    category: 'Mobile Owner App (InKasir Mobile)',
    id: 'mob_18',
    title: '18. Lisensi, Akun & Keamanan',
    type: 'Fullstack',
    icon: 'lock',
    location: 'license.tsx · account-info.tsx · security.tsx · /api/admin/license · /api/user/change-password',
    description: 'Halaman informasi lisensi, akun, dan keamanan. Owner dapat melihat detail paket berlangganan aktif, fitur yang tersedia, tanggal kedaluwarsa, dan melakukan perpanjangan. Termasuk manajemen profil akun (nama, email, HP, foto profil) dan pengaturan keamanan (ganti password, aktifkan 2FA).',
    workflow: 'Settings → license.tsx → GET /api/admin/license → Tampilkan: nama paket, tanggal aktif s/d kedaluwarsa, daftar fitur unlock (badges hijau) → Tombol "Perpanjang Lisensi" → Redirect ke halaman pembayaran → account-info.tsx: edit profil, upload foto → security.tsx: form ganti password → POST /api/user/change-password.',
    benefit: 'Owner tahu persis fitur apa yang sudah dibayar dan kapan lisensi berakhir, mengurangi surprise downtime saat lisensi habis.',
    sub_features: [
      'Info paket lisensi: nama, periode aktif, kedaluwarsa',
      'Daftar fitur unlocked dari paket saat ini',
      'Tombol perpanjang lisensi dengan redirect pembayaran',
      'Edit profil: nama, email, nomor HP, foto',
      'Upload foto profil via kamera atau galeri',
      'Ganti password akun',
      'Informasi versi app & nomor build',
    ],
  },
  {
    category: 'F&B Self-Order QR (QR Order)',
    id: 'qr_1',
    title: '1. Pemesanan Mandiri via QR (Self-Order Checkout)',
    type: 'Fullstack',
    icon: 'qrcode',
    location: 'PublicTableOrderController.php · routes/api.php · /api/table-order/info · /api/table-order/menu · /api/table-order/checkout',
    description: 'Fitur pemesanan mandiri oleh pelanggan langsung di meja restoran dengan memindai kode QR. Pelanggan dapat memindai QR Code meja untuk mengakses menu digital restoran, memilih produk dan varian, mengisi catatan pesanan, memilih metode pembayaran (Kasir atau QRIS), lalu mengirimkan pesanan secara langsung tanpa perlu menunggu pelayan datang.',
    workflow: 'Pelanggan memindai QR Code di meja → Browser membuka URL order web (/table-order?token=XYZ) → Frontend memanggil GET /api/table-order/info (validasi token meja & paket FnB aktif) → Frontend memanggil GET /api/table-order/menu (ambil kategori & produk aktif) → Pelanggan memilih menu & checkout → POST /api/table-order/checkout → POS Service memproses transaksi dengan status "pending", menetapkan status meja menjadi "occupied", dan menghitung nomor antrean → Transaksi pending otomatis ter-push ke layar kasir POS.',
    benefit: 'Mempercepat proses pemesanan makanan, mengurangi beban kerja pelayan, meminimalisir kesalahan pencatatan pesanan, dan meningkatkan kenyamanan pelanggan.',
    sub_features: [
      'Validasi token meja dengan geofence & subscription plan',
      'Daftar menu digital dinamis per cabang',
      'Opsi variasi/addon produk (level pedas, topping, dll)',
      'Metode pembayaran fleksibel: Bayar di Kasir (Cashier) atau QRIS Terpusat',
      'Nomor antrean (queue number) otomatis ter-generate',
      'Integrasi langsung ke dashboard kasir POS (real-time notification)',
    ],
  },
  {
    category: 'F&B Self-Order QR (QR Order)',
    id: 'qr_2',
    title: '2. Manajemen Meja & QR Code Generator',
    type: 'Fullstack',
    icon: 'table',
    location: 'RestaurantTableController.php · RestaurantTable.php · qr-order-settings.tsx · QrOrderSettings.jsx',
    description: 'Modul manajemen meja restoran untuk merchant. Memungkinkan owner atau admin untuk mengelola daftar meja per cabang, menghasilkan token QR unik untuk setiap meja, mengunduh file gambar QR Code untuk dicetak di meja fisik, serta melihat status hunian meja secara real-time.',
    workflow: 'Owner masuk menu Meja/QR Order di Web Merchant atau Mobile App → Klik "Tambah Meja" → Input nama/nomor meja → Sistem meng-generate token acak yang unik (qrcode_token) → Sistem membuat URL meja spesifik → Meng-generate QR Code menggunakan library/API QR → Owner mengunduh & mencetak QR Code untuk ditempel di meja fisik → Saat pelanggan memesan, status meja otomatis berubah menjadi "occupied" (terisi) → Kasir menyelesaikan transaksi meja → Status meja kembali ke "empty" (kosong).',
    benefit: 'Mempermudah kontrol tata letak restoran dan melacak status keterisian meja secara langsung dari dashboard kasir maupun aplikasi mobile owner.',
    sub_features: [
      'Manajemen meja per cabang (tambah, edit, hapus)',
      'Pemberian token QR Code unik terenkripsi per meja',
      'Download image QR Code resolusi tinggi untuk cetak',
      'Indikator status meja real-time (kosong / terisi / dibersihkan)',
      'Sinkronisasi status meja otomatis setelah pembayaran lunas',
    ],
  },
];

// Workflow steps for kasir
const KASIR_WORKFLOW_STEPS = [
  { title: 'Login PIN', desc: 'Pilih cabang & input PIN 4-6 digit atau admin auto-login', color: '#6366f1' },
  { title: 'Buka Kas', desc: 'Input modal awal uang tunai (opening cash)', color: '#8b5cf6' },
  { title: 'Scan Produk', desc: 'Scan barcode, ketik nama SKU, atau pilih kategori', color: '#0ea5e9' },
  { title: 'Pilih Varian', desc: 'Pilih varian produk dari modal jika ada', color: '#10b981' },
  { title: 'Atur Cart', desc: 'Update qty, hapus item, input diskon manual', color: '#f59e0b' },
  { title: 'Pilih Member', desc: 'Cari/daftarkan member untuk diskon & loyalty poin', color: '#ec4899' },
  { title: 'Redeem Poin', desc: 'OTP WA → verifikasi → poin dipotong', color: '#f97316' },
  { title: 'Bayar', desc: 'Tunai, QRIS, Transfer, QRIS Dinamis, atau Kasbon', color: '#ef4444' },
  { title: 'Checkout', desc: 'API proses: stok --, poin ++, hutang supplier ++', color: '#14b8a6' },
  { title: 'Cetak Struk', desc: 'Browser print, USB ESC/POS, atau kirim via WhatsApp', color: '#84cc16' },
  { title: 'Tutup Kas', desc: 'Hitung fisik uang, input actual_cash, cek selisih', color: '#6b7280' },
];

const KASIR_STATS = [
  { label: 'Fitur Kasir', value: '17+', icon: <DesktopOutlined />, color: '#6366f1' },
  { label: 'Metode Bayar', value: '6', icon: <CreditCardOutlined />, color: '#10b981' },
  { label: 'Layanan PPOB', value: '7+', icon: <MobileOutlined />, color: '#f59e0b' },
  { label: 'Lines of Code', value: '4.5K', icon: <AppstoreOutlined />, color: '#ef4444' },
];

export default function FeatureGuide() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('Semua');
  const [showAiPrompts, setShowAiPrompts] = useState(false);

  const handleCopyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text);
    message.success(`Prompt ${type} berhasil disalin ke clipboard!`);
  };

  // Filter categories dynamically
  const categories = ['Semua', ...new Set(FEATURES_GUIDE_DATA.map(item => item.category))];

  // Filter features based on search query and active tab
  const filteredData = FEATURES_GUIDE_DATA.filter(item => {
    const matchesSearch = 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.workflow.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesTab = activeTab === 'Semua' || item.category === activeTab;

    return matchesSearch && matchesTab;
  });

  const getTypeTag = (type) => {
    switch (type) {
      case 'Frontend': return <Tag color="blue" icon={<RocketOutlined />} style={{ borderRadius: 6, fontWeight: 600 }}>Frontend</Tag>;
      case 'Backend': return <Tag color="geekblue" icon={<DatabaseOutlined />} style={{ borderRadius: 6, fontWeight: 600 }}>Backend</Tag>;
      default: return <Tag color="purple" icon={<AppstoreOutlined />} style={{ borderRadius: 6, fontWeight: 600 }}>Fullstack</Tag>;
    }
  };

  const getFeatureIcon = (feat) => {
    const icon = feat.icon || '';
    const s = { fontSize: 18 };
    switch (icon) {
      case 'lock': return <LockOutlined style={{ ...s, color: '#6366f1' }} />;
      case 'dollar': return <DollarOutlined style={{ ...s, color: '#10b981' }} />;
      case 'desktop': return <DesktopOutlined style={{ ...s, color: '#0ea5e9' }} />;
      case 'search': return <SearchOutlined style={{ ...s, color: '#8b5cf6' }} />;
      case 'cart': return <ShoppingCartOutlined style={{ ...s, color: '#f59e0b' }} />;
      case 'trophy': return <TrophyOutlined style={{ ...s, color: '#ec4899' }} />;
      case 'calculator': return <BarChartOutlined style={{ ...s, color: '#14b8a6' }} />;
      case 'credit': return <CreditCardOutlined style={{ ...s, color: '#f97316' }} />;
      case 'checkout': return <CheckCircleOutlined style={{ ...s, color: '#22c55e' }} />;
      case 'printer': return <PrinterOutlined style={{ ...s, color: '#64748b' }} />;
      case 'history': return <HistoryOutlined style={{ ...s, color: '#a855f7' }} />;
      case 'table': return <TableOutlined style={{ ...s, color: '#0891b2' }} />;
      case 'lookup': return <SearchOutlined style={{ ...s, color: '#7c3aed' }} />;
      case 'mobile': return <MobileOutlined style={{ ...s, color: '#d97706' }} />;
      case 'wifi': return <WifiOutlined style={{ ...s, color: '#0ea5e9' }} />;
      case 'settings': return <SettingOutlined style={{ ...s, color: '#6b7280' }} />;
      default: return <BookOutlined style={{ ...s, color: '#FF750F' }} />;
    }
  };

  const isKasirCat = (cat) => cat === 'Fitur Kasir InKasir (Analisis Lengkap)';

  return (
    <div style={{ padding: '4px' }}>
      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>
          📚 Dokumentasi & Panduan Fitur Sistem
        </Title>
        <Paragraph style={{ color: '#64748b', margin: 0, fontSize: 13, marginTop: 4 }}>
          Alur kerja teknis, lokasi source code, dan manfaat bisnis setiap fitur <strong>InKasir POS · Mobile App · SuperAdmin</strong>.
        </Paragraph>
      </div>


      {/* Kasir Stats Banner — compact */}
      {(activeTab === 'Fitur Kasir InKasir (Analisis Lengkap)' || activeTab === 'Semua') && (
        <div style={{
          marginBottom: 16,
          borderRadius: 14,
          background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4c1d95 100%)',
          boxShadow: '0 6px 24px rgba(99,102,241,0.25)',
          padding: '14px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ color: '#e0e7ff', minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, color: '#a5b4fc', marginBottom: 2 }}>
              🏪 InKasir POS Terminal
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#ffffff', marginBottom: 2 }}>Analisis Lengkap Fitur Kasir</div>
            <div style={{ fontSize: 11, color: '#c7d2fe', lineHeight: 1.4, maxWidth: 380 }}>
              Dokumentasi teknis mendalam — login PIN hingga rekonsiliasi kas akhir shift.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {KASIR_STATS.map((stat, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: '8px 14px', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.15)', textAlign: 'center', minWidth: 70 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#ffffff' }}>{stat.value}</div>
                <div style={{ fontSize: 9, color: '#c7d2fe', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Kasir Workflow Timeline */}
      {activeTab === 'Fitur Kasir InKasir (Analisis Lengkap)' && (
        <Card
          style={{ marginBottom: 20, borderRadius: 16, border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}
          size="small"
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ArrowRightOutlined style={{ color: '#FF750F' }} />
              <span style={{ fontWeight: 700, fontSize: 14 }}>Alur Kerja Kasir Lengkap — End-to-End Flow</span>
            </div>
          }
        >
          <div style={{ overflowX: 'auto', paddingBottom: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', minWidth: 'max-content' }}>
              {KASIR_WORKFLOW_STEPS.map((step, i) => (
                <React.Fragment key={i}>
                  <div style={{
                    background: `${step.color}12`,
                    border: `1px solid ${step.color}40`,
                    borderRadius: 10,
                    padding: '10px 14px',
                    width: 140,
                    flexShrink: 0,
                  }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: step.color, marginBottom: 3, textTransform: 'uppercase', letterSpacing: 0.5 }}>Step {i + 1}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>{step.title}</div>
                    <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.4 }}>{step.desc}</div>
                  </div>
                  {i < KASIR_WORKFLOW_STEPS.length - 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                      <ArrowRightOutlined style={{ color: '#94a3b8', fontSize: 14 }} />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* AI Prompt Studio Card */}
      <Card
        style={{
          marginBottom: 20,
          borderRadius: 16,
          border: '1px solid #c4b5fd',
          background: 'linear-gradient(to bottom, #ffffff, #faf5ff)',
          boxShadow: '0 4px 20px rgba(139, 92, 246, 0.05)',
        }}
        size="small"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BulbOutlined style={{ color: '#8b5cf6', fontSize: 18 }} />
            <span style={{ fontWeight: 800, fontSize: 15, color: '#4c1d95' }}>
              🎨 AI Prompt Studio — Kit Pemasaran & Promosi InKasir
            </span>
          </div>
        }
        extra={
          <Button
            size="small"
            type="primary"
            ghost
            onClick={() => setShowAiPrompts(!showAiPrompts)}
            style={{ borderRadius: 8, fontWeight: 600, borderColor: '#8b5cf6', color: '#8b5cf6' }}
          >
            {showAiPrompts ? 'Sembunyikan Prompt' : 'Tampilkan Prompt'}
          </Button>
        }
      >
        {!showAiPrompts ? (
          <div style={{ padding: '4px 8px', color: '#4b5563', fontSize: 13 }}>
            Tersedia template prompt AI siap pakai untuk mendesain poster promosi kemitraan InKasir (menarik toko berlangganan), promosi produk unggulan merchant, dan pembuatan video promosi 10 detik menggunakan <strong>Seedance 2.0 / Luma / Kling</strong>. Klik <strong>"Tampilkan Prompt"</strong> untuk menyalin.
          </div>
        ) : (
          <div style={{ padding: '8px 4px 4px 4px' }}>
            <Row gutter={[16, 16]}>
              {/* Kolom 1: Menarik Toko untuk Berlangganan */}
              <Col xs={24} md={12} lg={8}>
                <Card
                  title={<span style={{ fontSize: 12, fontWeight: 700, color: '#1e1b4b' }}>📢 Poster Kemitraan (Menarik Toko Berlangganan)</span>}
                  bordered={false}
                  style={{ background: '#ffffff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.02)', border: '1px solid #e5e7eb', height: '100%' }}
                  size="small"
                >
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Tag color="purple" style={{ borderRadius: 4, fontWeight: 600, fontSize: 9 }}>AI IMAGE (DALL-E / MIDJOURNEY)</Tag>
                      <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => handleCopyToClipboard("A high-resolution, modern tech advertisement style photography, a smiling shop owner holding a tablet showing a colorful retail dashboard (InKasir logo on screen), clean retail shop background with warm ambient lighting. Text space at the top, minimal aesthetic, cinematic lighting, shot on 35mm lens, corporate branding style --ar 16:9", "Image Poster Kemitraan")} />
                    </div>
                    <pre style={{ whiteSpace: 'pre-wrap', background: '#f9fafb', padding: 8, borderRadius: 6, fontSize: 11, color: '#374151', border: '1px solid #f3f4f6', fontFamily: 'monospace', maxHeight: 110, overflowY: 'auto' }}>
                      A high-resolution, modern tech advertisement style photography, a smiling shop owner holding a tablet showing a colorful retail dashboard (InKasir logo on screen), clean retail shop background with warm ambient lighting. Text space at the top, minimal aesthetic, cinematic lighting, shot on 35mm lens, corporate branding style --ar 16:9
                    </pre>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Tag color="blue" style={{ borderRadius: 4, fontWeight: 600, fontSize: 9 }}>AI TEXT (CHATGPT / GEMINI)</Tag>
                      <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => handleCopyToClipboard("Saya adalah tim marketing dari InKasir (aplikasi POS Kasir Pintar & WhatsApp Gateway untuk UMKM). Buatkan naskah copywriting promosi poster untuk menarik pemilik toko/warung/kafe agar mau berlangganan InKasir. Tonjolkan fitur unggulan kami: Multi-cabang, Absensi GPS Karyawan, Cetak Struk via WhatsApp, Laporan Penjualan berbasis AI, dan Mode Offline. Berikan penawaran gratis trial 14 hari.", "Text Poster Kemitraan")} />
                    </div>
                    <pre style={{ whiteSpace: 'pre-wrap', background: '#f9fafb', padding: 8, borderRadius: 6, fontSize: 11, color: '#374151', border: '1px solid #f3f4f6', fontFamily: 'monospace', maxHeight: 110, overflowY: 'auto' }}>
                      Saya adalah tim marketing dari InKasir (aplikasi POS Kasir Pintar & WhatsApp Gateway untuk UMKM). Buatkan naskah copywriting promosi poster untuk menarik pemilik toko/warung/kafe agar mau berlangganan InKasir. Tonjolkan fitur unggulan kami: Multi-cabang, Absensi GPS Karyawan, Cetak Struk via WhatsApp, Laporan Penjualan berbasis AI, dan Mode Offline. Berikan penawaran gratis trial 14 hari.
                    </pre>
                  </div>
                </Card>
              </Col>

              {/* Kolom 2: Produk Unggulan & Paket Bundling */}
              <Col xs={24} md={12} lg={8}>
                <Card
                  title={<span style={{ fontSize: 12, fontWeight: 700, color: '#1e1b4b' }}>🔥 Poster Produk Unggulan & Bundling</span>}
                  bordered={false}
                  style={{ background: '#ffffff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.02)', border: '1px solid #e5e7eb', height: '100%' }}
                  size="small"
                >
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Tag color="purple" style={{ borderRadius: 4, fontWeight: 600, fontSize: 9 }}>AI IMAGE (DALL-E / MIDJOURNEY)</Tag>
                      <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => handleCopyToClipboard("Commercial advertisement flyer background, clean studio lighting, a bundle combo of [Nama Produk 1, e.g. Kopi Susu Aren] side-by-side with [Nama Produk 2, e.g. Croissant Cokelat], isolated on a pastel solid color background [Warna Background, e.g. soft beige / mint green], minimal aesthetic, high resolution, 3d render style, food design poster mockup --ar 4:3", "Image Poster Produk Unggulan")} />
                    </div>
                    <pre style={{ whiteSpace: 'pre-wrap', background: '#f9fafb', padding: 8, borderRadius: 6, fontSize: 11, color: '#374151', border: '1px solid #f3f4f6', fontFamily: 'monospace', maxHeight: 110, overflowY: 'auto' }}>
                      Commercial advertisement flyer background, clean studio lighting, a bundle combo of [Nama Produk 1, e.g. Kopi Susu Aren] side-by-side with [Nama Produk 2, e.g. Croissant Cokelat], isolated on a pastel solid color background [Warna Background, e.g. soft beige / mint green], minimal aesthetic, high resolution, 3d render style, food design poster mockup --ar 4:3
                    </pre>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Tag color="blue" style={{ borderRadius: 4, fontWeight: 600, fontSize: 9 }}>AI TEXT (CHATGPT / GEMINI)</Tag>
                      <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => handleCopyToClipboard("Berdasarkan data penjualan POS kami, produk terlaris minggu ini adalah \"[Nama Produk Unggulan]\". Buatkan naskah copywriting promosi poster untuk paket bundling \"[Nama Paket Bundling]\" yang menggabungkan produk unggulan tersebut dengan \"[Produk Pendamping]\" dengan harga coret coret diskon dari [Harga Normal] menjadi [Harga Promo]. Buat gaya bahasanya menyenangkan, seru, dan membuat orang merasa rugi jika melewatkan promo ini.", "Text Poster Produk Unggulan")} />
                    </div>
                    <pre style={{ whiteSpace: 'pre-wrap', background: '#f9fafb', padding: 8, borderRadius: 6, fontSize: 11, color: '#374151', border: '1px solid #f3f4f6', fontFamily: 'monospace', maxHeight: 110, overflowY: 'auto' }}>
                      Berdasarkan data penjualan POS kami, produk terlaris minggu ini adalah "[Nama Produk Unggulan]". Buatkan naskah copywriting promosi poster untuk paket bundling "[Nama Paket Bundling]" yang menggabungkan produk unggulan tersebut dengan "[Produk Pendamping]" dengan harga coret coret diskon dari [Harga Normal] menjadi [Harga Promo]. Buat gaya bahasanya menyenangkan, seru, dan membuat orang merasa rugi jika melewatkan promo ini.
                    </pre>
                  </div>
                </Card>
              </Col>

              {/* Kolom 3: Prompt Video Promosi 10 Detik */}
              <Col xs={24} md={24} lg={8}>
                <Card
                  title={<span style={{ fontSize: 12, fontWeight: 700, color: '#1e1b4b' }}>🎥 Prompt Video Promosi 10s (Seedance 2.0 / Luma)</span>}
                  bordered={false}
                  style={{ background: '#ffffff', borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.02)', border: '1px solid #e5e7eb', height: '100%' }}
                  size="small"
                >
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Tag color="cyan" style={{ borderRadius: 4, fontWeight: 600, fontSize: 9 }}>AI VIDEO (SEEDANCE 2.0 / KLING / LUMA)</Tag>
                      <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => handleCopyToClipboard("A 10-second high-quality commercial video. Starts with a close-up of a busy coffee shop counter with customers waiting. Suddenly, the camera smooth-pans to a cashier tapping a smartphone showing InKasir app interface. Instantly, the queue clears up with a fast-motion sequence. Warm cinematic lighting, smooth 60fps, professional camera movement, commercial grading, commercial advertising style.", "Video Promosi 10s")} />
                    </div>
                    <pre style={{ whiteSpace: 'pre-wrap', background: '#f9fafb', padding: 8, borderRadius: 6, fontSize: 11, color: '#374151', border: '1px solid #f3f4f6', fontFamily: 'monospace', maxHeight: 270, overflowY: 'auto' }}>
                      A 10-second high-quality commercial video. Starts with a close-up of a busy coffee shop counter with customers waiting. Suddenly, the camera smooth-pans to a cashier tapping a smartphone showing InKasir app interface. Instantly, the queue clears up with a fast-motion sequence. Warm cinematic lighting, smooth 60fps, professional camera movement, commercial grading, commercial advertising style.
                    </pre>
                  </div>
                  
                  <div style={{ background: '#e0f2fe', borderRadius: 8, padding: 8, border: '1px solid #bae6fd' }}>
                    <div style={{ fontSize: 11, color: '#0369a1', fontWeight: 600 }}>💡 Tips Video Generatif</div>
                    <div style={{ fontSize: 10, color: '#0284c7', marginTop: 2, lineHeight: 1.4 }}>
                      Copy prompt video di atas dan tempelkan ke tool video generator seperti Seedance 2.0, Kling AI, atau Luma Dream Machine untuk merender video promosi 10 detik yang sangat memikat.
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </Card>

      {/* Search Toolbar */}
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Input
          placeholder="Cari nama fitur, alur kerja, nama file..."
          prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          allowClear
          style={{ flex: 1, minWidth: 200, borderRadius: 10 }}
        />
        <Text type="secondary" style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0 }}>
          <span style={{ color: '#FF750F', fontWeight: 700 }}>{filteredData.length}</span>
          <span style={{ color: '#94a3b8' }}> / {FEATURES_GUIDE_DATA.length} fitur</span>
        </Text>
      </div>

      {/* Tabs */}
      <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          type="line"
          tabBarGutter={4}
          tabBarStyle={{ marginBottom: 20, flexWrap: 'nowrap', overflowX: 'auto' }}
          style={{ width: '100%' }}
        >
          {categories.map(cat => {
            const catFeatures = filteredData.filter(item => cat === 'Semua' || item.category === cat);
            const isKasir = isKasirCat(cat);
            const tabLabel = cat === 'Fitur Kasir InKasir (Analisis Lengkap)' ? '🏪 Kasir' : cat === 'Mobile Owner App (InKasir Mobile)' ? '📱 Mobile' : cat === 'Landing Page & Onboarding' ? 'Landing' : cat === 'Tenant Admin / Owner Panel' ? 'Tenant Admin' : cat === 'Super Admin Panel' ? 'Super Admin' : cat === 'Offline Mode & Sync' ? 'Offline Sync' : cat === 'InWhatsApp Gateway' ? 'WhatsApp' : cat === 'F&B Self-Order QR (QR Order)' ? '🍽️ QR Order' : cat;
            return (
              <TabPane
                tab={
                  <span style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap' }}>
                    {tabLabel}{' '}
                    <Badge
                      count={catFeatures.length}
                      size="small"
                      style={{ backgroundColor: cat === activeTab ? (isKasir ? '#6366f1' : '#FF750F') : '#94a3b8', marginLeft: 4 }}
                    />
                  </span>
                }
                key={cat}
              >
                {catFeatures.length === 0 ? (
                  <Alert
                    message="Tidak Ada Hasil"
                    description="Tidak ada dokumentasi fitur yang cocok dengan kata kunci pencarian Anda pada kategori ini."
                    type="info"
                    showIcon
                    style={{ borderRadius: 12 }}
                  />
                ) : (
                  <Collapse
                    accordion
                    expandIconPosition="end"
                    style={{ background: 'transparent', border: 'none' }}
                  >
                    {catFeatures.map(feat => (
                      <Panel
                        key={feat.id}
                        header={
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '96%', flexWrap: 'wrap', gap: '6px', minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                              <span style={{ flexShrink: 0 }}>{getFeatureIcon(feat)}</span>
                              <Text strong style={{ fontSize: 14, color: '#0f172a', lineHeight: 1.4 }}>{feat.title}</Text>
                            </div>
                            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                              {getTypeTag(feat.type)}
                              <Tag color={isKasirCat(feat.category) ? 'geekblue' : feat.category.includes('Mobile') ? 'orange' : 'cyan'} style={{ borderRadius: 6, fontWeight: 500, fontSize: 11 }}>
                                {isKasirCat(feat.category) ? 'Kasir' : feat.category.includes('Mobile') ? 'Mobile' : feat.category.split(' ')[0]}
                              </Tag>
                            </div>
                          </div>
                        }
                        style={{
                          marginBottom: 16,
                          background: isKasirCat(feat.category) ? '#f5f3ff' : '#f8fafc',
                          borderRadius: 12,
                          border: isKasirCat(feat.category) ? '1px solid #c4b5fd' : '1px solid #e2e8f0',
                          overflow: 'hidden',
                        }}
                      >
                        <div style={{ padding: '4px 8px 12px 8px' }}>
                          <Row gutter={[24, 16]}>
                            <Col xs={24} lg={16}>
                              {/* Description */}
                              <div style={{ marginBottom: 16 }}>
                                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                  <InfoCircleOutlined style={{ marginRight: 6, color: '#FF750F' }} /> Deskripsi Fitur
                                </Text>
                                <Paragraph style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, textAlign: 'justify' }}>
                                  {feat.description}
                                </Paragraph>
                              </div>

                              {/* Workflow */}
                              <div style={{ marginBottom: feat.sub_features ? 16 : 8 }}>
                                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                  <PlayCircleOutlined style={{ marginRight: 6, color: '#FF750F' }} /> Alur Kerja Teknis (Workflow)
                                </Text>
                                <div style={{ background: '#0f172a', padding: '10px 14px', borderRadius: 8, overflowX: 'auto' }}>
                                  <div style={{ fontSize: 12, color: '#94a3b8', fontFamily: 'monospace', lineHeight: 1.9, wordBreak: 'break-word', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 0' }}>
                                    {feat.workflow.split(' → ').map((step, i, arr) => (
                                      <React.Fragment key={i}>
                                        <span style={{
                                          color: i === 0 ? '#7dd3fc' : i === arr.length - 1 ? '#86efac' : '#e2e8f0',
                                          fontWeight: i === 0 || i === arr.length - 1 ? 700 : 400,
                                          whiteSpace: 'pre-wrap',
                                        }}>
                                          {step}
                                        </span>
                                        {i < arr.length - 1 && (
                                          <span style={{ color: '#f97316', margin: '0 3px', fontWeight: 700, flexShrink: 0 }}>→</span>
                                        )}
                                      </React.Fragment>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              {/* Sub-features (Kasir only) */}
                              {feat.sub_features && feat.sub_features.length > 0 && (
                                <div>
                                  <Text strong style={{ display: 'block', marginBottom: 8, fontSize: 13, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                    <CheckCircleOutlined style={{ marginRight: 6, color: '#6366f1' }} /> Sub-Fitur & Detail Teknis
                                  </Text>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {feat.sub_features.map((sf, i) => (
                                      <Tag key={i} style={{ borderRadius: 20, padding: '3px 10px', fontSize: 12, background: '#ede9fe', border: '1px solid #c4b5fd', color: '#5b21b6' }}>
                                        ✓ {sf}
                                      </Tag>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </Col>

                            <Col xs={24} lg={8}>
                              <div style={{ background: '#ffffff', padding: '16px', borderRadius: 12, border: '1px solid #e2e8f0', height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
                                {/* Source code location */}
                                <div>
                                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12, color: '#64748b', textTransform: 'uppercase' }}>
                                    <DatabaseOutlined style={{ marginRight: 6 }} /> Lokasi Source Code
                                  </Text>
                                  <div style={{ background: '#0f172a', borderRadius: 8, padding: '10px 12px' }}>
                                    {feat.location.split(' · ').map((loc, i) => (
                                      <div key={i} style={{ fontFamily: 'monospace', fontSize: 11, color: i === 0 ? '#7dd3fc' : '#64748b', marginBottom: i < feat.location.split(' · ').length - 1 ? 4 : 0 }}>
                                        {loc}
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                <Divider style={{ margin: '0' }} />

                                {/* Business benefit */}
                                <div>
                                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12, color: '#64748b', textTransform: 'uppercase' }}>
                                    <BulbOutlined style={{ marginRight: 6, color: '#eab308' }} /> Manfaat Bisnis
                                  </Text>
                                  <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 12px' }}>
                                    <Text style={{ fontSize: 13, color: '#78350f', display: 'block', lineHeight: 1.5, fontStyle: 'italic' }}>
                                      "{feat.benefit}"
                                    </Text>
                                  </div>
                                </div>
                              </div>
                            </Col>
                          </Row>
                        </div>
                      </Panel>
                    ))}
                  </Collapse>
                )}
              </TabPane>
            );
          })}
        </Tabs>
      </Card>
    </div>
  );
}

