import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  ShoppingBag, Search, ShoppingCart, Plus, Minus, X, Trash2, 
  Truck, ShieldCheck, ArrowRight, UserCheck, AlertCircle, Star, ArrowLeft
} from 'lucide-react';
import axios from 'axios';
import SectionRenderer from './builder/SectionRenderer';

function ProductDetail() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Extract tenant slug from query string
  const getTenantSlug = () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('tenant')) return urlParams.get('tenant');
    const hashParams = new URLSearchParams(location.search);
    if (hashParams.get('tenant')) return hashParams.get('tenant');
    return 'toko-demo-utama'; // default fallback for development
  };

  const tenantSlug = getTenantSlug();

  // State definitions
  const [storeInfo, setStoreInfo] = useState(null);
  const [branding, setBranding] = useState({
    theme_color: '#6366f1',
    theme_style: 'glassmorphism',
    hero_title: 'InMarketplace Store',
    hero_subtitle: 'E-commerce instan siap pakai.',
    logo_url: '',
    banner_url: '',
  });
  const [product, setProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Page Builder configuration states
  const [pageSections, setPageSections] = useState([]);
  const [pageTheme, setPageTheme] = useState({});
  const [products, setProducts] = useState([]);

  // Cart and Member session states
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [memberInfo, setMemberInfo] = useState(null);

  // Load cart and member session from localStorage on mount
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(`cart_${tenantSlug}`);
      if (savedCart) {
        setCart(JSON.parse(savedCart));
      }
      
      const savedMember = localStorage.getItem(`member_${tenantSlug}`);
      if (savedMember) {
        setMemberInfo(JSON.parse(savedMember));
      }

      const savedToken = localStorage.getItem(`member_token_${tenantSlug}`);
      if (savedToken) {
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
          }
        })
        .catch(err => {
          if (err.response && (err.response.status === 401 || err.response.status === 403)) {
            localStorage.removeItem(`member_token_${tenantSlug}`);
            localStorage.removeItem(`member_${tenantSlug}`);
            setMemberInfo(null);
          }
        });
      }
    } catch (e) {
      console.error('Failed to load local settings:', e);
    }
  }, [tenantSlug]);

  // Load store details & single product & builder config
  useEffect(() => {
    setLoading(true);
    // 1. Fetch Store Details
    axios.get(`http://localhost:8001/api/store-info?tenant=${tenantSlug}`)
      .then(res => {
        if (res.data.success) {
          setStoreInfo(res.data.tenant);
          setBranding(res.data.branding);
        }
      })
      .catch(err => {
        console.error(err);
        setErrorMsg('Gagal memuat informasi toko.');
      });

    // 2. Fetch Single Product
    axios.get(`http://localhost:8001/api/products/${productId}?tenant=${tenantSlug}`)
      .then(res => {
        if (res.data.success && res.data.product) {
          setProduct(res.data.product);
          if (res.data.product.variants && res.data.product.variants.length > 0) {
            setSelectedVariant(res.data.product.variants[0]);
          }
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setErrorMsg('Gagal memuat produk. Produk tidak ditemukan atau tidak aktif.');
        setLoading(false);
      });

    // 3. Fetch All Products (for related / recommended grids)
    axios.get(`http://localhost:8001/api/products?tenant=${tenantSlug}`)
      .then(res => {
        if (res.data.success) {
          setProducts(res.data.products || []);
        }
      })
      .catch(err => console.error(err));

    // 4. Fetch Page Builder Sections for product_detail
    axios.get(`http://localhost:8001/api/admin/page-builder?tenant=${tenantSlug}&page=product_detail`)
      .then(res => {
        if (res.data.success) {
          setPageSections(res.data.page_sections || []);
          setPageTheme(res.data.theme_config || {});

          // Inject Google Font
          const fontFamily = res.data.theme_config?.font_family || 'Outfit';
          const existingLink = document.querySelector(`link[data-font="storefront"]`);
          if (existingLink) existingLink.remove();
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.dataset.font = 'storefront';
          link.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}:wght@400;500;600;700;800&display=swap`;
          document.head.appendChild(link);
        }
      })
      .catch(err => {
        console.error('Failed to load page builder configuration for product detail:', err);
      });
  }, [productId, tenantSlug]);

  // Add to Cart
  const handleAddToCart = (prodObj, variantObj, qtyVal) => {
    const targetProduct = prodObj || product;
    if (!targetProduct) return;

    const activeVar = variantObj !== undefined ? variantObj : selectedVariant;
    const activeQty = qtyVal !== undefined ? qtyVal : quantity;

    const cartKey = activeVar 
      ? `${targetProduct.id}-${activeVar.id}`
      : `${targetProduct.id}`;

    const newCart = [...cart];
    const existingIndex = newCart.findIndex(item => item.cartKey === cartKey);

    if (existingIndex > -1) {
      newCart[existingIndex].quantity += activeQty;
    } else {
      newCart.push({
        cartKey,
        product_id: targetProduct.id,
        variant_id: activeVar ? activeVar.id : null,
        name: targetProduct.name,
        image: targetProduct.image,
        price: activeVar ? (activeVar.price || targetProduct.sell_price) : targetProduct.sell_price,
        variantLabel: activeVar ? `${activeVar.name} ${activeVar.value}` : null,
        tiktok_product_id: targetProduct.tiktok_product_id,
        quantity: activeQty,
      });
    }

    setCart(newCart);
    localStorage.setItem(`cart_${tenantSlug}`, JSON.stringify(newCart));
    navigate(`/?open_cart=true`);
  };

  const primaryColor = pageTheme?.primary_color || branding?.theme_color || '#6366f1';
  const currentPrice = selectedVariant ? (selectedVariant.price || product?.sell_price) : product?.sell_price;
  const isHTML = product ? /<[a-z][\s\S]*>/i.test(product.description || '') : false;

  const handleLogoutMember = () => {
    localStorage.removeItem(`member_token_${tenantSlug}`);
    localStorage.removeItem(`member_${tenantSlug}`);
    setMemberInfo(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f3f4f5] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-[#6366f1] border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-gray-500">Memuat detail produk...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !product) {
    return (
      <div className="min-h-screen bg-[#f3f4f5] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-gray-200 p-8 rounded-3xl text-center space-y-4 shadow-sm">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto" />
          <h2 className="text-xl font-bold text-gray-800">Error</h2>
          <p className="text-sm text-gray-500">{errorMsg || 'Produk tidak ditemukan.'}</p>
          <button 
            onClick={() => navigate(`/?tenant=${tenantSlug}`)}
            className="px-5 py-2.5 bg-[#6366f1] text-white font-bold text-xs rounded-xl"
          >
            Kembali ke Toko
          </button>
        </div>
      </div>
    );
  }

  const logoUrl = storeInfo?.logo ? `http://localhost:8001/storage/${storeInfo.logo}` : '';

  return (
    <div 
      style={{ 
        backgroundColor: pageTheme.bg_color || '#0b0f19', 
        fontFamily: `${pageTheme.font_family || 'Outfit'}, sans-serif`,
        color: pageTheme.text_color || '#f1f5f9'
      }} 
      className="min-h-screen flex flex-col"
    >
      {/* Dynamic Header */}
      <header 
        style={{
          backgroundColor: pageTheme.header_color || '#0f172a',
          borderBottom: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
        }} 
        className="px-4 md:px-8 py-4 flex justify-between items-center transition-colors sticky top-0 z-40"
      >
        <div className="flex items-center gap-3">
          {logoUrl && (
            <img src={logoUrl} alt="Store Logo" className="w-8 h-8 object-cover rounded-xl" />
          )}
          <span style={{ color: pageTheme.text_color || '#fff' }} className="text-md font-bold tracking-tight">
            {storeInfo?.name || 'InMarketplace'}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate(`/?tenant=${tenantSlug}&open_cart=true`)}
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
                onClick={handleLogoutMember}
                className="hidden md:block text-[10px] text-red-500 hover:text-red-400 font-bold"
              >
                Logout
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate(`/?tenant=${tenantSlug}&open_cart=true`)}
              style={{
                color: pageTheme.text_color || '#fff',
                borderColor: pageTheme.button_color || '#6366f1'
              }}
              className="hidden md:block text-[11px] font-bold border px-3 py-1 rounded-full transition-all hover:opacity-80"
            >
              Login Pembeli
            </button>
          )}
        </div>
      </header>

      {/* Breadcrumb Navigation */}
      <div className="max-w-6xl w-full mx-auto px-4 md:px-8 pt-6">
        <div style={{ color: pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)' }} className="text-[11px] flex items-center gap-1.5">
          <Link to={`/?tenant=${tenantSlug}`} className="hover:opacity-80">Home</Link>
          <span>/</span>
          <Link to={`/products?tenant=${tenantSlug}`} className="hover:opacity-80 uppercase tracking-wider font-bold">
            {product.category?.name || 'Katalog'}
          </Link>
          <span>/</span>
          <span className="truncate max-w-[150px] font-semibold">{product.name}</span>
        </div>
      </div>

      {/* Page Sections Render Loop */}
      <div className="flex-1">
        {pageSections.length === 0 ? (
          <div className="max-w-6xl mx-auto px-4 py-8">
            <p className="text-center italic opacity-50">Belum ada section yang dikonfigurasi untuk halaman ini.</p>
          </div>
        ) : (
          pageSections
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
            .map(section => (
              <SectionRenderer
                key={section.id}
                section={section}
                theme={pageTheme}
                products={products}
                categories={storeInfo?.categories || []}
                previewMode={false}
                activeProduct={product}
                selectedVariant={selectedVariant}
                setSelectedVariant={setSelectedVariant}
                quantity={quantity}
                setQuantity={setQuantity}
                onAddToCart={handleAddToCart}
                onProductClick={(prod) => navigate(`/product/${prod.id}?tenant=${tenantSlug}`)}
              />
            ))
        )}
      </div>

      {/* Dynamic Footer */}
      <footer 
        style={{
          backgroundColor: pageTheme.footer_color || '#0b0f19',
          color: pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)',
          borderTop: `1px solid ${pageTheme.dark_mode !== false ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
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
    </div>
  );
}

export default ProductDetail;
