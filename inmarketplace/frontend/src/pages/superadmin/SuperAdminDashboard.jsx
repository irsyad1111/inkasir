import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  BarChart3, RefreshCw, LogOut, CheckCircle, ShieldAlert,
  Sliders, Settings, List, Users, CreditCard, Save, Lock, Sun, Moon,
  Plus, Trash2, Edit, Package, ShoppingBag
} from 'lucide-react';

function SuperAdminDashboard() {
  const [theme, setTheme] = useState(localStorage.getItem('inmarketplace_theme') || 'light');

  useEffect(() => {
    localStorage.setItem('inmarketplace_theme', theme);
    if (theme === 'dark') {
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
    }
  }, [theme]);

  const [activeTab, setActiveTab] = useState('approvals');
  const [stats, setStats] = useState({
    total_tenants: 0,
    active_subscriptions: 0,
    pending_subscriptions: 0,
    total_revenue: 0
  });
  const [pendingSubscriptions, setPendingSubscriptions] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [pricing, setPricing] = useState({
    price_monthly: 50000,
    price_yearly: 500000
  });
  const [platformSettings, setPlatformSettings] = useState({
    duitku_merchant_code: '',
    duitku_api_key: '',
    duitku_sandbox: '1',
    inwhatsapp_url: 'http://localhost:5001',
    inwhatsapp_api_key: 'inwhatsapp_secret'
  });

  const [plans, setPlans] = useState([]);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    slug: '',
    description: '',
    price_monthly: 0,
    price_yearly: 0,
    max_branches: 1,
    max_products: 100,
    has_tiktok_shop: false,
    has_payment_gateway: false,
    has_shipping_rates: false,
    has_wa_notification: false,
    has_custom_domain: false,
    features: '',
    is_active: true,
    sort_order: 1,
    has_trial: false,
    trial_days: 30,
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Merchant User Management states
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersCurrentPage, setUsersCurrentPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showUserSubscriptionModal, setShowUserSubscriptionModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    status: 'active',
    password: '',
    tenant_name: '',
    tenant_status: 'active',
  });

  const [userSubscriptionForm, setUserSubscriptionForm] = useState({
    status: 'active',
    expires_at: '',
    billing_cycle: 'monthly',
    amount: 0,
  });

  // Merchant Products list states
  const [productsList, setProductsList] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsCurrentPage, setProductsCurrentPage] = useState(1);
  const [productsTotalPages, setProductsTotalPages] = useState(1);
  const [productsSearchQuery, setProductsSearchQuery] = useState('');

  // Load Superadmin Data
  useEffect(() => {
    fetchStats();
    fetchPendingSubs();
    fetchTenants();
    fetchPricing();
    fetchPlatformSettings();
    fetchPlans();
    fetchUsers(1);
    fetchProducts(1);
  }, []);

  const fetchUsers = (page = 1) => {
    setUsersLoading(true);
    axios.get(`http://localhost:8001/api/superadmin/users?page=${page}`)
      .then(res => {
        if (res.data.success) {
          setUsersList(res.data.users?.data || []);
          setUsersCurrentPage(res.data.users?.current_page || 1);
          setUsersTotalPages(res.data.users?.last_page || 1);
        }
        setUsersLoading(false);
      })
      .catch(err => {
        handleApiError(err);
        setUsersLoading(false);
      });
  };

  const fetchProducts = (page = 1, search = '') => {
    setProductsLoading(true);
    let url = `http://localhost:8001/api/superadmin/products?page=${page}`;
    if (search) {
      url += `&search=${encodeURIComponent(search)}`;
    }
    axios.get(url)
      .then(res => {
        if (res.data.success) {
          setProductsList(res.data.products?.data || []);
          setProductsCurrentPage(res.data.products?.current_page || 1);
          setProductsTotalPages(res.data.products?.last_page || 1);
        }
        setProductsLoading(false);
      })
      .catch(err => {
        handleApiError(err);
        setProductsLoading(false);
      });
  };

  const handleEditUser = (user) => {
    setSelectedUser(user);
    setUserForm({
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      status: user.status,
      password: '',
      tenant_name: user.tenant?.name || '',
      tenant_status: user.tenant?.status || 'active',
    });
    setShowUserModal(true);
  };

  const handleSaveUser = (e) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    axios.put(`http://localhost:8001/api/superadmin/users/${selectedUser.id}`, userForm)
      .then(res => {
        setActionLoading(false);
        if (res.data.success) {
          setSuccessMsg(res.data.message);
          setShowUserModal(false);
          fetchUsers(usersCurrentPage);
        }
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal menyimpan detail merchant/user.');
      });
  };

  const handleEditUserSubscription = (user) => {
    setSelectedUser(user);
    const sub = user.module_subscription;
    setUserSubscriptionForm({
      status: sub?.status || 'active',
      expires_at: sub?.expires_at ? new Date(sub.expires_at).toISOString().split('T')[0] : '',
      billing_cycle: sub?.billing_cycle || 'monthly',
      amount: sub?.amount || 0,
    });
    setShowUserSubscriptionModal(true);
  };

  const handleSaveUserSubscription = (e) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    axios.put(`http://localhost:8001/api/superadmin/users/${selectedUser.id}/subscription`, userSubscriptionForm)
      .then(res => {
        setActionLoading(false);
        if (res.data.success) {
          setSuccessMsg(res.data.message);
          setShowUserSubscriptionModal(false);
          fetchUsers(usersCurrentPage);
        }
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal memperbarui langganan merchant.');
      });
  };

  const handleDeleteUser = (user) => {
    if (window.confirm(`Apakah Anda yakin ingin menghapus user "${user.name}" beserta toko/tenant "${user.tenant?.name || ''}" secara permanen? Tindakan ini tidak dapat dibatalkan.`)) {
      setActionLoading(true);
      setErrorMsg('');
      setSuccessMsg('');
      axios.delete(`http://localhost:8001/api/superadmin/users/${user.id}`)
        .then(res => {
          setActionLoading(false);
          if (res.data.success) {
            setSuccessMsg(res.data.message);
            fetchUsers(usersCurrentPage);
          }
        })
        .catch(err => {
          setActionLoading(false);
          setErrorMsg(err.response?.data?.message || 'Gagal menghapus user/merchant.');
        });
    }
  };

  const fetchStats = () => {
    axios.get('http://localhost:8001/api/superadmin/stats')
      .then(res => {
        if (res.data.success) {
          setStats(res.data.stats);
        }
      })
      .catch(err => handleApiError(err));
  };

  const fetchPendingSubs = () => {
    axios.get('http://localhost:8001/api/superadmin/subscriptions/pending')
      .then(res => {
        if (res.data.success) {
          setPendingSubscriptions(res.data.subscriptions || []);
        }
      })
      .catch(err => handleApiError(err));
  };

  const fetchTenants = () => {
    axios.get('http://localhost:8001/api/superadmin/tenants')
      .then(res => {
        if (res.data.success) {
          setTenants(res.data.tenants?.data || res.data.tenants || []);
        }
        setLoading(false);
      })
      .catch(err => {
        handleApiError(err);
        setLoading(false);
      });
  };

  const fetchPricing = () => {
    axios.get('http://localhost:8001/api/superadmin/pricing')
      .then(res => {
        if (res.data.success) {
          setPricing(res.data.pricing);
        }
      })
      .catch(err => handleApiError(err));
  };

  const handleApiError = (err) => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      window.location.hash = '#/login';
    } else {
      setErrorMsg(err.response?.data?.message || err.message);
    }
  };

  const fetchPlans = () => {
    axios.get('http://localhost:8001/api/superadmin/plans')
      .then(res => {
        setPlans(res.data || []);
      })
      .catch(err => handleApiError(err));
  };

  const handleSavePlan = (e) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const payload = {
      ...planForm,
      features: typeof planForm.features === 'string' 
        ? planForm.features.split('\n').map(f => f.trim()).filter(f => f !== '') 
        : planForm.features
    };

    const request = editingPlan 
      ? axios.put(`http://localhost:8001/api/superadmin/plans/${editingPlan.id}`, payload)
      : axios.post('http://localhost:8001/api/superadmin/plans', payload);

    request
      .then(res => {
        setActionLoading(false);
        setShowPlanModal(false);
        setSuccessMsg(res.data.message);
        fetchPlans();
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal menyimpan paket.');
      });
  };

  const handleDeletePlan = (id) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus paket langganan ini?')) return;
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    axios.delete(`http://localhost:8001/api/superadmin/plans/${id}`)
      .then(res => {
        setActionLoading(false);
        setSuccessMsg(res.data.message);
        fetchPlans();
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal menghapus paket.');
      });
  };

  const handleOpenPlanModal = (plan = null) => {
    if (plan) {
      setEditingPlan(plan);
      setPlanForm({
        name: plan.name || '',
        slug: plan.slug || '',
        description: plan.description || '',
        price_monthly: plan.price_monthly || 0,
        price_yearly: plan.price_yearly || 0,
        max_branches: plan.max_branches || 1,
        max_products: plan.max_products || 100,
        has_tiktok_shop: !!plan.has_tiktok_shop,
        has_payment_gateway: !!plan.has_payment_gateway,
        has_shipping_rates: !!plan.has_shipping_rates,
        has_wa_notification: !!plan.has_wa_notification,
        has_custom_domain: !!plan.has_custom_domain,
        features: Array.isArray(plan.features) ? plan.features.join('\n') : '',
        is_active: !!plan.is_active,
        sort_order: plan.sort_order || 1,
        has_trial: !!plan.has_trial,
        trial_days: plan.trial_days || 30,
      });
    } else {
      setEditingPlan(null);
      setPlanForm({
        name: '',
        slug: '',
        description: '',
        price_monthly: 0,
        price_yearly: 0,
        max_branches: 1,
        max_products: 100,
        has_tiktok_shop: false,
        has_payment_gateway: false,
        has_shipping_rates: false,
        has_wa_notification: false,
        has_custom_domain: false,
        features: '',
        is_active: true,
        sort_order: 1,
        has_trial: false,
        trial_days: 30,
      });
    }
    setShowPlanModal(true);
  };

  const handleApprove = (id) => {
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    axios.post(`http://localhost:8001/api/superadmin/subscriptions/${id}/approve`)
      .then(res => {
        setActionLoading(false);
        if (res.data.success) {
          setSuccessMsg(res.data.message);
          fetchStats();
          fetchPendingSubs();
          fetchTenants();
        }
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal menyetujui langganan.');
      });
  };

  const handleSavePricing = (e) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    axios.put('http://localhost:8001/api/superadmin/pricing', pricing)
      .then(res => {
        setActionLoading(false);
        if (res.data.success) {
          setSuccessMsg(res.data.message);
          fetchPricing();
        }
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal menyimpan tarif.');
      });
  };

  const fetchPlatformSettings = () => {
    axios.get('http://localhost:8001/api/superadmin/settings')
      .then(res => {
        if (res.data.success) {
          setPlatformSettings(res.data.settings);
        }
      })
      .catch(err => handleApiError(err));
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    axios.put('http://localhost:8001/api/superadmin/settings', platformSettings)
      .then(res => {
        setActionLoading(false);
        if (res.data.success) {
          setSuccessMsg(res.data.message);
          fetchPlatformSettings();
        }
      })
      .catch(err => {
        setActionLoading(false);
        setErrorMsg(err.response?.data?.message || 'Gagal menyimpan pengaturan platform.');
      });
  };

  const handleLogout = () => {
    axios.post('http://localhost:8001/api/auth/logout')
      .finally(() => {
        localStorage.removeItem('inmarketplace_token');
        delete axios.defaults.headers.common['Authorization'];
        window.location.hash = '#/login';
      });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060814] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <RefreshCw className="w-10 h-10 text-indigo-500 animate-spin" />
          <p className="text-sm text-gray-400">Memuat data Super Admin InMarketplace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060814] text-gray-100 p-4 md:p-8 space-y-8 font-sans">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-6">
        <div>
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
            <Lock className="w-4 h-4" /> Super Admin Portal
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">InMarketplace Platform Management</h1>
          <p className="text-sm text-gray-400">Kelola merchant, approve pembayaran langganan e-commerce, dan atur tarif dasar sistem.</p>
        </div>

        <div className="flex gap-2">
          {/* Theme Toggle */}
          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`px-3 py-2.5 border rounded-xl text-xs flex items-center gap-2 transition-all active:scale-95 ${theme === 'dark' ? 'bg-white/5 border-white/10 text-yellow-400 hover:bg-white/10' : 'bg-white border-slate-200 text-indigo-600 hover:bg-slate-100 shadow-sm'}`}
            title="Ubah Tema"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button 
            onClick={handleLogout}
            className="px-5 py-2.5 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 font-semibold rounded-xl text-xs flex items-center gap-2 transition-all active:scale-95"
          >
            <LogOut className="w-4 h-4" />
            Logout Platform
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">Total Registrasi Merchant</p>
            <p className="text-2xl font-bold text-white">{stats.total_tenants} Merchant</p>
          </div>
        </div>

        <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">Merchant Aktif</p>
            <p className="text-2xl font-bold text-white">{stats.active_subscriptions} Aktif</p>
          </div>
        </div>

        <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl animate-pulse">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">Menunggu Persetujuan</p>
            <p className="text-2xl font-bold text-white">{stats.pending_subscriptions} Antrean</p>
          </div>
        </div>

        <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
          <div className="p-3 bg-teal-500/10 text-teal-400 rounded-xl">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">Omset Pendapatan Modul</p>
            <p className="text-2xl font-bold text-white">Rp {new Intl.NumberFormat('id-ID').format(stats.total_revenue)}</p>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-2xl text-xs flex items-center gap-2">
          <CheckCircle className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl text-xs flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tab Selector & Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Navigation Sidebar */}
        <div className="lg:col-span-3 bg-white/5 border border-white/5 p-4 rounded-3xl space-y-2">
          <button 
            onClick={() => { setActiveTab('approvals'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'approvals' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <CreditCard className="w-4.5 h-4.5" />
            Antrean Aktivasi ({pendingSubscriptions.length})
          </button>
          
          <button 
            onClick={() => { setActiveTab('pricing'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'pricing' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Sliders className="w-4.5 h-4.5" />
            Tarif & Biaya Sewa
          </button>

          <button 
            onClick={() => { setActiveTab('settings'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'settings' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Settings className="w-4.5 h-4.5" />
            Pengaturan Platform
          </button>
          
          <button 
            onClick={() => { setActiveTab('merchants'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'merchants' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <List className="w-4.5 h-4.5" />
            Daftar Tenant Subscribed
          </button>

          <button 
            onClick={() => { setActiveTab('plans'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'plans' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Package className="w-4.5 h-4.5" />
            Paket Langganan Standalone
          </button>

          <button 
            onClick={() => { setActiveTab('users'); setErrorMsg(''); setSuccessMsg(''); fetchUsers(1); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'users' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <Users className="w-4.5 h-4.5" />
            Manajemen User Merchant
          </button>

          <button 
            onClick={() => { setActiveTab('products'); setErrorMsg(''); setSuccessMsg(''); fetchProducts(1, productsSearchQuery); }}
            className={`w-full py-3 px-4 text-xs font-bold rounded-xl flex items-center gap-2.5 transition-all ${activeTab === 'products' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
          >
            <ShoppingBag className="w-4.5 h-4.5" />
            PRODUK
          </button>
        </div>

        {/* Tab Contents Panel */}
        <div className="lg:col-span-9 space-y-6">
          
          {/* Antrean Aktivasi (Manual Approval List) */}
          {activeTab === 'approvals' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-5">
              <div className="border-b border-white/5 pb-3">
                <h2 className="font-bold text-white text-md">Persetujuan Transaksi & Aktivasi Manual</h2>
                <p className="text-xs text-gray-400 mt-1">Konfirmasi pembayaran transfer bank manual merchant untuk modul InMarketplace.</p>
              </div>

              {pendingSubscriptions.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-400 font-bold">
                        <th className="py-3">Tenant / Toko</th>
                        <th className="py-3">Email Pemilik</th>
                        <th className="py-3">Siklus Tagihan</th>
                        <th className="py-3">Nominal Tagihan</th>
                        <th className="py-3">Reference Order</th>
                        <th className="py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingSubscriptions.map(sub => (
                        <tr key={sub.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                          <td className="py-3.5 font-bold text-white">{sub.tenant?.name || 'Toko Tanpa Nama'}</td>
                          <td className="py-3.5 text-gray-400">{sub.tenant?.email || '-'}</td>
                          <td className="py-3.5">
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border uppercase ${sub.billing_cycle === 'yearly' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-teal-500/10 text-teal-400 border-teal-500/20'}`}>
                              {sub.billing_cycle}
                            </span>
                          </td>
                          <td className="py-3.5 text-indigo-400 font-bold">Rp {new Intl.NumberFormat('id-ID').format(sub.amount)}</td>
                          <td className="py-3.5 font-mono text-[10px] text-gray-500">{sub.payment_ref}</td>
                          <td className="py-3.5 text-right">
                            <button 
                              onClick={() => handleApprove(sub.id)}
                              disabled={actionLoading}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-[10px] rounded-lg transition-all"
                            >
                              Approve & Aktifkan
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Tidak ada antrean aktivasi tertunda saat ini. Semua pembayaran modul telah diselesaikan.
                </div>
              )}
            </div>
          )}

          {/* Tarif & Biaya Sewa (Pricing Config) */}
          {activeTab === 'pricing' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
              <div className="border-b border-white/5 pb-3">
                <h2 className="font-bold text-white text-md">Biaya Sewa & Lisensi Modul</h2>
                <p className="text-xs text-gray-400 mt-1">Konfigurasikan tarif bulanan dan tahunan default untuk modul InMarketplace.</p>
              </div>

              <form onSubmit={handleSavePricing} className="space-y-4 max-w-md text-xs">
                <div className="space-y-1.5">
                  <label className="block text-gray-400">Tarif Bulanan (Monthly Price)</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold">Rp</span>
                    <input 
                      type="number" 
                      value={pricing.price_monthly} 
                      onChange={e => setPricing({...pricing, price_monthly: parseFloat(e.target.value)})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:border-indigo-500/50 text-white font-bold"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-gray-400">Tarif Tahunan (Yearly Price)</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold">Rp</span>
                    <input 
                      type="number" 
                      value={pricing.price_yearly} 
                      onChange={e => setPricing({...pricing, price_yearly: parseFloat(e.target.value)})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:border-indigo-500/50 text-white font-bold"
                      required
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={actionLoading}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  Simpan Konfigurasi Tarif
                </button>
              </form>
            </div>
          )}

          {/* Platform Settings (Duitku & WhatsApp) */}
          {activeTab === 'settings' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
              <div className="border-b border-white/5 pb-3">
                <h2 className="font-bold text-white text-md">Pengaturan Platform Global</h2>
                <p className="text-xs text-gray-400 mt-1">Konfigurasikan gateway pembayaran Duitku dan gateway notifikasi WhatsApp (InWhatsApp) default platform.</p>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-6 text-xs">
                
                {/* Duitku Gateway Section */}
                <div className="space-y-4">
                  <h3 className="text-white font-bold border-b border-white/5 pb-1">1. Duitku Payment Gateway (Platform-wide Fallback)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-gray-400">Merchant Code</label>
                      <input 
                        type="text" 
                        value={platformSettings.duitku_merchant_code} 
                        onChange={e => setPlatformSettings({...platformSettings, duitku_merchant_code: e.target.value})}
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                        placeholder="Contoh: D12345"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-gray-400">Sandbox Mode</label>
                      <select 
                        value={platformSettings.duitku_sandbox} 
                        onChange={e => setPlatformSettings({...platformSettings, duitku_sandbox: e.target.value})}
                        className="w-full bg-[#0d111c] border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                      >
                        <option value="1">Sandbox (Testing)</option>
                        <option value="0">Production (Live)</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-gray-400">API Key / Merchant Key</label>
                    <input 
                      type="password" 
                      value={platformSettings.duitku_api_key} 
                      onChange={e => setPlatformSettings({...platformSettings, duitku_api_key: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                      placeholder="Duitku Merchant API Key"
                    />
                  </div>
                </div>

                {/* WhatsApp Gateway Section */}
                <div className="space-y-4 pt-2">
                  <h3 className="text-white font-bold border-b border-white/5 pb-1">2. WhatsApp Notification Gateway (Platform-wide Fallback)</h3>
                  <div className="space-y-1.5">
                    <label className="block text-gray-400">InWhatsApp Server URL</label>
                    <input 
                      type="url" 
                      value={platformSettings.inwhatsapp_url} 
                      onChange={e => setPlatformSettings({...platformSettings, inwhatsapp_url: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                      placeholder="Contoh: http://localhost:5001"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-gray-400">InWhatsApp API Key</label>
                    <input 
                      type="password" 
                      value={platformSettings.inwhatsapp_api_key} 
                      onChange={e => setPlatformSettings({...platformSettings, inwhatsapp_api_key: e.target.value})}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                      placeholder="API Key/Token InWhatsApp"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button 
                    type="submit" 
                    disabled={actionLoading}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold rounded-xl transition-all flex items-center gap-1.5 active:scale-95"
                  >
                    <Save className="w-4 h-4" />
                    Simpan Pengaturan Platform
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Daftar Tenants Subscribed */}
          {activeTab === 'merchants' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-5">
              <div className="border-b border-white/5 pb-3">
                <h2 className="font-bold text-white text-md">Daftar Tenant Subscribed</h2>
                <p className="text-xs text-gray-400 mt-1">Daftar seluruh outlet/toko merchant yang berlangganan layanan InMarketplace.</p>
              </div>

              {tenants.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-400 font-bold">
                        <th className="py-3">Toko / Outlet</th>
                        <th className="py-3">Slug Domain</th>
                        <th className="py-3">Siklus</th>
                        <th className="py-3">Berlaku Sampai</th>
                        <th className="py-3">Biaya</th>
                        <th className="py-3 text-center">Status Pembayaran</th>
                        <th className="py-3 text-right">Status Layanan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tenants.map(sub => (
                        <tr key={sub.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                          <td className="py-3.5 font-bold text-white">{sub.tenant?.name || 'Toko Tanpa Nama'}</td>
                          <td className="py-3.5 font-mono text-[10px] text-gray-400">{sub.tenant?.slug || '-'}</td>
                          <td className="py-3.5 uppercase">{sub.billing_cycle}</td>
                          <td className="py-3.5 text-gray-400">{sub.expires_at ? new Date(sub.expires_at).toLocaleDateString('id-ID') : 'Selamanya'}</td>
                          <td className="py-3.5 text-indigo-400 font-bold">Rp {new Intl.NumberFormat('id-ID').format(sub.amount)}</td>
                          <td className="py-3.5 text-center">
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border ${sub.payment_status === 'paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                              {sub.payment_status?.toUpperCase() || 'UNPAID'}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border ${sub.status === 'active' ? 'bg-teal-500/10 text-teal-400 border-teal-500/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20'}`}>
                              {sub.status?.toUpperCase() || 'INACTIVE'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Belum ada tenant e-commerce yang berlangganan.
                </div>
              )}
            </div>
          )}

          {/* Paket Langganan Standalone */}
          {activeTab === 'plans' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/5 pb-4">
                <div>
                  <h2 className="font-bold text-white text-md">Daftar Paket Langganan Standalone</h2>
                  <p className="text-xs text-gray-400 mt-1">Kelola opsi paket harga langganan e-commerce standalone, limitasi outlet, dan fitur modul aktif.</p>
                </div>
                <button 
                  onClick={() => handleOpenPlanModal(null)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Paket Baru
                </button>
              </div>

              {plans.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-400 font-bold">
                        <th className="py-3">Nama Paket</th>
                        <th className="py-3">Harga Bulanan</th>
                        <th className="py-3">Harga Tahunan</th>
                        <th className="py-3">Limitasi</th>
                        <th className="py-3">Fitur Aktif</th>
                        <th className="py-3">Masa Trial</th>
                        <th className="py-3">Status</th>
                        <th className="py-3">Urutan</th>
                        <th className="py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plans.map(plan => (
                        <tr key={plan.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                          <td className="py-3.5 font-bold text-white">
                            <div>{plan.name}</div>
                            <div className="text-[10px] text-gray-500 font-mono mt-0.5">{plan.slug}</div>
                          </td>
                          <td className="py-3.5 font-semibold text-indigo-400">
                            Rp {new Intl.NumberFormat('id-ID').format(plan.price_monthly)}
                          </td>
                          <td className="py-3.5 font-semibold text-indigo-400">
                            Rp {new Intl.NumberFormat('id-ID').format(plan.price_yearly)}
                          </td>
                          <td className="py-3.5">
                            <div className="space-y-0.5 text-[10px]">
                              <div>🏢 Max Cabang: {plan.max_branches}</div>
                              <div>📦 Max Produk: {plan.max_products}</div>
                            </div>
                          </td>
                          <td className="py-3.5">
                            <div className="flex flex-wrap gap-1 max-w-[200px]">
                              {plan.has_tiktok_shop && <span className="px-1.5 py-0.5 text-[9px] bg-sky-500/10 text-sky-400 border border-sky-500/25 rounded-md font-medium">TikTok</span>}
                              {plan.has_payment_gateway && <span className="px-1.5 py-0.5 text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/25 rounded-md font-medium font-mono">Gateway</span>}
                              {plan.has_shipping_rates && <span className="px-1.5 py-0.5 text-[9px] bg-teal-500/10 text-teal-400 border border-teal-500/25 rounded-md font-mono">Ongkir</span>}
                              {plan.has_wa_notification && <span className="px-1.5 py-0.5 text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 rounded-md font-mono">WhatsApp</span>}
                              {plan.has_custom_domain && <span className="px-1.5 py-0.5 text-[9px] bg-pink-500/10 text-pink-400 border border-pink-500/25 rounded-md font-medium">Domain</span>}
                            </div>
                          </td>
                          <td className="py-3.5">
                            {plan.has_trial ? (
                              <span className="px-2 py-0.5 text-[9px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg">
                                🎁 Trial ({plan.trial_days} Hari)
                              </span>
                            ) : (
                              <span className="text-gray-500">-</span>
                            )}
                          </td>
                          <td className="py-3.5">
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border ${plan.is_active ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20'}`}>
                              {plan.is_active ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3.5 font-medium">{plan.sort_order}</td>
                          <td className="py-3.5 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button 
                                onClick={() => handleOpenPlanModal(plan)}
                                className="p-1.5 bg-white/5 border border-white/15 hover:bg-white/10 text-white rounded-lg transition-all"
                                title="Edit Paket"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDeletePlan(plan.id)}
                                className="p-1.5 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 rounded-lg transition-all"
                                title="Hapus Paket"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Belum ada paket langganan standalone yang dibuat.
                </div>
              )}
            </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-5">
              <div className="border-b border-white/5 pb-3 flex justify-between items-center">
                <div>
                  <h2 className="font-bold text-white text-md">Manajemen User Merchant</h2>
                  <p className="text-xs text-gray-400 mt-1">Kelola akun pemilik toko, ubah password, dan konfigurasikan tipe langganan modul.</p>
                </div>
                <button 
                  type="button"
                  onClick={() => fetchUsers(usersCurrentPage)}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-all"
                  title="Refresh data"
                >
                  <RefreshCw className={`w-4 h-4 ${usersLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {usersLoading ? (
                <div className="py-12 flex justify-center items-center">
                  <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : usersList.length > 0 ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-gray-400 font-bold">
                          <th className="py-3">User Merchant</th>
                          <th className="py-3">Nomor WhatsApp</th>
                          <th className="py-3">Toko / Tenant</th>
                          <th className="py-3">Tipe</th>
                          <th className="py-3">Status Langganan</th>
                          <th className="py-3">Masa Berlaku</th>
                          <th className="py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersList.map(u => {
                          const sub = u.module_subscription;
                          return (
                            <tr key={u.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                              <td className="py-3.5">
                                <div className="font-bold text-white">{u.name}</div>
                                <div className="text-[10px] text-gray-500 font-mono mt-0.5">{u.email}</div>
                              </td>
                              <td className="py-3.5 font-mono text-[11px]">{u.phone || '-'}</td>
                              <td className="py-3.5">
                                <div className="font-semibold text-white">{u.tenant?.name || 'Toko Tanpa Nama'}</div>
                                <div className="text-[10px] text-gray-500 font-mono mt-0.5">{u.tenant?.slug || '-'}</div>
                              </td>
                              <td className="py-3.5">
                                <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border ${u.is_standalone ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'}`}>
                                  {u.subscription_type}
                                </span>
                              </td>
                              <td className="py-3.5">
                                <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border ${sub?.status === 'active' ? 'bg-teal-500/10 text-teal-400 border-teal-500/20' : sub?.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                                  {(sub?.status || 'inactive').toUpperCase()}
                                </span>
                              </td>
                              <td className="py-3.5 text-gray-400">
                                {sub?.expires_at ? new Date(sub.expires_at).toLocaleDateString('id-ID') : 'Selamanya'}
                              </td>
                              <td className="py-3.5 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <button 
                                    onClick={() => handleEditUser(u)}
                                    className="px-2 py-1 bg-white/5 border border-white/15 hover:bg-white/10 text-white rounded-lg transition-all flex items-center gap-1 text-[10px]"
                                    title="Ubah Profil / Password"
                                  >
                                    <Edit className="w-3 h-3" />
                                    <span>User</span>
                                  </button>
                                  <button 
                                    onClick={() => handleEditUserSubscription(u)}
                                    className="px-2 py-1 bg-white/5 border border-white/15 hover:bg-white/10 text-white rounded-lg transition-all flex items-center gap-1 text-[10px]"
                                    title="Kelola Langganan"
                                  >
                                    <CreditCard className="w-3 h-3" />
                                    <span>Paket</span>
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteUser(u)}
                                    className="p-1 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 rounded-lg transition-all"
                                    title="Hapus Merchant"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {usersTotalPages > 1 && (
                    <div className="flex justify-center items-center gap-2 pt-4">
                      <button
                        onClick={() => fetchUsers(usersCurrentPage - 1)}
                        disabled={usersCurrentPage === 1}
                        className="px-3 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-semibold rounded-lg text-white"
                      >
                        Prev
                      </button>
                      <span className="text-xs text-gray-400">Halaman {usersCurrentPage} dari {usersTotalPages}</span>
                      <button
                        onClick={() => fetchUsers(usersCurrentPage + 1)}
                        disabled={usersCurrentPage === usersTotalPages}
                        className="px-3 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-semibold rounded-lg text-white"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Tidak ada user merchant yang terdaftar.
                </div>
              )}
            </div>
          )}

          {/* Produk Seluruh Merchant */}
          {activeTab === 'products' && (
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-5">
              <div className="border-b border-white/5 pb-3 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h2 className="font-bold text-white text-md">PRODUK</h2>
                  <p className="text-xs text-gray-400 mt-1">Daftar seluruh produk dari semua toko merchant yang aktif di platform.</p>
                </div>
                
                <div className="flex w-full md:w-auto gap-2 items-center">
                  <div className="relative flex-1 md:w-64">
                    <input 
                      type="text" 
                      placeholder="Cari produk, SKU, atau merchant..." 
                      value={productsSearchQuery}
                      onChange={(e) => setProductsSearchQuery(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') fetchProducts(1, productsSearchQuery); }}
                      className="w-full bg-[#0d111c] border border-white/10 rounded-xl py-2 px-3 pl-8 text-xs focus:outline-none focus:border-indigo-500/50 text-white"
                    />
                    <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400">
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M10 2a8 8 0 105.293 14.707l5 5a1 1 0 001.414-1.414l-5-5A8 8 0 0010 2zm0 2a6 6 0 110 12 6 6 0 010-12z"/></svg>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => fetchProducts(1, productsSearchQuery)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all active:scale-95 shadow-md shadow-indigo-600/10 shrink-0"
                  >
                    Cari
                  </button>

                  <button 
                    onClick={() => { setProductsSearchQuery(''); fetchProducts(1, ''); }}
                    className="px-3 py-2 bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs rounded-xl transition-all active:scale-95 shrink-0"
                    title="Reset"
                  >
                    Reset
                  </button>

                  <button 
                    type="button"
                    onClick={() => fetchProducts(productsCurrentPage, productsSearchQuery)}
                    className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-all shrink-0"
                    title="Refresh data"
                  >
                    <RefreshCw className={`w-4 h-4 ${productsLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {productsLoading ? (
                <div className="py-12 flex justify-center items-center">
                  <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : productsList.length > 0 ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-gray-400 font-bold">
                          <th className="py-3">Gambar</th>
                          <th className="py-3">Produk</th>
                          <th className="py-3">SKU / Barcode</th>
                          <th className="py-3">Kategori</th>
                          <th className="py-3">Merchant / Toko</th>
                          <th className="py-3">Harga Beli</th>
                          <th className="py-3">Harga Jual</th>
                          <th className="py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {productsList.map(p => (
                          <tr key={p.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                            <td className="py-2">
                              <div className="w-9 h-9 bg-white/5 border border-white/10 rounded-lg overflow-hidden flex items-center justify-center">
                                <img 
                                  src={p.image ? `http://localhost:8000/storage/${p.image}` : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=100'} 
                                  alt={p.name} 
                                  className="w-full h-full object-cover"
                                  onError={(e) => { e.target.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=100'; }}
                                />
                              </div>
                            </td>
                            <td className="py-3.5">
                              <div className="font-bold text-white max-w-[200px] truncate" title={p.name}>{p.name}</div>
                              {p.product_source === 'tiktok' && (
                                <span className="mt-0.5 inline-block text-[8px] bg-black text-white px-1 py-0.2 rounded font-semibold border border-white/10">TikTok Shop</span>
                              )}
                            </td>
                            <td className="py-3.5 font-mono text-[10px]">
                              <div>SKU: {p.sku || '-'}</div>
                              <div className="text-gray-500">BC: {p.barcode || '-'}</div>
                            </td>
                            <td className="py-3.5 text-gray-400">
                              {p.category?.name || '-'}
                            </td>
                            <td className="py-3.5 font-semibold text-indigo-400">
                              <div>{p.tenant?.name || 'Toko Tanpa Nama'}</div>
                              <div className="text-[10px] text-gray-500 font-mono mt-0.5">{p.tenant?.slug}</div>
                            </td>
                            <td className="py-3.5 font-medium text-gray-400">
                              Rp {new Intl.NumberFormat('id-ID').format(p.base_price || 0)}
                            </td>
                            <td className="py-3.5 font-bold text-emerald-400">
                              Rp {new Intl.NumberFormat('id-ID').format(p.sell_price || 0)}
                            </td>
                            <td className="py-3.5">
                              <span className={`px-2 py-0.5 text-[9px] font-bold rounded-lg border ${p.is_active ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20'}`}>
                                {p.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {productsTotalPages > 1 && (
                    <div className="flex justify-center items-center gap-2 pt-4">
                      <button
                        onClick={() => fetchProducts(productsCurrentPage - 1, productsSearchQuery)}
                        disabled={productsCurrentPage === 1}
                        className="px-3 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-semibold rounded-lg text-white"
                      >
                        Prev
                      </button>
                      <span className="text-xs text-gray-400">Halaman {productsCurrentPage} dari {productsTotalPages}</span>
                      <button
                        onClick={() => fetchProducts(productsCurrentPage + 1, productsSearchQuery)}
                        disabled={productsCurrentPage === productsTotalPages}
                        className="px-3 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-semibold rounded-lg text-white"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Tidak ada produk merchant yang ditemukan.
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Plan Create/Edit Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#0b0f19] border border-white/10 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl transition-all duration-300">
            {/* Modal Header */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-white/5">
              <h3 className="text-white font-extrabold text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-indigo-400" />
                {editingPlan ? 'Edit Paket Langganan Standalone' : 'Tambah Paket Langganan Baru'}
              </h3>
              <button 
                onClick={() => setShowPlanModal(false)}
                className="text-gray-400 hover:text-white transition-all text-xs font-semibold"
              >
                Tutup
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleSavePlan} className="p-6 space-y-6 text-xs text-left max-h-[70vh] overflow-y-auto">
              
              {/* Row 1: Name and Slug */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Nama Paket</label>
                  <input 
                    type="text" 
                    value={planForm.name} 
                    onChange={e => {
                      const name = e.target.value;
                      const slug = name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').trim();
                      setPlanForm({ ...planForm, name, slug });
                    }}
                    placeholder="Contoh: Paket Premium Merchant"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Slug (Format URL)</label>
                  <input 
                    type="text" 
                    value={planForm.slug} 
                    onChange={e => setPlanForm({ ...planForm, slug: e.target.value })}
                    placeholder="premium-merchant"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-mono"
                    required
                  />
                </div>
              </div>

              {/* Row 2: Pricing */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Harga Bulanan (Rp)</label>
                  <input 
                    type="number" 
                    value={planForm.price_monthly} 
                    onChange={e => setPlanForm({ ...planForm, price_monthly: parseFloat(e.target.value) || 0 })}
                    placeholder="Contoh: 50000"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-bold"
                    required
                    min="0"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Harga Tahunan (Rp)</label>
                  <input 
                    type="number" 
                    value={planForm.price_yearly} 
                    onChange={e => setPlanForm({ ...planForm, price_yearly: parseFloat(e.target.value) || 0 })}
                    placeholder="Contoh: 500000"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-bold"
                    required
                    min="0"
                  />
                </div>
              </div>

              {/* Row 3: Limits */}
              <div className="bg-white/5 border border-white/5 p-4 rounded-2xl space-y-4">
                <h4 className="text-indigo-400 font-bold border-b border-white/5 pb-1">⚙️ Limitasi Kuota Fitur</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-gray-400 font-bold">Max Cabang / Outlet</label>
                    <input 
                      type="number" 
                      value={planForm.max_branches} 
                      onChange={e => setPlanForm({ ...planForm, max_branches: parseInt(e.target.value) || 1 })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white"
                      required
                      min="1"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-gray-400 font-bold">Max Master Produk</label>
                    <input 
                      type="number" 
                      value={planForm.max_products} 
                      onChange={e => setPlanForm({ ...planForm, max_products: parseInt(e.target.value) || 100 })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white"
                      required
                      min="1"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: Feature Flags */}
              <div className="bg-emerald-500/5 border border-emerald-500/10 p-4 rounded-2xl space-y-3">
                <h4 className="text-emerald-400 font-bold border-b border-white/5 pb-1">🔌 Modul & Integrasi E-Commerce Aktif</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={planForm.has_tiktok_shop} 
                      onChange={e => setPlanForm({ ...planForm, has_tiktok_shop: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Integrasi TikTok Shop</span>
                  </label>
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={planForm.has_payment_gateway} 
                      onChange={e => setPlanForm({ ...planForm, has_payment_gateway: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Gateway Pembayaran (Duitku)</span>
                  </label>
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={planForm.has_shipping_rates} 
                      onChange={e => setPlanForm({ ...planForm, has_shipping_rates: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Tarif Ongkir Otomatis</span>
                  </label>
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={planForm.has_wa_notification} 
                      onChange={e => setPlanForm({ ...planForm, has_wa_notification: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Notifikasi WhatsApp</span>
                  </label>
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={planForm.has_custom_domain} 
                      onChange={e => setPlanForm({ ...planForm, has_custom_domain: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Custom Domain Pribadi</span>
                  </label>
                </div>
              </div>

              {/* Row 5: Trial Config */}
              <div className="bg-amber-500/5 border border-amber-500/10 p-4 rounded-2xl space-y-4">
                <h4 className="text-amber-400 font-bold border-b border-white/5 pb-1">🎁 Konfigurasi Masa Trial</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={planForm.has_trial} 
                      onChange={e => setPlanForm({ ...planForm, has_trial: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Berikan Trial Gratis untuk Pendaftaran Baru?</span>
                  </label>
                  {planForm.has_trial && (
                    <div className="space-y-1.5">
                      <label className="block text-gray-400 font-bold">Durasi Trial (Hari)</label>
                      <input 
                        type="number" 
                        value={planForm.trial_days} 
                        onChange={e => setPlanForm({ ...planForm, trial_days: parseInt(e.target.value) || 0 })}
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white"
                        required
                        min="1"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Description and Features list */}
              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Deskripsi Singkat Paket</label>
                <input 
                  type="text" 
                  value={planForm.description} 
                  onChange={e => setPlanForm({ ...planForm, description: e.target.value })}
                  placeholder="Deskripsi singkat mengenai target paket..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none text-white font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Bullet Features List (Satu per Baris)</label>
                <textarea 
                  value={planForm.features} 
                  onChange={e => setPlanForm({ ...planForm, features: e.target.value })}
                  placeholder="Contoh:&#10;Katalog & Varian Tanpa Batas&#10;Sertifikat SSL Standard&#10;Dukungan API Kecepatan Tinggi"
                  rows="4"
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                />
              </div>

              {/* Status and Sort Order */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Urutan Tampilan</label>
                  <input 
                    type="number" 
                    value={planForm.sort_order} 
                    onChange={e => setPlanForm({ ...planForm, sort_order: parseInt(e.target.value) || 1 })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none text-white font-medium"
                    required
                    min="1"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Status Aktif</label>
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer pt-2">
                    <input 
                      type="checkbox" 
                      checked={planForm.is_active} 
                      onChange={e => setPlanForm({ ...planForm, is_active: e.target.checked })}
                      className="rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 cursor-pointer"
                    />
                    <span>Aktif di Landing Page</span>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-white/5 bg-white/5 -mx-6 -mb-6 p-4">
                <button 
                  type="button" 
                  onClick={() => setShowPlanModal(false)}
                  className="px-5 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  disabled={actionLoading}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold rounded-xl transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  Simpan Paket
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* 1. Modal Edit User (Profile & Password Change) */}
      {showUserModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#0b0f19] border border-white/10 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl transition-all duration-300">
            <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-white/5">
              <h3 className="text-white font-extrabold text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" />
                Ubah Profil & Password Merchant
              </h3>
              <button 
                type="button"
                onClick={() => setShowUserModal(false)}
                className="text-gray-400 hover:text-white transition-all text-xs font-semibold"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4 text-xs text-left">
              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Nama Pemilik Toko</label>
                <input 
                  type="text" 
                  value={userForm.name}
                  onChange={e => setUserForm({...userForm, name: e.target.value})}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Email User</label>
                  <input 
                    type="email" 
                    value={userForm.email}
                    onChange={e => setUserForm({...userForm, email: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Nomor WhatsApp</label>
                  <input 
                    type="text" 
                    value={userForm.phone}
                    onChange={e => setUserForm({...userForm, phone: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Ubah Password Baru (Kosongkan jika tidak ingin diubah)</label>
                <input 
                  type="password" 
                  value={userForm.password}
                  onChange={e => setUserForm({...userForm, password: e.target.value})}
                  placeholder="••••••••"
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Status Keaktifan User</label>
                <select 
                  value={userForm.status}
                  onChange={e => setUserForm({...userForm, status: e.target.value})}
                  className="w-full bg-[#0d111c] border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                >
                  <option value="active">Active / Aktif</option>
                  <option value="inactive">Inactive / Nonaktif</option>
                </select>
              </div>

              <div className="border-t border-white/5 pt-3 my-2 space-y-4">
                <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Informasi Toko / Tenant</h4>
                
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Nama Toko (E-Commerce)</label>
                  <input 
                    type="text" 
                    value={userForm.tenant_name}
                    onChange={e => setUserForm({...userForm, tenant_name: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Status Toko</label>
                  <select 
                    value={userForm.tenant_status}
                    onChange={e => setUserForm({...userForm, tenant_status: e.target.value})}
                    className="w-full bg-[#0d111c] border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                  >
                    <option value="active">Active / Aktif</option>
                    <option value="inactive">Inactive / Nonaktif</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-white/5 bg-white/5 -mx-6 -mb-6 p-4">
                <button 
                  type="button" 
                  onClick={() => setShowUserModal(false)}
                  className="px-5 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  disabled={actionLoading}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold rounded-xl transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  Simpan Perubahan
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* 2. Modal Edit User Subscription */}
      {showUserSubscriptionModal && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#0b0f19] border border-white/10 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl transition-all duration-300">
            <div className="flex justify-between items-center px-6 py-4 border-b border-white/5 bg-white/5">
              <h3 className="text-white font-extrabold text-sm flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-indigo-400" />
                Kelola Detail Langganan Modul - {selectedUser.tenant?.name}
              </h3>
              <button 
                type="button"
                onClick={() => setShowUserSubscriptionModal(false)}
                className="text-gray-400 hover:text-white transition-all text-xs font-semibold"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleSaveUserSubscription} className="p-6 space-y-4 text-xs text-left">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Status Modul Langganan</label>
                  <select 
                    value={userSubscriptionForm.status}
                    onChange={e => setUserSubscriptionForm({...userSubscriptionForm, status: e.target.value})}
                    className="w-full bg-[#0d111c] border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                  >
                    <option value="active">Active / Aktif</option>
                    <option value="pending">Pending / Menunggu Approval</option>
                    <option value="expired">Expired / Kadaluarsa</option>
                    <option value="inactive">Inactive / Nonaktif</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-gray-400 font-bold">Siklus Penagihan</label>
                  <select 
                    value={userSubscriptionForm.billing_cycle}
                    onChange={e => setUserSubscriptionForm({...userSubscriptionForm, billing_cycle: e.target.value})}
                    className="w-full bg-[#0d111c] border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                  >
                    <option value="monthly">Monthly / Bulanan</option>
                    <option value="yearly">Yearly / Tahunan</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Tanggal Kadaluarsa (Kosongkan untuk Selamanya)</label>
                <input 
                  type="date" 
                  value={userSubscriptionForm.expires_at}
                  onChange={e => setUserSubscriptionForm({...userSubscriptionForm, expires_at: e.target.value})}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-gray-400 font-bold">Nominal Biaya Sewa (Rp)</label>
                <input 
                  type="number" 
                  value={userSubscriptionForm.amount}
                  onChange={e => setUserSubscriptionForm({...userSubscriptionForm, amount: parseFloat(e.target.value) || 0})}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 px-4 focus:outline-none focus:border-indigo-500/50 text-white font-bold"
                  required
                  min="0"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-white/5 bg-white/5 -mx-6 -mb-6 p-4">
                <button 
                  type="button" 
                  onClick={() => setShowUserSubscriptionModal(false)}
                  className="px-5 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-bold rounded-xl transition-all"
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  disabled={actionLoading}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold rounded-xl transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  Simpan Langganan
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default SuperAdminDashboard;
