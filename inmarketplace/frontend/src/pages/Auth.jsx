import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Globe, Lock, Mail, Phone, ShoppingCart, User, PlusCircle, LogIn, ShieldAlert, Sun, Moon } from 'lucide-react';

function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [theme, setTheme] = useState(localStorage.getItem('inmarketplace_theme') || 'light');

  useEffect(() => {
    localStorage.setItem('inmarketplace_theme', theme);
    if (theme === 'dark') {
      document.body.style.backgroundColor = '#060814';
      document.body.style.color = '#f3f4f6';
    } else {
      document.body.style.backgroundColor = '#f8fafc';
      document.body.style.color = '#1e293b';
    }
  }, [theme]);

  const s = theme === 'dark' ? {
    bg: 'bg-[#060814]',
    text: 'text-gray-100',
    textMuted: 'text-gray-400',
    textHeading: 'text-white',
    cardBg: 'bg-white/5 border border-white/10 backdrop-blur-md',
    tabSelectBg: 'bg-white/5 border border-white/5',
    tabActiveBg: 'bg-indigo-600 text-white shadow-md',
    tabInactiveText: 'text-gray-400 hover:text-white',
    inputLabel: 'text-gray-400',
    inputBg: 'bg-white/5 border border-white/10 text-white focus:border-indigo-500/50',
    inputIcon: 'text-gray-500',
    submitBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    footerLink: 'text-indigo-400 hover:text-indigo-300',
    logoAccent: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
  } : {
    bg: 'bg-slate-50',
    text: 'text-slate-700',
    textMuted: 'text-slate-500',
    textHeading: 'text-slate-900',
    cardBg: 'bg-white border border-slate-200 shadow-xl',
    tabSelectBg: 'bg-slate-100 border border-slate-200/50',
    tabActiveBg: 'bg-indigo-600 text-white shadow-sm',
    tabInactiveText: 'text-slate-500 hover:text-slate-800',
    inputLabel: 'text-slate-600',
    inputBg: 'bg-slate-50 border border-slate-200 text-slate-900 focus:border-indigo-500/50',
    inputIcon: 'text-slate-400',
    submitBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    footerLink: 'text-indigo-600 hover:text-indigo-700',
    logoAccent: 'bg-indigo-50 text-indigo-600 border border-indigo-100'
  };

  const [plansList, setPlansList] = useState([]);

  // Form states
  const [formData, setFormData] = useState({
    tenant_name: '',
    tenant_slug: '',
    owner_name: '',
    email: '',
    password: '',
    phone: '',
    plan_id: '',
  });

  useEffect(() => {
    if (!isLogin) {
      axios.get('http://localhost:8001/api/public/plans')
        .then(res => {
          const list = res.data || [];
          setPlansList(list);
          
          // Parse plan from URL hash query params
          const hash = window.location.hash || '';
          let urlPlanSlug = '';
          if (hash.includes('?')) {
            const params = new URLSearchParams(hash.split('?')[1]);
            urlPlanSlug = params.get('plan');
          } else {
            const params = new URLSearchParams(window.location.search);
            urlPlanSlug = params.get('plan');
          }
          
          if (urlPlanSlug) {
            const foundPlan = list.find(p => p.slug === urlPlanSlug);
            if (foundPlan) {
              setFormData(prev => ({ ...prev, plan_id: foundPlan.id }));
              return;
            }
          }
          if (list.length > 0) {
            setFormData(prev => ({ ...prev, plan_id: list[0].id }));
          }
        })
        .catch(err => console.error('Error fetching plans:', err));
    }
  }, [isLogin]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSlugAuto = (e) => {
    const val = e.target.value;
    const slug = val.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').trim();
    setFormData({ ...formData, tenant_name: val, tenant_slug: slug });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    if (isLogin) {
      const endpoint = 'http://localhost:8001/api/auth/login';

      axios.post(endpoint, {
        email: formData.email,
        password: formData.password
      })
      .then(res => {
        setLoading(false);
        if (res.data.success) {
          localStorage.setItem('inmarketplace_token', res.data.token);
          axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
          
          const userRoles = res.data.user?.roles || [];
          if (userRoles.includes('super_admin')) {
            window.location.hash = '#/superadmin';
          } else {
            const slug = res.data.tenant?.slug || 'toko-demo-utama';
            window.location.hash = `#/dashboard?tenant=${slug}`;
          }
        }
      })
      .catch(err => {
        setLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal login. Silakan coba lagi.');
      });
    } else {
      // Register (Merchant standalone only)
      axios.post('http://localhost:8001/api/auth/register', formData)
      .then(res => {
        setLoading(false);
        if (res.data.success) {
          localStorage.setItem('inmarketplace_token', res.data.token);
          axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
          
          const slug = res.data.tenant?.slug || 'toko-demo-utama';
          window.location.hash = `#/dashboard?tenant=${slug}`;
        }
      })
      .catch(err => {
        setLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal pendaftaran. Silakan periksa kembali data Anda.');
      });
    }
  };

  return (
    <div className={`min-h-screen ${s.bg} ${s.text} flex items-center justify-center p-4 font-sans relative overflow-hidden transition-colors duration-200`}>
      
      {/* Theme Switcher */}
      <button 
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        className={`absolute top-6 right-6 p-3 rounded-2xl border transition-all active:scale-95 z-50 ${theme === 'dark' ? 'bg-white/5 border-white/10 text-yellow-400 hover:bg-white/10' : 'bg-white border-slate-200 text-indigo-600 hover:bg-slate-100 shadow-sm'}`}
      >
        {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>

      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-emerald-500/5 blur-[120px] pointer-events-none"></div>

      <div className={`w-full max-w-md ${s.cardBg} rounded-3xl p-8 shadow-2xl relative z-10 space-y-6 transition-all duration-200`}>
        
        {/* Header App Logo */}
        <div className="flex flex-col items-center space-y-2">
          <div className={`p-3 ${s.logoAccent} rounded-2xl`}>
            <ShoppingCart className="w-8 h-8" />
          </div>
          <h1 className={`text-2xl font-extrabold tracking-tight ${s.textHeading}`}>InMarketplace</h1>
          <p className={`text-xs ${s.textMuted} text-center`}>
            {isLogin 
              ? 'Masuk ke Panel Merchant / Super Admin' 
              : 'Daftar Akun Standalone InMarketplace (Trial 30 Hari)'}
          </p>
        </div>

        {/* Error alert */}
        {errorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Sign Up Specific Fields */}
          {!isLogin && (
            <>
              <div className="space-y-1.5">
                <label className={`block text-xs ${s.inputLabel}`}>Nama Toko (E-Commerce)</label>
                <div className="relative">
                  <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${s.inputIcon}`}><ShoppingCart className="w-4 h-4" /></span>
                  <input 
                    type="text" 
                    name="tenant_name" 
                    onChange={handleSlugAuto}
                    placeholder="Contoh: Toko Maju Jaya"
                    className={`w-full ${s.inputBg} rounded-xl py-2.5 pl-10 pr-4 focus:outline-none text-xs`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-xs ${s.inputLabel}`}>Slug Domain / ID Toko (Format URL)</label>
                <div className="relative">
                  <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${s.inputIcon}`}><Globe className="w-4 h-4" /></span>
                  <input 
                    type="text" 
                    name="tenant_slug" 
                    value={formData.tenant_slug}
                    onChange={handleChange}
                    placeholder="toko-maju-jaya"
                    className={`w-full ${s.inputBg} rounded-xl py-2.5 pl-10 pr-4 focus:outline-none text-xs font-mono`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-xs ${s.inputLabel}`}>Nama Pemilik Toko</label>
                <div className="relative">
                  <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${s.inputIcon}`}><User className="w-4 h-4" /></span>
                  <input 
                    type="text" 
                    name="owner_name" 
                    value={formData.owner_name}
                    onChange={handleChange}
                    placeholder="Masukkan nama lengkap Anda"
                    className={`w-full ${s.inputBg} rounded-xl py-2.5 pl-10 pr-4 focus:outline-none text-xs`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-xs ${s.inputLabel}`}>Nomor WhatsApp Toko</label>
                <div className="relative">
                  <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${s.inputIcon}`}><Phone className="w-4 h-4" /></span>
                  <input 
                    type="text" 
                    name="phone" 
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Contoh: 628123456789"
                    className={`w-full ${s.inputBg} rounded-xl py-2.5 pl-10 pr-4 focus:outline-none text-xs`}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={`block text-xs ${s.inputLabel}`}>Pilih Paket Langganan</label>
                <div className="relative">
                  <select 
                    name="plan_id" 
                    value={formData.plan_id}
                    onChange={handleChange}
                    className={`w-full ${s.inputBg} rounded-xl py-2.5 px-3.5 focus:outline-none text-xs ${theme === 'dark' ? 'bg-[#0d111c] text-white border-white/10' : 'bg-white text-slate-900 border-slate-200'}`}
                    required
                  >
                    <option value="" disabled>-- Pilih Paket --</option>
                    {plansList.map(plan => (
                      <option key={plan.id} value={plan.id} className={theme === 'dark' ? 'bg-[#0d111c] text-white' : 'bg-white text-slate-900'}>
                        {plan.name} - {parseFloat(plan.price_monthly) === 0 ? 'Trial Gratis' : `Rp ${new Intl.NumberFormat('id-ID').format(plan.price_monthly)}/bln`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Standard Fields (Email, Password) */}
          <div className="space-y-1.5">
            <label className={`block text-xs ${s.inputLabel}`}>Email Address</label>
            <div className="relative">
              <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${s.inputIcon}`}><Mail className="w-4 h-4" /></span>
              <input 
                type="email" 
                name="email" 
                value={formData.email}
                onChange={handleChange}
                placeholder="Masukkan email terdaftar"
                className={`w-full ${s.inputBg} rounded-xl py-2.5 pl-10 pr-4 focus:outline-none text-xs`}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className={`block text-xs ${s.inputLabel}`}>Password</label>
            <div className="relative">
              <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${s.inputIcon}`}><Lock className="w-4 h-4" /></span>
              <input 
                type="password" 
                name="password" 
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••"
                className={`w-full ${s.inputBg} rounded-xl py-2.5 pl-10 pr-4 focus:outline-none text-xs`}
                required
              />
            </div>
          </div>

          {/* Submit button */}
          <button 
            type="submit" 
            disabled={loading}
            className={`w-full py-3 ${s.submitBtn} disabled:opacity-50 font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 text-xs`}
          >
            {loading 
              ? 'Memproses...' 
              : isLogin 
                ? <><LogIn className="w-4 h-4" /> Masuk ke Akun</>
                : <><PlusCircle className="w-4 h-4" /> Registrasi Akun Merchant</>}
          </button>
        </form>

        {/* Footer Toggle mode */}
        <div className="text-center pt-2">
          <button 
            onClick={() => {
              setIsLogin(!isLogin);
              setErrorMsg('');
            }}
            className={`text-xs ${s.footerLink} font-semibold`}
          >
            {isLogin 
              ? 'Belum punya toko? Daftar Merchant Baru' 
              : 'Sudah punya akun? Masuk di sini'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Auth;
