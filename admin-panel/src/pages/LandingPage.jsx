import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import dayjs from 'dayjs';

const fmt = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

/* ── Inline SVG Icon Components ── */
const IconBox = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
    <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
    <line x1="12" y1="22.08" x2="12" y2="12"/>
  </svg>
);

const IconTrendUp = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
    <polyline points="17 6 23 6 23 12"/>
  </svg>
);

const IconCreditCard = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/>
    <line x1="1" y1="10" x2="23" y2="10"/>
  </svg>
);

const IconShield = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

const IconHeadphones = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 18v-6a9 9 0 0 1 18 0v6"/>
    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>
  </svg>
);

const IconAlertTriangle = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
    <line x1="12" y1="9" x2="12" y2="13"/>
    <line x1="12" y1="17" x2="12.01" y2="17"/>
  </svg>
);

const IconStar = ({ size = 16, color = '#FF4F18' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="none">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
  </svg>
);

const IconTarget = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <circle cx="12" cy="12" r="6"/>
    <circle cx="12" cy="12" r="2"/>
  </svg>
);

const IconArrowRight = ({ size = 16, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12"/>
    <polyline points="12 5 19 12 12 19"/>
  </svg>
);

const IconRocket = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/>
    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>
    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/>
    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>
  </svg>
);

const IconStore = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/>
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
    <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/>
    <path d="M2 7h20"/>
    <path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7"/>
  </svg>
);

const IconScissors = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6" cy="6" r="3"/>
    <circle cx="6" cy="18" r="3"/>
    <line x1="20" y1="4" x2="8.12" y2="15.88"/>
    <line x1="14.47" y1="14.48" x2="20" y2="20"/>
    <line x1="8.12" y1="8.12" x2="12" y2="12"/>
  </svg>
);

const IconCoffee = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 8h1a4 4 0 1 1 0 8h-1"/>
    <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>
    <line x1="6" y1="2" x2="6" y2="4"/>
    <line x1="10" y1="2" x2="10" y2="4"/>
    <line x1="14" y1="2" x2="14" y2="4"/>
  </svg>
);

const IconShirt = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.57a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.57a2 2 0 0 0-1.34-2.23z"/>
  </svg>
);

const IconWashingMachine = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18"/>
    <path d="M17 6V3H7v3"/>
    <rect width="18" height="18" x="3" y="3" rx="2"/>
    <circle cx="12" cy="13" r="4"/>
    <path d="M9.5 10.5 12 13l2-2"/>
  </svg>
);

const IconBuildingStore = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);

const IconLogoMark = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
    <rect width="28" height="28" rx="8" fill="#FF4F18"/>
    <path d="M8 14L12 18L20 10" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M8 8h12M8 20h7" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
  </svg>
);

const IconUsers = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);

const IconWhatsapp = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
  </svg>
);

const IconCamera = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
    <circle cx="12" cy="13" r="4"/>
  </svg>
);

const IconPrinter = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 6 2 18 2 18 9"/>
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
    <rect x="6" y="14" width="12" height="8"/>
  </svg>
);

const IconCpu = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="4" width="16" height="16" rx="2" ry="2"/>
    <rect x="9" y="9" width="6" height="6"/>
    <line x1="9" y1="1" x2="9" y2="4"/>
    <line x1="15" y1="1" x2="15" y2="4"/>
    <line x1="9" y1="20" x2="9" y2="23"/>
    <line x1="15" y1="20" x2="15" y2="23"/>
    <line x1="20" y1="9" x2="23" y2="9"/>
    <line x1="20" y1="15" x2="23" y2="15"/>
    <line x1="1" y1="9" x2="4" y2="9"/>
    <line x1="1" y1="15" x2="4" y2="15"/>
  </svg>
);

const IconTiktok = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/>
  </svg>
);

const IconList = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6"/>
    <line x1="8" y1="12" x2="21" y2="12"/>
    <line x1="8" y1="18" x2="21" y2="18"/>
    <line x1="3" y1="6" x2="3.01" y2="6"/>
    <line x1="3" y1="12" x2="3.01" y2="12"/>
    <line x1="3" y1="18" x2="3.01" y2="18"/>
  </svg>
);

const IconWifi = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <line x1="12" y1="20" x2="12.01" y2="20"/>
  </svg>
);

const IconAward = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="7"/>
    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
  </svg>
);

const IconDollarSign = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="1" x2="12" y2="23"/>
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
  </svg>
);

const IconFileText = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
    <line x1="16" y1="13" x2="8" y2="13"/>
    <line x1="16" y1="17" x2="8" y2="17"/>
    <polyline points="10 9 9 9 8 9"/>
  </svg>
);

