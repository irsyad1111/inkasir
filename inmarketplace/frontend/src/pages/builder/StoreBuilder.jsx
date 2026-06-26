import React, { useState, useEffect, useCallback } from 'react';
import {
  Save, RefreshCw, Monitor, Smartphone, Plus, Trash2,
  ChevronUp, ChevronDown, Palette, Image, LayoutTemplate, Settings,
  CheckCircle, AlertCircle, ExternalLink, Layers, X,
  PanelRight, PanelLeft, Zap, ShoppingCart, ShieldCheck, UserCheck,
  // Section type icons
  ImageIcon, ShoppingBag, Tag, Megaphone, Sparkles, Star, FileText, MapPin, Minus
} from 'lucide-react';
import axios from 'axios';
import SectionRenderer from './SectionRenderer';
import SectionPanel from './SectionPanel';
import ThemeManager from './ThemeManager';
import MediaManager from './MediaManager';

const API_BASE = 'http://localhost:8001';

// ─── SECTION TYPE CATALOG ────────────────────────────────────────────────────
const SECTION_TYPES = [
  { type: 'hero_banner',   label: 'Hero Banner',      Icon: ImageIcon,    desc: 'Gambar besar + judul + tombol CTA' },
  { type: 'product_grid',  label: 'Grid Produk',      Icon: ShoppingBag,  desc: 'Tampilkan produk dalam grid' },
  { type: 'category_list', label: 'Daftar Kategori',  Icon: Tag,          desc: 'Carousel/chip kategori' },
  { type: 'promo_banner',  label: 'Banner Promo',     Icon: Megaphone,    desc: 'Banner warna-warni dengan CTA' },
  { type: 'feature_list',  label: 'Keunggulan (USP)', Icon: Sparkles,     desc: '3–4 keunggulan toko dengan ikon' },
  { type: 'testimonial',   label: 'Testimoni',        Icon: Star,         desc: 'Ulasan pelanggan' },
  { type: 'text_block',    label: 'Blok Teks',        Icon: FileText,     desc: 'Paragraf, about us, konten bebas' },
  { type: 'text_link',     label: 'Teks & Link',      Icon: ExternalLink, desc: 'Teks deskripsi dengan link/tombol kustom' },
  { type: 'contact_info',  label: 'Kontak',           Icon: MapPin,       desc: 'Alamat, telepon, WhatsApp' },
  { type: 'spacer',        label: 'Spacer',           Icon: Minus,        desc: 'Jarak kosong antar section' },
  { type: 'product_list_view', label: 'List Produk View', Icon: Layers,     desc: 'Render daftar katalog produk & pencarian' },
  { type: 'product_detail_view', label: 'Detail Produk View', Icon: ShoppingBag, desc: 'Render visual detail produk aktif' },
];


const defaultPropsForType = (type, storeName = 'Toko Kami') => {
  switch (type) {
    case 'hero_banner':   return { title: storeName, subtitle: 'Temukan produk terbaik kami.', button_text: 'Belanja Sekarang', button_url: '#produk', bg_image: '', overlay_color: '#000000', overlay_opacity: 0.45, text_align: 'left' };
    case 'product_grid':  return { title: 'Produk Unggulan', limit: 8, columns: 4, show_price: true, show_stock: false };
    case 'category_list': return { title: 'Kategori Produk' };
    case 'promo_banner':  return { title: 'Promo Spesial!', subtitle: 'Penawaran terbatas!', button_text: 'Klaim Sekarang', button_url: '#', bg_color: '#6366f1', text_align: 'center' };
    case 'feature_list':  return { title: 'Keunggulan Kami', features: [] };
    case 'testimonial':   return { title: 'Kata Mereka', testimonials: [] };
    case 'text_block':    return { title: 'Tentang Kami', content: '<p>Ceritakan tentang toko Anda di sini...</p>' };
    case 'text_link':     return { title: 'Informasi Penting', text: 'Gabung sekarang sebagai partner merchant kami dan kembangkan bisnis Anda bersama InMarketplace.', link_text: 'Buka Dashboard Merchant', link_url: '#/dashboard', alignment: 'center' };
    case 'contact_info':  return { title: 'Hubungi Kami', address: '', phone: '', hours: '', whatsapp: '' };
    case 'spacer':        return { height: 40, bg_transparent: false };
    case 'product_list_view': return {};
    case 'product_detail_view': return {};
    default:              return {};
  }
};

