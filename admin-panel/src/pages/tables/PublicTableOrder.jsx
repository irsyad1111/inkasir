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

  const LS_KEY = token ? `qrorder_result_${token}` : null;

  useEffect(() => {
    if (!LS_KEY) return;
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.transaction_code) { setOrderResult(parsed); setScreen('success'); }
      }
    } catch (e) {}
  }, [LS_KEY]);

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
      if (LS_KEY && result.transaction_code) localStorage.setItem(LS_KEY, JSON.stringify(result));
      setScreen('success'); setCart([]);
    } catch (err) { alert(err.response?.data?.message || 'Gagal mengirim pesanan.'); }
    finally { setSubmitting(false); }
  };

  const resetOrder = () => { setCustomerName(''); setOrderResult({}); setScreen('menu'); if (LS_KEY) localStorage.removeItem(LS_KEY); };
  const fmt = (v) => 'Rp ' + Math.round(Number(v || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const imgUrl = (p) => { if (!p) return ''; if (p.startsWith('http')) return p; return `https://backend.inkasir.com/storage/${p}`; };

  const cartQty = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const modalPrice = activeProduct ? (Number(activeProduct.sell_price) + (selectedVariant ? Number(selectedVariant.additional_price) : 0)) * modalQty : 0;

  const filtered = products.filter(p => {
    const mc = activeCategory === null || p.category_id === activeCategory;
    const ms = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return mc && ms;
  });

  const pc = tableInfo?.settings?.self_order_primary_color || '#f06209';
  const hc = tableInfo?.settings?.self_order_header_color || '';
  const tpl = tableInfo?.settings?.self_order_template || 'modern';
  const promoOn = tableInfo?.settings?.self_order_promo_enabled ?? false;
  const promoTxt = tableInfo?.settings?.self_order_promo_text || '';
  const popular = [...products].sort((a,b)=>(b.image?1:0)-(a.image?1:0)).slice(0,6);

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

  /* ── Promo Banner ── */
  const PromoBanner = () => {
    if (!promoOn || !promoTxt || promoDismissed) return null;
    return (
      <div style={{background:`linear-gradient(90deg,${pc}ee,${pc})`,padding:'8px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,position:'relative',overflow:'hidden'}}>
        <div style={{position:'absolute',right:-20,top:-20,width:70,height:70,borderRadius:'50%',background:'rgba(255,255,255,0.12)'}}/>
        <div style={{display:'flex',alignItems:'center',gap:8,flex:1}}>
          <span style={{fontSize:16}}>🔥</span>
          <p style={{margin:0,fontSize:12,fontWeight:700,color:'#fff',lineHeight:1.4}}>{promoTxt}</p>
        </div>
        <button onClick={()=>setPromoDismissed(true)} style={{background:'rgba(255,255,255,0.2)',border:'none',color:'#fff',width:22,height:22,borderRadius:'50%',cursor:'pointer',fontSize:12,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>✕</button>
      </div>
    );
  };

  /* ── Variant Modal (shared) ── */
  const Modal = () => {
    if (!activeProduct) return null;
    return (
      <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.65)',zIndex:50,display:'flex',alignItems:'flex-end',justifyContent:'center'}} onClick={e=>{ if(e.target===e.currentTarget) closeProductModal(); }}>
        <div className="up" style={{background:'#fff',maxWidth:480,width:'100%',borderRadius:'24px 24px 0 0',padding:'20px 20px 32px',maxHeight:'90vh',overflowY:'auto'}}>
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

  /* ── Success Screen ── */
  const SuccessScreen = () => (
    <div style={{padding:24,minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:'#f8fafc'}}>
      <div className="fi" style={{width:'100%',maxWidth:380,display:'flex',flexDirection:'column',alignItems:'center',gap:16}}>
        <div style={{width:80,height:80,borderRadius:'50%',background:'#ecfdf5',border:'3px solid #a7f3d0',display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
          {tableInfo.tenant_logo?<img src={tableInfo.tenant_logo} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:<span style={{fontSize:36}}>✅</span>}
        </div>
        <div style={{textAlign:'center'}}>
          <h2 className="pp" style={{margin:'0 0 4px',fontSize:24,fontWeight:900,color:'#1e293b'}}>Pesanan Terkirim!</h2>
          <p style={{margin:0,fontSize:12,color:'#64748b'}}>Tunjukkan QR atau nomor antrean ke kasir</p>
        </div>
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
          <p style={{margin:0,fontSize:11,color:'#166534',fontWeight:600}}>🛡️ QR tersimpan di perangkat Anda. Halaman bisa di-refresh & QR tetap tampil sampai Anda pesan tambahan lagi.</p>
        </div>
        <button onClick={resetOrder} style={{background:'none',border:'1.5px solid #e2e8f0',borderRadius:12,padding:'10px 24px',fontSize:13,fontWeight:700,color:'#64748b',cursor:'pointer'}}>Pesan Tambahan Lagi</button>
      </div>
    </div>
  );

  /* ── Checkout Screen ── */
  const CheckoutScreen = () => (
    <div style={{padding:20,minHeight:'100vh',background:'#f8fafc'}}>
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

  /* ══ TEMPLATE: MODERN ══ */
  const MenuModern = () => {
    // Helper to get category emoji/icon based on category name
    const getCategoryIcon = (name) => {
      const n = name.toLowerCase();
      if (n.includes('semua') || n.includes('all')) return '🍱';
      if (n.includes('ramen') || n.includes('mie') || n.includes('noodle') || n.includes('bakso')) return '🍜';
      if (n.includes('drink') || n.includes('minum') || n.includes('tea') || n.includes('coffee') || n.includes('kopi') || n.includes('jus')) return '🍹';
      if (n.includes('side') || n.includes('cemilan') || n.includes('snack') || n.includes('goreng') || n.includes('kentang')) return '🍟';
      if (n.includes('dessert') || n.includes('manis') || n.includes('cake') || n.includes('es') || n.includes('sweet')) return '🍰';
      return '🍛';
    };

    return (
      <div style={{ background: '#FFFDFB', minHeight: '100vh' }}>
        {/* Sticky Header Top */}
        <div style={{ position: 'sticky', top: 0, zIndex: 30, background: '#fff', borderBottom: '1px solid #f8f1eb', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p style={{ margin: 0, fontSize: 11, color: '#A39081', fontWeight: '500' }}>You're seated at</p>
            <h2 className="pp" style={{ margin: 0, fontSize: 19, fontWeight: '900', color: '#2A1C15' }}>Table {tableInfo.table_name || '-'}</h2>
          </div>
          <button onClick={() => setScreen('checkout')}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: pc, color: '#fff', border: 'none',
              borderRadius: '16px', padding: '10px 18px', cursor: 'pointer',
              fontWeight: 800, fontSize: 13, fontFamily: 'Poppins',
              boxShadow: `0 4px 16px ${pc}33`
            }}>
            <span style={{ fontSize: 15 }}><i className="fa-solid fa-bag-shopping"></i></span>
            <span>My Order</span>
            {cartQty > 0 && (
              <span style={{ background: '#fff', color: pc, borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 900, marginLeft: 2 }}>{cartQty}</span>
            )}
          </button>
        </div>

        {/* Hero Banner Section */}
        <div style={{ position: 'relative', height: 220, overflow: 'hidden' }}>
          {tableInfo.tenant_logo ? (
            <img src={tableInfo.tenant_logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.65)' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', background: hc || `linear-gradient(135deg, #2A1C15, ${pc}bb)` }} />
          )}
          {/* Blur Overlay at bottom of hero */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(42,28,21,0.85) 0%, rgba(0,0,0,0.15) 100%)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '24px 16px 44px' }}>
            <h1 className="pp" style={{ margin: 0, fontSize: 24, fontWeight: 900, color: '#fff', textShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>{tableInfo.tenant_name || 'Restoran'}</h1>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>📍 {tableInfo.branch_name || 'Pusat'}</p>
          </div>
        </div>

        <PromoBanner />

        {/* Overlapping Search and Filter Container */}
        <div style={{ padding: '0 16px', position: 'relative', marginTop: -26, zIndex: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {/* Search Input */}
            <div style={{ position: 'relative', flex: 1 }}>
              <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', fontSize: 15, color: '#A39081' }}><i className="fa-solid fa-magnifying-glass"></i></span>
              <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cari ramen, gyoza, minuman..."
                style={{
                  width: '100%', padding: '14px 14px 14px 44px',
                  border: 'none', borderRadius: '16px', fontSize: 13,
                  color: '#2A1C15', outline: 'none', background: '#F5ECE5',
                  fontWeight: '600', fontFamily: 'Inter',
                  boxShadow: '0 4px 16px rgba(42,28,21,0.06)'
                }} />
            </div>
            {/* Filter button */}
            <button style={{
              width: 48, height: 48, borderRadius: '16px',
              background: pc, border: 'none', color: '#fff',
              fontSize: 16, cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              boxShadow: `0 4px 16px ${pc}33`
            }}>
              <i className="fa-solid fa-sliders"></i>
            </button>
          </div>
        </div>

        {/* Category Chips horizontal row */}
        <div style={{ padding: '16px', overflowX: 'auto', display: 'flex', gap: 10, scrollbarWidth: 'none' }}>
          {[{ id: null, name: 'All' }, ...categories].map(cat => {
            const active = activeCategory === cat.id;
            return (
              <button key={cat.id || 'all'} onClick={() => setActiveCategory(cat.id)} className="pp"
                style={{
                  padding: '10px 18px', borderRadius: '24px', border: 'none',
                  cursor: 'pointer', fontWeight: 800, fontSize: 12,
                  whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 8,
                  transition: 'all 0.25s',
                  background: active ? pc : '#F7EFE9',
                  color: active ? '#fff' : '#5C4A41',
                  boxShadow: active ? `0 4px 12px ${pc}33` : 'none'
                }}>
                <span style={{
                  fontSize: 14, width: 22, height: 22,
                  borderRadius: '50%', background: active ? 'rgba(255,255,255,0.2)' : '#EADCD0',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {getCategoryIcon(cat.name)}
                </span>
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        {/* 2-Column Grid for "Popular Now" */}
        {!searchQuery && activeCategory === null && popular.length > 0 && (
          <div style={{ padding: '0 16px 20px' }}>
            <h3 className="pp" style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 900, color: '#2A1C15' }}>🔥 Popular Now</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {popular.map(p => {
                const q = getItemQty(p.id);
                return (
                  <div key={p.id} style={{ background: '#fff', borderRadius: '24px', border: '1px solid #F5ECE5', overflow: 'hidden', padding: 12, position: 'relative', cursor: 'pointer', boxShadow: '0 4px 12px rgba(42,28,21,0.02)' }} onClick={() => openProductModal(p)}>
                    {/* Circle Image container */}
                    <div style={{ width: '100%', height: 110, borderRadius: '18px', overflow: 'hidden', background: '#FDFBF9', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                      {p.image ? (
                        <img src={imgUrl(p.image)} alt={p.name} style={{ width: '105%', height: '105%', objectFit: 'contain' }} />
                      ) : (
                        <span style={{ fontSize: 32 }}>🍽️</span>
                      )}
                    </div>
                    {/* Text content */}
                    <p className="pp" style={{ margin: '0 0 4px', fontSize: 13, fontWeight: 800, color: '#2A1C15', lineHeight: 1.3 }}>{p.name}</p>
                    <p style={{ margin: '0 0 8px', fontSize: 10, color: '#A39081', fontWeight: '500' }}>🔥 Popular</p>
                    {/* Bottom row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      <span className="pp" style={{ fontSize: 13, fontWeight: 900, color: pc }}>{fmt(p.sell_price)}</span>
                      <button onClick={e => { e.stopPropagation(); openProductModal(p); }}
                        style={{
                          width: 28, height: 28, borderRadius: '8px',
                          background: pc, border: 'none', color: '#fff',
                          fontSize: 16, cursor: 'pointer', display: 'flex',
                          alignItems: 'center', justifyContent: 'center', fontWeight: 800
                        }}>+</button>
                    </div>
                    {q > 0 && (
                      <div style={{ position: 'absolute', top: 10, right: 10, background: pc, color: '#fff', borderRadius: '12px', fontSize: 9, fontWeight: 900, padding: '2px 8px' }}>
                        {q}x
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* All Items section */}
        <div style={{ padding: '0 16px 120px' }}>
          <h3 className="pp" style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900, color: '#2A1C15' }}>
            {searchQuery ? `Hasil "${searchQuery}"` : activeCategory ? categories.find(c => c.id === activeCategory)?.name : 'All Items'}
          </h3>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#A39081', background: '#fff', borderRadius: '24px', border: '1px solid #F5ECE5' }}>
              <div style={{ fontSize: 44, marginBottom: 10 }}>🍱</div>
              <p style={{ fontSize: 13, fontWeight: 700 }}>Menu tidak ditemukan</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {filtered.map(p => {
                const q = getItemQty(p.id);
                return (
                  <div key={p.id} style={{ background: '#fff', borderRadius: '20px', padding: 14, display: 'flex', gap: 14, alignItems: 'center', border: '1px solid #F5ECE5', cursor: 'pointer' }} onClick={() => openProductModal(p)}>
                    <div style={{ width: 76, height: 76, borderRadius: '16px', overflow: 'hidden', background: '#FDFBF9', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26 }}>
                      {p.image ? <img src={imgUrl(p.image)} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : '🍽️'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <h4 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 800, color: '#2A1C15' }}>{p.name}</h4>
                      {p.description && <p style={{ margin: '0 0 6px', fontSize: 11, color: '#A39081', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.description}</p>}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="pp" style={{ fontSize: 14, fontWeight: 900, color: pc }}>{fmt(p.sell_price)}</span>
                        {q > 0 ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button onClick={e => { e.stopPropagation(); decreaseQty(p.id); }} style={{ width: 28, height: 28, borderRadius: '8px', background: '#F5ECE5', border: 'none', cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>−</button>
                            <span style={{ fontWeight: 800, fontSize: 13, color: '#2A1C15' }}>{q}</span>
                            <button onClick={e => { e.stopPropagation(); openProductModal(p); }} style={{ width: 28, height: 28, borderRadius: '8px', background: pc, border: 'none', cursor: 'pointer', color: '#fff', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>+</button>
                          </div>
                        ) : (
                          <button onClick={e => { e.stopPropagation(); openProductModal(p); }} style={{ padding: '6px 14px', background: pc, border: 'none', borderRadius: '10px', color: '#fff', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>+ Tambah</button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Floating Cart Panel */}
        {cartQty > 0 && (
          <div className="up" style={{ position: 'fixed', bottom: 20, left: 16, right: 16, maxWidth: 448, margin: '0 auto', zIndex: 40 }}>
            <button onClick={() => setScreen('checkout')}
              style={{
                width: '100%', background: `linear-gradient(135deg, ${pc}, ${pc}dd)`,
                border: 'none', borderRadius: '18px', padding: '16px 20px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                cursor: 'pointer', boxShadow: `0 8px 32px ${pc}40`
              }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ background: '#fff', color: pc, width: 34, height: 34, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 900 }}>🛒</div>
                <div style={{ textAlign: 'left' }}>
                  <span style={{ display: 'block', fontSize: 9, color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>TOTAL ESTIMASI • {cartQty} ITEM</span>
                  <span className="pp" style={{ fontSize: 16, fontWeight: 900, color: '#fff' }}>{fmt(cartTotal)}</span>
                </div>
              </div>
              <span className="pp" style={{ color: '#fff', fontSize: 12, fontWeight: 800 }}>Lanjut Pesan →</span>
            </button>
          </div>
        )}
      </div>
    );
  };
  /* ══ TEMPLATE: CLASSIC ══ */
  const MenuClassic = () => (
    <div style={{background:'#f8fafc',minHeight:'100vh'}}>
      <div style={{padding:'16px 16px 16px',background:hc||'linear-gradient(to right,#0f172a,#1e293b)',borderRadius:'0 0 28px 28px'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:14}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            {tableInfo.tenant_logo&&<img src={tableInfo.tenant_logo} alt="" style={{width:46,height:46,borderRadius:12,objectFit:'cover',border:'2px solid rgba(255,255,255,0.2)',background:'#fff',padding:1}}/>}
            <div>
              <span style={{display:'inline-block',background:pc,color:'#fff',fontSize:9,fontWeight:800,padding:'3px 10px',borderRadius:20,textTransform:'uppercase',letterSpacing:1,marginBottom:4}}>QR ORDER</span>
              <h1 className="pp" style={{margin:0,fontSize:15,fontWeight:900,color:'#fff'}}>{tableInfo.tenant_name||'Restoran'}</h1>
              <p style={{margin:'2px 0 0',fontSize:10,color:'rgba(255,255,255,0.6)'}}>📍 {tableInfo.branch_name||'Pusat'}</p>
            </div>
          </div>
          <div style={{background:'rgba(255,255,255,0.1)',backdropFilter:'blur(8px)',padding:'8px 14px',borderRadius:14,textAlign:'center',border:'1px solid rgba(255,255,255,0.15)'}}>
            <span style={{display:'block',fontSize:9,color:'rgba(255,255,255,0.6)',fontWeight:800,textTransform:'uppercase'}}>NO. MEJA</span>
            <span className="pp" style={{fontSize:18,fontWeight:900,color:pc}}>{tableInfo.table_name||'-'}</span>
          </div>
        </div>
        <div style={{position:'relative'}}>
          <span style={{position:'absolute',left:14,top:'50%',transform:'translateY(-50%)',fontSize:14,color:'rgba(255,255,255,0.45)'}}>🔍</span>
          <input type="text" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="Cari makanan, minuman, cemilan..." style={{width:'100%',background:'rgba(255,255,255,0.12)',border:'1px solid rgba(255,255,255,0.15)',borderRadius:14,padding:'11px 14px 11px 40px',fontSize:13,color:'#fff',outline:'none',fontFamily:'Inter'}}/>
        </div>
      </div>
      <PromoBanner/>
      <div style={{padding:'12px 16px',background:'#fff',borderBottom:'1px solid #f1f5f9',overflowX:'auto',display:'flex',gap:8,scrollbarWidth:'none',boxShadow:'0 2px 8px rgba(0,0,0,0.04)'}}>
        {[{id:null,name:'Semua'},...categories].map(cat=>(
          <button key={cat.id||'all'} onClick={()=>setActiveCategory(cat.id)} className="pp"
            style={{padding:'7px 16px',borderRadius:20,border:'none',cursor:'pointer',fontWeight:700,fontSize:12,whiteSpace:'nowrap',background:activeCategory===cat.id?pc:'#f1f5f9',color:activeCategory===cat.id?'#fff':'#64748b',transition:'all .2s'}}>
            {cat.name}
          </button>
        ))}
      </div>
      <div style={{padding:'14px 16px 120px'}}>
        {filtered.length===0?<div style={{textAlign:'center',padding:'40px 0',color:'#94a3b8'}}><div style={{fontSize:48,marginBottom:12}}>🍽️</div><p>Menu tidak ditemukan</p></div>
        :<div style={{display:'flex',flexDirection:'column',gap:10}}>
          {filtered.map(p=>{
            const q=getItemQty(p.id);
            return(
              <div key={p.id} style={{background:'#fff',borderRadius:16,padding:12,display:'flex',gap:12,boxShadow:'0 1px 6px rgba(0,0,0,0.06)'}}>
                <div style={{width:90,height:90,borderRadius:14,overflow:'hidden',background:`${pc}10`,flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:32}}>
                  {p.image?<img src={imgUrl(p.image)} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>:'🍽️'}
                </div>
                <div style={{flex:1,display:'flex',flexDirection:'column',justifyContent:'space-between'}}>
                  <div>
                    <h4 style={{margin:'0 0 3px',fontSize:13,fontWeight:700,color:'#1e293b'}}>{p.name}</h4>
                    {p.description&&<p style={{margin:0,fontSize:11,color:'#94a3b8',lineHeight:1.4,display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{p.description}</p>}
                  </div>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:8}}>
                    <span className="pp" style={{fontSize:14,fontWeight:900,color:'#1e293b'}}>{fmt(p.sell_price)}</span>
                    {q>0?(
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <button onClick={()=>decreaseQty(p.id)} style={{width:30,height:30,borderRadius:8,background:'#f1f5f9',border:'none',cursor:'pointer',fontSize:18,display:'flex',alignItems:'center',justifyContent:'center'}}>−</button>
                        <span style={{fontWeight:800}}>{q}</span>
                        <button onClick={()=>openProductModal(p)} style={{width:30,height:30,borderRadius:8,background:pc,border:'none',cursor:'pointer',color:'#fff',fontSize:18,display:'flex',alignItems:'center',justifyContent:'center'}}>+</button>
                      </div>
                    ):(
                      <button onClick={()=>openProductModal(p)} style={{background:`${pc}15`,color:pc,border:'none',padding:'6px 14px',borderRadius:10,fontSize:12,fontWeight:700,cursor:'pointer'}}>Tambah</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>}
      </div>
      {cartQty>0&&(
        <div className="up" style={{position:'fixed',bottom:16,left:16,right:16,maxWidth:448,margin:'0 auto',zIndex:40}}>
          <button onClick={()=>setScreen('checkout')} style={{width:'100%',background:'linear-gradient(to right,#1e293b,#2A1C15)',border:'none',borderRadius:18,padding:'14px 18px',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',boxShadow:'0 8px 24px rgba(0,0,0,0.25)'}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}>
              <div style={{background:pc,color:'#fff',width:34,height:34,borderRadius:10,display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,fontWeight:900}}>{cartQty}</div>
              <div>
                <span style={{display:'block',fontSize:9,color:'rgba(255,255,255,0.5)',fontWeight:700,textTransform:'uppercase'}}>Total Estimasi</span>
                <span className="pp" style={{fontSize:15,fontWeight:900,color:'#fff'}}>{fmt(cartTotal)}</span>
              </div>
            </div>
            <span style={{color:'#fff',fontSize:12,fontWeight:800}}>Lanjut Pesan →</span>
          </button>
        </div>
      )}
    </div>
  );

  /* ══ TEMPLATE: DARK ══ */
  const MenuDark = () => (
    <div style={{background:'#0f172a',minHeight:'100vh',color:'#fff'}}>
      <div style={{padding:'16px',background:'rgba(255,255,255,0.05)',backdropFilter:'blur(20px)',borderBottom:'1px solid rgba(255,255,255,0.08)',display:'flex',justifyContent:'space-between',alignItems:'center',position:'sticky',top:0,zIndex:30}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          {tableInfo.tenant_logo&&<img src={tableInfo.tenant_logo} alt="" style={{width:40,height:40,borderRadius:10,objectFit:'cover',border:`2px solid ${pc}50`}}/>}
          <div>
            <h1 className="pp" style={{margin:0,fontSize:15,fontWeight:800,color:'#fff'}}>{tableInfo.tenant_name||'Restoran'}</h1>
            <span style={{fontSize:10,color:pc,fontWeight:700}}>Meja {tableInfo.table_name||'-'}</span>
          </div>
        </div>
        {cartQty>0&&(
          <button onClick={()=>setScreen('checkout')} style={{background:pc,border:'none',borderRadius:12,padding:'8px 14px',color:'#fff',fontWeight:700,fontSize:12,cursor:'pointer',display:'flex',alignItems:'center',gap:6}}>
            🛒 <span>{cartQty} Item</span>
          </button>
        )}
      </div>
      <PromoBanner/>
      <div style={{padding:'14px 16px'}}>
        <div style={{position:'relative'}}>
          <span style={{position:'absolute',left:14,top:'50%',transform:'translateY(-50%)',fontSize:14,color:'rgba(255,255,255,0.3)'}}>🔍</span>
          <input type="text" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="Cari menu..." style={{width:'100%',background:'rgba(255,255,255,0.07)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:14,padding:'12px 14px 12px 42px',fontSize:13,color:'#fff',outline:'none',fontFamily:'Inter'}}/>
        </div>
      </div>
      <div style={{paddingLeft:16,paddingRight:16,marginBottom:14,overflowX:'auto',display:'flex',gap:8,scrollbarWidth:'none'}}>
        {[{id:null,name:'Semua'},...categories].map(cat=>(
          <button key={cat.id||'all'} onClick={()=>setActiveCategory(cat.id)} className="pp"
            style={{padding:'7px 16px',borderRadius:20,border:`1px solid ${activeCategory===cat.id?pc:'rgba(255,255,255,0.12)'}`,cursor:'pointer',fontWeight:700,fontSize:12,whiteSpace:'nowrap',background:activeCategory===cat.id?pc:'rgba(255,255,255,0.06)',color:activeCategory===cat.id?'#fff':'rgba(255,255,255,0.6)',transition:'all .2s'}}>
            {cat.name}
          </button>
        ))}
      </div>
      <div style={{padding:'0 16px 120px',display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
        {filtered.map(p=>{
          const q=getItemQty(p.id);
          return(
            <div key={p.id} style={{background:'rgba(255,255,255,0.06)',backdropFilter:'blur(10px)',borderRadius:18,overflow:'hidden',border:`1px solid ${q>0?pc+'60':'rgba(255,255,255,0.08)'}`,cursor:'pointer',transition:'all .2s'}} onClick={()=>openProductModal(p)}>
              <div style={{width:'100%',height:110,background:'rgba(255,255,255,0.04)',position:'relative',overflow:'hidden'}}>
                {p.image?<img src={imgUrl(p.image)} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>
                :<div style={{width:'100%',height:'100%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:36,color:'rgba(255,255,255,0.2)'}}>🍽️</div>}
                {q>0&&<div style={{position:'absolute',top:8,right:8,background:pc,color:'#fff',width:22,height:22,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:900}}>{q}</div>}
              </div>
              <div style={{padding:'10px 12px 12px'}}>
                <p style={{margin:'0 0 6px',fontSize:12,fontWeight:700,color:'#fff',lineHeight:1.3}}>{p.name}</p>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span className="pp" style={{fontSize:13,fontWeight:800,color:pc}}>{fmt(p.sell_price)}</span>
                  <button onClick={e=>{e.stopPropagation();openProductModal(p);}} style={{width:26,height:26,borderRadius:8,background:pc,border:'none',color:'#fff',fontSize:16,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700}}>+</button>
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length===0&&<div style={{gridColumn:'1/-1',textAlign:'center',padding:'40px 0',color:'rgba(255,255,255,0.3)'}}><div style={{fontSize:48,marginBottom:12}}>🍽️</div><p>Menu tidak ditemukan</p></div>}
      </div>
      {cartQty>0&&(
        <div className="up" style={{position:'fixed',bottom:16,left:16,right:16,maxWidth:448,margin:'0 auto',zIndex:40}}>
          <button onClick={()=>setScreen('checkout')} style={{width:'100%',background:`linear-gradient(135deg,${pc},${pc}cc)`,border:'none',borderRadius:18,padding:'16px 20px',display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',boxShadow:`0 8px 32px ${pc}60`}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}>
              <div style={{background:'rgba(255,255,255,0.2)',width:36,height:36,borderRadius:10,display:'flex',alignItems:'center',justifyContent:'center',fontSize:16}}>🛒</div>
              <div>
                <span style={{display:'block',fontSize:9,color:'rgba(255,255,255,0.7)',fontWeight:700}}>TOTAL • {cartQty} ITEM</span>
                <span className="pp" style={{fontSize:16,fontWeight:900,color:'#fff'}}>{fmt(cartTotal)}</span>
              </div>
            </div>
            <span className="pp" style={{color:'#fff',fontSize:13,fontWeight:800}}>Pesan →</span>
          </button>
        </div>
      )}
    </div>
  );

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
          {screen==='menu'&&tpl==='modern'&&<MenuModern/>}
          {screen==='menu'&&tpl==='classic'&&<MenuClassic/>}
          {screen==='menu'&&tpl==='dark'&&<MenuDark/>}
          {screen==='checkout'&&<CheckoutScreen/>}
          {screen==='success'&&<SuccessScreen/>}
        </>
      )}
      <Modal/>
    </div>
  );
}
