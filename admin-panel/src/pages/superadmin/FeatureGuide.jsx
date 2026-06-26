import React, { useState } from 'react';
import { Card, Input, Typography, Row, Col, Space, Tag, Tabs, Collapse, Alert, Divider, Badge, Button } from 'antd';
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
  FileTextOutlined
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
    workflow: 'Cron job mendeteksi H-7 lisensi kedalwarsa -> Mengambil data kontak owner -> Memanggil InWhatsApp API menggunakan nomor official admin -> Mengirim pesan pengingat tagihan + link perpanjangan.',
    benefit: 'Meminimalkan keterlambatan pembayaran lisensi tenant dan mengotomatiskan proses penagihan.',
  }
];

export default function FeatureGuide() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('Semua');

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

  return (
    <div style={{ padding: '4px' }}>
      {/* Header Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: 20 }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>
            Dokumentasi & Panduan Fitur Sistem
          </Title>
          <Paragraph style={{ color: '#64748b', margin: 0, fontSize: 14 }}>
            Penjelasan alur kerja teknis (*workflow*), lokasi file *source code*, dan manfaat bisnis untuk setiap fitur platform **InKasir POS & InWhatsApp Gateway**.
          </Paragraph>
        </div>
      </div>

      {/* Searching Toolbar */}
      <Card style={{ marginBottom: 20, borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }} size="small">
        <Row gutter={16} align="middle" style={{ padding: '8px' }}>
          <Col xs={24} md={12}>
            <Input
              placeholder="Cari nama fitur, alur kerja, nama file controller..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              allowClear
              style={{ width: '100%', borderRadius: 10, padding: '8px 12px' }}
            />
          </Col>
          <Col xs={24} md={12} style={{ textAlign: 'right', marginTop: '8px', marginBottom: '8px' }}>
            <Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>
              Menampilkan <span style={{ color: '#FF750F', fontWeight: 700 }}>{filteredData.length}</span> dari <span style={{ fontWeight: 600 }}>{FEATURES_GUIDE_DATA.length}</span> fitur terdaftar
            </Text>
          </Col>
        </Row>
      </Card>

      {/* Tabs Layout */}
      <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab} 
          type="card"
          tabBarStyle={{ marginBottom: 24 }}
          style={{ width: '100%' }}
        >
          {categories.map(cat => {
            const catFeatures = filteredData.filter(item => cat === 'Semua' || item.category === cat);
            return (
              <TabPane 
                tab={
                  <span style={{ fontWeight: 600, padding: '0 4px' }}>
                    {cat} <Badge count={catFeatures.length} size="small" style={{ backgroundColor: cat === activeTab ? '#FF750F' : '#94a3b8', marginLeft: 4 }} />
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
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '96%', flexWrap: 'wrap', gap: '8px' }}>
                            <Space size="middle">
                              <BookOutlined style={{ color: '#FF750F', fontSize: 16 }} />
                              <Text strong style={{ fontSize: 15, color: '#0f172a' }}>{feat.title}</Text>
                            </Space>
                            <Space>
                              {getTypeTag(feat.type)}
                              <Tag color="cyan" style={{ borderRadius: 6, fontWeight: 500 }}>{feat.category}</Tag>
                            </Space>
                          </div>
                        }
                        style={{
                          marginBottom: 16,
                          background: '#f8fafc',
                          borderRadius: 12,
                          border: '1px solid #e2e8f0',
                          overflow: 'hidden'
                        }}
                      >
                        <div style={{ padding: '4px 12px 12px 12px' }}>
                          {/* Row for Description and Info */}
                          <Row gutter={[24, 16]}>
                            <Col xs={24} lg={16}>
                              <div style={{ marginBottom: 16 }}>
                                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                  <InfoCircleOutlined style={{ marginRight: 6, color: '#FF750F' }} /> Deskripsi Fitur
                                </Text>
                                <Paragraph style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, textAlign: 'justify' }}>
                                  {feat.description}
                                </Paragraph>
                              </div>

                              <div style={{ marginBottom: 8 }}>
                                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                  <PlayCircleOutlined style={{ marginRight: 6, color: '#FF750F' }} /> Alur Kerja Teknis (Workflow)
                                </Text>
                                <div style={{ background: '#ffffff', padding: '12px 16px', borderRadius: 8, border: '1px dashed #cbd5e1' }}>
                                  <Paragraph style={{ fontSize: 13, color: '#334155', margin: 0, lineHeight: 1.5 }}>
                                    {feat.workflow}
                                  </Paragraph>
                                </div>
                              </div>
                            </Col>

                            <Col xs={24} lg={8}>
                              <div style={{ background: '#ffffff', padding: '16px', borderRadius: 12, border: '1px solid #e2e8f0', height: '100%' }}>
                                <div style={{ marginBottom: 16 }}>
                                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12, color: '#64748b', textTransform: 'uppercase' }}>
                                    <DatabaseOutlined style={{ marginRight: 6 }} /> Lokasi File Source Code
                                  </Text>
                                  <Tag color="default" style={{ padding: '4px 8px', borderRadius: 6, fontSize: 11, fontFamily: 'monospace', width: '100%', whiteSpace: 'normal', height: 'auto', border: '1px solid #e2e8f0' }}>
                                    {feat.location}
                                  </Tag>
                                </div>

                                <Divider style={{ margin: '12px 0' }} />

                                <div>
                                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12, color: '#64748b', textTransform: 'uppercase' }}>
                                    <BulbOutlined style={{ marginRight: 6, color: '#eab308' }} /> Manfaat Bisnis
                                  </Text>
                                  <Text style={{ fontSize: 13, color: '#475569', display: 'block', fontStyle: 'italic', lineHeight: 1.4 }}>
                                    "{feat.benefit}"
                                  </Text>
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
