import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Input, Button, Tag, Typography, Modal, Select,
  InputNumber, Empty, Badge, Divider, Spin, Tooltip, Drawer, Switch
} from 'antd';
import {
  SearchOutlined, DeleteOutlined, PlusOutlined, MinusOutlined,
  UserOutlined, PrinterOutlined, HistoryOutlined, LogoutOutlined,
  ShoppingCartOutlined, DollarOutlined, CreditCardOutlined,
  ShopOutlined, BarcodeOutlined, WarningOutlined, TagOutlined,
  FileTextOutlined, CloseOutlined, ArrowRightOutlined, InfoCircleOutlined,
  MobileOutlined, BankOutlined, CheckCircleOutlined, SettingOutlined, QrcodeOutlined,
  BellOutlined, DesktopOutlined, LineChartOutlined, InboxOutlined,
  GlobalOutlined, HomeOutlined, TableOutlined,
  PhoneOutlined, WifiOutlined, ThunderboltOutlined, WalletOutlined,
  TrophyOutlined, AppstoreOutlined, ArrowLeftOutlined, ReloadOutlined,
  SyncOutlined, CopyOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { usePosStore } from '../../store/posStore';
import PosPrintReceipt from './PosPrintReceipt';
import { useAntMessage, useAntModal } from '../../hooks/useAntMessage';
import { useAuthStore, getApiBaseURL, getStorageURL } from '../../store/authStore';

const { Text, Title } = Typography;

const fmt = (n) => {
  const num = Number(n || 0);
  return num < 0 ? `-Rp ${Math.abs(num).toLocaleString('id-ID')}` : `Rp ${num.toLocaleString('id-ID')}`;
};

// Compute active payment methods dinamis dari store settings
const getActivePaymentMethods = (settings) => {
  const s = settings?.settings ?? {};
  const methods = [];
  if (s.payment_cash_active !== false) {
    methods.push({ key: 'cash', label: 'Tunai', icon: <DollarOutlined style={{ fontSize: 20 }} />, color: '#10b981' });
  }
  if (s.payment_qris_manual_active) {
    methods.push({ key: 'qris_manual', label: 'QRIS Manual', icon: <MobileOutlined style={{ fontSize: 20 }} />, color: '#7c3aed' });
  }
  if (s.payment_bank_active) {
    methods.push({ key: 'bank_transfer', label: 'Transfer Bank', icon: <BankOutlined style={{ fontSize: 20 }} />, color: '#0891b2' });
  }
  if (s.payment_ipaymu_active) {
    methods.push({ key: 'ipaymu', label: 'QRIS / Online (Duitku)', icon: <MobileOutlined style={{ fontSize: 20 }} />, color: '#d97706' });
  }
  if (settings?.qris_status === 'approved' && settings?.has_shared_qris && s.payment_qris_shared_active) {
    methods.push({ key: 'qris_shared', label: 'QRIS Terpusat (InKasir)', icon: <MobileOutlined style={{ fontSize: 20 }} />, color: '#f97316' });
  }
  return methods;
};

// Helper to get abbreviation from product name
const getProductAbbreviation = (name) => {
  if (!name) return '??';
  const cleanName = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleanName.split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
  return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
};

// Helper to get dynamic pastel background & text color based on hash of product name
const getProductPlaceholderColors = (name) => {
  if (!name) return { bg: '#f1f5f9', text: '#64748b' };
  
  // Pastel presets (beautiful UI design)
  const presets = [
    { bg: '#eff6ff', text: '#1e40af' }, // Blue
    { bg: '#ecfdf5', text: '#065f46' }, // Green
    { bg: '#fef2f2', text: '#991b1b' }, // Red
    { bg: '#fffbeb', text: '#92400e' }, // Amber
    { bg: '#faf5ff', text: '#6b21a8' }, // Purple
    { bg: '#f5f3ff', text: '#5b21b6' }, // Indigo
    { bg: '#ecfeff', text: '#155e75' }, // Cyan
    { bg: '#f0fdf4', text: '#166534' }, // Emerald
    { bg: '#fdf2f8', text: '#9d174d' }, // Pink
    { bg: '#fff1f2', text: '#9f1239' }, // Rose
  ];
  
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  const index = Math.abs(hash) % presets.length;
  return presets[index];
};

const getProviderFromNumber = (phone) => {
  if (!phone) return null;
  let clean = phone.replace(/[^0-9]/g, '');
  if (clean.startsWith('62')) {
    clean = '0' + clean.slice(2);
  } else if (clean.startsWith('0062')) {
    clean = '0' + clean.slice(4);
  }
  if (clean.length < 4) return null;
  const prefix = clean.substring(0, 4);

  const telkomsel = ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'];
  const indosat = ['0814', '0815', '0816', '0855', '0856', '0857', '0858'];
  const xl = ['0817', '0818', '0819', '0859', '0877', '0878'];
  const axis = ['0831', '0832', '0833', '0838'];
  const tri = ['0895', '0896', '0897', '0898', '0899'];
  const smartfren = ['0881', '0882', '0883', '0886', '0887', '0888', '0889'];

  if (telkomsel.includes(prefix)) return 'telkomsel';
  if (indosat.includes(prefix)) return 'indosat';
  if (xl.includes(prefix)) return 'xl';
  if (axis.includes(prefix)) return 'axis';
  if (tri.includes(prefix)) return 'tri';
  if (smartfren.includes(prefix)) return 'smartfren';

  return null;
};

const getProviderDisplayName = (provider) => {
  switch (provider) {
    case 'telkomsel': return 'Telkomsel';
    case 'indosat': return 'Indosat Ooredoo (IM3)';
    case 'xl': return 'XL Axiata';
    case 'axis': return 'Axis';
    case 'tri': return 'Tri (3)';
    case 'smartfren': return 'Smartfren';
    default: return provider;
  }
};


export default function PosCashier() {
  const navigate = useNavigate();
  const { user: authUser } = useAuthStore();
  const { posUser, posToken, register, setRegister, logoutPos } = usePosStore();
  const message = useAntMessage();
  const modal = useAntModal();
  const searchRef = useRef(null);

  // State
  const [activeView, setActiveView] = useState('register');
  const [ppobCategories, setPpobCategories] = useState([]);
  const [selectedPpobCategory, setSelectedPpobCategory] = useState(null);
  const [ppobProducts, setPpobProducts] = useState([]);
  const [loadingPpobProducts, setLoadingPpobProducts] = useState(false);
  const [ppobCustomerNo, setPpobCustomerNo] = useState('');
  const [ppobZoneId, setPpobZoneId] = useState('');
  const [selectedPpobBrand, setSelectedPpobBrand] = useState(null);
  const [ppobNickname, setPpobNickname] = useState(null);
  const [verifyingGameId, setVerifyingGameId] = useState(false);
  const [ppobSearchQuery, setPpobSearchQuery] = useState('');
  const [selectedPpobProduct, setSelectedPpobProduct] = useState(null);
  const [ppobCheckoutOpen, setPpobCheckoutOpen] = useState(false);
  const [ppobPaymentMethod, setPpobPaymentMethod] = useState('cash');
  const [ppobCashInput, setPpobCashInput] = useState(0);
  const [checkingOutPpob, setCheckingOutPpob] = useState(false);

  // Custom PPOB states
  const [activePpobView, setActivePpobView] = useState('menu'); // 'menu', 'service', 'history'
  const [ppobHistory, setPpobHistory] = useState([]);
  const [loadingPpobHistory, setLoadingPpobHistory] = useState(false);
  const [ppobHistoryPagination, setPpobHistoryPagination] = useState({ current: 1, total: 0, pageSize: 15 });
  const [ppobHistorySearch, setPpobHistorySearch] = useState('');

  const activePpobCat = ppobCategories.find((c) => c.id === selectedPpobCategory);
  const isCellularCategory = !!(activePpobCat && (
    activePpobCat.slug === 'pulsa' || 
    activePpobCat.slug === 'paket-data' ||
    activePpobCat.name.toLowerCase().includes('pulsa') ||
    activePpobCat.name.toLowerCase().includes('data') ||
    activePpobCat.name.toLowerCase().includes('internet')
  ));

  const detectedProvider = getProviderFromNumber(ppobCustomerNo);

  const doesProductMatchProvider = (prod, provider) => {
    if (!provider) return true;
    const brand = (prod.brand || '').toLowerCase();
    const name = (prod.name || '').toLowerCase();
    
    switch (provider) {
      case 'telkomsel':
        return brand.includes('telkomsel') || name.includes('telkomsel') || name.includes('simpati') || name.includes('kartu as') || name.includes('loop') || name.includes('by.u') || name.includes('byu') || name.includes('halo');
      case 'indosat':
        return brand.includes('indosat') || brand.includes('im3') || name.includes('indosat') || name.includes('im3') || name.includes('mentari') || name.includes('ooredoo');
      case 'xl':
        return brand.includes('xl') || name.includes('xl');
      case 'axis':
        return brand.includes('axis') || name.includes('axis');
      case 'tri':
        return brand.includes('tri') || brand.includes('three') || brand === '3' || name.includes('tri') || name.includes('three') || name.includes('hutchison');
      case 'smartfren':
        return brand.includes('smartfren') || brand.includes('smart') || name.includes('smartfren') || name.includes('smart');
      default:
        return true;
    }
  };

  const filteredPpobProducts = isCellularCategory && detectedProvider
    ? ppobProducts.filter((prod) => doesProductMatchProvider(prod, detectedProvider))
    : ppobProducts;

  const [cart, setCart] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [member, setMember] = useState(null);
  const [memberPhone, setMemberPhone] = useState('');
  const [discount, setDiscount] = useState(0);
  const [note, setNote] = useState('');
  const [pointConfig, setPointConfig] = useState(null);
  const [usePoints, setUsePoints] = useState(false);
  const [pointsRedeemed, setPointsRedeemed] = useState(0);

  // Member Points OTP States
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef(null);

  // Modals
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [registeringMember, setRegisteringMember] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberPhone, setNewMemberPhone] = useState('');
  const [savingMember, setSavingMember] = useState(false);
  const [variantModalProduct, setVariantModalProduct] = useState(null); // produk yang sedang dipilih variannya
  const [receiptData, setReceiptData] = useState(null);
  const [payMethod, setPayMethod] = useState('cash');
  const [cashInput, setCashInput] = useState(0);
  const [paying, setPaying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [actualCash, setActualCash] = useState(0);
  const [storeSettings, setStoreSettings] = useState(null);

  // ── FnB state ─────────────────────────────────────
  const [orderType, setOrderType]       = useState(null); // 'dine_in' | 'takeaway' | null
  const [tableNumber, setTableNumber]   = useState('');   // nomor meja
  const [tableModalOpen, setTableModalOpen] = useState(false);

  // iPaymu payment state
  const [ipaymuModalOpen, setIpaymuModalOpen] = useState(false);
  const [ipaymuData, setIpaymuData] = useState(null); // { url, ipaymu_id, transaction_id }
  const [ipaymuStatus, setIpaymuStatus] = useState('pending'); // 'pending'|'paid'|'failed'
  const [ipaymuChecking, setIpaymuChecking] = useState(false);

  // Orders Drawer
  const [lookupModalOpen, setLookupModalOpen] = useState(false);
  const [lookupSearchQuery, setLookupSearchQuery] = useState('');
  const [lookupProducts, setLookupProducts] = useState([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const lookupInputRef = useRef(null);

  const [ordersOpen, setOrdersOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersSearch, setOrdersSearch] = useState('');

  // ── Table / QR Order Scanner States ────────────────
  const [tableOrderModalOpen, setTableOrderModalOpen] = useState(false);
  const [tableOrderSearch, setTableOrderSearch] = useState('');
  const [pendingTableOrders, setPendingTableOrders] = useState([]);
  const [loadingTableOrders, setLoadingTableOrders] = useState(false);
  const [loadedTableOrderId, setLoadedTableOrderId] = useState(null);

  // ── Table Status Panel ─────────────────────────────
  const [tableStatusModalOpen, setTableStatusModalOpen] = useState(false);
  const [allTables, setAllTables] = useState([]);
  const [loadingAllTables, setLoadingAllTables] = useState(false);
  const [updatingTableId, setUpdatingTableId] = useState(null);

  const posAxios = useCallback(() => {
    const inst = axios.create({
      baseURL: getApiBaseURL(),
      timeout: 20000, // 20 detik timeout untuk mencegah spinner menggantung selamanya (loading terus)
      headers: { Accept: 'application/json' }
    });
    inst.defaults.headers.common['Authorization'] = `Bearer ${posToken}`;
    
    // Interceptor untuk menangani token kadaluarsa / tidak sah (401 Unauthorized)
    inst.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          logoutPos();
          navigate('/pos/login', { replace: true });
        }
        return Promise.reject(error);
      }
    );
    return inst;
  }, [posToken, logoutPos, navigate]);

  const startCountdown = () => {
    setCountdown(60);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const sendPointOtp = async () => {
    if (!member) return;
    setSendingOtp(true);
    try {
      const { data } = await posAxios().post(`/pos/members/${member.id}/send-point-otp`);
      message.success(data.message || 'OTP WhatsApp berhasil dikirim.');
      setOtpModalVisible(true);
      setOtpInput('');
      startCountdown();
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal mengirim OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyPointOtp = async () => {
    if (!member || !otpInput.trim()) return;
    if (otpInput.length !== 6) {
      message.error('Kode OTP harus 6 digit.');
      return;
    }
    setVerifyingOtp(true);
    try {
      const { data } = await posAxios().post(`/pos/members/${member.id}/verify-point-otp`, {
        otp_code: otpInput
      });
      if (data.verified) {
        setUsePoints(true);
        // Default to redeem all points or up to max allowed points
        const maxPoints = Math.min(
          Number(member.total_points || 0),
          Math.floor((subtotalAfterDiscount + taxAmount) * ((pointConfig.max_redeem_percent || 100) / 100) / (pointConfig.redeem_rate || 1000))
        );
        setPointsRedeemed(maxPoints);
        setOtpModalVisible(false);
        message.success('OTP terverifikasi. Poin member berhasil diterapkan!');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Kode OTP salah atau kedaluwarsa.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  // branch_id dari register yang sudah tersimpan
  const branchId = register?.branch_id ?? posUser?.branch_id ?? null;

  // ── FnB derived state ─────────────────────────────────
  const bizSettings    = storeSettings?.settings ?? {};
  const isFnb          = bizSettings.business_type === 'fnb';
  const fnbOrderType   = bizSettings.fnb_order_type_enabled !== false;
  const fnbTableOn     = bizSettings.fnb_table_enabled !== false;
  const fnbTableCount  = Number(bizSettings.fnb_table_count || 10);
  // Adaptive labels
  const lbProduct  = isFnb ? 'Menu' : 'Produk';
  const lbCart     = isFnb ? 'Pesanan' : 'Current Order';
  const lbNote     = isFnb ? 'Catatan ke Dapur' : 'Notes';
  const lbCustomer = isFnb ? 'Pelanggan / Tamu' : 'Customer';

  useEffect(() => {
    if (!posToken) { navigate('/pos/login', { replace: true }); return; }
    if (!register || register.status !== 'open') { navigate('/pos/register', { replace: true }); return; }
    fetchCategories();
    fetchProducts();
    fetchStoreSettings();
    setTimeout(() => searchRef.current?.focus(), 200);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const fetchStoreSettings = async () => {
    try {
      const [settingsRes, configRes] = await Promise.all([
        posAxios().get('/pos/store-settings'),
        posAxios().get('/pos/member-point-config').catch(() => ({ data: null }))
      ]);
      setStoreSettings(settingsRes.data);
      if (configRes?.data) {
        setPointConfig(configRes.data);
      }
    } catch (err) {
      console.warn('Gagal fetch settings & point config:', err);
    }
  };

  const fetchOrders = async (search = '', isSilent = false) => {
    if (!isSilent) setOrdersLoading(true);
    try {
      const params = search ? { search } : {};
      const { data } = await posAxios().get('/pos/orders', { params });
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Gagal fetch orders:', err?.response?.status);
    } finally {
      if (!isSilent) setOrdersLoading(false);
    }
  };

  // Keyboard: Barcode scanner support (Enter key)
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'F2') { setPayModalOpen(true); e.preventDefault(); }
      if (e.key === 'F4') {
        setLookupModalOpen(true);
        fetchLookupProducts('');
        e.preventDefault();
      }
      if (e.key === 'Escape') {
        setPayModalOpen(false);
        setLookupModalOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (lookupModalOpen) {
      setTimeout(() => {
        lookupInputRef.current?.focus();
      }, 150);
    }
  }, [lookupModalOpen]);

  const handleSearch = (val) => {
    setSearchQuery(val);
    if (activeView === 'ppob') {
      fetchPpobProducts(val, selectedPpobCategory);
    } else {
      fetchProducts(val, selectedCategory);
    }
  };

  const fetchPpobCategories = async () => {
    try {
      const { data } = await posAxios().get('/pos/ppob/categories');
      setPpobCategories(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length > 0) {
        // Set first category active by default if none is active
        setSelectedPpobCategory(prev => {
          const activeId = prev || data[0].id;
          fetchPpobProducts(searchQuery, activeId);
          return activeId;
        });
      }
    } catch (err) {
      console.error('Gagal mengambil kategori PPOB:', err);
      message.error('Gagal mengambil kategori PPOB');
    }
  };

  const fetchPpobProducts = async (search = searchQuery, categoryId = selectedPpobCategory) => {
    setLoadingPpobProducts(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (categoryId) params.category_id = categoryId;

      const { data } = await posAxios().get('/pos/ppob/products', { params });
      setPpobProducts(Array.isArray(data) ? data : (data?.data || []));
    } catch (err) {
      console.error('Gagal mengambil produk PPOB:', err);
      message.error('Gagal mengambil produk PPOB');
    } finally {
      setLoadingPpobProducts(false);
    }
  };

  const handlePpobCheckout = async () => {
    if (!selectedPpobProduct || checkingOutPpob) return;
    const price = selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee));
    
    if (ppobPaymentMethod === 'cash' && (!ppobCashInput || Number(ppobCashInput) < price)) {
      message.warning('Uang yang dimasukkan kurang');
      return;
    }

    setCheckingOutPpob(true);
    try {
      const payload = {
        ppob_product_id: selectedPpobProduct.id,
        customer_no: ppobZoneId ? `${ppobCustomerNo}${ppobZoneId}` : ppobCustomerNo,
        payment_method: ppobPaymentMethod,
        notes: `Transaksi PPOB: ${selectedPpobProduct.name} ke ${ppobZoneId ? `${ppobCustomerNo}(${ppobZoneId})` : ppobCustomerNo}${ppobNickname ? ` (${ppobNickname})` : ''}`
      };

      const { data } = await posAxios().post('/pos/ppob/checkout', payload);
      message.success('Transaksi PPOB berhasil diproses!');
      
      if (storeSettings?.settings?.print_receipt !== false) {
        setReceiptData(data.transaction);
      }
      setPpobCheckoutOpen(false);
      setSelectedPpobProduct(null);
      setPpobCustomerNo('');
      setPpobZoneId('');
      setSelectedPpobBrand(null);
      setPpobNickname(null);
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Transaksi PPOB gagal');
    } finally {
      setCheckingOutPpob(false);
    }
  };

  const handleCheckGameId = async () => {
    if (!ppobCustomerNo.trim()) {
      message.warning('Masukkan Player ID terlebih dahulu');
      return;
    }
    setVerifyingGameId(true);
    setPpobNickname(null);
    try {
      const { data } = await posAxios().post('/pos/ppob/check-game-id', {
        game_code: selectedPpobBrand,
        user_id: ppobCustomerNo,
        zone_id: ppobZoneId || undefined
      });
      if (data && data.nickname) {
        setPpobNickname(data.nickname);
        message.success(`ID Valid: ${data.nickname}`);
      } else {
        message.error('Nickname tidak ditemukan.');
      }
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Gagal memeriksa ID Game. Pastikan ID dan Server benar.');
    } finally {
      setVerifyingGameId(false);
    }
  };

  const fetchPpobHistory = async (page = 1, search = '') => {
    setLoadingPpobHistory(true);
    try {
      const { data } = await posAxios().get('/pos/ppob/transactions', {
        params: {
          page,
          search,
          per_page: 15
        }
      });
      setPpobHistory(data.data || []);
      setPpobHistoryPagination({
        current: data.current_page,
        total: data.total,
        pageSize: data.per_page
      });
    } catch (err) {
      console.error('Gagal mengambil riwayat PPOB:', err);
      message.error('Gagal mengambil riwayat PPOB');
    } finally {
      setLoadingPpobHistory(false);
    }
  };

  const getCategoryFormConfig = (catName) => {
    const name = catName?.toLowerCase() || '';
    if (name.includes('pulsa')) {
      return {
        label: 'Nomor Handphone Penerima',
        placeholder: 'Contoh: 081234567890',
        helpText: 'Masukkan nomor HP penerima pulsa secara teliti.'
      };
    } else if (name.includes('data') || name.includes('internet')) {
      return {
        label: 'Nomor Handphone Paket Data',
        placeholder: 'Contoh: 081234567890',
        helpText: 'Masukkan nomor HP yang ingin diisi paket data.'
      };
    } else if (name.includes('pln') || name.includes('listrik') || name.includes('token')) {
      return {
        label: 'Nomor Meter / ID Pelanggan (PLN)',
        placeholder: 'Contoh: 14032984729',
        helpText: 'Masukkan 11 atau 12 digit nomor meter listrik Anda.'
      };
    } else if (name.includes('money') || name.includes('wallet') || name.includes('e-money')) {
      return {
        label: 'Nomor HP Akun E-Wallet',
        placeholder: 'Contoh: 081234567890 (Gopay/OVO/DANA/ShopeePay)',
        helpText: 'Masukkan nomor HP terdaftar pada akun e-wallet tujuan.'
      };
    } else if (name.includes('game')) {
      return {
        label: 'User ID / Player ID',
        placeholder: 'Contoh: 12345678 (Zone ID: 1234)',
        helpText: 'Masukkan ID Player dan Zone ID (jika ada).'
      };
    } else {
      return {
        label: 'ID Pelanggan / Nomor HP',
        placeholder: 'Masukkan nomor HP atau ID Pelanggan...',
        helpText: 'Masukkan ID Pelanggan atau nomor HP tujuan layanan.'
      };
    }
  };

  const getCategoryBySlugOrName = (slugOrName) => {
    const match = ppobCategories.find(c => 
      c.slug === slugOrName || 
      c.name.toLowerCase().includes(slugOrName.toLowerCase())
    );
    return match ? match.id : null;
  };

  const fetchCategories = async () => {
    try {
      const { data } = await posAxios().get('/pos/categories');
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Gagal mengambil kategori:', err);
      message.error('Gagal mengambil kategori');
    }
  };

  const fetchProducts = async (search = searchQuery, categoryId = selectedCategory) => {
    setLoadingProducts(true);
    try {
      const params = {
        branch_id: branchId,
      };
      if (search) params.search = search;
      if (categoryId) params.category_id = categoryId;

      const { data } = await posAxios().get('/pos/products/search', { params });
      setProducts(Array.isArray(data) ? data : (data?.data || []));
    } catch (err) {
      console.error('Gagal mengambil produk:', err);
      message.error('Gagal mengambil produk');
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchLookupProducts = async (search = '') => {
    setLoadingLookup(true);
    try {
      const params = {
        branch_id: branchId,
      };
      if (search) params.search = search;

      const { data } = await posAxios().get('/pos/products/search', { params });
      setLookupProducts(Array.isArray(data) ? data : (data?.data || []));
    } catch (err) {
      console.error('Gagal memuat pencarian produk lookup:', err);
      message.error('Gagal memuat produk');
    } finally {
      setLoadingLookup(false);
    }
  };

  const addToCart = (product, variant = null) => {
    if (product.variants && product.variants.length > 0 && !variant) {
      setVariantModalProduct(product);
      return;
    }

    setVariantModalProduct(null);

    const variantId = variant ? variant.variant_id : null;
    const key = product.id + (variantId ? '-' + variantId : '');
    const existingIndex = cart.findIndex(item => item.key === key);
    const basePrice = variant ? Number(variant.price) : Number(product.sell_price);
    const wsPrice = product.wholesale_price ? Number(product.wholesale_price) : null;
    const wsMinQty = product.wholesale_min_qty ? Number(product.wholesale_min_qty) : null;
    const name = variant ? `${product.name} (${variant.label})` : product.name;
    const maxStock = variant ? variant.stock : product.stock_quantity;

    const getCartItemUnitPrice = (item, qty) => {
      if (item.wholesale_price && item.wholesale_min_qty && qty >= item.wholesale_min_qty) {
        return item.wholesale_price;
      }
      return item.sell_price;
    };

    if (existingIndex > -1) {
      const newQty = cart[existingIndex].quantity + 1;
      if (maxStock !== null && newQty > maxStock) {
        message.warning(`Stok tidak mencukupi. Maksimal: ${maxStock}`);
        return;
      }
      const updatedCart = [...cart];
      updatedCart[existingIndex].quantity = newQty;
      
      const currentItem = updatedCart[existingIndex];
      const activeUnitPrice = getCartItemUnitPrice(currentItem, newQty);
      updatedCart[existingIndex].unit_price = activeUnitPrice;
      updatedCart[existingIndex].subtotal = newQty * activeUnitPrice;
      
      setCart(updatedCart);
    } else {
      if (maxStock !== null && maxStock <= 0) {
        message.warning('Stok habis');
        return;
      }
      const initialQty = 1;
      const initialItem = {
        key,
        product_id: product.id,
        variant_id: variantId,
        name,
        unit_price: basePrice,
        quantity: initialQty,
        subtotal: basePrice,
        stock_quantity: maxStock,
        wholesale_price: wsPrice,
        wholesale_min_qty: wsMinQty,
        sell_price: basePrice,
        unit: product.unit
      };
      
      const activeUnitPrice = getCartItemUnitPrice(initialItem, initialQty);
      initialItem.unit_price = activeUnitPrice;
      initialItem.subtotal = initialQty * activeUnitPrice;

      setCart([...cart, initialItem]);
    }
  };

  const updateQty = (key, quantity) => {
    if (quantity <= 0) {
      removeFromCart(key);
      return;
    }

    const index = cart.findIndex(item => item.key === key);
    if (index === -1) return;

    const item = cart[index];
    const maxStock = item.stock_quantity;

    if (maxStock !== null && quantity > maxStock) {
      message.warning(`Stok tidak mencukupi. Maksimal: ${maxStock}`);
      return;
    }

    const getCartItemUnitPrice = (item, qty) => {
      if (item.wholesale_price && item.wholesale_min_qty && qty >= item.wholesale_min_qty) {
        return item.wholesale_price;
      }
      return item.sell_price;
    };

    const updatedCart = [...cart];
    updatedCart[index].quantity = quantity;
    
    const activeUnitPrice = getCartItemUnitPrice(item, quantity);
    updatedCart[index].unit_price = activeUnitPrice;
    updatedCart[index].subtotal = quantity * activeUnitPrice;
    
    setCart(updatedCart);
  };

  const removeFromCart = (key) => {
    setCart(cart.filter(item => item.key !== key));
  };

  const clearCart = () => {
    setCart([]);
    setMember(null);
    setMemberPhone('');
    setDiscount(0);
    setNote('');
    setUsePoints(false);
    setPointsRedeemed(0);
    setLoadedTableOrderId(null);
  };

  // ── Table / QR Order Scanner Actions ───────────────
  const fetchPendingTableOrders = async () => {
    setLoadingTableOrders(true);
    try {
      const { data } = await posAxios().get('/admin/table-orders');
      if (data.success && data.data) {
        setPendingTableOrders(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch table orders:', err);
      message.error('Gagal memuat pesanan meja');
    } finally {
      setLoadingTableOrders(false);
    }
  };

  const openTableOrderScanner = () => {
    setTableOrderSearch('');
    setTableOrderModalOpen(true);
    fetchPendingTableOrders();
  };

  const fetchAllTables = async () => {
    setLoadingAllTables(true);
    try {
      const { data } = await posAxios().get('/admin/restaurant-tables');
      if (data.success && data.data) setAllTables(data.data);
    } catch (err) {
      message.error('Gagal memuat data meja');
    } finally {
      setLoadingAllTables(false);
    }
  };

  const openTableStatusModal = () => {
    setTableStatusModalOpen(true);
    fetchAllTables();
  };

  const quickUpdateTableStatus = async (tableId, newStatus) => {
    setUpdatingTableId(tableId);
    try {
      await posAxios().patch(`/admin/restaurant-tables/${tableId}/status`, { status: newStatus });
      setAllTables(prev => prev.map(t => t.id === tableId ? { ...t, status: newStatus } : t));
      const label = newStatus === 'available' ? 'Meja berhasil dikosongkan ✓' : newStatus === 'occupied' ? 'Meja ditandai Terisi' : 'Meja ditandai Dipesan';
      message.success(label);
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal mengubah status meja');
    } finally {
      setUpdatingTableId(null);
    }
  };

  const loadTableOrder = (order) => {
    // 1. Map order items to cashier cart items
    const newCart = order.items.map(item => {
      const product = products.find(p => p.id === item.product_id);
      const variant = product?.variants?.find(v => v.id === item.variant_id);
      
      const key = item.variant_id 
        ? `${item.product_id}-${item.variant_id}` 
        : `${item.product_id}`;
        
      const maxStock = variant ? Number(variant.stock_quantity) : (product ? Number(product.stock_quantity) : 9999);
      const wsPrice = product ? Number(product.wholesale_price) : 0;
      const wsMinQty = product ? Number(product.wholesale_min_qty) : 0;
      
      return {
        key,
        product_id: item.product_id,
        variant_id: item.variant_id,
        name: item.product_name,
        unit_price: Number(item.unit_price),
        quantity: Number(item.quantity),
        subtotal: Number(item.unit_price) * Number(item.quantity),
        stock_quantity: maxStock,
        wholesale_price: wsPrice,
        wholesale_min_qty: wsMinQty,
        sell_price: Number(item.unit_price),
        unit: product?.unit || 'pcs'
      };
    });

    // 2. Set states
    setCart(newCart);
    setTableNumber(order.table_number || '');
    setOrderType(order.order_type || 'dine_in');
    
    // Parse customer name from notes: e.g. "Self-Order: Budi" -> "Budi"
    let custName = '';
    if (order.notes && order.notes.startsWith('Self-Order: ')) {
      custName = order.notes.replace('Self-Order: ', '');
    } else {
      custName = order.notes || '';
    }
    setNote(custName);
    setLoadedTableOrderId(order.id);
    
    // Close modal
    setTableOrderModalOpen(false);
    message.success(`Pesanan Meja ${order.table_number} (${custName}) berhasil dimuat!`);
  };

  const handleTableOrderSearchSubmit = () => {
    const q = tableOrderSearch.toLowerCase().trim();
    if (!q) return;
    
    // Filter matches
    const matches = pendingTableOrders.filter(order => {
      const queueStr = `#${order.queue_number}`;
      const txCode = order.transaction_code.toLowerCase();
      const tableNum = (order.table_number || '').toLowerCase();
      const noteStr = (order.notes || '').toLowerCase();
      return queueStr.includes(q) || txCode.includes(q) || tableNum.includes(q) || noteStr.includes(q) || order.queue_number.toString() === q;
    });
    
    if (matches.length === 1) {
      loadTableOrder(matches[0]);
    } else if (matches.length > 1) {
      message.info(`Ditemukan ${matches.length} antrean yang cocok. Silakan pilih salah satu.`);
    } else {
      message.warning('Antrean tidak ditemukan.');
    }
  };

  const handleFindMember = async () => {
    if (!memberPhone.trim()) {
      message.warning('Masukkan nomor telepon member');
      return;
    }
    try {
      const { data } = await posAxios().post('/pos/members/find', { phone: memberPhone });
      setMember(data);
      setUsePoints(false);
      setPointsRedeemed(0);
      message.success(`Member ditemukan: ${data.name}`);
      setMemberModalOpen(false);
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Member tidak ditemukan');
    }
  };

  const handleCreateMember = async () => {
    if (!newMemberName.trim()) {
      message.warning('Masukkan nama lengkap member');
      return;
    }
    if (!newMemberPhone.trim()) {
      message.warning('Masukkan nomor telepon member');
      return;
    }
    setSavingMember(true);
    try {
      const { data } = await posAxios().post('/pos/members', {
        name: newMemberName,
        phone: newMemberPhone,
        is_active: 1
      });
      setMember(data.member);
      setUsePoints(false);
      setPointsRedeemed(0);
      message.success('Member baru berhasil didaftarkan & diterapkan!');
      setMemberModalOpen(false);
      setRegisteringMember(false);
      setNewMemberName('');
      setNewMemberPhone('');
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Gagal mendaftarkan member baru');
    } finally {
      setSavingMember(false);
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      message.warning('Keranjang belanja kosong');
      return;
    }

    setPaying(true);
    try {
      const payload = {
        items: cart.map(item => ({
          product_id:      item.product_id,
          variant_id:      item.variant_id ?? null,
          quantity:        item.quantity,
          unit_price:      item.unit_price,
          discount_amount: 0,
        })),
        member_id: member?.id || null,
        tax_amount: taxAmount,
        discount_amount: discount + memberDiscount,
        discount_type: 'nominal',
        point_value: pointValue,
        payments: [
          {
            // amount = net kas yang masuk ke laci (Harga Barang, bukan uang diserahkan pelanggan)
            // paid_amount & change_amount di transaksi menyimpan info lengkap untuk struk
            method: payMethod,
            amount: grandTotal
          }
        ],
        // paid_amount = uang diserahkan pelanggan (untuk struk & perhitungan kembalian)
        paid_amount: payMethod === 'cash' ? Number(cashInput) : grandTotal,
        notes: note || null,
        branch_id: branchId,
        // FnB fields
        order_type:   orderType   || null,
        table_number: tableNumber || null,
        table_order_id: loadedTableOrderId || null,
      };

      const { data } = await posAxios().post('/pos/checkout', payload);

      // iPaymu: tampilkan QR modal (gunakan flag is_ipaymu, bukan cek URL karena bisa falsy)
      if (data.is_ipaymu === true) {
        const savedTotal = grandTotal; // simpan sebelum clearCart membuat grandTotal = 0
        setIpaymuData({
          url: data.ipaymu_url,
          qr_string: data.qr_string, // ← simpan qr_string di sini
          ipaymu_id: data.ipaymu_id,
          transaction_id: data.transaction?.id,
          total: data.payment_amount || savedTotal,         // ← nominal dari gateway (termasuk admin)
          admin_fee: data.admin_fee || 0,
          is_shared: payMethod === 'qris_shared',
        });
        setIpaymuStatus('pending');
        setIpaymuModalOpen(true);
        setPayModalOpen(false);
        clearCart();
        fetchProducts();
        return;
      }

      message.success('Transaksi berhasil!');
      if (storeSettings?.settings?.print_receipt !== false) {
        setReceiptData(data.transaction);
      }
      setPayModalOpen(false);
      clearCart();
      fetchProducts();
    } catch (err) {
      console.error(err);
      const isTimeout = err.code === 'ECONNABORTED' || err.message?.includes('timeout');
      message.error(isTimeout ? 'Koneksi lambat/timeout. Silakan coba klik Selesai lagi.' : (err.response?.data?.message || 'Transaksi gagal diproses'));
    } finally {
      setPaying(false);
    }
  };

  const handleCheckIpaymuStatus = async () => {
    if (!ipaymuData?.transaction_id) return;
    setIpaymuChecking(true);
    try {
      const { data } = await posAxios().get(`/pos/ipaymu/check-status/${ipaymuData.transaction_id}`);
      if (data.status === 'paid') {
        setIpaymuStatus('paid');
        message.success('Pembayaran dikonfirmasi! Transaksi selesai.');
        setTimeout(() => {
          setIpaymuModalOpen(false);
          if (storeSettings?.settings?.print_receipt !== false) {
            setReceiptData(data.transaction);
          }
          setIpaymuData(null);
          fetchProducts();
          fetchOrders();
        }, 1500);
      } else {
        message.info('Pembayaran belum diterima. Silakan coba lagi.');
      }
    } catch (err) {
      message.error(ipaymuData?.is_shared ? 'Gagal cek status pembayaran QRIS.' : 'Gagal cek status pembayaran Duitku.');
    } finally {
      setIpaymuChecking(false);
    }
  };

  const checkIpaymuStatusSilently = async () => {
    if (!ipaymuData?.transaction_id || ipaymuStatus === 'paid') return;
    try {
      const { data } = await posAxios().get(`/pos/ipaymu/check-status/${ipaymuData.transaction_id}`);
      if (data.status === 'paid') {
        setIpaymuStatus('paid');
        message.success('Pembayaran dikonfirmasi! Transaksi selesai.');
        setTimeout(() => {
          setIpaymuModalOpen(false);
          if (storeSettings?.settings?.print_receipt !== false) {
            setReceiptData(data.transaction);
          }
          setIpaymuData(null);
          fetchProducts();
          fetchOrders();
        }, 1500);
      }
    } catch (err) {
      console.log('Silent check status error:', err);
    }
  };

  useEffect(() => {
    let intervalId = null;
    if (ipaymuModalOpen && ipaymuData?.transaction_id && ipaymuStatus !== 'paid') {
      intervalId = setInterval(() => {
        checkIpaymuStatusSilently();
      }, 3000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [ipaymuModalOpen, ipaymuData, ipaymuStatus]);

  // Poll orders every 10 seconds for the badge
  useEffect(() => {
    fetchOrders('', true);
    const interval = setInterval(() => {
      fetchOrders('', true);
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleCloseRegister = async () => {
    setClosing(true);
    try {
      const payload = {
        actual_cash: Number(actualCash),
        closing_notes: note || '',
        branch_id: branchId
      };

      const { data } = await posAxios().post('/pos/register/close', payload);
      message.success('Shift kasir berhasil ditutup.');
      setRegister(null);
      setCloseModalOpen(false);
      navigate('/pos/register', { replace: true });
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Gagal menutup kasir');
    } finally {
      setClosing(false);
    }
  };

  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const memberDiscountRate = Number(member?.discount_rate || member?.tier?.discount_rate || 0);
  const memberDiscount = Math.round(subtotal * (memberDiscountRate / 100));

  // Store-level tax (PPN / pajak daerah)
  const txSettings     = storeSettings?.settings ?? {};
  const taxEnabled     = !!txSettings.tax_enabled;                       // loose check — handle true/1/"1"
  const taxRate        = parseFloat(txSettings.tax_rate || 0);
  const taxType        = txSettings.tax_type || 'exclusive'; // 'exclusive' | 'inclusive'
  const taxLabel       = txSettings.tax_label || txSettings.receipt_tax_label || 'Pajak';
  const subtotalAfterDiscount = Math.max(0, subtotal - discount - memberDiscount);
  const taxAmount = (taxEnabled && taxRate > 0 && taxType === 'exclusive')
    ? Math.round(subtotalAfterDiscount * (taxRate / 100))
    : 0;

  // Calculate points redemption
  const maxPointsAllowed = pointConfig?.is_enabled && pointConfig?.allow_redeem
    ? Math.min(
        Number(member?.total_points || 0),
        Math.floor((subtotalAfterDiscount + taxAmount) * ((pointConfig?.max_redeem_percent || 100) / 100) / (pointConfig?.redeem_rate || 1000))
      )
    : 0;
  const actualPointsRedeemed = Math.min(pointsRedeemed, maxPointsAllowed);
  const pointValue = usePoints ? actualPointsRedeemed * (pointConfig?.redeem_rate || 1000) : 0;
  const grandTotal = Math.max(0, subtotalAfterDiscount + taxAmount - pointValue);

  const change = cashInput - grandTotal;

  // ─── Cashier Custom Theme Options ───
  const settings = storeSettings?.settings ?? {};
  const themePrimary = settings.kasir_primary_color || '#C23A00';
  const themeBg = settings.kasir_bg_color || '#FDFCFB';
  const themeMode = settings.kasir_theme_mode || 'light';
  const isDark = themeMode === 'dark';
  const layout = settings.kasir_product_layout || 'grid';
  const cardSize = settings.kasir_card_size || 'medium';
  const showImg = settings.kasir_show_product_image !== false;
  const btnStyle = settings.kasir_button_style || 'solid';
  const showCashierName = settings.kasir_show_cashier_name !== false;

  const actualBg = isDark ? '#121212' : themeBg;
  const panelBg  = isDark ? '#1e1e1e' : '#ffffff';
  const textColor = isDark ? '#ffffff' : '#2A1C15';
  const subText   = isDark ? '#a0a0a0' : '#8A7A71';
  const borderC   = isDark ? '#2c2c2c' : '#F4EAE1';
  const inputBg   = isDark ? '#2c2c2c' : '#FFFFFF';

  // Card scaling configurations
  const cardPad = cardSize === 'small' ? '10px' : cardSize === 'large' ? '20px' : '16px';
  const cardFont = cardSize === 'small' ? 12 : cardSize === 'large' ? 16 : 14;
  const cardImageHeight = cardSize === 'small' ? 100 : cardSize === 'large' ? 180 : 140;

  const getThemeBtnStyle = (isActive = true) => {
    if (!isActive) return { background: isDark ? '#2c2c2c' : '#E2E8F0', color: subText, border: 'none' };
    if (btnStyle === 'outline') return { background: 'transparent', border: `2px solid ${themePrimary}`, color: themePrimary };
    if (btnStyle === 'rounded') return { background: themePrimary, color: '#ffffff', borderRadius: 999, border: 'none' };
    return { background: themePrimary, color: '#ffffff', borderRadius: 8, border: 'none' };
  };

  const getThemeBtnTextStyle = (isActive = true) => {
    if (!isActive) return { color: subText };
    if (btnStyle === 'outline') return { color: themePrimary };
    return { color: '#ffffff' };
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      background: actualBg,
      color: textColor,
      fontFamily: '"Outfit", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      overflow: 'hidden'
    }}>
      {/* ============ TOP HEADER BAR ============ */}
      <div style={{
        height: 64,
        padding: '0 24px',
        background: panelBg,
        borderBottom: `1px solid ${borderC}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 20,
        flexShrink: 0
      }}>
        {/* Brand Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {storeSettings?.logo && (
            <img
              src={storeSettings.logo}
              alt="logo"
              style={{ height: 32, objectFit: 'contain' }}
            />
          )}
          <span style={{
            fontSize: 20,
            fontWeight: 800,
            color: themePrimary,
            letterSpacing: '-0.03em',
            maxWidth: 180,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {storeSettings?.name || 'POS Kasir'}
          </span>
        </div>

        {/* Center Search Input */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          <Input
            ref={searchRef}
            size="large"
            prefix={<SearchOutlined style={{ color: subText, marginRight: 6 }} />}
            placeholder="Search products..."
            value={searchQuery}
            onChange={e => handleSearch(e.target.value)}
            style={{
              width: 400,
              background: isDark ? '#0f172a' : '#f1f5f9',
              border: `1px solid ${borderC}`,
              borderRadius: 9999,
              padding: '8px 16px',
              fontSize: 14,
              color: textColor,
            }}
            allowClear
          />
        </div>

        {/* Right Info Widgets */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Button
            type="text"
            icon={<BellOutlined style={{ fontSize: 18, color: subText }} />}
            style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: textColor }}
          />
          <Button
            type="text"
            icon={<SettingOutlined style={{ fontSize: 18, color: subText }} />}
            style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: textColor }}
          />
          
          <div style={{ width: 1, height: 24, background: borderC }} />

          {/* Cashier profile avatar */}
          {showCashierName && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: textColor, lineHeight: 1.2 }}>{posUser?.name || 'Cashier'}</div>
                <div style={{ fontSize: 11, color: subText }}>Cashier</div>
              </div>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: themePrimary,
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 14
              }}>
                {(posUser?.name || 'C').charAt(0).toUpperCase()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============ BOTTOM CONTENT BODY ============ */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        
        {/* ============ LEFT: Sidebar Navigation ============ */}
        <div style={{
          width: 260,
          background: actualBg,
          borderRight: `1px solid ${borderC}`,
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexShrink: 0
        }}>
          {/* Top sidebar content */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Station Badge */}
            <div style={{
              background: panelBg,
              border: `1px solid ${borderC}`,
              borderRadius: 12,
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 12
            }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: isDark ? '#0f172a' : '#FDF3EE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ShopOutlined style={{ color: themePrimary, fontSize: 18 }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13, color: textColor }}>
                  {register?.branch?.name || posUser?.branch?.name || 'Station 01'}
                </div>
                <div style={{ fontSize: 11, color: subText, marginTop: 1 }}>Main Floor</div>
              </div>
            </div>

            {/* Menu List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                onClick={() => { setActiveView('register'); setSearchQuery(''); fetchProducts('', null); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: activeView === 'register' ? themePrimary : 'transparent',
                  color: activeView === 'register' ? '#ffffff' : subText,
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: 'pointer',
                  width: '100%',
                  textAlign: 'left',
                  transition: 'all 0.15s'
                }}
                onMouseEnter={e => { if (activeView !== 'register') { e.currentTarget.style.background = isDark ? '#334155' : '#f1f5f9'; e.currentTarget.style.color = textColor; } }}
                onMouseLeave={e => { if (activeView !== 'register') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = subText; } }}
              >
                <DesktopOutlined style={{ fontSize: 16 }} />
                <span>Register</span>
              </button>

              {/* {storeSettings?.ppob_enabled !== false && (
                <button
                  onClick={() => { setActiveView('ppob'); setSearchQuery(''); fetchPpobCategories(); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: activeView === 'ppob' ? themePrimary : 'transparent',
                    color: activeView === 'ppob' ? '#ffffff' : subText,
                    fontWeight: 600,
                    fontSize: 14,
                    cursor: 'pointer',
                    width: '100%',
                    textAlign: 'left',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { if (activeView !== 'ppob') { e.currentTarget.style.background = isDark ? '#334155' : '#f1f5f9'; e.currentTarget.style.color = textColor; } }}
                  onMouseLeave={e => { if (activeView !== 'ppob') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = subText; } }}
                >
                  <MobileOutlined style={{ fontSize: 16 }} />
                  <span>PPOB Transaksi</span>
                </button>
              )} */}

              <button
                onClick={() => { setLookupModalOpen(true); fetchLookupProducts(''); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: 'transparent',
                  color: subText,
                  fontWeight: 500,
                  fontSize: 14,
                  cursor: 'pointer',
                  width: '100%',
                  textAlign: 'left',
                  transition: 'all 0.15s'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = isDark ? '#334155' : '#f1f5f9'; e.currentTarget.style.color = textColor; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = subText; }}
              >
                <SearchOutlined style={{ fontSize: 16 }} />
                <span>Cek Harga & Stok <span style={{ fontSize: 10, color: subText, marginLeft: 4 }}>(F4)</span></span>
              </button>

              {isFnb && (
                <button
                  onClick={openTableOrderScanner}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: 'transparent',
                    color: '#f06209',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer',
                    width: '100%',
                    textAlign: 'left',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = isDark ? '#334155' : '#fff2eb'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <QrcodeOutlined style={{ fontSize: 16, color: '#f06209' }} />
                  <span>Cari Antrean QR Resto</span>
                </button>
              )}

              {isFnb && (
                <button
                  onClick={openTableStatusModal}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: 'transparent',
                    color: '#10b981',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer',
                    width: '100%',
                    textAlign: 'left',
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = isDark ? '#334155' : '#f0fdf4'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <TableOutlined style={{ fontSize: 16, color: '#10b981' }} />
                  <span>Status Meja Resto</span>
                </button>
              )}

              <button
                onClick={() => { setOrdersOpen(true); fetchOrders(); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: 'transparent',
                  color: subText,
                  fontWeight: 500,
                  fontSize: 14,
                  cursor: 'pointer',
                  width: '100%',
                  transition: 'all 0.15s'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = isDark ? '#334155' : '#f1f5f9'; e.currentTarget.style.color = textColor; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = subText; }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <HistoryOutlined style={{ fontSize: 16 }} />
                  <span>Orders</span>
                </div>
                {orders.filter(o => o.status === 'pending').length > 0 && (
                  <Badge count={orders.filter(o => o.status === 'pending').length} style={{ backgroundColor: '#ef4444' }} />
                )}
              </button>
            </div>
          </div>

          {/* Bottom sidebar content */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(authUser?.roles?.includes('admin') ||
              authUser?.roles?.includes('super_admin') ||
              authUser?.permissions?.some(p => p !== 'pos_access') ||
              posUser?.roles?.includes('admin') ||
              posUser?.roles?.includes('super_admin') ||
              posUser?.permissions?.some(p => p !== 'pos_access')) && (
              <Button
                type="primary"
                icon={<HomeOutlined />}
                onClick={() => navigate('/admin/dashboard')}
                style={{
                  height: 40,
                  borderRadius: 10,
                  fontWeight: 600,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  width: '100%',
                  background: '#0f172a',
                  border: 'none'
                }}
              >
                Panel Admin
              </Button>
            )}
            <Button
              danger
              icon={<LogoutOutlined />}
              onClick={() => setCloseModalOpen(true)}
              style={{
                height: 40,
                borderRadius: 10,
                fontWeight: 600,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                width: '100%'
              }}
            >
              Tutup Shift
            </Button>
            <button
              onClick={() => {
                if (cart.length > 0) {
                  setPayModalOpen(true);
                  setCashInput(grandTotal);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                padding: '12px 16px',
                borderRadius: 10,
                border: 'none',
                background: cart.length > 0 ? '#C23A00' : '#e2e8f0',
                color: cart.length > 0 ? '#ffffff' : '#94a3b8',
                fontWeight: 700,
                fontSize: 14,
                cursor: cart.length > 0 ? 'pointer' : 'not-allowed',
                width: '100%',
                transition: 'all 0.15s'
              }}
            >
              <ShoppingCartOutlined style={{ fontSize: 16 }} />
              <span>Checkout</span>
            </button>
          </div>
        </div>

        {/* ============ MIDDLE: Product Catalog Area ============ */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: actualBg,
          padding: '24px 32px'
        }}>
          {activeView === 'register' ? (
            <>
          {/* Category Horizontal Filter Bar */}
          <div style={{
            display: 'flex',
            gap: 10,
            overflowX: 'auto',
            scrollbarWidth: 'none',
            paddingBottom: 16,
            flexShrink: 0
          }}>
            {categories.map(c => {
              const isActive = selectedCategory === c.id;
              return (
                <button
                  key={c.id ?? 'all'}
                  onClick={() => { setSelectedCategory(c.id); fetchProducts(searchQuery, c.id); }}
                  style={{
                    padding: '8px 18px',
                    borderRadius: 9999,
                    fontSize: 13,
                    fontWeight: isActive ? 600 : 500,
                    cursor: 'pointer',
                    border: isActive ? 'none' : `1px solid ${borderC}`,
                    background: isActive ? themePrimary : panelBg,
                    color: isActive ? '#ffffff' : subText,
                    transition: 'all 0.15s',
                    whiteSpace: 'nowrap',
                    outline: 'none',
                    boxShadow: isActive ? `0 4px 10px ${themePrimary}33` : 'none'
                  }}
                >
                  {c.name === 'Semua' ? 'All Items' : c.name}
                </button>
              );
            })}
          </div>

          {/* Product Catalog Grid Scroll Area */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
            <Spin spinning={loadingProducts}>
              {products.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '100px 0' }}>
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span style={{ color: subText, fontSize: 13 }}>Tidak ada produk terdaftar di kategori ini</span>} />
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: layout === 'list' 
                    ? '1fr' 
                    : `repeat(auto-fill, minmax(${cardSize === 'small' ? 160 : cardSize === 'large' ? 240 : 200}px, 1fr))`,
                  gap: cardSize === 'small' ? 12 : cardSize === 'large' ? 24 : 20,
                  paddingBottom: 20
                }}>
                  {products.map(p => {
                    const isOutOfStock = p.stock_quantity !== null && p.stock_quantity <= 0;
                    const isLowStock = p.stock_quantity !== null && p.stock_quantity > 0 && p.stock_quantity <= 5;
                    
                    return (
                      <div
                        key={p.id}
                        onClick={() => !isOutOfStock && addToCart(p)}
                        style={{
                          background: panelBg,
                          borderRadius: 16,
                          padding: cardPad,
                          cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                          border: `1px solid ${borderC}`,
                          transition: 'all 0.2s ease-in-out',
                          userSelect: 'none',
                          display: 'flex',
                          flexDirection: layout === 'list' ? 'row' : 'column',
                          alignItems: layout === 'list' ? 'center' : 'stretch',
                          height: layout === 'list' ? 'auto' : '100%',
                          justifyContent: 'space-between',
                          opacity: isOutOfStock ? 0.7 : 1,
                          position: 'relative',
                          gap: 12
                        }}
                        onMouseEnter={e => {
                          if (!isOutOfStock) {
                            e.currentTarget.style.borderColor = themePrimary;
                            e.currentTarget.style.boxShadow = '0 10px 24px rgba(0, 0, 0, 0.05)';
                          }
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.borderColor = borderC;
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          flex: 1,
                          overflow: 'hidden',
                          flexDirection: layout === 'list' ? 'row' : 'column'
                        }}>
                          {/* Product Image Wrapper */}
                          {showImg && (
                            <div style={{
                              width: layout === 'list' ? 64 : '100%',
                              height: layout === 'list' ? 64 : cardImageHeight,
                              borderRadius: 12,
                              background: isDark ? '#0f172a' : '#f1f5f9',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              overflow: 'hidden',
                              position: 'relative',
                              border: `1px solid ${borderC}`,
                              flexShrink: 0
                            }}>
                              {p.image ? (
                                <img
                                  src={getStorageURL(p.image)}
                                  alt={p.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (() => {
                                const colors = getProductPlaceholderColors(p.name);
                                return (
                                  <div style={{
                                    width: '100%',
                                    height: '100%',
                                    backgroundColor: colors.bg,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: colors.text,
                                    fontSize: layout === 'list' ? 24 : 52,
                                    fontWeight: 900,
                                    letterSpacing: 2,
                                    userSelect: 'none'
                                  }}>
                                    {getProductAbbreviation(p.name)}
                                  </div>
                                );
                              })()}

                              {/* Overlay Status Badge */}
                              {p.stock_quantity !== null && layout !== 'list' && (
                                <div style={{
                                  position: 'absolute',
                                  top: 8,
                                  right: 8,
                                  background: isOutOfStock 
                                    ? 'rgba(239, 68, 68, 0.1)' 
                                    : isLowStock 
                                      ? 'rgba(245, 158, 11, 0.1)' 
                                      : 'rgba(16, 185, 129, 0.1)',
                                  padding: '3px 8px',
                                  borderRadius: 6,
                                  fontSize: 9,
                                  fontWeight: 700,
                                  color: isOutOfStock 
                                    ? '#ef4444' 
                                    : isLowStock 
                                      ? '#d97706' 
                                      : '#10b981',
                                }}>
                                  {isOutOfStock ? 'OUT OF STOCK' : isLowStock ? 'LOW STOCK' : 'IN STOCK'}
                                </div>
                              )}
                            </div>
                          )}

                          <div style={{ flex: 1, overflow: 'hidden', width: '100%' }}>
                            {/* Product Name */}
                            <div style={{
                              color: textColor,
                              fontSize: cardFont,
                              fontWeight: 700,
                              lineHeight: 1.4,
                              marginBottom: 2,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              height: layout === 'list' ? 'auto' : 38
                            }}>
                              {p.name}
                            </div>

                            {/* Detail Subtitle */}
                            <div style={{ fontSize: 11, color: subText }}>
                              {p.category?.name || 'General'} {p.sku ? `• SKU: ${p.sku}` : ''} {p.unit ? `• Satuan: ${p.unit}` : ''}
                              {p.tiktok_product_id && (
                                <span style={{
                                  marginLeft: 6,
                                  backgroundColor: '#000000',
                                  color: '#ffffff',
                                  padding: '1px 5px',
                                  borderRadius: 4,
                                  fontSize: 8,
                                  fontWeight: 800,
                                  display: 'inline-block',
                                  lineHeight: '1.2'
                                }}>
                                  TikTok
                                </span>
                              )}
                              {p.stock_quantity !== null && layout === 'list' && (
                                <span style={{
                                  marginLeft: 8,
                                  color: isOutOfStock 
                                    ? '#ef4444' 
                                    : isLowStock 
                                      ? '#d97706' 
                                      : '#10b981',
                                  fontWeight: 700
                                }}>
                                  ({isOutOfStock ? 'OUT OF STOCK' : isLowStock ? `STOCK: ${p.stock_quantity}` : 'IN STOCK'})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Price & Add Area */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          marginTop: layout === 'list' ? 0 : 6
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{
                              color: textColor,
                              fontSize: layout === 'list' ? cardFont + 1 : 15,
                              fontWeight: 800,
                              whiteSpace: 'nowrap'
                            }}>
                              {fmt(p.sell_price || p.price)}
                            </span>
                            {p.wholesale_price && p.wholesale_min_qty && (
                              <span style={{
                                fontSize: 9,
                                color: '#1890FF',
                                fontWeight: 700,
                                marginTop: 2,
                                alignSelf: 'flex-start'
                              }}>
                                Grosir ≥{p.wholesale_min_qty}
                              </span>
                            )}
                          </div>
                          
                          <button
                            disabled={isOutOfStock}
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: '50%',
                              background: isDark ? '#334155' : '#f1f5f9',
                              border: 'none',
                              color: textColor,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                              fontSize: 14,
                              fontWeight: 700,
                              transition: 'all 0.15s'
                            }}
                            onMouseEnter={e => {
                              if (!isOutOfStock) {
                                e.currentTarget.style.background = themePrimary;
                                e.currentTarget.style.color = '#ffffff';
                              }
                            }}
                            onMouseLeave={e => {
                              e.currentTarget.style.background = isDark ? '#334155' : '#f1f5f9';
                              e.currentTarget.style.color = textColor;
                            }}
                          >
                            <PlusOutlined style={{ fontSize: 12 }} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                )}
              </Spin>
            </div>
          </>
        ) : (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 16 }}>
          {/* ============ activePpobView === 'menu' (Services Directory Grid) ============ */}
          {activePpobView === 'menu' && (
            <div style={{ padding: '10px 4px', display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ color: textColor, fontWeight: 800, fontSize: 18, margin: 0 }}>Layanan PPOB</h3>
                  <p style={{ color: subText, fontSize: 13, margin: '4px 0 0 0' }}>Pilih kategori layanan PPOB yang ingin ditransaksikan</p>
                </div>
                <Button 
                  type="default" 
                  icon={<HistoryOutlined />} 
                  onClick={() => { setActivePpobView('history'); fetchPpobHistory(1, ''); }}
                  style={{ borderRadius: 10, fontWeight: 600, height: 40 }}
                >
                  Riwayat Transaksi PPOB
                </Button>
              </div>

              {/* Grid of menus */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                gap: 16,
                marginTop: 8
              }}>
                {[
                  { name: 'Pulsa Seluler', slug: 'pulsa', icon: <PhoneOutlined style={{ fontSize: 24, color: '#1890ff' }} />, bg: isDark ? '#1e293b' : '#e6f7ff', disabled: false },
                  { name: 'Paket Data', slug: 'paket-data', icon: <WifiOutlined style={{ fontSize: 24, color: '#52c41a' }} />, bg: isDark ? '#1e293b' : '#f6ffed', disabled: false },
                  { name: 'Token PLN', slug: 'token-pln', icon: <ThunderboltOutlined style={{ fontSize: 24, color: '#f5222d' }} />, bg: isDark ? '#1e293b' : '#fff1f0', disabled: true },
                  { name: 'E-Money', slug: 'e-money', icon: <WalletOutlined style={{ fontSize: 24, color: '#faad14' }} />, bg: isDark ? '#1e293b' : '#fffbe6', disabled: true },
                  { name: 'Game', slug: 'game', icon: <TrophyOutlined style={{ fontSize: 24, color: '#eb2f96' }} />, bg: isDark ? '#1e293b' : '#fff0f6', disabled: true },
                  { name: 'Lain-lain', slug: 'lain-lain', icon: <AppstoreOutlined style={{ fontSize: 24, color: '#722ed1' }} />, bg: isDark ? '#1e293b' : '#f9f0ff', disabled: true }
                ].map(item => {
                  return (
                    <div
                      key={item.slug}
                      onClick={() => {
                        if (item.disabled) {
                          message.warning(`Layanan ${item.name} dinonaktifkan.`);
                          return;
                        }
                        const catId = getCategoryBySlugOrName(item.slug);
                        setSelectedPpobCategory(catId);
                        setActivePpobView('service');
                        fetchPpobProducts('', catId);
                      }}
                      style={{
                        background: panelBg,
                        border: `1px solid ${borderC}`,
                        borderRadius: 16,
                        padding: '24px 16px',
                        textAlign: 'center',
                        cursor: item.disabled ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 12,
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.02)',
                        opacity: item.disabled ? 0.45 : 1
                      }}
                      onMouseEnter={e => {
                        if (item.disabled) return;
                        e.currentTarget.style.borderColor = themePrimary;
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.05)';
                      }}
                      onMouseLeave={e => {
                        if (item.disabled) return;
                        e.currentTarget.style.borderColor = borderC;
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.02)';
                      }}
                    >
                      <div style={{
                        width: 56,
                        height: 56,
                        borderRadius: 14,
                        background: item.bg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative'
                      }}>
                        {item.icon}
                        {item.disabled && (
                          <div style={{
                            position: 'absolute',
                            bottom: -4,
                            right: -4,
                            background: '#ff4d4f',
                            color: '#fff',
                            borderRadius: '50%',
                            width: 18,
                            height: 18,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 10
                          }}>
                            🔒
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 700, color: textColor }}>
                        {item.name}
                        {item.disabled && <div style={{ fontSize: 10, fontWeight: 500, color: '#8c8c8c', marginTop: 2 }}>Nonaktif</div>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============ activePpobView === 'service' (Active Service Form + Catalog) ============ */}
          {activePpobView === 'service' && (() => {
            const formConfig = getCategoryFormConfig(activePpobCat?.name || '');
            const isGameCat = activePpobCat?.name?.toLowerCase().includes('game');
            
            // Get unique brands from products list
            const uniqueBrands = isGameCat 
              ? [...new Set(ppobProducts.map(p => p.brand).filter(Boolean))]
              : [];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 16 }}>
                {/* Service Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Button 
                    type="text" 
                    icon={<ArrowLeftOutlined />} 
                    onClick={() => { 
                      if (isGameCat && selectedPpobBrand) {
                        setSelectedPpobBrand(null);
                        setPpobCustomerNo('');
                        setPpobZoneId('');
                      } else {
                        setActivePpobView('menu'); 
                        setSelectedPpobCategory(null); 
                        setPpobCustomerNo(''); 
                        setPpobZoneId(''); 
                      }
                    }} 
                    style={{ color: textColor }}
                  />
                  <div>
                    <h3 style={{ color: textColor, fontWeight: 800, fontSize: 16, margin: 0 }}>
                      {isGameCat && selectedPpobBrand 
                        ? `${activePpobCat?.name} - ${selectedPpobBrand}` 
                        : (activePpobCat?.name || 'Layanan PPOB')}
                    </h3>
                  </div>
                </div>

                {isGameCat && !selectedPpobBrand ? (
                  // List Game Brands View
                  <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 16 }}>
                      {uniqueBrands.map(brand => {
                        // Helper to get initials
                        const initials = brand.split(' ').map(n => n[0]).join('').slice(0, 3);
                        return (
                          <div
                            key={brand}
                            onClick={() => {
                              setSelectedPpobBrand(brand);
                              setPpobCustomerNo('');
                              setPpobZoneId('');
                            }}
                            style={{
                              background: panelBg,
                              borderRadius: 16,
                              padding: '24px 16px',
                              cursor: 'pointer',
                              border: `1px solid ${borderC}`,
                              textAlign: 'center',
                              transition: 'all 0.2s ease-in-out',
                              userSelect: 'none'
                            }}
                            onMouseEnter={e => {
                              e.currentTarget.style.borderColor = themePrimary;
                              e.currentTarget.style.transform = 'translateY(-2px)';
                              e.currentTarget.style.boxShadow = '0 6px 16px rgba(0, 0, 0, 0.04)';
                            }}
                            onMouseLeave={e => {
                              e.currentTarget.style.borderColor = borderC;
                              e.currentTarget.style.transform = 'none';
                              e.currentTarget.style.boxShadow = 'none';
                            }}
                          >
                            <div style={{
                              width: 54,
                              height: 54,
                              borderRadius: 14,
                              backgroundColor: '#FFF7ED',
                              justifyContent: 'center',
                              alignItems: 'center',
                              display: 'flex',
                              margin: '0 auto 12px',
                              border: '1.5px solid #FFEDD5'
                            }}>
                              <span style={{ fontSize: 16, fontWeight: '800', color: '#C23A00' }}>
                                {initials}
                              </span>
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: textColor, textTransform: 'capitalize' }}>
                              {brand.toLowerCase()}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  // Normal Service Form + Catalog
                  <>
                    {/* Customized Input Form Card */}
                    <div style={{
                      background: panelBg,
                      borderRadius: 16,
                      padding: '20px 24px',
                      border: `1px solid ${borderC}`,
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {isGameCat ? (
                          <div>
                            <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
                              <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <label style={{ fontSize: 12, fontWeight: 700, color: subText, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  User ID / Player ID
                                </label>
                                <Input
                                  size="large"
                                  placeholder="Masukkan Player ID"
                                  value={ppobCustomerNo}
                                  onChange={e => { setPpobCustomerNo(e.target.value); setPpobNickname(null); }}
                                  style={{
                                    borderRadius: 10,
                                    fontSize: 16,
                                    fontWeight: 600,
                                    padding: '10px 16px',
                                    background: isDark ? '#0f172a' : '#ffffff',
                                    color: textColor,
                                    border: `1px solid ${borderC}`
                                  }}
                                />
                              </div>
                              {(selectedPpobBrand?.toLowerCase().includes('mobile legend') || selectedPpobBrand?.toLowerCase().includes('ml')) && (
                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                  <label style={{ fontSize: 12, fontWeight: 700, color: subText, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Zone ID (ML)
                                  </label>
                                  <Input
                                    size="large"
                                    placeholder="Zone ID"
                                    value={ppobZoneId}
                                    onChange={e => { setPpobZoneId(e.target.value); setPpobNickname(null); }}
                                    style={{
                                      borderRadius: 10,
                                      fontSize: 16,
                                      fontWeight: 600,
                                      padding: '10px 16px',
                                      background: isDark ? '#0f172a' : '#ffffff',
                                      color: textColor,
                                      border: `1px solid ${borderC}`
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                            <Button 
                              type="primary" 
                              onClick={handleCheckGameId} 
                              loading={verifyingGameId}
                              style={{ 
                                background: themePrimary, 
                                borderColor: themePrimary, 
                                borderRadius: 8, 
                                fontWeight: 700 
                              }}
                            >
                              Periksa ID Game
                            </Button>
                            
                            {ppobNickname && (
                              <div style={{ 
                                marginTop: 12, 
                                padding: '10px 14px', 
                                borderRadius: 8, 
                                background: '#f0fdf4', 
                                border: '1px solid #bbf7d0', 
                                color: '#16a34a', 
                                fontWeight: '700', 
                                fontSize: 13 
                              }}>
                                Nickname Valid: <span style={{ color: '#15803d' }}>{ppobNickname}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <label style={{ fontSize: 12, fontWeight: 700, color: subText, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                              {formConfig.label}
                            </label>
                            <Input
                              size="large"
                              placeholder={formConfig.placeholder}
                              value={ppobCustomerNo}
                              onChange={e => setPpobCustomerNo(e.target.value)}
                              style={{
                                borderRadius: 10,
                                fontSize: 16,
                                fontWeight: 600,
                                padding: '10px 16px',
                                background: isDark ? '#0f172a' : '#ffffff',
                                color: textColor,
                                border: `1px solid ${borderC}`
                              }}
                            />
                          </div>
                        )}
                        <span style={{ fontSize: 11, color: subText }}>
                          {isGameCat 
                            ? 'Masukkan Player ID' + ((selectedPpobBrand?.toLowerCase().includes('mobile legend') || selectedPpobBrand?.toLowerCase().includes('ml')) ? ' dan Zone ID secara terpisah.' : '.')
                            : formConfig.helpText}
                        </span>

                        {/* Operator Detection (only for Pulsa & Paket Data) */}
                        {isCellularCategory && detectedProvider && (
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 10,
                            backgroundColor: isDark ? '#1e293b' : '#fff7ed',
                            border: `1px solid ${isDark ? borderC : '#ffedd5'}`,
                            padding: '10px 14px',
                            borderRadius: 8,
                            alignSelf: 'flex-start',
                            width: 'fit-content'
                          }}>
                            <MobileOutlined style={{ fontSize: 16, color: themePrimary }} />
                            <span style={{ fontSize: 13, fontWeight: 700, color: textColor }}>
                              Operator Terdeteksi: <span style={{ color: themePrimary }}>{getProviderDisplayName(detectedProvider)}</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Catalog Grid Scroll Area */}
                    <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4, marginTop: 8 }}>
                      <Spin spinning={loadingPpobProducts}>
                        {(() => {
                          const displayProducts = isGameCat
                            ? filteredPpobProducts.filter(p => p.brand === selectedPpobBrand)
                            : filteredPpobProducts;

                          return displayProducts.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '60px 0' }}>
                              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span style={{ color: subText, fontSize: 13 }}>Tidak ada produk aktif.</span>} />
                            </div>
                          ) : (
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                              gap: 16,
                              paddingBottom: 20
                            }}>
                              {displayProducts.map(p => {
                                const price = p.final_price || (Number(p.base_price) + Number(p.admin_fee));
                                return (
                                  <div
                                    key={p.id}
                                    onClick={() => {
                                      if (!ppobCustomerNo.trim()) {
                                        message.warning(`Harap masukkan ${isGameCat ? 'Player ID' : formConfig.label} terlebih dahulu`);
                                        return;
                                      }
                                      if (isGameCat && !ppobNickname) {
                                        message.warning('Harap periksa ID Game terlebih dahulu sampai nama akun terverifikasi.');
                                        return;
                                      }
                                      setSelectedPpobProduct(p);
                                      setPpobCashInput(price);
                                      setPpobCheckoutOpen(true);
                                    }}
                                    style={{
                                      background: panelBg,
                                      borderRadius: 16,
                                      padding: '16px',
                                      cursor: 'pointer',
                                      border: `1px solid ${borderC}`,
                                      transition: 'all 0.2s ease-in-out',
                                      userSelect: 'none',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      height: '100%',
                                      justifyContent: 'space-between',
                                      position: 'relative'
                                    }}
                                    onMouseEnter={e => {
                                      e.currentTarget.style.borderColor = themePrimary;
                                      e.currentTarget.style.boxShadow = '0 10px 24px rgba(0, 0, 0, 0.05)';
                                    }}
                                    onMouseLeave={e => {
                                      e.currentTarget.style.borderColor = borderC;
                                      e.currentTarget.style.boxShadow = 'none';
                                    }}
                                  >
                                    <div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                                        <Tag color="cyan" style={{ fontWeight: 600, textTransform: 'uppercase', fontSize: 10 }}>
                                          {p.brand}
                                        </Tag>
                                        <span style={{ fontSize: 10, color: subText, fontWeight: 500 }}>
                                          {p.product_code}
                                        </span>
                                      </div>
                                      <div style={{
                                        color: textColor,
                                        fontSize: 13,
                                        fontWeight: 700,
                                        lineHeight: 1.4,
                                        marginBottom: 8,
                                        display: '-webkit-box',
                                        WebkitLineClamp: 2,
                                        WebkitBoxOrient: 'vertical',
                                        overflow: 'hidden',
                                        height: 36
                                      }}>
                                        {p.name}
                                      </div>
                                    </div>
                                    <div style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      marginTop: 10,
                                      paddingTop: 10,
                                      borderTop: `1px solid ${borderC}`
                                    }}>
                                      <span style={{
                                        color: themePrimary,
                                        fontSize: 15,
                                        fontWeight: 800,
                                      }}>
                                        {fmt(price)}
                                      </span>
                                      <Button 
                                        type="primary" 
                                        size="small" 
                                        style={{ background: themePrimary, borderColor: themePrimary, borderRadius: 6, fontSize: 11, fontWeight: 600 }}
                                      >
                                        Beli
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </Spin>
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {/* ============ activePpobView === 'history' (PPOB Transaction History) ============ */}
          {activePpobView === 'history' && (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 16 }}>
              {/* History Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Button 
                    type="text" 
                    icon={<ArrowLeftOutlined />} 
                    onClick={() => setActivePpobView('menu')} 
                    style={{ color: textColor }}
                  />
                  <h3 style={{ color: textColor, fontWeight: 800, fontSize: 16, margin: 0 }}>
                    Riwayat Transaksi PPOB
                  </h3>
                </div>
                <Button 
                  type="primary"
                  icon={<ReloadOutlined />} 
                  onClick={() => fetchPpobHistory(ppobHistoryPagination.current, ppobHistorySearch)}
                  style={{ background: themePrimary, borderColor: themePrimary, borderRadius: 8 }}
                >
                  Segarkan
                </Button>
              </div>

              {/* History Search Filter */}
              <div style={{ display: 'flex', gap: 8 }}>
                <Input
                  placeholder="Cari berdasarkan Nomor Pelanggan / Ref ID..."
                  value={ppobHistorySearch}
                  onChange={e => setPpobHistorySearch(e.target.value)}
                  onPressEnter={() => fetchPpobHistory(1, ppobHistorySearch)}
                  style={{ borderRadius: 8 }}
                />
                <Button 
                  onClick={() => fetchPpobHistory(1, ppobHistorySearch)} 
                  style={{ borderRadius: 8 }}
                >
                  Cari
                </Button>
              </div>

              {/* History List Table */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                <Table
                  dataSource={ppobHistory}
                  rowKey="id"
                  loading={loadingPpobHistory}
                  pagination={{
                    current: ppobHistoryPagination.current,
                    total: ppobHistoryPagination.total,
                    pageSize: ppobHistoryPagination.pageSize,
                    onChange: (page) => fetchPpobHistory(page, ppobHistorySearch),
                    size: 'small',
                  }}
                  size="small"
                  columns={[
                    {
                      title: 'Waktu / Ref ID',
                      dataIndex: 'ref_id',
                      key: 'ref_id',
                      render: (text, record) => (
                        <div>
                          <div style={{ fontSize: 10, color: subText }}>
                            {new Date(record.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}
                          </div>
                          <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 11 }}>{text}</span>
                        </div>
                      )
                    },
                    {
                      title: 'Produk PPOB',
                      dataIndex: 'ppob_product',
                      key: 'ppob_product',
                      render: (prod, record) => (
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 12 }}>{prod?.name || 'Produk PPOB'}</div>
                          <div style={{ fontSize: 10, color: subText }}>
                            {prod?.category?.name || 'Kategori'} • <span style={{ fontWeight: 600 }}>{record.customer_no}</span>
                          </div>
                        </div>
                      )
                    },
                    {
                      title: 'Total Bayar',
                      dataIndex: 'sell_price',
                      key: 'sell_price',
                      render: (price) => <span style={{ fontWeight: 700 }}>{fmt(price)}</span>
                    },
                    {
                      title: 'Status',
                      dataIndex: 'status',
                      key: 'status',
                      render: (status, record) => {
                        let color = 'default';
                        let label = 'Pending';
                        if (status === 'success') { color = 'success'; label = 'Sukses'; }
                        else if (status === 'failed') { color = 'error'; label = 'Gagal'; }
                        
                        return (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Tag color={color} style={{ fontWeight: 600, borderRadius: 4 }}>
                              {label}
                            </Tag>
                            {(status === 'pending' || status === 'processing') && (
                              <Button
                                size="small"
                                type="text"
                                icon={<SyncOutlined spin />}
                                onClick={async () => {
                                  message.loading({ content: 'Memeriksa status...', key: record.ref_id });
                                  try {
                                    const { data } = await posAxios().post(`/pos/ppob/transactions/${record.ref_id}/check`);
                                    message.success({ content: data.message, key: record.ref_id });
                                    fetchPpobHistory(ppobHistoryPagination.current, ppobHistorySearch);
                                  } catch (err) {
                                    message.error({ content: err.response?.data?.message || 'Gagal memeriksa status', key: record.ref_id });
                                  }
                                }}
                                style={{ padding: 0, width: 20, height: 20 }}
                              />
                            )}
                          </div>
                        );
                      }
                    },
                    {
                      title: 'SN / Keterangan',
                      dataIndex: 'serial_number',
                      key: 'serial_number',
                      render: (sn, record) => {
                        if (!sn) return <span style={{ color: subText, fontSize: 11 }}>-</span>;
                        return (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: themePrimary, fontFamily: 'monospace' }}>{sn}</span>
                            <Button
                              size="small"
                              type="text"
                              icon={<CopyOutlined style={{ fontSize: 11 }} />}
                              onClick={() => {
                                navigator.clipboard.writeText(sn);
                                message.success('SN berhasil disalin!');
                              }}
                              style={{ padding: 0, width: 16, height: 16 }}
                            />
                          </div>
                        );
                      }
                    }
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>

        {/* ============ RIGHT: Transaction Sidebar (Current Order) ============ */}
        {activeView === 'register' && (
          <div style={{
            width: 400,
            background: panelBg,
            borderLeft: `1px solid ${borderC}`,
            display: 'flex',
            flexDirection: 'column',
            flexShrink: 0
          }}>
            {/* Header */}
            <div style={{
              padding: '20px 24px',
              borderBottom: `1px solid ${borderC}`,
              flexShrink: 0,
              overflowY: 'auto',
              maxHeight: '40vh',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isFnb && fnbOrderType ? 12 : 0 }}>
                <div>
                  <div style={{ color: textColor, fontWeight: 800, fontSize: 16, letterSpacing: '-0.01em' }}>{lbCart}</div>
                  <div style={{ fontSize: 11, color: subText, marginTop: 3, fontWeight: 500 }}>
                    {register?.branch?.name ? `${register.branch.name.toUpperCase()} • ` : ''}SHIFT #{register?.id || '0'}
                  </div>
                </div>
                {cart.length > 0 && (
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined style={{ fontSize: 14 }} />}
                    onClick={clearCart}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      fontSize: 12, fontWeight: 600, color: '#ef4444', padding: '4px 8px', borderRadius: 6
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>

              {/* ── FnB: Dine In / Takeaway Selector ── */}
              {isFnb && fnbOrderType && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  {[
                    { key: 'dine_in',  emoji: '🏠', label: 'Dine In' },
                    { key: 'takeaway', emoji: '🥡', label: 'Takeaway' },
                  ].map(ot => (
                    <button
                      key={ot.key}
                      onClick={() => setOrderType(prev => prev === ot.key ? null : ot.key)}
                      style={{
                        flex: 1,
                        padding: '10px 8px',
                        borderRadius: 10,
                        border: orderType === ot.key ? `2px solid ${themePrimary}` : `2px solid ${borderC}`,
                        background: orderType === ot.key ? (isDark ? '#1e293b' : '#FDF3EE') : panelBg,
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: 13,
                        color: orderType === ot.key ? themePrimary : subText,
                        transition: 'all 0.15s',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        outline: 'none',
                      }}
                    >
                      <span style={{ fontSize: 16 }}>{ot.emoji}</span>
                      {ot.label}
                    </button>
                  ))}
                </div>
              )}

              {/* ── FnB: Nomor Meja ── */}
              {isFnb && fnbTableOn && (
                <div style={{ marginTop: 10 }}>
                  <button
                    onClick={() => setTableModalOpen(true)}
                    style={{
                      width: '100%',
                      padding: '9px 14px',
                      borderRadius: 10,
                      border: tableNumber ? '2px solid #3b82f6' : `2px dashed ${borderC}`,
                      background: tableNumber ? (isDark ? '#1e293b' : '#eff6ff') : actualBg,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontWeight: 700,
                      fontSize: 13,
                      color: tableNumber ? '#3b82f6' : subText,
                      outline: 'none',
                    }}
                  >
                    <span style={{ fontSize: 16 }}>🪑</span>
                    {tableNumber ? `Meja ${tableNumber}` : 'Pilih Nomor Meja'}
                    {tableNumber && (
                      <span
                        onClick={(e) => { e.stopPropagation(); setTableNumber(''); }}
                        style={{ marginLeft: 'auto', color: subText, fontWeight: 400, fontSize: 12, cursor: 'pointer' }}
                      >
                        ✕ hapus
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* ── Member / Pelanggan Selection ── */}
              <div style={{ marginTop: 10 }}>
                {!member ? (
                  <button
                    onClick={() => { setMemberModalOpen(true); setMemberPhone(''); }}
                    style={{
                      width: '100%',
                      padding: '9px 14px',
                      borderRadius: 10,
                      border: '2px dashed #cbd5e1',
                      background: '#f8fafc',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontWeight: 700,
                      fontSize: 13,
                      color: '#64748b',
                      outline: 'none',
                      transition: 'all 0.15s'
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#C23A00'; e.currentTarget.style.color = '#C23A00'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.color = '#64748b'; }}
                  >
                    <span style={{ fontSize: 16 }}>👤</span>
                    Pilih Member / Pelanggan
                  </button>
                ) : (
                  <div style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 16 }}>👤</span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>
                            {member.name}
                          </div>
                          <div style={{ fontSize: 10, color: '#64748b', marginTop: 1 }}>
                            {member.phone} • <span style={{ fontWeight: 700, color: '#d97706' }}>{member.tier?.name || member.tier || 'Regular'}</span>
                          </div>
                        </div>
                      </div>
                      <span
                        onClick={() => { setMember(null); setUsePoints(false); setPointsRedeemed(0); }}
                        style={{ color: '#ef4444', fontWeight: 700, fontSize: 13, cursor: 'pointer', padding: '2px 6px' }}
                      >
                        ✕
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fef3c7', padding: '6px 10px', borderRadius: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#b45309' }}>
                        Poin Tersedia
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#b45309' }}>
                        {Number(member.total_points || 0).toLocaleString('id-ID')} Poin 
                        {pointConfig?.is_enabled && ` (Rp ${Number((member.total_points || 0) * (pointConfig?.redeem_rate || 1000)).toLocaleString('id-ID')})`}
                      </span>
                    </div>

                    {/* Redeem Points UI */}
                    {pointConfig?.is_enabled && pointConfig?.allow_redeem && Number(member.total_points || 0) > 0 && (
                      <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #f1f5f9' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Gunakan Poin untuk Diskon</span>
                          <Switch
                            size="small"
                            checked={usePoints}
                            onChange={(checked) => {
                              if (checked) {
                                sendPointOtp();
                              } else {
                                setUsePoints(false);
                                setPointsRedeemed(0);
                              }
                            }}
                          />
                        </div>

                        {usePoints && (
                          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <span style={{ fontSize: 11, color: '#64748b', flex: 1 }}>Tukarkan:</span>
                            <InputNumber
                              size="small"
                              min={1}
                              max={Math.min(
                                Number(member.total_points || 0),
                                Math.floor((subtotalAfterDiscount + taxAmount) * ((pointConfig.max_redeem_percent || 100) / 100) / (pointConfig.redeem_rate || 1000))
                              )}
                              value={pointsRedeemed}
                              onChange={(val) => setPointsRedeemed(val || 0)}
                              style={{ width: 110 }}
                            />
                            <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>
                              -Rp {Number(pointsRedeemed * (pointConfig.redeem_rate || 1000)).toLocaleString('id-ID')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Cart Item Scroll Area */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
              {cart.length === 0 ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  padding: '40px 0'
                }}>
                  <div style={{
                    width: 60,
                    height: 60,
                    borderRadius: '50%',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 16
                  }}>
                    <ShoppingCartOutlined style={{ fontSize: 24, color: subText }} />
                  </div>
                  <div style={{ color: textColor, fontWeight: 700, fontSize: 14 }}>No items added yet</div>
                  <div style={{ color: subText, fontSize: 12, marginTop: 4, textAlign: 'center' }}>
                    Tap products on the grid to populate the current order
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {cart.map(item => (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        paddingBottom: 10,
                        borderBottom: `1px solid ${borderC}`
                      }}
                    >
                      {/* Name & price */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontWeight: 700,
                          fontSize: 13,
                          color: textColor,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          {item.name}
                        </div>
                        <div style={{ fontSize: 11, color: subText, marginTop: 2, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{fmt(item.unit_price)} / {item.unit || 'pcs'}</span>
                          {item.wholesale_price && item.quantity >= item.wholesale_min_qty && (
                            <span style={{ fontSize: 9, background: '#E6F7FF', color: '#1890FF', border: '1px solid #91D5FF', borderRadius: 4, padding: '1px 4px', fontWeight: 700 }}>
                              Grosir
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Qty controller */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Button
                          size="small"
                          shape="circle"
                          icon={<MinusOutlined style={{ fontSize: 10 }} />}
                          onClick={() => updateQty(item.key, item.quantity - 1)}
                        />
                        <span style={{ fontWeight: 700, fontSize: 13, minWidth: 20, textAlign: 'center', color: textColor }}>
                          {Math.round(item.quantity)} {item.unit || 'pcs'}
                        </span>
                        <Button
                          size="small"
                          shape="circle"
                          icon={<PlusOutlined style={{ fontSize: 10 }} />}
                          onClick={() => updateQty(item.key, item.quantity + 1)}
                        />
                      </div>

                      {/* Total */}
                      <div style={{ fontWeight: 700, fontSize: 13, color: textColor, textAlign: 'right', minWidth: 70 }}>
                        {fmt(item.subtotal)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>



            {/* Bottom Totals Section */}
            <div style={{
              padding: 24,
              borderTop: `1px solid ${borderC}`,
              background: panelBg,
              flexShrink: 0
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: subText, fontWeight: 500 }}>Subtotal</span>
                  <span style={{ color: textColor, fontWeight: 600 }}>{fmt(subtotal)}</span>
                </div>

                {memberDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: '#10b981', fontWeight: 500 }}>Member Discount</span>
                    <span style={{ color: '#10b981', fontWeight: 700 }}>-{fmt(memberDiscount)}</span>
                  </div>
                )}

                {discount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: '#10b981', fontWeight: 500 }}>Manual Discount</span>
                    <span style={{ color: '#10b981', fontWeight: 700 }}>-{fmt(discount)}</span>
                  </div>
                )}

                {pointValue > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: '#ea580c', fontWeight: 500 }}>Redeem Poin ({actualPointsRedeemed} Poin)</span>
                    <span style={{ color: '#ea580c', fontWeight: 700 }}>-{fmt(pointValue)}</span>
                  </div>
                )}

                {taxAmount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span style={{ color: '#f59e0b', fontWeight: 500 }}>{taxLabel} ({taxRate}%)</span>
                    <span style={{ color: '#f59e0b', fontWeight: 700 }}>+{fmt(taxAmount)}</span>
                  </div>
                )}

                <div style={{ width: '100%', height: 1, background: borderC, margin: '4px 0' }} />

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 4
                }}>
                  <span style={{ color: textColor, fontWeight: 800, fontSize: 15 }}>Total</span>
                  <span style={{
                    color: themePrimary,
                    fontWeight: 800,
                    fontSize: 24,
                    letterSpacing: '-0.02em'
                  }}>
                    {fmt(grandTotal)}
                  </span>
                </div>
              </div>



              {/* Complete Payment Trigger */}
              <Button
                type="primary"
                block
                size="large"
                icon={<CheckCircleOutlined />}
                onClick={() => { setPayModalOpen(true); setCashInput(grandTotal); }}
                disabled={cart.length === 0}
                style={{
                  height: 48,
                  fontSize: 14,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  transition: 'all 0.15s',
                  boxShadow: cart.length > 0 ? `0 4px 12px ${themePrimary}33` : 'none',
                  ...getThemeBtnStyle(cart.length > 0)
                }}
              >
                COMPLETE PAYMENT
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ============ CEK HARGA & STOK (LOOKUP) MODAL ============ */}
      <Modal
        open={lookupModalOpen}
        onCancel={() => setLookupModalOpen(false)}
        title={null}
        footer={null}
        width={760}
        centered
        styles={{ body: { padding: 24, background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12, overflow: 'hidden' }}
      >
        <div>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SearchOutlined style={{ fontSize: 20, color: '#C23A00' }} />
              <span style={{ color: '#0f172a', fontWeight: 800, fontSize: 18 }}>
                Cek Harga & Stok Produk
              </span>
            </div>
            <Tag color="green" style={{ border: 'none', borderRadius: 6, fontWeight: 700 }}>
              F4 Shortcut
            </Tag>
          </div>

          {/* Search Box */}
          <div style={{ marginBottom: 16 }}>
            <Input
              ref={lookupInputRef}
              size="large"
              prefix={<SearchOutlined style={{ color: '#94a3b8', marginRight: 6 }} />}
              placeholder="Cari nama produk, SKU, atau barcode..."
              value={lookupSearchQuery}
              onChange={e => {
                setLookupSearchQuery(e.target.value);
                fetchLookupProducts(e.target.value);
              }}
              style={{
                width: '100%',
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: '10px 16px',
                fontSize: 15,
                color: '#0f172a',
              }}
              allowClear
            />
          </div>

          {/* Results List */}
          <div style={{ maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
            {loadingLookup ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '40px 0' }}>
                <Spin size="large" />
              </div>
            ) : lookupProducts.length === 0 ? (
              <Empty description="Tidak ada produk ditemukan" style={{ padding: '40px 0' }} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {lookupProducts.map(p => {
                  // Determine main stock badge
                  let stockTag = null;
                  if (p.has_variants) {
                    const totalVarStock = p.variants.reduce((acc, v) => acc + (v.stock || 0), 0);
                    if (totalVarStock > 10) {
                      stockTag = <Tag color="success" style={{ borderRadius: 6, fontWeight: 600 }}>Total Stok: {totalVarStock} {p.unit}</Tag>;
                    } else if (totalVarStock > 0) {
                      stockTag = <Tag color="warning" style={{ borderRadius: 6, fontWeight: 600 }}>Stok Menipis: {totalVarStock} {p.unit}</Tag>;
                    } else {
                      stockTag = <Tag color="error" style={{ borderRadius: 6, fontWeight: 600 }}>Stok Habis</Tag>;
                    }
                  } else {
                    const qty = Number(p.stock_quantity || 0);
                    if (qty > 10) {
                      stockTag = <Tag color="success" style={{ borderRadius: 6, fontWeight: 600 }}>Stok: {qty} {p.unit}</Tag>;
                    } else if (qty > 0) {
                      stockTag = <Tag color="warning" style={{ borderRadius: 6, fontWeight: 600 }}>Stok Menipis: {qty} {p.unit}</Tag>;
                    } else {
                      stockTag = <Tag color="error" style={{ borderRadius: 6, fontWeight: 600 }}>Stok Habis</Tag>;
                    }
                  }

                  return (
                    <div
                      key={p.id}
                      style={{
                        padding: 16,
                        background: '#ffffff',
                        border: '1px solid #f1f5f9',
                        borderRadius: 12,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                        transition: 'all 0.2s',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.borderColor = '#C23A00';
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(194, 58, 0,0.05)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderColor = '#f1f5f9';
                        e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.02)';
                      }}
                    >
                      {/* Product Header Row */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                        {/* Image & Title Info */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 240 }}>
                          <div style={{
                            width: 48,
                            height: 48,
                            borderRadius: 8,
                            overflow: 'hidden',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            {p.image ? (
                              <img src={p.image} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (() => {
                              const colors = getProductPlaceholderColors(p.name);
                              return (
                                <div style={{
                                  width: '100%',
                                  height: '100%',
                                  backgroundColor: colors.bg,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: colors.text,
                                  fontSize: 22,
                                  fontWeight: 900,
                                  userSelect: 'none'
                                }}>
                                  {getProductAbbreviation(p.name)}
                                </div>
                              );
                            })()}
                          </div>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>{p.name}</div>
                            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                              SKU: <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{p.sku || '-'}</span> · 
                              Barcode: <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{p.barcode || '-'}</span>
                            </div>
                          </div>
                        </div>

                        {/* Stock & Price */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ marginBottom: 4 }}>{stockTag}</div>
                            {!p.has_variants && (
                              <div style={{ fontSize: 16, fontWeight: 800, color: '#C23A00' }}>
                                {fmt(p.sell_price)}
                              </div>
                            )}
                          </div>

                          {/* Quick Add to Cart Button (Only for Non-variants) */}
                          {!p.has_variants && (
                            <Button
                              type="primary"
                              icon={<PlusOutlined />}
                              onClick={() => {
                                addToCart(p);
                                message.success(`${p.name} berhasil ditambahkan ke keranjang!`);
                              }}
                              disabled={Number(p.stock_quantity || 0) <= 0}
                              style={{
                                background: '#C23A00',
                                borderColor: '#C23A00',
                                borderRadius: 8,
                                fontWeight: 700,
                                fontSize: 12
                              }}
                            >
                              + Keranjang
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Varian List (If Present) */}
                      {p.has_variants && p.variants && p.variants.length > 0 && (
                        <div style={{
                          marginTop: 14,
                          paddingTop: 14,
                          borderTop: '1px dashed #e2e8f0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}>
                          <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            Pilihan Variasi Produk:
                          </div>
                          {p.variants.map(v => {
                            // Variant stock tag
                            let varStockTag = null;
                            const vQty = Number(v.stock || 0);
                            if (vQty > 10) {
                              varStockTag = <Tag color="success" style={{ borderRadius: 6, fontSize: 10 }}>Stok: {vQty}</Tag>;
                            } else if (vQty > 0) {
                              varStockTag = <Tag color="warning" style={{ borderRadius: 6, fontSize: 10 }}>Stok: {vQty} (Menipis)</Tag>;
                            } else {
                              varStockTag = <Tag color="error" style={{ borderRadius: 6, fontSize: 10 }}>Stok Habis</Tag>;
                            }

                            return (
                              <div
                                key={v.variant_id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  background: '#f8fafc',
                                  padding: '8px 12px',
                                  borderRadius: 8,
                                  border: '1px solid #f1f5f9',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#C23A00' }} />
                                  <span style={{ fontWeight: 700, fontSize: 13, color: '#334155' }}>
                                    {v.label}
                                  </span>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                  <div>{varStockTag}</div>
                                  <span style={{ fontWeight: 800, fontSize: 13, color: '#C23A00' }}>
                                    {fmt(v.price)}
                                  </span>
                                  <Button
                                    size="small"
                                    type="dashed"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      addToCart(p, v);
                                      message.success(`${p.name} (${v.label}) berhasil ditambahkan ke keranjang!`);
                                    }}
                                    disabled={vQty <= 0}
                                    style={{
                                      borderRadius: 6,
                                      borderColor: '#C23A00',
                                      color: '#C23A00',
                                      fontWeight: 600,
                                      fontSize: 11
                                    }}
                                  >
                                    Tambah
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Close Button */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, borderTop: '1px solid #f1f5f9', paddingTop: 16 }}>
            <Button
              onClick={() => setLookupModalOpen(false)}
              style={{
                borderRadius: 8,
                fontWeight: 600,
                color: '#64748b'
              }}
            >
              Tutup (Esc)
            </Button>
          </div>
        </div>
      </Modal>

      {/* ============ PPOB CHECKOUT MODAL ============ */}
      <Modal
        open={ppobCheckoutOpen}
        onCancel={() => setPpobCheckoutOpen(false)}
        title={null}
        footer={null}
        width={480}
        centered
        styles={{ body: { padding: 24, background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12, overflow: 'hidden' }}
      >
        {selectedPpobProduct && (
          <div>
            <div style={{ color: '#0f172a', fontWeight: 800, fontSize: 16, marginBottom: 20 }}>
              Konfirmasi Transaksi PPOB
            </div>

            {/* Bill Summary Box */}
            <div style={{
              background: '#f8fafc',
              borderRadius: 10,
              padding: '16px 20px',
              marginBottom: 20,
              border: '1px solid #e2e8f0'
            }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8', fontSize: 12 }}>Produk</span>
                  <span style={{ color: '#0f172a', fontWeight: 700, fontSize: 12, textAlign: 'right' }}>
                    {selectedPpobProduct.name}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8', fontSize: 12 }}>Brand / Kode</span>
                  <span style={{ color: '#0f172a', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>
                    {selectedPpobProduct.brand} · {selectedPpobProduct.product_code}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8', fontSize: 12 }}>Nomor Pelanggan</span>
                  <span style={{ color: '#0f172a', fontWeight: 800, fontSize: 13, color: '#1e40af' }}>
                    {ppobZoneId ? `${ppobCustomerNo} (Zone: ${ppobZoneId})` : ppobCustomerNo}
                  </span>
                </div>
                {ppobNickname && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8', fontSize: 12 }}>Nickname Game</span>
                    <span style={{ color: '#16a34a', fontWeight: 800, fontSize: 13 }}>
                      {ppobNickname}
                    </span>
                  </div>
                )}
                <div style={{ width: '100%', height: 1, background: '#e2e8f0', margin: '4px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#94a3b8', fontSize: 12, fontWeight: 600 }}>Total Bayar</span>
                  <span style={{ color: '#C23A00', fontSize: 22, fontWeight: 800 }}>
                    {fmt(selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee)))}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Method Selector Grid */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ color: '#64748b', fontSize: 11, fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Metode Pembayaran
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                {getActivePaymentMethods(storeSettings).map(m => {
                  const isSelected = ppobPaymentMethod === m.key;
                  return (
                    <div
                      key={m.key}
                      onClick={() => {
                        setPpobPaymentMethod(m.key);
                        if (m.key !== 'cash') {
                          setPpobCashInput(selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee)));
                        }
                      }}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        cursor: 'pointer',
                        textAlign: 'center',
                        border: `1px solid ${isSelected ? '#C23A00' : '#e2e8f0'}`,
                        background: isSelected ? '#FDF3EE' : '#ffffff',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ color: isSelected ? '#C23A00' : '#94a3b8', marginBottom: 6 }}>
                        {m.icon}
                      </div>
                      <div style={{
                        color: isSelected ? '#C23A00' : '#64748b',
                        fontWeight: 600,
                        fontSize: 12
                      }}>
                        {m.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cash Input Box (Conditional) */}
            {ppobPaymentMethod === 'cash' && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ color: '#64748b', fontSize: 11, fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Jumlah Uang Diterima
                </div>
                <InputNumber
                  size="large"
                  style={{
                    width: '100%',
                    fontSize: 20,
                    fontWeight: 700,
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#0f172a',
                    borderRadius: 8,
                    height: 48,
                    display: 'flex',
                    alignItems: 'center'
                  }}
                  min={0}
                  value={ppobCashInput}
                  onChange={setPpobCashInput}
                  formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={v => v.replace(/Rp\s?|(,*)/g, '')}
                  autoFocus
                />

                {/* Quick Cash Buttons */}
                <div style={{
                  display: 'flex',
                  gap: 6,
                  marginTop: 8,
                  flexWrap: 'wrap'
                }}>
                  {(() => {
                    const price = selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee));
                    return [
                      price,
                      Math.ceil(price / 5000) * 5000,
                      Math.ceil(price / 10000) * 10000,
                      50000,
                      100000,
                      200000
                    ].filter((v, i, a) => a.indexOf(v) === i && v >= price).slice(0, 5).map(v => (
                      <button
                        key={v}
                        onClick={() => setPpobCashInput(v)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 6,
                          background: '#ffffff',
                          border: '1px solid #cbd5e1',
                          color: '#64748b',
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'all 0.15s'
                        }}
                        onMouseEnter={e => {
                          e.currentTarget.style.color = '#C23A00';
                          e.currentTarget.style.borderColor = '#C23A00';
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.color = '#64748b';
                          e.currentTarget.style.borderColor = '#cbd5e1';
                        }}
                      >
                        {fmt(v)}
                      </button>
                    ));
                  })()}
                </div>

                {/* Kembalian Info */}
                {(() => {
                  const changeAmount = ppobCashInput - price;
                  return ppobCashInput > 0 && (
                    <div style={{
                      marginTop: 14,
                      padding: '12px 16px',
                      background: changeAmount < 0 ? '#FEF2F2' : '#FDF3EE',
                      borderRadius: 10,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      border: changeAmount < 0 ? '1px solid #FCA5A5' : '1px solid #cbd5e1'
                    }}>
                      <span style={{ color: changeAmount < 0 ? '#991B1B' : '#8B2900', fontSize: 13, fontWeight: 600 }}>
                        {changeAmount < 0 ? 'Kekurangan Uang' : 'Uang Kembalian'}
                      </span>
                      <span style={{ color: changeAmount < 0 ? '#EF4444' : '#C23A00', fontSize: 18, fontWeight: 700 }}>
                        {fmt(changeAmount)}
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Finalize Purchase Button */}
            <Button
              type="primary"
              block
              size="large"
              loading={checkingOutPpob}
              onClick={handlePpobCheckout}
              disabled={checkingOutPpob || (ppobPaymentMethod === 'cash' && ppobCashInput < (selectedPpobProduct.final_price || (Number(selectedPpobProduct.base_price) + Number(selectedPpobProduct.admin_fee))))}
              style={{
                height: 48,
                fontSize: 14,
                fontWeight: 700,
                background: '#C23A00',
                borderColor: '#C23A00',
                borderRadius: 10,
                marginTop: 6
              }}
            >
              Selesaikan Transaksi
            </Button>
          </div>
        )}
      </Modal>

      {/* ============ PAYMENT MODAL ============ */}
      <Modal
        open={payModalOpen}
        onCancel={() => setPayModalOpen(false)}
        title={null}
        footer={null}
        width={480}
        centered
        styles={{ body: { padding: 24, background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12, overflow: 'hidden' }}
      >
        <div>
          <div style={{ color: '#0f172a', fontWeight: 800, fontSize: 16, marginBottom: 20 }}>
            Proses Pembayaran
          </div>

          {/* Bill Summary Box */}
          <div style={{
            background: '#f8fafc',
            borderRadius: 10,
            padding: '16px 20px',
            marginBottom: 20,
            textAlign: 'center',
            border: '1px solid #e2e8f0'
          }}>
            <div style={{ color: '#94a3b8', fontSize: 12, fontWeight: 500 }}>Total Tagihan Akhir</div>
            <div style={{
              color: '#C23A00',
              fontSize: 30,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              margin: '4px 0'
            }}>
              {fmt(grandTotal)}
            </div>
            <div style={{ color: '#94a3b8', fontSize: 11 }}>
              {cart.reduce((s, i) => s + i.quantity, 0)} item barang
            </div>
          </div>

          {/* Payment Method Selector Grid */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ color: '#64748b', fontSize: 11, fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Metode Pembayaran
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {getActivePaymentMethods(storeSettings).map(m => {
                const isSelected = payMethod === m.key;
                return (
                  <div
                    key={m.key}
                    onClick={() => { setPayMethod(m.key); if (m.key !== 'cash') setCashInput(grandTotal); }}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      cursor: 'pointer',
                      textAlign: 'center',
                      border: `1px solid ${isSelected ? '#C23A00' : '#e2e8f0'}`,
                      background: isSelected ? '#FDF3EE' : '#ffffff',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ color: isSelected ? '#C23A00' : '#94a3b8', marginBottom: 6 }}>
                      {m.icon}
                    </div>
                    <div style={{
                      color: isSelected ? '#C23A00' : '#64748b',
                      fontWeight: 600,
                      fontSize: 12
                    }}>
                      {m.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* QRIS Manual Info */}
          {payMethod === 'qris_manual' && storeSettings?.settings?.payment_qris_manual_image && (
            <div style={{ marginBottom: 20, textAlign: 'center' }}>
              <div style={{ color: '#64748b', fontSize: 11, fontWeight: 700, marginBottom: 8, textTransform: 'uppercase' }}>Scan QRIS Toko</div>
              <img
                src={storeSettings.settings.payment_qris_manual_image.startsWith('http')
                  ? storeSettings.settings.payment_qris_manual_image
                  : `/storage/${storeSettings.settings.payment_qris_manual_image}`}
                alt="QRIS Toko"
                style={{ width: 200, height: 200, objectFit: 'contain', border: '2px solid #c084fc', borderRadius: 12, padding: 8 }}
              />
              <div style={{ fontSize: 12, color: '#7c3aed', marginTop: 8, fontWeight: 500 }}>
                Total: <strong>{fmt(grandTotal)}</strong>
              </div>
            </div>
          )}

          {/* Transfer Bank Info */}
          {payMethod === 'bank_transfer' && storeSettings?.settings?.payment_bank_name && (
            <div style={{
              marginBottom: 20, padding: '14px 18px', background: '#f0f9ff',
              borderRadius: 10, border: '1px solid #bae6fd'
            }}>
              <div style={{ color: '#0891b2', fontWeight: 700, fontSize: 13, marginBottom: 8 }}>Instruksi Transfer Bank</div>
              <div style={{ fontSize: 13, color: '#0c4a6e', lineHeight: '1.8' }}>
                <div>Bank: <strong>{storeSettings.settings.payment_bank_name}</strong></div>
                <div>No. Rekening: <strong>{storeSettings.settings.payment_bank_account_number}</strong></div>
                <div>Atas Nama: <strong>{storeSettings.settings.payment_bank_account_name}</strong></div>
                <div style={{ marginTop: 6, fontWeight: 700, color: '#0891b2' }}>Nominal: {fmt(grandTotal)}</div>
              </div>
            </div>
          )}

          {/* Cash Input Box (Conditional) */}
          {payMethod === 'cash' && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ color: '#64748b', fontSize: 11, fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Jumlah Uang Diterima
              </div>
              <InputNumber
                size="large"
                style={{
                  width: '100%',
                  fontSize: 20,
                  fontWeight: 700,
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  borderRadius: 8,
                  height: 48,
                  display: 'flex',
                  alignItems: 'center'
                }}
                min={0}
                value={cashInput}
                onChange={setCashInput}
                formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={v => v.replace(/Rp\s?|(,*)/g, '')}
                autoFocus
              />

              {/* Quick Cash Buttons */}
              <div style={{
                display: 'flex',
                gap: 6,
                marginTop: 8,
                flexWrap: 'wrap'
              }}>
                {[
                  grandTotal,
                  Math.ceil(grandTotal / 5000) * 5000,
                  Math.ceil(grandTotal / 10000) * 10000,
                  50000,
                  100000,
                  200000
                ].filter((v, i, a) => a.indexOf(v) === i && v >= grandTotal).slice(0, 5).map(v => (
                  <button
                    key={v}
                    onClick={() => setCashInput(v)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 6,
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      color: '#64748b',
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.color = '#C23A00';
                      e.currentTarget.style.borderColor = '#C23A00';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.color = '#64748b';
                      e.currentTarget.style.borderColor = '#cbd5e1';
                    }}
                  >
                    {fmt(v)}
                  </button>
                ))}
              </div>

              {cashInput > 0 && (
                <div style={{
                  marginTop: 14,
                  padding: '12px 16px',
                  background: change < 0 ? '#FEF2F2' : '#FDF3EE',
                  borderRadius: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: change < 0 ? '1px solid #FCA5A5' : '1px solid #cbd5e1'
                }}>
                  <span style={{ color: change < 0 ? '#991B1B' : '#8B2900', fontSize: 13, fontWeight: 600 }}>
                    {change < 0 ? 'Kekurangan Uang' : 'Uang Kembalian'}
                  </span>
                  <span style={{ color: change < 0 ? '#EF4444' : '#C23A00', fontSize: 18, fontWeight: 700 }}>
                    {fmt(change)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Finalize Purchase Button */}
          <Button
            type="primary"
            block
            size="large"
            loading={paying}
            onClick={handleCheckout}
            disabled={payMethod === 'cash' && cashInput < grandTotal}
            style={{
              height: 48,
              fontSize: 14,
              fontWeight: 700,
              background: '#C23A00',
              borderColor: '#C23A00',
              borderRadius: 10,
              marginTop: 6
            }}
          >
            Selesaikan Transaksi
          </Button>
        </div>
      </Modal>

      {/* ============ IPAYMU PAYMENT MODAL ============ */}
      <Modal
        open={ipaymuModalOpen}
        onCancel={() => {
          if (ipaymuStatus !== 'paid') {
            setIpaymuModalOpen(false);
          }
        }}
        title={null}
        footer={null}
        centered
        width={400}
        closable={ipaymuStatus !== 'paid'}
        mask={{ closable: false }}
        styles={{ body: { padding: 28, background: '#ffffff', borderRadius: 16 } }}
        style={{ borderRadius: 16 }}
      >
        <div style={{ textAlign: 'center' }}>
          {/* Header */}
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#fffbeb', border: '1px solid #fbbf24',
            borderRadius: 20, padding: '6px 16px', marginBottom: 16,
          }}>
            <MobileOutlined style={{ color: '#d97706', fontSize: 14 }} />
            <span style={{ color: '#d97706', fontWeight: 700, fontSize: 12 }}>
              {ipaymuData?.is_shared ? 'QRIS Terpusat (InKasir)' : 'QRIS / Online via Duitku'}
            </span>
          </div>

          {ipaymuStatus === 'paid' ? (
            // ── Paid confirmation ──
            <div style={{ padding: '20px 0' }}>
              <CheckCircleOutlined style={{ fontSize: 64, color: '#10b981' }} />
              <div style={{ fontSize: 18, fontWeight: 700, color: '#065f46', marginTop: 12 }}>
                Pembayaran Berhasil!
              </div>
              <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
                {ipaymuData?.is_shared ? 'Transaksi telah sukses terverifikasi' : 'Transaksi telah dikonfirmasi oleh Duitku'}
              </div>
            </div>
          ) : (
            <>
              {/* Total */}
              <div style={{
                background: 'linear-gradient(135deg, #C23A00, #FF750F)',
                borderRadius: 12, padding: '12px 24px',
                marginBottom: 20, color: '#fff',
              }}>
                <div style={{ fontSize: 11, opacity: 0.85, fontWeight: 500 }}>Total Pembayaran</div>
                <div style={{ fontSize: 28, fontWeight: 800 }}>{fmt(ipaymuData?.total || 0)}</div>
                {ipaymuData?.admin_fee > 0 && (
                  <div style={{ fontSize: 11, opacity: 0.9, marginTop: 4, borderTop: '1px dashed rgba(255,255,255,0.3)', paddingTop: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span>Harga Barang: {fmt(ipaymuData.total - ipaymuData.admin_fee)}</span>
                    <span>Biaya Layanan: {fmt(ipaymuData.admin_fee)}</span>
                  </div>
                )}
              </div>

              {ipaymuData?.ipaymu_id && (
                <div style={{ fontSize: 13, color: '#64748b', marginBottom: 16, fontWeight: 600 }}>
                  No. Referensi: <span style={{ fontFamily: 'monospace', color: '#1e293b', fontSize: 14, background: '#f1f5f9', padding: '2px 8px', borderRadius: 4 }}>{ipaymuData.ipaymu_id}</span>
                </div>
              )}

              {/* QR Code dari URL Duitku atau Direct QRIS */}
              {ipaymuData?.qr_string ? (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 13, color: '#10b981', fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    <QrcodeOutlined style={{ fontSize: 16 }} /> SCAN QRIS UNTUK MEMBAYAR
                  </div>
                  <div style={{
                    display: 'inline-block',
                    border: '4px solid #10b981',
                    borderRadius: 16,
                    padding: 10,
                    background: '#fff',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.15)'
                  }}>
                    <img
                      src={ipaymuData.qr_string.startsWith('http')
                        ? ipaymuData.qr_string
                        : `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(ipaymuData.qr_string)}&format=png&ecc=M`
                      }
                      alt="QRIS Pembayaran Duitku"
                      width={200}
                      height={200}
                      style={{ display: 'block', borderRadius: 8 }}
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.nextSibling.style.display = 'flex';
                      }}
                    />
                    <div style={{
                      display: 'none', width: 200, height: 200, alignItems: 'center',
                      justifyContent: 'center', flexDirection: 'column',
                      color: '#94a3b8', fontSize: 12, gap: 6,
                    }}>
                      <MobileOutlined style={{ fontSize: 32 }} />
                      <span>QRIS tidak dapat dimuat</span>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: '#4b5563', marginTop: 8, fontWeight: 500 }}>
                    Mendukung semua aplikasi e-wallet & m-banking (GoPay, OVO, Dana, LinkAja, BCA, Mandiri, dll)
                  </div>
                </div>
              ) : ipaymuData?.url ? (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 12, color: '#92400e', fontWeight: 600, marginBottom: 8 }}>
                    📱 Scan QR untuk membuka halaman pembayaran
                  </div>
                  <div style={{
                    display: 'inline-block',
                    border: '3px solid #fbbf24',
                    borderRadius: 12,
                    padding: 6,
                    background: '#fff',
                  }}>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(ipaymuData.url)}&format=png&ecc=M`}
                      alt="QR Pembayaran Duitku"
                      width={180}
                      height={180}
                      style={{ display: 'block', borderRadius: 8 }}
                      onError={(e) => {
                        e.target.style.display = 'none';
                        e.target.nextSibling.style.display = 'flex';
                      }}
                    />
                    <div style={{
                      display: 'none', width: 180, height: 180, alignItems: 'center',
                      justifyContent: 'center', flexDirection: 'column',
                      color: '#94a3b8', fontSize: 12, gap: 6,
                    }}>
                      <MobileOutlined style={{ fontSize: 32 }} />
                      <span>QR tidak dapat dimuat</span>
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 6 }}>
                    Pelanggan scan → pilih metode bayar → bayar di halaman Duitku
                  </div>
                </div>
              ) : (
                <div style={{
                  padding: '16px', background: '#fef3c7', borderRadius: 10,
                  border: '1px solid #fbbf24', marginBottom: 16, fontSize: 13, color: '#92400e',
                }}>
                  ⚠️ QR code tidak tersedia. Gunakan tombol di bawah untuk membuka halaman pembayaran.
                </div>
              )}

              {/* Buka Halaman Pembayaran — tombol utama */}
              {ipaymuData?.url && (
                <a
                  href={ipaymuData.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'block', marginBottom: 10 }}
                >
                  <Button
                    size="large"
                    icon={<GlobalOutlined />}
                    style={{
                      width: '100%', height: 44, fontWeight: 700,
                      background: '#1e40af', borderColor: '#1e40af',
                      color: '#fff', borderRadius: 10,
                    }}
                  >
                    Buka Halaman Pembayaran
                  </Button>
                </a>
              )}

              {/* Status indicator */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: 6, marginBottom: 10,
              }}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: '#fbbf24',
                }} />
                <span style={{ fontSize: 12, color: '#92400e', fontWeight: 500 }}>
                  {ipaymuData?.is_shared ? 'Menunggu konfirmasi pembayaran QRIS...' : 'Menunggu konfirmasi pembayaran dari Duitku...'}
                </span>
              </div>

              {/* Cek Status Button */}
              <Button
                type="primary"
                size="large"
                loading={ipaymuChecking}
                onClick={handleCheckIpaymuStatus}
                style={{
                  width: '100%', height: 42, fontWeight: 700,
                  background: '#d97706', borderColor: '#d97706', borderRadius: 10,
                }}
              >
                {ipaymuChecking ? 'Mengecek...' : '✓ Sudah Bayar? Cek Status'}
              </Button>
            </>
          )}
        </div>
      </Modal>

      {/* ============ MEMBER SEARCH MODAL ============ */}
      <Modal
        open={memberModalOpen}
        onCancel={() => {
          setMemberModalOpen(false);
          setRegisteringMember(false);
        }}
        title={null}
        footer={null}
        centered
        width={380}
        styles={{ body: { padding: 24, background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12 }}
      >
        {!registeringMember ? (
          <div>
            <div style={{ color: '#0f172a', fontWeight: 700, fontSize: 14, marginBottom: 12 }}>
              Pencarian Member/Pelanggan
            </div>
            <Input.Search
              size="large"
              placeholder="Masukkan Nomor HP atau Kode Member"
              value={memberPhone}
              onChange={e => setMemberPhone(e.target.value)}
              onSearch={handleFindMember}
              enterButton="Cari"
              autoFocus
              style={{ borderRadius: 8 }}
            />
            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              onClick={() => {
                setRegisteringMember(true);
                setNewMemberPhone(memberPhone);
              }}
              style={{ marginTop: 12, borderRadius: 8, height: 40, fontWeight: 600 }}
            >
              Daftar Member Baru
            </Button>
          </div>
        ) : (
          <div>
            <div style={{ color: '#0f172a', fontWeight: 700, fontSize: 14, marginBottom: 16 }}>
              Pendaftaran Member Baru
            </div>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>Nama Lengkap</div>
              <Input
                size="large"
                placeholder="Contoh: Bambang Pamungkas"
                value={newMemberName}
                onChange={e => setNewMemberName(e.target.value)}
                style={{ borderRadius: 8 }}
              />
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>Nomor HP/Telepon</div>
              <Input
                size="large"
                placeholder="Contoh: 08123456xxx"
                value={newMemberPhone}
                onChange={e => setNewMemberPhone(e.target.value)}
                style={{ borderRadius: 8 }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <Button
                size="large"
                style={{ flex: 1, borderRadius: 8 }}
                onClick={() => setRegisteringMember(false)}
              >
                Batal
              </Button>
              <Button
                type="primary"
                size="large"
                style={{ flex: 2, borderRadius: 8, background: '#C23A00', borderColor: '#C23A00', fontWeight: 700 }}
                loading={savingMember}
                onClick={handleCreateMember}
              >
                Daftar & Terapkan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ============ CLOSE REGISTER MODAL ============ */}
      <Modal
        open={closeModalOpen}
        onCancel={() => setCloseModalOpen(false)}
        title={null}
        footer={null}
        centered
        width={400}
        styles={{ body: { padding: 24, background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12 }}
      >
        <div style={{ color: '#0f172a' }}>
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
            <WarningOutlined style={{ color: '#f59e0b' }} /> Tutup Shift Kasir
          </div>
          <div style={{ color: '#64748b', display: 'block', marginBottom: 16, fontSize: 12, lineHeight: 1.5 }}>
            Masukkan total kas fisik aktual yang dihitung di dalam laci kasir saat ini untuk menutup register.
          </div>

          <div style={{ marginBottom: 20 }}>
            <span style={{ display: 'block', fontSize: 11, color: '#64748b', marginBottom: 6, fontWeight: 700 }}>
              UANG TUNAI AKTUAL
            </span>
            <InputNumber
              size="large"
              style={{
                width: '100%',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                color: '#0f172a',
                fontSize: 18,
                fontWeight: 700,
                borderRadius: 8
              }}
              min={0}
              value={actualCash}
              onChange={setActualCash}
              formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={v => v.replace(/Rp\s?|(,*)/g, '')}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button
              onClick={() => setCloseModalOpen(false)}
              style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#64748b', borderRadius: 8 }}
            >
              Batal
            </Button>
            <Button
              danger
              loading={closing}
              onClick={handleCloseRegister}
              style={{ borderRadius: 8, fontWeight: 700 }}
            >
              Tutup Kasir
            </Button>
          </div>
        </div>
      </Modal>

      {/* ============ VARIANT SELECTION MODAL ============ */}
      <Modal
        open={!!variantModalProduct}
        onCancel={() => setVariantModalProduct(null)}
        title={null}
        footer={null}
        centered
        width={360}
        styles={{ body: { padding: 24, background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12 }}
      >
        <div>
          <div style={{
            color: '#0f172a',
            fontWeight: 800,
            fontSize: 14,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}>
            <TagOutlined style={{ color: '#C23A00' }} /> Pilih Varian: {variantModalProduct?.name}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(variantModalProduct?.variants || []).map(v => (
              <button
                key={v.variant_id}
                disabled={v.stock <= 0}
                style={{
                  textAlign: 'left',
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  color: '#0f172a',
                  cursor: v.stock <= 0 ? 'not-allowed' : 'pointer',
                  opacity: v.stock <= 0 ? 0.5 : 1,
                  transition: 'all 0.15s',
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
                onClick={() => {
                  addToCart(variantModalProduct, v);
                  setVariantModalProduct(null);
                }}
                onMouseEnter={e => { if (v.stock > 0) e.currentTarget.style.borderColor = '#C23A00'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = '#e2e8f0'; }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{v.label}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    Stok: {v.stock <= 0 ? 'Habis' : v.stock}
                  </div>
                </div>
                <div style={{ fontWeight: 800, color: '#C23A00', fontSize: 14 }}>{fmt(v.price)}</div>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* ============ PRINT RECEIPT COMPONENT ============ */}
      {receiptData && (
        <PosPrintReceipt
          data={receiptData}
          storeSettings={storeSettings}
          onClose={() => setReceiptData(null)}
        />
      )}

      {/* ============ ORDERS DRAWER ============ */}
      <Drawer
        open={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HistoryOutlined style={{ color: '#C23A00' }} />
            <span style={{ fontWeight: 700 }}>Riwayat Order Hari Ini</span>
            <Tag color="green">{orders.length} transaksi</Tag>
          </div>
        }
        width={560}
        styles={{ body: { padding: 0, background: '#f8fafc' } }}
      >
        {/* Search */}
        <div style={{ padding: '16px 20px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
          <Input
            allowClear
            placeholder="Cari no. invoice..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={ordersSearch}
            onChange={e => {
              setOrdersSearch(e.target.value);
              fetchOrders(e.target.value);
            }}
          />
        </div>

        <Spin spinning={ordersLoading}>
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {orders.length === 0 && !ordersLoading && (
              <Empty description="Belum ada transaksi hari ini" style={{ marginTop: 40 }} />
            )}
            {orders.map(order => {
              const payMethod = order.payments?.map(p => p.method?.toUpperCase()).join('+') || '-';
              const itemCount = order.items?.length || 0;
              const statusColor = { completed: '#10b981', voided: '#ef4444', returned: '#f59e0b' }[order.status] || '#94a3b8';
              const statusLabel = { completed: 'Selesai', voided: 'Batal', returned: 'Retur' }[order.status] || order.status;
              return (
                <div
                  key={order.id}
                  style={{
                    background: '#fff',
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                    padding: '14px 16px',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.04)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#1e40af' }}>{order.transaction_code}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                        {new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        {' · '}{order.cashier?.name || 'Kasir'}
                        {order.member ? ` · ${order.member.name}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span style={{
                        background: statusColor + '1a',
                        color: statusColor,
                        borderRadius: 6,
                        padding: '2px 8px',
                        fontSize: 11,
                        fontWeight: 600
                      }}>{statusLabel}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {itemCount} item · {payMethod}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontWeight: 800, fontSize: 15, color: '#0f172a' }}>
                        {fmt(order.total)}
                      </span>
                      {order.status === 'completed' && (
                        <button
                          onClick={() => {
                            setReceiptData(order);
                            setOrdersOpen(false);
                          }}
                          style={{
                            border: '1px solid #C23A00',
                            borderRadius: 8,
                            background: 'transparent',
                            color: '#C23A00',
                            padding: '4px 10px',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4
                          }}
                        >
                          <PrinterOutlined />
                          <span>Cetak</span>
                        </button>
                      )}
                      {order.status === 'pending' && (
                        <button
                          onClick={() => {
                            const payment = order.payments?.[0];
                            const payData = payment?.payment_data ?? {};
                            setIpaymuData({
                              url: payData.url || payData.checkout_url,
                              qr_string: payData.qr_string,
                              ipaymu_id: payData.reference || payData.ipaymu_id || order.transaction_code,
                              transaction_id: order.id,
                              total: payData.payment_amount || order.total, // nominal dari gateway (termasuk admin)
                              admin_fee: payData.admin_fee || 0,
                              is_shared: payData.is_shared || payment?.method === 'qris_shared',
                            });
                            setIpaymuStatus('pending');
                            setIpaymuModalOpen(true);
                            setOrdersOpen(false);
                          }}
                          style={{
                            border: '1px solid #d97706',
                            borderRadius: 8,
                            background: '#fffbeb',
                            color: '#d97706',
                            padding: '4px 10px',
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4
                          }}
                        >
                          <QrcodeOutlined />
                          <span>Cek Status / QR</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Spin>
      </Drawer>

      {/* ============ TABLE NUMBER MODAL (FnB) ============ */}
      <Modal
        open={tableModalOpen}
        onCancel={() => setTableModalOpen(false)}
        footer={null}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 16 }}>
            <span style={{ fontSize: 20 }}>🪑</span> Pilih Nomor Meja
          </div>
        }
        width={480}
        centered
      >
        <div style={{ marginTop: 12 }}>
          {/* Grid Meja */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 10,
            marginBottom: 20,
          }}>
            {Array.from({ length: fnbTableCount }, (_, i) => i + 1).map(n => (
              <button
                key={n}
                onClick={() => { setTableNumber(String(n)); setTableModalOpen(false); }}
                style={{
                  padding: '12px 6px',
                  borderRadius: 10,
                  border: tableNumber === String(n) ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                  background: tableNumber === String(n) ? '#eff6ff' : '#f8fafc',
                  cursor: 'pointer',
                  fontWeight: 800,
                  fontSize: 15,
                  color: tableNumber === String(n) ? '#3b82f6' : '#0f172a',
                  transition: 'all 0.15s',
                  outline: 'none',
                }}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Manual input */}
          <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16, display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>Atau ketik nomor:</span>
            <Input
              placeholder="Nomor meja..."
              value={tableNumber}
              onChange={e => setTableNumber(e.target.value)}
              style={{ borderRadius: 8 }}
              onPressEnter={() => setTableModalOpen(false)}
            />
            <Button
              type="primary"
              onClick={() => setTableModalOpen(false)}
              style={{ background: '#3b82f6', border: 'none', borderRadius: 8, fontWeight: 700 }}
            >
              OK
            </Button>
          </div>
        </div>
      </Modal>

      {/* ============ MEMBER POINTS OTP MODAL ============ */}
      <Modal
        title="Verifikasi OTP Penukaran Poin"
        open={otpModalVisible}
        onOk={verifyPointOtp}
        onCancel={() => {
          setOtpModalVisible(false);
          setUsePoints(false);
          setPointsRedeemed(0);
        }}
        confirmLoading={verifyingOtp}
        okText="Verifikasi"
        cancelText="Batal"
        centered
        width={380}
        styles={{ body: { padding: '24px 24px 16px', background: '#ffffff', borderRadius: 12 } }}
        style={{ borderRadius: 12 }}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>💬</div>
          <p style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, margin: 0 }}>
            Demi keamanan, masukkan 6 digit kode OTP yang telah dikirim ke nomor WhatsApp member <strong>{member?.name}</strong> ({member?.phone}).
          </p>
        </div>
        <Input
          placeholder="000000"
          value={otpInput}
          onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ''))}
          maxLength={6}
          style={{ fontSize: 24, textAlign: 'center', letterSpacing: 8, height: 48, borderRadius: 8, fontWeight: '750', color: '#0f172a' }}
        />
        <div style={{ marginTop: 16, textAlign: 'center' }}>
          {countdown > 0 ? (
            <span style={{ fontSize: 12, color: '#64748b' }}>Kirim ulang kode dalam <strong>{countdown}</strong> detik</span>
          ) : (
            <Button type="link" size="small" onClick={sendPointOtp} loading={sendingOtp} style={{ fontWeight: 600 }}>
              Kirim Ulang OTP
            </Button>
          )}
        </div>
      </Modal>

      {/* ============ F&B TABLE STATUS MANAGEMENT MODAL ============ */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TableOutlined style={{ color: '#10b981' }} />
            <span style={{ fontWeight: 800 }}>Status Meja Resto</span>
          </div>
        }
        open={tableStatusModalOpen}
        onCancel={() => setTableStatusModalOpen(false)}
        footer={null}
        width={560}
      >
        {loadingAllTables ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <div style={{ fontSize: 13, color: '#888', marginTop: 10 }}>Memuat data meja...</div>
          </div>
        ) : allTables.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>
            <TableOutlined style={{ fontSize: 48, marginBottom: 12 }} />
            <div>Belum ada data meja terdaftar.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
            {allTables.map(table => {
              const cfg = {
                available: { bg: '#f0fdf4', border: '#86efac', color: '#166534', label: 'Kosong' },
                occupied:  { bg: '#fff7ed', border: '#fdba74', color: '#9a3412', label: 'Terisi' },
                reserved:  { bg: '#eff6ff', border: '#93c5fd', color: '#1e3a8a', label: 'Dipesan' },
              }[table.status] || { bg: '#f9fafb', border: '#e5e7eb', color: '#374151', label: table.status };
              const isUpdating = updatingTableId === table.id;
              return (
                <div key={table.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 14px', borderRadius: 12,
                  background: cfg.bg, border: `1.5px solid ${cfg.border}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{
                      width: 38, height: 38, borderRadius: 10, border: `2px solid ${cfg.border}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: '#fff', fontSize: 14, fontWeight: 900, color: cfg.color,
                    }}>
                      {table.name.length <= 3 ? table.name : table.name[0]}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: '#111' }}>Meja {table.name}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>{table.branch?.name || 'Pusat'}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color,
                      borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 800,
                    }}>{cfg.label}</span>
                    {table.status !== 'available' && (
                      <button
                        onClick={() => quickUpdateTableStatus(table.id, 'available')}
                        disabled={isUpdating}
                        style={{
                          background: '#f0fdf4', border: '1px solid #86efac', color: '#166534',
                          borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700,
                          cursor: 'pointer', opacity: isUpdating ? 0.6 : 1,
                        }}
                      >
                        ✓ Kosongkan
                      </button>
                    )}
                    {table.status !== 'occupied' && (
                      <button
                        onClick={() => quickUpdateTableStatus(table.id, 'occupied')}
                        disabled={isUpdating}
                        style={{
                          background: '#fff7ed', border: '1px solid #fdba74', color: '#9a3412',
                          borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700,
                          cursor: 'pointer', opacity: isUpdating ? 0.6 : 1,
                        }}
                      >
                        Isi Meja
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div style={{ marginTop: 16, textAlign: 'right' }}>
          <button
            onClick={fetchAllTables}
            style={{
              background: 'none', border: '1px solid #e2e8f0', color: '#64748b',
              borderRadius: 8, padding: '6px 14px', fontSize: 12, cursor: 'pointer', fontWeight: 600,
            }}
          >
            🔄 Refresh
          </button>
        </div>
      </Modal>

      {/* ============ F&B TABLE / QR ORDER SCANNER MODAL ============ */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <QrcodeOutlined style={{ color: '#f06209' }} />
            <span style={{ fontWeight: 800 }}>Cari Antrean QR Resto</span>
          </div>
        }
        open={tableOrderModalOpen}
        onCancel={() => setTableOrderModalOpen(false)}
        footer={null}
        width={680}
        centered
        destroyOnClose
      >
        <div style={{ padding: '12px 0 0' }}>
          <p style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>
            Masukkan nomor antrean, kode transaksi, atau <strong>scan QR code antrean</strong> pelanggan restoran untuk menarik item pesanan ke keranjang kasir.
          </p>

          <Input.Search
            placeholder="Masukkan Nomor Antrean / Kode Transaksi / Nama..."
            allowClear
            enterButton="Cari Antrean"
            size="large"
            value={tableOrderSearch}
            onChange={(e) => setTableOrderSearch(e.target.value)}
            onSearch={handleTableOrderSearchSubmit}
            style={{ marginBottom: 24 }}
          />

          <Spin spinning={loadingTableOrders}>
            <div style={{ maxHeight: 380, overflowY: 'auto', paddingRight: 4 }}>
              {pendingTableOrders.length === 0 && !loadingTableOrders && (
                <Empty description="Tidak ada antrean pesanan resto yang aktif saat ini." />
              )}
              {pendingTableOrders.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                  {pendingTableOrders
                    .filter(order => {
                      const q = tableOrderSearch.toLowerCase().trim();
                      if (!q) return true;
                      const queueStr = `#${order.queue_number}`;
                      const txCode = order.transaction_code.toLowerCase();
                      const tableNum = (order.table_number || '').toLowerCase();
                      const noteStr = (order.notes || '').toLowerCase();
                      return queueStr.includes(q) || txCode.includes(q) || tableNum.includes(q) || noteStr.includes(q) || order.queue_number.toString() === q;
                    })
                    .map(order => {
                      let custName = '';
                      if (order.notes && order.notes.startsWith('Self-Order: ')) {
                        custName = order.notes.replace('Self-Order: ', '');
                      } else {
                        custName = order.notes || 'Pelanggan';
                      }
                      return (
                        <div
                          key={order.id}
                          style={{
                            padding: '14px 16px',
                            background: '#FFFaf7',
                            border: '1.2px solid #FED7AA',
                            borderRadius: 12,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                          }}
                          onClick={() => loadTableOrder(order)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <span style={{ background: '#f06209', color: '#fff', padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 'bold' }}>
                              Antrean #{order.queue_number}
                            </span>
                            <span style={{ fontSize: 13, fontWeight: 'bold', color: '#1e293b' }}>
                              Meja {order.table_number}
                            </span>
                          </div>
                          <div style={{ fontWeight: '800', fontSize: 15, color: '#2a1c15', marginBottom: 4 }}>{custName}</div>
                          <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace', marginBottom: 8 }}>{order.transaction_code}</div>
                          <div style={{ borderTop: '1px dashed #E2E8F0', paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 12, color: '#64748b' }}>{order.items?.length || 0} item</span>
                            <span style={{ fontSize: 14, fontWeight: 'bold', color: '#f06209' }}>{fmt(order.total)}</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </Spin>
        </div>
      </Modal>
    </div>
  );
}