const generateId = () => 'sec_' + Math.random().toString(36).substr(2, 9);

// ─── MAIN STORE BUILDER ──────────────────────────────────────────────────────
const StoreBuilder = ({ tenantSlug, storeName = 'Toko', onExit }) => {
  const [selectedPage, setSelectedPage] = useState('home'); // 'home' | 'product_list' | 'product_detail'
  const [sections, setSections] = useState([]);
  const [theme, setTheme] = useState({});
  const [mediaLibrary, setMediaLibrary] = useState([]);
  const [logoUrl, setLogoUrl] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [rightPanel, setRightPanel] = useState('section'); // 'section' | 'theme'
  const [previewDevice, setPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile'
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [saveMsg, setSaveMsg] = useState(null); // { type: 'success'|'error', text }
  const [mediaPickerCallback, setMediaPickerCallback] = useState(null);
  const [showMediaManager, setShowMediaManager] = useState(false);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Fetch page config on mount and when selectedPage changes
  useEffect(() => {
    if (!tenantSlug) return;
    setLoading(true);

    const reqBuilder = axios.get(`${API_BASE}/api/admin/page-builder?tenant=${tenantSlug}&page=${selectedPage}`);
    const reqProducts = axios.get(`${API_BASE}/api/products?tenant=${tenantSlug}`);
    const reqInfo = axios.get(`${API_BASE}/api/store-info?tenant=${tenantSlug}`);

    Promise.all([reqBuilder, reqProducts, reqInfo])
      .then(([resBuilder, resProducts, resInfo]) => {
        if (resBuilder.data.success) {
          setSections(resBuilder.data.page_sections || []);
          setTheme(resBuilder.data.theme_config || {});
          setMediaLibrary(resBuilder.data.media_library || []);
          setLogoUrl(resBuilder.data.logo_url || '');
        }
        if (resProducts.data.success) {
          setProducts(resProducts.data.products || []);
        }
        if (resInfo.data.success) {
          setCategories(resInfo.data.categories || []);
        }
      })
      .catch(err => console.error('Failed to load page builder config or data:', err))
      .finally(() => setLoading(false));
  }, [tenantSlug, selectedPage]);

  // Inject Google Font when theme font_family changes
  useEffect(() => {
    const fontFamily = theme.font_family || 'Outfit';
    const existingLink = document.querySelector(`link[data-font="builder-preview"]`);
    if (existingLink) existingLink.remove();
    
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.dataset.font = 'builder-preview';
    link.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/ /g, '+')}:wght@400;500;600;700;800&display=swap`;
    document.head.appendChild(link);
  }, [theme.font_family]);

  const refreshMedia = useCallback(() => {
    axios.get(`${API_BASE}/api/admin/media?tenant=${tenantSlug}`)
      .then(res => { if (res.data.success) setMediaLibrary(res.data.media); })
      .catch(err => console.error('Failed to refresh media:', err));
  }, [tenantSlug]);

  const showSaveMsg = (type, text) => {
    setSaveMsg({ type, text });
    setTimeout(() => setSaveMsg(null), 3500);
  };

  // Save sections
  const handleSaveSections = async () => {
    setSaving(true);
    try {
      await axios.post(`${API_BASE}/api/admin/page-builder/save?tenant=${tenantSlug}`, {
        page: selectedPage,
        page_sections: sections,
      });
      showSaveMsg('success', 'Halaman berhasil disimpan!');
    } catch (err) {
      showSaveMsg('error', 'Gagal menyimpan: ' + (err.response?.data?.message || err.message));
    } finally {
      setSaving(false);
    }
  };

  // Save theme
  const handleSaveTheme = async () => {
    setSavingTheme(true);
    try {
      await axios.post(`${API_BASE}/api/admin/page-builder/save?tenant=${tenantSlug}`, {
        theme_config: theme,
      });
      showSaveMsg('success', 'Tema berhasil disimpan!');
    } catch (err) {
      showSaveMsg('error', 'Gagal menyimpan tema: ' + (err.response?.data?.message || err.message));
    } finally {
      setSavingTheme(false);
    }
  };

  // Add section
  const addSection = (type) => {
    const newSection = {
      id: generateId(),
      type,
      order: sections.length,
      props: defaultPropsForType(type, storeName),
    };
    setSections(prev => [...prev, newSection]);
    setSelectedSectionId(newSection.id);
    setRightPanel('section');
    setShowRightPanel(true);
  };

  // Update section props
  const updateSection = (updated) => {
    setSections(prev => prev.map(s => s.id === updated.id ? updated : s));
  };

  // Delete section
  const deleteSection = (id) => {
    setSections(prev => prev.filter(s => s.id !== id));
    if (selectedSectionId === id) setSelectedSectionId(null);
  };

  // Move section up/down
  const moveSection = (id, direction) => {
    setSections(prev => {
      const idx = prev.findIndex(s => s.id === id);
      if (direction === 'up' && idx === 0) return prev;
      if (direction === 'down' && idx === prev.length - 1) return prev;
      const newArr = [...prev];
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      [newArr[idx], newArr[swapIdx]] = [newArr[swapIdx], newArr[idx]];
      return newArr.map((s, i) => ({ ...s, order: i }));
    });
  };

  const selectedSection = sections.find(s => s.id === selectedSectionId) || null;

  const openMediaPicker = (callback) => {
    setMediaPickerCallback(() => callback);
    setShowMediaManager(true);
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#080b13', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px' }}>
        <RefreshCw size={32} style={{ color: '#6366f1', animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>Memuat Store Builder...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: '#080b13', fontFamily: 'Outfit, sans-serif', overflow: 'hidden' }}>

      {/* ─── TOP BAR ─────────────────────────────────────────────────────── */}
      <div style={{ height: '52px', backgroundColor: '#080b13', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', flexShrink: 0, zIndex: 10 }}>
        {/* Left */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button onClick={onExit} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '4px 8px', borderRadius: '6px' }}
            onMouseEnter={e => e.currentTarget.style.color = '#fff'}
            onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.5)'}
          >
            <X size={14} /> Keluar Builder
          </button>
          <div style={{ width: '1px', height: '20px', backgroundColor: 'rgba(255,255,255,0.08)' }} />
          <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap size={14} style={{ color: '#6366f1' }} /> Store Builder
          </span>
          <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem' }}>— {storeName}</span>
          <div style={{ width: '1px', height: '20px', backgroundColor: 'rgba(255,255,255,0.08)' }} />
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Halaman:</span>
          <select
            value={selectedPage}
            onChange={(e) => {
              setSelectedPage(e.target.value);
              setSelectedSectionId(null);
            }}
            style={{
              backgroundColor: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '6px',
              color: '#fff',
              fontSize: '0.75rem',
              fontWeight: 700,
              padding: '3px 8px',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            <option value="home" style={{ backgroundColor: '#080b13', color: '#fff' }}>Home / Beranda</option>
            <option value="product_list" style={{ backgroundColor: '#080b13', color: '#fff' }}>List Produk (Katalog)</option>
            <option value="product_detail" style={{ backgroundColor: '#080b13', color: '#fff' }}>Detail Produk</option>
          </select>
        </div>

        {/* Center: Device toggle */}
        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '8px', padding: '3px' }}>
          <button
            onClick={() => setPreviewDevice('desktop')}
            style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: previewDevice === 'desktop' ? '#6366f1' : 'transparent', color: '#fff', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 600 }}
          >
            <Monitor size={13} /> Desktop
          </button>
          <button
            onClick={() => setPreviewDevice('mobile')}
            style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', cursor: 'pointer', backgroundColor: previewDevice === 'mobile' ? '#6366f1' : 'transparent', color: '#fff', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 600 }}
          >
            <Smartphone size={13} /> Mobile
          </button>
        </div>

        {/* Right: Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {saveMsg && (
            <span style={{ fontSize: '0.75rem', color: saveMsg.type === 'success' ? '#10b981' : '#f87171', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {saveMsg.type === 'success' ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
              {saveMsg.text}
            </span>
          )}
          <button
            onClick={() => { setShowLeftPanel(!showLeftPanel); }}
            style={{ padding: '6px', backgroundColor: showLeftPanel ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', cursor: 'pointer', color: showLeftPanel ? '#818cf8' : 'rgba(255,255,255,0.4)' }}
            title="Toggle panel kiri"
          >
            <PanelLeft size={14} />
          </button>
          <button
            onClick={() => { setShowRightPanel(!showRightPanel); }}
            style={{ padding: '6px', backgroundColor: showRightPanel ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', cursor: 'pointer', color: showRightPanel ? '#818cf8' : 'rgba(255,255,255,0.4)' }}
            title="Toggle panel kanan"
          >
            <PanelRight size={14} />
          </button>
          <a
            href={
              selectedPage === 'product_list'
                ? `http://localhost:5002/#/products?tenant=${tenantSlug}`
                : selectedPage === 'product_detail'
                  ? `http://localhost:5002/#/product/${products[0]?.id || 'demo-1'}?tenant=${tenantSlug}`
                  : `http://localhost:5002/?tenant=${tenantSlug}`
            }
            target="_blank" rel="noreferrer"
            style={{ padding: '7px 12px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff', textDecoration: 'none', fontSize: '0.78rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <ExternalLink size={12} /> Preview
          </a>
          <button
            onClick={handleSaveSections}
            disabled={saving}
            style={{ padding: '7px 16px', backgroundColor: '#6366f1', border: 'none', borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: saving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px', opacity: saving ? 0.7 : 1 }}
          >
            {saving ? <RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={13} />}
            Simpan Halaman
          </button>
        </div>
      </div>

      {/* ─── MAIN AREA ───────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* LEFT PANEL — Section Types Catalog */}
        {showLeftPanel && (
          <div style={{ width: '220px', backgroundColor: '#080b13', borderRight: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.4)', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Tambah Section</p>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
              {SECTION_TYPES.map(st => (
                <button
                  key={st.type}
                  onClick={() => addSection(st.type)}
                  style={{ width: '100%', padding: '9px 10px', marginBottom: '3px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: '8px', transition: 'background 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(99,102,241,0.1)'; e.currentTarget.style.borderColor = 'rgba(99,102,241,0.3)'; }}
                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; }}
                >
                  <div style={{ width: '28px', height: '28px', backgroundColor: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <st.Icon size={13} style={{ color: '#818cf8' }} />
                  </div>
                  <div>
                    <p style={{ margin: 0, color: '#e2e8f0', fontSize: '0.78rem', fontWeight: 700, lineHeight: 1.3 }}>{st.label}</p>
                    <p style={{ margin: 0, color: 'rgba(255,255,255,0.3)', fontSize: '0.65rem', lineHeight: 1.4 }}>{st.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* CENTER — Canvas / Preview */}
        <div style={{ flex: 1, overflowY: 'auto', backgroundColor: '#0b0f19', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px' }}>
          {sections.length === 0 && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.2)', gap: '12px', padding: '60px 20px', textAlign: 'center' }}>
              <LayoutTemplate size={48} style={{ opacity: 0.2 }} />
              <p style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>Canvas Kosong</p>
              <p style={{ fontSize: '0.82rem', margin: 0, maxWidth: '240px' }}>Tambahkan section dari panel kiri untuk mulai membangun halaman toko Anda.</p>
            </div>
          )}

          {/* Page canvas */}
          <div style={{
            width: previewDevice === 'mobile' ? '390px' : '100%',
            maxWidth: previewDevice === 'mobile' ? '390px' : '1200px',
            height: previewDevice === 'mobile' ? '700px' : 'auto',
            maxHeight: previewDevice === 'mobile' ? 'calc(100vh - 120px)' : 'none',
            overflowY: previewDevice === 'mobile' ? 'auto' : 'visible',
            backgroundColor: theme.bg_color || '#0b0f19',
            borderRadius: previewDevice === 'mobile' ? '28px' : '0',
            boxShadow: previewDevice === 'mobile' ? '0 25px 50px -12px rgba(0, 0, 0, 0.6)' : 'none',
            border: previewDevice === 'mobile' ? '12px solid #080b13' : 'none',
            position: 'relative',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          }}>
            {/* Mock Header (non-interactive, matches Storefront.jsx) */}
            <header 
              style={{
                backgroundColor: theme.header_color || '#0f172a',
                borderBottom: `1px solid ${theme.dark_mode !== false ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
                fontFamily: `${theme.font_family || 'Outfit'}, sans-serif`
              }} 
              className="px-4 py-4 flex justify-between items-center transition-colors select-none"
            >
              <div className="flex items-center gap-3">
                {logoUrl && (
                  <img src={logoUrl} alt="Store Logo" className="w-8 h-8 object-cover rounded-xl" />
                )}
                <span style={{ color: theme.text_color || '#fff' }} className="text-md font-bold tracking-tight">
                  {storeName || 'InMarketplace'}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div 
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${theme.dark_mode !== false ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`
                  }}
                  className="p-2 rounded-xl relative"
                >
                  <ShoppingCart style={{ color: theme.text_color || '#fff' }} className="w-4 h-4" />
                </div>
                <div 
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.05)',
                    border: `1px solid ${theme.dark_mode !== false ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                    color: theme.text_color || '#fff'
                  }}
                  className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold"
                >
                  <UserCheck className="w-3 h-3" />
                  <span>Demo Member</span>
                </div>
              </div>
            </header>

            {sections.map((section) => (
              <div
                key={section.id}
                style={{ position: 'relative', cursor: 'pointer' }}
                onClick={() => { setSelectedSectionId(section.id); setRightPanel('section'); setShowRightPanel(true); }}
              >
                <SectionRenderer
                  section={section}
                  theme={theme}
                  products={products}
                  categories={categories}
                  previewMode={true}
                />

                {/* Section wrapper overlay */}
                <div style={{
                  position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none',
                  outline: selectedSectionId === section.id ? '2px solid #6366f1' : '1px dashed transparent',
                  transition: 'outline 0.1s',
                }}
                  onMouseEnter={e => { if (selectedSectionId !== section.id) e.currentTarget.style.outline = '1px dashed rgba(99,102,241,0.4)'; }}
                  onMouseLeave={e => { if (selectedSectionId !== section.id) e.currentTarget.style.outline = '1px dashed transparent'; }}
                />

                {/* Section controls (visible when selected) */}
                {selectedSectionId === section.id && (
                  <div
                    style={{ position: 'absolute', top: '6px', right: '6px', zIndex: 10, display: 'flex', gap: '4px' }}
                    onClick={e => e.stopPropagation()}
                  >
                    <span style={{ backgroundColor: '#6366f1', color: '#fff', fontSize: '0.6rem', fontWeight: 700, padding: '2px 7px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <Layers size={9} />
                      {SECTION_TYPES.find(s => s.type === section.type)?.label || section.type}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); moveSection(section.id, 'up'); }}
                      style={ctrlBtn}
                      title="Naik"
                    >
                      <ChevronUp size={11} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); moveSection(section.id, 'down'); }}
                      style={ctrlBtn}
                      title="Turun"
                    >
                      <ChevronDown size={11} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteSection(section.id); }}
                      style={{ ...ctrlBtn, backgroundColor: 'rgba(239,68,68,0.85)' }}
                      title="Hapus Section"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {/* Mock Footer (non-interactive, matches Storefront.jsx) */}
            <footer 
              style={{
                backgroundColor: theme.footer_color || '#0b0f19',
                color: theme.dark_mode !== false ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)',
                borderTop: `1px solid ${theme.dark_mode !== false ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
                fontFamily: `${theme.font_family || 'Outfit'}, sans-serif`
              }}
              className="py-10 px-6 text-xs text-left select-none"
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                <div className="space-y-3">
                  <h4 style={{ color: theme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Tentang Toko</h4>
                  <p className="leading-relaxed font-light">{storeName || 'Toko Kami'} adalah Official Store resmi di InMarketplace. Kami menjamin keaslian dan pelayanan terbaik untuk pelanggan kami.</p>
                </div>
                <div className="space-y-2">
                  <h4 style={{ color: theme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Bantuan & Panduan</h4>
                  <p className="hover:opacity-80 cursor-pointer">Syarat & Ketentuan</p>
                  <p className="hover:opacity-80 cursor-pointer">Kebijakan Privasi</p>
                  <p className="hover:opacity-80 cursor-pointer">Hubungi Kami (WhatsApp)</p>
                </div>
                <div className="space-y-3">
                  <h4 style={{ color: theme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Metode Pembayaran</h4>
                  <div className="flex flex-wrap gap-2 text-[9px] font-bold">
                    <span style={{ borderColor: 'currentColor' }} className="px-2 py-1 border rounded">Bank Transfer</span>
                    <span style={{ borderColor: 'currentColor' }} className="px-2 py-1 border rounded">QRIS</span>
                    <span style={{ borderColor: 'currentColor' }} className="px-2 py-1 border rounded">COD / Cash</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 style={{ color: theme.text_color || '#fff' }} className="font-extrabold uppercase tracking-wide">Keamanan Transaksi</h4>
                  <div className="flex items-center gap-2">
                    <ShieldCheck style={{ color: theme.primary_color || '#6366f1' }} className="w-8 h-8" />
                    <span style={{ color: theme.text_color || '#fff' }} className="font-semibold leading-tight">100% Secure Checkout</span>
                  </div>
                </div>
              </div>
              <div 
                style={{ borderTop: `1px solid ${theme.dark_mode !== false ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} 
                className="mt-8 pt-6 text-center text-[10px]"
              >
                &copy; 2026 {storeName || 'InMarketplace'}. Powered by Advanced POS E-commerce.
              </div>
            </footer>
          </div>
        </div>

        {/* RIGHT PANEL — Section Properties or Theme Manager */}
        {showRightPanel && (
          <div style={{ width: '300px', backgroundColor: '#080b13', borderLeft: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            {/* Tab switcher */}
            <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
              <button
                onClick={() => setRightPanel('section')}
                style={{ flex: 1, padding: '11px 0', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, color: rightPanel === 'section' ? '#6366f1' : 'rgba(255,255,255,0.35)', borderBottom: rightPanel === 'section' ? '2px solid #6366f1' : '2px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
              >
                <Settings size={12} /> Section
              </button>
              <button
                onClick={() => setRightPanel('theme')}
                style={{ flex: 1, padding: '11px 0', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700, color: rightPanel === 'theme' ? '#6366f1' : 'rgba(255,255,255,0.35)', borderBottom: rightPanel === 'theme' ? '2px solid #6366f1' : '2px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
              >
                <Palette size={12} /> Tema
              </button>
            </div>

            {/* Panel content */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {rightPanel === 'section' ? (
                <SectionPanel
                  section={selectedSection}
                  onChange={updateSection}
                  onClose={() => setSelectedSectionId(null)}
                  onOpenMedia={openMediaPicker}
                  theme={theme}
                />
              ) : (
                <ThemeManager
                  theme={theme}
                  onChange={setTheme}
                  onSave={handleSaveTheme}
                  saving={savingTheme}
                />
              )}
            </div>

            {/* Media Library shortcut */}
            <div style={{ padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
              <button
                onClick={() => openMediaPicker(null)}
                style={{ width: '100%', padding: '8px', backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', cursor: 'pointer', color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}
              >
                <Image size={13} /> Buka Media Manager
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── SECTIONS ORDER PANEL (bottom bar) ───────────────────────────── */}
      {sections.length > 0 && (
        <div style={{ height: '48px', backgroundColor: '#080b13', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: '6px', padding: '0 16px', overflowX: 'auto', flexShrink: 0 }}>
          <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', flexShrink: 0, marginRight: '4px' }}>Sections:</span>
          {sections.map((s, i) => {
            const st = SECTION_TYPES.find(x => x.type === s.type);
            return (
              <button
                key={s.id}
                onClick={() => { setSelectedSectionId(s.id); setRightPanel('section'); setShowRightPanel(true); }}
                style={{ padding: '4px 10px', backgroundColor: selectedSectionId === s.id ? '#6366f1' : 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', cursor: 'pointer', color: '#fff', fontSize: '0.7rem', fontWeight: 600, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
              >
                {st?.Icon ? <st.Icon size={11} /> : <LayoutTemplate size={11} />}
                {st?.label || s.type}
              </button>
            );
          })}
          <button
            onClick={() => { const first = SECTION_TYPES[0]; addSection(first.type); }}
            style={{ padding: '4px 10px', backgroundColor: 'rgba(99,102,241,0.1)', border: '1px dashed rgba(99,102,241,0.4)', borderRadius: '6px', cursor: 'pointer', color: '#818cf8', fontSize: '0.7rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
          >
            <Plus size={10} /> Tambah
          </button>
        </div>
      )}

      {showMediaManager && (
        <MediaManager
          tenantSlug={tenantSlug}
          mediaLibrary={mediaLibrary}
          onPick={(url) => {
            if (mediaPickerCallback) mediaPickerCallback(url);
            setMediaPickerCallback(null);
            setShowMediaManager(false);
          }}
          onClose={() => {
            setMediaPickerCallback(null);
            setShowMediaManager(false);
          }}
          onRefresh={refreshMedia}
          apiBase={API_BASE}
        />
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
      `}</style>
    </div>
  );
};

const ctrlBtn = {
  padding: '4px 6px', backgroundColor: 'rgba(15,23,42,0.85)', border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '4px', cursor: 'pointer', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
};

export default StoreBuilder;
