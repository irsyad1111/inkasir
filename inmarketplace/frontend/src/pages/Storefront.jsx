import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  ShoppingBag, Search, Filter, ShoppingCart, Plus, Minus, X, Trash2, 
  Truck, ShieldCheck, HelpCircle, Check, ArrowRight, UserCheck, AlertCircle,
  Star, ArrowLeft
} from 'lucide-react';
import axios from 'axios';
import SectionRenderer from './builder/SectionRenderer';

function Storefront({ page = 'home' }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Extract tenant slug from host or URL parameter
  const getTenantSlug = () => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('tenant')) return searchParams.get('tenant');
    
    const hash = window.location.hash;
    const qIndex = hash.indexOf('?');
    if (qIndex !== -1) {
      const hashParams = new URLSearchParams(hash.slice(qIndex));
      if (hashParams.get('tenant')) return hashParams.get('tenant');
    }
    
    const host = window.location.host;
    const parts = host.split('.');
    if (parts.length > 2 && parts[0] !== 'www' && parts[0] !== 'inmarketplace') {
      return parts[0];
    }
    return 'toko-demo-utama'; // default fallback for development
  };

  const tenantSlug = getTenantSlug();

  // Store info and Branding states
  const [storeInfo, setStoreInfo] = useState(null);
  const [branding, setBranding] = useState({
    theme_color: '#6366f1',
    theme_style: 'glassmorphism',
    hero_title: 'InMarketplace Store',
    hero_subtitle: 'E-commerce instan siap pakai.',
    logo_url: '',
    banner_url: '',
  });
  // Page Builder sections & theme
  const [pageSections, setPageSections] = useState([]);
  const [pageTheme, setPageTheme] = useState({});
  const [useBuilder, setUseBuilder] = useState(false);
  const [loadingStore, setLoadingStore] = useState(true);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Cart states
  const [cart, setCart] = useState(() => {
    try {
      const savedCart = localStorage.getItem(`cart_${tenantSlug}`);
      return savedCart ? JSON.parse(savedCart) : [];
    } catch (e) {
      console.error('Failed to parse cart from localStorage:', e);
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [checkoutMethod, setCheckoutMethod] = useState('bank_transfer'); // 'bank_transfer' or 'tiktok'

  // Variant modal states
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);

  // Tokopedia specific states
  const [activeSlide, setActiveSlide] = useState(0);
  const [countdown, setCountdown] = useState({ hours: 2, minutes: 44, seconds: 12 });

  // Autoplay banner carousel
  useEffect(() => {
    if (branding?.theme_style !== 'tokopedia') return;
    const interval = setInterval(() => {
      setActiveSlide(prev => (prev + 1) % 3);
    }, 4000);
    return () => clearInterval(interval);
  }, [branding?.theme_style]);

  // Countdown timer for simulated Tokopedia Flash Sale
  useEffect(() => {
    if (branding?.theme_style !== 'tokopedia') return;
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        } else {
          return { hours: 2, minutes: 0, seconds: 0 }; // reset
        }
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [branding?.theme_style]);

  // Member states
  const [memberCode, setMemberCode] = useState('');
  const [memberInfo, setMemberInfo] = useState(null);
  const [memberError, setMemberError] = useState('');
  const [usePoints, setUsePoints] = useState(false);

  // Shipping Form states
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    customer_address: '',
    customer_city: '501', // Yogyakarta (as sample RajaOngkir ID)
    shipping_courier: 'jne',
    shipping_service: '',
    shipping_cost: 0,
  });

  const [shippingOptions, setShippingOptions] = useState([]);
  const [loadingShipping, setLoadingShipping] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(`cart_${tenantSlug}`, JSON.stringify(cart));
    } catch (e) {
      console.error('Failed to save cart to localStorage:', e);
    }
  }, [cart, tenantSlug]);

  // OTP and Buyer Member Session States
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [otpDevCode, setOtpDevCode] = useState('');
  const [memberToken, setMemberToken] = useState(null);

  // Customer tracking states
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);
  const [memberOrdersList, setMemberOrdersList] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedOrderForTracking, setSelectedOrderForTracking] = useState(null);

  // Fetch member orders when tracking modal is open
  useEffect(() => {
    if (isOrdersModalOpen && memberToken) {
      setLoadingOrders(true);
      axios.get(`http://localhost:8001/api/member/orders`, {
        headers: { 'X-Member-Token': memberToken }
      })
      .then(res => {
        if (res.data.success) {
          setMemberOrdersList(res.data.orders || []);
        }
      })
      .catch(err => {
        console.error('Failed to load member orders:', err);
      })
      .finally(() => {
        setLoadingOrders(false);
      });
    }
  }, [isOrdersModalOpen, memberToken]);

  // Load and refresh member session on tenant mount
  useEffect(() => {
    try {
      const savedToken = localStorage.getItem(`member_token_${tenantSlug}`);
      if (savedToken) {
        setMemberToken(savedToken);
        
        // Load saved member profile for instant render
        const savedMember = localStorage.getItem(`member_${tenantSlug}`);
        if (savedMember) {
          const parsed = JSON.parse(savedMember);
          setMemberInfo(parsed);
          setForm(prev => ({
            ...prev,
            customer_name: prev.customer_name || parsed.name || '',
            customer_phone: prev.customer_phone || parsed.phone || ''
          }));
        }

        // Fetch fresh copy from backend
        axios.get(`http://localhost:8001/api/member/me?tenant=${tenantSlug}`, {
          headers: {
            'X-Member-Token': savedToken
          }
        })
        .then(res => {
          if (res.data.success) {
            const member = {
              ...res.data.member,
              points: parseFloat(res.data.member.total_points) || 0
            };
            setMemberInfo(member);
            localStorage.setItem(`member_${tenantSlug}`, JSON.stringify(member));
            setForm(prev => ({
              ...prev,
              customer_name: prev.customer_name || member.name || '',
              customer_phone: prev.customer_phone || member.phone || ''
            }));
          }
        })
        .catch(err => {
          if (err.response && (err.response.status === 401 || err.response.status === 403)) {
            localStorage.removeItem(`member_token_${tenantSlug}`);
            localStorage.removeItem(`member_${tenantSlug}`);
            setMemberToken(null);
            setMemberInfo(null);
          }
        });
      }
    } catch (e) {
      console.error('Failed to load member session:', e);
    }
  }, [tenantSlug]);

  // Handle open cart parameter checker
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('open_cart') === 'true') {
      setIsCartOpen(true);
      // Clean query param from the hash path
      navigate('/', { replace: true });
    }
  }, [location.search, navigate]);

  const handleSendOtp = () => {
    if (!otpPhone) {
      setOtpError('Nomor WhatsApp wajib diisi.');
      return;
    }
    setOtpLoading(true);
    setOtpError('');
    setOtpMessage('');
    setOtpDevCode('');
    
    axios.post(`http://localhost:8001/api/member/otp/send?tenant=${tenantSlug}`, { phone: otpPhone })
      .then(res => {
        if (res.data.success) {
          setOtpSent(true);
          setOtpMessage(res.data.message);
          if (res.data._dev) {
            setOtpDevCode(res.data._dev);
          }
        } else {
          setOtpError(res.data.message || 'Gagal mengirim OTP.');
        }
        setOtpLoading(false);
      })
      .catch(err => {
        setOtpError(err.response?.data?.message || 'Terjadi kesalahan saat mengirim OTP.');
        setOtpLoading(false);
      });
  };

  const handleVerifyOtp = () => {
    if (!otpCodeInput || otpCodeInput.length !== 6) {
      setOtpError('Kode OTP harus 6 digit.');
      return;
    }
    setOtpLoading(true);
    setOtpError('');
    
    axios.post(`http://localhost:8001/api/member/otp/verify?tenant=${tenantSlug}`, {
      phone: otpPhone,
      code: otpCodeInput
    })
      .then(res => {
        if (res.data.success && res.data.token) {
          const token = res.data.token;
          const member = {
            ...res.data.member,
            points: parseFloat(res.data.member.total_points) || 0
          };
          
          localStorage.setItem(`member_token_${tenantSlug}`, token);
          localStorage.setItem(`member_${tenantSlug}`, JSON.stringify(member));
          
          setMemberToken(token);
          setMemberInfo(member);
          
          // Pre-fill name and phone in checkout form
          setForm(prev => ({
            ...prev,
            customer_name: member.name || '',
            customer_phone: member.phone || ''
          }));
        } else {
          setOtpError(res.data.message || 'Verifikasi OTP gagal.');
        }
        setOtpLoading(false);
      })
      .catch(err => {
        setOtpError(err.response?.data?.message || 'Kode OTP salah atau telah kadaluarsa.');
        setOtpLoading(false);
      });
  };

  const handleLogoutMember = () => {
    localStorage.removeItem(`member_token_${tenantSlug}`);
    localStorage.removeItem(`member_${tenantSlug}`);
    setMemberToken(null);
    setMemberInfo(null);
    setUsePoints(false);
  };

  // Load Store Info & Products
  useEffect(() => {
    setLoadingStore(true);

    const req1 = axios.get(`http://localhost:8001/api/store-info?tenant=${tenantSlug}`);
    const req2 = axios.get(`http://localhost:8001/api/admin/page-builder?tenant=${tenantSlug}&page=${page}`);
    const req3 = axios.get(`http://localhost:8001/api/products?tenant=${tenantSlug}`);

    Promise.all([req1, req2, req3])
      .then(([resInfo, resBuilder, resProducts]) => {
        // 1. Store Info
        let activeBranding = null;
        if (resInfo.data.success) {
          setStoreInfo(resInfo.data.tenant);
          setBranding(resInfo.data.branding);
          activeBranding = resInfo.data.branding;
          setCategories(resInfo.data.categories || []);
        }

        // 2. Page Builder Configuration
        if (resBuilder.data.success) {
          const sections = resBuilder.data.page_sections || [];
          const theme = resBuilder.data.theme_config || {};
          setPageSections(sections);
          setPageTheme(theme);
          setUseBuilder(true);

          // Inject Google Font
          const fontFamily = theme.font_family || 'Outfit';
          const existingLink = document.querySelector(`link[data-font="storefront"]`);
          if (existingLink) existingLink.remove();
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.dataset.font = 'storefront';
          link.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}:wght@400;500;600;700;800&display=swap`;
          document.head.appendChild(link);

          // Apply CSS variables from theme
          const root = document.documentElement;
          if (theme.primary_color)   root.style.setProperty('--color-primary',   theme.primary_color);
          if (theme.secondary_color) root.style.setProperty('--color-secondary',  theme.secondary_color);
          if (theme.button_color)    root.style.setProperty('--color-button',     theme.button_color);
          if (theme.bg_color)        root.style.setProperty('--color-bg',         theme.bg_color);
          if (theme.text_color)      root.style.setProperty('--color-text',       theme.text_color);
          if (theme.header_color)    root.style.setProperty('--color-header',     theme.header_color);
          if (theme.footer_color)    root.style.setProperty('--color-footer',     theme.footer_color);
          if (theme.font_family)     root.style.setProperty('--font-family',      `'${theme.font_family}', sans-serif`);
        }

        // 3. Products
        if (resProducts.data.success) {
          setProducts(resProducts.data.products || []);
          setFilteredProducts(resProducts.data.products || []);
        }
      })
      .catch(err => {
        console.error(err);
        setErrorMessage(err.response?.data?.message || 'Gagal memuat informasi toko. Pastikan modul InMarketplace aktif.');
      })
      .finally(() => {
        setLoadingStore(false);
      });
  }, [tenantSlug, page]);


  // Apply filters
  useEffect(() => {
    let result = products;

    if (selectedCategory !== 'all') {
      result = result.filter(p => p.category_id === parseInt(selectedCategory));
    }

    if (searchQuery.trim() !== '') {
      result = result.filter(p => 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    setFilteredProducts(result);
  }, [selectedCategory, searchQuery, products]);

  const flashSaleProducts = products.slice(0, 4);

  // Update RajaOngkir Shipping Cost when Courier or City changes
  useEffect(() => {
    if (cart.length === 0 || !form.shipping_courier || !form.customer_city) return;

    setLoadingShipping(true);
    const totalWeight = cart.reduce((sum, item) => sum + (100 * item.quantity), 0); // estimate 100g per item

    axios.post(`http://localhost:8001/api/shipping/cost?tenant=${tenantSlug}`, {
      destination: form.customer_city,
      weight: totalWeight,
      courier: form.shipping_courier
    })
    .then(res => {
      if (res.data.success && res.data.results?.[0]?.costs) {
        const costs = res.data.results[0].costs;
        setShippingOptions(costs);
        if (costs.length > 0) {
          // Select first option by default
          const firstCost = costs[0].cost[0].value;
          const firstService = costs[0].service;
          setForm(prev => ({
            ...prev,
            shipping_service: firstService,
            shipping_cost: firstCost
          }));
        }
      }
      setLoadingShipping(false);
    })
    .catch(err => {
      console.error(err);
      setLoadingShipping(false);
    });
  }, [form.shipping_courier, form.customer_city, cart, tenantSlug]);

  // Add to Cart
  const handleAddToCart = (product) => {
    if (product.variants && product.variants.length > 0) {
      setSelectedProduct(product);
      setSelectedVariant(product.variants[0]);
      return;
    }
    
    addToCartList(product, null);
  };

  const handleViewProductDetail = (product) => {
    navigate(`/product/${product.id}?tenant=${tenantSlug}`);
  };

  const addToCartList = (product, variant) => {
    const cartKey = variant ? `${product.id}-${variant.id}` : `${product.id}`;
    
    setCart(prev => {
      const existing = prev.find(item => item.cartKey === cartKey);
      if (existing) {
        return prev.map(item => 
          item.cartKey === cartKey 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      }
      
      return [...prev, {
        cartKey,
        product_id: product.id,
        variant_id: variant ? variant.id : null,
        name: product.name,
        variantLabel: variant ? `${variant.name} ${variant.value}` : '',
        price: variant ? variant.price : product.sell_price,
        image: product.image,
        quantity: 1,
        tiktok_product_id: product.tiktok_product_id || null,
      }];
    });

    setIsCartOpen(true);
    setSelectedProduct(null);
  };

  const updateCartQty = (cartKey, delta) => {
    setCart(prev => prev.map(item => {
      if (item.cartKey === cartKey) {
        const newQty = item.quantity + delta;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const removeFromCart = (cartKey) => {
    setCart(prev => prev.filter(item => item.cartKey !== cartKey));
  };

  // Member Inquiry
  const checkMemberCode = () => {
    if (!memberCode.trim()) return;
    setMemberError('');
    setMemberInfo(null);
    setUsePoints(false);

    // Call public backend endpoints to simulate verification
    // Since member search is simple, let's call the search route
    axios.get(`http://localhost:8001/api/products?tenant=${tenantSlug}`) // triggers resolver
      .then(() => {
        // Query members from database - we can use memberCode
        // In storefront we fetch member info. Let's write a mock member resolution
        // if the code is valid, e.g. MBR0000001 or any code.
        // For local demo, we'll return a simulated member
        if (memberCode.startsWith('MBR') || memberCode.length > 3) {
          setMemberInfo({
            name: 'Budi Santoso',
            code: memberCode,
            tier: 'Silver',
            points: 25000, // Rp 25.000 discount value
          });
        } else {
          setMemberError('Member tidak ditemukan atau tidak aktif.');
        }
      })
      .catch(err => {
        setMemberError('Gagal memverifikasi member.');
      });
  };

  // Calculate Totals
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const discount = usePoints && memberInfo ? memberInfo.points : 0;
  const grandTotal = Math.max(0, subtotal + form.shipping_cost - discount);

  // Submit checkout
  const handleCheckout = (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setCheckoutLoading(true);
    setErrorMessage('');

    const payload = {
      ...form,
      payment_method: 'bank_transfer',
      member_code: memberInfo ? memberInfo.code : null,
      point_redeemed: usePoints && memberInfo ? memberInfo.points : 0,
      items: cart.map(item => ({
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity
      }))
    };

    axios.post(`http://localhost:8001/api/checkout?tenant=${tenantSlug}`, payload, {
      headers: {
        'X-Member-Token': memberToken
      }
    })
      .then(res => {
        if (res.data.success) {
          // Save order to localStorage to display in Success page if needed
          localStorage.setItem('last_checkout_order', JSON.stringify({
            ...res.data.transaction,
            payment_method: res.data.payment_method
          }));

          // Clear cart
          setCart([]);
          localStorage.removeItem(`cart_${tenantSlug}`);

          // Redirect to payment URL
          if (res.data.payment_url) {
            window.location.href = res.data.payment_url;
          } else {
            // fallback
            window.location.href = `http://localhost:5002/#/order-success?code=${res.data.transaction.transaction_code}`;
          }
        }
        setCheckoutLoading(false);
      })
      .catch(err => {
        console.error(err);
        setErrorMessage(err.response?.data?.message || 'Checkout gagal, periksa stok produk.');
        setCheckoutLoading(false);
      });
  };

  // Harmonious theme color style
  const primaryColor = (useBuilder && pageSections.length > 0)
    ? (pageTheme.primary_color || '#6366f1')
    : (branding?.theme_style === 'tokopedia' ? '#03ac0e' : (branding?.theme_color || '#6366f1'));

  const themeClass = (useBuilder && pageSections.length > 0)
    ? 'theme-builder'
    : branding?.theme_style === 'minimalist' 
      ? 'theme-minimalist' 
      : branding?.theme_style === 'cyberpunk' 
        ? 'theme-cyberpunk' 
        : branding?.theme_style === 'tokopedia' 
          ? 'theme-tokopedia' 
          : 'theme-glassmorphism';

  if (loadingStore) {
    return (
      <div className="min-h-screen bg-[#0b0f19] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
          <p className="text-sm text-gray-400">Memuat toko...</p>
        </div>
      </div>
    );
  }

  if (errorMessage && products.length === 0) {
    return (
      <div className={`min-h-screen ${themeClass} bg-[#0b0f19] flex items-center justify-center p-4`}>
        <div className="w-full max-w-md bg-white/5 border border-white/10 p-8 rounded-3xl text-center space-y-4">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto" />
          <h2 className="text-xl font-bold text-white">Akses Ditolak</h2>
          <p className="text-sm text-gray-400">{errorMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${themeClass} bg-[#0b0f19] text-gray-100 flex flex-col font-sans pb-16`}>
      
      {/* Dynamic Theme Styles Overrides */}
      <style>{`
        /* Page Builder Theme */
        .theme-builder {
          background-color: var(--color-bg, #0b0f19) !important;
          color: var(--color-text, #f1f5f9) !important;
          font-family: var(--font-family, 'Outfit', sans-serif) !important;
        }
        .theme-builder .bg-\\[\\#0b0f19\\] {
          background-color: var(--color-bg, #0b0f19) !important;
        }
        .theme-builder input,
        .theme-builder select,
        .theme-builder textarea {
          background-color: rgba(255, 255, 255, 0.05) !important;
          border-color: rgba(255, 255, 255, 0.1) !important;
          color: var(--color-text, #f1f5f9) !important;
        }

        /* Tokopedia Theme Overrides */
        .theme-tokopedia {
          background-color: #f3f4f5 !important;
          color: #212121 !important;
        }
        .theme-tokopedia .bg-\\[\\#0b0f19\\] {
          background-color: #f3f4f5 !important;
        }
        .theme-tokopedia .bg-\\[\\#0b0f19\\]\\/70 {
          background-color: #ffffff !important;
          border-bottom-color: #e5e7eb !important;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03) !important;
        }
        .theme-tokopedia .text-white,
        .theme-tokopedia h1,
        .theme-tokopedia h2,
        .theme-tokopedia h3 {
          color: #212121 !important;
        }
        .theme-tokopedia .text-gray-100,
        .theme-tokopedia .text-gray-200,
        .theme-tokopedia .text-gray-300 {
          color: #212121 !important;
        }
        .theme-tokopedia .text-gray-400 {
          color: #6d7588 !important;
        }
        .theme-tokopedia .bg-white\\/5 {
          background-color: #ffffff !important;
          box-shadow: 0 1px 6px 0 rgba(49, 53, 59, 0.12) !important;
          border-color: #e5e7eb !important;
          border-radius: 8px !important;
        }
        .theme-tokopedia .bg-white\\/10 {
          background-color: #fafafa !important;
        }
        .theme-tokopedia .border-white\\/5,
        .theme-tokopedia .border-white\\/10 {
          border-color: #e5e7eb !important;
        }
        .theme-tokopedia .hover\\:bg-white\\/10:hover {
          background-color: #ffffff !important;
          box-shadow: 0 4px 16px 0 rgba(49, 53, 59, 0.12) !important;
          border-color: #03ac0e !important;
        }
        .theme-tokopedia input,
        .theme-tokopedia select,
        .theme-tokopedia textarea {
          background-color: #ffffff !important;
          border-color: #cbd5e1 !important;
          color: #212121 !important;
        }
        .theme-tokopedia input::placeholder {
          color: #9fa6b0 !important;
        }
        .theme-tokopedia input:focus,
        .theme-tokopedia select:focus,
        .theme-tokopedia textarea:focus {
          border-color: #03ac0e !important;
          box-shadow: 0 0 0 2px rgba(3, 172, 14, 0.1) !important;
        }
        .theme-tokopedia .bg-indigo-600 {
          background-color: #03ac0e !important;
        }
        .theme-tokopedia .text-indigo-400 {
          color: #03ac0e !important;
        }
        .theme-tokopedia .bg-\\[\\#0d1220\\] {
          background-color: #ffffff !important;
          color: #212121 !important;
        }
        .theme-tokopedia .bg-\\[\\#0d111c\\] {
          background-color: #ffffff !important;
        }
        .theme-tokopedia .bg-\\[\\#0a0d18\\] {
          background-color: #f8fafc !important;
        }
        .theme-tokopedia .border-l {
          border-left-color: #e5e7eb !important;
        }
        .theme-tokopedia .border-t {
          border-top-color: #e5e7eb !important;
        }
        .theme-tokopedia .hover\\:bg-white\\/5:hover {
          background-color: #f3f4f5 !important;
        }
        .theme-tokopedia .bg-\\[\\#080b13\\] {
          background-color: #ffffff !important;
        }
        .theme-tokopedia .bg-slate-900 {
          background-color: #f3f4f5 !important;
        }
        .theme-tokopedia .bg-indigo-500\\/10 {
          background-color: #e0f7e9 !important;
        }
        .theme-tokopedia .border-indigo-500 {
          border-color: #03ac0e !important;
        }
        .theme-tokopedia .border-indigo-500\\/20 {
          border-color: rgba(3, 172, 14, 0.2) !important;
        }
        .theme-tokopedia .border-indigo-500.text-white {
          color: #03ac0e !important;
        }
        .theme-tokopedia .text-indigo-400,
        .theme-tokopedia .text-emerald-400 {
          color: #03ac0e !important;
        }
        .theme-tokopedia input[type="checkbox"] {
          color: #03ac0e !important;
        }
        .theme-tokopedia input[type="checkbox"]:focus {
          --tw-ring-color: #03ac0e !important;
        }
        .theme-tokopedia button.text-white,
        .theme-tokopedia a.text-white,
        .theme-tokopedia button .text-white,
        .theme-tokopedia a .text-white,
        .theme-tokopedia .bg-pink-600,
        .theme-tokopedia .bg-black,
        .theme-tokopedia .bg-\\[\\#ef144a\\] {
          color: #ffffff !important;
        }
        .theme-tokopedia button:disabled,
        .theme-tokopedia button[disabled] {
          background-color: #e5e7eb !important;
          color: #9fa6b0 !important;
          border-color: #e5e7eb !important;
          cursor: not-allowed !important;
        }

        /* Minimalist Theme Overrides (Classic Light) */
        .theme-minimalist {
          background-color: #f8fafc !important;
          color: #334155 !important;
        }
        .theme-minimalist .bg-\\[\\#0b0f19\\] {
          background-color: #f8fafc !important;
        }
        .theme-minimalist .bg-\\[\\#0b0f19\\]\\/70 {
          background-color: rgba(255, 255, 255, 0.95) !important;
          border-bottom-color: #e2e8f0 !important;
        }
        .theme-minimalist .text-white,
        .theme-minimalist .text-gray-100,
        .theme-minimalist .text-gray-200,
        .theme-minimalist .text-gray-300 {
          color: #0f172a !important;
        }
        .theme-minimalist .text-gray-400 {
          color: #64748b !important;
        }
        .theme-minimalist .bg-white\\/5 {
          background-color: #ffffff !important;
        }
        .theme-minimalist .bg-white\\/10 {
          background-color: #f1f5f9 !important;
        }
        .theme-minimalist .border-white\\/5,
        .theme-minimalist .border-white\\/10 {
          border-color: #e2e8f0 !important;
        }
        .theme-minimalist .hover\\:bg-white\\/10:hover {
          background-color: #f1f5f9 !important;
          border-color: #cbd5e1 !important;
        }
        .theme-minimalist input,
        .theme-minimalist select,
        .theme-minimalist textarea {
          background-color: #ffffff !important;
          border-color: #cbd5e1 !important;
          color: #0f172a !important;
        }
        .theme-minimalist input::placeholder {
          color: #94a3b8 !important;
        }
        .theme-minimalist input:focus,
        .theme-minimalist select:focus,
        .theme-minimalist textarea:focus {
          border-color: ${primaryColor} !important;
          box-shadow: 0 0 0 2px ${primaryColor}1a !important;
        }
        .theme-minimalist .bg-indigo-600 {
          background-color: ${primaryColor} !important;
        }
        .theme-minimalist .text-indigo-400 {
          color: ${primaryColor} !important;
        }

        /* Neon Cyberpunk Theme Overrides (Retro Futuristic) */
        .theme-cyberpunk {
          background-color: #030303 !important;
          color: #4ade80 !important;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
        }
        .theme-cyberpunk .bg-\\[\\#0b0f19\\] {
          background-color: #030303 !important;
        }
        .theme-cyberpunk .bg-\\[\\#0b0f19\\]\\/70 {
          background-color: rgba(3, 3, 3, 0.9) !important;
          border-bottom-color: rgba(236, 72, 153, 0.4) !important;
        }
        .theme-cyberpunk .text-white,
        .theme-cyberpunk h1,
        .theme-cyberpunk h2,
        .theme-cyberpunk h3 {
          color: #ec4899 !important;
          text-shadow: 0 0 8px rgba(236, 72, 153, 0.3) !important;
        }
        .theme-cyberpunk .text-gray-100,
        .theme-cyberpunk .text-gray-200,
        .theme-cyberpunk .text-gray-300 {
          color: #e2e8f0 !important;
        }
        .theme-cyberpunk .text-gray-400 {
          color: #a855f7 !important;
        }
        .theme-cyberpunk .bg-white\\/5 {
          background-color: #000000 !important;
          border-color: rgba(236, 72, 153, 0.3) !important;
        }
        .theme-cyberpunk .border-white\\/5,
        .theme-cyberpunk .border-white\\/10 {
          border-color: rgba(236, 72, 153, 0.3) !important;
        }
        .theme-cyberpunk .border-indigo-500\\/20 {
          border-color: rgba(34, 197, 94, 0.4) !important;
        }
        .theme-cyberpunk .hover\\:bg-white\\/10:hover {
          background-color: #0d0d0d !important;
          border-color: #ec4899 !important;
          box-shadow: 0 0 10px rgba(236, 72, 153, 0.2) !important;
        }
        .theme-cyberpunk input,
        .theme-cyberpunk select,
        .theme-cyberpunk textarea {
          background-color: #0f0f0f !important;
          border-color: rgba(34, 197, 94, 0.4) !important;
          color: #4ade80 !important;
        }
        .theme-cyberpunk input::placeholder {
          color: rgba(74, 222, 128, 0.4) !important;
        }
        .theme-cyberpunk input:focus,
        .theme-cyberpunk select:focus,
        .theme-cyberpunk textarea:focus {
          border-color: #4ade80 !important;
          box-shadow: 0 0 10px rgba(74, 222, 128, 0.3) !important;
        }
        .theme-cyberpunk .bg-indigo-600 {
          background-color: #ec4899 !important;
          box-shadow: 0 0 10px rgba(236, 72, 153, 0.4) !important;
        }
        .theme-cyberpunk .text-indigo-400 {
          color: #4ade80 !important;
          text-shadow: 0 0 5px rgba(74, 222, 128, 0.2) !important;
        }
      `}</style>
      
      {useBuilder && pageSections.length > 0 ? (
        <>
          {/* Top Header */}
          <header 
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 40,
              backgroundColor: pageTheme.header_color || '#0f172a',
              borderBottom: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
              fontFamily: `${pageTheme.font_family || 'Outfit'}, sans-serif`
            }} 
            className="px-4 md:px-8 py-4 flex justify-between items-center transition-colors"
          >
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelectedCategory('all')}>
              {branding.logo_url && (
                <img src={branding.logo_url} alt="Store Logo" className="w-10 h-10 object-cover rounded-xl" />
              )}
              <span style={{ color: pageTheme.text_color || '#fff' }} className="text-lg font-bold tracking-tight">
                {storeInfo?.name || 'InMarketplace'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <button 
                onClick={() => setIsCartOpen(true)}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.05)',
                  border: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`
                }}
                className="p-2.5 hover:bg-white/10 rounded-xl relative transition-all"
              >
                <ShoppingCart style={{ color: pageTheme.text_color || '#fff' }} className="w-5 h-5" />
                {cart.length > 0 && (
                  <span 
                    style={{ backgroundColor: pageTheme.button_color || '#6366f1' }}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 text-[10px] font-bold text-white flex items-center justify-center rounded-full"
                  >
                    {cart.reduce((sum, i) => sum + i.quantity, 0)}
                  </span>
                )}
              </button>

              {memberInfo ? (
                <div className="flex items-center gap-2">
                  <div 
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      border: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                      color: pageTheme.text_color || '#fff'
                    }}
                    className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{memberInfo.name}</span>
                  </div>
                  <button 
                    onClick={() => { setIsOrdersModalOpen(true); setSelectedOrderForTracking(null); }}
                    style={{
                      backgroundColor: pageTheme.button_color || '#6366f1',
                    }}
                    className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-white text-[11px] font-bold rounded-full hover:opacity-85 active:scale-95 transition-all shadow-md"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Lacak Pesanan
                  </button>
                  <button 
                    onClick={handleLogoutMember}
                    className="hidden md:block text-[10px] text-red-500 hover:text-red-400 font-bold"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => { setIsOrdersModalOpen(true); }}
                    style={{
                      color: pageTheme.text_color || '#fff',
                      borderColor: 'rgba(255,255,255,0.15)',
                    }}
                    className="hidden md:flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-bold rounded-full hover:opacity-85 active:scale-95 transition-all"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Lacak Pesanan
                  </button>
                  <button
                    onClick={() => setIsCartOpen(true)}
                    style={{
                      color: pageTheme.text_color || '#fff',
                      borderColor: pageTheme.button_color || '#6366f1'
                    }}
                    className="hidden md:block text-[11px] font-bold border px-3 py-1.5 rounded-full transition-all hover:opacity-80"
                  >
                    Login Pembeli
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Dynamic Builder Sections */}
          <div style={{ backgroundColor: pageTheme.bg_color || '#0b0f19', minHeight: '60vh' }}>
            {pageSections
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
              .map(section => (
                <SectionRenderer
                  key={section.id}
                  section={section}
                  theme={pageTheme}
                  products={filteredProducts}
                  categories={categories}
                  previewMode={false}
                  onProductClick={handleViewProductDetail}
                />
              ))
            }
          </div>

          {/* Footer */}
          <footer 
            style={{
              backgroundColor: pageTheme.footer_color || '#0b0f19',
              color: pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)',
              borderTop: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
              fontFamily: `${pageTheme.font_family || 'Outfit'}, sans-serif`
            }}
            className="py-10 px-6 md:px-12 text-xs"
          >
            <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
              <div className="space-y-3">
                <h4 style={{ color: pageTheme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Tentang Toko</h4>
                <p className="leading-relaxed font-light">{storeInfo?.name || 'Toko Kami'} adalah Official Store resmi di InMarketplace. Kami menjamin keaslian dan pelayanan terbaik untuk pelanggan kami.</p>
              </div>
              <div className="space-y-2">
                <h4 style={{ color: pageTheme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Bantuan & Panduan</h4>
                <p className="hover:opacity-80 cursor-pointer">Syarat & Ketentuan</p>
                <p className="hover:opacity-80 cursor-pointer">Kebijakan Privasi</p>
                <p className="hover:opacity-80 cursor-pointer">Hubungi Kami (WhatsApp)</p>
              </div>
              <div className="space-y-3">
                <h4 style={{ color: pageTheme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Metode Pembayaran</h4>
                <div className="flex flex-wrap gap-2 text-[9px] font-bold">
                  <span style={{ borderColor: 'currentColor' }} className="px-2 py-1 border rounded">Bank Transfer</span>
                  <span style={{ borderColor: 'currentColor' }} className="px-2 py-1 border rounded">QRIS</span>
                  <span style={{ borderColor: 'currentColor' }} className="px-2 py-1 border rounded">COD / Cash</span>
                </div>
              </div>
              <div className="space-y-3">
                <h4 style={{ color: pageTheme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Keamanan Transaksi</h4>
                <div className="flex items-center gap-2">
                  <ShieldCheck style={{ color: pageTheme.primary_color || '#6366f1' }} className="w-8 h-8" />
                  <span style={{ color: pageTheme.text_color || '#fff' }} className="font-semibold leading-tight">100% Secure Checkout</span>
                </div>
              </div>
            </div>
            <div 
              style={{ borderTop: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} 
              className="max-w-6xl mx-auto mt-8 pt-6 text-center text-[10px]"
            >
              &copy; 2026 {storeInfo?.name || 'InMarketplace'}. Powered by Advanced POS E-commerce.
            </div>
          </footer>
        </>
      ) : branding?.theme_style === 'tokopedia' ? (
        <>
          {/* Top auxiliary strip */}
          <div className="bg-[#f3f4f5] border-b border-gray-200 py-1.5 px-6 hidden md:flex justify-between items-center text-[11px] text-[#6d7588]">
            <div className="flex gap-4">
              <span className="hover:text-[#03ac0e] cursor-pointer transition-colors">Tentang Toko</span>
              <span className="hover:text-[#03ac0e] cursor-pointer transition-colors">Promo</span>
              <span className="hover:text-[#03ac0e] cursor-pointer transition-colors">Bantuan</span>
              <span className="hover:text-[#03ac0e] cursor-pointer transition-colors">Hubungi Kami</span>
            </div>
            <div className="flex gap-2 items-center">
              <span className="flex items-center gap-1 text-[#03ac0e] font-bold">
                <Truck className="w-3.5 h-3.5" /> Bebas Ongkir Se-Indonesia
              </span>
            </div>
          </div>

          {/* Top Header */}
          <header className="sticky top-0 z-40 bg-white border-b border-gray-200 px-4 md:px-8 py-3.5 flex justify-between items-center shadow-sm">
            {/* Logo & Name */}
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelectedCategory('all')}>
              {branding.logo_url ? (
                <img src={branding.logo_url} alt="Logo" className="w-8 h-8 object-cover rounded-lg border border-gray-200" />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#03ac0e] flex items-center justify-center text-white font-black text-sm shadow-sm">
                  {storeInfo?.name ? storeInfo.name.charAt(0).toUpperCase() : 'T'}
                </div>
              )}
              <span className="text-[#03ac0e] text-md md:text-lg font-black tracking-tight select-none">
                {storeInfo?.name || 'InMarketplace'}
              </span>
            </div>

            {/* Search bar */}
            <div className="relative flex-1 max-w-xl mx-4 md:mx-12">
              <div className="relative">
                <input 
                  type="text" 
                  placeholder={`Cari barang di ${storeInfo?.name || 'toko ini'}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg py-2 pl-4 pr-12 text-xs focus:outline-none focus:border-[#03ac0e] text-gray-855"
                />
                <div className="absolute right-0 top-0 h-full px-3.5 bg-gray-100 hover:bg-gray-200 border-l border-gray-300 rounded-r-lg flex items-center justify-center cursor-pointer text-[#6d7588] transition-colors">
                  <Search className="w-4 h-4 text-gray-500" />
                </div>
              </div>
            </div>

            {/* Cart Icon & Member */}
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setIsCartOpen(true)}
                className="p-2 hover:bg-gray-100 rounded-lg relative transition-all"
              >
                <ShoppingCart className="w-5 h-5 text-gray-600" />
                {cart.length > 0 && (
                  <span 
                    className="absolute -top-1 -right-1 bg-[#ef144a] text-[9px] font-bold text-white w-4.5 h-4.5 flex items-center justify-center rounded-full"
                  >
                    {cart.reduce((sum, i) => sum + i.quantity, 0)}
                  </span>
                )}
              </button>

              {memberInfo ? (
                <div className="flex items-center gap-2">
                  <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-[#e0f7e9] border border-[#03ac0e]/20 rounded-full text-[11px] text-[#03ac0e] font-bold">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{memberInfo.name}</span>
                  </div>
                  <button 
                    onClick={handleLogoutMember}
                    className="hidden md:block text-[10px] text-red-500 hover:text-red-400 font-bold"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="hidden md:block text-[11px] text-[#03ac0e] hover:text-[#02930c] font-bold border border-[#03ac0e]/30 px-3 py-1 rounded-full transition-all"
                >
                  Login Pembeli
                </button>
              )}
            </div>
          </header>

          {/* Mobile Search Bar */}
          <div className="px-4 py-2 bg-white border-b border-gray-200 md:hidden">
            <div className="relative">
              <input 
                type="text" 
                placeholder="Cari barang..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-gray-50 border border-gray-300 rounded-lg py-2 pl-4 pr-10 text-xs focus:outline-none text-gray-800"
              />
              <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
            </div>
          </div>

          {/* Hero Banner Carousel */}
          <section className="px-4 md:px-8 py-4">
            <div className="relative rounded-2xl overflow-hidden h-40 md:h-72 shadow-sm bg-white">
              {(() => {
                const slides = [
                  'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&q=80&w=1200&h=400',
                  'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&q=80&w=1200&h=400',
                  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=1200&h=400'
                ];
                const bannerSlides = branding?.banner_url ? [branding.banner_url, slides[1], slides[2]] : slides;
                return bannerSlides.map((slide, idx) => (
                  <div 
                    key={idx}
                    className={`absolute inset-0 transition-opacity duration-700 ${idx === activeSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  >
                    <img src={slide} alt="Promo Banner" className="w-full h-full object-cover" />
                  </div>
                ));
              })()}
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent"></div>
              <div className="absolute bottom-4 left-6 z-10 text-white space-y-1">
                <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-[#03ac0e] rounded">Official Store</span>
                <h1 className="text-md md:text-3xl font-extrabold tracking-tight">{branding.hero_title}</h1>
                <p className="text-[10px] md:text-sm text-gray-200 font-light max-w-lg">{branding.hero_subtitle}</p>
              </div>

              {/* Carousel dots */}
              <div className="absolute bottom-4 right-6 z-10 flex gap-2">
                {(() => {
                  const slides = [1, 2, 3];
                  return slides.map((_, idx) => (
                    <button 
                      key={idx}
                      onClick={() => setActiveSlide(idx)}
                      className={`w-2 h-2 rounded-full transition-all ${idx === activeSlide ? 'bg-[#03ac0e] w-4' : 'bg-white/60'}`}
                    />
                  ));
                })()}
              </div>
            </div>
          </section>

          {/* Category Circle Links */}
          <section className="px-4 md:px-8 py-4 overflow-x-auto no-scrollbar flex gap-4 bg-white shadow-xs border-b border-gray-200">
            <div 
              onClick={() => setSelectedCategory('all')}
              className="flex flex-col items-center gap-1.5 cursor-pointer shrink-0"
            >
              <div className={`w-12 h-12 rounded-full border flex items-center justify-center transition-all ${selectedCategory === 'all' ? 'border-[#03ac0e] bg-[#e0f7e9]' : 'border-gray-200 bg-[#f8fafc] hover:border-gray-300'}`}>
                <ShoppingBag className={`w-5 h-5 ${selectedCategory === 'all' ? 'text-[#03ac0e]' : 'text-gray-500'}`} />
              </div>
              <span className="text-[10px] font-bold text-center text-[#212121]">Semua</span>
            </div>
            {categories.map(cat => (
              <div 
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id.toString())}
                className="flex flex-col items-center gap-1.5 cursor-pointer shrink-0"
              >
                <div className={`w-12 h-12 rounded-full border flex items-center justify-center transition-all ${selectedCategory === cat.id.toString() ? 'border-[#03ac0e] bg-[#e0f7e9]' : 'border-gray-200 bg-[#f8fafc] hover:border-gray-300'}`}>
                  <span className={`text-[10px] font-black uppercase ${selectedCategory === cat.id.toString() ? 'text-[#03ac0e]' : 'text-gray-500'}`}>
                    {cat.name.substring(0, 3)}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-center text-[#212121] truncate max-w-[64px]">{cat.name}</span>
              </div>
            ))}
          </section>

          {/* Kejar Diskon Flash Sale */}
          {flashSaleProducts.length > 0 && (
            <section className="px-4 md:px-8 py-4">
              <div className="bg-gradient-to-r from-[#e92b67] to-[#8d1847] p-5 rounded-2xl space-y-4 shadow-sm text-white">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 bg-white text-[#e92b67] font-black text-[10px] rounded-lg uppercase tracking-wider">Kejar Diskon</span>
                    <div className="flex items-center gap-1.5 font-bold text-xs">
                      <span>Berakhir dalam:</span>
                      <span className="px-1.5 py-0.5 bg-white/20 rounded font-mono text-xs">0{countdown.hours}</span>:
                      <span className="px-1.5 py-0.5 bg-white/20 rounded font-mono text-xs">{countdown.minutes < 10 ? `0${countdown.minutes}` : countdown.minutes}</span>:
                      <span className="px-1.5 py-0.5 bg-white/20 rounded font-mono text-xs">{countdown.seconds < 10 ? `0${countdown.seconds}` : countdown.seconds}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {flashSaleProducts.map((product, idx) => {
                    const discountPercent = 10 + (idx * 5);
                    const originalPrice = product.sell_price * (1 + (discountPercent / 100));
                    const progressVal = 10 + (idx * 20);

                    return (
                      <div 
                        key={product.id} 
                        onClick={() => handleViewProductDetail(product)}
                        className="bg-white rounded-xl p-3 flex flex-col justify-between text-[#212121] hover:scale-[1.01] transition-transform duration-200 cursor-pointer shadow-xs"
                      >
                        <div className="space-y-2">
                          <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden relative">
                            <img 
                              src={product.image ? `http://localhost:8000/storage/${product.image}` : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=200'} 
                              alt={product.name} 
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1 left-1 bg-[#ef144a] text-white font-black text-[8px] px-1.5 py-0.5 rounded-md">
                              {discountPercent}%
                            </span>
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-[11px] font-semibold text-gray-800 truncate leading-tight">{product.name}</h4>
                            <p className="text-xs font-bold text-gray-900">Rp {number_format(product.sell_price)}</p>
                            <p className="text-[9px] text-gray-400 line-through">Rp {number_format(originalPrice)}</p>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1">
                          <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-[#ef144a] h-full rounded-full" style={{ width: `${progressVal}%` }}></div>
                          </div>
                          <p className="text-[8px] text-gray-500 font-bold">Segera Habis ({100 - progressVal}%)</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Catalog Section */}
          <section className="px-4 md:px-8 py-6 flex-1 bg-[#f3f4f5]">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-extrabold text-sm md:text-md text-[#212121]">Semua Produk Kami</h3>
              <span className="text-[10px] text-[#6d7588]">{filteredProducts.length} Produk</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 md:gap-5">
              {filteredProducts.length > 0 ? (
                filteredProducts.map(product => (
                  <div 
                    key={product.id}
                    onClick={() => handleViewProductDetail(product)}
                    className="bg-white border border-gray-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#03ac0e] hover:shadow-md transition-all cursor-pointer group"
                  >
                    <div className="space-y-2">
                      {/* Thumbnail */}
                      <div className="aspect-square bg-gray-100 overflow-hidden relative">
                        <img 
                          src={product.image ? `http://localhost:8000/storage/${product.image}` : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=250'} 
                          alt={product.name} 
                          className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-250"
                        />
                        {product.track_stock && product.stock <= 0 && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <span className="px-2 py-0.5 bg-red-500 text-white font-bold rounded text-[9px] uppercase">Habis</span>
                          </div>
                        )}
                      </div>

                      {/* Metadata details */}
                      <div className="p-3 space-y-1">
                        <span className="text-[8px] font-bold text-[#03ac0e] uppercase tracking-wider px-1 py-0.5 rounded bg-[#e0f7e9]">
                          {product.category?.name || 'Katalog'}
                        </span>
                        <h4 className="font-semibold text-gray-800 text-[11px] leading-tight line-clamp-2 min-h-[2rem] pt-1">
                          {product.name}
                        </h4>
                        <p className="font-extrabold text-gray-900 text-xs md:text-sm">
                          Rp {number_format(product.sell_price)}
                        </p>

                        {/* Store Rating & Info */}
                        <div className="flex items-center gap-1 text-[9px] text-[#6d7588] pt-1.5">
                          <span className="flex items-center gap-0.5 text-amber-500">
                            <Star className="w-3.5 h-3.5 fill-current text-amber-500" /> 4.9
                          </span>
                          <span>|</span>
                          <span>Terjual 100+</span>
                        </div>
                        
                        {/* Merchant Shop Star & City */}
                        <div className="flex items-center gap-1 text-[9px] text-gray-400 pt-1">
                          <span className="w-3.5 h-3.5 rounded-full bg-[#03ac0e] flex items-center justify-center text-white text-[7px] font-black shrink-0">PM</span>
                          <span className="truncate">Sleman / Yogyakarta</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions Row */}
                    <div className="px-3 pb-3 pt-1 flex gap-1.5">
                      {product.tiktok_product_id && (
                        <a 
                          href={`https://shop.tiktok.com/view/product/${product.tiktok_product_id}?region=ID&locale=id-ID`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 bg-black border border-gray-200 hover:border-gray-300 text-white rounded-lg transition-all active:scale-95 flex items-center justify-center shrink-0"
                          title="Beli di TikTok Shop"
                        >
                          <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.17-2.89-.6-4.09-1.51-.15-.11-.29-.24-.44-.36v6.51c.02 2.02-.6 4.1-1.99 5.58-1.55 1.66-3.88 2.5-6.11 2.37-2.31-.05-4.66-1.07-5.99-2.99-1.53-2.12-1.74-5.11-.63-7.44 1.05-2.22 3.37-3.79 5.84-3.97v4.05c-1.28.13-2.58.82-3.14 1.99-.6 1.19-.46 2.73.35 3.75.76.99 2.05 1.5 3.28 1.34 1.25-.13 2.37-.99 2.72-2.19.16-.5.23-1.03.22-1.56V.02z"/>
                          </svg>
                        </a>
                      )}

                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(product);
                        }}
                        disabled={product.track_stock && product.stock <= 0}
                        className="flex-1 py-1.5 px-2.5 border border-[#03ac0e] hover:bg-[#e0f7e9] text-[#03ac0e] text-[10px] font-bold rounded-lg transition-all active:scale-95 flex items-center justify-center gap-1 disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ Keranjang</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-full py-16 text-center space-y-3 bg-white border border-gray-200 rounded-2xl">
                  <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto" />
                  <p className="text-xs text-gray-500">Tidak ada produk dalam kategori ini.</p>
                </div>
              )}
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-12 bg-white border-t border-gray-200 py-10 px-6 md:px-12 text-[#6d7588] text-xs">
            <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
              <div className="space-y-3">
                <h4 className="font-extrabold text-[#212121] uppercase tracking-wide">Tentang Toko</h4>
                <p className="leading-relaxed font-light">{storeInfo?.name || 'Toko Kami'} adalah Official Store resmi di InMarketplace. Kami menjamin keaslian dan pelayanan terbaik untuk pelanggan kami.</p>
              </div>
              <div className="space-y-2">
                <h4 className="font-extrabold text-[#212121] uppercase tracking-wide">Bantuan & Panduan</h4>
                <p className="hover:text-[#03ac0e] cursor-pointer">Syarat & Ketentuan</p>
                <p className="hover:text-[#03ac0e] cursor-pointer">Kebijakan Privasi</p>
                <p className="hover:text-[#03ac0e] cursor-pointer">Hubungi Kami (WhatsApp)</p>
              </div>
              <div className="space-y-3">
                <h4 className="font-extrabold text-[#212121] uppercase tracking-wide">Metode Pembayaran</h4>
                <div className="flex flex-wrap gap-2 text-[9px] font-bold text-gray-500">
                  <span className="px-2 py-1 border border-gray-200 rounded">Bank Transfer</span>
                  <span className="px-2 py-1 border border-gray-200 rounded">QRIS</span>
                  <span className="px-2 py-1 border border-gray-200 rounded">COD / Cash</span>
                </div>
              </div>
              <div className="space-y-3">
                <h4 className="font-extrabold text-[#212121] uppercase tracking-wide">Keamanan Transaksi</h4>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-8 h-8 text-[#03ac0e]" />
                  <span className="font-semibold text-[#212121] leading-tight">100% Secure Checkout</span>
                </div>
              </div>
            </div>
            <div className="max-w-6xl mx-auto border-t border-gray-100 mt-8 pt-6 text-center text-[10px] text-gray-400">
              &copy; 2026 {storeInfo?.name || 'InMarketplace'}. Powered by Advanced POS E-commerce.
            </div>
          </footer>
        </>
      ) : (
        <>
          {/* Top Premium Navigation */}
          <header className="sticky top-0 z-40 bg-[#0b0f19]/70 backdrop-blur-md border-b border-white/5 px-4 md:px-8 py-4 flex justify-between items-center">
            <div className="flex items-center gap-3">
              {branding.logo_url && (
                <img src={branding.logo_url} alt="Store Logo" className="w-10 h-10 object-cover rounded-xl" />
              )}
              <span className="text-lg font-bold tracking-tight text-white">{storeInfo?.name || 'InMarketplace'}</span>
            </div>

            <div className="flex items-center gap-4">
              {/* Search Bar */}
              <div className="relative hidden md:block w-64">
                <input 
                  type="text" 
                  placeholder="Cari produk..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-full py-1.5 pl-10 pr-4 text-sm focus:outline-none focus:border-indigo-500/50 text-white"
                />
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-2.5" />
              </div>

              {/* Shopping Cart Icon */}
              <button 
                onClick={() => setIsCartOpen(true)}
                className="p-2.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl relative transition-all"
              >
                <ShoppingCart className="w-5 h-5 text-gray-200" />
                {cart.length > 0 && (
                  <span 
                    style={{ backgroundColor: primaryColor }}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 text-[10px] font-bold text-white flex items-center justify-center rounded-full"
                  >
                    {cart.reduce((sum, i) => sum + i.quantity, 0)}
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* Hero Banner Banner */}
          <section className="relative h-64 md:h-80 overflow-hidden flex items-center px-6 md:px-12">
            <div className="absolute inset-0 z-0">
              <img src={branding.banner_url} alt="Hero Banner" className="w-full h-full object-cover opacity-20 filter blur-sm" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f19] to-transparent"></div>
            </div>

            <div className="relative z-10 space-y-3 max-w-2xl">
              <span className="px-3 py-1 text-xs font-semibold tracking-wider text-indigo-400 bg-indigo-500/10 rounded-full">
                TOKO ONLINE RESMI
              </span>
              <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight leading-none">
                {branding.hero_title}
              </h1>
              <p className="text-sm md:text-base text-gray-400 font-light">
                {branding.hero_subtitle}
              </p>
            </div>
          </section>

          {/* ── DYNAMIC BUILDER SECTIONS (if merchant has configured Store Builder) ── */}
          {useBuilder && pageSections.length > 0 && (
            <div>
              {pageSections
                .filter(s => !['product_grid'].includes(s.type)) // product_grid shown below with live data
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                .map(section => (
                  <SectionRenderer
                    key={section.id}
                    section={section}
                    theme={pageTheme}
                    products={filteredProducts}
                    categories={categories}
                    previewMode={false}
                    onProductClick={handleViewProductDetail}
                  />
                ))
              }
              {/* Product Grid sections from builder with live data */}
              {pageSections.filter(s => s.type === 'product_grid').map(section => (
                <SectionRenderer
                  key={section.id}
                  section={section}
                  theme={pageTheme}
                  products={filteredProducts}
                  categories={categories}
                  previewMode={false}
                  onProductClick={handleViewProductDetail}
                />
              ))}
            </div>
          )}

          {/* Mobile Search Bar */}
          <div className="px-4 py-2 md:hidden">
            <div className="relative">
              <input 
                type="text" 
                placeholder="Cari produk..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none text-white"
              />
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
            </div>
          </div>

          {/* Categories Navigation */}
          <section className="px-4 md:px-8 py-6 flex gap-2 overflow-x-auto no-scrollbar">
            <button 
              onClick={() => setSelectedCategory('all')}
              style={{ 
                backgroundColor: selectedCategory === 'all' ? primaryColor : 'rgba(255,255,255,0.03)',
                borderColor: selectedCategory === 'all' ? primaryColor : 'rgba(255,255,255,0.08)'
              }}
              className="px-5 py-2 text-sm font-semibold rounded-full border transition-all text-white whitespace-nowrap"
            >
              Semua Produk
            </button>
            {categories.map(cat => (
              <button 
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id.toString())}
                style={{ 
                  backgroundColor: selectedCategory === cat.id.toString() ? primaryColor : 'rgba(255,255,255,0.03)',
                  borderColor: selectedCategory === cat.id.toString() ? primaryColor : 'rgba(255,255,255,0.08)'
                }}
                className="px-5 py-2 text-sm font-semibold rounded-full border transition-all text-white whitespace-nowrap"
              >
                {cat.name}
              </button>
            ))}
          </section>

          {/* Catalog Grid Grid */}
          <main className="flex-1 px-4 md:px-8 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {filteredProducts.length > 0 ? (
              filteredProducts.map(product => (
                <div 
                  key={product.id}
                  onClick={() => handleViewProductDetail(product)}
                  className="bg-white/5 border border-white/5 rounded-2xl md:rounded-3xl p-3 md:p-4 flex flex-col justify-between hover:border-white/15 transition-all group overflow-hidden cursor-pointer"
                >
                  <div className="space-y-3">
                    {/* Thumbnail */}
                    <div className="aspect-square bg-slate-900 rounded-xl md:rounded-2xl overflow-hidden relative">
                      <img 
                        src={product.image ? `http://localhost:8000/storage/${product.image}` : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=300'} 
                        alt={product.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {product.track_stock && product.stock <= 0 && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                          <span className="px-3 py-1 bg-red-500/20 border border-red-500/30 text-red-400 font-bold rounded-lg text-xs">Habis</span>
                        </div>
                      )}
                    </div>

                    {/* Meta metadata */}
                    <div className="space-y-1">
                      <span className="text-[10px] text-gray-500 tracking-wider uppercase font-semibold">
                        {product.category?.name || 'Katalog'}
                      </span>
                      <h3 className="font-semibold text-white text-xs md:text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
                        {product.name}
                      </h3>
                    </div>
                  </div>

                  {/* Price & Add */}
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-gray-400 block font-light">Harga</span>
                      <span className="font-bold text-indigo-400 text-xs md:text-sm">
                        Rp {number_format(product.sell_price)}
                      </span>
                    </div>
                    
                    <div className="flex gap-1.5">
                      {product.tiktok_product_id && (
                        <a 
                          href={`https://shop.tiktok.com/view/product/${product.tiktok_product_id}?region=ID&locale=id-ID`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 bg-black border border-white/10 hover:border-white/20 text-white rounded-lg md:rounded-xl transition-all active:scale-95 flex items-center justify-center"
                          title="Beli di TikTok Shop"
                        >
                          <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.17-2.89-.6-4.09-1.51-.15-.11-.29-.24-.44-.36v6.51c.02 2.02-.6 4.1-1.99 5.58-1.55 1.66-3.88 2.5-6.11 2.37-2.31-.05-4.66-1.07-5.99-2.99-1.53-2.12-1.74-5.11-.63-7.44 1.05-2.22 3.37-3.79 5.84-3.97v4.05c-1.28.13-2.58.82-3.14 1.99-.6 1.19-.46 2.73.35 3.75.76.99 2.05 1.5 3.28 1.34 1.25-.13 2.37-.99 2.72-2.19.16-.5.23-1.03.22-1.56V.02z"/>
                          </svg>
                        </a>
                      )}

                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(product);
                        }}
                        disabled={product.track_stock && product.stock <= 0}
                        style={{ backgroundColor: product.track_stock && product.stock <= 0 ? '#1e293b' : primaryColor }}
                        className="p-2 text-white rounded-lg md:rounded-xl transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full py-16 text-center space-y-3">
                <ShoppingBag className="w-12 h-12 text-gray-600 mx-auto" />
                <p className="text-sm text-gray-400">Tidak ada produk dalam kategori ini.</p>
              </div>
            )}
          </main>
        </>
      )}

      {/* Cart Drawer Overlay */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setIsCartOpen(false)}></div>

          {/* Drawer panel */}
          <div className="relative w-full max-w-md bg-[#0d1220] border-l border-white/10 h-full flex flex-col justify-between shadow-2xl z-10">
            {/* Drawer Header */}
            <div className="p-4 border-b border-white/5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-indigo-400" />
                <h2 className="font-bold text-white text-md">Keranjang Belanja</h2>
              </div>
              <button onClick={() => setIsCartOpen(false)} className="p-1 hover:bg-white/5 rounded-lg text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              
              {/* Items list */}
              <div className="space-y-3">
                {cart.map(item => (
                  <div key={item.cartKey} className="flex gap-3 bg-white/5 border border-white/5 p-3 rounded-2xl relative">
                    <img 
                      src={item.image ? `http://localhost:8000/storage/${item.image}` : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=100'} 
                      alt={item.name} 
                      className="w-16 h-16 object-cover rounded-xl bg-slate-900"
                    />
                    
                    <div className="flex-1 space-y-1">
                      <h4 className="text-xs font-semibold text-white line-clamp-1">{item.name}</h4>
                      {item.variantLabel && (
                        <p className="text-[10px] text-indigo-400">{item.variantLabel}</p>
                      )}
                      <p className="text-xs font-bold text-gray-300">Rp {number_format(item.price)}</p>
                      
                      {/* Controls */}
                      <div className="flex items-center gap-2 mt-1">
                        <button onClick={() => updateCartQty(item.cartKey, -1)} className="p-1 bg-white/5 border border-white/10 rounded">
                          <Minus className="w-3 h-3 text-gray-400" />
                        </button>
                        <span className="text-xs font-bold w-4 text-center">{item.quantity}</span>
                        <button onClick={() => updateCartQty(item.cartKey, 1)} className="p-1 bg-white/5 border border-white/10 rounded">
                          <Plus className="w-3 h-3 text-gray-400" />
                        </button>
                      </div>
                    </div>

                    <button 
                      onClick={() => removeFromCart(item.cartKey)} 
                      className="p-1 text-red-400 hover:bg-white/5 rounded-lg absolute right-2 top-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {cart.length === 0 && (
                  <div className="py-12 text-center text-gray-500 text-xs">
                    Keranjang kosong. Tambahkan produk.
                  </div>
                )}
              </div>

              {/* Checkout Billing Form (visible only if cart not empty) */}
              {cart.length > 0 && (() => {
                const hasTikTokProductsInCart = cart.some(item => item.tiktok_product_id);
                return (
                  <div className="space-y-4 border-t border-white/5 pt-4">
                    {/* Checkout Method Selector */}
                    {hasTikTokProductsInCart && (
                      <div className="space-y-2 pb-4 border-b border-white/5 text-xs">
                        <label className="block text-gray-400 font-semibold mb-1.5">Metode Checkout</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setCheckoutMethod('bank_transfer')}
                            className={`py-2 px-3 rounded-xl border text-center font-bold transition-all ${
                              checkoutMethod === 'bank_transfer'
                                ? 'border-indigo-500 bg-indigo-500/10 text-white'
                                : 'border-white/10 bg-white/5 text-gray-400 hover:bg-white/10'
                            }`}
                          >
                            Transfer Bank Manual
                          </button>
                          <button
                            type="button"
                            onClick={() => setCheckoutMethod('tiktok')}
                            className={`py-2 px-3 rounded-xl border text-center font-bold transition-all flex items-center justify-center gap-1.5 ${
                              checkoutMethod === 'tiktok'
                                ? 'border-pink-500 bg-pink-500/10 text-white'
                                : 'border-white/10 bg-white/5 text-gray-400 hover:bg-white/10'
                            }`}
                          >
                            <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                              <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.17-2.89-.6-4.09-1.51-.15-.11-.29-.24-.44-.36v6.51c.02 2.02-.6 4.1-1.99 5.58-1.55 1.66-3.88 2.5-6.11 2.37-2.31-.05-4.66-1.07-5.99-2.99-1.53-2.12-1.74-5.11-.63-7.44 1.05-2.22 3.37-3.79 5.84-3.97v4.05c-1.28.13-2.58.82-3.14 1.99-.6 1.19-.46 2.73.35 3.75.76.99 2.05 1.5 3.28 1.34 1.25-.13 2.37-.99 2.72-2.19.16-.5.23-1.03.22-1.56V.02z"/>
                            </svg>
                            TikTok Shop
                          </button>
                        </div>
                      </div>
                    )}

                    {checkoutMethod === 'tiktok' && hasTikTokProductsInCart ? (
                      <div className="space-y-4 py-2 text-xs">
                        <div className="p-4 bg-pink-500/5 border border-pink-500/20 rounded-2xl space-y-3">
                          <div className="flex items-center gap-2 text-pink-400 font-bold">
                            <svg className="w-4 h-4 text-pink-400 fill-current" viewBox="0 0 24 24">
                              <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.17-2.89-.6-4.09-1.51-.15-.11-.29-.24-.44-.36v6.51c.02 2.02-.6 4.1-1.99 5.58-1.55 1.66-3.88 2.5-6.11 2.37-2.31-.05-4.66-1.07-5.99-2.99-1.53-2.12-1.74-5.11-.63-7.44 1.05-2.22 3.37-3.79 5.84-3.97v4.05c-1.28.13-2.58.82-3.14 1.99-.6 1.19-.46 2.73.35 3.75.76.99 2.05 1.5 3.28 1.34 1.25-.13 2.37-.99 2.72-2.19.16-.5.23-1.03.22-1.56V.02z"/>
                            </svg>
                            Checkout via TikTok Shop
                          </div>
                          <p className="text-gray-400 leading-relaxed">
                            Anda memilih untuk checkout lewat TikTok Shop. Pembayaran, pengiriman, dan layanan pelanggan akan diproses langsung di platform TikTok.
                          </p>
                        </div>

                        <div className="space-y-3">
                          <label className="block text-gray-400 font-semibold">Tautan Direct Link Produk:</label>
                          {cart.map((item, index) => (
                            <div key={index} className="p-3 bg-white/5 border border-white/5 rounded-xl flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                {item.image ? (
                                  <img src={`http://localhost:8000/storage/${item.image}`} alt={item.name} className="w-8 h-8 object-cover rounded" />
                                ) : (
                                  <div className="w-8 h-8 bg-slate-800 rounded flex items-center justify-center text-[10px]">
                                    P
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold text-white truncate">{item.name}</p>
                                  <p className="text-[9px] text-gray-500">Qty: {item.quantity}</p>
                                </div>
                              </div>
                              
                              {item.tiktok_product_id ? (
                                <a
                                  href={`https://shop.tiktok.com/view/product/${item.tiktok_product_id}?region=ID&locale=id-ID`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="bg-pink-600 hover:bg-pink-700 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] transition-all flex items-center gap-1 shrink-0"
                                >
                                  <span>Beli</span>
                                  <ArrowRight className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-[9px] text-gray-500 italic">Belum disinkronkan</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : !memberToken ? (
                      <div className="space-y-4 border-t border-white/5 pt-4">
                        <div className="p-4 bg-white/5 border border-white/10 rounded-2xl space-y-4 text-xs">
                          <div className="text-center space-y-1">
                            <h3 className="font-bold text-white text-sm">Login / Registrasi Pembeli</h3>
                            <p className="text-[10px] text-gray-400">Verifikasi cepat via WhatsApp OTP untuk menyelesaikan belanja Anda.</p>
                          </div>

                          {otpError && (
                            <div className="p-2.5 bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] rounded-lg flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{otpError}</span>
                            </div>
                          )}

                          {otpMessage && (
                            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] rounded-lg">
                              {otpMessage}
                            </div>
                          )}

                          {otpDevCode && (
                            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] rounded-lg font-mono text-center">
                              Mode Dev - OTP: <strong className="text-white">{otpDevCode}</strong>
                            </div>
                          )}

                          {!otpSent ? (
                            <div className="space-y-3">
                              <div>
                                <label className="block text-gray-400 mb-1">Nomor WhatsApp</label>
                                <input 
                                  type="tel" 
                                  required
                                  placeholder="Contoh: 08123456789"
                                  value={otpPhone}
                                  onChange={(e) => setOtpPhone(e.target.value)}
                                  className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                                />
                              </div>

                              <button
                                type="button"
                                onClick={handleSendOtp}
                                disabled={otpLoading || !otpPhone}
                                className="w-full py-2.5 bg-[#03ac0e] text-white font-bold rounded-xl text-xs hover:bg-[#02930c] transition-all disabled:opacity-40"
                              >
                                {otpLoading ? 'Mengirim...' : 'Kirim Kode OTP'}
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div>
                                <label className="block text-gray-400 mb-1">Kode OTP (6 Digit)</label>
                                <input 
                                  type="text" 
                                  maxLength={6}
                                  placeholder="Masukkan 6 digit kode"
                                  value={otpCodeInput}
                                  onChange={(e) => setOtpCodeInput(e.target.value)}
                                  className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white text-center tracking-widest font-bold"
                                />
                              </div>

                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOtpSent(false);
                                    setOtpCodeInput('');
                                    setOtpMessage('');
                                    setOtpDevCode('');
                                  }}
                                  className="flex-1 py-2.5 bg-white/5 border border-white/10 text-white font-bold rounded-xl text-xs hover:bg-white/10 transition-all"
                                >
                                  Kembali
                                </button>
                                <button
                                  type="button"
                                  onClick={handleVerifyOtp}
                                  disabled={otpLoading || otpCodeInput.length !== 6}
                                  className="flex-1 py-2.5 bg-[#03ac0e] text-white font-bold rounded-xl text-xs hover:bg-[#02930c] transition-all disabled:opacity-40"
                                >
                                  {otpLoading ? 'Memverifikasi...' : 'Verifikasi OTP'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleCheckout} className="space-y-4">
                        <h3 className="font-bold text-sm text-white">Detail Pengiriman</h3>
                        
                        <div className="space-y-3 text-xs">
                          <div>
                            <label className="block text-gray-400 mb-1">Nama Lengkap</label>
                            <input 
                              type="text" 
                              required
                              placeholder="Masukkan nama penerima"
                              value={form.customer_name}
                              onChange={(e) => setForm({...form, customer_name: e.target.value})}
                              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-gray-400 mb-1">Nomor WhatsApp (Terverifikasi)</label>
                            <input 
                              type="tel" 
                              required
                              readOnly
                              placeholder="Contoh: 08123456789"
                              value={form.customer_phone}
                              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 text-gray-400 cursor-not-allowed outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-gray-400 mb-1">Email (Opsional)</label>
                            <input 
                              type="email" 
                              placeholder="nama@email.com"
                              value={form.customer_email}
                              onChange={(e) => setForm({...form, customer_email: e.target.value})}
                              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                            />
                          </div>

                          <div>
                            <label className="block text-gray-400 mb-1">Kota / Kabupaten (Tujuan)</label>
                            <select 
                              value={form.customer_city}
                              onChange={(e) => setForm({...form, customer_city: e.target.value})}
                              className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                            >
                              <option value="501">Sleman / Yogyakarta (501)</option>
                              <option value="152">Jakarta Barat (152)</option>
                              <option value="444">Surabaya (444)</option>
                              <option value="23">Bandung (23)</option>
                              <option value="256">Medan (256)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-gray-400 mb-1">Alamat Lengkap (Jalan, RT/RW, Kecamatan)</label>
                            <textarea 
                              required
                              rows={2}
                              placeholder="Nama jalan, nomor rumah, RT/RW, kecamatan"
                              value={form.customer_address}
                              onChange={(e) => setForm({...form, customer_address: e.target.value})}
                              className="w-full bg-white/5 border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                            ></textarea>
                          </div>

                          {/* Courier */}
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-gray-400 mb-1">Ekspedisi</label>
                              <select 
                                value={form.shipping_courier}
                                onChange={(e) => setForm({...form, shipping_courier: e.target.value})}
                                className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                              >
                                <option value="jne">JNE Express</option>
                                <option value="jnt">J&T Express</option>
                                <option value="sicepat">SiCepat</option>
                                <option value="pos">POS Indonesia</option>
                                <option value="tiki">TIKI</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-gray-400 mb-1">Layanan Ongkir</label>
                              {loadingShipping ? (
                                <div className="py-2.5 text-center text-[#03ac0e] text-xs">Menghitung...</div>
                              ) : (
                                <select 
                                  value={`${form.shipping_service}|${form.shipping_cost}`}
                                  onChange={(e) => {
                                    const [srv, cst] = e.target.value.split('|');
                                    setForm({...form, shipping_service: srv, shipping_cost: parseFloat(cst)});
                                  }}
                                  className="w-full bg-[#0d111c] border border-white/10 rounded-xl p-2.5 focus:outline-none focus:border-[#03ac0e]/50 text-white"
                                >
                                  {shippingOptions.map((opt, i) => (
                                    <option key={i} value={`${opt.service}|${opt.cost[0].value}`}>
                                      {opt.service} (Rp {number_format(opt.cost[0].value)})
                                    </option>
                                  ))}
                                  {shippingOptions.length === 0 && (
                                    <option value="|0">Pilih kurir dahulu</option>
                                  )}
                                </select>
                              )}
                            </div>
                          </div>

                          {/* Member loyalty widget */}
                          {memberInfo && (
                            <div className="p-3 bg-white/5 border border-[#03ac0e]/20 rounded-xl space-y-2">
                              <div className="flex justify-between items-center">
                                <div>
                                  <p className="font-bold text-white text-[11px] flex items-center gap-1.5">
                                    <UserCheck className="w-3.5 h-3.5 text-[#03ac0e]" />
                                    <span>{memberInfo.name}</span>
                                    <span className="text-[9px] font-bold bg-[#e0f7e9] text-[#03ac0e] px-1.5 py-0.5 rounded uppercase">
                                      {memberInfo.tier || 'MEMBER'}
                                    </span>
                                  </p>
                                  <p className="text-[9px] text-gray-400">{memberInfo.phone}</p>
                                </div>
                                <div className="text-right">
                                  <span className="text-[10px] text-[#03ac0e] font-bold block">Poin: Rp {number_format(memberInfo.points)}</span>
                                  <button
                                    type="button"
                                    onClick={handleLogoutMember}
                                    className="text-[9px] text-red-400 hover:text-red-300 font-semibold underline"
                                  >
                                    Keluar
                                  </button>
                                </div>
                              </div>

                              <label className="flex items-center gap-2 cursor-pointer border-t border-white/5 pt-2">
                                <input 
                                  type="checkbox" 
                                  checked={usePoints}
                                  onChange={(e) => setUsePoints(e.target.checked)}
                                  className="rounded border-gray-700 bg-gray-900 text-[#03ac0e] focus:ring-[#03ac0e]"
                                />
                                <span className="text-[10px] text-gray-300">Gunakan poin sebagai diskon belanja</span>
                              </label>
                            </div>
                          )}
                        </div>
                      </form>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Drawer Footer / Summary */}
            {cart.length > 0 && (
              <div className="p-4 border-t border-white/5 bg-[#0a0d18] space-y-4">
                <div className="text-xs space-y-1.5 text-gray-300">
                  <div className="flex justify-between">
                    <span>Subtotal Produk</span>
                    <span>Rp {number_format(subtotal)}</span>
                  </div>
                  {discount > 0 && checkoutMethod !== 'tiktok' && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Loyalty Diskon</span>
                      <span>-Rp {number_format(discount)}</span>
                    </div>
                  )}
                  {checkoutMethod !== 'tiktok' && (
                    <div className="flex justify-between">
                      <span>Ongkos Kirim</span>
                      <span>Rp {number_format(form.shipping_cost)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-white text-sm border-t border-white/5 pt-2">
                    <span>Total Tagihan</span>
                    <span className="text-indigo-400 text-md">
                      Rp {number_format(checkoutMethod === 'tiktok' ? subtotal : grandTotal)}
                    </span>
                  </div>
                </div>

                {checkoutMethod === 'tiktok' ? (
                  <div className="text-[10px] text-center text-gray-400 italic">
                    * Silakan klik tombol "Beli" pada list di atas untuk checkout langsung via TikTok.
                  </div>
                ) : (
                  <button 
                    onClick={handleCheckout}
                    disabled={checkoutLoading || cart.length === 0}
                    style={{ backgroundColor: primaryColor }}
                    className="w-full py-3 text-white font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-40 disabled:pointer-events-none"
                  >
                    {checkoutLoading ? 'Memproses Order...' : 'Buat Pesanan (Transfer Manual)'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── MODAL LACAK PESANAN (BUYER/CUSTOMER VIEW) ─── */}
      {isOrdersModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in text-gray-300">
          <div className="bg-[#0f172a] border border-white/10 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Header */}
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-[#131b2e]">
              <div>
                <h3 className="font-bold text-white text-md">Lacak Status Pesanan</h3>
                <p className="text-[10px] text-gray-400">Pantau status paket dan riwayat pengiriman Anda</p>
              </div>
              <button 
                onClick={() => setIsOrdersModalOpen(false)}
                className="p-1.5 hover:bg-white/10 text-gray-400 hover:text-white rounded-xl transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {!memberToken ? (
                <div className="space-y-4 text-center py-8">
                  <ShoppingBag className="w-12 h-12 text-gray-600 mx-auto opacity-30 animate-pulse" />
                  <h3 className="font-bold text-white text-sm">Masuk Sebagai Pembeli</h3>
                  <p className="text-xs text-gray-400 max-w-xs mx-auto">Untuk melacak riwayat pesanan Anda, silakan verifikasi nomor WhatsApp/login terlebih dahulu di panel keranjang.</p>
                  <button
                    onClick={() => {
                      setIsOrdersModalOpen(false);
                      setIsCartOpen(true);
                    }}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-all shadow-lg active:scale-95"
                  >
                    Buka Panel Login
                  </button>
                </div>
              ) : selectedOrderForTracking ? (
                /* Timeline logs */
                <div className="space-y-6">
                  {/* Back button */}
                  <button
                    onClick={() => setSelectedOrderForTracking(null)}
                    className="flex items-center gap-1.5 text-gray-400 hover:text-white transition-all text-xs font-bold bg-white/5 border border-white/5 px-3 py-1.5 rounded-xl"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Kembali ke Daftar Pesanan
                  </button>

                  {/* Summary Card */}
                  <div className="bg-white/5 p-4 rounded-2xl border border-white/5 space-y-2.5 text-xs text-gray-300">
                    <div className="flex justify-between items-center pb-2 border-b border-white/5">
                      <span className="font-bold text-white font-mono text-[10px]">{selectedOrderForTracking.transaction_code}</span>
                      <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full border ${
                        selectedOrderForTracking.tracking_status === 'selesai' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        selectedOrderForTracking.tracking_status === 'dibatalkan' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                        selectedOrderForTracking.tracking_status === 'dikirim' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                        selectedOrderForTracking.tracking_status === 'diproses' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}>
                        {selectedOrderForTracking.tracking_status?.toUpperCase() || 'PENDING'}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">Kurir Pengiriman:</span>
                      <p className="font-semibold text-white mt-0.5">
                        {selectedOrderForTracking.notes?.match(/Kurir: (.*)\n/)?.[1] || 'Jasa Pengiriman'}
                      </p>
                    </div>
                    <div>
                      <span className="text-gray-500">Alamat Penerima:</span>
                      <p className="font-semibold text-white mt-0.5 leading-relaxed">
                        {selectedOrderForTracking.notes?.match(/Alamat: (.*)\n/)?.[1] || '-'}
                      </p>
                    </div>
                  </div>

                  {/* History List */}
                  <div className="space-y-3">
                    <h4 className="font-bold text-white text-[11px] uppercase tracking-wider text-gray-400">Riwayat Perjalanan Paket</h4>
                    <div className="space-y-4 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-[2px] before:bg-white/10">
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
                          return <p className="text-xs text-gray-500 pl-8 italic">Belum ada pembaruan tracking paket.</p>;
                        }
                        return logs.map((log, idx) => (
                          <div key={idx} className="flex gap-4 relative">
                            {/* Dot */}
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 z-10 text-[10px] font-bold ${
                              log.status === 'selesai' ? 'bg-emerald-500 text-white' :
                              log.status === 'dibatalkan' ? 'bg-red-500 text-white' :
                              log.status === 'dikirim' ? 'bg-blue-500 text-white' :
                              log.status === 'diproses' ? 'bg-indigo-500 text-white' : 'bg-amber-500 text-white'
                            }`}>
                              {idx + 1}
                            </div>
                            <div className="bg-white/5 p-3.5 rounded-2xl border border-white/5 flex-1 text-xs space-y-1.5">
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
                </div>
              ) : (
                /* Orders List */
                <div className="space-y-4">
                  {loadingOrders ? (
                    <div className="py-16 flex flex-col items-center justify-center gap-3">
                      <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
                      <p className="text-xs text-gray-500">Mengambil daftar pesanan...</p>
                    </div>
                  ) : memberOrdersList.length === 0 ? (
                    <div className="py-16 text-center text-gray-500 text-xs space-y-2">
                      <ShoppingBag className="w-10 h-10 mx-auto opacity-20" />
                      <p>Anda belum memiliki riwayat transaksi di toko ini.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {memberOrdersList.map(order => (
                        <div key={order.id} className="bg-white/5 border border-white/5 p-4.5 rounded-2xl space-y-3 text-xs text-gray-300">
                          <div className="flex justify-between items-center">
                            <div>
                              <span className="font-bold text-white font-mono text-[10px]">{order.transaction_code}</span>
                              <span className="text-[10px] text-gray-500 block mt-0.5">{new Date(order.created_at).toLocaleDateString('id-ID')}</span>
                            </div>
                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full border ${
                              order.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                              order.status === 'cancelled' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                              'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}>
                              {order.status?.toUpperCase()}
                            </span>
                          </div>

                          <div className="border-t border-white/5 pt-2 flex justify-between items-baseline text-xs">
                            <span className="text-gray-400">Total Tagihan:</span>
                            <span className="font-bold text-indigo-400">Rp {number_format(order.total)}</span>
                          </div>

                          <div className="flex gap-2 justify-end pt-1">
                            <button
                              onClick={() => setSelectedOrderForTracking(order)}
                              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-[10px] flex items-center gap-1 shadow-md shadow-indigo-500/10 active:scale-95 transition-all"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              Lacak Paket
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-white/5 flex bg-[#131b2e] justify-end">
              <button
                type="button"
                onClick={() => setIsOrdersModalOpen(false)}
                className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-white font-bold text-xs rounded-xl transition-all"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Helper formatting
function number_format(val) {
  return new Intl.NumberFormat('id-ID').format(val);
}

export default Storefront;
