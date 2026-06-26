import React, { useState, useEffect } from 'react';
import { 
  Settings, RefreshCw, BarChart3, Globe, Save, ShoppingCart, 
  TrendingUp, Award, Smartphone, Terminal, HelpCircle, Check, AlertCircle,
  Link, Link2, Unlink, LogIn, Download, Import, CheckCircle, Sun, Moon,
  Menu, LogOut, X, Plus, Edit, Trash2, Tag, Database, LayoutTemplate, Truck,
  Plug, Eye, EyeOff, Wifi, WifiOff, CreditCard, MessageCircle, Shield, ExternalLink, Palette, Zap
} from 'lucide-react';
import axios from 'axios';
import StoreBuilder from './builder/StoreBuilder';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

function Dashboard() {
  const [theme, setTheme] = useState(localStorage.getItem('inmarketplace_theme') || 'light');

  useEffect(() => {
    localStorage.setItem('inmarketplace_theme', theme);
    if (theme === 'dark') {
      document.body.classList.remove('theme-light');
    } else {
      document.body.classList.add('theme-light');
    }
  }, [theme]);

  const [activeMenu, setActiveMenu] = useState(localStorage.getItem('inmarketplace_active_menu') || 'products');

  // Integration settings state
  const [integrations, setIntegrations] = useState({ whatsapp: {}, duitku: {}, tiktok: {} });
  const [loadingIntegrations, setLoadingIntegrations] = useState(false);
  const [savingIntegration, setSavingIntegration] = useState({ whatsapp: false, duitku: false });
  const [integrationMsg, setIntegrationMsg] = useState({ whatsapp: null, duitku: null, tiktok: null });
  const [showDuitkuKey, setShowDuitkuKey] = useState(false);
  const [showWaKey, setShowWaKey] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
  const [testWaPhone, setTestWaPhone] = useState('');

  const [waForm, setWaForm] = useState({ enabled: false, sender_name: '' });
  const [duitkuForm, setDuitkuForm] = useState({ enabled: false, merchant_code: '', api_key: '', sandbox: true });



  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const [tenantSlug, setTenantSlug] = useState('toko-demo-utama');
  const [stats, setStats] = useState({
    total_orders: 0,
    completed_orders: 0,
    revenue: 0,
  });
  const [tiktokStats, setTiktokStats] = useState({
    total_orders: 0,
    completed_orders: 0,
    processing_orders: 0,
    pending_orders: 0,
    revenue: 0
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentTiktokOrders, setRecentTiktokOrders] = useState([]);
  
  // Manual Tracking Update states
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState(null);
  const [newTrackingStatus, setNewTrackingStatus] = useState('pending');
  const [newTrackingNote, setNewTrackingNote] = useState('');
  const [isUpdatingTracking, setIsUpdatingTracking] = useState(false);

  const handleUpdateTracking = (e) => {
    if (e) e.preventDefault();
    if (!selectedOrderForTracking) return;

    setIsUpdatingTracking(true);
    axios.post(`http://localhost:8001/api/admin/orders/${selectedOrderForTracking.id}/tracking?tenant=${tenantSlug}`, {
      tracking_status: newTrackingStatus,
      note: newTrackingNote
    })
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', `Berhasil memperbarui status tracking untuk TRX ${selectedOrderForTracking.transaction_code} menjadi [${newTrackingStatus.toUpperCase()}]`);
        alert('Status tracking berhasil diperbarui!');
        // Reload recent orders
        axios.get(`http://localhost:8001/api/admin/stats?tenant=${tenantSlug}`)
          .then(statsRes => {
            if (statsRes.data.success) {
              setStats(statsRes.data.stats);
              setRecentOrders(statsRes.data.recent_orders || []);
            }
          });
        setSelectedOrderForTracking(null);
      }
      setIsUpdatingTracking(false);
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', 'Gagal memperbarui tracking: ' + (err.response?.data?.message || err.message));
      alert('Gagal memperbarui tracking: ' + (err.response?.data?.message || err.message));
      setIsUpdatingTracking(false);
    });
  };

  // Customizer Branding states
  const [branding, setBranding] = useState({
    theme_color: '#6366f1',
    theme_style: 'custom_builder',
    hero_title: '',
    hero_subtitle: '',
    phone: '',
    address: '',
    bank_name: '',
    bank_account_number: '',
    bank_account_name: '',
  });

  // TikTok Integration states
  const [tiktokIntegration, setTiktokIntegration] = useState(null);
  const [shopIdInput, setShopIdInput] = useState('');
  const [shopCipherInput, setShopCipherInput] = useState('');
  const [shopNameInput, setShopNameInput] = useState('');
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);

  // TikTok Products Pulling states
  const [tiktokProducts, setTiktokProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [importedSkus, setImportedSkus] = useState([]);
  const [importingSku, setImportingSku] = useState(null);

  // Logs terminal console logger
  const [terminalLogs, setTerminalLogs] = useState([
    { type: 'info', msg: 'System initialized. Ready for marketplace synchronization.' }
  ]);

  // General loading states
  const [loading, setLoading] = useState(true);
  const [savingBranding, setSavingBranding] = useState(false);
  const [syncing, setSyncing] = useState({ tiktok: false, shopee: false, tokopedia: false, inkasir: false });
  const [syncingOrders, setSyncingOrders] = useState(false);
  const [syncingSingle, setSyncingSingle] = useState(null);
  const [syncingAllStock, setSyncingAllStock] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Profile & Store settings states
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profilePassword, setProfilePassword] = useState('');
  const [profilePasswordConfirmation, setProfilePasswordConfirmation] = useState('');
  
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [storeLogoFile, setStoreLogoFile] = useState(null);
  const [storeLogoPreview, setStoreLogoPreview] = useState(null);
  
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('');
  const [profileErrorMsg, setProfileErrorMsg] = useState('');
  const [hasInkasirAccount, setHasInkasirAccount] = useState(false);

  // Omnichannel states for local products and categories
  const [localProducts, setLocalProducts] = useState([]);
  const [localCategories, setLocalCategories] = useState([]);
  const [isIntegrated, setIsIntegrated] = useState(false);
  const [loadingLocalProducts, setLoadingLocalProducts] = useState(false);
  
  // Tabs in Products page
  const [productTab, setProductTab] = useState('local'); // 'local' or 'tiktok'
  
  // Product Modal/Form states
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    description: '',
    image: '',
    base_price: '',
    sell_price: '',
    stock: '',
    category_id: '',
    track_stock: true
  });
  
  // Category Modal/Form states
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    description: ''
  });

  useEffect(() => {
    localStorage.setItem('inmarketplace_active_menu', activeMenu);
  }, [activeMenu]);

  useEffect(() => {
    let interval = null;
    if (activeMenu === 'integrations' && integrations.whatsapp?.status !== 'connected') {
      interval = setInterval(() => {
        axios.get(`http://localhost:8001/api/admin/integrations?tenant=${tenantSlug}`)
          .then(res => {
            if (res.data.success) {
              setIntegrations({
                whatsapp: res.data.whatsapp || {},
                duitku: res.data.duitku || {},
                tiktok: res.data.tiktok || {}
              });
            }
          })
          .catch(err => console.error('Silent Wa status poll failed: ', err));
      }, 5000); // Poll every 5 seconds for fast QR updates
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeMenu, integrations.whatsapp?.status, tenantSlug]);

  // Parse tenant query param & check callback redirect status
  useEffect(() => {
    // Parse query params from search first, and fallback/merge with hash query params
    let searchString = window.location.search;
    if (!searchString && window.location.hash.includes('?')) {
      searchString = window.location.hash.substring(window.location.hash.indexOf('?'));
    }
    const urlParams = new URLSearchParams(searchString);

    // Get active token (either from URL parameter or localStorage)
    const urlToken = urlParams.get('token');
    let activeToken = urlToken || localStorage.getItem('inmarketplace_token');
    if (urlToken) {
      localStorage.setItem('inmarketplace_token', urlToken);
    }

    if (activeToken) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${activeToken}`;
    } else {
      // Standalone user without session: redirect to login
      window.location.hash = '#/login';
      return;
    }

    // Check if we detected authorization code redirect directly from TikTok
    const code = urlParams.get('code');
    const state = urlParams.get('state');
    if (code && state) {
      logToTerminal('info', 'Mendeteksi code OAuth dari TikTok. Mengalihkan ke backend untuk token exchange...');
      window.location.href = `http://localhost:8001/api/callback/tiktok?code=${code}&state=${state}`;
      return;
    }

    const slug = urlParams.get('tenant') || urlParams.get('state') || 'toko-demo-utama';
    setTenantSlug(slug);

    const authStatus = urlParams.get('tiktok_auth');
    if (authStatus === 'success') {
      const warning = urlParams.get('warning');
      if (warning === 'scope_restriction') {
        logToTerminal('warning', 'Otorisasi TikTok Shop berhasil terhubung via OAuth, tetapi pengambilan info toko otomatis (GET shops) ditolak/dibatasi scope. Harap konfigurasi detail Shop ID dan Shop Cipher Anda secara manual di bawah.');
      } else {
        logToTerminal('success', 'Otorisasi TikTok Shop berhasil terhubung via OAuth!');
      }
    } else if (authStatus === 'error') {
      logToTerminal('error', 'Otorisasi TikTok Shop gagal: ' + urlParams.get('message'));
    }

    // Fetch dashboard statistics & branding details
    axios.get(`http://localhost:8001/api/admin/stats?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          setStats(res.data.stats);
          setRecentOrders(res.data.recent_orders || []);
          if (res.data.tiktok_stats) {
            setTiktokStats(res.data.tiktok_stats);
          }
          if (res.data.recent_tiktok_orders) {
            setRecentTiktokOrders(res.data.recent_tiktok_orders);
          }
        }
      })
      .catch(err => {
        console.error(err);
        logToTerminal('error', 'Gagal memuat statistik penjualan. Pastikan backend aktif.');
      });

    axios.get(`http://localhost:8001/api/store-info?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          setBranding(res.data.branding);
          setTiktokIntegration(res.data.tenant.tiktok_integration);
          setHasInkasirAccount(res.data.tenant.has_inkasir_account || false);
          if (res.data.tenant.tiktok_integration) {
            logToTerminal('info', `Toko terhubung ke TikTok Shop: ${res.data.tenant.tiktok_integration.shop_name}`);
            setShopIdInput(res.data.tenant.tiktok_integration.shop_id || '');
            setShopCipherInput(res.data.tenant.tiktok_integration.shop_cipher || '');
            setShopNameInput(res.data.tenant.tiktok_integration.shop_name || '');
            if (res.data.tenant.tiktok_integration.connected) {
              handleFetchTikTokProducts(slug);
            }
          }
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });

    // Fetch profile details
    axios.get(`http://localhost:8001/api/auth/me`)
      .then(res => {
        if (res.data.success) {
          setProfileName(res.data.user.name || '');
          setProfileEmail(res.data.user.email || '');
          if (res.data.tenant) {
            setStoreName(res.data.tenant.name || '');
            setStoreAddress(res.data.tenant.address || '');
            setStorePhone(res.data.tenant.phone || '');
            if (res.data.tenant.logo_url) {
              setStoreLogoPreview(res.data.tenant.logo_url);
            }
          }
        }
      })
      .catch(err => {
        console.error('Gagal mengambil data profil:', err);
      });

    fetchLocalProducts(slug);
    fetchLocalCategories(slug);
    fetchIntegrations(slug);
  }, []);

  const fetchIntegrations = (slug = tenantSlug) => {
    setLoadingIntegrations(true);
    axios.get(`http://localhost:8001/api/admin/integrations?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          const data = res.data;
          setIntegrations({ whatsapp: data.whatsapp || {}, duitku: data.duitku || {}, tiktok: data.tiktok || {} });
          setWaForm({
            enabled: data.whatsapp?.enabled || false,
            sender_name: data.whatsapp?.sender_name || '',
          });
          setDuitkuForm({
            enabled: data.duitku?.enabled || false,
            merchant_code: data.duitku?.merchant_code || '',
            api_key: '',  // Never pre-fill masked keys
            sandbox: data.duitku?.sandbox !== false,
          });
        }
        setLoadingIntegrations(false);
      })
      .catch(err => {
        console.error('Gagal memuat integrasi:', err);
        setLoadingIntegrations(false);
      });
  };

  const fetchLocalProducts = (slug = tenantSlug) => {
    setLoadingLocalProducts(true);
    axios.get(`http://localhost:8001/api/admin/products?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          setLocalProducts(res.data.products || []);
          setIsIntegrated(res.data.is_integrated || false);
        }
        setLoadingLocalProducts(false);
      })
      .catch(err => {
        console.error(err);
        setLoadingLocalProducts(false);
      });
  };

  const fetchLocalCategories = (slug = tenantSlug) => {
    axios.get(`http://localhost:8001/api/admin/categories?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          setLocalCategories(res.data.categories || []);
          setIsIntegrated(res.data.is_integrated || false);
        }
      })
      .catch(err => {
        console.error(err);
      });
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    const slug = tenantSlug;
    const url = editingProduct 
      ? `http://localhost:8001/api/admin/products/${editingProduct.id}?tenant=${slug}`
      : `http://localhost:8001/api/admin/products?tenant=${slug}`;
      
    const method = editingProduct ? 'put' : 'post';
    
    axios[method](url, {
      ...productForm,
      base_price: parseFloat(productForm.base_price),
      sell_price: parseFloat(productForm.sell_price),
      stock: parseFloat(productForm.stock || 0),
      category_id: productForm.category_id ? parseInt(productForm.category_id) : null
    })
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        fetchLocalProducts(slug);
        setShowProductModal(false);
        setEditingProduct(null);
      }
    })
    .catch(err => {
      console.error(err);
      alert('Gagal menyimpan produk: ' + (err.response?.data?.message || err.message));
    });
  };

  const handleDeleteProduct = (id) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus produk ini?')) return;
    const slug = tenantSlug;
    axios.delete(`http://localhost:8001/api/admin/products/${id}?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          logToTerminal('success', res.data.message);
          fetchLocalProducts(slug);
        }
      })
      .catch(err => {
        console.error(err);
        alert('Gagal menghapus produk: ' + (err.response?.data?.message || err.message));
      });
  };

  const handleSaveCategory = (e) => {
    e.preventDefault();
    const slug = tenantSlug;
    const url = editingCategory 
      ? `http://localhost:8001/api/admin/categories/${editingCategory.id}?tenant=${slug}`
      : `http://localhost:8001/api/admin/categories?tenant=${slug}`;
      
    const method = editingCategory ? 'put' : 'post';
    
    axios[method](url, categoryForm)
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        fetchLocalCategories(slug);
        setShowCategoryModal(false);
        setEditingCategory(null);
      }
    })
    .catch(err => {
      console.error(err);
      alert('Gagal menyimpan kategori: ' + (err.response?.data?.message || err.message));
    });
  };

  const handleDeleteCategory = (id) => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus kategori ini?')) return;
    const slug = tenantSlug;
    axios.delete(`http://localhost:8001/api/admin/categories/${id}?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          logToTerminal('success', res.data.message);
          fetchLocalCategories(slug);
        }
      })
      .catch(err => {
        console.error(err);
        alert('Gagal menghapus kategori: ' + (err.response?.data?.message || err.message));
      });
  };

  // Terminal log helper
  const logToTerminal = (type, msg) => {
    setTerminalLogs(prev => [...prev, { type, msg, time: new Date().toLocaleTimeString() }]);
  };

  const clearTerminal = () => {
    setTerminalLogs([]);
  };

  // Sync handler (Tokopedia, Shopee, TikTok Shop)
  const triggerSync = (channel) => {
    if (channel === 'tiktok' && (!tiktokIntegration || !tiktokIntegration.connected)) {
      logToTerminal('warning', 'Harap hubungkan akun TikTok Seller Anda terlebih dahulu.');
      alert('TikTok Shop belum terhubung! Silakan hubungkan akun seller Anda.');
      return;
    }

    setSyncing(prev => ({ ...prev, [channel]: true }));
    logToTerminal('info', `Menginisiasi sinkronisasi stok ke ${channel.toUpperCase()}...`);

    axios.post(`http://localhost:8001/api/sync-marketplace?tenant=${tenantSlug}`, {
      channel: channel
    })
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        
        if (res.data.debug) {
          const debug = res.data.debug;
          logToTerminal('debug', `[Signature Calc] Path: ${debug.api_path}`);
          logToTerminal('debug', `[Signature Calc] Base String: ${debug.constructed_base_string}`);
          logToTerminal('debug', `[Signature Calc] Generated HMAC-SHA256: ${debug.signature}`);
          logToTerminal('debug', `[HTTP Request] Target: ${debug.full_target_url}`);
          
          if (debug.error) {
            logToTerminal('warning', `[TikTok API] Warning: ${debug.error}`);
          }
        }

        if (res.data.api_response) {
          logToTerminal('debug', `[API Response] ${JSON.stringify(res.data.api_response)}`);
        }
      }
      setSyncing(prev => ({ ...prev, [channel]: false }));
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', `Gagal sinkronisasi ${channel.toUpperCase()}: ${err.message}`);
      setSyncing(prev => ({ ...prev, [channel]: false }));
    });
  };

  // Pull & sync TikTok Shop orders down to local POS database
  const triggerSyncOrders = () => {
    if (!tiktokIntegration || !tiktokIntegration.connected) {
      logToTerminal('warning', 'Harap hubungkan akun TikTok Seller Anda terlebih dahulu.');
      alert('TikTok Shop belum terhubung! Silakan hubungkan akun seller Anda.');
      return;
    }

    setSyncingOrders(true);
    logToTerminal('info', 'Menginisiasi penarikan pesanan baru dari TikTok Shop...');

    axios.post(`http://localhost:8001/api/tiktok/sync-orders?tenant=${tenantSlug}`)
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        if (res.data.orders_imported_count > 0) {
          logToTerminal('success', `Berhasil mengimpor ${res.data.orders_imported_count} pesanan ke database Kasir.`);
          // Reload page stats
          axios.get(`http://localhost:8001/api/admin/stats?tenant=${tenantSlug}`)
            .then(statsRes => {
              if (statsRes.data.success) {
                setStats(statsRes.data.stats);
                setRecentOrders(statsRes.data.recent_orders || []);
                if (statsRes.data.tiktok_stats) {
                  setTiktokStats(statsRes.data.tiktok_stats);
                }
                if (statsRes.data.recent_tiktok_orders) {
                  setRecentTiktokOrders(statsRes.data.recent_tiktok_orders);
                }
              }
            });
        }
      }
      setSyncingOrders(false);
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', 'Gagal menarik pesanan TikTok: ' + (err.response?.data?.message || err.message));
      setSyncingOrders(false);
    });
  };

  // Pull & sync products from InKasir to local storefront database
  const triggerSyncFromInKasir = () => {
    setSyncing(prev => ({ ...prev, inkasir: true }));
    logToTerminal('info', 'Menginisiasi sinkronisasi produk dari InKasir POS backend...');

    axios.post(`http://localhost:8001/api/admin/sync-from-inkasir?tenant=${tenantSlug}`)
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        logToTerminal('success', `Berhasil menyinkronkan ${res.data.synced_count} produk dari database Kasir.`);
        // Reload products and categories lists
        fetchLocalProducts(tenantSlug);
        fetchLocalCategories(tenantSlug);
        alert(res.data.message);
      } else {
        logToTerminal('error', 'Gagal memproses sinkronisasi: ' + res.data.message);
        alert('Gagal sinkronisasi: ' + res.data.message);
      }
      setSyncing(prev => ({ ...prev, inkasir: false }));
    })
    .catch(err => {
      console.error(err);
      const errMsg = err.response?.data?.message || err.message;
      logToTerminal('error', 'Gagal sinkronisasi dari InKasir: ' + errMsg);
      alert('Gagal sinkronisasi dari InKasir: ' + errMsg);
      setSyncing(prev => ({ ...prev, inkasir: false }));
    });
  };

  // Connect TikTok via OAuth (Production redirection)
  const handleConnectTikTokOAuth = () => {
    const appKey = '6kcjuviq72cb9';
    const authUrl = `https://services.tiktokshop.com/open/authorize?app_key=${appKey}&state=${tenantSlug}`;
    
    logToTerminal('info', 'Mengarahkan ke Halaman Login Otorisasi TikTok Seller Center...');
    window.location.href = authUrl;
  };

  // Update TikTok settings manually
  const handleUpdateTikTokSettings = (e) => {
    e.preventDefault();
    if (!shopIdInput || !shopCipherInput) {
      alert('Shop ID dan Shop Cipher wajib diisi!');
      return;
    }
    setIsUpdatingSettings(true);
    logToTerminal('info', 'Memperbarui konfigurasi TikTok Shop...');

    axios.post(`http://localhost:8001/api/tiktok/update-settings?tenant=${tenantSlug}`, {
      shop_id: shopIdInput,
      shop_cipher: shopCipherInput,
      shop_name: shopNameInput
    })
      .then(res => {
        setIsUpdatingSettings(false);
        if (res.data.success) {
          setTiktokIntegration(res.data.tiktok_integration);
          logToTerminal('success', 'Detail TikTok Shop berhasil diperbarui secara manual.');
          setShowManualForm(false);
        }
      })
      .catch(err => {
        setIsUpdatingSettings(false);
        logToTerminal('error', 'Gagal memperbarui detail TikTok Shop: ' + (err.response?.data?.message || err.message));
      });
  };

  // Mock connection disabled

  // Disconnect TikTok
  const handleDisconnectTikTok = () => {
    if (!window.confirm('Apakah Anda yakin ingin memutuskan hubungan dengan TikTok Seller Center?')) return;

    logToTerminal('info', 'Memutuskan hubungan TikTok Shop...');
    
    axios.post(`http://localhost:8001/api/tiktok/disconnect?tenant=${tenantSlug}`)
    .then(res => {
      if (res.data.success) {
        setTiktokIntegration(null);
        setTiktokProducts([]);
        logToTerminal('success', 'Hubungan dengan TikTok Shop berhasil diputuskan.');
      }
    })
    .catch(err => {
      logToTerminal('error', 'Gagal memutuskan hubungan: ' + err.message);
    });
  };

  // Pull Products from TikTok Shop
  const handleFetchTikTokProducts = (slug = tenantSlug) => {
    setLoadingProducts(true);
    logToTerminal('info', 'Menarik daftar produk dari TikTok Seller Center...');

    axios.post(`http://localhost:8001/api/tiktok/fetch-products?tenant=${slug}`)
      .then(res => {
        if (res.data.success) {
          setTiktokProducts(res.data.products || []);
          setImportedSkus(res.data.imported_skus || []);
          logToTerminal('success', `Berhasil menarik ${res.data.products?.length || 0} produk dari TikTok Shop.`);
          
          if (res.data.debug) {
            const debug = res.data.debug;
            logToTerminal('debug', `[Fetch Calc] Path: ${debug.api_path}`);
            logToTerminal('debug', `[Fetch Calc] Generated Signature: ${debug.signature}`);
          }
        }
        setLoadingProducts(false);
      })
      .catch(err => {
        console.error(err);
        logToTerminal('error', 'Gagal menarik produk dari TikTok: ' + (err.response?.data?.message || err.message));
        setLoadingProducts(false);
      });
  };

  // Import Product from TikTok into Kasir POS database
  const handleImportProduct = (prod) => {
    const sku = prod.skus?.[0]?.seller_sku || prod.skus?.[0]?.id || `SKU-${prod.id}`;
    const price = prod.skus?.[0]?.price?.tax_exclusive_price || 0;
    const stock = prod.skus?.[0]?.stock || 0;
    
    setImportingSku(sku);
    logToTerminal('info', `Mengimport produk '${prod.name}' ke ${hasInkasirAccount ? 'Kasir POS & Katalog Web' : 'Katalog Web Storefront'}...`);

    axios.post(`http://localhost:8001/api/tiktok/import-product?tenant=${tenantSlug}`, {
      name: prod.name,
      price: parseFloat(price),
      sku: sku,
      barcode: sku, // Use local SKU as barcode
      tiktok_product_id: prod.id,
      tiktok_sku_id: prod.skus?.[0]?.id || '',
      stock: parseFloat(stock),
      warehouse_id: prod.skus?.[0]?.warehouse_id || ''
    })
    .then(res => {
      if (res.data.success) {
        setImportedSkus(prev => [...prev, sku]);
        logToTerminal('success', res.data.message);
      }
      setImportingSku(null);
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', 'Gagal mengimport produk: ' + (err.response?.data?.message || err.message));
      setImportingSku(null);
    });
  };

  // Sync stock for a single product from TikTok Shop to POS
  const handleSyncSingleProduct = (prod) => {
    setSyncingSingle(prod.id);
    logToTerminal('info', `Menyelaraskan stok produk '${prod.name}' dari TikTok Shop ke ${hasInkasirAccount ? 'POS & Web' : 'Katalog Web'}...`);

    axios.post(`http://localhost:8001/api/tiktok/pull-stock?tenant=${tenantSlug}`, {
      tiktok_product_id: prod.id
    })
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        if (res.data.logs && res.data.logs.length > 0) {
          res.data.logs.forEach(msg => logToTerminal('info', msg));
        }
      }
      setSyncingSingle(null);
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', 'Gagal menyelaraskan stok: ' + (err.response?.data?.message || err.message));
      setSyncingSingle(null);
    });
  };

  // Sync stock for all products from TikTok Shop to POS
  const handlePullStockAll = () => {
    setSyncingAllStock(true);
    logToTerminal('info', `Menyelaraskan seluruh stok produk aktif dari TikTok Shop ke ${hasInkasirAccount ? 'Kasir POS' : 'Katalog Web'}...`);

    axios.post(`http://localhost:8001/api/tiktok/pull-stock?tenant=${tenantSlug}`)
    .then(res => {
      if (res.data.success) {
        logToTerminal('success', res.data.message);
        if (res.data.logs && res.data.logs.length > 0) {
          res.data.logs.forEach(msg => logToTerminal('info', msg));
        }
      }
      setSyncingAllStock(false);
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', 'Gagal menyelaraskan stok massal: ' + (err.response?.data?.message || err.message));
      setSyncingAllStock(false);
    });
  };

  // Save branding settings
  const handleSaveBranding = (e) => {
    e.preventDefault();
    setSavingBranding(true);
    setSaveSuccess(false);

    const endpoint = `http://localhost:8001/api/admin/inmarketplace/save-settings?tenant=${tenantSlug}`;

    axios.post(endpoint, {
      inmarketplace: branding
    })
    .then(res => {
      setSavingBranding(false);
      setSaveSuccess(true);
      logToTerminal('success', 'Tema & Branding toko berhasil disimpan.');
      setTimeout(() => setSaveSuccess(false), 3000);
    })
    .catch(err => {
      console.error(err);
      logToTerminal('error', 'Gagal menyimpan tema & branding: ' + (err.response?.data?.message || err.message));
      setSavingBranding(false);
      setTimeout(() => setSaveSuccess(false), 3000);
    });
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setStoreLogoFile(file);
      setStoreLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleProfileUpdate = (e) => {
    e.preventDefault();
    if (!profileName || !storeName) {
      setProfileErrorMsg('Nama Pengguna dan Nama Toko wajib diisi!');
      return;
    }
    if (profilePassword && profilePassword !== profilePasswordConfirmation) {
      setProfileErrorMsg('Konfirmasi kata sandi tidak cocok!');
      return;
    }

    setSavingProfile(true);
    setProfileSuccessMsg('');
    setProfileErrorMsg('');
    logToTerminal('info', 'Mengirim pembaruan profil & toko ke server...');

    const formData = new FormData();
    formData.append('name', profileName);
    formData.append('store_name', storeName);
    formData.append('store_address', storeAddress);
    formData.append('store_phone', storePhone);
    if (profilePassword) {
      formData.append('password', profilePassword);
      formData.append('password_confirmation', profilePasswordConfirmation);
    }
    if (storeLogoFile) {
      formData.append('logo', storeLogoFile);
    }

    axios.post('http://localhost:8001/api/auth/update-profile', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    })
    .then(res => {
      setSavingProfile(false);
      if (res.data.success) {
        setProfileSuccessMsg('Profil dan Pengaturan Toko berhasil diperbarui!');
        logToTerminal('success', 'Profil dan Pengaturan Toko berhasil diperbarui.');
        
        // Update local state views
        setProfileName(res.data.user.name);
        if (res.data.tenant) {
          setStoreName(res.data.tenant.name);
          setStoreAddress(res.data.tenant.address || '');
          setStorePhone(res.data.tenant.phone || '');
          if (res.data.tenant.logo_url) {
            setStoreLogoPreview(res.data.tenant.logo_url);
          }
        }
        
        // Clear password fields
        setProfilePassword('');
        setProfilePasswordConfirmation('');
        setStoreLogoFile(null);
      }
    })
    .catch(err => {
      setSavingProfile(false);
      const errMsg = err.response?.data?.message || err.message;
      setProfileErrorMsg('Gagal memperbarui profil: ' + errMsg);
      logToTerminal('error', 'Gagal memperbarui profil: ' + errMsg);
    });
  };

  const lineChartData = {
    labels: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'],
    datasets: [
      {
        label: 'Omset E-Commerce (Rupiah)',
        data: [120000, 340000, 210000, stats.revenue > 0 ? stats.revenue * 0.7 : 450000, 680000, stats.revenue > 0 ? stats.revenue : 890000, 1100000],
        borderColor: branding.theme_color || '#6366f1',
        backgroundColor: `${branding.theme_color || '#6366f1'}33`,
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const barChartData = {
    labels: ['TikTok Shop', 'Web Storefront'],
    datasets: [
      {
        label: 'Penjualan per Channel',
        data: [tiktokIntegration?.connected ? 42 : 0, stats.total_orders > 0 ? stats.total_orders : 12],
        backgroundColor: [
          '#000000', 
          branding.theme_color || '#6366f1', 
        ],
        borderRadius: 8,
      },
    ],
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0f19] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <RefreshCw className="w-10 h-10 text-indigo-500 animate-spin" />
          <p className="text-sm text-gray-400">Memuat dashboard InMarketplace...</p>
        </div>
      </div>
    );
  }

  // If Store Builder is active, render it fullscreen
  if (activeMenu === 'builder') {
    return (
      <StoreBuilder
        tenantSlug={tenantSlug}
        storeName={storeName}
        onExit={() => setActiveMenu('products')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0f19] text-gray-100 flex flex-col md:flex-row font-sans transition-colors duration-200">
      
      {/* MOBILE HEADER BAR */}
      <div className="md:hidden flex items-center justify-between p-4 border-b border-white/5 bg-white/5 shrink-0">
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 text-gray-400 hover:text-white"
          >
            <Menu className="w-6 h-6" />
          </button>
          <span className="font-extrabold text-white text-md tracking-tight">InMarketplace</span>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`p-2 border rounded-lg transition-all active:scale-95 ${theme === 'dark' ? 'bg-white/5 border-white/10 text-yellow-400' : 'bg-white border-slate-200 text-indigo-600 shadow-sm'}`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* MOBILE DRAWER BACKDROP */}
      {mobileMenuOpen && (
        <div 
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
        />
      )}

      {/* SIDEBAR PANEL (Desktop sticky & Mobile Drawer) */}
      <aside className={`
        fixed inset-y-0 left-0 w-64 bg-[#080b13] border-r border-white/5 z-50 p-6 flex flex-col justify-between shrink-0 transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:h-screen md:sticky md:top-0
        ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="space-y-6">
          {/* Header Brand */}
          <div className="flex items-center justify-between pb-4 border-b border-white/5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-white text-sm tracking-tight">InMarketplace</h2>
                <p className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">{tenantSlug}</p>
              </div>
            </div>
            
            <button 
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-4 overflow-y-auto max-h-[calc(100vh-220px)] pr-1">
            <button 
              onClick={() => { setActiveMenu('analytics'); setMobileMenuOpen(false); }}
              className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'analytics' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
            >
              <TrendingUp className="w-4 h-4" />
              Ringkasan & Analitik
            </button>

            {/* Group: CATALOG */}
            <div className="space-y-1 pt-2">
              <p className="px-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Katalog Produk</p>
              <button 
                onClick={() => { setActiveMenu('products'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'products' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <ShoppingCart className="w-4 h-4" />
                Katalog Produk & Stok
              </button>
              <button 
                onClick={() => { setActiveMenu('categories'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'categories' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Settings className="w-4 h-4" />
                Kategori Produk
              </button>
            </div>

            {/* Group: TRANSAKSI */}
            <div className="space-y-1 pt-2">
              <p className="px-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Transaksi Penjualan</p>
              <button 
                onClick={() => { setActiveMenu('orders'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'orders' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Globe className="w-4 h-4" />
                Daftar Pesanan Masuk
              </button>
            </div>

            {/* Group: OMNICHANNEL CHANNELS */}
            <div className="space-y-1 pt-2">
              <p className="px-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Saluran Omnichannel</p>
              <button 
                onClick={() => { setActiveMenu('tiktok'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'tiktok' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Link2 className="w-4 h-4" />
                TikTok Shop Seller
              </button>
              <div className="w-full py-2 px-3 text-xs font-bold text-gray-600 rounded-xl flex items-center justify-between gap-3 opacity-40 cursor-not-allowed">
                <span className="flex items-center gap-3"><Globe className="w-4 h-4" /> Shopee Connector</span>
                <span className="bg-indigo-500/10 text-indigo-400 text-[8px] px-1.5 py-0.5 rounded">Soon</span>
              </div>
              <div className="w-full py-2 px-3 text-xs font-bold text-gray-600 rounded-xl flex items-center justify-between gap-3 opacity-40 cursor-not-allowed">
                <span className="flex items-center gap-3"><Globe className="w-4 h-4" /> Tokopedia Sync</span>
                <span className="bg-indigo-500/10 text-indigo-400 text-[8px] px-1.5 py-0.5 rounded">Soon</span>
              </div>
              <button 
                onClick={() => { setActiveMenu('sync'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'sync' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Terminal className="w-4 h-4" />
                Sinkronisasi & Log
              </button>
            </div>

            {/* Group: PENGATURAN */}
            <div className="space-y-1 pt-2">
              <p className="px-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Toko & Tampilan</p>
              <button 
                onClick={() => { setActiveMenu('builder'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'builder' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <LayoutTemplate className="w-4 h-4" />
                Store Builder
              </button>
              <button 
                onClick={() => { setActiveMenu('branding'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'branding' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Settings className="w-4 h-4" />
                Visual & Tema Toko
              </button>
              <button 
                onClick={() => { setActiveMenu('integrations'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'integrations' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Plug className="w-4 h-4" />
                Integrasi
              </button>
              <button 
                onClick={() => { setActiveMenu('settings'); setMobileMenuOpen(false); }}
                className={`w-full py-2 px-3 text-xs font-bold rounded-xl flex items-center gap-3 transition-all ${activeMenu === 'settings' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}
              >
                <Settings className="w-4 h-4" />
                Pengaturan Toko
              </button>
            </div>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="pt-4 border-t border-white/5 space-y-3">
          <button 
            onClick={() => setShowLogoutModal(true)}
            className="w-full py-2.5 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold rounded-xl text-xs flex items-center gap-2.5 transition-all active:scale-95"
          >
            <LogOut className="w-4 h-4" />
            Keluar Panel
          </button>
        </div>
      </aside>

      {/* CONTENT INNER WRAPPER */}
      <main className="flex-1 p-6 md:p-8 space-y-8 overflow-y-auto min-w-0">
        
        {/* Top Header Row (Desktop only) */}
        <div className="hidden md:flex justify-between items-center border-b border-white/5 pb-6">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-1">
              <Globe className="w-4 h-4" /> Modul InMarketplace
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">Panel Merchant InMarketplace</h1>
            <p className="text-sm text-gray-400">Atur visual web e-commerce Anda dan pantau sinkronisasi stok multi-marketplace.</p>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`px-3 py-2.5 border rounded-xl text-xs flex items-center gap-2 transition-all active:scale-95 ${theme === 'dark' ? 'bg-white/5 border-white/10 text-yellow-400 hover:bg-white/10' : 'bg-white border-slate-200 text-indigo-600 hover:bg-slate-100 shadow-sm'}`}
              title="Ubah Tema"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <a 
              href={`http://localhost:5002/?tenant=${tenantSlug}`}
              target="_blank"
              rel="noreferrer"
              className="px-5 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-semibold rounded-xl text-xs flex items-center gap-2 transition-all active:scale-95"
            >
              <Smartphone className="w-4 h-4 text-gray-400" />
              Buka Web Storefront
            </a>
          </div>
        </div>

        {/* 1. RINGKASAN & ANALITIK VIEW */}
        {activeMenu === 'analytics' && (
          <div className="space-y-8 animate-fade-in">
            
            {/* Quick Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-medium">Omset Web Online</p>
                  <p className="text-2xl font-bold text-white">Rp {new Intl.NumberFormat('id-ID').format(stats.revenue)}</p>
                </div>
              </div>

              <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
                  <ShoppingCart className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-medium">Total Pesanan Web</p>
                  <p className="text-2xl font-bold text-white">{stats.total_orders} Orders</p>
                </div>
              </div>

              <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-gray-400 font-medium">TikTok Shop Integration</p>
                  <p className="text-md font-bold text-white flex items-center gap-1.5 mt-1">
                    <span className={`w-2.5 h-2.5 rounded-full inline-block ${tiktokIntegration?.connected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                    {tiktokIntegration?.connected ? `Terhubung: ${tiktokIntegration.shop_name}` : 'Belum Terhubung'}
                  </p>
                </div>
              </div>
            </div>

            {/* TikTok Shop Quick Metrics */}
            {tiktokIntegration?.connected && (
              <div className="space-y-3 animate-fade-in">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-indigo-400">Laporan Kinerja TikTok Shop</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl">
                      <TrendingUp className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-medium">Omset TikTok Shop</p>
                      <p className="text-2xl font-bold text-white">Rp {new Intl.NumberFormat('id-ID').format(tiktokStats.revenue)}</p>
                    </div>
                  </div>

                  <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl">
                      <RefreshCw className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-medium">Pesanan Diproses</p>
                      <p className="text-2xl font-bold text-white">{tiktokStats.processing_orders} Orders</p>
                    </div>
                  </div>

                  <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3 bg-yellow-500/10 text-yellow-400 rounded-xl">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-medium">Pesanan Pending / Unpaid</p>
                      <p className="text-2xl font-bold text-white">{tiktokStats.pending_orders} Orders</p>
                    </div>
                  </div>

                  <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center gap-4">
                    <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
                      <ShoppingCart className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-medium">Total Pesanan TikTok</p>
                      <p className="text-2xl font-bold text-white">{tiktokStats.total_orders} Orders</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white/5 border border-white/5 p-5 rounded-3xl space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-indigo-400" /> Omset Minggu Ini
                </h3>
                <div className="h-56">
                  <Line data={lineChartData} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              </div>

              <div className="bg-white/5 border border-white/5 p-5 rounded-3xl space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-emerald-400" /> Distribusi Channel
                </h3>
                <div className="h-56">
                  <Bar data={barChartData} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. VISUAL & BRANDING VIEW */}
        {activeMenu === 'branding' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in max-w-6xl w-full">
            {/* Left side: Form Settings */}
            <div className="lg:col-span-5 bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 border-b border-white/5 pb-4 mb-4">
                  <Settings className="w-5 h-5 text-indigo-400" />
                  <h2 className="font-bold text-white text-md">Visual & Branding Web Storefront</h2>
                </div>

                <form onSubmit={handleSaveBranding} className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="block text-gray-400">Warna Tema Utama</label>
                    <div className="flex gap-3 items-center">
                      <input 
                        type="color" 
                        value={branding.theme_color || '#6366f1'} 
                        onChange={(e) => setBranding({...branding, theme_color: e.target.value})}
                        className="w-10 h-10 border-0 bg-transparent cursor-pointer rounded-lg"
                      />
                      <span className="font-mono text-gray-300">{branding.theme_color || '#6366f1'}</span>
                    </div>
                  </div>


                  <div className="space-y-1.5">
                    <label className="block text-gray-400">Judul Banner Utama (Hero Title)</label>
                    <input 
                      type="text" 
                      value={branding.hero_title || ''}
                      onChange={(e) => setBranding({...branding, hero_title: e.target.value})}
                      placeholder="Contoh: Toko Online Instan Kami"
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-gray-400">Subjudul Banner Utama</label>
                    <textarea 
                      rows={3}
                      value={branding.hero_subtitle || ''}
                      onChange={(e) => setBranding({...branding, hero_subtitle: e.target.value})}
                      placeholder="Tuliskan slogan e-commerce Anda"
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                    ></textarea>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-gray-400">Nomor WhatsApp Notifikasi Toko</label>
                    <input 
                      type="text" 
                      value={branding.phone || ''}
                      onChange={(e) => setBranding({...branding, phone: e.target.value})}
                      placeholder="Contoh: 628123456789"
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                    />
                  </div>

                  <div className="border-t border-white/5 pt-4 space-y-4">
                    <h3 className="font-semibold text-white text-xs">Informasi Rekening Bank (Transfer Manual)</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Nama Bank</label>
                        <input 
                          type="text" 
                          value={branding.bank_name || ''}
                          onChange={(e) => setBranding({...branding, bank_name: e.target.value})}
                          placeholder="Contoh: BCA, Mandiri"
                          className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Nomor Rekening</label>
                        <input 
                          type="text" 
                          value={branding.bank_account_number || ''}
                          onChange={(e) => setBranding({...branding, bank_account_number: e.target.value})}
                          placeholder="Contoh: 12345678"
                          className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Nama Pemilik Rekening</label>
                        <input 
                          type="text" 
                          value={branding.bank_account_name || ''}
                          onChange={(e) => setBranding({...branding, bank_account_name: e.target.value})}
                          placeholder="Contoh: Budi Santoso"
                          className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                        />
                      </div>
                    </div>
                  </div>

                  <button 
                    type="submit"
                    disabled={savingBranding}
                    style={{ backgroundColor: branding.theme_color || '#6366f1' }}
                    className="w-full py-3 text-white font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    {savingBranding ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Simpan Perubahan
                  </button>

                  {saveSuccess && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-center flex items-center justify-center gap-1.5">
                      <Check className="w-4 h-4" /> Pengaturan berhasil diperbarui.
                    </div>
                  )}
                </form>
              </div>
            </div>

            {/* Right side: Live Preview / Review Template */}
            <div className="lg:col-span-7 bg-white/5 border border-white/5 p-6 rounded-3xl space-y-4 flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <div className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-indigo-400" />
                  <h2 className="font-bold text-white text-md">Review Template Storefront</h2>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 font-semibold border border-indigo-500/20">
                  Live Preview
                </span>
              </div>

              {/* Browser Mockup */}
              <div className="flex-1 flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-white/10 min-h-[420px] bg-[#0b0f19]">
                {/* Browser top-bar */}
                <div className="bg-[#181d2a] px-4 py-2 border-b border-white/5 flex items-center gap-2 text-[10px] text-gray-400 select-none">
                  <div className="flex gap-1.5 shrink-0">
                    <div className="w-2 h-2 rounded-full bg-red-500/70" />
                    <div className="w-2 h-2 rounded-full bg-yellow-500/70" />
                    <div className="w-2 h-2 rounded-full bg-green-500/70" />
                  </div>
                  <div className="bg-[#0b0f19] px-3 py-1 rounded-md text-gray-500 flex-1 truncate font-mono max-w-[280px]">
                    localhost:5002/{tenantSlug}
                  </div>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#0a0e17] text-white space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                    <Palette className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-bold text-sm text-white">Desain Kustom Aktif</h3>
                    <p className="text-[11px] text-gray-400 max-w-[280px] leading-relaxed">
                      Tata letak halaman, banner, produk unggulan, dan skema warna kustom dikelola sepenuhnya melalui **Store Builder**.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveMenu('builder')}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 active:scale-95"
                  >
                    <Zap className="w-3.5 h-3.5" /> Buka Store Builder
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. INTEGRASI TIKTOK VIEW */}
        {activeMenu === 'tiktok' && (
          <div className="space-y-8 max-w-4xl animate-fade-in">
            
            {/* TikTok Connection Info */}
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-5">
              <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                <Link2 className="w-5 h-5 text-indigo-400" />
                <h2 className="font-bold text-white text-md">Integrasi Akun TikTok Seller</h2>
              </div>

              {tiktokIntegration?.connected ? (
                <div className="space-y-4">
                  <div className="p-5 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                        <Check className="w-4.5 h-4.5" /> Terhubung ke TikTok Seller Center
                      </div>
                      <p className="text-xs text-gray-300">Nama Toko: <strong className="text-white">{tiktokIntegration.shop_name}</strong></p>
                      <p className="text-[10px] text-gray-500">Shop ID: {tiktokIntegration.shop_id || 'Belum Diatur'} • Terhubung pada: {tiktokIntegration.connected_at}</p>
                      {(!tiktokIntegration.shop_id || !tiktokIntegration.shop_cipher) && (
                        <p className="text-xs text-amber-400 font-medium mt-1">⚠️ Perhatian: Shop ID atau Shop Cipher belum diatur. Harap masukkan detail di bawah agar sinkronisasi berfungsi.</p>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button 
                        onClick={() => setShowManualForm(!showManualForm)}
                        className="px-4 py-2 bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                      >
                        Settings
                      </button>
                      <button 
                        onClick={handleDisconnectTikTok}
                        className="px-4 py-2 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                      >
                        <Unlink className="w-4 h-4" /> Putuskan Hubungan
                      </button>
                    </div>
                  </div>

                  {/* Manual Shop Details Edit Form */}
                  {(showManualForm || !tiktokIntegration.shop_id || !tiktokIntegration.shop_cipher) && (
                    <form onSubmit={handleUpdateTikTokSettings} className="p-5 bg-white/5 border border-white/5 rounded-2xl space-y-4 animate-fade-in">
                      <h3 className="text-sm font-bold text-white">Atur Detail TikTok Shop Secara Manual</h3>
                      <p className="text-xs text-gray-400">
                        Masukkan detail dari Partner Center / Seller Center Anda untuk bypass pengecekan scope seller.authorization.info.
                      </p>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs text-gray-400">Shop ID</label>
                          <input 
                            type="text" 
                            value={shopIdInput} 
                            onChange={e => setShopIdInput(e.target.value)} 
                            placeholder="Masukkan Shop ID"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white text-xs"
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs text-gray-400">Shop Cipher</label>
                          <input 
                            type="text" 
                            value={shopCipherInput} 
                            onChange={e => setShopCipherInput(e.target.value)} 
                            placeholder="Masukkan Shop Cipher"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white text-xs"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs text-gray-400">Nama Toko (Opsional)</label>
                        <input 
                          type="text" 
                          value={shopNameInput} 
                          onChange={e => setShopNameInput(e.target.value)} 
                          placeholder="Contoh: Toko Saya"
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white text-xs"
                        />
                      </div>

                      <div className="flex justify-end gap-3 pt-2">
                        <button 
                          type="button" 
                          onClick={() => setShowManualForm(false)}
                          className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold rounded-xl"
                        >
                          Batal
                        </button>
                        <button 
                          type="submit" 
                          disabled={isUpdatingSettings}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
                        >
                          {isUpdatingSettings ? 'Menyimpan...' : 'Simpan Detail Toko'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <div className="p-5 bg-white/5 border border-white/5 rounded-2xl space-y-4">
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Hubungkan e-commerce InMarketplace Anda dengan akun toko TikTok Shop Anda. Sinkronisasi stok produk live POS secara instan ke TikTok Seller Center agar tidak terjadi overselling.
                  </p>
                  
                  <div className="flex flex-wrap gap-3">
                    <button 
                      onClick={handleConnectTikTokOAuth}
                      className="px-5 py-2.5 bg-black hover:bg-zinc-900 border border-zinc-800 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-all active:scale-95"
                    >
                      <LogIn className="w-4 h-4 text-emerald-400" />
                      Hubungkan via TikTok Seller Login
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. PRODUK & STOK SELLER VIEW */}
        {activeMenu === 'products' && (
          <div className="space-y-6 animate-fade-in text-xs">
            
            {/* Warning Banner if Integrated */}
            {isIntegrated && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-amber-500/10 border border-amber-500/25 text-amber-400 rounded-2xl">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-xs">Modul Terintegrasi dengan InKasir (Read-Only Mode)</p>
                    <p className="text-[11px] opacity-80 leading-relaxed mt-0.5">
                      Seluruh produk, kategori, harga, dan stok dikelola langsung melalui InKasir POS. Perubahan data di InKasir akan disinkronkan secara real-time ke storefront online ini.
                    </p>
                  </div>
                </div>
                <button
                  onClick={triggerSyncFromInKasir}
                  disabled={syncing.inkasir}
                  className="py-2 px-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-black font-extrabold text-[10px] rounded-xl flex items-center justify-center gap-1.5 transition-all self-start md:self-auto shrink-0 shadow-sm"
                >
                  <RefreshCw className={`w-3 h-3 ${syncing.inkasir ? 'animate-spin' : ''}`} />
                  Sinkronkan dari InKasir
                </button>
              </div>
            )}

            {/* Top row with tabs and create button */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/5 border border-white/5 p-4 rounded-2xl">
              <div className="flex bg-[#05070f] p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => setProductTab('local')}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${productTab === 'local' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
                >
                  Katalog Toko ({localProducts.length})
                </button>
                <button
                  onClick={() => setProductTab('tiktok')}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${productTab === 'tiktok' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
                >
                  Import dari TikTok Shop
                </button>
              </div>

              {!isIntegrated && productTab === 'local' && (
                <button
                  onClick={() => {
                    setEditingProduct(null);
                    setProductForm({
                      name: '',
                      sku: '',
                      barcode: '',
                      description: '',
                      image: '',
                      base_price: '',
                      sell_price: '',
                      stock: '',
                      category_id: '',
                      track_stock: true
                    });
                    setShowProductModal(true);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Produk Baru
                </button>
              )}
            </div>

            {/* Sub-view: LOCAL CATALOG */}
            {productTab === 'local' && (
              <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
                <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                  <ShoppingCart className="w-5 h-5 text-indigo-400" />
                  <h2 className="font-bold text-white text-md">Katalog Produk Online</h2>
                </div>

                {loadingLocalProducts ? (
                  <div className="py-12 flex justify-center items-center gap-2 text-gray-400">
                    <RefreshCw className="w-4 h-4 animate-spin" /> Memuat produk...
                  </div>
                ) : localProducts.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-gray-400 font-bold">
                          <th className="py-3">Gambar</th>
                          <th className="py-3">Nama Produk</th>
                          <th className="py-3">SKU</th>
                          <th className="py-3">Kategori</th>
                          <th className="py-3 text-right">Harga Modal</th>
                          <th className="py-3 text-right">Harga Jual</th>
                          <th className="py-3 text-center">Stok</th>
                          <th className="py-3 text-center">Source</th>
                          {!isIntegrated && <th className="py-3 text-right">Aksi</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {localProducts.map(prod => (
                          <tr key={prod.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                            <td className="py-3">
                              <img 
                                src={prod.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=50'} 
                                alt={prod.name}
                                className="w-10 h-10 object-cover rounded-lg border border-white/10" 
                              />
                            </td>
                            <td className="py-3 font-bold text-white max-w-xs truncate">{prod.name}</td>
                            <td className="py-3 font-mono text-[10px] text-gray-400">{prod.sku || '-'}</td>
                            <td className="py-3 text-gray-400">{prod.category?.name || '-'}</td>
                            <td className="py-3 text-right font-semibold text-gray-400">Rp {new Intl.NumberFormat('id-ID').format(prod.base_price)}</td>
                            <td className="py-3 text-right font-bold text-indigo-400">Rp {new Intl.NumberFormat('id-ID').format(prod.sell_price)}</td>
                            <td className="py-3 text-center font-semibold">{prod.stock || 0} pcs</td>
                            <td className="py-3 text-center">
                              <span className={`px-2.5 py-0.5 text-[8px] font-bold rounded-full border ${prod.product_source === 'inkasir' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}`}>
                                {prod.product_source?.toUpperCase()}
                              </span>
                            </td>
                            {!isIntegrated && (
                              <td className="py-3 text-right">
                                <div className="flex gap-2 justify-end">
                                  <button
                                    onClick={() => {
                                      setEditingProduct(prod);
                                      setProductForm({
                                        name: prod.name,
                                        sku: prod.sku || '',
                                        barcode: prod.barcode || '',
                                        description: prod.description || '',
                                        image: prod.image || '',
                                        base_price: prod.base_price,
                                        sell_price: prod.sell_price,
                                        stock: prod.stock || 0,
                                        category_id: prod.category_id || '',
                                        track_stock: prod.track_stock
                                      });
                                      setShowProductModal(true);
                                    }}
                                    className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-indigo-400 hover:text-white"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteProduct(prod.id)}
                                    className="p-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg border border-red-500/20 text-red-400 hover:text-white"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-12 text-center text-gray-500">
                    Belum ada produk. Silakan tambah produk baru.
                  </div>
                )}
              </div>
            )}

            {/* Sub-view: TIKTOK IMPORT */}
            {productTab === 'tiktok' && (
              <div className="space-y-6">
                {tiktokIntegration?.connected ? (
                  <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
                    <div className="flex justify-between items-center border-b border-white/5 pb-3">
                      <div className="flex items-center gap-2">
                        <Download className="w-5 h-5 text-indigo-400" />
                        <h2 className="font-bold text-white text-md">Import Produk dari TikTok Seller Center</h2>
                      </div>
                      <button 
                        onClick={() => handleFetchTikTokProducts()}
                        disabled={loadingProducts}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-all active:scale-95"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingProducts ? 'animate-spin' : ''}`} />
                        Tarik Produk TikTok
                      </button>
                    </div>

                    {tiktokProducts.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-white/10 text-gray-400 font-bold">
                              <th className="py-3">Gambar</th>
                              <th className="py-3">Nama Produk</th>
                              <th className="py-3">ID TikTok</th>
                              <th className="py-3">SKU Seller</th>
                              <th className="py-3 text-right">Harga TikTok</th>
                              <th className="py-3 text-center">Stok TikTok</th>
                              <th className="py-3 text-center">Status</th>
                              <th className="py-3 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tiktokProducts.map(prod => {
                              const sku = prod.skus?.[0]?.seller_sku || prod.skus?.[0]?.id || '-';
                              const price = prod.skus?.[0]?.price?.tax_exclusive_price || 0;
                              const isImported = importedSkus.includes(sku);
                              
                              return (
                                <tr key={prod.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                                  <td className="py-3">
                                    <img 
                                      src={prod.images?.[0]?.thumb_url_list?.[0] || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=50'} 
                                      alt={prod.name}
                                      className="w-10 h-10 object-cover rounded-lg border border-white/10" 
                                    />
                                  </td>
                                  <td className="py-3 font-bold text-white max-w-xs truncate">{prod.name}</td>
                                  <td className="py-3 font-mono text-[10px] text-gray-400">{prod.id}</td>
                                  <td className="py-3 font-mono text-[10px] text-gray-400">{sku}</td>
                                  <td className="py-3 text-right font-bold text-indigo-400">Rp {new Intl.NumberFormat('id-ID').format(price)}</td>
                                  <td className="py-3 text-center font-semibold">{prod.skus?.[0]?.stock || 0} pcs</td>
                                  <td className="py-3 text-center">
                                    <span className="px-2 py-0.5 text-[9px] font-bold bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/20">
                                      {prod.status}
                                    </span>
                                  </td>
                                  <td className="py-3 text-right">
                                    {isImported ? (
                                      <div className="flex gap-2 justify-end items-center">
                                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                                          <CheckCircle className="w-3.5 h-3.5" /> Diimport
                                        </span>
                                        <button 
                                          onClick={() => handleSyncSingleProduct(prod)}
                                          disabled={syncingSingle === prod.id}
                                          className="px-2.5 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 text-[10px] font-bold rounded-lg border border-indigo-500/20 transition-all flex items-center gap-1"
                                        >
                                          <RefreshCw className={`w-3 h-3 ${syncingSingle === prod.id ? 'animate-spin' : ''}`} />
                                          Sync Stok
                                        </button>
                                      </div>
                                    ) : (
                                      <button 
                                        onClick={() => handleImportProduct(prod)}
                                        disabled={importingSku !== null}
                                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded-lg transition-all flex items-center gap-1 ml-auto shadow-md"
                                      >
                                        {importingSku === sku ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Import className="w-3 h-3" />}
                                        {isIntegrated ? 'Import ke POS & Web' : 'Import ke Katalog Web'}
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="py-12 text-center text-gray-500">
                        {loadingProducts ? 'Menghubungkan ke server TikTok...' : 'Belum menarik produk. Silakan klik tombol "Tarik Produk TikTok".'}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white/5 border border-white/5 p-6 rounded-3xl text-center text-gray-400">
                    Silakan hubungkan akun TikTok Seller Center Anda terlebih dahulu pada menu "Integrasi TikTok Shop" untuk mengimpor produk.
                  </div>
                )}
              </div>
            )}

            {/* PRODUCT MODAL BUILDER */}
            {showProductModal && (
              <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-[#080b13] border border-white/10 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-6 text-xs">
                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                    <h3 className="font-bold text-white text-md">{editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}</h3>
                    <button onClick={() => setShowProductModal(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
                  </div>

                  <form onSubmit={handleSaveProduct} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-gray-400">Nama Produk</label>
                        <input
                          type="text"
                          required
                          value={productForm.name}
                          onChange={e => setProductForm(prev => ({ ...prev, name: e.target.value }))}
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-gray-400">Kategori</label>
                        <select
                          value={productForm.category_id}
                          onChange={e => setProductForm(prev => ({ ...prev, category_id: e.target.value }))}
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                        >
                          <option value="">Pilih Kategori</option>
                          {localCategories.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-gray-400">SKU (Stock Keeping Unit)</label>
                        <input
                          type="text"
                          value={productForm.sku}
                          onChange={e => setProductForm(prev => ({ ...prev, sku: e.target.value }))}
                          placeholder="Auto-generated jika kosong"
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-gray-400">Barcode</label>
                        <input
                          type="text"
                          value={productForm.barcode}
                          onChange={e => setProductForm(prev => ({ ...prev, barcode: e.target.value }))}
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-gray-400">Harga Modal (Rp)</label>
                        <input
                          type="number"
                          required
                          value={productForm.base_price}
                          onChange={e => setProductForm(prev => ({ ...prev, base_price: e.target.value }))}
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-gray-400">Harga Jual (Rp)</label>
                        <input
                          type="number"
                          required
                          value={productForm.sell_price}
                          onChange={e => setProductForm(prev => ({ ...prev, sell_price: e.target.value }))}
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-gray-400">Stok Awal</label>
                        <input
                          type="number"
                          disabled={editingProduct !== null}
                          value={productForm.stock}
                          onChange={e => setProductForm(prev => ({ ...prev, stock: e.target.value }))}
                          placeholder={editingProduct ? 'Dikelola via penyesuaian' : '0'}
                          className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs disabled:opacity-40 focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-gray-400">Deskripsi Produk</label>
                      <textarea
                        rows={3}
                        value={productForm.description}
                        onChange={e => setProductForm(prev => ({ ...prev, description: e.target.value }))}
                        className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-gray-400">URL Gambar Produk (Opsional)</label>
                      <input
                        type="text"
                        value={productForm.image}
                        onChange={e => setProductForm(prev => ({ ...prev, image: e.target.value }))}
                        className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => setShowProductModal(false)}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold text-xs"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 text-xs shadow-md"
                      >
                        <Save className="w-4 h-4" /> Simpan Produk
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4b. KATEGORI VIEW */}
        {activeMenu === 'categories' && (
          <div className="space-y-6 animate-fade-in text-xs">
            
            {/* Warning Banner if Integrated */}
            {isIntegrated && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-amber-500/10 border border-amber-500/25 text-amber-400 rounded-2xl">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-xs">Modul Terintegrasi dengan InKasir (Read-Only Mode)</p>
                    <p className="text-[11px] opacity-80 leading-relaxed mt-0.5">
                      Kategori dikelola langsung melalui InKasir POS. Kategori yang dibuat di InKasir akan disinkronkan secara real-time ke storefront online ini.
                    </p>
                  </div>
                </div>
                <button
                  onClick={triggerSyncFromInKasir}
                  disabled={syncing.inkasir}
                  className="py-2 px-4 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-black font-extrabold text-[10px] rounded-xl flex items-center justify-center gap-1.5 transition-all self-start md:self-auto shrink-0 shadow-sm"
                >
                  <RefreshCw className={`w-3 h-3 ${syncing.inkasir ? 'animate-spin' : ''}`} />
                  Sinkronkan dari InKasir
                </button>
              </div>
            )}

            <div className="flex justify-between items-center bg-white/5 border border-white/5 p-4 rounded-2xl">
              <div>
                <h2 className="font-bold text-white text-md">Daftar Kategori Produk</h2>
                <p className="text-gray-400 text-[11px] mt-0.5">Kelompokkan produk Anda berdasarkan kategori untuk memudahkan pembeli.</p>
              </div>

              {!isIntegrated && (
                <button
                  onClick={() => {
                    setEditingCategory(null);
                    setCategoryForm({ name: '', description: '' });
                    setShowCategoryModal(true);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center gap-2 transition-all active:scale-95 text-xs"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Kategori Baru
                </button>
              )}
            </div>

            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl">
              {localCategories.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-400 font-bold">
                        <th className="py-3">Nama Kategori</th>
                        <th className="py-3">Slug</th>
                        <th className="py-3">Deskripsi</th>
                        {!isIntegrated && <th className="py-3 text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {localCategories.map(cat => (
                        <tr key={cat.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                          <td className="py-3 font-bold text-white">{cat.name}</td>
                          <td className="py-3 font-mono text-[10px] text-gray-500">{cat.slug}</td>
                          <td className="py-3 text-gray-400 max-w-xs truncate">{cat.description || '-'}</td>
                          {!isIntegrated && (
                            <td className="py-3 text-right">
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => {
                                    setEditingCategory(cat);
                                    setCategoryForm({
                                      name: cat.name,
                                      description: cat.description || ''
                                    });
                                    setShowCategoryModal(true);
                                  }}
                                  className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-indigo-400 hover:text-white"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteCategory(cat.id)}
                                  className="p-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg border border-red-500/20 text-red-400 hover:text-white"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500">
                  Belum ada kategori. Silakan tambah kategori baru.
                </div>
              )}
            </div>

            {/* CATEGORY MODAL */}
            {showCategoryModal && (
              <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-[#080b13] border border-white/10 rounded-3xl w-full max-w-md p-6 space-y-6 text-xs">
                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                    <h3 className="font-bold text-white text-md">{editingCategory ? 'Edit Kategori' : 'Tambah Kategori'}</h3>
                    <button onClick={() => setShowCategoryModal(false)} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
                  </div>

                  <form onSubmit={handleSaveCategory} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-gray-400">Nama Kategori</label>
                      <input
                        type="text"
                        required
                        value={categoryForm.name}
                        onChange={e => setCategoryForm(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-gray-400">Deskripsi</label>
                      <textarea
                        rows={3}
                        value={categoryForm.description}
                        onChange={e => setCategoryForm(prev => ({ ...prev, description: e.target.value }))}
                        className="w-full bg-[#05070f] border border-white/10 rounded-xl p-2.5 text-white text-xs focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
                      <button
                        type="button"
                        onClick={() => setShowCategoryModal(false)}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold text-xs"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-1.5 text-xs shadow-md"
                      >
                        <Save className="w-4 h-4" /> Simpan Kategori
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. DAFTAR PESANAN VIEW */}
        {activeMenu === 'orders' && (
          <div className="space-y-8 animate-fade-in">
            
            {/* Local E-Commerce Orders */}
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
              <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                <Globe className="w-5 h-5 text-indigo-400" />
                <h2 className="font-bold text-white text-md">Pesanan Masuk (E-Commerce Web)</h2>
              </div>

              {recentOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-gray-400 font-bold">
                        <th className="py-3">Kode Order</th>
                        <th className="py-3">Penerima</th>
                        <th className="py-3">Total Belanja</th>
                        <th className="py-3">Status</th>
                        <th className="py-3">Waktu Transaksi</th>
                        <th className="py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map(order => (
                        <tr key={order.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                          <td className="py-3 font-semibold text-white font-mono text-[10px]">{order.transaction_code}</td>
                          <td className="py-3">
                            <div>{order.notes?.match(/Penerima: (.*) \(/)?.[1] || 'Guest Customer'}</div>
                            <div className="text-[10px] text-gray-500">{order.notes?.match(/Alamat: (.*)\n/)?.[1] || '-'}</div>
                          </td>
                          <td className="py-3 font-bold text-indigo-400">Rp {new Intl.NumberFormat('id-ID').format(order.total)}</td>
                          <td className="py-3">
                            <div className="flex flex-col gap-1">
                              <span className={`px-2 py-0.5 w-fit text-[9px] font-bold rounded-full border ${order.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : order.status === 'cancelled' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'}`}>
                                {order.status?.toUpperCase()}
                              </span>
                              {order.tracking_status && (
                                <span className="text-[9px] text-gray-400 font-semibold italic">
                                  Kurir: {order.tracking_status.toUpperCase()}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 text-gray-500">{new Date(order.created_at).toLocaleString('id-ID')}</td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedOrderForTracking(order);
                                setNewTrackingStatus(order.tracking_status || 'pending');
                                setNewTrackingNote('');
                              }}
                              className="px-2.5 py-1.5 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded-xl font-bold text-[10px] transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-1 ml-auto"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              Update Tracking
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 text-xs">
                  Belum ada pesanan masuk di website toko online Anda.
                </div>
              )}
            </div>

            {/* TikTok Sync Orders */}
            {tiktokIntegration?.connected && (
              <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6 animate-fade-in">
                <div className="flex justify-between items-center border-b border-white/5 pb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5 text-indigo-400" />
                    <h2 className="font-bold text-white text-md">Laporan Pesanan Sinkron (TikTok Shop)</h2>
                  </div>
                  <button 
                    onClick={triggerSyncOrders}
                    disabled={syncingOrders}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-all active:scale-95"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingOrders ? 'animate-spin' : ''}`} />
                    Tarik Order Baru
                  </button>
                </div>

                {recentTiktokOrders.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-gray-400 font-bold">
                          <th className="py-3">TikTok Order ID</th>
                          <th className="py-3">Pembeli / Buyer</th>
                          <th className="py-3">Harga Pesanan</th>
                          <th className="py-3">Status TikTok</th>
                          <th className="py-3">Metode Bayar</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentTiktokOrders.map(order => (
                          <tr key={order.id} className="border-b border-white/5 hover:bg-white/5 text-gray-300">
                            <td className="py-3 font-semibold text-white font-mono text-[10px]">{order.id}</td>
                            <td className="py-3">
                              <div>{order.buyer_email || 'Pembeli TikTok'}</div>
                              <div className="text-[9px] text-gray-500">Shipping: {order.delivery_option_description || '-'}</div>
                            </td>
                            <td className="py-3 font-bold text-indigo-400">Rp {new Intl.NumberFormat('id-ID').format(order.payment_info?.original_total_amount || 0)}</td>
                            <td className="py-3">
                              <span className="px-2 py-0.5 text-[9px] font-bold bg-indigo-500/10 text-indigo-400 rounded-full border border-indigo-500/20">
                                {order.status}
                              </span>
                            </td>
                            <td className="py-3 font-medium text-gray-400 uppercase">{order.payment_method_name || 'Cash'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-12 text-center text-gray-500 text-xs">
                    Belum ada riwayat order TikTok Shop yang ditarik. Silakan klik tombol "Tarik Order Baru".
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 6. SINKRONISASI & LOG VIEW */}
        {activeMenu === 'sync' && (
          <div className="space-y-8 max-w-4xl animate-fade-in">
            
            {/* InKasir Sync actions card */}
            {isIntegrated && (
              <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
                <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                  <Database className="w-5 h-5 text-indigo-400" />
                  <h2 className="font-bold text-white text-md">Sinkronisasi Data POS InKasir</h2>
                </div>
                
                <div className="space-y-4">
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Toko Anda terhubung dengan modul POS InKasir. Produk, stok, harga, dan kategori dikelola secara terpusat dari InKasir. Jika Anda baru saja memperbarui data di InKasir dan ingin memaksakan pembaruan instan ke situs web e-commerce, gunakan tombol di bawah ini.
                  </p>
                  
                  <button 
                    onClick={triggerSyncFromInKasir}
                    disabled={syncing.inkasir}
                    className="py-3 px-5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing.inkasir ? 'animate-spin' : ''}`} />
                    Tarik & Sinkronkan Produk dari InKasir
                  </button>
                </div>
              </div>
            )}

            {/* Sync actions card */}
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
              <div className="flex items-center gap-2 border-b border-white/5 pb-4">
                <Globe className="w-5 h-5 text-indigo-400" />
                <h2 className="font-bold text-white text-md">Sinkronisasi Stok E-Commerce & Marketplace</h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={() => triggerSync('tiktok')}
                  disabled={syncing.tiktok}
                  className="py-3 px-4 bg-black hover:bg-zinc-900 disabled:opacity-40 text-white font-semibold text-xs rounded-xl border border-zinc-800 flex items-center justify-center gap-2 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing.tiktok ? 'animate-spin' : ''}`} />
                  Sinkronkan Stok POS ke TikTok Shop
                </button>

                <button 
                  onClick={handlePullStockAll}
                  disabled={syncingAllStock}
                  className="py-3 px-4 bg-zinc-850 hover:bg-zinc-800 disabled:opacity-40 text-white font-semibold text-xs rounded-xl border border-white/10 flex items-center justify-center gap-2 transition-all active:scale-95"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingAllStock ? 'animate-spin' : ''}`} />
                  Sinkronkan Stok (TikTok &rarr; POS)
                </button>
              </div>
            </div>

            {/* Terminal Logger Panel */}
            <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-6">
              <div className="flex justify-between items-center border-b border-white/5 pb-4">
                <div className="flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-indigo-400" />
                  <h2 className="font-bold text-white text-md">Developer Live Console Logs</h2>
                </div>
                <button 
                  onClick={clearTerminal}
                  className="text-[10px] text-gray-400 hover:text-white px-2 py-1 bg-white/5 rounded border border-white/10"
                >
                  Clear Log
                </button>
              </div>

              {/* Terminal Logger Console Box */}
              <div className="terminal-console bg-[#05070f] border border-white/10 rounded-2xl p-4 font-mono text-[10px] space-y-2 h-72 overflow-y-auto">
                <div className="flex items-center gap-1.5 text-gray-500 border-b border-white/5 pb-2 mb-2">
                  <Terminal className="w-3.5 h-3.5" /> DEVELOPER LOG CONSOLE
                </div>
                
                {terminalLogs.map((log, index) => {
                  let colorClass = 'text-gray-400';
                  if (log.type === 'error') colorClass = 'text-red-400 font-bold';
                  if (log.type === 'success') colorClass = 'text-emerald-400';
                  if (log.type === 'debug') colorClass = 'text-indigo-300';
                  if (log.type === 'warning') colorClass = 'text-yellow-400';
                  
                  return (
                    <div key={index} className="flex gap-2 items-start hover:bg-white/5 p-0.5 rounded">
                      <span className="text-gray-600">[{log.time || 'System'}]</span>
                      <span className={colorClass}>{log.msg}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 7. PENGATURAN TOKO & AKUN VIEW */}
        {activeMenu === 'settings' && (
          <div className="max-w-4xl space-y-8 animate-fade-in text-xs">
            
            <form onSubmit={handleProfileUpdate} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Side: Store profile forms */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-5">
                  <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                    <Settings className="w-5 h-5 text-indigo-400" />
                    <h2 className="font-bold text-white text-md">Pengaturan Profil & Toko</h2>
                  </div>

                  {profileSuccessMsg && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl flex items-center gap-2 font-semibold">
                      <CheckCircle className="w-4 h-4" /> {profileSuccessMsg}
                    </div>
                  )}

                  {profileErrorMsg && (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl flex items-center gap-2 font-semibold">
                      <AlertCircle className="w-4 h-4" /> {profileErrorMsg}
                    </div>
                  )}

                  {/* Store Name, Phone, and Address fields */}
                  <div className="space-y-4">
                    <h3 className="font-semibold text-white uppercase tracking-wider text-[10px] text-indigo-400">Detail Toko / Bisnis</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Nama Toko</label>
                        <input 
                          type="text" 
                          value={storeName} 
                          onChange={e => setStoreName(e.target.value)} 
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                          required
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Nomor Telepon Toko</label>
                        <input 
                          type="text" 
                          value={storePhone} 
                          onChange={e => setStorePhone(e.target.value)} 
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-gray-400">Alamat Lengkap Toko</label>
                      <textarea 
                        rows={3}
                        value={storeAddress} 
                        onChange={e => setStoreAddress(e.target.value)} 
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                      ></textarea>
                    </div>
                  </div>

                  {/* Profile Account details (User Info) */}
                  <div className="space-y-4 pt-4 border-t border-white/5">
                    <h3 className="font-semibold text-white uppercase tracking-wider text-[10px] text-indigo-400">Detail Akun & Kredensial</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Nama Lengkap Owner</label>
                        <input 
                          type="text" 
                          value={profileName} 
                          onChange={e => setProfileName(e.target.value)} 
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                          required
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Alamat Email (Login)</label>
                        <input 
                          type="email" 
                          value={profileEmail} 
                          disabled
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 text-gray-500 opacity-60 cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Kata Sandi Baru (Kosongkan jika tidak diubah)</label>
                        <input 
                          type="password" 
                          value={profilePassword} 
                          onChange={e => setProfilePassword(e.target.value)} 
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                          placeholder="Minimal 6 karakter"
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="block text-gray-400">Konfirmasi Kata Sandi Baru</label>
                        <input 
                          type="password" 
                          value={profilePasswordConfirmation} 
                          onChange={e => setProfilePasswordConfirmation(e.target.value)} 
                          className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                          placeholder="Ulangi kata sandi baru"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button 
                      type="submit"
                      disabled={savingProfile}
                      className="w-full md:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 ml-auto"
                    >
                      {savingProfile ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Simpan Perubahan Pengaturan
                    </button>
                  </div>

                </div>
              </div>

              {/* Right Side: Store Logo Upload */}
              <div className="space-y-6">
                <div className="bg-white/5 border border-white/5 p-6 rounded-3xl space-y-4 text-center">
                  <h3 className="font-semibold text-white text-left">Logo Toko E-Commerce</h3>
                  <p className="text-gray-400 text-left mb-4">Logo akan digunakan pada header website e-commerce Anda dan struk/nota digital.</p>
                  
                  <div className="flex flex-col items-center justify-center p-4 border border-dashed border-white/10 rounded-2xl bg-white/5">
                    {storeLogoPreview ? (
                      <img 
                        src={storeLogoPreview} 
                        alt="Logo Toko" 
                        className="h-32 object-contain rounded-xl max-w-full bg-black/10 p-2"
                      />
                    ) : (
                      <div className="h-32 w-32 flex items-center justify-center bg-white/5 border border-white/5 rounded-xl text-gray-500">
                        Belum Ada Logo
                      </div>
                    )}
                    
                    <div className="mt-4">
                      <label className="px-4 py-2 bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 font-bold rounded-xl cursor-pointer transition-all inline-block">
                        Pilih File Logo
                        <input 
                          type="file" 
                          onChange={handleLogoChange}
                          accept="image/*"
                          className="hidden"
                        />
                      </label>
                      {storeLogoFile && (
                        <p className="text-[10px] text-gray-300 mt-2 font-mono truncate max-w-xs">{storeLogoFile.name}</p>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-[10px] text-gray-500 text-left">Gunakan format gambar JPG, PNG, atau WebP. Rekomendasi dimensi 200px x 200px. Maksimum ukuran file 2 MB.</p>
                </div>
              </div>

            </form>
          </div>
        )}

        {/* ─── INTEGRASI MENU ─────────────────────────────────────────────── */}
        {activeMenu === 'integrations' && (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-600/20 border border-indigo-500/20">
                <Plug className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-white">Integrasi</h1>
                <p className="text-[11px] text-gray-400">Kelola koneksi layanan pihak ketiga untuk toko Anda</p>
              </div>
              {loadingIntegrations && <RefreshCw className="w-4 h-4 text-gray-500 animate-spin ml-auto" />}
            </div>

            {/* ── Card 1: WhatsApp (InWhatsApp) ── */}
            <div className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-green-500/10 border border-green-500/20">
                    <MessageCircle className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-white text-sm">WhatsApp API (InWhatsApp)</h2>
                    <p className="text-[10px] text-gray-400">OTP, notifikasi order, dan reminder pembayaran via WhatsApp Merchant</p>
                  </div>
                </div>
                {integrations.whatsapp?.status === 'connected'
                  ? <span className="flex items-center gap-1 text-[10px] font-bold text-green-400 bg-green-500/10 px-2.5 py-1 rounded-full border border-green-500/20"><Wifi className="w-3 h-3" /> Terhubung</span>
                  : integrations.whatsapp?.status === 'connecting'
                    ? <span className="flex items-center gap-1 text-[10px] font-bold text-yellow-400 bg-yellow-500/10 px-2.5 py-1 rounded-full border border-yellow-500/20"><RefreshCw className="w-3 h-3 animate-spin" /> Menghubungkan</span>
                    : <span className="flex items-center gap-1 text-[10px] font-bold text-gray-500 bg-white/5 px-2.5 py-1 rounded-full border border-white/10"><WifiOff className="w-3 h-3" /> Terputus</span>
                }
              </div>

              {integrations.whatsapp?.status !== 'connected' && (
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex flex-col md:flex-row items-center gap-6 justify-center">
                  {integrations.whatsapp?.qr_image ? (
                    <div className="flex flex-col items-center justify-center p-3 bg-white rounded-2xl max-w-[200px] shadow-lg shrink-0">
                      <img src={integrations.whatsapp.qr_image} className="w-[160px] h-[160px]" alt="Scan QR Code" />
                      <p className="text-[9px] text-gray-800 mt-2 text-center font-bold">Pindai QR WhatsApp</p>
                    </div>
                  ) : (
                    <div className="w-[160px] h-[160px] bg-white/5 border border-white/10 rounded-2xl flex flex-col items-center justify-center text-center p-4 shrink-0">
                      <RefreshCw className="w-6 h-6 text-gray-500 animate-spin mb-2" />
                      <p className="text-[9px] text-gray-400">Menghubungkan sesi & memuat QR...</p>
                    </div>
                  )}
                  <div className="space-y-2 max-w-sm">
                    <h3 className="text-xs font-bold text-white">Hubungkan Nomor WhatsApp Anda</h3>
                    <p className="text-[10px] text-gray-400 leading-relaxed">
                      Silakan hubungkan akun WhatsApp milik Anda dengan memindai kode QR di sebelah kiri menggunakan aplikasi WhatsApp di ponsel Anda (buka menu **Perangkat Tertaut** lalu **Tautkan Perangkat**).
                    </p>
                    <p className="text-[9px] text-yellow-500/80 leading-relaxed">
                      * Sesi ini akan terhubung secara unik untuk toko Anda secara instan di platform kami.
                    </p>
                  </div>
                </div>
              )}

              {integrations.whatsapp?.status === 'connected' && (
                <div className="bg-green-500/5 border border-green-500/10 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-xs font-bold text-green-400">WhatsApp Terhubung Aktif</h3>
                    <p className="text-[10px] text-gray-300">
                      Nomor WA: <strong className="font-mono text-white">+{integrations.whatsapp?.connected_number}</strong>
                    </p>
                    <p className="text-[9px] text-gray-400">
                      Nama Perangkat: {integrations.whatsapp?.connected_name || 'WhatsApp Web'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (window.confirm('Apakah Anda yakin ingin memutus koneksi WhatsApp ini?')) {
                        axios.post(`http://localhost:8001/api/admin/integrations/whatsapp/disconnect?tenant=${tenantSlug}`)
                          .then(res => {
                            X('success', res.data.message);
                            fetchIntegrations();
                          })
                          .catch(err => {
                            alert('Gagal memutus koneksi: ' + (err.response?.data?.message || err.message));
                          });
                      }
                    }}
                    className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 font-bold text-[10px] rounded-xl border border-red-500/25 transition-all flex items-center gap-1.5"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Putus WhatsApp
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Nama Pengirim</label>
                  <input
                    type="text"
                    placeholder="Nama toko Anda"
                    value={waForm.sender_name}
                    onChange={e => setWaForm(f => ({ ...f, sender_name: e.target.value }))}
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-indigo-500/50 transition-all"
                  />
                  <p className="text-[9px] text-gray-600">Dipakai sebagai pengenal/nama pengirim saat mengirim notifikasi</p>
                </div>
                <div className="space-y-1 flex flex-col justify-end">
                  <label className="flex items-center gap-2 cursor-pointer pb-2">
                    <div
                      onClick={() => setWaForm(f => ({ ...f, enabled: !f.enabled }))}
                      className={`w-10 h-5 rounded-full relative transition-all cursor-pointer ${waForm.enabled ? 'bg-green-500' : 'bg-white/10'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${waForm.enabled ? 'left-5' : 'left-0.5'}`} />
                    </div>
                    <span className="text-xs text-gray-300 font-bold">{waForm.enabled ? 'Integrasi Aktif' : 'Integrasi Nonaktif'}</span>
                  </label>
                </div>
              </div>

              {integrationMsg.whatsapp && (
                <div className={`text-xs px-3 py-2 rounded-xl font-bold ${integrationMsg.whatsapp.ok ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                  {integrationMsg.whatsapp.text}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => {
                    setSavingIntegration(s => ({ ...s, whatsapp: true }));
                    setIntegrationMsg(m => ({ ...m, whatsapp: null }));
                    axios.post(`http://localhost:8001/api/admin/integrations/whatsapp?tenant=${tenantSlug}`, waForm)
                      .then(res => {
                        setIntegrationMsg(m => ({ ...m, whatsapp: { ok: true, text: res.data.message } }));
                        fetchIntegrations();
                      })
                      .catch(err => setIntegrationMsg(m => ({ ...m, whatsapp: { ok: false, text: err.response?.data?.message || 'Gagal menyimpan konfigurasi WhatsApp.' } })))
                      .finally(() => setSavingIntegration(s => ({ ...s, whatsapp: false })));
                  }}
                  disabled={savingIntegration.whatsapp}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
                >
                  {savingIntegration.whatsapp ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                  Simpan Pengaturan
                </button>

                {integrations.whatsapp?.status === 'connected' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Nomor HP untuk test (08xx...)"
                      value={testWaPhone}
                      onChange={e => setTestWaPhone(e.target.value)}
                      className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-indigo-500/50 w-44"
                    />
                    <button
                      onClick={() => {
                        setTestingWa(true);
                        setIntegrationMsg(m => ({ ...m, whatsapp: null }));
                        axios.get(`http://localhost:8001/api/admin/integrations/whatsapp/test?tenant=${tenantSlug}&phone=${testWaPhone}`)
                          .then(res => setIntegrationMsg(m => ({ ...m, whatsapp: { ok: res.data.success, text: res.data.message } })))
                          .catch(err => setIntegrationMsg(m => ({ ...m, whatsapp: { ok: false, text: err.response?.data?.message || 'Test gagal.' } })))
                          .finally(() => setTestingWa(false));
                      }}
                      disabled={testingWa || !testWaPhone}
                      className="px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all"
                    >
                      {testingWa ? <RefreshCw className="w-3 h-3 animate-spin" /> : <MessageCircle className="w-3 h-3" />}
                      Test Kirim
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ── Card 2: Duitku Payment Gateway ── */}
            <div className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20">
                    <CreditCard className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-white text-sm">Payment Gateway (Duitku)</h2>
                    <p className="text-[10px] text-gray-400">Dana pembayaran masuk langsung ke rekening Merchant via akun Duitku milik Merchant</p>
                  </div>
                </div>
                {integrations.duitku?.enabled && integrations.duitku?.merchant_code
                  ? <span className="flex items-center gap-1 text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/20"><Check className="w-3 h-3" /> Aktif</span>
                  : <span className="flex items-center gap-1 text-[10px] font-bold text-gray-500 bg-white/5 px-2.5 py-1 rounded-full border border-white/10"><AlertCircle className="w-3 h-3" /> Belum Dikonfigurasi</span>
                }
              </div>

              {/* Callback URL info */}
              <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-3 flex items-start gap-2">
                <Shield className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[10px] font-bold text-blue-300">Callback URL untuk Duitku Dashboard</p>
                  <p className="text-[10px] text-gray-400 font-mono mt-0.5 break-all">http://localhost:8001/api/callback/duitku</p>
                  <p className="text-[9px] text-gray-500 mt-1">Daftarkan URL ini di akun Duitku Anda pada menu Callback URL agar pembayaran dapat dikonfirmasi otomatis.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Merchant Code</label>
                  <input
                    type="text"
                    placeholder="DS12345"
                    value={duitkuForm.merchant_code}
                    onChange={e => setDuitkuForm(f => ({ ...f, merchant_code: e.target.value }))}
                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-indigo-500/50 transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">API Key</label>
                  <div className="relative">
                    <input
                      type={showDuitkuKey ? 'text' : 'password'}
                      placeholder={integrations.duitku?.merchant_code ? '(tidak berubah — isi untuk mengubah)' : 'Masukkan API Key Duitku'}
                      value={duitkuForm.api_key}
                      onChange={e => setDuitkuForm(f => ({ ...f, api_key: e.target.value }))}
                      className="w-full px-3 py-2 pr-10 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-gray-600 focus:outline-none focus:border-indigo-500/50 transition-all"
                    />
                    <button onClick={() => setShowDuitkuKey(v => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                      {showDuitkuKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Mode</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setDuitkuForm(f => ({ ...f, sandbox: true }))}
                      className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl border transition-all ${duitkuForm.sandbox ? 'bg-amber-500/20 border-amber-500/40 text-amber-300' : 'bg-white/5 border-white/10 text-gray-500'}`}
                    >Sandbox (Test)</button>
                    <button
                      onClick={() => setDuitkuForm(f => ({ ...f, sandbox: false }))}
                      className={`flex-1 py-2 px-3 text-xs font-bold rounded-xl border transition-all ${!duitkuForm.sandbox ? 'bg-green-500/20 border-green-500/40 text-green-300' : 'bg-white/5 border-white/10 text-gray-500'}`}
                    >Production (Live)</button>
                  </div>
                </div>
                <div className="space-y-1 flex flex-col justify-end">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div
                      onClick={() => setDuitkuForm(f => ({ ...f, enabled: !f.enabled }))}
                      className={`w-10 h-5 rounded-full relative transition-all cursor-pointer ${duitkuForm.enabled ? 'bg-blue-500' : 'bg-white/10'}`}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${duitkuForm.enabled ? 'left-5' : 'left-0.5'}`} />
                    </div>
                    <span className="text-xs text-gray-300 font-bold">{duitkuForm.enabled ? 'Aktif' : 'Nonaktif'}</span>
                  </label>
                </div>
              </div>

              {integrationMsg.duitku && (
                <div className={`text-xs px-3 py-2 rounded-xl font-bold ${integrationMsg.duitku.ok ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                  {integrationMsg.duitku.text}
                </div>
              )}

              <button
                onClick={() => {
                  setSavingIntegration(s => ({ ...s, duitku: true }));
                  setIntegrationMsg(m => ({ ...m, duitku: null }));
                  axios.post(`http://localhost:8001/api/admin/integrations/duitku?tenant=${tenantSlug}`, duitkuForm)
                    .then(res => {
                      setIntegrationMsg(m => ({ ...m, duitku: { ok: true, text: res.data.message } }));
                      fetchIntegrations();
                    })
                    .catch(err => setIntegrationMsg(m => ({ ...m, duitku: { ok: false, text: err.response?.data?.message || 'Gagal menyimpan konfigurasi Duitku.' } })))
                    .finally(() => setSavingIntegration(s => ({ ...s, duitku: false })));
                }}
                disabled={savingIntegration.duitku}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
              >
                {savingIntegration.duitku ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                Simpan Konfigurasi Duitku
              </button>
            </div>

            {/* ── Card 3: TikTok Shop ── */}
            <div className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-red-500/10 border border-red-500/20">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" style={{color:'#ff2d55'}}>
                      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.19 8.19 0 004.78 1.52V6.77a4.85 4.85 0 01-1-.08z"/>
                    </svg>
                  </div>
                  <div>
                    <h2 className="font-bold text-white text-sm">TikTok Shop</h2>
                    <p className="text-[10px] text-gray-400">Hubungkan akun TikTok Shop Merchant untuk sinkronisasi produk, stok, dan pesanan</p>
                  </div>
                </div>
                {integrations.tiktok?.connected
                  ? <span className="flex items-center gap-1 text-[10px] font-bold text-red-400 bg-red-500/10 px-2.5 py-1 rounded-full border border-red-500/20"><Check className="w-3 h-3" /> Terhubung</span>
                  : <span className="flex items-center gap-1 text-[10px] font-bold text-gray-500 bg-white/5 px-2.5 py-1 rounded-full border border-white/10"><AlertCircle className="w-3 h-3" /> Belum Terhubung</span>
                }
              </div>

              {integrations.tiktok?.connected && (
                <div className="bg-white/5 rounded-2xl p-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Nama Toko TikTok</p>
                    <p className="text-sm font-bold text-white mt-1">{integrations.tiktok.shop_name || '—'}</p>
                  </div>
                  <div>
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Shop ID</p>
                    <p className="text-sm font-bold text-white font-mono mt-1">{integrations.tiktok.shop_id || '—'}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {!integrations.tiktok?.connected ? (
                  <button
                    onClick={() => setActiveMenu('tiktok')}
                    className="px-4 py-2 bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-red-500/20"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Hubungkan TikTok Shop
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      if (window.confirm('Putuskan koneksi TikTok Shop? Semua sinkronisasi akan berhenti.')) {
                        axios.post(`http://localhost:8001/api/admin/integrations/tiktok/disconnect?tenant=${tenantSlug}`)
                          .then(() => { fetchIntegrations(); setIntegrationMsg(m => ({ ...m, tiktok: { ok: true, text: 'TikTok Shop berhasil diputus.' } })); })
                          .catch(err => setIntegrationMsg(m => ({ ...m, tiktok: { ok: false, text: 'Gagal memutus koneksi TikTok.' } })));
                      }
                    }}
                    className="px-4 py-2 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
                  >
                    <Unlink className="w-3 h-3" />
                    Putuskan Koneksi
                  </button>
                )}
                <button
                  onClick={() => setActiveMenu('tiktok')}
                  className="px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
                >
                  <ExternalLink className="w-3 h-3" />
                  Kelola Produk &amp; Pesanan TikTok
                </button>
              </div>

              {integrationMsg.tiktok && (
                <div className={`text-xs px-3 py-2 rounded-xl font-bold ${integrationMsg.tiktok.ok ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                  {integrationMsg.tiktok.text}
                </div>
              )}
            </div>
          </div>
        )}

      {/* ─── MODAL UPDATE TRACKING (MANUAL MERCHANT) ─── */}
      {selectedOrderForTracking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#0f172a] border border-white/10 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/5">
              <div>
                <h3 className="font-bold text-white text-md">Update Tracking Paket</h3>
                <p className="text-[11px] text-indigo-400 font-mono mt-0.5">{selectedOrderForTracking.transaction_code}</p>
              </div>
              <button 
                onClick={() => setSelectedOrderForTracking(null)}
                className="p-1.5 hover:bg-white/10 text-gray-400 hover:text-white rounded-xl transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-gray-300">
              {/* Receiver Info */}
              <div className="bg-white/5 p-4 rounded-2xl border border-white/5 text-xs space-y-2">
                <h4 className="font-bold text-white text-[11px] uppercase tracking-wider text-gray-400">Detail Pengiriman</h4>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <div>
                    <span className="text-gray-500">Penerima:</span>
                    <p className="font-semibold text-white">{selectedOrderForTracking.notes?.match(/Penerima: (.*) \(/)?.[1] || 'Guest Customer'}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">Telepon:</span>
                    <p className="font-semibold text-white">{selectedOrderForTracking.notes?.match(/\((.*)\)/)?.[1] || '-'}</p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-500">Alamat:</span>
                    <p className="font-semibold text-white">{selectedOrderForTracking.notes?.match(/Alamat: (.*)\n/)?.[1] || '-'}</p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-500">Kurir / Ekspedisi:</span>
                    <p className="font-bold text-indigo-400">
                      {selectedOrderForTracking.notes?.match(/Kurir: (.*)\n/)?.[1] || '-'}
                    </p>
                  </div>
                </div>
              </div>

              {/* History Timeline */}
              <div className="space-y-3">
                <h4 className="font-bold text-white text-[11px] uppercase tracking-wider text-gray-400">Riwayat Tracking</h4>
                <div className="space-y-4 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-[2px] before:bg-white/10">
                  {(() => {
                    let logs = [];
                    try {
                      if (selectedOrderForTracking.tracking_logs) {
                        logs = JSON.parse(selectedOrderForTracking.tracking_logs);
                      }
                    } catch (e) {
                      console.error(e);
                    }
                    if (!Array.isArray(logs) || logs.length === 0) {
                      return <p className="text-xs text-gray-500 pl-8">Belum ada riwayat update tracking.</p>;
                    }
                    return logs.map((log, idx) => (
                      <div key={idx} className="flex gap-4 relative">
                        {/* Dot */}
                        <div className={`w-6.5 h-6.5 rounded-full flex items-center justify-center flex-shrink-0 z-10 text-[9px] font-bold ${
                          log.status === 'selesai' ? 'bg-emerald-500 text-white' :
                          log.status === 'dibatalkan' ? 'bg-red-500 text-white' :
                          log.status === 'dikirim' ? 'bg-blue-500 text-white' :
                          log.status === 'diproses' ? 'bg-indigo-500 text-white' : 'bg-amber-500 text-white'
                        }`}>
                          {idx + 1}
                        </div>
                        <div className="bg-white/5 p-3 rounded-xl border border-white/5 flex-1 text-xs space-y-1">
                          <div className="flex justify-between items-center">
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full border ${
                              log.status === 'selesai' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                              log.status === 'dibatalkan' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                              log.status === 'dikirim' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                              log.status === 'diproses' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}>
                              {log.status?.toUpperCase()}
                            </span>
                            <span className="text-[10px] text-gray-500">{log.date}</span>
                          </div>
                          <p className="text-gray-300 leading-relaxed">{log.note}</p>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              {/* Form Input */}
              <div className="space-y-4 pt-4 border-t border-white/5">
                <h4 className="font-bold text-white text-[11px] uppercase tracking-wider text-gray-400">Tambah Update Progress</h4>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-gray-400 mb-1">Status Paket Baru</label>
                    <select
                      value={newTrackingStatus}
                      onChange={(e) => setNewTrackingStatus(e.target.value)}
                      className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                    >
                      <option value="pending">PENDING (Menunggu)</option>
                      <option value="diproses">DIPROSES (Dikemas / Dipersiapkan)</option>
                      <option value="dikirim">DIKIRIM (Dalam Perjalanan)</option>
                      <option value="selesai">SELESAI (Sampai Tujuan)</option>
                      <option value="dibatalkan">DIBATALKAN</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">Catatan / Detail Lokasi / Deskripsi Progress</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Masukkan deskripsi detail, contoh: 'Barang sedang dikemas penjual' atau 'Paket dikirim dengan nomor resi JNE: JNE123456'"
                      value={newTrackingNote}
                      onChange={(e) => setNewTrackingNote(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-indigo-500/50 text-white"
                    ></textarea>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-white/5 flex gap-3 bg-white/5 justify-end">
              <button
                type="button"
                onClick={() => setSelectedOrderForTracking(null)}
                className="px-4 py-2 border border-white/10 hover:bg-white/10 text-gray-300 font-bold text-xs rounded-xl transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleUpdateTracking}
                disabled={isUpdatingTracking}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-indigo-500/20"
              >
                {isUpdatingTracking && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                Simpan Update
              </button>
            </div>
          </div>
        </div>
      )}

      </main>

      {/* === LOGOUT CONFIRMATION MODAL === */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}>
          <div className="w-full max-w-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden" style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #1a1a2e 100%)' }}>
            {/* Header */}
            <div className="flex items-center gap-3 p-5 border-b border-white/5">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center flex-shrink-0">
                <LogOut className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-white font-bold text-sm">Keluar dari Panel?</h3>
                <p className="text-gray-400 text-xs mt-0.5">Sesi Anda akan diakhiri dan Anda akan diarahkan ke halaman login.</p>
              </div>
            </div>
            {/* Body */}
            <div className="p-5">
              <p className="text-gray-300 text-xs leading-relaxed">
                Apakah Anda yakin ingin keluar dari Panel Merchant InMarketplace?
              </p>
            </div>
            {/* Footer — kedua tombol flex-1 agar lebar sama */}
            <div className="px-5 pb-5 flex gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 py-2.5 border border-white/10 hover:bg-white/10 text-gray-300 font-bold text-xs rounded-xl transition-all active:scale-95"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutModal(false);
                  axios.post('http://localhost:8001/api/auth/logout')
                    .finally(() => {
                      localStorage.removeItem('inmarketplace_token');
                      delete axios.defaults.headers.common['Authorization'];
                      window.location.hash = '#/login';
                    });
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-red-500/20"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}



export default Dashboard;
