import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

export default function PublicTableOrder() {
  const { token } = useParams();
  const [screen, setScreen] = useState('menu'); // 'menu' | 'checkout' | 'success'
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [tableInfo, setTableInfo] = useState({});
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);

  // Form States
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cashier'); // 'cashier' | 'qris'
  const [orderResult, setOrderResult] = useState({});

  // ── Restore persisted order from localStorage on mount ──────────────
  const LS_KEY = token ? `qrorder_result_${token}` : null;
  useEffect(() => {
    if (!LS_KEY) return;
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.transaction_code) {
          setOrderResult(parsed);
          setScreen('success');
        }
      }
    } catch (e) { /* ignore */ }
  }, [LS_KEY]);

  // Modal state
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [modalQty, setModalQty] = useState(1);
  const [modalNotes, setModalNotes] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(null);

  // Load Tailwind and FontAwesome stylesheet dynamically
  useEffect(() => {
    // Add Tailwind Play CDN script
    const tailwindScript = document.createElement('script');
    tailwindScript.src = 'https://cdn.tailwindcss.com';
    tailwindScript.id = 'dynamic-tailwind';
    document.head.appendChild(tailwindScript);

    // Add FontAwesome stylesheet
    const faLink = document.createElement('link');
    faLink.rel = 'stylesheet';
    faLink.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
    faLink.id = 'dynamic-fa';
    document.head.appendChild(faLink);

    // Load Google Fonts (Poppins) if not present
    const fontLink = document.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;900&display=swap';
    fontLink.id = 'dynamic-poppins';
    document.head.appendChild(fontLink);

    return () => {
      // Cleanup on unmount
      document.getElementById('dynamic-tailwind')?.remove();
      document.getElementById('dynamic-fa')?.remove();
      document.getElementById('dynamic-poppins')?.remove();
    };
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const infoRes = await axios.get('/public/table-order/info', { params: { token } });
      setTableInfo(infoRes.data.data || {});

      const menuRes = await axios.get('/public/table-order/menu', { params: { token } });
      setCategories(menuRes.data.data.categories || []);
      setProducts(menuRes.data.data.products || []);
    } catch (err) {
      alert(err.response?.data?.message || 'Gagal memuat data meja. Silakan scan ulang QR.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadData();
    }
  }, [token]);

  // Helpers
  const getItemQty = (productId) => {
    return cart
      .filter((i) => i.product_id === productId)
      .reduce((sum, i) => sum + i.quantity, 0);
  };

  const decreaseQty = (productId) => {
    const idx = [...cart].reverse().findIndex((i) => i.product_id === productId);
    if (idx !== -1) {
      const realIndex = cart.length - 1 - idx;
      const newCart = [...cart];
      if (newCart[realIndex].quantity > 1) {
        newCart[realIndex].quantity -= 1;
      } else {
        newCart.splice(realIndex, 1);
      }
      setCart(newCart);
    }
  };

  const openProductModal = (product) => {
    setActiveProduct(product);
    setSelectedVariant(product.variants && product.variants.length > 0 ? product.variants[0] : null);
    setModalQty(1);
    setModalNotes('');
  };

  const closeProductModal = () => {
    setActiveProduct(null);
    setSelectedVariant(null);
  };

  const addToCart = () => {
    const basePrice = Number(activeProduct.sell_price);
    const addPrice = selectedVariant ? Number(selectedVariant.additional_price) : 0;
    const finalUnitPrice = basePrice + addPrice;

    const dupIndex = cart.findIndex(
      (i) =>
        i.product_id === activeProduct.id &&
        i.variant_id === (selectedVariant ? selectedVariant.id : null)
    );

    const newCart = [...cart];
    if (dupIndex !== -1) {
      newCart[dupIndex].quantity += modalQty;
      if (modalNotes.trim()) {
        newCart[dupIndex].notes = modalNotes;
      }
    } else {
      newCart.push({
        product_id: activeProduct.id,
        product_name: activeProduct.name,
        unit_price: finalUnitPrice,
        quantity: modalQty,
        variant_id: selectedVariant ? selectedVariant.id : null,
        variant_name: selectedVariant ? selectedVariant.value : null,
        notes: modalNotes,
      });
    }
    setCart(newCart);
    closeProductModal();
  };

  const removeFromCart = (index) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    setCart(newCart);
  };

  const submitOrder = async () => {
    if (!customerName.trim()) return;
    setSubmitting(true);
    try {
      const payload = {
        token,
        customer_name: customerName,
        payment_method: paymentMethod,
        items: cart.map((i) => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
          notes: i.notes || null,
        })),
      };

      const response = await axios.post('/public/table-order/checkout', payload);
      const result = response.data.data || {};
      setOrderResult(result);
      // ── Persist to localStorage so QR survives refresh ──
      if (LS_KEY && result.transaction_code) {
        localStorage.setItem(LS_KEY, JSON.stringify(result));
      }
      setScreen('success');
      setCart([]);
    } catch (error) {
      alert(error.response?.data?.message || 'Gagal mengirim pesanan. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetOrder = () => {
    setCustomerName('');
    setPaymentMethod('cashier');
    setOrderResult({});
    setScreen('menu');
    // ── Clear persisted order ──
    if (LS_KEY) localStorage.removeItem(LS_KEY);
  };

  const formatCurrency = (val) => {
    const num = Math.round(Number(val || 0));
    return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const getQrisManualImageUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return `https://backend.inkasir.com/storage/${path.replace(/^\/?storage\//, '')}`;
  };

  const cartTotalQty = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotalPrice = cart.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);

  const activeProductCalculatedPrice = activeProduct
    ? (Number(activeProduct.sell_price) + (selectedVariant ? Number(selectedVariant.additional_price) : 0)) * modalQty
    : 0;

  const filteredProducts = products.filter((p) => {
    const matchesCategory = activeCategory === null || p.category_id === activeCategory;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getImageUrl = (imagePath) => {
    if (!imagePath) return '';
    if (imagePath.startsWith('http')) return imagePath;
    return `https://backend.inkasir.com/storage/${imagePath}`;
  };

  const primaryColor = tableInfo?.settings?.self_order_primary_color || '#f06209';
  const headerColor = tableInfo?.settings?.self_order_header_color || '';

  return (
    <div className="text-slate-800 antialiased font-sans bg-slate-50 min-h-screen">
      <div className="max-w-md mx-auto min-h-screen flex flex-col bg-white shadow-xl relative pb-24">
        {/* LOADING SPINNER */}
        {loading && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(255, 255, 255, 0.95)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
          }}>
            <div 
              style={{
                width: '40px',
                height: '40px',
                border: '4px solid #f1f5f9',
                borderTopColor: '#f06209',
                borderRadius: '50%',
                animation: 'spin-loading-order 1s linear infinite',
                marginBottom: '16px'
              }}
            ></div>
            <p style={{
              color: '#64748b',
              fontWeight: '700',
              fontSize: '14px',
              margin: 0
            }}>
              Menyiapkan Menu Meja...
            </p>
            <style>{`
              @keyframes spin-loading-order {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        )}

        {/* DYNAMIC BRAND COLOR OVERRIDES */}
        <style>{`
          .bg-\\[\\#f06209\\] {
            background-color: ${primaryColor} !important;
          }
          .text-\\[\\#f06209\\] {
            color: ${primaryColor} !important;
          }
          .border-\\[\\#f06209\\] {
            border-color: ${primaryColor} !important;
          }
          .focus\\:ring-\\[\\#f06209\\]:focus {
            --tw-ring-color: ${primaryColor} !important;
          }
          .focus\\:border-\\[\\#f06209\\]:focus {
            border-color: ${primaryColor} !important;
          }
          .bg-\\[\\#f06209\\]\\/10 {
            background-color: ${primaryColor}1a !important;
          }
          .hover\\:bg-\\[\\#f06209\\]:hover {
            background-color: ${primaryColor} !important;
          }
          .shadow-orange-500\\/20 {
            --tw-shadow-color: ${primaryColor}33 !important;
          }
          .shadow-orange-500\\/25 {
            --tw-shadow-color: ${primaryColor}40 !important;
          }
          .hover\\:bg-orange-600:hover {
            filter: brightness(0.9) !important;
            background-color: ${primaryColor} !important;
          }
          .text-orange-700 {
            color: ${primaryColor} !important;
            filter: brightness(0.8);
          }
          .bg-orange-50 {
            background-color: ${primaryColor}0d !important;
          }
          .border-orange-100 {
            border-color: ${primaryColor}26 !important;
          }
        `}</style>

        {/* MAIN MENU SCREEN */}
        {screen === 'menu' && !loading && (
          <>
            {/* Header Outlet */}
            <div 
              className="p-5 text-white rounded-b-[2rem] shadow-lg sticky top-0 z-30 transition-all duration-300"
              style={{
                background: headerColor || 'linear-gradient(to right, #0f172a, #1e293b, #2A1C15)'
              }}
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  {tableInfo.tenant_logo && (
                    <img
                      src={tableInfo.tenant_logo}
                      alt="Logo Toko"
                      className="w-12 h-12 rounded-xl object-cover border border-white/15 bg-white p-0.5"
                    />
                  )}
                  <div>
                    <span className="bg-[#f06209] text-white text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">QR ORDER</span>
                    <h1 className="text-base font-black mt-1 font-poppins">{tableInfo.tenant_name || 'Restoran'}</h1>
                    <p className="text-slate-300 text-[10px] mt-0.5">
                      <i className="fa-solid fa-map-marker-alt text-red-500 mr-1"></i> {tableInfo.branch_name || 'Pusat'}
                    </p>
                  </div>
                </div>
                <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl text-center border border-white/20">
                  <span className="block text-[10px] text-slate-300 uppercase tracking-widest font-black">NO. MEJA</span>
                  <span className="text-lg font-black text-[#f06209]">{tableInfo.table_name || '-'}</span>
                </div>
              </div>

              {/* Search bar */}
              <div className="mt-4 relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <i className="fa-solid fa-search text-slate-400"></i>
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari makanan, minuman, cemilan..."
                  className="w-full bg-white/10 backdrop-blur-md text-white placeholder-slate-400 text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#f06209] border border-white/10"
                />
              </div>
            </div>

            {/* Categories Slider */}
            <div className="px-4 py-3 bg-white sticky top-[138px] z-20 shadow-sm border-b border-slate-100">
              <div className="flex space-x-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                <button
                  onClick={() => setActiveCategory(null)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-300 ${
                    activeCategory === null
                      ? 'bg-[#f06209] text-white shadow-md shadow-orange-500/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua Menu
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-300 ${
                      activeCategory === cat.id
                        ? 'bg-[#f06209] text-white shadow-md shadow-orange-500/20'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Products Grid */}
            <div className="p-4 space-y-4">
              {filteredProducts.length === 0 && (
                <div className="text-center py-12">
                  <i className="fa-solid fa-cookie-bite text-4xl text-slate-300 mb-3 block"></i>
                  <p className="text-slate-500 font-medium">Menu tidak ditemukan.</p>
                </div>
              )}

              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="bg-white rounded-2xl border border-slate-100 p-3 flex gap-3 shadow-sm hover:shadow-md transition-all duration-300"
                >
                  {/* Product Image */}
                  <div className="w-24 h-24 rounded-xl overflow-hidden bg-slate-100 relative flex-shrink-0">
                    {product.image && (
                      <img
                        src={getImageUrl(product.image)}
                        className="w-full h-full object-cover relative z-10"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-orange-50 text-[#f06209]">
                      <i className="fa-solid fa-utensils text-2xl"></i>
                    </div>
                  </div>

                  {/* Product Info */}
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-slate-800 leading-snug">{product.name}</h3>
                      <p className="text-slate-400 text-[11px] mt-1 line-clamp-2">{product.description || 'Tidak ada deskripsi.'}</p>
                    </div>
                    <div className="flex justify-between items-end mt-2">
                      <span className="text-sm font-black text-slate-900 font-poppins">{formatCurrency(product.sell_price)}</span>

                      {/* Add to cart buttons */}
                      {getItemQty(product.id) > 0 ? (
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => decreaseQty(product.id)}
                            className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-200 transition-all"
                          >
                            <i className="fa-solid fa-minus text-xs"></i>
                          </button>
                          <span className="font-bold text-xs">{getItemQty(product.id)}</span>
                          <button
                            onClick={() => openProductModal(product)}
                            className="w-8 h-8 rounded-lg bg-[#f06209] text-white flex items-center justify-center font-bold hover:bg-orange-600 transition-all"
                          >
                            <i className="fa-solid fa-plus text-xs"></i>
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => openProductModal(product)}
                          className="bg-[#f06209]/10 text-[#f06209] px-4 py-1.5 rounded-lg text-xs font-black hover:bg-[#f06209] hover:text-white transition-all duration-300"
                        >
                          Tambah
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* FLOATING CART OVERLAY */}
            {cartTotalQty > 0 && (
              <div className="fixed bottom-4 left-4 right-4 max-w-md mx-auto bg-gradient-to-r from-slate-900 to-[#2A1C15] p-4 rounded-2xl shadow-2xl z-40 flex justify-between items-center border border-white/10">
                <div className="flex items-center space-x-3">
                  <div className="bg-[#f06209] text-white w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm relative">
                    {cartTotalQty}
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">TOTAL ESTIMASI</span>
                    <span className="text-white font-black text-sm">{formatCurrency(cartTotalPrice)}</span>
                  </div>
                </div>
                <button
                  onClick={() => setScreen('checkout')}
                  className="bg-[#f06209] text-white px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center space-x-2 hover:bg-orange-600 shadow-lg shadow-orange-500/25 transition-all"
                >
                  <span>Lanjut Pesan</span>
                  <i className="fa-solid fa-arrow-right"></i>
                </button>
              </div>
            )}
          </>
        )}

        {/* CHECKOUT SCREEN */}
        {screen === 'checkout' && (
          <div className="p-5 flex-1 flex flex-col justify-between min-h-screen">
            <div>
              {/* Back header */}
              <div className="flex items-center space-x-3 mb-6">
                <button
                  onClick={() => setScreen('menu')}
                  className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all"
                >
                  <i className="fa-solid fa-chevron-left"></i>
                </button>
                <h2 className="text-lg font-black text-slate-800 font-poppins">Detail Pesanan Anda</h2>
              </div>

              {/* Cart Items List */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-4 space-y-4">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
                  <i className="fa-solid fa-shopping-basket mr-1.5 text-[#f06209]"></i> Item Pilihan
                </h3>
                {cart.map((item, index) => (
                  <div key={index} className="flex justify-between items-start border-b border-slate-50 last:border-0 pb-3 last:pb-0">
                    <div>
                      <h4 className="font-bold text-xs text-slate-800">{item.product_name}</h4>
                      {item.variant_name && <p className="text-[10px] text-slate-400 font-medium mt-0.5">Varian: {item.variant_name}</p>}
                      {item.notes && <p className="text-[10px] text-amber-600 italic font-medium mt-0.5">Note: "{item.notes}"</p>}
                      <span className="text-[10px] font-bold text-slate-500 mt-1 block">
                        {item.quantity}x {formatCurrency(item.unit_price)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-xs text-slate-800">{formatCurrency(item.unit_price * item.quantity)}</span>
                      <button
                        onClick={() => removeFromCart(index)}
                        className="block text-[10px] text-red-500 font-bold hover:underline mt-1 ml-auto"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Personal Information Form */}
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-4 space-y-3">
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
                  <i className="fa-solid fa-user-pen mr-1.5 text-[#f06209]"></i> Nama Pemesan
                </h3>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nama Pelanggan (Untuk Pemanggilan)</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masukkan nama Anda..."
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#f06209] bg-slate-50 focus:bg-white transition-all"
                  />
                </div>
              </div>

              {/* Cashier Payment Info Alert */}
              <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 text-left mb-6 shadow-sm">
                <p className="text-xs text-orange-700 font-semibold leading-relaxed flex items-center gap-2">
                  <i className="fa-solid fa-circle-info text-base"></i>
                  <span>Metode pembayaran otomatis dinonaktifkan. Silakan selesaikan pembayaran Anda langsung di meja kasir.</span>
                </p>
              </div>
            </div>

            {/* Submit Checkout Order */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 sticky bottom-0">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-semibold text-slate-500">Subtotal</span>
                <span className="text-xs font-bold text-slate-800">{formatCurrency(cartTotalPrice)}</span>
              </div>
              <div className="flex justify-between items-center border-t border-slate-200 pt-3 mb-4">
                <span className="text-sm font-bold text-slate-900">Total Pembayaran</span>
                <span className="text-base font-black text-[#f06209] font-poppins">{formatCurrency(cartTotalPrice)}</span>
              </div>
              <button
                onClick={submitOrder}
                disabled={!customerName.trim() || submitting}
                className={`w-full bg-[#f06209] text-white py-3.5 rounded-xl text-sm font-black shadow-lg shadow-orange-500/20 transition-all text-center flex items-center justify-center space-x-2 ${
                  !customerName.trim() || submitting ? 'opacity-50 cursor-not-allowed' : 'hover:bg-orange-600'
                }`}
              >
                {submitting && <i className="fa-solid fa-spinner animate-spin mr-2"></i>}
                <span>Kirim Pesanan Sekarang</span>
              </button>
            </div>
          </div>
        )}

        {/* SUCCESS SCREEN */}
        {screen === 'success' && (
          <div className="p-6 flex-1 flex flex-col justify-between items-center text-center min-h-screen">
            <div className="my-auto space-y-6 w-full">
              {/* Logo / Success Check */}
              {tableInfo.tenant_logo ? (
                <img
                  src={tableInfo.tenant_logo}
                  alt="Logo Toko"
                  className="w-20 h-20 rounded-2xl object-cover border-4 border-slate-100 mx-auto shadow-md bg-white p-0.5"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-green-50 border border-green-200 flex items-center justify-center mx-auto text-green-500 shadow-lg shadow-green-500/10">
                  <i className="fa-solid fa-check text-4xl"></i>
                </div>
              )}

              <div>
                <h2 className="text-2xl font-black text-slate-800 font-poppins">Pesanan Terkirim!</h2>
                <p className="text-slate-400 text-xs mt-1">Harap simpan halaman ini sampai pesanan disajikan.</p>
              </div>

              {/* Queue Ticket Board */}
              <div className="bg-slate-50 rounded-3xl p-5 border border-slate-100 max-w-sm w-full mx-auto shadow-sm">
                <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">NOMOR ANTREAN ANDA</span>
                <span className="text-5xl font-black text-[#f06209] font-poppins tracking-tight">#{orderResult.queue_number}</span>

                <div className="border-t border-dashed border-slate-300 my-4"></div>

                {/* QR Code for Cashier Scan */}
                <div className="mb-4 flex flex-col items-center justify-center">
                  <div className="p-2 bg-white rounded-2xl border border-slate-100 shadow-sm inline-block">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${orderResult.transaction_code}`}
                      alt="QR Antrean"
                      className="w-32 h-32 object-contain"
                    />
                  </div>
                  <span className="block text-[9px] text-slate-400 mt-2 font-bold uppercase tracking-wider">Tunjukkan QR ini ke Kasir</span>
                </div>

                <div className="border-t border-dashed border-slate-300 my-4"></div>

                <div className="grid grid-cols-2 gap-4 text-left text-xs">
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase font-medium">KODE TRANSAKSI</span>
                    <span className="font-bold text-slate-700">{orderResult.transaction_code}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase font-medium">MEJA / TABLE</span>
                    <span className="font-bold text-slate-700">{orderResult.table_name}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase font-medium">METODE BAYAR</span>
                    <span className="font-bold text-slate-700 uppercase">Bayar di Kasir</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 uppercase font-medium">TOTAL BILL</span>
                    <span className="font-bold text-slate-700">{formatCurrency(orderResult.total)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-orange-50 border border-orange-100 rounded-xl p-3 text-left">
                <p className="text-[11px] text-orange-700 font-semibold leading-relaxed">
                  <i className="fa-solid fa-circle-info mr-1"></i> Silakan kunjungi meja kasir dan tunjukkan nomor antrean Anda di atas untuk melakukan pembayaran.
                </p>
              </div>
            </div>

              {/* Riwayat pesanan tersimpan notice */}
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-left mt-2">
              <p className="text-[11px] text-green-700 font-semibold leading-relaxed">
                <i className="fa-solid fa-shield-check mr-1"></i>
                QR ini tersimpan di perangkat Anda. Halaman bisa di-refresh & QR tetap tampil sampai Anda menekan tombol "Pesan Tambahan Lagi".
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 mt-8">
            <button
              onClick={resetOrder}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 transition-all underline"
            >
              Pesan Tambahan Lagi
            </button>
          </div>
          </div>
        )}

        {/* VARIANT SELECT MODAL */}
        {activeProduct && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-end justify-center backdrop-blur-sm">
            <div className="bg-white max-w-md w-full rounded-t-3xl p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-black text-base text-slate-800">{activeProduct.name}</h3>
                  <span className="text-sm font-extrabold text-[#f06209] mt-1 block">{formatCurrency(activeProduct.sell_price)}</span>
                </div>
                <button
                  onClick={closeProductModal}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all"
                >
                  <i className="fa-solid fa-times"></i>
                </button>
              </div>

              {/* Variant Select option */}
              {activeProduct.variants && activeProduct.variants.length > 0 && (
                <div>
                  <span className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Pilih Varian (Spesifik)</span>
                  <div className="grid grid-cols-2 gap-2">
                    {activeProduct.variants.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariant(v)}
                        className={`border rounded-xl p-3 text-xs text-left transition-all ${
                          selectedVariant && selectedVariant.id === v.id
                            ? 'border-[#f06209] bg-orange-50 text-[#f06209] font-bold'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <span>{v.value}</span>
                        {Number(v.additional_price) > 0 && (
                          <span className="block text-[10px] font-bold text-slate-400 mt-0.5">
                            + {formatCurrency(v.additional_price)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Modifier */}
              <div>
                <span className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Jumlah</span>
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all font-bold"
                  >
                    <i className="fa-solid fa-minus"></i>
                  </button>
                  <span className="font-bold text-base w-8 text-center">{modalQty}</span>
                  <button
                    onClick={() => setModalQty((q) => q + 1)}
                    className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all font-bold"
                  >
                    <i className="fa-solid fa-plus"></i>
                  </button>
                </div>
              </div>

              {/* Cooking Notes */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Catatan Tambahan (Opsional)</label>
                <input
                  type="text"
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="Contoh: jangan pake daun bawang, sambal dipisah..."
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-[#f06209] bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <button
                onClick={addToCart}
                className="w-full bg-[#f06209] text-white py-3.5 rounded-xl text-xs font-black shadow-lg shadow-orange-500/20 hover:bg-orange-600 transition-all"
              >
                Konfirmasi Tambah - {formatCurrency(activeProductCalculatedPrice)}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