const IconCalendarOff = ({ size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2v4M16 2v4"/>
    <rect x="3" y="4" width="18" height="18" rx="2"/>
    <line x1="3" y1="10" x2="21" y2="10"/>
    <line x1="9" y1="16" x2="15" y2="16"/>
    <path d="m14 14-2 2-2-2"/>
    <line x1="3" y1="3" x2="21" y2="21"/>
  </svg>
);

const getFeaturesList = (appName) => [
  {
    title: 'Aplikasi Kasir (POS) & QRIS',
    category: 'POS & PENJUALAN',
    badgeColor: '#FF4F18',
    badgeBg: 'rgba(255, 79, 24, 0.08)',
    description: `Transaksi kilat dengan tampilan intuitif. Dukung pencatatan tunai, diskon, hingga pembayaran QRIS terintegrasi otomatis.`,
    icon: <IconCreditCard size={24} color="#FF4F18" />,
    iconBg: 'rgba(255, 79, 24, 0.06)'
  },
  {
    title: 'Manajemen Stok & Opname',
    category: 'INVENTARIS',
    badgeColor: '#0EA5E9',
    badgeBg: 'rgba(14, 165, 233, 0.08)',
    description: 'Pantau stok real-time, terima notifikasi otomatis saat stok menipis, dan lakukan audit stock opname tanpa menutup toko.',
    icon: <IconBox size={24} color="#0EA5E9" />,
    iconBg: 'rgba(14, 165, 233, 0.06)'
  },
  {
    title: 'Transaksi PPOB & Tagihan',
    category: 'FITUR TAMBAHAN',
    badgeColor: '#10B981',
    badgeBg: 'rgba(16, 185, 129, 0.08)',
    description: 'Jual pulsa, paket data, token PLN, BPJS, PDAM, dan pembayaran tagihan online lainnya untuk menambah keuntungan outlet.',
    icon: <IconWifi size={24} color="#10B981" />,
    iconBg: 'rgba(16, 185, 129, 0.06)'
  },
  {
    title: 'Struk WhatsApp Otomatis',
    category: 'FITUR TAMBAHAN',
    badgeColor: '#10B981',
    badgeBg: 'rgba(16, 185, 129, 0.08)',
    description: 'Kirim struk belanja digital secara instan ke WhatsApp pelanggan Anda. Lebih hemat biaya kertas dan ramah lingkungan.',
    icon: <IconWhatsapp size={24} color="#10B981" />,
    iconBg: 'rgba(16, 185, 129, 0.06)'
  },
  {
    title: 'CRM & Poin Loyalitas',
    category: 'CRM & PELANGGAN',
    badgeColor: '#8B5CF6',
    badgeBg: 'rgba(139, 92, 246, 0.08)',
    description: 'Kelola data pelanggan, catat riwayat belanja, dan berikan akumulasi poin loyalitas reward otomatis di setiap transaksi.',
    icon: <IconAward size={24} color="#8B5CF6" />,
    iconBg: 'rgba(139, 92, 246, 0.06)'
  },
  {
    title: 'Multi-Cabang & Multi-Outlet',
    category: 'POS & PENJUALAN',
    badgeColor: '#FF4F18',
    badgeBg: 'rgba(255, 79, 24, 0.08)',
    description: 'Kelola dan pantau kinerja operasional banyak outlet cabang toko secara terpusat dalam satu dasbor.',
    icon: <IconBuildingStore size={24} color="#FF4F18" />,
    iconBg: 'rgba(255, 79, 24, 0.06)'
  },
  {
    title: 'Sinkronisasi Stok Tiktok',
    category: 'INTEGRASI',
    badgeColor: '#EC4899',
    badgeBg: 'rgba(236, 72, 153, 0.08)',
    description: 'Sambungkan stok fisik toko offline dengan toko online Tiktok. Stok online sinkron otomatis saat kasir bertransaksi.',
    icon: <IconTiktok size={24} color="#EC4899" />,
    iconBg: 'rgba(236, 72, 153, 0.06)'
  },
  {
    title: 'Absensi Selfie & Deteksi GPS',
    category: 'MANAJEMEN KARYAWAN',
    badgeColor: '#F59E0B',
    badgeBg: 'rgba(245, 158, 11, 0.08)',
    description: 'Verifikasi kehadiran staf dengan verifikasi foto selfie dan lokasi GPS yang presisi saat masuk atau pulang kerja.',
    icon: <IconCamera size={24} color="#F59E0B" />,
    iconBg: 'rgba(245, 158, 11, 0.06)'
  },
  {
    title: 'Manajemen Shift Kasir',
    category: 'POS & PENJUALAN',
    badgeColor: '#FF4F18',
    badgeBg: 'rgba(255, 79, 24, 0.08)',
    description: 'Kelola kas awal shift, pantau uang masuk, dan mudahkan proses serah terima kasir di setiap akhir shift dengan aman.',
    icon: <IconUsers size={24} color="#FF4F18" />,
    iconBg: 'rgba(255, 79, 24, 0.06)'
  },
  {
    title: 'Sistem Penggajian (Payroll)',
    category: 'MANAJEMEN KARYAWAN',
    badgeColor: '#F59E0B',
    badgeBg: 'rgba(245, 158, 11, 0.08)',
    description: 'Penghitungan gaji bulanan staf toko secara otomatis berdasarkan data kehadiran, bonus penjualan, dan denda terlambat.',
    icon: <IconDollarSign size={24} color="#F59E0B" />,
    iconBg: 'rgba(245, 158, 11, 0.06)'
  },
  {
    title: 'Pengaturan Printer Bluetooth',
    category: 'KONEKTIVITAS',
    badgeColor: '#64748B',
    badgeBg: 'rgba(100, 116, 139, 0.08)',
    description: 'Hubungkan printer thermal Bluetooth atau LAN dengan mudah. Atur format struk belanja ukuran 58mm atau 80mm.',
    icon: <IconPrinter size={24} color="#64748B" />,
    iconBg: 'rgba(100, 116, 139, 0.06)'
  },
  {
    title: 'Analisis & Prediksi AI',
    category: 'ANALISIS DATA',
    badgeColor: '#4F46E5',
    badgeBg: 'rgba(79, 70, 229, 0.08)',
    description: 'Dapatkan prediksi produk paling laku dan analisis tren bisnis mendatang dengan algoritma kecerdasan buatan (AI).',
    icon: <IconCpu size={24} color="#4F46E5" />,
    iconBg: 'rgba(79, 70, 229, 0.06)'
  },
  {
    title: 'Lacak Produk Kadaluarsa',
    category: 'MANAJEMEN PRODUK',
    badgeColor: '#EF4444',
    badgeBg: 'rgba(239, 68, 68, 0.08)',
    description: 'Pantau tanggal kadaluarsa produk secara otomatis. Terima peringatan dini untuk produk yang akan atau sudah kadaluarsa sebelum merugikan bisnis Anda.',
    icon: <IconCalendarOff size={24} color="#EF4444" />,
    iconBg: 'rgba(239, 68, 68, 0.06)'
  }
];

const sectors = {
  fnb: {
    name: 'F&B (Kuliner)',
    title: 'Solusi Cerdas untuk Restoran, Kafe, dan Waralaba Kuliner',
    tagline: 'Kelola meja, pantau resep bahan baku, terima pembayaran instan, dan hubungkan pesanan dapur secara otomatis.',
    bullets: [
      'Manajemen Meja & Dine-In Terintegrasi',
      'Pencatatan Resep & Pengurangan Bahan Baku Otomatis',
      'Kirim Struk Nota via WhatsApp ke Pelanggan',
      'Dukung Cetak Tiket Pesanan ke Dapur & Bar'
    ],
    pills: ['Dapur Otomatis', 'Kartu Resep', 'Manajemen Meja', 'Struk WA'],
    mockupText: 'Kasir Utama - Kafe Coffee Bean'
  },
  retail: {
    name: 'Toko Retail',
    title: 'Tingkatkan Penjualan Butik, Minimarket & Toko Kelontong',
    tagline: 'Percepat checkout dengan barcode scanner, sinkronisasi stok tiktok, dan kelola ribuan SKU produk tanpa lemot.',
    bullets: [
      'Scan Barcode Cepat di Meja Kasir',
      'Sinkronisasi Stok dengan Tiktok Shop & Marketplace',
      'Sistem Membership Poin Loyalitas Pelanggan',
      'Notifikasi Peringatan Stok Menipis Otomatis'
    ],
    pills: ['Barcode Scanner', 'Kupon Poin', 'Multi-SKU', 'Stok Limit'],
    mockupText: 'Inventory Pusat - Cabang Kelapa Gading'
  },
  service: {
    name: 'Jasa & Servis',
    title: 'Kelola Antrian Laundry, Bengkel, dan Jasa Servis Lainnya',
    tagline: 'Lacak status cucian/servisan, kirim pengingat otomatis via WhatsApp, dan kelola performa komisi teknisi/karyawan.',
    bullets: [
      'Lacak Status Pesanan (Antrian, Proses, Selesai)',
      'Notifikasi WhatsApp Otomatis saat Servis Selesai',
      'Pencatatan Berat (Kg) & Satuan untuk Laundry',
      'Kalkulasi Komisi Teknisi / Staf per Transaksi'
    ],
    pills: ['Lacak Status', 'WA Pengingat', 'Komisi Teknisi', 'Multi-Unit'],
    mockupText: 'Layanan Antrian Bengkel / Laundry'
  },
  beauty: {
    name: 'Salon & Klinik',
    title: 'Solusi Booking Barbershop, Salon, dan Estetika Kecantikan',
    tagline: 'Atur jadwal reservasi pelanggan, kurangi antrean manual, dan maksimalkan komisi untuk para stylist atau terapis.',
    bullets: [
      'Sistem Reservasi & Booking Tanggal/Jam Pelanggan',
      'Pembagian Komisi Stylist / Terapis Cepat & Akurat',
      'Katalog Paket Treatment & Jasa Custom',
      'Program Loyalitas Tiering Member (Silver/Gold)'
    ],
    pills: ['Booking Jadwal', 'Komisi Stylist', 'Paket Treatment', 'Silver/Gold Tier'],
    mockupText: 'Registrasi Booking - Barbershop Premium'
  },
  franchise: {
    name: 'Waralaba & Cabang',
    title: 'Kontrol Penuh Rantai Outlet Bisnis Multi-Cabang Anda',
    tagline: 'Konsolidasikan laporan penjualan semua cabang secara real-time, transfer stok antar gudang, dan kelola hak akses manajer.',
    bullets: [
      'Konsolidasi Laporan Penjualan Multi-Outlet Real-time',
      'Transfer Stok & Mutasi Barang antar Gudang Cabang',
      'Manajemen Akun Staf dengan Hak Akses Berbeda',
      'Supplier Management & Pembelian PO Terpusat'
    ],
    pills: ['Multi-Cabang', 'Transfer Stok', 'Hak Akses Staf', 'Laporan Pusat'],
    mockupText: 'Konsolidasi Omset Pusat - InKasir Enterprise'
  }
};

export default function LandingPage() {
  const [appName, setAppName] = useState('InKasir');
  const [activeSector, setActiveSector] = useState('fnb');
  const [appLogo, setAppLogo] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [privacyContent, setPrivacyContent] = useState('');
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);
  const [blogs, setBlogs] = useState([]);
  const [selectedBlog, setSelectedBlog] = useState(null);
  const [termsModalVisible, setTermsModalVisible] = useState(false);
  const [contactModalVisible, setContactModalVisible] = useState(false);
  const [aboutModalVisible, setAboutModalVisible] = useState(false);
  const [aboutUsContent, setAboutUsContent] = useState('');
  const [contactUsContent, setContactUsContent] = useState('');

  useEffect(() => {
    axios.get('/public/system-settings').then(r => {
      setAppName(r.data.app_name || 'InKasir');
      setAppLogo(r.data.app_logo);
      setPrivacyContent(r.data.privacy_policy_content || '');
      setAboutUsContent(r.data.about_us_content || '');
      setContactUsContent(r.data.contact_us_content || '');
    }).catch(() => {});

    axios.get('/public/plans').then(r => {
      setPlans(r.data || []);
    }).catch(() => {}).finally(() => setLoadingPlans(false));

    axios.get('/public/blogs').then(r => {
      setBlogs(r.data || []);
    }).catch(() => {});
  }, []);

  return (
    <div style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif", background: '#FCFAF7', color: '#0F172A', minHeight: '100vh', overflowX: 'hidden', position: 'relative' }}>
      {/* ─── Background Decorations ─── */}
      <div className="grid-pattern-overlay" />
      <div className="decor-blob-1" />
      <div className="decor-blob-2" />
      <div className="decor-blob-3" />
      <div className="decor-dots-1" />
      <div className="decor-dots-2" />
      <div className="decor-ring-1" />
      <div className="decor-ring-2" />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
        
        /* Background & Decoration Elements CSS */
        .grid-pattern-overlay {
          position: absolute;
          inset: 0;
          background-image: linear-gradient(rgba(15, 23, 42, 0.015) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(15, 23, 42, 0.015) 1px, transparent 1px);
          background-size: 40px 40px;
          pointer-events: none;
          z-index: 0;
        }

        .decor-blob-1 {
          position: absolute;
          width: 600px;
          height: 600px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(255, 79, 24, 0.08) 0%, transparent 70%);
          filter: blur(100px);
          top: -100px;
          right: -100px;
          z-index: 0;
          pointer-events: none;
          animation: float-slow 15s ease-in-out infinite alternate;
        }
        
        .decor-blob-2 {
          position: absolute;
          width: 700px;
          height: 700px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(79, 70, 229, 0.06) 0%, transparent 70%);
          filter: blur(120px);
          top: 30%;
          left: -200px;
          z-index: 0;
          pointer-events: none;
          animation: float-slow 20s ease-in-out infinite alternate-reverse;
        }

        .decor-blob-3 {
          position: absolute;
          width: 500px;
          height: 500px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(16, 185, 129, 0.05) 0%, transparent 70%);
          filter: blur(80px);
          bottom: 10%;
          right: -100px;
          z-index: 0;
          pointer-events: none;
          animation: float-slow 18s ease-in-out infinite alternate;
        }

        .decor-dots-1 {
          position: absolute;
          width: 150px;
          height: 150px;
          background-image: radial-gradient(rgba(255, 79, 24, 0.15) 15%, transparent 15%);
          background-size: 16px 16px;
          top: 12%;
          left: 4%;
          opacity: 0.8;
          pointer-events: none;
          z-index: 1;
        }

        .decor-dots-2 {
          position: absolute;
          width: 120px;
          height: 120px;
          background-image: radial-gradient(rgba(79, 70, 229, 0.12) 15%, transparent 15%);
          background-size: 14px 14px;
          bottom: 25%;
          right: 3%;
          opacity: 0.7;
          pointer-events: none;
          z-index: 1;
        }

        .decor-ring-1 {
          position: absolute;
          width: 100px;
          height: 100px;
          border: 10px solid rgba(255, 79, 24, 0.03);
          border-radius: 50%;
          top: 25%;
          left: 8%;
          pointer-events: none;
          z-index: 1;
          animation: spin-slow 25s linear infinite;
        }

        .decor-ring-2 {
          position: absolute;
          width: 140px;
          height: 140px;
          border: 14px solid rgba(79, 70, 229, 0.02);
          border-radius: 50%;
          bottom: 15%;
          left: 5%;
          pointer-events: none;
          z-index: 1;
          animation: spin-slow 35s linear infinite reverse;
        }

        @keyframes float-slow {
          0% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-30px) scale(1.05); }
          100% { transform: translateY(0) scale(1); }
        }

        @keyframes spin-slow {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        /* Utility classes */
        .container { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
        
        /* Navbar Links */
        .nav-link { 
          color: #475569; 
          text-decoration: none; 
          font-size: 14px; 
          font-weight: 600; 
          transition: all 0.2s ease; 
        }
        .nav-link:hover { color: #FF4F18; }
        
        /* Navbar Links Container Responsive */
        .nav-links-container {
          display: flex;
          gap: 32px;
        }
        @media (max-width: 768px) {
          .nav-links-container {
            display: none !important;
          }
        }

        /* Buttons */
        .btn-primary { 
          background: #FF4F18; 
          color: #fff; 
          border: none; 
          border-radius: 12px; 
          font-weight: 700; 
          cursor: pointer; 
          font-size: 14px;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 0 4px 14px rgba(255, 79, 24, 0.25);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }
        .btn-primary:hover { 
          background: #e03e0d;
          transform: translateY(-2px); 
          box-shadow: 0 8px 20px rgba(255, 79, 24, 0.4); 
        }
        
        .btn-outline { 
          background: transparent; 
          color: #475569; 
          border: 1px solid #E2E8F0; 
          border-radius: 12px; 
          font-weight: 600; 
          cursor: pointer; 
          font-size: 14px;
          transition: all 0.25s ease; 
        }
        .btn-outline:hover { 
          border-color: #FF4F18; 
          color: #FF4F18; 
          background: rgba(255, 79, 24, 0.02);
          transform: translateY(-1px);
        }

        /* Hero Responsive Grid */
        .hero-grid {
          display: grid;
          grid-template-columns: 1.12fr 0.88fr;
          gap: 48px;
          align-items: center;
        }
        @media (max-width: 991px) {
          .hero-grid {
            grid-template-columns: 1fr;
            text-align: center;
            gap: 56px;
          }
          .hero-left-content {
            display: flex;
            flex-direction: column;
            align-items: center;
          }
          .hero-social-proof {
            justify-content: center;
          }
        }

        /* Brand Row gap responsive */
        .brand-container {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 64px;
          flex-wrap: wrap;
          opacity: 0.6;
        }
        .brand-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 15px;
          font-weight: 800;
          color: #475569;
          letter-spacing: -0.02em;
        }
        @media (max-width: 600px) {
          .brand-container {
            gap: 32px;
          }
        }

        /* Feature Card & Grid */
        .feat-card {
          background: #FFFFFF;
          border: 1px solid rgba(241, 245, 249, 0.9);
          border-radius: 20px;
          padding: 36px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.03);
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .feat-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 20px 40px rgba(15, 23, 42, 0.08);
          border-color: rgba(255, 79, 24, 0.15);
        }
        .feat-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 24px;
        }

        /* Ecosystem Grid Responsive */
        .ecosystem-grid {
          display: grid;
          grid-template-columns: 1.2fr 1.8fr;
          gap: 32px;
          align-items: stretch;
        }
        @media (max-width: 991px) {
          .ecosystem-grid {
            grid-template-columns: 1fr;
          }
        }

        /* Ecosystem Subgrid Splits */
        .ecosystem-subgrid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
        }
        @media (max-width: 600px) {
          .ecosystem-subgrid {
            grid-template-columns: 1fr;
          }
        }

        /* Pricing Card & Grid */
        .pricing-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 24px;
          max-width: 1000px;
          margin: 0 auto;
        }
        .plan-card { 
          background: #FFFFFF; 
          border: 1px solid #E2E8F0; 
          border-radius: 24px; 
          padding: 36px; 
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); 
          position: relative; 
          overflow: hidden; 
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.02);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .plan-card:hover { 
          transform: translateY(-8px); 
          box-shadow: 0 24px 48px rgba(15, 23, 42, 0.08); 
        }
        /* Billing Toggle styling */
        .billing-toggle-container {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-bottom: 48px;
        }
        .toggle-btn {
          padding: 10px 22px;
          border-radius: 100px;
          font-weight: 700;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          border: none;
        }
        .toggle-btn.active {
          background: #FF4F18;
          color: #FFF;
          box-shadow: 0 4px 14px rgba(255, 79, 24, 0.25);
        }
        .toggle-btn:not(.active) {
          background: rgba(15, 23, 42, 0.04);
          color: #64748B;
        }
        .toggle-btn:not(.active):hover {
          background: rgba(15, 23, 42, 0.08);
          color: #0F172A;
        }

        /* Testimonial Card & Grid */
        .testi-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
          max-width: 960px;
          margin: 0 auto;
        }
        @media (max-width: 768px) {
          .testi-grid {
            grid-template-columns: 1fr;
          }
        }
        .testi-card {
          background: #FFFFFF;
          border: 1px solid rgba(241, 245, 249, 0.9);
          border-radius: 24px;
          padding: 32px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.03);
          transition: all 0.3s ease;
        }
        .testi-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 36px rgba(15, 23, 42, 0.06);
        }

        /* Footer Responsive */
        .footer-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 24px;
        }
        @media (max-width: 768px) {
          .footer-row {
            flex-direction: column;
            text-align: center;
          }
          .footer-links {
            justify-content: center;
          }
        }
        .footer-link {
          color: #64748B;
          text-decoration: none;
          font-weight: 600;
          font-size: 13px;
          cursor: pointer;
          transition: color 0.2s ease;
          letter-spacing: 0.04em;
        }
        .footer-link:hover {
          color: #FF4F18;
        }

        /* Animations */
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        .floating-mockup {
          animation: float 6s ease-in-out infinite;
        }
        .floating-badge-1 {
          animation: bounce-slow 5s ease-in-out infinite;
        }
        .floating-badge-2 {
          animation: bounce-slow 4.5s ease-in-out infinite 1s;
        }
        @media (max-width: 480px) {
          .floating-badge-1 {
            left: 2% !important;
            top: -5% !important;
          }
          .floating-badge-2 {
            right: 2% !important;
            bottom: -5% !important;
          }
        }

        /* Ecosystem BG decoration */
        .ecosystem-rocket-bg {
          position: absolute;
          right: -5%;
          bottom: -10%;
          opacity: 0.08;
          transform: rotate(-15deg);
          pointer-events: none;
        }

        /* Star rating row */
        .star-row {
          display: flex;
          gap: 3px;
          margin-bottom: 16px;
        }

        /* Blog card hover rules */
        .blog-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 20px 40px rgba(15, 23, 42, 0.08) !important;
          border-color: rgba(255, 79, 24, 0.15) !important;
        }
        .blog-card:hover .blog-card-img {
          transform: scale(1.05);
        }
      `}</style>

      {/* ─── NAVBAR ─── */}
      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: 'rgba(252, 250, 247, 0.85)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(226, 232, 240, 0.8)', padding: '12px 0' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={appLogo || "/logo.png"} alt="logo" style={{ height: 56, objectFit: 'contain' }} />
          </div>
          <div className="nav-links-container">
            <a href="#fitur" className="nav-link">Fitur</a>
            <a href="#harga" className="nav-link">Harga</a>
            {blogs && blogs.length > 0 && <a href="#blog" className="nav-link">Blog</a>}
          </div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <Link to="/login" className="nav-link" style={{ marginRight: 4 }}>Login</Link>
            <Link to="/daftar">
              <button className="btn-primary" style={{ padding: '10px 22px', fontSize: 14 }}>Get Started</button>
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── HERO SECTION ─── */}
      <section style={{ padding: '140px 0 100px 0', position: 'relative', background: 'radial-gradient(circle at 80% 20%, rgba(255, 79, 24, 0.04) 0%, transparent 60%)' }}>
        <div className="container hero-grid">
          
          {/* Left Column (Content) */}
          <div className="hero-left-content">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255, 79, 24, 0.06)', border: '1px solid rgba(255, 79, 24, 0.15)', borderRadius: 100, padding: '6px 16px', fontSize: 12, fontWeight: 700, color: '#FF4F18', marginBottom: 24, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <IconTarget size={13} color="#FF4F18" />
              Solusi POS No. 1 UMKM
            </div>
            <h1 style={{ fontSize: 'clamp(36px, 4.5vw, 56px)', fontWeight: 900, lineHeight: 1.15, color: '#0F172A', marginBottom: 24, letterSpacing: '-0.03em' }}>
              Kelola Bisnis<br />Lebih Mudah dengan<br />
              <span style={{ color: '#FF4F18' }}>{appName}</span>
            </h1>
            <p style={{ fontSize: 16, color: '#64748B', lineHeight: 1.7, marginBottom: 36, maxWidth: 500 }}>
              Solusi kasir digital cerdas untuk UMKM hingga bisnis skala besar. Pantau performa toko Anda dari mana saja, kapan saja dengan enkripsi data tercanggih.
            </p>
            
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 40, justifyContent: 'inherit' }}>
              <Link to="/daftar">
                <button className="btn-primary" style={{ padding: '16px 32px', fontSize: 16 }}>
                  Mulai Gratis Sekarang <IconArrowRight size={16} color="#fff" />
                </button>
              </Link>
            </div>

            {/* Social Proof */}
            <div className="hero-social-proof" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', marginLeft: 4 }}>
                {['https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80',
                  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80',
                  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80'
                ].map((img, idx) => (
                  <img 
                    key={idx}
                    src={img} 
                    alt="User profile" 
                    style={{ width: 36, height: 36, borderRadius: '50%', border: '2px solid #FCFAF7', marginLeft: idx > 0 ? -10 : 0, objectFit: 'cover' }} 
                  />
                ))}
              </div>
              <span style={{ fontSize: 13, color: '#64748B', fontWeight: 600, textAlign: 'left' }}>
                <strong style={{ color: '#0F172A' }}>10,000+</strong> pemilik bisnis di Indonesia telah bergabung
              </span>
            </div>
          </div>

          {/* Right Column (Mockup Showcase) */}
          <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
            {/* Background glowing blob */}
            <div style={{ position: 'absolute', width: '300px', height: '300px', borderRadius: '50%', background: 'rgba(255, 79, 24, 0.08)', filter: 'blur(60px)', zIndex: 0 }}></div>

            <div style={{ position: 'relative', width: '100%', maxWidth: 550, display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 1 }}>
              {/* Tablet Showcase */}
              <div style={{ width: '90%', background: '#FFF', borderRadius: 16, padding: 6, boxShadow: '0 20px 50px rgba(15, 23, 42, 0.08)', border: '1px solid rgba(226, 232, 240, 0.9)', overflow: 'hidden', alignSelf: 'flex-start' }}>
                <div style={{ background: '#F1F5F9', borderBottom: '1px solid #E2E8F0', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444' }} />
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#F59E0B' }} />
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }} />
                  <div style={{ fontSize: 9, color: '#94A3B8', fontWeight: 600, marginLeft: 8 }}>inkasir.com/super-admin/laporan</div>
                </div>
                <img 
                  src="/images/mockup-tablet.png" 
                  alt="Dashboard InKasir Tablet" 
                  style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '0 0 12px 12px' }}
                />
              </div>

              {/* Mobile Showcase (Floating & Overlapping) */}
              <div 
                className="floating-mockup"
                style={{ 
                  position: 'absolute', 
                  bottom: '-30px', 
                  right: '0', 
                  width: '42%', 
                  background: '#1E293B', 
                  borderRadius: 24, 
                  padding: '5px', 
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', 
                  border: '4px solid #0F172A',
                  overflow: 'hidden'
                }}
              >
                {/* Speaker/Camera notch */}
                <div style={{ height: 10, background: '#0F172A', borderRadius: '10px 10px 0 0', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <div style={{ width: 30, height: 3, background: '#1E293B', borderRadius: 2 }} />
                </div>
                <img 
                  src="/images/mockup-mobile.png" 
                  alt="InKasir Mobile POS" 
                  style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 18 }}
                />
              </div>

              {/* Floating Badge 1: Total Sales */}
              <div className="floating-badge-1" style={{ position: 'absolute', top: '10%', left: '-5%', background: '#FFFFFF', borderRadius: 16, padding: '10px 14px', boxShadow: '0 10px 25px rgba(0, 0, 0, 0.05)', border: '1px solid rgba(226, 232, 240, 0.8)', display: 'flex', flexDirection: 'column', gap: 2, zIndex: 2 }}>
                <span style={{ fontSize: 9, color: '#64748B', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <IconTrendUp size={9} color="#10B981" /> Total Sales
                </span>
                <span style={{ fontSize: 14, color: '#FF4F18', fontWeight: 800 }}>Rp 207.105</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── FITUR UNGGULAN SECTION ─── */}
      <section id="fitur" style={{ padding: '100px 0', background: '#FFFFFF' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <h2 style={{ fontSize: 36, fontWeight: 950, color: '#0F172A', marginBottom: 16, letterSpacing: '-0.02em' }}>Fitur Unggulan Untuk Bisnis Anda</h2>
            <p style={{ color: '#64748B', fontSize: 16, maxWidth: 600, margin: '0 auto', lineHeight: 1.6 }}>
              Kami menyediakan ekosistem digital lengkap yang dibutuhkan untuk menjalankan bisnis dengan lebih efisien dan modern.
            </p>
          </div>
          
          <div className="feat-grid">
            {getFeaturesList(appName).map((f, idx) => (
              <div key={idx} className="feat-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 14, background: f.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {f.icon}
                    </div>
                    <span style={{ 
                      fontSize: 10, 
                      fontWeight: 800, 
                      color: f.badgeColor, 
                      background: f.badgeBg, 
                      padding: '4px 10px', 
                      borderRadius: 100, 
                      letterSpacing: '0.05em' 
                    }}>
                      {f.category}
                    </span>
                  </div>
                  <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', marginBottom: 12 }}>{f.title}</h3>
                  <p style={{ color: '#64748B', fontSize: 13.5, lineHeight: 1.6 }}>
                    {f.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PILIH SOLUSI USAHA SECTION ─── */}
      <section style={{ padding: '100px 0', background: '#FCFAF7', borderBottom: '1px solid #E2E8F0' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 50 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#FF4F18', background: 'rgba(255, 79, 24, 0.06)', padding: '6px 16px', borderRadius: 100, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              SATU APLIKASI, SEMUA BISNIS
            </span>
            <h2 style={{ fontSize: 'clamp(28px, 3.5vw, 38px)', fontWeight: 950, color: '#0F172A', marginTop: 16, marginBottom: 16, letterSpacing: '-0.02em' }}>
              Pilih Solusi Terbaik Sesuai Jenis Usaha Anda
            </h2>
            <p style={{ color: '#64748B', fontSize: 16, maxWidth: 600, margin: '0 auto', lineHeight: 1.6 }}>
              {appName} dirancang fleksibel dengan alur kerja spesifik yang dapat disesuaikan dengan kebutuhan unik masing-masing industri.
            </p>
          </div>

          {/* Tab buttons */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 48 }}>
            {Object.keys(sectors).map((key) => {
              const isActive = activeSector === key;
              return (
                <button
                  key={key}
                  onClick={() => setActiveSector(key)}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '100px',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer',
                    transition: 'all 0.25s ease',
                    border: 'none',
                    background: isActive ? '#FF4F18' : 'rgba(15, 23, 42, 0.04)',
                    color: isActive ? '#FFF' : '#475569',
                    boxShadow: isActive ? '0 4px 14px rgba(255, 79, 24, 0.25)' : 'none'
                  }}
                >
                  {sectors[key].name}
                </button>
              );
            })}
          </div>

          {/* Sector Content Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 64, alignItems: 'center' }}>
            {/* Left Content */}
            <div>
              <h3 style={{ fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 900, color: '#0F172A', marginBottom: 18, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                {sectors[activeSector].title}
              </h3>
              <p style={{ fontSize: 16, color: '#64748B', lineHeight: 1.7, marginBottom: 32 }}>
                {sectors[activeSector].tagline}
              </p>

              {/* Bullet points */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 40 }}>
                {sectors[activeSector].bullets.map((bullet, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(255, 79, 24, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FF4F18" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <span style={{ fontSize: 14.5, fontWeight: 600, color: '#334155', textAlign: 'left' }}>{bullet}</span>
                  </div>
                ))}
              </div>

              <div style={{ textAlign: 'left' }}>
                <Link to="/daftar">
                  <button className="btn-primary" style={{ padding: '16px 36px', fontSize: 15 }}>
                    Coba Solusi {sectors[activeSector].name} <IconArrowRight size={16} color="#fff" />
                  </button>
                </Link>
              </div>
            </div>

            {/* Right Interactive Mockup */}
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
              {/* Decorative glows */}
              <div style={{ position: 'absolute', width: '300px', height: '300px', borderRadius: '50%', background: 'rgba(255, 79, 24, 0.08)', filter: 'blur(60px)', zIndex: 0 }}></div>

              <div style={{ position: 'relative', width: '100%', maxWidth: 460, background: '#FFF', borderRadius: 20, padding: 8, boxShadow: '0 20px 50px rgba(15, 23, 42, 0.06)', border: '1px solid rgba(226, 232, 240, 0.8)', overflow: 'hidden', zIndex: 1 }}>
                {/* Browser top-bar */}
                <div style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444' }} />
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#F59E0B' }} />
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }} />
                  <div style={{ fontSize: 10, color: '#94A3B8', fontWeight: 600, marginLeft: 10 }}>inkasir.com/dashboard</div>
                </div>
                
                {/* Screen content using active sector's mockups/details */}
                <div style={{ position: 'relative', display: 'block', overflow: 'hidden' }}>
                  <img 
                    src="/images/mockup-tablet.png" 
                    alt="InKasir Tablet View"
                    style={{ width: '100%', height: 'auto', display: 'block', opacity: 0.95 }}
                  />
                  {/* Glass overlay with pill tags representing features */}
                  <div style={{ position: 'absolute', bottom: 16, left: 16, right: 16, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(10px)', borderRadius: 14, padding: 14, border: '1px solid rgba(255, 255, 255, 0.1)', color: '#FFF', textAlign: 'left' }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: '#FF8058', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                      {sectors[activeSector].mockupText}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                      {sectors[activeSector].pills.map((pill, pIdx) => (
                        <span key={pIdx} style={{ fontSize: 11, background: 'rgba(255, 255, 255, 0.15)', color: '#FFF', padding: '4px 10px', borderRadius: 100, fontWeight: 600 }}>
                          ✨ {pill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── EXPIRY TRACKING SPOTLIGHT SECTION ─── */}
      <section style={{ padding: '100px 0', background: 'linear-gradient(135deg, #FFF7F5 0%, #FFF1EE 50%, #FFECE8 100%)' }}>
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'center', flexWrap: 'wrap' }}>
            
            {/* Left: Content */}
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: 100, padding: '6px 16px', fontSize: 12, fontWeight: 700, color: '#EF4444', marginBottom: 24, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <IconCalendarOff size={13} color="#EF4444" />
                Fitur Terbaru
              </div>
              <h2 style={{ fontSize: 'clamp(28px, 3.5vw, 40px)', fontWeight: 900, color: '#0F172A', marginBottom: 20, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                Jangan Biarkan Produk
                <span style={{ color: '#EF4444' }}> Kadaluarsa</span> Merugikan Bisnis Anda
              </h2>
              <p style={{ fontSize: 16, color: '#64748B', lineHeight: 1.7, marginBottom: 32, maxWidth: 460 }}>
                {appName} kini hadir dengan fitur <strong>pelacak kadaluarsa produk</strong> yang cerdas. 
                Sistem akan secara otomatis memantau tanggal kadaluarsa setiap produk dan mengirimkan 
                peringatan tepat waktu sebelum kerugian terjadi.
              </p>

              {/* Feature bullets */}
              {[
                { icon: '🔴', text: 'Alert merah otomatis untuk produk yang sudah kadaluarsa' },
                { icon: '🟠', text: 'Peringatan dini 30 hari sebelum tanggal kadaluarsa' },
                { icon: '📋', text: 'Laporan produk kadaluarsa di menu Inventori & Produk' },
                { icon: '📅', text: 'Tampilan status kadaluarsa langsung di kartu produk' },
              ].map((item, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
                  <span style={{ fontSize: 18, lineHeight: 1.4 }}>{item.icon}</span>
                  <span style={{ fontSize: 14, color: '#475569', lineHeight: 1.6 }}>{item.text}</span>
                </div>
              ))}
            </div>

            {/* Right: Visual Mockup */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Expired Banner */}
              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderLeft: '4px solid #EF4444', borderRadius: 14, padding: '16px 20px', display: 'flex', alignItems: 'flex-start', gap: 14, boxShadow: '0 4px 20px rgba(239,68,68,0.08)' }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <IconAlertTriangle size={18} color="#EF4444" />
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 800, fontSize: 13, color: '#991B1B', marginBottom: 4 }}>⚠️ 3 produk telah kadaluarsa!</div>
                  <div style={{ fontSize: 12, color: '#7F1D1D', lineHeight: 1.5 }}>Susu UHT Full Cream • Yogurt Stroberi • Keju Slice</div>
                </div>
              </div>

              {/* Near Expiry Banner */}
              <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderLeft: '4px solid #F59E0B', borderRadius: 14, padding: '16px 20px', display: 'flex', alignItems: 'flex-start', gap: 14, boxShadow: '0 4px 20px rgba(245,158,11,0.08)' }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <IconAlertTriangle size={18} color="#F59E0B" />
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 800, fontSize: 13, color: '#D97706', marginBottom: 4 }}>⏰ 7 produk akan kadaluarsa dalam 30 hari</div>
                  <div style={{ fontSize: 12, color: '#92400E', lineHeight: 1.5 }}>Minyak Zaitun (12h) • Tepung Terigu (18h) • Butter (22h) • +4 lainnya</div>
                </div>
              </div>

              {/* Product Row Cards */}
              <div style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: 14, overflow: 'hidden', boxShadow: '0 4px 20px rgba(15,23,42,0.04)' }}>
                <div style={{ padding: '12px 20px', borderBottom: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: 13, color: '#0F172A' }}>Daftar Produk</span>
                  <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>Status Kadaluarsa</span>
                </div>
                {[
                  { name: 'Susu UHT Full Cream 1L', tag: 'KADALUARSA', tagColor: '#EF4444', tagBg: '#FEE2E2' },
                  { name: 'Minyak Zaitun Extra Virgin', tag: '12H LAGI', tagColor: '#D97706', tagBg: '#FEF3C7' },
                  { name: 'Kopi Arabica Blend', tag: '187H', tagColor: '#10B981', tagBg: '#D1FAE5' },
                ].map((p, i) => (
                  <div key={i} style={{ padding: '12px 20px', borderBottom: i < 2 ? '1px solid #F8FAFC' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13, color: '#334155', fontWeight: 600 }}>{p.name}</span>
                    <span style={{ fontSize: 11, fontWeight: 800, color: p.tagColor, background: p.tagBg, padding: '3px 10px', borderRadius: 100 }}>{p.tag}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── INTEGRATED ECOSYSTEM SECTION ─── */}
      <section style={{ padding: '100px 0', background: '#FCFAF7' }}>
        <div className="container ecosystem-grid">
          
          {/* Left Orange Card */}
          <div style={{ background: '#FF4F18', borderRadius: 28, padding: '48px 36px', color: '#FFF', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 20px 50px rgba(255, 79, 24, 0.15)', position: 'relative', overflow: 'hidden' }}>
            <div className="ecosystem-rocket-bg">
              <IconRocket size={180} color="white" />
            </div>
            <div style={{ position: 'relative', zIndex: 1 }}>
              <h2 style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.2, marginBottom: 16, letterSpacing: '-0.02em' }}>Ekosistem Bisnis Terintegrasi</h2>
              <p style={{ fontSize: 15, opacity: 0.9, lineHeight: 1.7, marginBottom: 40, maxWidth: 360 }}>
                Satu platform untuk semua kebutuhan operasional Anda. Dari kasir hingga manajemen rantai pasok global.
              </p>
            </div>
            <button style={{ alignSelf: 'flex-start', background: '#FFF', color: '#FF4F18', border: 'none', padding: '14px 24px', borderRadius: 12, fontWeight: 700, fontSize: 14, cursor: 'pointer', transition: 'all 0.2s', position: 'relative', zIndex: 1 }} onMouseEnter={e => e.target.style.opacity = 0.9} onMouseLeave={e => e.target.style.opacity = 1}>
              Pelajari Ekosistem Selengkapnya
            </button>
          </div>

          {/* Right Cards Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Keamanan Data Card */}
            <div style={{ background: '#FFF', borderRadius: 24, padding: 32, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, boxShadow: '0 10px 30px rgba(15, 23, 42, 0.02)', border: '1px solid rgba(226, 232, 240, 0.5)' }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', marginBottom: 8 }}>Keamanan Data Terjamin</h3>
                <p style={{ color: '#64748B', fontSize: 13, lineHeight: 1.6, maxWidth: 380 }}>
                  Enkripsi tingkat bank untuk melindungi setiap bit data transaksi & bisnis Anda dari ancaman keamanan siber.
                </p>
              </div>
              <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <IconShield size={24} color="#475569" />
              </div>
            </div>

            {/* Bottom Row splits (Responsive via ecosystem-subgrid) */}
            <div className="ecosystem-subgrid">
              {/* Dukungan Prioritas */}
              <div style={{ background: '#2E3A4E', borderRadius: 24, padding: 32, color: '#FFF', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.03)' }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>Dukungan Prioritas 24/7</h3>
                  <p style={{ opacity: 0.8, fontSize: 12, lineHeight: 1.6, marginBottom: 20 }}>
                    Kami selalu ada untuk Anda kapan pun dibutuhkan.
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                  <IconHeadphones size={16} color="white" />
                  <span>Hubungi Kami</span>
                </div>
              </div>

              {/* 99.9% Uptime */}
              <div style={{ background: '#FFF', borderRadius: 24, padding: 32, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.02)', border: '1px solid rgba(226, 232, 240, 0.5)' }}>
                <div>
                  <h3 style={{ fontSize: 24, fontWeight: 900, color: '#FF4F18', marginBottom: 6 }}>99.9% Uptime</h3>
                  <p style={{ color: '#64748B', fontSize: 12, lineHeight: 1.6 }}>
                    Infrastruktur cloud global menjamin sistem stabil tanpa kendala di jam operasional paling sibuk sekalipun.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── PRICING SECTION ─── */}
      <section id="harga" style={{ padding: '100px 0', background: '#FFFFFF' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <h2 style={{ fontSize: 36, fontWeight: 950, color: '#0F172A', marginBottom: 16, letterSpacing: '-0.02em' }}>Harga Transparan</h2>
            <p style={{ color: '#64748B', fontSize: 16, maxWidth: 600, margin: '0 auto 24px', lineHeight: 1.6 }}>
              Pilih paket yang sesuai kebutuhan bisnis Anda. Mulai gratis, upgrade kapan saja.
            </p>
          </div>

          {/* Monthly / Yearly Toggle Switch */}
          {!loadingPlans && plans.length > 0 && (
            <div className="billing-toggle-container">
              <button 
                className={`toggle-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
                onClick={() => setBillingCycle('monthly')}
              >
                Bulanan
              </button>
              <button 
                className={`toggle-btn ${billingCycle === 'yearly' ? 'active' : ''}`}
                onClick={() => setBillingCycle('yearly')}
              >
                Tahunan <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.22)', padding: '2px 6px', borderRadius: 4, marginLeft: 4, fontWeight: 800 }}>Save ~16%</span>
              </button>
            </div>
          )}

          {loadingPlans ? (
            <div style={{ textAlign: 'center', color: '#64748B', padding: 40 }}>Memuat paket langganan...</div>
          ) : plans.length === 0 ? (
            <div className="pricing-grid">
              {/* Fallback package 1 */}
              <div className="plan-card">
                <div>
                  <div style={{ fontSize: 12, color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Trial</div>
                  <h3 style={{ fontSize: 20, fontWeight: 800, color: '#0F172A', marginBottom: 16 }}>Starter</h3>
                  <div style={{ fontSize: 28, fontWeight: 900, color: '#0F172A', marginBottom: 4 }}>GRATIS</div>
                  <div style={{ fontSize: 13, color: '#64748B', marginBottom: 28 }}>selama 30 hari</div>
                  <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 20, marginBottom: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {['1 Outlet', '5 Karyawan', '500 Produk', 'Laporan Dasar', 'Struk Thermal'].map(f => (
                      <div key={f} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#475569', textAlign: 'left' }}><span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span>{f}</div>
                    ))}
                  </div>
                </div>
                <Link to="/daftar"><button className="btn-outline" style={{ width: '100%', padding: '12px 0' }}>Mulai Gratis</button></Link>
              </div>

              {/* Fallback package 2 */}
              <div className="plan-card popular">
                <div style={{ position: 'absolute', top: 16, right: 16, background: '#FF4F18', color: '#FFF', borderRadius: 100, padding: '4px 12px', fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }}>Terpopuler</div>
                <div>
                  <div style={{ fontSize: 12, color: '#FF4F18', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Bisnis</div>
                  <h3 style={{ fontSize: 20, fontWeight: 800, color: '#0F172A', marginBottom: 16 }}>Premium</h3>
                  <div style={{ fontSize: 28, fontWeight: 900, color: '#FF4F18', marginBottom: 4 }}>Rp 299.000</div>
                  <div style={{ fontSize: 13, color: '#64748B', marginBottom: 28 }}>per 30 hari</div>
                  <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 20, marginBottom: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {['5 Outlet', '25 Karyawan', 'Produk Tak Terbatas', 'Laporan Lengkap', 'PPOB Terintegrasi', 'Multi Pembayaran'].map(f => (
                      <div key={f} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#475569', textAlign: 'left' }}><span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span>{f}</div>
                    ))}
                  </div>
                </div>
                <Link to="/daftar"><button className="btn-primary" style={{ width: '100%', padding: '12px 0' }}>Pilih Paket Ini</button></Link>
              </div>

              {/* Fallback package 3 */}
              <div className="plan-card">
                <div>
                  <div style={{ fontSize: 12, color: '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Unlimited</div>
                  <h3 style={{ fontSize: 20, fontWeight: 800, color: '#0F172A', marginBottom: 16 }}>Enterprise</h3>
                  <div style={{ fontSize: 28, fontWeight: 900, color: '#0F172A', marginBottom: 4 }}>Rp 599.000</div>
                  <div style={{ fontSize: 13, color: '#64748B', marginBottom: 28 }}>per 30 hari</div>
                  <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 20, marginBottom: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {['Outlet Tak Terbatas', 'Karyawan Tak Terbatas', 'Semua Fitur Bisnis', 'Branding Custom', 'Dedicated Support'].map(f => (
                      <div key={f} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#475569', textAlign: 'left' }}><span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span>{f}</div>
                    ))}
                  </div>
                </div>
                <Link to="/daftar"><button className="btn-outline" style={{ width: '100%', padding: '12px 0' }}>Hubungi Kami</button></Link>
              </div>
            </div>
          ) : (
            <div className="pricing-grid">
              {plans.map((p, i) => {
                const isPopular = p.slug === 'premium' || i === 1;
                const price = billingCycle === 'monthly' ? p.price_monthly : p.price_yearly;
                const duration = billingCycle === 'monthly' ? '30 hari' : '365 hari';
                const displayPrice = price === 0 ? 'GRATIS' : fmt(price);
                const discountText = billingCycle === 'yearly' && p.price_monthly > 0 ? `Hemat ${Math.round(((p.price_monthly * 12 - p.price_yearly) / (p.price_monthly * 12)) * 100)}%` : null;

                return (
                  <div key={p.id} className={`plan-card${isPopular ? ' popular' : ''}`}>
                    {isPopular && <div style={{ position: 'absolute', top: 16, right: 16, background: '#FF4F18', color: '#FFF', borderRadius: 100, padding: '4px 12px', fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }}>Terpopuler</div>}
                    <div>
                      <div style={{ fontSize: 12, color: isPopular ? '#FF4F18' : '#64748B', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                        {p.slug === 'starter' ? 'Trial' : p.slug === 'premium' ? 'Rekomendasi' : 'Unlimited'}
                      </div>
                      <h3 style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', marginBottom: 12 }}>{p.name}</h3>
                      <p style={{ fontSize: 13, color: '#64748B', marginBottom: 24, lineHeight: 1.5, minHeight: 40, textAlign: 'left' }}>{p.description}</p>
                      
                      <div style={{ fontSize: 32, fontWeight: 900, color: isPopular ? '#FF4F18' : '#0F172A', marginBottom: 2 }}>
                        {displayPrice}
                      </div>
                      <div style={{ color: '#64748B', fontSize: 13, marginBottom: 28, textAlign: 'left', fontWeight: 500 }}>
                        per {duration} {discountText && <span style={{ color: '#10B981', fontWeight: 700, marginLeft: 4 }}>({discountText})</span>}
                      </div>

                      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 20, marginBottom: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {/* Limits Info */}
                        <div style={{ display: 'flex', gap: 8, fontSize: 13, color: '#0F172A', fontWeight: 700, textAlign: 'left' }}>
                          <span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span> 
                          {p.max_branches >= 999 ? 'Outlet Cabang Tak Terbatas' : `${p.max_branches} Outlet / Cabang`}
                        </div>
                        <div style={{ display: 'flex', gap: 8, fontSize: 13, color: '#0F172A', fontWeight: 700, textAlign: 'left' }}>
                          <span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span> 
                          {p.max_users >= 999 ? 'Karyawan Tak Terbatas' : `${p.max_users} Karyawan / Staff`}
                        </div>
                        <div style={{ display: 'flex', gap: 8, fontSize: 13, color: '#0F172A', fontWeight: 700, textAlign: 'left' }}>
                          <span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span> 
                          {p.max_products >= 99999 ? 'Daftar Produk Tak Terbatas' : `${p.max_products.toLocaleString('id-ID')} Daftar Produk`}
                        </div>

                        {/* Feature list */}
                        {(p.features || []).map(f => (
                          <div key={f} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#475569', textAlign: 'left' }}>
                            <span style={{ color: '#FF4F18', fontWeight: 700 }}>&#10003;</span>{f}
                          </div>
                        ))}
                      </div>
                    </div>
                    <Link to={`/daftar?plan=${p.id}&billing=${billingCycle}`} style={{ width: '100%', display: 'block', marginTop: 'auto' }}>
                      <button className={isPopular ? 'btn-primary' : 'btn-outline'} style={{ width: '100%', padding: '12px 0' }}>
                        {p.price_monthly === 0 ? 'Mulai Gratis 30 Hari' : 'Pilih Paket Ini'}
                      </button>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ─── TESTIMONIALS SECTION ─── */}
      <section style={{ padding: '100px 0', background: '#FCFAF7' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <h2 style={{ fontSize: 36, fontWeight: 950, color: '#0F172A', marginBottom: 16, letterSpacing: '-0.02em' }}>Apa Kata Mereka?</h2>
            <p style={{ color: '#64748B', fontSize: 16, maxWidth: 600, margin: '0 auto' }}>
              Kisah sukses dari para pengusaha yang telah bertransaksi digital bersama {appName}.
            </p>
          </div>

          <div className="testi-grid">
            {/* Testimonial 1 */}
            <div className="testi-card">
              <div className="star-row">
                {[...Array(5)].map((_, i) => <IconStar key={i} size={16} color="#FF4F18" />)}
              </div>
              <p style={{ color: '#475569', fontSize: 14, lineHeight: 1.7, marginBottom: 24, fontStyle: 'italic', textAlign: 'left' }}>
                "{appName} membantu saya memantau outlet dari rumah. Sangat mudah digunakan dan fiturnya sangat relevan untuk bisnis kopi saya!"
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <img src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=80&q=80" alt="Siti Rahma" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                <div style={{ textAlign: 'left' }}>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>Siti Rahma</h4>
                  <span style={{ fontSize: 12, color: '#FF4F18', fontWeight: 600 }}>Owner Kopi Asik</span>
                </div>
              </div>
            </div>

            {/* Testimonial 2 */}
            <div className="testi-card">
              <div className="star-row">
                {[...Array(5)].map((_, i) => <IconStar key={i} size={16} color="#FF4F18" />)}
              </div>
              <p style={{ color: '#475569', fontSize: 14, lineHeight: 1.7, marginBottom: 24, fontStyle: 'italic', textAlign: 'left' }}>
                "Laporan penjualannya sangat detail dan akurat. Bisnis jadi lebih terkontrol, manajemen karyawan juga jadi lebih transparan."
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <img src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=80&q=80" alt="Budi Santoso" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                <div style={{ textAlign: 'left' }}>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>Budi Santoso</h4>
                  <span style={{ fontSize: 12, color: '#FF4F18', fontWeight: 600 }}>Minimarket Toko Maju Jaya</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── BLOG SECTION ─── */}
      {blogs && blogs.length > 0 && (
        <section id="blog" style={{ padding: '100px 0', background: '#FFFFFF' }}>
          <div className="container">
            <div style={{ textAlign: 'center', marginBottom: 60 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255, 79, 24, 0.06)', border: '1px solid rgba(255, 79, 24, 0.15)', borderRadius: 100, padding: '6px 16px', fontSize: 12, fontWeight: 700, color: '#FF4F18', marginBottom: 16, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Kabar & Informasi
              </span>
              <h2 style={{ fontSize: 36, fontWeight: 950, color: '#0F172A', marginBottom: 16, letterSpacing: '-0.02em' }}>Artikel & Berita Terbaru</h2>
              <p style={{ color: '#64748B', fontSize: 16, maxWidth: 600, margin: '0 auto', lineHeight: 1.6 }}>
                Temukan tips bisnis, info update fitur, dan strategi menarik untuk meningkatkan omset usaha Anda.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 32 }}>
              {blogs.map((b) => (
                <div key={b.id} style={{ background: '#FFF', borderRadius: 24, overflow: 'hidden', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.02)', border: '1px solid rgba(226, 232, 240, 0.6)', display: 'flex', flexDirection: 'column', transition: 'all 0.3s ease', cursor: 'pointer' }} onClick={() => setSelectedBlog(b)} className="blog-card">
                  <div style={{ height: 200, width: '100%', overflow: 'hidden', background: '#F1F5F9', position: 'relative' }}>
                    {b.image_url ? (
                      <img src={b.image_url} alt={b.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.5s ease' }} className="blog-card-img" />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
                        <IconFileText size={40} color="#94a3b8" />
                      </div>
                    )}
                  </div>
                  <div style={{ padding: 28, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <span style={{ fontSize: 12, color: '#FF4F18', fontWeight: 700 }}>{b.author || 'Admin'}</span>
                        <span style={{ fontSize: 12, color: '#94A3B8' }}>{dayjs(b.created_at).format('DD MMM YYYY')}</span>
                      </div>
                      <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', marginBottom: 12, lineHeight: 1.4, height: 50, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                        {b.title}
                      </h3>
                      <p style={{ color: '#64748B', fontSize: 13.5, lineHeight: 1.6, marginBottom: 20, height: 64, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
                        {b.content}
                      </p>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#FF4F18', fontWeight: 700, fontSize: 13 }}>
                      Baca Selengkapnya <IconArrowRight size={13} color="#FF4F18" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── CUSTOM BLOG READER MODAL ── */}
      {selectedBlog && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.7)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={() => setSelectedBlog(null)}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '24px',
            width: '100%',
            maxWidth: '750px',
            maxHeight: '90vh',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }} onClick={e => e.stopPropagation()}>
            
            {/* Header / Banner */}
            <div style={{ position: 'relative', height: 260, flexShrink: 0, background: '#F1F5F9' }}>
              {selectedBlog.image_url ? (
                <img src={selectedBlog.image_url} alt={selectedBlog.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
                  <IconFileText size={60} color="#94a3b8" />
                </div>
              )}
              {/* Close Button */}
              <button 
                onClick={() => setSelectedBlog(null)} 
                style={{
                  position: 'absolute',
                  top: 20,
                  right: 20,
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: 'rgba(15, 23, 42, 0.5)',
                  color: '#fff',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 18,
                  fontWeight: 'bold',
                  lineHeight: 1,
                  transition: 'background 0.2s',
                }}
                onMouseEnter={e => e.target.style.background = 'rgba(15, 23, 42, 0.7)'}
                onMouseLeave={e => e.target.style.background = 'rgba(15, 23, 42, 0.5)'}
              >
                &times;
              </button>
            </div>

            {/* Scrollable Content */}
            <div style={{ padding: '36px', overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 13, color: '#64748B', marginBottom: 16 }}>
                <span style={{ fontWeight: 700, color: '#FF4F18' }}>Oleh: {selectedBlog.author || 'Admin'}</span>
                <span>•</span>
                <span>{dayjs(selectedBlog.created_at).format('DD MMMM YYYY')}</span>
              </div>
              <h2 style={{ fontSize: 26, fontWeight: 900, color: '#0F172A', marginBottom: 24, lineHeight: 1.3, letterSpacing: '-0.02em' }}>
                {selectedBlog.title}
              </h2>
              <div style={{ fontSize: 15, color: '#334155', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
                {selectedBlog.content}
              </div>
            </div>

            {/* Footer Close Action */}
            <div style={{ padding: '20px 36px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>
              <button 
                onClick={() => setSelectedBlog(null)}
                style={{
                  background: '#F1F5F9',
                  color: '#475569',
                  border: 'none',
                  borderRadius: 12,
                  padding: '10px 24px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontSize: 14,
                  transition: 'all 0.2s'
                }}
                onMouseEnter={e => e.target.style.background = '#E2E8F0'}
                onMouseLeave={e => e.target.style.background = '#F1F5F9'}
              >
                Tutup Pembaca
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── FINAL CTA SECTION ─── */}
      <section style={{ padding: '100px 0', background: '#0F172A', color: '#FFFFFF', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-50%', left: '-20%', width: 500, height: 500, background: 'radial-gradient(circle, rgba(255, 79, 24, 0.1) 0%, transparent 60%)', pointerEvents: 'none' }} />
        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <h2 style={{ fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: 900, marginBottom: 16, letterSpacing: '-0.02em', padding: '0 10px' }}>Siap Memajukan Bisnis Anda?</h2>
          <p style={{ opacity: 0.7, fontSize: 16, maxWidth: 500, margin: '0 auto 40px', lineHeight: 1.6, padding: '0 20px' }}>
            Bergabunglah dengan ribuan pengusaha sukses yang telah mengotomatisasi operasional toko mereka. Mulai langkah digitalmu hari ini.
          </p>
          
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap', padding: '0 20px' }}>
            <Link to="/daftar">
              <button className="btn-primary" style={{ padding: '16px 36px', fontSize: 16 }}>Daftar Sekarang</button>
            </Link>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer style={{ padding: '60px 0 40px 0', background: '#F8F6F2', borderTop: '1px solid #E6E4E0', color: '#64748B', fontSize: 13 }}>
        <div className="container footer-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 300, textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'inherit' }}>
              {appLogo ? (
                <img src={appLogo} alt="logo" style={{ height: 48, objectFit: 'contain' }} />
              ) : (
                <div style={{ width: 40, height: 40, borderRadius: '10px', background: '#FF4F18', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(255, 79, 24, 0.15)' }}>
                  <IconLogoMark />
                </div>
              )}
            </div>
            <p style={{ fontSize: 12, lineHeight: 1.5, opacity: 0.8 }}>
              Solusi POS digital terbaik dengan teknologi terkini untuk memajukan perekonomian Indonesia.
            </p>
          </div>
          
          <div className="footer-links" style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <a onClick={() => setPrivacyModalVisible(true)} className="footer-link">PRIVACY POLICY</a>
            <a onClick={() => setTermsModalVisible(true)} className="footer-link">TERMS OF SERVICE</a>
            <a onClick={() => setContactModalVisible(true)} className="footer-link">CONTACT US</a>
            <a onClick={() => setAboutModalVisible(true)} className="footer-link">ABOUT</a>
          </div>

          <div style={{ fontSize: 12, opacity: 0.7, textAlign: 'right' }}>
            <div>&copy; {new Date().getFullYear()} {appName}. All rights reserved.</div>
            <div style={{ marginTop: 4, fontSize: 11, color: '#475569' }}>
              Dikelola oleh <strong style={{ color: '#0f172a' }}>PT. ANGKASA TEKNOLOGI NUSANTARA</strong>
            </div>
          </div>
        </div>
      </footer>

      {/* ── CUSTOM PRIVACY OVERLAY MODAL ── */}
      {privacyModalVisible && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={() => setPrivacyModalVisible(false)}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '32px 24px',
            width: '100%',
            maxWidth: '440px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
            textAlign: 'center',
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, fontWeight: 900, color: '#10B981', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <IconShield size={20} color="#10B981" /> Kebijakan Privasi
            </h3>
            <div style={{ maxHeight: '320px', overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 13, color: '#334155', marginBottom: 20, textAlign: 'left', border: '1px solid #F1F5F9', padding: 12, borderRadius: 8, background: '#F8FAFC' }}>
              {privacyContent || 'Memuat kebijakan privasi...'}
            </div>
            <button 
              onClick={() => setPrivacyModalVisible(false)} 
              style={{
                background: '#10B981',
                color: '#fff',
                border: 'none',
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                width: '100%',
                padding: '12px 16px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.25)'
              }}
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}

      {/* ── CUSTOM TERMS OF SERVICE MODAL ── */}
      {termsModalVisible && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={() => setTermsModalVisible(false)}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '32px 24px',
            width: '100%',
            maxWidth: '520px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
            textAlign: 'center',
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, fontWeight: 900, color: '#FF4F18', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <IconShield size={20} color="#FF4F18" /> Syarat & Ketentuan Layanan
            </h3>
            <div style={{ maxHeight: '320px', overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 13, color: '#334155', marginBottom: 20, textAlign: 'left', border: '1px solid #F1F5F9', padding: 12, borderRadius: 8, background: '#F8FAFC' }}>
              {`### SYARAT & KETENTUAN LAYANAN\n\n*Terakhir Diperbarui: 27 Juni 2026*\n\nSelamat datang di platform InKasir. Dengan mendaftar dan menggunakan layanan kami, Anda menyetujui seluruh ketentuan berikut:\n\n**1. Penggunaan Layanan**\n- Anda bertanggung jawab penuh atas keamanan kredensial akun kasir dan transaksi toko Anda.\n- Layanan hanya boleh digunakan untuk aktivitas operasional bisnis yang sah dan legal menurut hukum Republik Indonesia.\n\n**2. Biaya & Pembayaran**\n- Layanan kami bersifat berbayar sesuai paket langganan yang Anda pilih.\n- Keterlambatan pembayaran tagihan perpanjangan dapat menyebabkan pembatasan akses sementara pada sistem kasir Anda.\n\n**3. Batasan Tanggung Jawab**\n- InKasir berkomitmen menjaga ketersediaan sistem 99.9% uptime. Namun, kami tidak bertanggung jawab atas kerugian bisnis langsung maupun tidak langsung akibat downtime tidak terduga atau kendala jaringan lokal Anda.`}
            </div>
            <button 
              onClick={() => setTermsModalVisible(false)} 
              style={{
                background: '#FF4F18',
                color: '#fff',
                border: 'none',
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                width: '100%',
                padding: '12px 16px',
                boxShadow: '0 4px 14px rgba(255, 79, 24, 0.25)'
              }}
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}

      {/* ── CUSTOM CONTACT US MODAL ── */}
      {contactModalVisible && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={() => setContactModalVisible(false)}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '32px 24px',
            width: '100%',
            maxWidth: '440px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
            textAlign: 'center',
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, fontWeight: 900, color: '#FF4F18', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <IconHeadphones size={20} color="#FF4F18" /> Hubungi Kami
            </h3>
            <div style={{ maxHeight: '320px', overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 13, color: '#334155', marginBottom: 20, textAlign: 'left', border: '1px solid #F1F5F9', padding: 12, borderRadius: 8, background: '#F8FAFC' }}>
              {contactUsContent || 'Memuat kontak kami...'}
            </div>
            <button 
              onClick={() => setContactModalVisible(false)} 
              style={{
                background: '#FF4F18',
                color: '#fff',
                border: 'none',
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                width: '100%',
                padding: '12px 16px',
                boxShadow: '0 4px 14px rgba(255, 79, 24, 0.25)'
              }}
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* ── CUSTOM ABOUT MODAL ── */}
      {aboutModalVisible && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }} onClick={() => setAboutModalVisible(false)}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '32px 24px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
            textAlign: 'center',
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, fontWeight: 900, color: '#FF4F18', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <IconTarget size={18} color="#FF4F18" /> Tentang {appName}
            </h3>
            <div style={{ maxHeight: '320px', overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 13, color: '#334155', marginBottom: 20, textAlign: 'left', border: '1px solid #F1F5F9', padding: 12, borderRadius: 8, background: '#F8FAFC' }}>
              {aboutUsContent || 'Memuat tentang kami...'}
            </div>
            <button 
              onClick={() => setAboutModalVisible(false)} 
              style={{
                background: '#FF4F18',
                color: '#fff',
                border: 'none',
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s',
                width: '100%',
                padding: '12px 16px',
                boxShadow: '0 4px 14px rgba(255, 79, 24, 0.25)'
              }}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
