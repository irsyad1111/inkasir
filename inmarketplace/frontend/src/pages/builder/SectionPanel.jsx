import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2, Image, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

/**
 * SectionPanel
 * Right-side panel in the Store Builder for editing a selected section's props.
 * Props:
 *   section      — the currently selected section object { id, type, props }
 *   onChange     — callback(updatedSection) called on every prop change
 *   onClose      — callback to deselect the section
 *   onOpenMedia  — callback to open the MediaManager modal and pick an image
 *   theme        — global theme for accent colors
 */
const SectionPanel = ({ section, onChange, onClose, onOpenMedia, theme = {} }) => {
  const accentColor = theme.primary_color || '#6366f1';
  const [openAccordion, setOpenAccordion] = useState('main');

  if (!section) {
    return (
      <div style={{ padding: '24px', color: 'rgba(255,255,255,0.3)', fontSize: '0.8rem', textAlign: 'center' }}>
        <div style={{ fontSize: '2rem', marginBottom: '8px' }}>👈</div>
        Pilih section di canvas untuk mengeditnya
      </div>
    );
  }

  const p = section.props || {};

  const set = (key, value) => {
    onChange({ ...section, props: { ...p, [key]: value } });
  };

  const inputStyle = {
    width: '100%', padding: '8px 10px', backgroundColor: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
    color: '#f1f5f9', fontSize: '0.8rem', outline: 'none', boxSizing: 'border-box',
  };

  const labelStyle = { fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)', fontWeight: 600, display: 'block', marginBottom: '4px' };

  const Accordion = ({ id, title, children }) => (
    <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <button
        onClick={() => setOpenAccordion(openAccordion === id ? null : id)}
        style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', background: 'none', border: 'none', color: '#fff', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
      >
        {title}
        {openAccordion === id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {openAccordion === id && (
        <div style={{ padding: '4px 16px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {children}
        </div>
      )}
    </div>
  );

  const Field = ({ label, children }) => (
    <div><label style={labelStyle}>{label}</label>{children}</div>
  );

  const TextInput = ({ label, propKey, placeholder, type = 'text' }) => (
    <Field label={label}>
      <input type={type} value={p[propKey] || ''} onChange={e => set(propKey, e.target.value)}
        placeholder={placeholder} style={inputStyle}
      />
    </Field>
  );

  const TextArea = ({ label, propKey, placeholder, rows = 3 }) => (
    <Field label={label}>
      <textarea value={p[propKey] || ''} onChange={e => set(propKey, e.target.value)}
        placeholder={placeholder} rows={rows}
        style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
      />
    </Field>
  );

  const ColorPicker = ({ label, propKey, defaultValue = '#6366f1' }) => (
    <Field label={label}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <input type="color" value={p[propKey] || defaultValue} onChange={e => set(propKey, e.target.value)}
          style={{ width: '36px', height: '36px', border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
        />
        <span style={{ color: '#f1f5f9', fontSize: '0.78rem', fontFamily: 'monospace' }}>{p[propKey] || defaultValue}</span>
      </div>
    </Field>
  );

  const RangeInput = ({ label, propKey, min = 0, max = 1, step = 0.05, defaultValue = 0.5 }) => (
    <Field label={`${label}: ${parseFloat(p[propKey] ?? defaultValue).toFixed(2)}`}>
      <input type="range" min={min} max={max} step={step} value={p[propKey] ?? defaultValue}
        onChange={e => set(propKey, parseFloat(e.target.value))}
        style={{ width: '100%', accentColor }}
      />
    </Field>
  );

  const NumberInput = ({ label, propKey, min = 1, max = 100, defaultValue = 4 }) => (
    <Field label={label}>
      <input type="number" min={min} max={max} value={p[propKey] ?? defaultValue}
        onChange={e => set(propKey, parseInt(e.target.value))} style={{ ...inputStyle, width: '80px' }}
      />
    </Field>
  );

  const Toggle = ({ label, propKey }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ color: '#f1f5f9', fontSize: '0.8rem' }}>{label}</span>
      <button
        onClick={() => set(propKey, !p[propKey])}
        style={{
          width: '40px', height: '22px', borderRadius: '999px', border: 'none', cursor: 'pointer',
          backgroundColor: p[propKey] ? accentColor : 'rgba(255,255,255,0.1)',
          position: 'relative', transition: 'background 0.2s',
        }}
      >
        <div style={{
          position: 'absolute', top: '3px', left: p[propKey] ? '20px' : '3px',
          width: '16px', height: '16px', borderRadius: '50%', backgroundColor: '#fff',
          transition: 'left 0.2s',
        }} />
      </button>
    </div>
  );

  const ImagePicker = ({ label, propKey }) => (
    <Field label={label}>
      <div style={{ display: 'flex', gap: '8px' }}>
        <input type="text" value={p[propKey] || ''} onChange={e => set(propKey, e.target.value)}
          placeholder="URL gambar atau pilih dari Media" style={{ ...inputStyle, flex: 1 }}
        />
        <button
          onClick={() => onOpenMedia && onOpenMedia((url) => set(propKey, url))}
          style={{ padding: '8px 10px', backgroundColor: accentColor, border: 'none', borderRadius: '8px', color: '#fff', cursor: 'pointer', flexShrink: 0 }}
          title="Pilih dari Media Manager"
        >
          <Image size={14} />
        </button>
      </div>
      {p[propKey] && (
        <img src={p[propKey]} alt="" style={{ marginTop: '6px', width: '100%', height: '80px', objectFit: 'cover', borderRadius: '6px' }} />
      )}
    </Field>
  );

  const AlignPicker = ({ label, propKey }) => {
    const options = [
      { val: 'left', icon: <AlignLeft size={13} /> },
      { val: 'center', icon: <AlignCenter size={13} /> },
      { val: 'right', icon: <AlignRight size={13} /> },
    ];
    return (
      <Field label={label}>
        <div style={{ display: 'flex', gap: '4px' }}>
          {options.map(opt => (
            <button key={opt.val} onClick={() => set(propKey, opt.val)}
              style={{ flex: 1, padding: '6px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', cursor: 'pointer',
                backgroundColor: (p[propKey] || 'left') === opt.val ? accentColor : 'rgba(255,255,255,0.05)',
                color: '#fff', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
            >
              {opt.icon}
            </button>
          ))}
        </div>
      </Field>
    );
  };

  const LinkDestinationSelector = ({ label, propKey }) => {
    const predefined = [
      { label: 'Merchant Dashboard', val: '#/dashboard' },
      { label: 'Daftar Produk / Katalog', val: '#/products' },
      { label: 'Home / Beranda', val: '#/' },
      { label: 'Custom Link...', val: 'custom' },
    ];
    
    const isCustom = !predefined.some(opt => opt.val === p[propKey]) && p[propKey] !== undefined && p[propKey] !== '';
    const selectVal = isCustom ? 'custom' : (p[propKey] || '#/');
    
    return (
      <Field label={label}>
        <select
          value={selectVal}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'custom') {
              set(propKey, '');
            } else {
              set(propKey, v);
            }
          }}
          style={inputStyle}
        >
          {predefined.map(opt => (
            <option key={opt.val} value={opt.val} style={{ backgroundColor: '#080b13', color: '#fff' }}>
              {opt.label}
            </option>
          ))}
        </select>
        {(selectVal === 'custom' || isCustom) && (
          <input
            type="text"
            value={p[propKey] || ''}
            onChange={(e) => set(propKey, e.target.value)}
            placeholder="Masukkan URL custom (misal: https://google.com)"
            style={{ ...inputStyle, marginTop: '6px' }}
          />
        )}
      </Field>
    );
  };

  // ─── HERO BANNER ──────────────────────────────────────────────────────────
  if (section.type === 'hero_banner') {
    return (
      <div>
        <Accordion id="main" title="Konten Utama">
          <TextInput label="Judul Hero" propKey="title" placeholder="Selamat Datang di Toko Kami" />
          <TextArea label="Subjudul" propKey="subtitle" placeholder="Deskripsi singkat toko Anda..." />
          <TextInput label="Teks Tombol" propKey="button_text" placeholder="Belanja Sekarang" />
          <TextInput label="URL Tombol" propKey="button_url" placeholder="#produk" />
          <AlignPicker label="Posisi Teks" propKey="text_align" />
        </Accordion>
        <Accordion id="visual" title="Tampilan & Background">
          <ImagePicker label="Gambar Background" propKey="bg_image" />
          <ColorPicker label="Warna Overlay" propKey="overlay_color" defaultValue="#000000" />
          <RangeInput label="Opasitas Overlay" propKey="overlay_opacity" min={0} max={1} step={0.05} defaultValue={0.5} />
        </Accordion>
      </div>
    );
  }

  // ─── PRODUCT GRID ─────────────────────────────────────────────────────────
  if (section.type === 'product_grid') {
    return (
      <div>
        <Accordion id="main" title="Pengaturan Grid Produk">
          <TextInput label="Judul Section" propKey="title" placeholder="Produk Unggulan" />
          <NumberInput label="Jumlah Produk Ditampilkan" propKey="limit" min={1} max={50} defaultValue={8} />
          <NumberInput label="Jumlah Kolom" propKey="columns" min={1} max={6} defaultValue={4} />
          <Toggle label="Tampilkan Harga" propKey="show_price" />
          <Toggle label="Tampilkan Stok" propKey="show_stock" />
        </Accordion>
      </div>
    );
  }

  // ─── CATEGORY LIST ────────────────────────────────────────────────────────
  if (section.type === 'category_list') {
    return (
      <div>
        <Accordion id="main" title="Pengaturan Kategori">
          <TextInput label="Judul Section" propKey="title" placeholder="Kategori Produk" />
        </Accordion>
      </div>
    );
  }

  // ─── PROMO BANNER ─────────────────────────────────────────────────────────
  if (section.type === 'promo_banner') {
    return (
      <div>
        <Accordion id="main" title="Konten Promo">
          <TextInput label="Badge (opsional)" propKey="badge" placeholder="FLASH SALE" />
          <TextInput label="Judul" propKey="title" placeholder="Diskon 50% Hari Ini!" />
          <TextInput label="Subjudul" propKey="subtitle" placeholder="Penawaran terbatas, segera pesan!" />
          <TextInput label="Teks Tombol" propKey="button_text" placeholder="Klaim Sekarang" />
          <TextInput label="URL Tombol" propKey="button_url" placeholder="#" />
          <AlignPicker label="Posisi Teks" propKey="text_align" />
        </Accordion>
        <Accordion id="visual" title="Tampilan & Background">
          <ImagePicker label="Gambar Background (opsional)" propKey="bg_image" />
          <ColorPicker label="Warna Background" propKey="bg_color" defaultValue="#6366f1" />
          {p.bg_image && <ColorPicker label="Warna Overlay" propKey="overlay_color" defaultValue="#000000" />}
          {p.bg_image && <RangeInput label="Opasitas Overlay" propKey="overlay_opacity" defaultValue={0.5} />}
        </Accordion>
      </div>
    );
  }

  // ─── FEATURE LIST ─────────────────────────────────────────────────────────
  if (section.type === 'feature_list') {
    const features = p.features || [
      { icon: 'truck', title: 'Pengiriman Cepat', desc: 'Dikirim dalam 1-3 hari kerja.' },
      { icon: 'shield', title: 'Produk Terjamin', desc: 'Kualitas terjaga & bergaransi.' },
    ];

    const updateFeature = (idx, key, val) => {
      const updated = [...features];
      updated[idx] = { ...updated[idx], [key]: val };
      set('features', updated);
    };

    const addFeature = () => set('features', [...features, { icon: 'zap', title: 'Fitur Baru', desc: 'Deskripsi fitur...' }]);
    const removeFeature = (idx) => set('features', features.filter((_, i) => i !== idx));

    return (
      <div>
        <Accordion id="main" title="Pengaturan USP">
          <TextInput label="Judul Section" propKey="title" placeholder="Keunggulan Kami" />
        </Accordion>
        <Accordion id="items" title={`Item Keunggulan (${features.length})`}>
          {features.map((f, i) => (
            <div key={i} style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#fff', fontSize: '0.75rem', fontWeight: 700 }}>Item {i + 1}</span>
                <button onClick={() => removeFeature(i)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}><Trash2 size={12} /></button>
              </div>
              <div><label style={labelStyle}>Ikon (truck/shield/heart/zap)</label>
                <select value={f.icon || 'zap'} onChange={e => updateFeature(i, 'icon', e.target.value)} style={{ ...inputStyle }}>
                  {['truck', 'shield', 'heart', 'zap'].map(ic => <option key={ic} value={ic}>{ic}</option>)}
                </select>
              </div>
              <div><label style={labelStyle}>Judul</label><input type="text" value={f.title || ''} onChange={e => updateFeature(i, 'title', e.target.value)} style={inputStyle} /></div>
              <div><label style={labelStyle}>Deskripsi</label><input type="text" value={f.desc || ''} onChange={e => updateFeature(i, 'desc', e.target.value)} style={inputStyle} /></div>
            </div>
          ))}
          <button onClick={addFeature} style={{ padding: '8px', backgroundColor: accentColor + '22', border: `1px dashed ${accentColor}`, borderRadius: '8px', color: accentColor, cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
            <Plus size={12} /> Tambah Item
          </button>
        </Accordion>
      </div>
    );
  }

  // ─── TESTIMONIAL ──────────────────────────────────────────────────────────
  if (section.type === 'testimonial') {
    const reviews = p.testimonials || [];

    const updateReview = (idx, key, val) => {
      const updated = [...reviews];
      updated[idx] = { ...updated[idx], [key]: val };
      set('testimonials', updated);
    };

    const addReview = () => set('testimonials', [...reviews, { name: 'Pelanggan', rating: 5, text: 'Produk bagus!' }]);
    const removeReview = (idx) => set('testimonials', reviews.filter((_, i) => i !== idx));

    return (
      <div>
        <Accordion id="main" title="Pengaturan Testimoni">
          <TextInput label="Judul Section" propKey="title" placeholder="Kata Mereka" />
        </Accordion>
        <Accordion id="items" title={`Ulasan (${reviews.length})`}>
          {reviews.map((r, i) => (
            <div key={i} style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#fff', fontSize: '0.75rem', fontWeight: 700 }}>Ulasan {i + 1}</span>
                <button onClick={() => removeReview(i)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}><Trash2 size={12} /></button>
              </div>
              <div><label style={labelStyle}>Nama</label><input type="text" value={r.name || ''} onChange={e => updateReview(i, 'name', e.target.value)} style={inputStyle} /></div>
              <div>
                <label style={labelStyle}>Rating (1-5)</label>
                <input type="number" min={1} max={5} value={r.rating || 5} onChange={e => updateReview(i, 'rating', parseInt(e.target.value))} style={{ ...inputStyle, width: '60px' }} />
              </div>
              <div><label style={labelStyle}>Teks Ulasan</label><textarea rows={2} value={r.text || ''} onChange={e => updateReview(i, 'text', e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} /></div>
            </div>
          ))}
          <button onClick={addReview} style={{ padding: '8px', backgroundColor: accentColor + '22', border: `1px dashed ${accentColor}`, borderRadius: '8px', color: accentColor, cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
            <Plus size={12} /> Tambah Ulasan
          </button>
        </Accordion>
      </div>
    );
  }

  // ─── TEXT BLOCK ───────────────────────────────────────────────────────────
  if (section.type === 'text_block') {
    return (
      <div>
        <Accordion id="main" title="Konten Teks">
          <TextInput label="Judul (opsional)" propKey="title" placeholder="Tentang Toko Kami" />
          <Field label="Konten HTML (bold, italic, link diizinkan)">
            <textarea
              value={p.content || ''}
              onChange={e => set('content', e.target.value)}
              rows={8}
              placeholder="<p>Tuliskan deskripsi toko Anda di sini. Anda bisa menggunakan <b>tag HTML</b> sederhana.</p>"
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
            />
          </Field>
        </Accordion>
      </div>
    );
  }

  // ─── CONTACT INFO ─────────────────────────────────────────────────────────
  if (section.type === 'contact_info') {
    return (
      <div>
        <Accordion id="main" title="Informasi Kontak">
          <TextInput label="Judul Section" propKey="title" placeholder="Hubungi Kami" />
          <TextArea label="Alamat" propKey="address" placeholder="Jl. Contoh No. 1, Kota, Provinsi" rows={2} />
          <TextInput label="Nomor Telepon" propKey="phone" placeholder="0812-3456-7890" />
          <TextInput label="Jam Operasional" propKey="hours" placeholder="Senin - Sabtu, 08.00 - 17.00 WIB" />
          <TextInput label="Nomor WhatsApp (tanpa +)" propKey="whatsapp" placeholder="628123456789" />
        </Accordion>
      </div>
    );
  }

  // ─── SPACER ───────────────────────────────────────────────────────────────
  if (section.type === 'spacer') {
    return (
      <div>
        <Accordion id="main" title="Pengaturan Spacer">
          <NumberInput label="Tinggi (px)" propKey="height" min={8} max={300} defaultValue={40} />
          <Toggle label="Background Transparan" propKey="bg_transparent" />
        </Accordion>
      </div>
    );
  }

  // ─── TEXT LINK ────────────────────────────────────────────────────────────
  if (section.type === 'text_link') {
    return (
      <div>
        <Accordion id="main" title="Konten Teks & Link">
          <TextInput label="Judul (opsional)" propKey="title" placeholder="Informasi Toko" />
          <TextArea label="Teks Pemberitahuan" propKey="text" placeholder="Tulis teks atau pengumuman di sini..." rows={4} />
          <TextInput label="Teks Link / Tombol" propKey="link_text" placeholder="Buka Halaman" />
          <LinkDestinationSelector label="Tujuan Link" propKey="link_url" />
          <AlignPicker label="Posisi Teks & Tombol" propKey="alignment" />
        </Accordion>
      </div>
    );
  }

  return (
    <div style={{ padding: '16px', color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>
      Tidak ada pengaturan untuk section type "{section.type}"
    </div>
  );
};

export default SectionPanel;
