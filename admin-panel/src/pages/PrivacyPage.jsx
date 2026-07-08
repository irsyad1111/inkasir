import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { getStorageURL } from '../store/authStore';

export default function PrivacyPage() {
  const [appName, setAppName] = useState('InKasir');
  const [appLogo, setAppLogo] = useState(null);
  const [privacyContent, setPrivacyContent] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.scrollTo(0, 0);
    axios.get('/public/system-settings')
      .then(r => {
        setAppName(r.data.app_name || 'InKasir');
        setAppLogo(r.data.app_logo);
        setPrivacyContent(r.data.privacy_policy_content || '');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif", background: '#FCFAF7', color: '#0F172A', minHeight: '100vh', overflowX: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      {/* ─── Background Decorations ─── */}
      <div className="grid-pattern-overlay" />
      <div className="decor-blob-1" />
      <div className="decor-blob-2" />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .container { max-width: 1200px; margin: 0 auto; padding: 0 24px; width: 100%; }
        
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
          width: 500px;
          height: 500px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(255, 79, 24, 0.06) 0%, transparent 70%);
          filter: blur(100px);
          top: -100px;
          right: -100px;
          z-index: 0;
          pointer-events: none;
        }
        
        .decor-blob-2 {
          position: absolute;
          width: 500px;
          height: 500px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(79, 70, 229, 0.04) 0%, transparent 70%);
          filter: blur(100px);
          bottom: 10%;
          left: -200px;
          z-index: 0;
          pointer-events: none;
        }

        .nav-link { 
          color: #475569; 
          text-decoration: none; 
          font-size: 14px; 
          font-weight: 600; 
          transition: all 0.2s ease; 
        }
        .nav-link:hover { color: #FF5E00; }
        
        .btn-primary { 
          background: #FF5E00; 
          color: #fff; 
          border: none; 
          border-radius: 10px; 
          font-weight: 700; 
          cursor: pointer; 
          font-size: 14px;
          transition: all 0.25s ease;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 14px rgba(255, 94, 0, 0.2);
        }
        .btn-primary:hover { 
          background: #e04f00;
          transform: translateY(-1px); 
          box-shadow: 0 6px 18px rgba(255, 94, 0, 0.3); 
        }

        .content-card {
          background: #FFFFFF;
          border: 1px solid rgba(226, 232, 240, 0.8);
          border-radius: 24px;
          padding: 48px;
          box-shadow: 0 20px 40px rgba(15, 23, 42, 0.04);
          z-index: 1;
          position: relative;
        }

        .footer-link {
          color: #64748B;
          text-decoration: none;
          font-weight: 600;
          font-size: 13px;
          letter-spacing: 0.04em;
          transition: color 0.2s ease;
        }
        .footer-link:hover {
          color: #FF5E00;
        }

        @media (max-width: 768px) {
          .nav-links-container { display: none !important; }
          .content-card { padding: 32px 20px; }
        }
      `}</style>

      {/* ─── NAVBAR ─── */}
      <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(226, 232, 240, 0.8)', padding: '14px 0' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
              <img src={appLogo ? getStorageURL(appLogo) : "/logo.png"} alt="logo" style={{ height: 72, objectFit: 'contain' }} />
            </Link>
          </div>
          <div className="nav-links-container" style={{ display: 'flex', gap: 32 }}>
            <Link to="/#fitur" className="nav-link">Fitur</Link>
            <Link to="/#harga" className="nav-link">Harga</Link>
            <Link to="/about" className="nav-link">Tentang Kami</Link>
          </div>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
            <Link to="/login" className="nav-link" style={{ fontWeight: 700, color: '#0F172A' }}>Masuk</Link>
            <Link to="/daftar">
              <button className="btn-primary" style={{ padding: '10px 22px', fontSize: 14 }}>Mulai Gratis</button>
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── CONTENT BODY ─── */}
      <div className="container" style={{ flex: 1, padding: '140px 0 80px 0', position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div style={{ textAlign: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: '#FF5E00', background: 'rgba(255, 94, 0, 0.06)', padding: '6px 16px', borderRadius: 100, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Kebijakan Kami
          </span>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 900, color: '#0F172A', marginTop: 16, letterSpacing: '-0.02em' }}>
            Kebijakan Privasi
          </h1>
        </div>

        <div className="content-card">
          {loading ? (
            <p style={{ textAlign: 'center', color: '#64748B' }}>Memuat konten...</p>
          ) : (
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: '1.8', fontSize: 16, color: '#334155' }}>
              {privacyContent || `KEBIJAKAN PRIVASI LAYANAN

*Terakhir Diperbarui: 27 Juni 2026*

Kami di ${appName} sangat menghargai privasi data Anda. Kebijakan ini menjelaskan bagaimana kami mengumpulkan, mengamankan, dan memproses data Anda:

1. Data yang Kami Kumpulkan:
- Data Pendaftaran: Nama pemilik, alamat email, nomor telepon, nama toko, dan sandi terenkripsi.
- Data Bisnis: Data produk, transaksi penjualan kasir, profil member/CRM, rekap kehadiran karyawan, dan riwayat mutasi stok.

2. Penggunaan Informasi:
Kami menggunakan data Anda murni untuk kebutuhan teknis operasional aplikasi POS kasir, sinkronisasi data antar cabang, pembuatan laporan keuangan pemilik toko, integrasi QRIS/PPOB, dan pengiriman notifikasi/OTP WhatsApp.

3. Keamanan Data:
Seluruh lalu lintas data di ${appName} dilindungi menggunakan sertifikat SSL terenkripsi, penyimpanan basis data yang aman, dan enkripsi kata sandi yang ketat.`}
            </div>
          )}
        </div>
      </div>

      {/* ─── FOOTER ─── */}
      <footer style={{ background: '#FFFFFF', borderTop: '1px solid #E2E8F0', padding: '40px 0', position: 'relative', zIndex: 1 }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 24 }}>
          <Link to="/" style={{ textDecoration: 'none' }}>
            <span style={{ fontSize: 18, fontWeight: 850, color: '#0F172A', letterSpacing: '-0.02em' }}>
              In<span style={{ color: '#FF5E00' }}>Kasir</span>
            </span>
          </Link>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <Link to="/privacy" className="footer-link" style={{ color: '#FF5E00' }}>PRIVACY POLICY</Link>
            <Link to="/terms" className="footer-link">TERMS OF SERVICE</Link>
            <Link to="/contact" className="footer-link">CONTACT US</Link>
            <Link to="/about" className="footer-link">ABOUT</Link>
          </div>
          <span style={{ fontSize: 13, color: '#94A3B8', fontWeight: 500 }}>
            &copy; {new Date().getFullYear()} {appName}. All rights reserved.
          </span>
        </div>
      </footer>
    </div>
  );
}
