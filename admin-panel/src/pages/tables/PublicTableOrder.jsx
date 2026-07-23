import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

export default function PublicTableOrder() {
  const { token } = useParams();
  const [screen, setScreen] = useState('menu');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [tableInfo, setTableInfo] = useState({});
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);

  const [customerName, setCustomerName] = useState('');
  const [orderResult, setOrderResult] = useState({});

  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [modalQty, setModalQty] = useState(1);
  const [modalNotes, setModalNotes] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(null);
  const [promoDismissed, setPromoDismissed] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);

  const [orderHistory, setOrderHistory] = useState([]);

  const HIST_KEY = token ? `qrorder_history_${token}` : null;

  useEffect(() => {
    if (!HIST_KEY) return;
    try {
      const saved = localStorage.getItem(HIST_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOrderHistory(parsed);
          setOrderResult(parsed[parsed.length - 1]);
          setScreen('success');
          setShowWelcome(false);
        }
      }
    } catch (e) {}
  }, [HIST_KEY]);

  useEffect(() => {
    const s = document.createElement('script'); s.src = 'https://cdn.tailwindcss.com'; s.id = 'dtw'; document.head.appendChild(s);
    const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'; f.id = 'dfa'; document.head.appendChild(f);
    const g = document.createElement('link'); g.rel = 'stylesheet'; g.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap'; g.id = 'dfont'; document.head.appendChild(g);
    return () => { document.getElementById('dtw')?.remove(); document.getElementById('dfa')?.remove(); document.getElementById('dfont')?.remove(); };
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const i = await axios.get('/public/table-order/info', { params: { token } });
      setTableInfo(i.data.data || {});
      const m = await axios.get('/public/table-order/menu', { params: { token } });
      setCategories(m.data.data.categories || []);
      setProducts(m.data.data.products || []);
    } catch (err) { alert(err.response?.data?.message || 'Gagal memuat data meja.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (token) loadData(); }, [token]);

  const getItemQty = (id) => cart.filter(i => i.product_id === id).reduce((s, i) => s + i.quantity, 0);

  const decreaseQty = (productId) => {
    const idx = [...cart].reverse().findIndex(i => i.product_id === productId);
    if (idx !== -1) {
      const ri = cart.length - 1 - idx;
      const nc = [...cart];
      if (nc[ri].quantity > 1) nc[ri].quantity -= 1; else nc.splice(ri, 1);
      setCart(nc);
    }
  };

  const openProductModal = (p) => { setActiveProduct(p); setSelectedVariant(p.variants?.length > 0 ? p.variants[0] : null); setModalQty(1); setModalNotes(''); };
  const closeProductModal = () => { setActiveProduct(null); setSelectedVariant(null); };

  const addToCart = () => {
    const base = Number(activeProduct.sell_price);
    const add = selectedVariant ? Number(selectedVariant.additional_price) : 0;
    const price = base + add;
    const di = cart.findIndex(i => i.product_id === activeProduct.id && i.variant_id === (selectedVariant?.id || null));
    const nc = [...cart];
    if (di !== -1) { nc[di].quantity += modalQty; if (modalNotes.trim()) nc[di].notes = modalNotes; }
    else nc.push({ product_id: activeProduct.id, product_name: activeProduct.name, unit_price: price, quantity: modalQty, variant_id: selectedVariant?.id || null, variant_name: selectedVariant?.value || null, notes: modalNotes });
    setCart(nc);
    closeProductModal();
  };

  const removeFromCart = (i) => { const nc = [...cart]; nc.splice(i, 1); setCart(nc); };

  const submitOrder = async () => {
    if (!customerName.trim()) return;
    setSubmitting(true);
    try {
      const res = await axios.post('/public/table-order/checkout', { token, customer_name: customerName, payment_method: 'cashier', items: cart.map(i => ({ product_id: i.product_id, variant_id: i.variant_id, quantity: i.quantity, notes: i.notes || null })) });
      const result = res.data.data || {};
      setOrderResult(result);
      const newHistory = [...orderHistory, result];
      setOrderHistory(newHistory);
      if (HIST_KEY && result.transaction_code) {
        localStorage.setItem(HIST_KEY, JSON.stringify(newHistory));
      }
      setScreen('success'); setCart([]);
    } catch (err) { alert(err.response?.data?.message || 'Gagal mengirim pesanan.'); }
    finally { setSubmitting(false); }
  };

  const resetOrder = () => {
    setCart([]);
    setOrderResult({});
    setScreen('menu');
    setShowWelcome(false);
  };
  const fmt = (v) => 'Rp ' + Math.round(Number(v || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const imgUrl = (p) => { if (!p) return ''; if (p.startsWith('http')) return p; return `https://backend.inkasir.com/storage/${p}`; };

  const cartQty = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const modalPrice = activeProduct ? (Number(activeProduct.sell_price) + (selectedVariant ? Number(selectedVariant.additional_price) : 0)) * modalQty : 0;

  const sortedCategories = [...categories].sort((a, b) => {
    const orderA = (!a.sort_order || Number(a.sort_order) === 0) ? 999999 : Number(a.sort_order);
    const orderB = (!b.sort_order || Number(b.sort_order) === 0) ? 999999 : Number(b.sort_order);
    if (orderA !== orderB) return orderA - orderB;
    return (a.name || '').localeCompare(b.name || '');
  });

  const categoryOrderMap = React.useMemo(() => {
    const map = {};
    sortedCategories.forEach((cat) => {
      map[cat.id] = (!cat.sort_order || Number(cat.sort_order) === 0) ? 999999 : Number(cat.sort_order);
    });
    return map;
  }, [categories]);

  const sortedProducts = [...products].sort((a, b) => {
    const catOrderA = categoryOrderMap[a.category_id] ?? 999999;
    const catOrderB = categoryOrderMap[b.category_id] ?? 999999;
    if (catOrderA !== catOrderB) return catOrderA - catOrderB;
    return (a.name || '').localeCompare(b.name || '');
  });

  const filtered = sortedProducts.filter(p => {
    const mc = activeCategory === null || p.category_id === activeCategory;
    const ms = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return mc && ms;
  });

  const pc = tableInfo?.settings?.self_order_primary_color || '#f06209';
  const hc = tableInfo?.settings?.self_order_header_color || '';
  const promoOn = tableInfo?.settings?.self_order_promo_enabled ?? false;
  const promoTxt = tableInfo?.settings?.self_order_promo_text || '';

  const css = `
    *{box-sizing:border-box}::-webkit-scrollbar{display:none}
    body{font-family:'Inter',-apple-system,sans-serif;margin:0}
    .pp{font-family:'Poppins',sans-serif!important}
    @keyframes spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
    @keyframes up{from{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}
    @keyframes fi{from{opacity:0}to{opacity:1}}
    .up{animation:up .3s ease-out}.fi{animation:fi .3s ease}
    input::placeholder{color:inherit;opacity:.6}
  `;

  /* ── Welcome Screen ── */
  const renderWelcomeScreen = () => (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', padding: '24px 20px', background: 'linear-gradient(to bottom, #FFF, #FFF8F5)',
      fontFamily: 'Inter, sans-serif'
    }}>
      {/* Top rounded Card with Image */}
      <div style={{
        width: '100%', maxWidth: 360, background: '#fff', borderRadius: '32px',
        padding: 16, boxShadow: '0 8px 30px rgba(42,28,21,0.06)', marginBottom: 28,
        border: '1px solid #F5ECE5'
      }}>
        <div style={{ width: '100%', height: 200, borderRadius: '24px', overflow: 'hidden', background: '#F5ECE5' }}>
          <img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=600" alt="Restaurant Interior" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
      </div>

      {/* Main Text */}
      <h1 className="pp" style={{
        fontSize: 26, fontWeight: 900, color: '#9E3C1B',
        textAlign: 'center', margin: '0 0 10px', lineHeight: 1.3
      }}>
        Selamat Datang di<br />{tableInfo.tenant_name || 'Restoran'}!
      </h1>
      <p style={{
        fontSize: 14, color: '#5C4A41', textAlign: 'center',
        margin: '0 0 32px', fontWeight: '500', lineHeight: 1.5
      }}>
        Siap untuk pengalaman kuliner yang tak terlupakan?
      </p>

      {/* Location Info Box */}
      <div style={{
        width: '100%', maxWidth: 360, background: '#FBF8F6', border: '1px solid #EADCD0',
        borderRadius: '24px', padding: '20px 24px', marginBottom: 28, position: 'relative'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ textAlign: 'left' }}>
            <span style={{ display: 'block', fontSize: 10, color: '#A39081', fontWeight: 800, letterSpacing: 1, marginBottom: 4 }}>INFORMASI LOKASI</span>
            <span className="pp" style={{ fontSize: 16, fontWeight: 800, color: '#2A1C15' }}>Anda berada di<br />Meja Nomor:</span>
          </div>
          {/* Table Number Pill */}
          <div style={{
            background: '#FFC700', color: '#5C4000', borderRadius: '16px',
            padding: '12px 20px', fontSize: 24, fontWeight: 900, minWidth: 64,
            textAlign: 'center', boxShadow: '0 4px 12px rgba(255,199,0,0.25)',
            fontFamily: 'Poppins'
          }}>
            {tableInfo.table_name || '-'}
          </div>
        </div>
        
        {/* Verification Text */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 16, fontSize: 11, color: '#9E3C1B', fontWeight: 700 }}>
          <span style={{ color: '#22c55e', fontSize: 13 }}><i className="fa-solid fa-circle-check"></i></span>
          <span>QR Code Berhasil Terverifikasi</span>
        </div>
      </div>

      {/* Start Button */}
      <button onClick={() => setShowWelcome(false)}
        className="pp"
        style={{
          width: '100%', maxWidth: 360, background: pc,
          color: '#fff', border: 'none', borderRadius: '20px',
          padding: '18px 0', fontSize: 16, fontWeight: 800,
          cursor: 'pointer', display: 'flex', alignItems: 'center',
          justifyContent: 'center', gap: 8, boxShadow: `0 8px 24px ${pc}40`,
          transition: 'transform 0.2s, background 0.2s'
        }}>
        <span>Mulai Pesan Sekarang</span>
        <span style={{ fontSize: 16 }}><i className="fa-solid fa-arrow-right"></i></span>
      </button>

      {/* Footer Text */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 24, fontSize: 12, color: '#A39081', fontWeight: 600 }}>
        <span><i className="fa-solid fa-qrcode"></i></span>
        <span>Bukan meja Anda? Pindai ulang</span>
      </div>
    </div>
  );

  /* ── Menu Screen ── */
  const renderMenuScreen = () => {
    return (
      <div style={{ background: '#FFFDFB', minHeight: '100vh', paddingBottom: 100 }}>
        {/* Sticky Header Top */}
        <div style={{
          position: 'sticky', top: 0, zIndex: 30, background: '#fff',
          borderBottom: '1px solid #f8f1eb', padding: '14px 16px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          {/* Scan icon */}
          <button style={{ background: 'none', border: 'none', fontSize: 20, color: '#2A1C15', cursor: 'pointer' }}>
            <i className="fa-solid fa-qrcode"></i>
          </button>
          {/* Tenant Name */}
          <h1 className="pp" style={{ margin: 0, fontSize: 20, fontWeight: 900, color: '#2A1C15', textAlign: 'center' }}>
            {tableInfo.tenant_name || 'Restoran'}
          </h1>
          {/* Filter icon */}
          <button style={{ background: 'none', border: 'none', fontSize: 20, color: '#2A1C15', cursor: 'pointer' }}>
            <i className="fa-solid fa-sliders"></i>
          </button>
        </div>

        {/* Search Input */}
        <div style={{ padding: '16px 16px 8px' }}>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', fontSize: 16, color: '#A39081' }}>
              <i className="fa-solid fa-magnifying-glass"></i>
            </span>
            <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari hidangan favoritmu..."
              style={{
                width: '100%', padding: '14px 14px 14px 44px',
                border: 'none', borderRadius: '16px', fontSize: 13,
                color: '#2A1C15', outline: 'none', background: '#F5ECE5',
                fontWeight: '600', fontFamily: 'Inter'
              }} />
          </div>
        </div>

        {/* Category Chips horizontal row */}
        <div style={{ padding: '12px 16px', overflowX: 'auto', display: 'flex', gap: 10, scrollbarWidth: 'none' }}>
          {[{ id: null, name: 'Semua' }, ...sortedCategories].map(cat => {
            const active = activeCategory === cat.id;
            return (
              <button key={cat.id || 'all'} onClick={() => setActiveCategory(cat.id)} className="pp"
                style={{
                  padding: '10px 18px', borderRadius: '24px', border: 'none',
                  cursor: 'pointer', fontWeight: 800, fontSize: 12,
                  whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6,
                  transition: 'all 0.25s',
                  background: active ? '#FFC700' : '#F5ECE5',
                  color: '#2A1C15'
                }}>
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* Promo Card Carousel (Banner Promo Hari Ini) */}
        {promoOn && promoTxt && !promoDismissed && (
          <div style={{ padding: '8px 16px 16px' }}>
            <div style={{
              width: '100%', height: 160, borderRadius: '24px', overflow: 'hidden',
              position: 'relative', background: `linear-gradient(135deg, #2A1C15, ${pc})`
            }}>
              {/* Promo Image fallback */}
              <img src={tableInfo?.settings?.self_order_promo_image ? imgUrl(tableInfo.settings.self_order_promo_image) : "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&q=80&w=600"} alt="Promo" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55 }} />
              {/* Overlay Content */}
              <div style={{ position: 'absolute', inset: 0, padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 100%)' }}>
                <span className="pp" style={{
                  alignSelf: 'flex-start', background: '#FFC700', color: '#5C4000',
                  fontSize: 10, fontWeight: 900, padding: '4px 10px', borderRadius: '8px',
                  letterSpacing: 0.5
                }}>
                  PROMO HARI INI
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <h4 className="pp" style={{ margin: 0, fontSize: 16, fontWeight: 900, color: '#fff', maxWidth: '80%', lineHeight: 1.3 }}>
                    {promoTxt}
                  </h4>
                  <button onClick={() => setPromoDismissed(true)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', width: 24, height: 24, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifycontent: 'center', fontSize: 11 }}>✕</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Food Grid (2 Columns) */}
        <div style={{ padding: '0 16px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {filtered.map(p => {
              const q = getItemQty(p.id);

              return (
                <div key={p.id} style={{
                  background: '#fff', borderRadius: '24px', border: '1px solid #F5ECE5',
                  overflow: 'hidden', padding: 12, position: 'relative', cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(42,28,21,0.02)'
                }} onClick={() => openProductModal(p)}>
                  {/* Image container */}
                  <div style={{
                    width: '100%', height: 110, borderRadius: '18px', overflow: 'hidden',
                    background: '#FDFBF9', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', marginBottom: 10
                  }}>
                    {p.image ? (
                      <img src={imgUrl(p.image)} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: 32 }}>🍽️</span>
                    )}
                  </div>
                  {/* Name */}
                  <p className="pp" style={{
                    margin: '0 0 8px', fontSize: 13, fontWeight: 800,
                    color: '#2A1C15', lineHeight: 1.3, display: '-webkit-box',
                    WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                  }}>{p.name}</p>
                  {/* Bottom Price & Button */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <span className="pp" style={{ fontSize: 13, fontWeight: 900, color: pc }}>{fmt(p.sell_price)}</span>
                    <button onClick={e => { e.stopPropagation(); openProductModal(p); }}
                      style={{
                        width: 28, height: 28, borderRadius: '50%',
                        background: '#FFC700', border: 'none', color: '#5C4000',
                        fontSize: 15, cursor: 'pointer', display: 'flex',
                        alignItems: 'center', justifyContent: 'center', fontWeight: 900
                      }}>+</button>
                  </div>
                  {q > 0 && (
                    <div style={{
                      position: 'absolute', top: 10, right: 10, background: pc,
                      color: '#fff', borderRadius: '12px', fontSize: 9,
                      fontWeight: 900, padding: '2px 8px'
                    }}>
                      {q}x
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#A39081' }}>
              <div style={{ fontSize: 44, marginBottom: 10 }}>🍱</div>
              <p style={{ fontSize: 13, fontWeight: 700 }}>Menu tidak ditemukan</p>
            </div>
          )}
        </div>

        {/* Floating Cart Panel */}
        {cartQty > 0 && (
          <div className="up" style={{ position: 'fixed', bottom: 20, left: 16, right: 16, maxWidth: 448, margin: '0 auto', zIndex: 40 }}>
            <button onClick={() => setScreen('checkout')}
              style={{
                width: '100%', background: pc,
                border: 'none', borderRadius: '24px', padding: '16px 24px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                cursor: 'pointer', boxShadow: `0 8px 32px ${pc}40`
              }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18, color: '#fff' }}><i className="fa-solid fa-bag-shopping"></i></span>
                <span className="pp" style={{ fontSize: 14, color: '#fff', fontWeight: 800 }}>Lihat Keranjang</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{
                  background: 'rgba(255,255,255,0.25)', color: '#fff',
                  borderRadius: '12px', padding: '4px 10px', fontSize: 11, fontWeight: 800
                }}>
                  {cartQty} Item
                </span>
                <span className="pp" style={{ fontSize: 15, fontWeight: 900, color: '#fff' }}>{fmt(cartTotal)}</span>
              </div>
            </button>
          </div>
        )}
      </div>
    );
  };

  /* ── Checkout Screen ── */
  const renderCheckoutScreen = () => (
    <div style={{padding:20,minHeight:'100vh',background:'#f8fafc',fontFamily:'Inter, sans-serif'}}>
      <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:24}}>
        <button onClick={()=>setScreen('menu')} style={{width:40,height:40,borderRadius:12,background:'#fff',border:'1.5px solid #e2e8f0',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,color:'#64748b'}}>←</button>
        <h2 className="pp" style={{margin:0,fontSize:18,fontWeight:800,color:'#1e293b'}}>Detail Pesanan</h2>
      </div>
      <div style={{background:'#fff',borderRadius:16,border:'1px solid #f1f5f9',padding:16,marginBottom:14,boxShadow:'0 2px 8px rgba(0,0,0,0.04)'}}>
        <h3 style={{margin:'0 0 12px',fontSize:11,fontWeight:800,color:'#94a3b8',textTransform:'uppercase',letterSpacing:1}}>🛒 Item Pilihan</h3>
        {cart.map((item,i)=>(
          <div key={i} style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',padding:'10px 0',borderBottom:i<cart.length-1?'1px solid #f8fafc':'none'}}>
            <div style={{flex:1}}>
              <div style={{fontSize:13,fontWeight:700,color:'#1e293b'}}>{item.product_name}</div>
              {item.variant_name&&<div style={{fontSize:11,color:'#94a3b8',marginTop:2}}>Varian: {item.variant_name}</div>}
              {item.notes&&<div style={{fontSize:11,color:'#f59e0b',marginTop:2,fontStyle:'italic'}}>"{item.notes}"</div>}
              <div style={{fontSize:11,color:'#64748b',marginTop:4,fontWeight:600}}>{item.quantity}x {fmt(item.unit_price)}</div>
            </div>
            <div style={{textAlign:'right'}}>
              <div style={{fontSize:13,fontWeight:800,color:'#1e293b'}}>{fmt(item.unit_price*item.quantity)}</div>
              <button onClick={()=>removeFromCart(i)} style={{background:'none',border:'none',color:'#ef4444',fontSize:11,fontWeight:700,cursor:'pointer',marginTop:4,padding:0}}>Hapus</button>
            </div>
          </div>
        ))}
      </div>
      <div style={{background:'#fff',borderRadius:16,border:'1px solid #f1f5f9',padding:16,marginBottom:14,boxShadow:'0 2px 8px rgba(0,0,0,0.04)'}}>
        <h3 style={{margin:'0 0 10px',fontSize:11,fontWeight:800,color:'#94a3b8',textTransform:'uppercase',letterSpacing:1}}>👤 Nama Pemesan</h3>
        <input type="text" value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="Masukkan nama Anda..." style={{width:'100%',padding:'12px 14px',border:`1.5px solid ${customerName?pc:'#e2e8f0'}`,borderRadius:12,fontSize:14,color:'#1e293b',outline:'none',fontFamily:'Inter',transition:'border-color .2s'}}/>
      </div>
      <div style={{background:`${pc}10`,border:`1px solid ${pc}30`,borderRadius:14,padding:'12px 16px',marginBottom:20}}>
        <p style={{margin:0,fontSize:12,color:pc,fontWeight:600,lineHeight:1.5}}>ℹ️ Selesaikan pembayaran langsung di meja kasir setelah pesanan siap.</p>
      </div>
      <div style={{background:'#fff',borderRadius:16,border:'1px solid #f1f5f9',padding:16,boxShadow:'0 4px 16px rgba(0,0,0,0.08)'}}>
        <div style={{display:'flex',justifyContent:'space-between',marginBottom:8}}><span style={{fontSize:13,color:'#64748b'}}>Subtotal</span><span style={{fontSize:13,fontWeight:700}}>{fmt(cartTotal)}</span></div>
        <div style={{display:'flex',justifyContent:'space-between',borderTop:'1px solid #f1f5f9',paddingTop:12,marginBottom:16}}>
          <span style={{fontSize:15,fontWeight:800,color:'#1e293b'}}>Total Pembayaran</span>
          <span className="pp" style={{fontSize:18,fontWeight:900,color:pc}}>{fmt(cartTotal)}</span>
        </div>
        <button onClick={submitOrder} disabled={!customerName.trim()||submitting} className="pp"
          style={{width:'100%',background:!customerName.trim()||submitting?'#94a3b8':pc,color:'#fff',border:'none',borderRadius:14,padding:'16px 0',fontSize:15,fontWeight:800,cursor:!customerName.trim()||submitting?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:8,transition:'background .2s'}}>
          {submitting&&<span style={{width:16,height:16,border:'2.5px solid rgba(255,255,255,0.4)',borderTopColor:'#fff',borderRadius:'50%',animation:'spin .8s linear infinite',display:'inline-block'}}/>}
          Kirim Pesanan Sekarang
        </button>
      </div>
    </div>
  );

  /* ── Success Screen ── */
  const renderSuccessScreen = () => (
    <div style={{padding:24,minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:'#f8fafc'}}>
      <div className="fi" style={{width:'100%',maxWidth:380,display:'flex',flexDirection:'column',alignItems:'center',gap:16}}>
        <div style={{width:80,height:80,borderRadius:'50%',background:'#ecfdf5',border:'3px solid #a7f3d0',display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
          {tableInfo.tenant_logo?<img src={tableInfo.tenant_logo} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:<span style={{fontSize:36}}>✅</span>}
        </div>
        <div style={{textAlign:'center'}}>
          <h2 className="pp" style={{margin:'0 0 4px',fontSize:24,fontWeight:900,color:'#1e293b'}}>Pesanan Terkirim!</h2>
          <p style={{margin:0,fontSize:12,color:'#64748b'}}>Tunjukkan QR atau nomor antrean ke kasir</p>
        </div>

        {/* Tab selector if multiple orders in history */}
        {orderHistory.length > 1 && (
          <div style={{ width: '100%', background: '#fff', borderRadius: 16, padding: 8, border: '1px solid #f1f5f9', display: 'flex', gap: 6, overflowX: 'auto' }}>
            {orderHistory.map((h, index) => {
              const active = orderResult.transaction_code === h.transaction_code;
              return (
                <button key={h.transaction_code} onClick={() => setOrderResult(h)}
                  style={{
                    padding: '8px 12px', borderRadius: 10, border: 'none',
                    background: active ? pc : '#f8fafc',
                    color: active ? '#fff' : '#64748b',
                    fontSize: 11, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap'
                  }}>
                  Pesanan #{index + 1} ({h.queue_number})
                </button>
              );
            })}
          </div>
        )}

        <div style={{width:'100%',background:'#fff',borderRadius:24,padding:24,border:'1px solid #f1f5f9',boxShadow:'0 4px 24px rgba(0,0,0,0.06)'}}>
          <div style={{textAlign:'center',marginBottom:16}}>
            <span style={{fontSize:11,color:'#94a3b8',fontWeight:800,textTransform:'uppercase',letterSpacing:1}}>Nomor Antrean Anda</span>
            <div className="pp" style={{fontSize:60,fontWeight:900,color:pc,lineHeight:1.1}}>#{orderResult.queue_number}</div>
          </div>
          <div style={{borderTop:'2px dashed #f1f5f9',margin:'16px 0'}}/>
          <div style={{display:'flex',justifyContent:'center',marginBottom:12}}>
            <div style={{padding:10,background:'#f8fafc',borderRadius:16,border:'1px solid #f1f5f9'}}>
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${orderResult.transaction_code}`} alt="QR" style={{width:140,height:140,display:'block'}}/>
            </div>
          </div>
          <p style={{textAlign:'center',fontSize:11,color:'#94a3b8',fontWeight:700,textTransform:'uppercase',letterSpacing:.5,margin:'0 0 16px'}}>Tunjukkan QR ini ke Kasir</p>
          <div style={{borderTop:'2px dashed #f1f5f9',margin:'0 0 16px'}}/>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
            {[['Kode Transaksi',orderResult.transaction_code],['Meja',orderResult.table_name],['Metode Bayar','Bayar di Kasir'],['Total Bill',fmt(orderResult.total)]].map(([l,v])=>(
              <div key={l}><span style={{display:'block',fontSize:10,color:'#94a3b8',fontWeight:700,textTransform:'uppercase'}}>{l}</span><span style={{fontSize:13,fontWeight:800,color:'#1e293b'}}>{v}</span></div>
            ))}
          </div>
        </div>
        <div style={{background:'#f0fdf4',border:'1px solid #bbf7d0',borderRadius:12,padding:'10px 14px',width:'100%'}}>
          <p style={{margin:0,fontSize:11,color:'#166534',fontWeight:600}}>🛡️ Semua QR pesanan tersimpan di perangkat Anda. Anda dapat memesan makanan tambahan tanpa kehilangan QR pesanan sebelumnya.</p>
        </div>
        
        <div style={{ display: 'flex', gap: 12, width: '100%' }}>
          <button onClick={resetOrder} className="pp" style={{ flex: 1, background: pc, border: 'none', borderRadius: 12, padding: '12px 0', fontSize: 13, fontWeight: 700, color: '#fff', cursor: 'pointer', textAlign: 'center' }}>
            Pesan Tambahan
          </button>
          <button onClick={() => {
            if (window.confirm('Bersihkan seluruh riwayat pesanan Anda di meja ini?')) {
              setOrderHistory([]);
              setOrderResult({});
              setScreen('menu');
              setShowWelcome(true);
              if (HIST_KEY) localStorage.removeItem(HIST_KEY);
            }
          }} style={{ background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: 12, padding: '12px 16px', fontSize: 13, fontWeight: 700, color: '#ef4444', cursor: 'pointer' }}>
            Reset
          </button>
        </div>
      </div>
    </div>
  );

  /* ── Variant Modal ── */
  const renderModal = () => {
    if (!activeProduct) return null;
    return (
      <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.65)',zIndex:50,display:'flex',alignItems:'flex-end',justifyContent:'center'}} onClick={e=>{ if(e.target===e.currentTarget) closeProductModal(); }}>
        <div style={{background:'#fff',maxWidth:480,width:'100%',borderRadius:'24px 24px 0 0',padding:'20px 20px 32px',maxHeight:'90vh',overflowY:'auto'}}>
          {activeProduct.image && <div style={{width:'100%',height:170,borderRadius:16,overflow:'hidden',marginBottom:16,background:'#f1f5f9'}}><img src={imgUrl(activeProduct.image)} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/></div>}
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:16}}>
            <div>
              <h3 className="pp" style={{margin:'0 0 2px',fontSize:18,fontWeight:800,color:'#1e293b'}}>{activeProduct.name}</h3>
              <span style={{color:pc,fontWeight:800,fontSize:16}}>{fmt(activeProduct.sell_price)}</span>
              {activeProduct.description && <p style={{margin:'6px 0 0',fontSize:12,color:'#64748b',lineHeight:1.5}}>{activeProduct.description}</p>}
            </div>
            <button onClick={closeProductModal} style={{width:34,height:34,borderRadius:'50%',background:'#f1f5f9',border:'none',cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>✕</button>
          </div>
          {activeProduct.variants?.length > 0 && (
            <div style={{marginBottom:16}}>
              <span style={{fontSize:11,fontWeight:800,color:'#94a3b8',textTransform:'uppercase',letterSpacing:1}}>Pilih Varian</span>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginTop:8}}>
                {activeProduct.variants.map(v=>(
                  <button key={v.id} onClick={()=>setSelectedVariant(v)} style={{border:`2px solid ${selectedVariant?.id===v.id?pc:'#e2e8f0'}`,background:selectedVariant?.id===v.id?`${pc}12`:'#f8fafc',borderRadius:12,padding:'10px 12px',textAlign:'left',cursor:'pointer',transition:'all .2s'}}>
                    <span style={{fontSize:13,fontWeight:700,color:selectedVariant?.id===v.id?pc:'#374151'}}>{v.value}</span>
                    {Number(v.additional_price)>0&&<span style={{display:'block',fontSize:11,color:'#94a3b8',marginTop:2}}>+{fmt(v.additional_price)}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div style={{marginBottom:16}}>
            <span style={{fontSize:11,fontWeight:800,color:'#94a3b8',textTransform:'uppercase',letterSpacing:1}}>Jumlah</span>
            <div style={{display:'flex',alignItems:'center',gap:14,marginTop:8}}>
              <button onClick={()=>setModalQty(q=>Math.max(1,q-1))} style={{width:40,height:40,borderRadius:12,background:'#f1f5f9',border:'none',cursor:'pointer',fontSize:20,fontWeight:700,color:'#475569',display:'flex',alignItems:'center',justifyContent:'center'}}>−</button>
              <span style={{fontSize:20,fontWeight:800,minWidth:32,textAlign:'center'}}>{modalQty}</span>
              <button onClick={()=>setModalQty(q=>q+1)} style={{width:40,height:40,borderRadius:12,background:pc,border:'none',cursor:'pointer',fontSize:20,fontWeight:700,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center'}}>+</button>
            </div>
          </div>
          <div style={{marginBottom:20}}>
            <span style={{fontSize:11,fontWeight:800,color:'#94a3b8',textTransform:'uppercase',letterSpacing:1}}>Catatan (opsional)</span>
            <input value={modalNotes} onChange={e=>setModalNotes(e.target.value)} placeholder="Contoh: tidak pakai bawang, sambal dipisah..." style={{width:'100%',marginTop:8,padding:'11px 14px',border:'1.5px solid #e2e8f0',borderRadius:12,fontSize:13,color:'#1e293b',outline:'none',fontFamily:'Inter'}}/>
          </div>
          <button onClick={addToCart} className="pp" style={{width:'100%',background:pc,color:'#fff',border:'none',borderRadius:14,padding:'15px 0',fontSize:14,fontWeight:800,cursor:'pointer'}}>
            Tambah ke Pesanan — {fmt(modalPrice)}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div style={{maxWidth:480,margin:'0 auto',minHeight:'100vh',position:'relative'}}>
      <style>{css}</style>
      {loading&&(
        <div style={{position:'fixed',inset:0,background:'rgba(255,255,255,0.97)',zIndex:9999,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
          <div style={{width:44,height:44,border:'4px solid #f1f5f9',borderTopColor:pc,borderRadius:'50%',animation:'spin 1s linear infinite',marginBottom:14}}/>
          <p style={{color:'#64748b',fontWeight:700,fontSize:13}}>Menyiapkan Menu...</p>
        </div>
      )}
      {!loading&&(
        <>
          {screen==='menu' && showWelcome && renderWelcomeScreen()}
          {screen==='menu' && !showWelcome && renderMenuScreen()}
          {screen==='checkout'&& renderCheckoutScreen()}
          {screen==='success'&& renderSuccessScreen()}
        </>
      )}
      {renderModal()}
    </div>
  );
}
