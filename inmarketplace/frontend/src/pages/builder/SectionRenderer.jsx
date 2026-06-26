import React from 'react';
import { ShoppingCart, Star, MapPin, Phone, Clock, ChevronRight, Zap, Shield, Truck, HeartHandshake, MessageCircle, Settings, Search, Plus, Minus, ShoppingBag, X } from 'lucide-react';

// ─── HELPER COMPONENTS TO AVOID REACT HOOKS IN CONDITIONALS ──────────────────
const ProductDetailViewSection = ({
  section,
  theme,
  products,
  categories,
  previewMode,
  activeProduct,
  selectedVariant,
  setSelectedVariant,
  quantity,
  setQuantity,
  onAddToCart,
  t,
  radius,
  fontSize,
  shadow,
  surfaceBg,
  mutedText,
  borderColor,
  formatRupiah,
  scaleDown
}) => {
  const prod = activeProduct || (products && products.length > 0 ? products[0] : null) || {
    id: 'demo-1',
    name: 'Smartwatch Series Premium X',
    sell_price: 2499000,
    description: 'Ini adalah deskripsi produk demo premium. Dilengkapi dengan layar AMOLED definisi tinggi, monitor detak jantung 24 jam, pelacakan olahraga multi-mode, dan masa pakai baterai hingga 14 hari. Desain tangguh dan elegan cocok untuk segala aktivitas.',
    variants: [
      { id: 'v1', name: 'Warna', value: 'Obsidian Black', price: 2499000 },
      { id: 'v2', name: 'Warna', value: 'Titanium Silver', price: 2649000 },
      { id: 'v3', name: 'Warna', value: 'Rose Gold', price: 2499000 },
    ],
    track_stock: true,
    stock: 12,
    category: { name: 'Smart Wearables' },
    image: ''
  };

  const [localVariant, setLocalVariant] = React.useState(
    prod.variants && prod.variants.length > 0 ? prod.variants[0] : null
  );
  const [localQty, setLocalQty] = React.useState(1);

  React.useEffect(() => {
    if (prod && prod.variants && prod.variants.length > 0) {
      setLocalVariant(prod.variants[0]);
    } else {
      setLocalVariant(null);
    }
    setLocalQty(1);
  }, [prod.id]);

  const activeVar = previewMode ? localVariant : (selectedVariant || localVariant);
  const activeQty = previewMode ? localQty : (quantity || localQty);
  const setActiveVar = previewMode ? setLocalVariant : (setSelectedVariant || setLocalVariant);
  const setActiveQty = previewMode ? setLocalQty : (setQuantity || setLocalQty);

  const price = activeVar ? (activeVar.price || prod.sell_price) : prod.sell_price;
  const isHTML = /<[a-z][\s\S]*>/i.test(prod.description || '');

  const handleAddToCartClick = () => {
    if (previewMode) return;
    if (onAddToCart) {
      onAddToCart(prod, activeVar, activeQty);
    }
  };

  const imageUrl = prod.image
    ? (prod.image.startsWith('http') ? prod.image : `http://localhost:8000/storage/${prod.image}`)
    : 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600';

  return (
    <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '40px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif', color: t.text_color }}>
      <div style={{ display: 'grid', gridTemplateColumns: scaleDown ? '1fr' : 'repeat(12, 1fr)', gap: scaleDown ? '16px' : '32px', alignItems: 'start' }}>
        {/* Left Column: Image */}
        <div style={{ gridColumn: scaleDown ? 'span 1' : 'span 5' }}>
          <div style={{
            aspectRatio: '1',
            backgroundColor: surfaceBg,
            border: `1px solid ${borderColor}`,
            borderRadius: radius,
            overflow: 'hidden',
            position: 'relative',
            boxShadow: shadow,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px',
          }}>
            <img src={imageUrl} alt={prod.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }} />
            {prod.track_stock && prod.stock <= 0 && (
              <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ backgroundColor: '#ef4444', color: '#fff', fontWeight: 800, padding: '6px 16px', borderRadius: '8px', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Stok Habis</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Info & Buy Actions */}
        <div style={{ gridColumn: scaleDown ? 'span 1' : 'span 7', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: t.primary_color, backgroundColor: t.primary_color + '15', padding: '3px 8px', borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {prod.category?.name || 'Katalog'}
            </span>
            <h1 style={{ fontSize: scaleDown ? '1.15rem' : '1.8rem', fontWeight: 800, margin: '8px 0 4px', lineHeight: 1.2 }}>
              {prod.name}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.72rem', color: mutedText }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '2px', color: '#f59e0b' }}><Star size={12} fill="#f59e0b" stroke="none" /> 4.9</span>
              <span>|</span>
              <span>Terjual 100+</span>
            </div>
          </div>

          <div style={{ borderTop: `1px solid ${borderColor}`, borderBottom: `1px solid ${borderColor}`, padding: '12px 0' }}>
            <span style={{ fontSize: '0.65rem', color: mutedText, display: 'block', marginBottom: '2px' }}>Harga</span>
            <span style={{ fontSize: scaleDown ? '1.3rem' : '1.8rem', fontWeight: 800, color: t.primary_color }}>
              {formatRupiah(price)}
            </span>
          </div>

          {/* Variants */}
          {prod.variants && prod.variants.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700 }}>Pilih Variasi:</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {prod.variants.map(v => (
                  <button
                    key={v.id}
                    onClick={() => setActiveVar(v)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: `1px solid ${activeVar?.id === v.id ? t.primary_color : borderColor}`,
                      backgroundColor: activeVar?.id === v.id ? t.primary_color + '15' : surfaceBg,
                      color: activeVar?.id === v.id ? t.primary_color : t.text_color,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                  >
                    {v.name} {v.value}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700 }}>Deskripsi Produk:</p>
            <div style={{ fontSize: '0.75rem', color: mutedText, lineHeight: 1.6 }}>
              {prod.description ? (
                isHTML ? (
                  <div dangerouslySetInnerHTML={{ __html: prod.description }} />
                ) : (
                  <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{prod.description}</p>
                )
              ) : (
                <p style={{ margin: 0, fontStyle: 'italic' }}>Tidak ada deskripsi produk.</p>
              )}
            </div>
          </div>

          {/* Checkout Form Card */}
          <div style={{
            backgroundColor: surfaceBg,
            border: `1px solid ${borderColor}`,
            borderRadius: radius,
            padding: '14px',
            boxShadow: shadow,
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            marginTop: '8px',
          }}>
            <h3 style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700 }}>Atur Jumlah & Subtotal</h3>
            
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${borderColor}`, borderRadius: '8px', overflow: 'hidden' }}>
                <button
                  onClick={() => setActiveQty(prev => Math.max(1, prev - 1))}
                  style={{ padding: '6px 10px', backgroundColor: 'transparent', border: 'none', borderRight: `1px solid ${borderColor}`, color: t.text_color, cursor: 'pointer' }}
                >
                  <Minus size={11} />
                </button>
                <span style={{ padding: '0 12px', fontSize: '0.75rem', fontWeight: 700, minWidth: '24px', textAlign: 'center' }}>{activeQty}</span>
                <button
                  onClick={() => setActiveQty(prev => (prod.track_stock && prev >= prod.stock) ? prev : prev + 1)}
                  style={{ padding: '6px 10px', backgroundColor: 'transparent', border: 'none', borderLeft: `1px solid ${borderColor}`, color: t.text_color, cursor: 'pointer' }}
                >
                  <Plus size={11} />
                </button>
              </div>
              
              <span style={{ fontSize: '0.68rem', color: mutedText }}>
                {prod.track_stock ? (prod.stock > 0 ? `Stok: ${prod.stock}` : 'Stok Habis') : 'Stok tersedia'}
              </span>
            </div>

            <div style={{ borderTop: `1px solid ${borderColor}`, paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '0.7rem', color: mutedText }}>Subtotal</span>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: t.primary_color }}>
                {formatRupiah(price * activeQty)}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                onClick={handleAddToCartClick}
                disabled={prod.track_stock && prod.stock <= 0}
                style={{
                  width: '100%',
                  padding: '10px',
                  backgroundColor: (prod.track_stock && prod.stock <= 0) ? 'rgba(255,255,255,0.05)' : t.button_color,
                  color: (prod.track_stock && prod.stock <= 0) ? mutedText : '#fff',
                  border: 'none',
                  borderRadius: radius,
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  cursor: (prod.track_stock && prod.stock <= 0) ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: shadow,
                }}
              >
                <ShoppingCart size={13} />
                <span>Masukkan Keranjang</span>
              </button>

              {prod.tiktok_product_id && (
                <a
                  href={previewMode ? undefined : `https://shop.tiktok.com/view/product/${prod.tiktok_product_id}?region=ID&locale=id-ID`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={previewMode ? (e) => e.preventDefault() : undefined}
                  style={{
                    width: '100%',
                    padding: '10px',
                    backgroundColor: '#000000',
                    color: '#ffffff',
                    border: `1px solid ${borderColor}`,
                    borderRadius: radius,
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    textDecoration: 'none',
                    boxShadow: shadow,
                  }}
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.17-2.89-.6-4.09-1.51-.15-.11-.29-.24-.44-.36v6.51c.02 2.02-.6 4.1-1.99 5.58-1.55 1.66-3.88 2.5-6.11 2.37-2.31-.05-4.66-1.07-5.99-2.99-1.53-2.12-1.74-5.11-.63-7.44 1.05-2.22 3.37-3.79 5.84-3.97v4.05c-1.28.13-2.58.82-3.14 1.99-.6 1.19-.46 2.73.35 3.75.76.99 2.05 1.5 3.28 1.34 1.25-.13 2.37-.99 2.72-2.19.16-.5.23-1.03.22-1.56V.02z"/>
                  </svg>
                  <span>Beli di TikTok Shop</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const ProductListViewSection = ({
  section,
  theme,
  products,
  categories,
  previewMode,
  onProductClick,
  t,
  radius,
  fontSize,
  shadow,
  surfaceBg,
  mutedText,
  borderColor,
  formatRupiah,
  scaleDown
}) => {
  const [searchVal, setSearchVal] = React.useState('');
  const [activeCat, setActiveCat] = React.useState('all');

  const displayProducts = (products && products.length > 0)
    ? products
    : Array.from({ length: 8 }, (_, i) => ({
        id: `demo-${i}`,
        name: `Produk Demo ${i + 1}`,
        sell_price: 150000 + i * 25000,
        image: '',
        stock: 10,
        category_id: i % 2 === 0 ? 'cat-1' : 'cat-2',
        category: { name: i % 2 === 0 ? 'Fashion' : 'Elektronik' }
      }));

  const displayCats = (categories && categories.length > 0)
    ? categories
    : [
        { id: 'cat-1', name: 'Fashion' },
        { id: 'cat-2', name: 'Elektronik' },
      ];

  const filtered = displayProducts.filter(prod => {
    const matchesSearch = prod.name.toLowerCase().includes(searchVal.toLowerCase());
    const matchesCat = activeCat === 'all' ? true : prod.category_id == activeCat;
    return matchesSearch && matchesCat;
  });

  return (
    <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '40px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif', color: t.text_color }}>
      
      {/* Search Bar */}
      <div style={{ maxWidth: '480px', margin: '0 auto 24px', position: 'relative' }}>
        <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: mutedText, display: 'flex', alignItems: 'center' }}>
          <Search size={16} />
        </div>
        <input
          type="text"
          placeholder="Cari produk impian Anda..."
          value={searchVal}
          onChange={(e) => setSearchVal(e.target.value)}
          style={{
            width: '100%',
            padding: '10px 36px 10px 36px',
            backgroundColor: surfaceBg,
            border: `1px solid ${borderColor}`,
            borderRadius: radius,
            color: t.text_color,
            fontSize: '0.8rem',
            outline: 'none',
            transition: 'border-color 0.15s',
          }}
          onFocus={e => e.currentTarget.style.borderColor = t.primary_color}
          onBlur={e => e.currentTarget.style.borderColor = borderColor}
        />
        {searchVal && (
          <button
            onClick={() => setSearchVal('')}
            style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: mutedText, cursor: 'pointer', display: 'flex', alignItems: 'center' }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Categories Chips */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px', marginBottom: '24px', flexWrap: 'wrap', justifyContent: scaleDown ? 'flex-start' : 'center' }}>
        <button
          onClick={() => setActiveCat('all')}
          style={{
            padding: '6px 14px',
            borderRadius: '999px',
            border: `1px solid ${activeCat === 'all' ? t.primary_color : borderColor}`,
            backgroundColor: activeCat === 'all' ? t.primary_color : surfaceBg,
            color: activeCat === 'all' ? '#fff' : t.text_color,
            fontSize: '0.72rem',
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'all 0.15s',
          }}
        >
          Semua Produk
        </button>
        {displayCats.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCat(cat.id)}
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              border: `1px solid ${activeCat == cat.id ? t.primary_color : borderColor}`,
              backgroundColor: activeCat == cat.id ? t.primary_color : surfaceBg,
              color: activeCat == cat.id ? '#fff' : t.text_color,
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s',
            }}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: mutedText, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <ShoppingBag size={32} style={{ opacity: 0.3 }} />
          <p style={{ margin: 0, fontWeight: 700 }}>Produk Tidak Ditemukan</p>
          <p style={{ margin: 0, fontSize: '0.72rem' }}>Coba cari dengan kata kunci lain atau pilih kategori berbeda.</p>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${scaleDown ? 2 : 4}, 1fr)`,
          gap: scaleDown ? '12px' : '20px',
        }}>
          {filtered.map(prod => {
            const prodImageUrl = prod.image
              ? (prod.image.startsWith('http') ? prod.image : `http://localhost:8000/storage/${prod.image}`)
              : '';
            return (
              <a
                key={prod.id}
                href={previewMode ? undefined : `/product/${prod.id}`}
                onClick={(e) => {
                  if (previewMode) {
                    e.preventDefault();
                    return;
                  }
                  if (onProductClick) {
                    e.preventDefault();
                    onProductClick(prod);
                  }
                }}
                style={{
                  backgroundColor: surfaceBg,
                  border: `1px solid ${borderColor}`,
                  borderRadius: radius,
                  overflow: 'hidden',
                  textDecoration: 'none',
                  display: 'block',
                  boxShadow: shadow,
                  transition: 'transform 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
              >
                <div style={{ aspectRatio: '1', backgroundColor: surfaceBg, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
                  {prodImageUrl ? (
                    <img src={prodImageUrl} alt={prod.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <ShoppingBag size={32} style={{ color: t.primary_color, opacity: 0.2 }} />
                  )}
                  {prod.track_stock && prod.stock <= 0 && (
                    <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ backgroundColor: '#ef4444', color: '#fff', fontSize: '0.55rem', fontWeight: 800, padding: '3px 8px', borderRadius: '4px', textTransform: 'uppercase' }}>Habis</span>
                    </div>
                  )}
                </div>
                <div style={{ padding: scaleDown ? '8px' : '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <p style={{ margin: 0, fontWeight: 700, color: t.text_color, fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {prod.name}
                  </p>
                  <p style={{ margin: 0, color: t.primary_color, fontWeight: 800, fontSize: '0.8rem' }}>
                    {formatRupiah(prod.sell_price)}
                  </p>
                  {prod.track_stock && prod.stock > 0 && (
                    <p style={{ margin: 0, color: mutedText, fontSize: '0.62rem' }}>
                      Stok: {prod.stock}
                    </p>
                  )}
                </div>
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
};

/**
 * SectionRenderer
 * Renders a single section based on its `type` and `props`.
 * Used in: StoreBuilder (preview canvas) and Storefront (live page).
 *
 * Props:
 *   section   — { id, type, order, props }
 *   theme     — global theme config object
 *   products  — array of products (for product_grid)
 *   categories— array of categories (for category_list)
 *   previewMode — boolean (if true, disables real links, shows placeholder data)
 */
const SectionRenderer = ({
  section,
  theme = {},
  products = [],
  categories = [],
  previewMode = false,
  onProductClick,
  activeProduct,
  selectedVariant,
  setSelectedVariant,
  quantity,
  setQuantity,
  onAddToCart
}) => {
  const scaleDown = false;
  const t = {
    primary_color:   theme.primary_color   || '#6366f1',
    secondary_color: theme.secondary_color || '#818cf8',
    button_color:    theme.button_color    || '#6366f1',
    header_color:    theme.header_color    || '#0f172a',
    footer_color:    theme.footer_color    || '#0b0f19',
    bg_color:        theme.bg_color        || '#0b0f19',
    text_color:      theme.text_color      || '#f1f5f9',
    border_radius:   theme.border_radius   || 'rounded',
    font_family:     theme.font_family     || 'Outfit',
    font_size:       theme.font_size       || 'md',
    shadow_style:    theme.shadow_style    || 'soft',
    dark_mode:       theme.dark_mode !== false,
  };

  const radiusMap = { sharp: '0px', rounded: '12px', pill: '999px' };
  const fontSizeMap = { sm: '13px', md: '15px', lg: '17px' };
  const shadowMap = { none: 'none', soft: '0 2px 12px rgba(0,0,0,0.15)', strong: '0 4px 24px rgba(0,0,0,0.35)' };

  const radius = radiusMap[t.border_radius] || '12px';
  const fontSize = fontSizeMap[t.font_size] || '15px';
  const shadow = shadowMap[t.shadow_style] || '0 2px 12px rgba(0,0,0,0.15)';

  const isDark = t.dark_mode;
  const surfaceBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
  const mutedText = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)';
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';

  const formatRupiah = (n) => 'Rp ' + new Intl.NumberFormat('id-ID').format(n || 0);

  const getFormattedLink = (url) => {
    if (!url) return '#/';
    // If it's a relative hash route
    if (url.startsWith('#/')) {
      let tenant = null;
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('tenant')) {
        tenant = searchParams.get('tenant');
      } else {
        const hash = window.location.hash;
        const qIndex = hash.indexOf('?');
        if (qIndex !== -1) {
          const hashParams = new URLSearchParams(hash.slice(qIndex));
          if (hashParams.get('tenant')) {
            tenant = hashParams.get('tenant');
          }
        }
      }
      
      if (tenant) {
        if (url.includes('?')) {
          return `${url}&tenant=${tenant}`;
        } else {
          return `${url}?tenant=${tenant}`;
        }
      }
    }
    return url;
  };

  const p = section.props || {};

  // ─── HERO BANNER ──────────────────────────────────────────────────────────
  if (section.type === 'hero_banner') {
    const textAlignClass = p.text_align === 'center' ? 'text-center items-center' : p.text_align === 'right' ? 'text-right items-end' : 'text-left items-start';
    return (
      <section
        id={`sec-${section.id}`}
        style={{
          position: 'relative',
          minHeight: scaleDown ? '180px' : '420px',
          display: 'flex',
          alignItems: 'center',
          padding: scaleDown ? '24px 20px' : '80px 48px',
          overflow: 'hidden',
          fontFamily: t.font_family + ', sans-serif',
          fontSize,
          backgroundColor: p.bg_image ? undefined : t.header_color,
          backgroundImage: p.bg_image ? `url(${p.bg_image})` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* Overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          backgroundColor: p.overlay_color || 'rgba(0,0,0,0.5)',
          opacity: p.overlay_opacity ?? 0.5,
        }} />

        <div style={{ position: 'relative', zIndex: 1, maxWidth: '640px', display: 'flex', flexDirection: 'column', gap: '16px', ...( p.text_align === 'center' ? { margin: '0 auto', textAlign: 'center' } : {}) }}>
          <h1 style={{ color: '#fff', fontWeight: 800, lineHeight: 1.2, fontSize: scaleDown ? '1.1rem' : '2.5rem', margin: 0 }}>
            {p.title || 'Selamat Datang di Toko Kami'}
          </h1>
          {p.subtitle && (
            <p style={{ color: 'rgba(255,255,255,0.8)', margin: 0, fontSize: scaleDown ? '0.72rem' : '1.05rem', maxWidth: '480px' }}>
              {p.subtitle}
            </p>
          )}
          {p.button_text && (
            <a
              href={previewMode ? undefined : (p.button_url || '#produk')}
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '8px',
                padding: scaleDown ? '6px 14px' : '14px 28px',
                backgroundColor: t.button_color,
                color: '#fff', fontWeight: 700,
                borderRadius: radius,
                textDecoration: 'none',
                fontSize: scaleDown ? '0.68rem' : '0.95rem',
                alignSelf: p.text_align === 'center' ? 'center' : 'flex-start',
                boxShadow: shadow,
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              {p.button_text} <ChevronRight size={scaleDown ? 12 : 16} />
            </a>
          )}
        </div>
      </section>
    );
  }

  // ─── PRODUCT GRID ─────────────────────────────────────────────────────────
  if (section.type === 'product_grid') {
    const cols = p.columns || 4;
    const limit = p.limit || 8;
    let displayProducts = (products && products.length > 0)
      ? (p.category_id ? products.filter(pr => pr.category_id == p.category_id) : products).slice(0, limit)
      : Array.from({ length: Math.min(limit, 6) }, (_, i) => ({
          id: `demo-${i}`, name: `Produk Demo ${i + 1}`, sell_price: 150000 + i * 25000,
          image: '', stock: 10, category: { name: 'Kategori' }
        }));

    return (
      <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '20px' : '60px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif', fontSize }}>
        {p.title && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: scaleDown ? '12px' : '24px' }}>
            <h2 style={{ color: t.text_color, fontWeight: 700, margin: 0, fontSize: scaleDown ? '0.85rem' : '1.5rem' }}>
              {p.title}
            </h2>
            <a
              href={previewMode ? undefined : getFormattedLink('#/products')}
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              style={{
                color: t.primary_color,
                fontSize: scaleDown ? '0.7rem' : '0.82rem',
                fontWeight: 600,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              <span>Lihat Semua</span>
              <ChevronRight size={scaleDown ? 12 : 14} />
            </a>
          </div>
        )}
        <div style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${scaleDown ? Math.min(cols, 3) : cols}, 1fr)`,
          gap: scaleDown ? '8px' : '20px',
        }}>
          {displayProducts.map((prod) => (
            <a
              key={prod.id}
              href={previewMode ? undefined : `/product/${prod.id}`}
              onClick={(e) => {
                if (previewMode) {
                  e.preventDefault();
                  return;
                }
                if (onProductClick) {
                  e.preventDefault();
                  onProductClick(prod);
                }
              }}
              style={{
                backgroundColor: surfaceBg,
                border: `1px solid ${borderColor}`,
                borderRadius: radius,
                overflow: 'hidden',
                textDecoration: 'none',
                display: 'block',
                boxShadow: shadow,
                transition: 'transform 0.2s',
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{ aspectRatio: '1', backgroundColor: surfaceBg, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {prod.image ? (
                  <img src={prod.image} alt={prod.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <ShoppingCart size={scaleDown ? 16 : 32} style={{ color: t.primary_color, opacity: 0.3 }} />
                )}
              </div>
              <div style={{ padding: scaleDown ? '8px' : '14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <p style={{ margin: 0, fontWeight: 600, color: t.text_color, fontSize: scaleDown ? '0.65rem' : '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {prod.name}
                </p>
                {p.show_price !== false && (
                  <p style={{ margin: 0, color: t.primary_color, fontWeight: 700, fontSize: scaleDown ? '0.65rem' : '0.95rem' }}>
                    {formatRupiah(prod.sell_price)}
                  </p>
                )}
                {p.show_stock && (
                  <p style={{ margin: 0, color: mutedText, fontSize: scaleDown ? '0.6rem' : '0.75rem' }}>
                    Stok: {prod.stock ?? 0}
                  </p>
                )}
              </div>
            </a>
          ))}
        </div>
      </section>
    );
  }

  // ─── CATEGORY LIST ────────────────────────────────────────────────────────
  if (section.type === 'category_list') {
    const displayCats = (categories && categories.length > 0)
      ? categories
      : ['Fashion', 'Elektronik', 'Makanan', 'Kosmetik', 'Olahraga'].map((n, i) => ({ id: i, name: n }));

    return (
      <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '40px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif' }}>
        {p.title && <h2 style={{ color: t.text_color, fontWeight: 700, marginBottom: scaleDown ? '10px' : '20px', fontSize: scaleDown ? '0.85rem' : '1.3rem' }}>{p.title}</h2>}
        <div style={{ display: 'flex', gap: scaleDown ? '8px' : '12px', flexWrap: 'wrap' }}>
          {displayCats.map(cat => (
            <a
              key={cat.id} href={previewMode ? undefined : `?category=${cat.id}`}
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              style={{
                padding: scaleDown ? '5px 10px' : '10px 20px',
                backgroundColor: surfaceBg,
                border: `1px solid ${borderColor}`,
                borderRadius: '999px',
                color: t.text_color,
                fontWeight: 600,
                fontSize: scaleDown ? '0.65rem' : '0.85rem',
                textDecoration: 'none',
                transition: 'background 0.2s',
                whiteSpace: 'nowrap',
              }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = t.primary_color; e.currentTarget.style.color = '#fff'; }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = surfaceBg; e.currentTarget.style.color = t.text_color; }}
            >
              {cat.name}
            </a>
          ))}
        </div>
      </section>
    );
  }

  // ─── PROMO BANNER ─────────────────────────────────────────────────────────
  if (section.type === 'promo_banner') {
    return (
      <section id={`sec-${section.id}`} style={{
        padding: scaleDown ? '20px' : '48px',
        backgroundColor: p.bg_color || t.primary_color,
        fontFamily: t.font_family + ', sans-serif',
        textAlign: p.text_align || 'center',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: scaleDown ? '8px' : '16px',
        backgroundImage: p.bg_image ? `url(${p.bg_image})` : undefined,
        backgroundSize: 'cover', backgroundPosition: 'center',
        position: 'relative',
      }}>
        {p.bg_image && <div style={{ position: 'absolute', inset: 0, backgroundColor: p.overlay_color || 'rgba(0,0,0,0.5)', opacity: p.overlay_opacity ?? 0.5 }} />}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: p.text_align === 'left' ? 'flex-start' : 'center', gap: '8px' }}>
          {p.badge && <span style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff', padding: '3px 10px', borderRadius: '999px', fontSize: scaleDown ? '0.55rem' : '0.75rem', fontWeight: 700 }}>{p.badge}</span>}
          <h2 style={{ color: '#fff', fontWeight: 800, margin: 0, fontSize: scaleDown ? '0.9rem' : '1.8rem' }}>{p.title || 'Promo Spesial!'}</h2>
          {p.subtitle && <p style={{ color: 'rgba(255,255,255,0.85)', margin: 0, fontSize: scaleDown ? '0.65rem' : '1rem' }}>{p.subtitle}</p>}
          {p.button_text && (
            <a href={previewMode ? undefined : (p.button_url || '#')} onClick={previewMode ? (e) => e.preventDefault() : undefined}
              style={{ marginTop: '8px', padding: scaleDown ? '5px 12px' : '12px 24px', backgroundColor: '#fff', color: p.bg_color || t.primary_color, fontWeight: 700, borderRadius: radius, textDecoration: 'none', fontSize: scaleDown ? '0.65rem' : '0.9rem' }}>
              {p.button_text}
            </a>
          )}
        </div>
      </section>
    );
  }

  // ─── FEATURE LIST (USP) ───────────────────────────────────────────────────
  if (section.type === 'feature_list') {
    const defaultFeatures = [
      { icon: 'truck', title: 'Pengiriman Cepat', desc: 'Dikirim dalam 1-3 hari kerja ke seluruh Indonesia.' },
      { icon: 'shield', title: 'Produk Terjamin', desc: 'Semua produk telah melewati quality control ketat.' },
      { icon: 'heart', title: 'Layanan Terbaik', desc: 'Customer service siap membantu 7 hari seminggu.' },
      { icon: 'zap', title: 'Pembayaran Aman', desc: 'Transaksi dilindungi enkripsi SSL terkini.' },
    ];
    const features = (p.features && p.features.length > 0) ? p.features : defaultFeatures;
    const iconMap = { truck: Truck, shield: Shield, heart: HeartHandshake, zap: Zap };

    return (
      <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '60px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif' }}>
        {p.title && <h2 style={{ color: t.text_color, fontWeight: 700, textAlign: 'center', marginBottom: scaleDown ? '12px' : '36px', fontSize: scaleDown ? '0.85rem' : '1.4rem' }}>{p.title}</h2>}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${scaleDown ? 2 : 4}, 1fr)`, gap: scaleDown ? '8px' : '24px' }}>
          {features.map((f, i) => {
            const Icon = iconMap[f.icon] || Zap;
            return (
              <div key={i} style={{ backgroundColor: surfaceBg, border: `1px solid ${borderColor}`, borderRadius: radius, padding: scaleDown ? '10px' : '24px', textAlign: 'center', boxShadow: shadow }}>
                <div style={{ width: scaleDown ? '24px' : '48px', height: scaleDown ? '24px' : '48px', backgroundColor: t.primary_color + '22', borderRadius: '50%', display: 'flex', alignItems: 'center', justifycontent: 'center', margin: '0 auto', marginBottom: scaleDown ? '6px' : '12px' }}>
                  <Icon size={scaleDown ? 12 : 22} style={{ color: t.primary_color }} />
                </div>
                <h3 style={{ color: t.text_color, margin: '0 0 4px', fontWeight: 700, fontSize: scaleDown ? '0.65rem' : '0.95rem' }}>{f.title}</h3>
                <p style={{ color: mutedText, margin: 0, fontSize: scaleDown ? '0.58rem' : '0.82rem', lineHeight: 1.5 }}>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // ─── TESTIMONIAL ──────────────────────────────────────────────────────────
  if (section.type === 'testimonial') {
    const defaultTestimonials = [
      { name: 'Andi S.', rating: 5, text: 'Produk berkualitas, pengiriman cepat! Sangat puas berbelanja di sini.' },
      { name: 'Budi R.', rating: 5, text: 'Harga terjangkau, barang sesuai deskripsi. Recommended!' },
      { name: 'Citra M.', rating: 4, text: 'Pelayanan ramah dan responsif. Akan belanja lagi.' },
    ];
    const reviews = (p.testimonials && p.testimonials.length > 0) ? p.testimonials : defaultTestimonials;

    return (
      <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '60px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif' }}>
        {p.title && <h2 style={{ color: t.text_color, fontWeight: 700, textAlign: 'center', marginBottom: scaleDown ? '12px' : '32px', fontSize: scaleDown ? '0.85rem' : '1.4rem' }}>{p.title || 'Testimoni Pelanggan'}</h2>}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${scaleDown ? 1 : 3}, 1fr)`, gap: scaleDown ? '8px' : '20px' }}>
          {reviews.map((r, i) => (
            <div key={i} style={{ backgroundColor: surfaceBg, border: `1px solid ${borderColor}`, borderRadius: radius, padding: scaleDown ? '10px' : '24px', boxShadow: shadow }}>
              <div style={{ display: 'flex', marginBottom: '6px', gap: '2px' }}>
                {Array.from({ length: r.rating || 5 }).map((_, si) => (
                  <Star key={si} size={scaleDown ? 9 : 14} fill={t.primary_color} stroke="none" />
                ))}
              </div>
              <p style={{ color: t.text_color, margin: '0 0 8px', fontSize: scaleDown ? '0.63rem' : '0.88rem', lineHeight: 1.6 }}>"{r.text}"</p>
              <p style={{ color: mutedText, margin: 0, fontWeight: 700, fontSize: scaleDown ? '0.6rem' : '0.8rem' }}>— {r.name}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // ─── TEXT BLOCK ───────────────────────────────────────────────────────────
  if (section.type === 'text_block') {
    return (
      <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '60px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif', maxWidth: '800px', margin: '0 auto' }}>
        {p.title && <h2 style={{ color: t.text_color, fontWeight: 700, marginBottom: scaleDown ? '8px' : '20px', fontSize: scaleDown ? '0.85rem' : '1.4rem' }}>{p.title}</h2>}
        {p.content && (
          <div
            style={{ color: t.dark_mode ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.65)', lineHeight: 1.8, fontSize: scaleDown ? '0.65rem' : '1rem' }}
            dangerouslySetInnerHTML={{ __html: p.content }}
          />
        )}
        {!p.content && <p style={{ color: mutedText, fontSize: scaleDown ? '0.65rem' : '0.9rem' }}>Klik untuk mengedit konten teks di sini...</p>}
      </section>
    );
  }

  // ─── CONTACT INFO ─────────────────────────────────────────────────────────
  if (section.type === 'contact_info') {
    return (
      <section id={`sec-${section.id}`} style={{ padding: scaleDown ? '16px 20px' : '60px 48px', backgroundColor: t.bg_color, fontFamily: t.font_family + ', sans-serif' }}>
        {p.title && <h2 style={{ color: t.text_color, fontWeight: 700, marginBottom: scaleDown ? '10px' : '24px', fontSize: scaleDown ? '0.85rem' : '1.4rem' }}>{p.title || 'Hubungi Kami'}</h2>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: scaleDown ? '8px' : '16px' }}>
          {p.address && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <MapPin size={scaleDown ? 12 : 20} style={{ color: t.primary_color, flexShrink: 0, marginTop: 2 }} />
              <span style={{ color: t.text_color, fontSize: scaleDown ? '0.65rem' : '0.95rem' }}>{p.address}</span>
            </div>
          )}
          {p.phone && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <Phone size={scaleDown ? 12 : 20} style={{ color: t.primary_color }} />
              <a href={`tel:${p.phone}`} style={{ color: t.text_color, textDecoration: 'none', fontSize: scaleDown ? '0.65rem' : '0.95rem' }}>{p.phone}</a>
            </div>
          )}
          {p.hours && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <Clock size={scaleDown ? 12 : 20} style={{ color: t.primary_color }} />
              <span style={{ color: t.text_color, fontSize: scaleDown ? '0.65rem' : '0.95rem' }}>{p.hours}</span>
            </div>
          )}
          {p.whatsapp && (
            <a href={previewMode ? undefined : `https://wa.me/${p.whatsapp}`}
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', padding: scaleDown ? '5px 12px' : '12px 24px', backgroundColor: '#25d366', color: '#fff', borderRadius: radius, textDecoration: 'none', fontWeight: 700, fontSize: scaleDown ? '0.65rem' : '0.9rem', width: 'fit-content' }}>
              <MessageCircle size={scaleDown ? 12 : 16} /> Chat WhatsApp
            </a>
          )}
        </div>
      </section>
    );
  }

  // ─── SPACER ───────────────────────────────────────────────────────────────
  if (section.type === 'spacer') {
    return <div id={`sec-${section.id}`} style={{ height: scaleDown ? `${Math.min(p.height || 40, 60)}px` : `${p.height || 40}px`, backgroundColor: p.bg_transparent ? 'transparent' : t.bg_color }} />;
  }

  // ─── TEXT LINK ────────────────────────────────────────────────────────────
  if (section.type === 'text_link') {
    const align = p.alignment || 'center';
    const alignStyle = {
      display: 'flex',
      flexDirection: 'column',
      alignItems: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
      textAlign: align,
      gap: scaleDown ? '12px' : '16px',
      width: '100%',
    };



    return (
      <section
        id={`sec-${section.id}`}
        style={{
          padding: scaleDown ? '24px 20px' : '48px 48px',
          backgroundColor: t.bg_color,
          fontFamily: t.font_family + ', sans-serif',
          display: 'flex',
          justifyContent: 'center',
          fontSize,
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '800px',
            backgroundColor: surfaceBg,
            border: `1px solid ${borderColor}`,
            borderRadius: radius,
            padding: scaleDown ? '20px' : '32px',
            boxShadow: shadow,
            ...alignStyle,
          }}
        >
          {p.title && (
            <h3 style={{ color: t.text_color, fontWeight: 700, margin: 0, fontSize: scaleDown ? '1rem' : '1.3rem' }}>
              {p.title}
            </h3>
          )}
          {p.text && (
            <p style={{ color: mutedText, margin: 0, fontSize: scaleDown ? '0.78rem' : '0.92rem', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
              {p.text}
            </p>
          )}
          {p.link_text && (
            <a
              href={previewMode ? undefined : getFormattedLink(p.link_url)}
              onClick={previewMode ? (e) => e.preventDefault() : undefined}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: scaleDown ? '8px 16px' : '12px 24px',
                backgroundColor: t.button_color,
                color: '#fff',
                fontWeight: 700,
                borderRadius: radius,
                textDecoration: 'none',
                fontSize: scaleDown ? '0.75rem' : '0.88rem',
                boxShadow: shadow,
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              <span>{p.link_text}</span>
              <ChevronRight size={scaleDown ? 12 : 16} />
            </a>
          )}
        </div>
      </section>
    );
  }

  // ─── PRODUCT DETAIL VIEW ──────────────────────────────────────────────────
  if (section.type === 'product_detail_view') {
    return (
      <ProductDetailViewSection
        section={section}
        theme={theme}
        products={products}
        categories={categories}
        previewMode={previewMode}
        onProductClick={onProductClick}
        activeProduct={activeProduct}
        selectedVariant={selectedVariant}
        setSelectedVariant={setSelectedVariant}
        quantity={quantity}
        setQuantity={setQuantity}
        onAddToCart={onAddToCart}
        t={t}
        radius={radius}
        fontSize={fontSize}
        shadow={shadow}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        borderColor={borderColor}
        formatRupiah={formatRupiah}
        scaleDown={scaleDown}
      />
    );
  }

  // ─── PRODUCT LIST VIEW ────────────────────────────────────────────────────
  if (section.type === 'product_list_view') {
    return (
      <ProductListViewSection
        section={section}
        theme={theme}
        products={products}
        categories={categories}
        previewMode={previewMode}
        onProductClick={onProductClick}
        t={t}
        radius={radius}
        fontSize={fontSize}
        shadow={shadow}
        surfaceBg={surfaceBg}
        mutedText={mutedText}
        borderColor={borderColor}
        formatRupiah={formatRupiah}
        scaleDown={scaleDown}
      />
    );
  }

  // ─── UNKNOWN ──────────────────────────────────────────────────────────────
  return (
    <div id={`sec-${section.id}`} style={{ padding: '16px', backgroundColor: surfaceBg, border: `1px dashed ${t.primary_color}`, borderRadius: radius, color: mutedText, fontSize: '0.8rem', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
      <Settings size={14} /> Section type "{section.type}" — belum dirender
    </div>
  );
};

export default SectionRenderer;
