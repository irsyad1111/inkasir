import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  WarningOutlined,
  ShopOutlined,
  InboxOutlined,
  BarChartOutlined,
  TeamOutlined,
  MobileOutlined,
  CreditCardOutlined,
  ExportOutlined,
  ClockCircleOutlined,
  MailOutlined,
  LockOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  SafetyOutlined,
  HomeOutlined,
  LoadingOutlined,
} from '@ant-design/icons';

const getStorageURL = (path) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `https://backend.inkasir.com/storage/${path}`;
};

export default function DeleteAccountPage() {
  const [appName, setAppName] = useState('InKasir');
  const [appLogo, setAppLogo] = useState(null);

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ email: '', password: '', reason: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    axios.get('/public/system-settings')
      .then(r => {
        setAppName(r.data.app_name || 'InKasir');
        setAppLogo(r.data.app_logo || null);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confirmed) {
      setError('Centang konfirmasi bahwa Anda memahami konsekuensi penghapusan akun.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await axios.post('/api/account/request-deletion', {
        email: form.email,
        password: form.password,
        reason: form.reason,
      });
      setStep(3);
    } catch (err) {
      const msg = err?.response?.data?.message || 'Terjadi kesalahan. Silakan coba lagi.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const consequences = [
    { icon: <ShopOutlined />, title: 'Data Toko Dihapus', desc: 'Semua data toko, cabang, dan konfigurasi akan dihapus permanen.' },
    { icon: <InboxOutlined />, title: 'Produk & Inventori', desc: 'Seluruh data produk, stok, kategori, dan supplier akan dihapus.' },
    { icon: <BarChartOutlined />, title: 'Riwayat Transaksi', desc: 'Semua riwayat transaksi dan laporan keuangan tidak dapat dipulihkan.' },
    { icon: <TeamOutlined />, title: 'Data Karyawan & Member', desc: 'Data karyawan, absensi, poin loyalty pelanggan akan dihapus.' },
    { icon: <MobileOutlined />, title: 'Akses Aplikasi Dicabut', desc: 'Anda dan seluruh staf tidak dapat lagi login ke aplikasi.' },
    { icon: <CreditCardOutlined />, title: 'Langganan Berakhir', desc: 'Langganan aktif akan dibatalkan tanpa pengembalian dana (refund).' },
  ];

  return (
    <div style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif", background: '#0A0A0F', color: '#F1F5F9', minHeight: '100vh', overflowX: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        .da-bg-grid {
          position: fixed; inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 40px 40px;
          pointer-events: none; z-index: 0;
        }
        .da-blob-red {
          position: fixed; width: 600px; height: 600px; border-radius: 50%;
          background: radial-gradient(circle, rgba(239,68,68,0.10) 0%, transparent 70%);
          filter: blur(100px); top: -200px; right: -100px;
          pointer-events: none; z-index: 0;
        }
        .da-blob-orange {
          position: fixed; width: 500px; height: 500px; border-radius: 50%;
          background: radial-gradient(circle, rgba(249,115,22,0.06) 0%, transparent 70%);
          filter: blur(120px); bottom: 0; left: -100px;
          pointer-events: none; z-index: 0;
        }

        .da-nav {
          position: relative; z-index: 10;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          background: rgba(10,10,15,0.85); backdrop-filter: blur(20px);
        }
        .da-nav-inner {
          max-width: 1100px; margin: 0 auto; padding: 0 24px;
          display: flex; align-items: center; justify-content: space-between; height: 64px;
        }
        .da-logo { display: flex; align-items: center; gap: 10px; text-decoration: none; }
        .da-logo-img { width: 36px; height: 36px; border-radius: 8px; object-fit: contain; }
        .da-logo-name { font-size: 18px; font-weight: 800; color: #F1F5F9; }
        .da-nav-link { color: #94A3B8; text-decoration: none; font-size: 13px; font-weight: 500; transition: color 0.2s; }
        .da-nav-link:hover { color: #F97316; }

        .da-hero {
          position: relative; z-index: 1;
          text-align: center; padding: 72px 24px 48px;
          max-width: 700px; margin: 0 auto;
        }
        .da-warning-badge {
          display: inline-flex; align-items: center; gap: 8px;
          background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.3);
          border-radius: 100px; padding: 6px 16px;
          font-size: 12px; font-weight: 600; color: #FCA5A5;
          letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 24px;
        }
        .da-hero h1 { font-size: clamp(28px,5vw,44px); font-weight: 800; line-height: 1.15; color: #F8FAFC; margin-bottom: 16px; }
        .da-hero h1 span { color: #EF4444; }
        .da-hero p { font-size: 16px; color: #94A3B8; line-height: 1.7; }

        .da-main { position: relative; z-index: 1; max-width: 860px; margin: 0 auto; padding: 0 24px 80px; width: 100%; }

        .da-consequences { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; margin-bottom: 40px; }
        .da-consequence-card {
          background: rgba(239,68,68,0.05); border: 1px solid rgba(239,68,68,0.12);
          border-radius: 16px; padding: 20px; transition: all 0.2s;
        }
        .da-consequence-card:hover { background: rgba(239,68,68,0.09); border-color: rgba(239,68,68,0.22); transform: translateY(-2px); }
        .da-consequence-icon {
          width: 40px; height: 40px; border-radius: 10px;
          background: rgba(239,68,68,0.12);
          display: flex; align-items: center; justify-content: center;
          font-size: 18px; color: #F87171;
          margin-bottom: 12px;
        }
        .da-consequence-title { font-size: 14px; font-weight: 700; color: #FCA5A5; margin-bottom: 4px; }
        .da-consequence-desc { font-size: 13px; color: #64748B; line-height: 1.5; }

        .da-card { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 24px; padding: 40px; }
        .da-card-title { font-size: 20px; font-weight: 700; color: #F1F5F9; margin-bottom: 8px; }
        .da-card-sub { font-size: 14px; color: #64748B; margin-bottom: 28px; }

        .da-form-group { margin-bottom: 20px; }
        .da-label { font-size: 13px; font-weight: 600; color: #94A3B8; margin-bottom: 8px; display: block; }
        .da-input {
          width: 100%; padding: 13px 16px;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09);
          border-radius: 12px; color: #F1F5F9;
          font-size: 14px; font-family: inherit; outline: none;
          transition: border-color 0.2s, background 0.2s;
        }
        .da-input:focus { border-color: rgba(239,68,68,0.5); background: rgba(255,255,255,0.07); }
        .da-input::placeholder { color: #475569; }
        .da-input-pw-wrap { position: relative; }
        .da-pw-toggle {
          position: absolute; right: 14px; top: 50%; transform: translateY(-50%);
          background: none; border: none; color: #64748B; cursor: pointer; font-size: 15px; padding: 4px; transition: color 0.2s;
          display: flex; align-items: center;
        }
        .da-pw-toggle:hover { color: #94A3B8; }
        textarea.da-input { resize: vertical; min-height: 90px; }

        .da-confirm-box {
          background: rgba(239,68,68,0.07); border: 1px solid rgba(239,68,68,0.18);
          border-radius: 12px; padding: 16px;
          display: flex; align-items: flex-start; gap: 12px;
          cursor: pointer; margin-bottom: 24px; transition: background 0.2s;
        }
        .da-confirm-box:hover { background: rgba(239,68,68,0.11); }
        .da-confirm-box input { margin-top: 2px; accent-color: #EF4444; width: 16px; height: 16px; flex-shrink: 0; }
        .da-confirm-text { font-size: 13px; color: #CBD5E1; line-height: 1.6; }
        .da-confirm-text b { color: #FCA5A5; }

        .da-error {
          background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.25);
          border-radius: 10px; padding: 12px 16px;
          font-size: 13px; color: #FCA5A5; margin-bottom: 20px;
          display: flex; align-items: center; gap: 8px;
        }

        .da-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 14px 28px; border-radius: 12px; border: none;
          font-size: 15px; font-weight: 700; font-family: inherit;
          cursor: pointer; transition: all 0.2s; width: 100%;
        }
        .da-btn-danger { background: linear-gradient(135deg, #DC2626, #B91C1C); color: white; box-shadow: 0 4px 20px rgba(220,38,38,0.35); }
        .da-btn-danger:hover:not(:disabled) { background: linear-gradient(135deg, #EF4444, #DC2626); box-shadow: 0 6px 28px rgba(220,38,38,0.50); transform: translateY(-1px); }
        .da-btn-danger:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
        .da-btn-ghost { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09); color: #94A3B8; width: auto; }
        .da-btn-ghost:hover { background: rgba(255,255,255,0.09); color: #F1F5F9; }

        .da-info-box {
          display: flex; gap: 12px; align-items: flex-start;
          background: rgba(249,115,22,0.07); border: 1px solid rgba(249,115,22,0.15);
          border-radius: 12px; padding: 14px 16px;
          margin-bottom: 16px; font-size: 13px; color: #FED7AA; line-height: 1.6;
        }
        .da-info-icon {
          width: 32px; height: 32px; border-radius: 8px;
          background: rgba(249,115,22,0.12);
          display: flex; align-items: center; justify-content: center;
          font-size: 15px; color: #FB923C; flex-shrink: 0; margin-top: 1px;
        }

        .da-success-icon {
          width: 80px; height: 80px; border-radius: 50%;
          background: rgba(34,197,94,0.1); border: 2px solid rgba(34,197,94,0.2);
          display: flex; align-items: center; justify-content: center;
          font-size: 36px; color: #4ADE80;
          margin: 0 auto 24px;
        }

        .da-divider { border: none; border-top: 1px solid rgba(255,255,255,0.06); margin: 32px 0; }

        .da-footer { position: relative; z-index: 1; border-top: 1px solid rgba(255,255,255,0.06); padding: 24px; text-align: center; font-size: 13px; color: #334155; }
        .da-footer a { color: #475569; text-decoration: none; }
        .da-footer a:hover { color: #F97316; }

        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 0.7s linear infinite; display: inline-block; }
        @media (max-width: 600px) { .da-card { padding: 24px 20px; } .da-hero { padding: 48px 16px 32px; } }
      `}</style>

      <div className="da-bg-grid" />
      <div className="da-blob-red" />
      <div className="da-blob-orange" />

      {/* NAVBAR */}
      <nav className="da-nav">
        <div className="da-nav-inner">
          <Link to="/" className="da-logo">
            {appLogo
              ? <img src={getStorageURL(appLogo)} className="da-logo-img" alt={appName} />
              : <div style={{ width: 36, height: 36, borderRadius: 8, background: 'linear-gradient(135deg,#F97316,#EF4444)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, color: '#fff' }}>
                  {appName.charAt(0)}
                </div>
            }
            <span className="da-logo-name">{appName}</span>
          </Link>
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <Link to="/privacy" className="da-nav-link">Kebijakan Privasi</Link>
            <Link to="/contact" className="da-nav-link">Kontak</Link>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <div className="da-hero">
        <div className="da-warning-badge">
          <WarningOutlined />
          Tindakan Tidak Dapat Dibatalkan
        </div>
        <h1>Hapus <span>Akun</span> Permanen</h1>
        <p>
          Anda dapat meminta penghapusan akun dan semua data pribadi Anda dari platform {appName}.
          Mohon baca seluruh informasi di bawah sebelum melanjutkan.
        </p>
      </div>

      {/* MAIN */}
      <main className="da-main">

        {step === 1 && (
          <>
            <h2 style={{ fontSize: 15, fontWeight: 700, color: '#EF4444', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <WarningOutlined /> Data Yang Akan Dihapus Secara Permanen
            </h2>
            <div className="da-consequences">
              {consequences.map((c, i) => (
                <div className="da-consequence-card" key={i}>
                  <div className="da-consequence-icon">{c.icon}</div>
                  <div className="da-consequence-title">{c.title}</div>
                  <div className="da-consequence-desc">{c.desc}</div>
                </div>
              ))}
            </div>

            <hr className="da-divider" />

            <div className="da-card">
              <div className="da-card-title">Sebelum Melanjutkan</div>
              <div className="da-card-sub">Pastikan Anda sudah mempertimbangkan hal berikut:</div>

              <div className="da-info-box">
                <div className="da-info-icon"><ExportOutlined /></div>
                <div>
                  <b style={{ color: '#FED7AA', display: 'block', marginBottom: 4 }}>Ekspor Data Anda Terlebih Dahulu</b>
                  Sebelum menghapus akun, Anda dapat mengunduh laporan transaksi dari menu <b style={{ color: '#FED7AA' }}>Laporan &gt; Transaksi</b> di dashboard.
                  Setelah akun dihapus, data tidak dapat dipulihkan.
                </div>
              </div>

              <div className="da-info-box">
                <div className="da-info-icon"><ClockCircleOutlined /></div>
                <div>
                  <b style={{ color: '#FED7AA', display: 'block', marginBottom: 4 }}>Proses Penghapusan 7–14 Hari Kerja</b>
                  Setelah permintaan diterima, akun Anda akan segera dinonaktifkan dan data akan dihapus permanen dalam 7–14 hari kerja sesuai kebijakan privasi kami.
                </div>
              </div>

              <div className="da-info-box">
                <div className="da-info-icon"><MailOutlined /></div>
                <div>
                  <b style={{ color: '#FED7AA', display: 'block', marginBottom: 4 }}>Konfirmasi via Email</b>
                  Anda akan menerima email konfirmasi ketika penghapusan data selesai diproses.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
                <button className="da-btn da-btn-ghost" onClick={() => window.history.back()}>
                  <ArrowLeftOutlined /> Kembali
                </button>
                <button
                  className="da-btn da-btn-danger"
                  style={{ width: 'auto', flex: 1, minWidth: 200 }}
                  onClick={() => setStep(2)}
                >
                  Saya Mengerti, Lanjutkan <ArrowRightOutlined />
                </button>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <div className="da-card">
            <div className="da-card-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <LockOutlined style={{ color: '#EF4444' }} /> Verifikasi Identitas Anda
            </div>
            <div className="da-card-sub">Masukkan kredensial akun Anda untuk mengkonfirmasi permintaan penghapusan.</div>

            {error && (
              <div className="da-error">
                <WarningOutlined /> {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="da-form-group">
                <label className="da-label" htmlFor="da-email">Email Akun *</label>
                <input
                  id="da-email"
                  type="email"
                  className="da-input"
                  placeholder="email@example.com"
                  required
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  autoComplete="email"
                />
              </div>

              <div className="da-form-group">
                <label className="da-label" htmlFor="da-password">Password *</label>
                <div className="da-input-pw-wrap">
                  <input
                    id="da-password"
                    type={showPassword ? 'text' : 'password'}
                    className="da-input"
                    placeholder="Password Anda"
                    required
                    value={form.password}
                    onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                    autoComplete="current-password"
                    style={{ paddingRight: 44 }}
                  />
                  <button type="button" className="da-pw-toggle" onClick={() => setShowPassword(s => !s)}>
                    {showPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                  </button>
                </div>
              </div>

              <div className="da-form-group">
                <label className="da-label" htmlFor="da-reason">Alasan Penghapusan (Opsional)</label>
                <textarea
                  id="da-reason"
                  className="da-input"
                  placeholder="Ceritakan alasan Anda menghapus akun (opsional, membantu kami meningkatkan layanan)..."
                  value={form.reason}
                  onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                />
              </div>

              <label className="da-confirm-box" htmlFor="da-confirm">
                <input
                  type="checkbox"
                  id="da-confirm"
                  checked={confirmed}
                  onChange={e => setConfirmed(e.target.checked)}
                />
                <span className="da-confirm-text">
                  Saya memahami bahwa penghapusan akun bersifat <b>permanen dan tidak dapat dibatalkan</b>.
                  Semua data termasuk toko, produk, transaksi, karyawan, dan pelanggan akan dihapus selamanya.
                </span>
              </label>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <button type="button" className="da-btn da-btn-ghost" onClick={() => { setStep(1); setError(''); }}>
                  <ArrowLeftOutlined /> Kembali
                </button>
                <button
                  type="submit"
                  id="da-submit-btn"
                  className="da-btn da-btn-danger"
                  disabled={loading}
                  style={{ flex: 1, minWidth: 200 }}
                >
                  {loading
                    ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <LoadingOutlined className="spin" /> Memproses...
                      </span>
                    : <><DeleteOutlined /> Hapus Akun Saya Permanen</>
                  }
                </button>
              </div>
            </form>
          </div>
        )}

        {step === 3 && (
          <div className="da-card" style={{ textAlign: 'center', maxWidth: 560, margin: '0 auto' }}>
            <div className="da-success-icon">
              <CheckCircleOutlined />
            </div>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: '#F1F5F9', marginBottom: 12 }}>
              Permintaan Diterima
            </h2>
            <p style={{ fontSize: 15, color: '#64748B', lineHeight: 1.8, marginBottom: 24 }}>
              Permintaan penghapusan akun Anda telah berhasil kami terima.
              Akun Anda telah dinonaktifkan dan data akan dihapus permanen dalam
              <b style={{ color: '#FED7AA' }}> 7–14 hari kerja</b>.
            </p>
            <div style={{ background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.15)', borderRadius: 12, padding: '14px 16px', fontSize: 13, color: '#86EFAC', marginBottom: 20, textAlign: 'left', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <MailOutlined style={{ fontSize: 15, flexShrink: 0, marginTop: 1 }} />
              <span>Konfirmasi akan dikirim ke email Anda saat proses penghapusan selesai.</span>
            </div>
            <div style={{ background: 'rgba(249,115,22,0.07)', border: '1px solid rgba(249,115,22,0.15)', borderRadius: 12, padding: '14px 16px', fontSize: 13, color: '#FED7AA', marginBottom: 28, textAlign: 'left', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <SafetyOutlined style={{ fontSize: 15, flexShrink: 0, marginTop: 1 }} />
              <span>Sesuai kebijakan privasi kami, data Anda diproses berdasarkan UU PDP (Perlindungan Data Pribadi) Indonesia.</span>
            </div>
            <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 12, padding: '12px 28px', color: '#94A3B8', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
              <HomeOutlined /> Kembali ke Beranda
            </Link>
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer className="da-footer">
        <div>
          © {new Date().getFullYear()} {appName}. Semua hak dilindungi. &nbsp;·&nbsp;
          <Link to="/privacy">Kebijakan Privasi</Link> &nbsp;·&nbsp;
          <Link to="/terms">Syarat &amp; Ketentuan</Link> &nbsp;·&nbsp;
          <Link to="/contact">Kontak</Link>
        </div>
      </footer>
    </div>
  );
}
