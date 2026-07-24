import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';

const BUSINESS_TYPES = [
  { value: 'retail',  label: 'Toko Ritel / Minimarket' },
  { value: 'fnb',     label: 'Warung Makan / Restoran / Café' },
  { value: 'salon',   label: 'Salon' },
  { value: 'other',   label: 'Lainnya' },
];

const STEPS = ['Informasi Toko', 'Verifikasi OTP', 'Akun Owner', 'Konfirmasi'];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const otpInputRef = React.useRef(null);
  const [appName, setAppName] = useState('InKasir');
  const step = (() => {
    const urlStep = searchParams.get('step');
    if (urlStep !== null) {
      return parseInt(urlStep, 10);
    }
    const saved = sessionStorage.getItem('reg_step');
    return saved !== null ? parseInt(saved, 10) : 0;
  })();

  const setStep = (newStep) => {
    const resolvedStep = typeof newStep === 'function' ? newStep(step) : newStep;
    setSearchParams(params => {
      params.set('step', resolvedStep.toString());
      return params;
    }, { replace: false });
  };

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [errors, setErrors] = useState({});

  // State untuk OTP
  const [otpChannel, setOtpChannel] = useState(() => {
    return sessionStorage.getItem('reg_otpChannel') || 'whatsapp';
  });
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(() => {
    return sessionStorage.getItem('reg_otpSent') === 'true';
  });
  const [otpVerified, setOtpVerified] = useState(() => {
    return sessionStorage.getItem('reg_otpVerified') === 'true';
  });
  const [otpMessage, setOtpMessage] = useState(() => {
    return sessionStorage.getItem('reg_otpMessage') || '';
  });
  const [countdown, setCountdown] = useState(() => {
    const saved = sessionStorage.getItem('reg_countdown');
    return saved !== null ? parseInt(saved, 10) : 0;
  });
  const [devOtp, setDevOtp] = useState(() => {
    return sessionStorage.getItem('reg_devOtp') || '';
  });

  // State untuk Kupon
  const [couponCode, setCouponCode] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(() => {
    const saved = sessionStorage.getItem('reg_appliedCoupon');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return null;
  }); // { code, discount, final_amount, message }

  useEffect(() => {
    if (appliedCoupon) {
      sessionStorage.setItem('reg_appliedCoupon', JSON.stringify(appliedCoupon));
    } else {
      sessionStorage.removeItem('reg_appliedCoupon');
    }
  }, [appliedCoupon]);

  const [form, setForm] = useState(() => {
    const saved = sessionStorage.getItem('reg_form');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Tetap timpa plan_id, billing_cycle, dan referral_code jika ada parameter baru di URL
        if (searchParams.get('plan')) parsed.plan_id = searchParams.get('plan');
        if (searchParams.get('billing')) parsed.billing_cycle = searchParams.get('billing');
        if (searchParams.get('ref')) parsed.referral_code = searchParams.get('ref');
        return parsed;
      } catch (e) {
        // fallback
      }
    }
    return {
      store_name: '',
      store_phone: '',
      store_address: '',
      business_type: 'retail',
      owner_name: '',
      email: '',
      password: '',
      password_confirmation: '',
      plan_id: searchParams.get('plan') || '',
      billing_cycle: searchParams.get('billing') || 'monthly',
      referral_code: searchParams.get('ref') || '',
      coupon_code: '',
      agree: false,
    };
  });

  // Sinkronisasi state ke sessionStorage untuk pencegahan hilang saat refresh
  useEffect(() => {
    sessionStorage.setItem('reg_step', step.toString());
  }, [step]);

  useEffect(() => {
    sessionStorage.setItem('reg_otpChannel', otpChannel);
  }, [otpChannel]);

  useEffect(() => {
    sessionStorage.setItem('reg_otpSent', otpSent.toString());
  }, [otpSent]);

  useEffect(() => {
    sessionStorage.setItem('reg_otpVerified', otpVerified.toString());
  }, [otpVerified]);

  useEffect(() => {
    sessionStorage.setItem('reg_otpMessage', otpMessage);
  }, [otpMessage]);

  useEffect(() => {
    sessionStorage.setItem('reg_countdown', countdown.toString());
  }, [countdown]);

  useEffect(() => {
    sessionStorage.setItem('reg_devOtp', devOtp);
  }, [devOtp]);

  useEffect(() => {
    sessionStorage.setItem('reg_form', JSON.stringify(form));
  }, [form]);



  // Set default query parameter 'step' di awal jika kosong
  useEffect(() => {
    const urlStep = searchParams.get('step');
    if (urlStep === null) {
      const saved = sessionStorage.getItem('reg_step');
      const initialStep = saved !== null ? saved : '0';
      setSearchParams(params => {
        params.set('step', initialStep);
        return params;
      }, { replace: true });
    }
  }, []);

  const [plans, setPlans] = useState([]);

  // Help & Privacy Modal States
  const [helpContent, setHelpContent] = useState('');
  const [privacyContent, setPrivacyContent] = useState('');
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);

  const [isMobileDevice, setIsMobileDevice] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const ua = navigator.userAgent || navigator.vendor || window.opera;
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
      const isSmallScreen = window.innerWidth <= 768;
      setIsMobileDevice(isMobileUA || isSmallScreen);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    axios.get('/public/system-settings').then(r => {
      setAppName(r.data.app_name || 'InKasir');
      setHelpContent(r.data.help_content || '');
      setPrivacyContent(r.data.privacy_policy_content || '');
    }).catch(() => {});

    // Fetch subscription plans list
    axios.get('/public/plans').then(r => {
      setPlans(r.data || []);
    }).catch(() => {});
  }, []);

  // Countdown timer untuk kirim ulang OTP
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const getSelectedPlanPrice = () => {
    if (!form.plan_id) return 0;
    const selectedPlan = plans.find(p => String(p.id) === String(form.plan_id));
    if (!selectedPlan) return 0;
    return form.billing_cycle === 'yearly' ? selectedPlan.price_yearly : selectedPlan.price_monthly;
  };

  // Keep track of the initial values on mount to prevent wiping coupon code
  const prevPlanId = React.useRef(form.plan_id);
  const prevBillingCycle = React.useRef(form.billing_cycle);

  // Reset coupon if plan or billing cycle changes
  useEffect(() => {
    if (prevPlanId.current === form.plan_id && prevBillingCycle.current === form.billing_cycle) {
      return;
    }
    prevPlanId.current = form.plan_id;
    prevBillingCycle.current = form.billing_cycle;

    setAppliedCoupon(null);
    setCouponError('');
    set('coupon_code', '');
  }, [form.plan_id, form.billing_cycle]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponError('Silakan masukkan kode kupon.');
      return;
    }
    const amt = getSelectedPlanPrice();
    if (amt <= 0) {
      setCouponError('Kupon tidak dapat digunakan pada paket gratis.');
      return;
    }
    setCheckingCoupon(true);
    setCouponError('');
    setAppliedCoupon(null);
    try {
      const { data } = await axios.get('/public/coupons/check', {
        params: { code: couponCode.trim(), amount: amt }
      });
      if (data.valid) {
        setAppliedCoupon(data);
        set('coupon_code', data.code);
      }
    } catch (err) {
      setCouponError(err.response?.data?.message || 'Kupon tidak valid.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const validate = (currentStep) => {
    const e = {};
    if (currentStep === 0) {
      if (!form.store_name.trim()) e.store_name = 'Nama toko wajib diisi';
      if (!form.store_phone.trim()) e.store_phone = 'Nomor telepon wajib diisi';
      else if (!/^08[0-9]{8,11}$/.test(form.store_phone.replace(/\D/g, ''))) {
        e.store_phone = 'Nomor telepon tidak valid (harus diawali 08xx)';
      }
      if (!form.plan_id) e.plan_id = 'Pilih paket langganan Anda';
      if (!form.billing_cycle) e.billing_cycle = 'Pilih siklus tagihan Anda';
    }
    if (currentStep === 1) {
      if (!otpVerified) {
        e.otp = 'Verifikasi kode OTP terlebih dahulu';
      }
    }
    if (currentStep === 2) {
      if (!form.owner_name.trim()) e.owner_name = 'Nama owner wajib diisi';
      if (!form.email.trim()) e.email = 'Email wajib diisi';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Format email tidak valid';
      if (!form.password) e.password = 'Password wajib diisi';
      else if (form.password.length < 8) e.password = 'Password minimal 8 karakter';
      if (form.password !== form.password_confirmation) e.password_confirmation = 'Konfirmasi password tidak cocok';
    }
    if (currentStep === 3) {
      if (!form.agree) e.agree = 'Anda harus menyetujui syarat & ketentuan';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (validate(step)) setStep(step + 1); };
  const prev = () => setStep(step - 1);

  // Kirim kode OTP
  const handleSendOtp = async () => {
    setLoading(true);
    setErrors({});
    setOtpMessage('');
    setDevOtp('');
    const identifier = otpChannel === 'email' ? form.email : form.store_phone;

    if (otpChannel === 'email' && !form.email) {
      setErrors({ otp_send: 'Silakan isi alamat email Anda di tab Akun Owner terlebih dahulu atau gunakan metode WhatsApp.' });
      setLoading(false);
      return;
    }

    try {
      const { data } = await axios.post('/public/otp/send', {
        identifier,
        channel: otpChannel,
        purpose: 'registration'
      });
      setOtpSent(true);
      setOtpMessage(data.message || 'Kode OTP berhasil dikirim!');
      setCountdown(60); // 1 menit limit kirim ulang

      // Mode dev fallback
      if (data._dev) {
        setDevOtp(data._dev);
      }
    } catch (err) {
      setOtpSent(false);
      setErrors({ otp_send: err.response?.data?.message || 'Gagal mengirim OTP. Coba beberapa saat lagi.' });
    } finally {
      setLoading(false);
    }
  };

  // Verifikasi kode OTP
  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setErrors({ otp_code: 'Kode OTP harus berisi 6 digit angka.' });
      return;
    }
    setLoading(true);
    setErrors({});
    const identifier = otpChannel === 'email' ? form.email : form.store_phone;

    try {
      const { data } = await axios.post('/public/otp/verify', {
        identifier,
        channel: otpChannel,
        code: otpCode,
        purpose: 'registration'
      });

      if (data.verified) {
        setOtpVerified(true);
        setOtpMessage('OTP Berhasil Diverifikasi!');
        setTimeout(() => {
          setStep(2); // Auto lanjut ke langkah berikutnya
        }, 800);
      }
    } catch (err) {
      setOtpVerified(false);
      setErrors({ otp_code: err.response?.data?.message || 'Kode OTP tidak cocok atau sudah kadaluarsa.' });
    } finally {
      setLoading(false);
    }
  };

  // Submit Registrasi Final
  const handleSubmit = async () => {
    if (!validate(3)) return;
    setLoading(true);
    try {
      const payload = {
        ...form,
        otp_channel:    otpChannel,
        otp_identifier: otpChannel === 'email' ? form.email : form.store_phone,
      };
      if (!payload.plan_id)      delete payload.plan_id;
      if (!payload.billing_cycle) delete payload.billing_cycle;
      if (!payload.coupon_code)  delete payload.coupon_code;
      delete payload.agree;

      const { data } = await axios.post('/public/register', payload);

      // Clear registration sessionStorage upon success
      sessionStorage.removeItem('reg_step');
      sessionStorage.removeItem('reg_otpChannel');
      sessionStorage.removeItem('reg_otpSent');
      sessionStorage.removeItem('reg_otpVerified');
      sessionStorage.removeItem('reg_otpMessage');
      sessionStorage.removeItem('reg_countdown');
      sessionStorage.removeItem('reg_devOtp');
      sessionStorage.removeItem('reg_form');
      sessionStorage.removeItem('reg_appliedCoupon');

      // Jika paket berbayar → redirect ke Duitku (jika checkout_url tersedia)
      if (data.requires_payment) {
        setSuccess({ ...data, _redirect: true });
        if (data.checkout_url) {
          setTimeout(() => {
            window.location.href = data.checkout_url;
          }, 3000); // beri waktu 3 detik untuk baca pesan sebelum redirect
        }
        return;
      }

      // Paket gratis → tampilkan success screen biasa
      setSuccess(data);
    } catch (err) {
      const apiErrors = err.response?.data?.errors || {};
      setErrors(apiErrors);
      if (err.response?.data?.message) {
        setErrors(e => ({ ...e, _general: err.response.data.message }));
      }
      if (apiErrors.email || apiErrors.password || apiErrors.owner_name) setStep(2);
      else if (apiErrors.store_name || apiErrors.store_phone) setStep(0);
    } finally {
      setLoading(false);
    }
  };

  // Helper fungsi rendering input
  const Field = (label, name, placeholder, icon, type = 'text') => (
    <FieldInput
      label={label}
      name={name}
      type={type}
      placeholder={placeholder}
      icon={icon}
      value={form[name]}
      error={errors[name]}
      onChange={val => set(name, val)}
    />
  );

  if (success) {
    // ── Paket Berbayar: sedang redirect ke Duitku ─────────────
    if (success._redirect) {
      return (
        <div style={wrapStyle}>
          <div className="register-card">
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: 22, fontWeight: 900, marginBottom: 12, color: '#0F172A' }}>Akun Berhasil Dibuat!</h2>
              <p style={{ color: '#64748B', lineHeight: 1.7, marginBottom: 16 }}>{success.message}</p>
              <div style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 12, padding: '16px 20px', marginBottom: 24 }}>
                <div style={{ color: '#C2410C', fontWeight: 700, marginBottom: 4 }}>Paket: {success.plan_name}</div>
                <div style={{ color: '#EA580C', fontSize: 22, fontWeight: 900 }}>
                  Rp {Number(success.plan_price).toLocaleString('id-ID')}
                  <span style={{ fontSize: 13, fontWeight: 500, marginLeft: 6 }}>/ {success.billing_cycle === 'yearly' ? 'tahun' : 'bulan'}</span>
                </div>
              </div>
              {success.checkout_url ? (
                <>
                  <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: '12px 20px', marginBottom: 24, color: '#10B981', fontWeight: 600, fontSize: 14 }}>
                    Mengalihkan ke halaman pembayaran dalam 3 detik...
                  </div>
                  <button
                    onClick={() => window.location.href = success.checkout_url}
                    style={{ ...btnPrimary, width: '100%', padding: '14px', fontSize: 16 }}
                  >
                    Bayar Sekarang
                  </button>
                </>
              ) : (
                <>
                  <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 12, padding: '16px 20px', marginBottom: 24, color: '#991B1B', textAlign: 'left' }}>
                    <div style={{ fontWeight: 700, marginBottom: 6 }}>Pembayaran Otomatis Sedang Gangguan</div>
                    <div style={{ fontSize: 13, lineHeight: 1.5, color: '#B91C1C' }}>
                      Metode pembayaran instan sedang dalam pemeliharaan sistem. Detail tagihan juga telah dikirim ke WhatsApp Anda. Silakan hubungi Administrator untuk mendapatkan rekening transfer atau aktivasi manual.
                    </div>
                  </div>
                  <button
                    onClick={() => window.open(`https://wa.me/6285706396393?text=Halo%20Admin,%20saya%20baru%20saja%20mendaftar%20toko%20${encodeURIComponent(success.tenant_name)}%20dengan%20paket%20${encodeURIComponent(success.plan_name)}.%20Mohon%20info%20rekening%20pembayaran%20dan%20aktivasi.`, '_blank')}
                    style={{ ...btnPrimary, width: '100%', padding: '14px', fontSize: 16, background: '#25D366', borderColor: '#128C7E' }}
                  >
                    Hubungi Admin via WhatsApp
                  </button>
                </>
              )}

              {isMobileDevice && (
                <button
                  onClick={() => { window.location.href = 'inkasir://login'; }}
                  style={{ ...btnOutline, width: '100%', padding: '12px', fontSize: 14, marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                >
                  <span>📱</span> Buka Aplikasi Mobile InKasir
                </button>
              )}

              <div style={{ marginTop: 12 }}>
                <a onClick={() => navigate('/login')} style={{ color: '#64748B', fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}>
                  Kembali ke Login
                </a>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // ── Paket Gratis: sukses langsung ─────────────────────────
    return (
      <div style={wrapStyle}>
        <div className="register-card">
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: 26, fontWeight: 900, marginBottom: 12, color: '#0F172A', letterSpacing: '-0.02em' }}>Pendaftaran Berhasil!</h2>
            <p style={{ color: '#64748B', lineHeight: 1.7, marginBottom: 8 }}>{success.message}</p>
            {success.trial_until && (
              <div style={{ background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 12, padding: '12px 20px', margin: '20px 0', color: '#10B981', fontWeight: 600 }}>
                Masa Trial aktif hingga {success.trial_until}
              </div>
            )}

            {isMobileDevice ? (
              <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  onClick={() => { window.location.href = 'inkasir://login'; }}
                  style={{ ...btnPrimary, width: '100%', padding: '14px', fontSize: 16, background: '#FF5E00', borderColor: '#D15805', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 8px 20px rgba(255, 94, 0, 0.25)' }}
                >
                  <span style={{ fontSize: 18 }}>📱</span> Buka Aplikasi Mobile
                </button>
                <div style={{ fontSize: 12, color: '#94A3B8' }}>
                  Pastikan aplikasi InKasir sudah terinstall di ponsel Anda
                </div>
                <button
                  onClick={() => navigate('/login')}
                  style={{ ...btnOutline, width: '100%', padding: '12px', fontSize: 14, marginTop: 4 }}
                >
                  Lanjut Login via Web Browser →
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate('/login')}
                style={{ ...btnPrimary, width: '100%', padding: '14px', fontSize: 16, marginTop: 8 }}
              >
                Login Sekarang →
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={wrapStyle}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        input::placeholder { color: #94A3B8; }
        input:focus { outline: none; }
        select option { background: #FFFFFF; color: #0F172A; }
        
        .back-link {
          position: fixed; top: 24px; left: 24px; color: #64748B; text-decoration: none; font-size: 14px; 
          display: flex; align-items: center; gap: 6px; z-index: 10; font-weight: 600; transition: color 0.2s;
        }
        .back-link:hover { color: #f06209; }
        @media (max-width: 768px) {
          .back-link {
            position: absolute;
            top: 16px;
            left: 16px;
          }
        }

        /* Responsive Register Card styling */
        .register-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 24px;
          padding: 40px 36px;
          width: 100%;
          max-width: 480px;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.04);
          transition: all 0.3s ease;
        }
        @media (max-width: 480px) {
          .register-card {
            padding: 32px 20px;
            border-radius: 16px;
            border: none;
            box-shadow: none;
            background: transparent;
          }
        }

        /* Step wizard labels hide on mobile */
        .step-label {
          font-size: 10px;
          color: #94A3B8;
          margin-top: 6px;
          font-weight: 500;
          white-space: nowrap;
        }
        .step-label.active {
          color: #f06209;
          font-weight: 700;
        }
        @media (max-width: 480px) {
          .step-label {
            display: none !important;
          }
          .step-connector {
            margin-bottom: 0px !important;
          }
        }
      `}</style>

      <Link to="/" className="back-link">
        ← Kembali
      </Link>

      <div className="register-card">
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: '#0F172A', marginBottom: 6, letterSpacing: '-0.02em' }}>Daftar ke {appName}</h1>
          <p style={{ color: '#64748B', fontSize: 14 }}>Amankan akun bisnis Anda dalam beberapa langkah mudah</p>
        </div>

        {/* Step indicator */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 36 }}>
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: i < STEPS.length - 1 ? 0 : undefined }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%',
                  background: i < step ? '#10B981' : i === step ? '#f06209' : '#F1F5F9',
                  border: i === step ? 'none' : i < step ? 'none' : '1px solid #E2E8F0',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 700, color: i <= step ? '#fff' : '#94A3B8',
                  transition: 'all 0.3s',
                  boxShadow: i === step ? '0 0 12px rgba(240, 98, 9, 0.2)' : 'none'
                }}>
                  {i < step ? '✓' : i + 1}
                </div>
                <div className={`step-label ${i === step ? 'active' : ''}`}>{s}</div>
              </div>
              {i < STEPS.length - 1 && (
                <div className="step-connector" style={{ flex: 1, height: 2, background: i < step ? '#10B981' : '#E2E8F0', margin: '0 8px', marginBottom: 20, transition: 'background 0.3s' }} />
              )}
            </React.Fragment>
          ))}
        </div>

        {errors._general && (
          <div style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '12px 16px', marginBottom: 20, color: '#EF4444', fontSize: 14 }}>
            {errors._general}
          </div>
        )}

        {/* ─── Step 0: Informasi Toko ─── */}
        {step === 0 && (
          <>
            {Field("Nama Toko / Outlet *", "store_name", "Contoh: Warung Soto Pak Budi")}
            {Field("Nomor Telepon WhatsApp Toko *", "store_phone", "Contoh: 081234567890")}
            {Field("Alamat Toko (opsional)", "store_address", "Jl. Merdeka No. 1, Jakarta")}
            {Field("Kode Referral Sales (opsional)", "referral_code", "Contoh: KHOIRUL")}
            
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Jenis Usaha</label>
              <select
                value={form.business_type}
                onChange={e => set('business_type', e.target.value)}
                style={{ width: '100%', padding: '12px 14px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 10, color: '#0F172A', fontSize: 15, outline: 'none' }}
              >
                {BUSINESS_TYPES.map(bt => <option key={bt.value} value={bt.value}>{bt.label}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Pilih Paket Langganan *</label>
              <select
                value={form.plan_id}
                onChange={e => set('plan_id', e.target.value)}
                style={{ width: '100%', padding: '12px 14px', background: '#FFFFFF', border: errors.plan_id ? '1px solid #EF4444' : '1px solid #CBD5E1', borderRadius: 10, color: '#0F172A', fontSize: 15, outline: 'none' }}
              >
                <option value="">-- Silakan Pilih Paket --</option>
                {plans.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} - {p.price_monthly === 0 ? 'Gratis' : `Rp ${Number(p.price_monthly).toLocaleString('id-ID')}/bulan`}
                  </option>
                ))}
              </select>
              {errors.plan_id && <div style={{ color: '#EF4444', fontSize: 12, marginTop: 4 }}>{errors.plan_id}</div>}
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Siklus Tagihan *</label>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => set('billing_cycle', 'monthly')}
                  style={{
                    flex: 1,
                    height: 44,
                    border: form.billing_cycle === 'monthly' ? '2px solid #f06209' : '1px solid #CBD5E1',
                    borderRadius: 10,
                    backgroundColor: form.billing_cycle === 'monthly' ? 'rgba(240, 98, 9, 0.05)' : '#FFFFFF',
                    color: form.billing_cycle === 'monthly' ? '#f06209' : '#475569',
                    fontSize: 13,
                    fontWeight: form.billing_cycle === 'monthly' ? '800' : '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => set('billing_cycle', 'yearly')}
                  style={{
                    flex: 1,
                    height: 44,
                    border: form.billing_cycle === 'yearly' ? '2px solid #f06209' : '1px solid #CBD5E1',
                    borderRadius: 10,
                    backgroundColor: form.billing_cycle === 'yearly' ? 'rgba(240, 98, 9, 0.05)' : '#FFFFFF',
                    color: form.billing_cycle === 'yearly' ? '#f06209' : '#475569',
                    fontSize: 13,
                    fontWeight: form.billing_cycle === 'yearly' ? '800' : '600',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  Tahunan
                </button>
              </div>
              {errors.billing_cycle && <div style={{ color: '#EF4444', fontSize: 12, marginTop: 4 }}>{errors.billing_cycle}</div>}
            </div>

            {/* Input Kupon Diskon */}
            {getSelectedPlanPrice() > 0 && (
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8 }}>Kupon Diskon (opsional)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    placeholder="Contoh: PROMO100"
                    value={couponCode}
                    onChange={e => setCouponCode(e.target.value.toUpperCase())}
                    disabled={checkingCoupon}
                    style={{
                      flex: 1,
                      padding: '12px 14px',
                      background: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: 10,
                      color: '#0F172A',
                      fontSize: 15,
                      textTransform: 'uppercase',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={checkingCoupon}
                    style={{
                      background: '#0F172A',
                      color: '#FFF',
                      border: 'none',
                      borderRadius: 10,
                      padding: '0 18px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontSize: 14,
                      transition: 'all 0.2s',
                    }}
                  >
                    {checkingCoupon ? 'Cek...' : 'Pakai'}
                  </button>
                </div>
                {couponError && <div style={{ color: '#EF4444', fontSize: 12, marginTop: 6 }}>{couponError}</div>}
                {appliedCoupon && (
                  <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '8px 12px', marginTop: 10, color: '#16A34A', fontSize: 13, fontWeight: 600 }}>
                    {appliedCoupon.message} <br />
                    <span style={{ fontSize: 11, color: '#15803D', fontWeight: 500 }}>Potongan: Rp {Number(appliedCoupon.discount).toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>
            )}

            {/* Price Preview Box */}
            {form.plan_id && getSelectedPlanPrice() > 0 && (
              <div style={{ background: '#FAF9F6', border: '1px solid #E2E8F0', borderRadius: 10, padding: 12, marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#64748B', marginBottom: 4 }}>
                  <span>Harga Asli:</span>
                  <span>Rp {Number(getSelectedPlanPrice()).toLocaleString('id-ID')}</span>
                </div>
                {appliedCoupon && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#EF4444', marginBottom: 4, fontWeight: 600 }}>
                    <span>Diskon Kupon:</span>
                    <span>- Rp {Number(appliedCoupon.discount).toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#0F172A', fontWeight: 800, paddingTop: 6, borderTop: '1px dashed #CBD5E1' }}>
                  <span>Total Bayar:</span>
                  <span style={{ color: '#f06209' }}>
                    Rp {Number(appliedCoupon ? appliedCoupon.final_amount : getSelectedPlanPrice()).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            )}

            <button onClick={next} style={{ ...btnPrimary, width: '100%', padding: '14px', fontSize: 15 }}>Lanjut →</button>
          </>
        )}

        {/* ─── Step 1: Verifikasi OTP ─── */}
        {step === 1 && (
          <>
            {!otpSent ? (
              // Step 1A: Choose channel and send
              <>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#1E293B', marginBottom: 12 }}>Pilih Saluran Pengiriman OTP</label>
                  <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                    <div
                      onClick={() => { setOtpChannel('whatsapp'); setOtpSent(false); }}
                      style={{
                        flex: 1,
                        padding: '16px',
                        borderRadius: 12,
                        border: otpChannel === 'whatsapp' ? '2px solid #f06209' : '1px solid #E2E8F0',
                        background: otpChannel === 'whatsapp' ? 'rgba(240, 98, 9, 0.05)' : '#FFFFFF',
                        color: otpChannel === 'whatsapp' ? '#f06209' : '#94A3B8',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        transition: 'all 0.2s',
                      }}
                    >
                      {/* WhatsApp SVG Icon */}
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: otpChannel === 'whatsapp' ? '#f06209' : '#94A3B8' }}>
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                      </svg>
                      <span style={{ fontSize: 13, fontWeight: otpChannel === 'whatsapp' ? '800' : '600', color: otpChannel === 'whatsapp' ? '#f06209' : '#475569' }}>WhatsApp</span>
                    </div>

                    <div
                      onClick={() => { setOtpChannel('email'); setOtpSent(false); }}
                      style={{
                        flex: 1,
                        padding: '16px',
                        borderRadius: 12,
                        border: otpChannel === 'email' ? '2px solid #f06209' : '1px solid #E2E8F0',
                        background: otpChannel === 'email' ? 'rgba(240, 98, 9, 0.05)' : '#FFFFFF',
                        color: otpChannel === 'email' ? '#f06209' : '#94A3B8',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        transition: 'all 0.2s',
                      }}
                    >
                      {/* Email SVG Icon */}
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: otpChannel === 'email' ? '#f06209' : '#94A3B8' }}>
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                        <polyline points="22,6 12,13 2,6" />
                      </svg>
                      <span style={{ fontSize: 13, fontWeight: otpChannel === 'email' ? '800' : '600', color: otpChannel === 'email' ? '#f06209' : '#475569' }}>Email</span>
                    </div>
                  </div>
                </div>

                {/* Form Email Input if Email is selected */}
                {otpChannel === 'email' && (
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8, textAlign: 'left' }}>Alamat Email Owner *</label>
                    <input
                      type="email"
                      placeholder="Masukkan email Anda"
                      value={form.email}
                      onChange={e => set('email', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        background: '#FFFFFF',
                        border: '1px solid #E2E8F0',
                        borderRadius: 12,
                        color: '#0F172A',
                        fontSize: 15,
                        outline: 'none',
                      }}
                    />
                  </div>
                )}

                {/* OTP Status Info / Box */}
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 16, padding: '20px 16px', marginBottom: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {/* Shield check SVG icon */}
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#f06209" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 10 }}>
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 11 11 13 15 9" />
                  </svg>
                  <p style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6, margin: 0 }}>
                    Kode OTP akan dikirimkan ke: <br />
                    <strong style={{ color: '#0F172A', fontSize: 15, display: 'block', marginTop: 4 }}>
                      {otpChannel === 'whatsapp' ? form.store_phone : form.email || 'Email belum diisi'}
                    </strong>
                  </p>

                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading || (otpChannel === 'email' && !form.email)}
                    style={{
                      marginTop: 16,
                      background: '#f06209',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 12,
                      padding: '12px 24px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontSize: 14,
                      width: '100%',
                      boxShadow: '0 4px 14px rgba(240, 98, 9, 0.2)',
                      transition: 'all 0.2s',
                    }}
                  >
                    {loading ? 'Kirim OTP...' : 'Kirim Kode OTP'}
                  </button>
                </div>

                {errors.otp_send && (
                  <div style={{ color: '#EF4444', fontSize: 13, marginBottom: 20, textAlign: 'center' }}>{errors.otp_send}</div>
                )}

                <div style={{ display: 'flex', gap: 12 }}>
                  <button onClick={prev} style={{ ...btnOutline, flex: 1, padding: '13px' }}>← Kembali</button>
                </div>
              </>
            ) : (
              // Step 1B: OTP Verification Screen (Mobile UI style)
              <div style={{ position: 'relative', paddingHorizontal: 4 }}>
                {/* Back Arrow Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', width: '100%', height: 40, marginBottom: 24 }}>
                  <div
                    onClick={() => { setOtpSent(false); setOtpCode(''); }}
                    style={{ position: 'absolute', left: 0, zIndex: 10, padding: 8, cursor: 'pointer' }}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="19" y1="12" x2="5" y2="12" />
                      <polyline points="12 19 5 12 12 5" />
                    </svg>
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: '#0F172A', margin: 0 }}>Verification</h3>
                </div>

                {/* Title & Subtitle */}
                <div style={{ marginBottom: 24, textAlign: 'left' }}>
                  <h2 style={{ fontSize: 24, fontWeight: 800, color: '#0F172A', lineHeight: 1.3, margin: '0 0 8px 0' }}>Masukkan Kode<br />Verifikasi Anda</h2>
                  <p style={{ fontSize: 13, color: '#64748B', lineHeight: 1.6, margin: 0 }}>
                    Kami telah mengirimkan kode verifikasi ke {otpChannel === 'whatsapp' ? 'WhatsApp' : 'Email'}{" "}
                    <strong style={{ color: '#f06209', fontWeight: 700 }}>
                      {otpChannel === 'whatsapp'
                        ? (form.store_phone.length > 3 ? 'XXXXXXX' + form.store_phone.replace(/\D/g, '').slice(-3) : form.store_phone)
                        : (form.email.includes('@') ? form.email.split('@')[0].slice(0, 2) + '***@' + form.email.split('@')[1] : form.email)}
                    </strong>. Silakan cek kotak masuk Anda.
                  </p>
                </div>

                {/* Real input overlayed on top of stylized boxes */}
                <div style={{ position: 'relative', width: '100%', maxWidth: 300, height: 52, margin: '0 auto 24px auto' }}>
                  {/* Stylized Boxes beneath */}
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'center', gap: 10, zIndex: 1 }}>
                    {[0, 1, 2, 3, 4, 5].map((index) => {
                      const digit = otpCode[index] || '';
                      const isFocused = otpCode.length === index;
                      const hasValue = digit !== '';
                      return (
                        <div
                          key={index}
                          style={{
                            width: 40,
                            height: 48,
                            border: (isFocused || hasValue) ? '2.3px solid #f06209' : '2.3px solid #E2E8F0',
                            borderRadius: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: '#FFFFFF',
                            fontSize: 20,
                            fontWeight: 'bold',
                            color: '#f06209',
                            transition: 'all 0.15s',
                            boxShadow: isFocused ? '0 0 8px rgba(240, 98, 9, 0.15)' : 'none'
                          }}
                        >
                          {digit}
                        </div>
                      );
                    })}
                  </div>

                  {/* Real transparent input on top */}
                  <input
                    type="text"
                    pattern="[0-9]*"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    maxLength={6}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      opacity: 0,
                      zIndex: 2,
                      cursor: 'text',
                      fontSize: 16,
                    }}
                  />
                </div>

                {errors.otp_code && <div style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 14 }}>{errors.otp_code}</div>}

                {devOtp && (
                  <div style={{ background: 'rgba(251,191,36,0.06)', border: '1px dashed #fbbf24', borderRadius: 8, padding: '8px 12px', marginBottom: 16, color: '#d97706', fontSize: 12, fontWeight: 700, textAlign: 'center' }}>
                    Dev Mode OTP: {devOtp}
                  </div>
                )}

                {/* Countdown Timer */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: '#f06209' }}>
                    {(() => {
                      const mins = Math.floor(countdown / 60);
                      const secs = countdown % 60;
                      return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
                    })()}
                  </span>
                  <span style={{ fontSize: 13, color: '#64748B' }}>
                    Belum menerima kode?{" "}
                    <button
                      type="button"
                      disabled={countdown > 0 || loading}
                      onClick={handleSendOtp}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: countdown > 0 ? '#94A3B8' : '#f06209',
                        fontWeight: 700,
                        cursor: countdown > 0 ? 'default' : 'pointer',
                        fontSize: 13,
                        padding: 0,
                        textDecoration: countdown > 0 ? 'none' : 'underline',
                      }}
                    >
                      Kirim Ulang
                    </button>
                  </span>
                </div>

                {otpMessage && (
                  <div style={{ color: otpVerified ? '#10B981' : '#64748B', fontSize: 14, marginBottom: 20, textAlign: 'center', fontWeight: 600 }}>
                    {otpMessage}
                  </div>
                )}

                {/* Verify Submit Button */}
                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={loading || otpCode.length !== 6}
                  style={{
                    ...btnPrimary,
                    width: '100%',
                    padding: '14px',
                    fontSize: 16,
                    opacity: (loading || otpCode.length !== 6) ? 0.6 : 1,
                    cursor: (loading || otpCode.length !== 6) ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loading ? 'Verifikasi...' : 'Verify'}
                </button>
              </div>
            )}
          </>
        )}

        {/* ─── Step 2: Akun Owner ─── */}
        {step === 2 && (
          <>
            {Field("Nama Lengkap Owner *", "owner_name", "Nama lengkap Anda")}
            {Field("Email *", "email", "email@example.com", null, "email")}
            {Field("Password *", "password", "Minimal 8 karakter", null, "password")}
            {Field("Konfirmasi Password *", "password_confirmation", "Ulangi password", null, "password")}
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={prev} style={{ ...btnOutline, flex: 1, padding: '13px' }}>← Kembali</button>
              <button onClick={next} style={{ ...btnPrimary, flex: 2, padding: '13px' }}>Lanjut →</button>
            </div>
          </>
        )}

        {/* ─── Step 3: Konfirmasi ─── */}
        {step === 3 && (
          <>
            <div style={{ background: '#FAF9F6', border: '1px solid #E2E8F0', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#64748B', marginBottom: 14, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Ringkasan Pendaftaran</div>
              {[
                ['Nama Toko', form.store_name],
                ['Telepon', form.store_phone],
                ['Jenis Usaha', BUSINESS_TYPES.find(b => b.value === form.business_type)?.label],
                ['Owner', form.owner_name],
                ['Email', form.email],
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 14 }}>
                  <span style={{ color: '#64748B' }}>{label}</span>
                  <span style={{ color: '#0F172A', fontWeight: 600, maxWidth: 180, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{val}</span>
                </div>
              ))}
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #E2E8F0', background: 'rgba(16, 185, 129, 0.06)', borderRadius: 8, padding: '10px 12px', color: '#10B981', fontSize: 13, fontWeight: 600, textAlign: 'center' }}>
                OTP telah Terverifikasi via {otpChannel === 'whatsapp' ? 'WhatsApp' : 'Email'}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', marginBottom: 20 }}>
              <input type="checkbox" checked={form.agree} onChange={e => set('agree', e.target.checked)} style={{ marginTop: 2, accentColor: '#f06209', width: 16, height: 16 }} />
              <span style={{ fontSize: 13, color: '#64748B', lineHeight: 1.5 }}>
                Saya menyetujui <a onClick={() => setHelpModalVisible(true)} style={{ color: '#f06209', textDecoration: 'none', fontWeight: 600, cursor: 'pointer' }}>Syarat & Ketentuan</a> dan <a onClick={() => setPrivacyModalVisible(true)} style={{ color: '#f06209', textDecoration: 'none', fontWeight: 600, cursor: 'pointer' }}>Kebijakan Privasi</a> {appName}.
              </span>
            </label>
            {errors.agree && <div style={{ color: '#EF4444', fontSize: 12, marginBottom: 12 }}>{errors.agree}</div>}

            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={prev} style={{ ...btnOutline, flex: 1, padding: '13px' }} disabled={loading}>← Kembali</button>
              <button onClick={handleSubmit} style={{ ...btnPrimary, flex: 2, padding: '13px', opacity: loading ? 0.8 : 1 }} disabled={loading}>
                {loading ? 'Mendaftar...' : 'Daftar Sekarang'}
              </button>
            </div>
          </>
        )}

        <p style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: '#64748B' }}>
          Sudah punya akun? <Link to="/login" style={{ color: '#f06209', fontWeight: 600, textDecoration: 'none' }}>Masuk di sini</Link>
        </p>
      </div>

      {/* ── CUSTOM HELP OVERLAY MODAL ── */}
      {helpModalVisible && (
        <div style={modalOverlayStyle}>
          <div style={modalContentStyle}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, fontWeight: 900, color: '#f06209', display: 'flex', alignItems: 'center', gap: 8 }}>
              Pusat Bantuan & FAQ
            </h3>
            <div style={{ maxHeight: '320px', overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 13, color: '#334155', marginBottom: 20, textAlign: 'left', border: '1px solid #F1F5F9', padding: 12, borderRadius: 8, background: '#F8FAFC' }}>
              {helpContent || 'Memuat panduan bantuan...'}
            </div>
            <button onClick={() => setHelpModalVisible(false)} style={{ ...btnPrimary, width: '100%', padding: '12px 16px', fontSize: 14 }}>
              Tutup Bantuan
            </button>
          </div>
        </div>
      )}

      {/* ── CUSTOM PRIVACY OVERLAY MODAL ── */}
      {privacyModalVisible && (
        <div style={modalOverlayStyle}>
          <div style={modalContentStyle}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: 18, fontWeight: 900, color: '#10B981', display: 'flex', alignItems: 'center', gap: 8 }}>
              Kebijakan Privasi
            </h3>
            <div style={{ maxHeight: '320px', overflowY: 'auto', whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 13, color: '#334155', marginBottom: 20, textAlign: 'left', border: '1px solid #F1F5F9', padding: 12, borderRadius: 8, background: '#F8FAFC' }}>
              {privacyContent || 'Memuat kebijakan privasi...'}
            </div>
            <button onClick={() => setPrivacyModalVisible(false)} style={{ ...btnPrimary, width: '100%', padding: '12px 16px', fontSize: 14, background: '#10B981', boxShadow: '0 4px 14px rgba(16, 185, 129, 0.25)' }}>
              Saya Mengerti & Setuju
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const wrapStyle = {
  minHeight: '100vh',
  background: '#FFFFFF',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '40px 16px',
  fontFamily: "'Inter', 'Segoe UI', sans-serif",
};

const modalOverlayStyle = {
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
};

const modalContentStyle = {
  backgroundColor: '#FFFFFF',
  borderRadius: '20px',
  padding: '32px 24px',
  width: '100%',
  maxWidth: '440px',
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
  textAlign: 'center',
};

const btnPrimary = {
  background: '#f06209',
  color: '#fff',
  border: 'none',
  borderRadius: 12,
  fontSize: 15,
  fontWeight: 700,
  cursor: 'pointer',
  transition: 'all 0.2s',
  boxShadow: '0 4px 14px rgba(240, 98, 9, 0.25)',
};

const btnOutline = {
  background: 'transparent',
  color: '#475569',
  border: '1px solid #E2E8F0',
  borderRadius: 12,
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'all 0.2s',
};

// Komponen Input Statis
const FieldInput = ({ label, name, type = 'text', placeholder, icon, value, error, onChange }) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div style={{ marginBottom: 20 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#475569', marginBottom: 8, textAlign: 'left' }}>{label}</label>
      <div style={{ position: 'relative' }}>
        {icon && <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 16 }}>{icon}</span>}
        <input
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{
            width: '100%',
            padding: icon ? '12px 14px 12px 42px' : '12px 14px',
            background: '#FFFFFF',
            border: `1px solid ${error ? '#EF4444' : isFocused ? '#f06209' : '#CBD5E1'}`,
            borderRadius: 10,
            color: '#0F172A',
            fontSize: 15,
            outline: 'none',
            transition: 'border-color 0.2s',
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
      </div>
      {error && <div style={{ color: '#EF4444', fontSize: 12, marginTop: 6, textAlign: 'left' }}>{error}</div>}
    </div>
  );
};
