import React from 'react';
import { Sun, Moon, Save, RefreshCw, Palette, Circle, Square, Type, MousePointer, Layout, MessageSquare } from 'lucide-react';

const FONT_OPTIONS = [
  { value: 'Outfit', label: 'Outfit (Modern)' },
  { value: 'Inter', label: 'Inter (Clean)' },
  { value: 'Poppins', label: 'Poppins (Friendly)' },
  { value: 'Raleway', label: 'Raleway (Elegant)' },
  { value: 'Space Grotesk', label: 'Space Grotesk (Tech)' },
];

const inputStyle = {
  width: '100%', padding: '8px 10px',
  backgroundColor: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '8px', color: '#f1f5f9', fontSize: '0.8rem',
  outline: 'none', boxSizing: 'border-box',
};

const labelStyle = {
  fontSize: '0.72rem', color: 'rgba(255,255,255,0.5)',
  fontWeight: 600, display: 'block', marginBottom: '4px',
};

const ColorRow = ({ label, propKey, theme, onChange }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: theme[propKey] || '#6366f1', border: '1px solid rgba(255,255,255,0.15)', flexShrink: 0 }} />
      <span style={{ color: '#e2e8f0', fontSize: '0.8rem' }}>{label}</span>
    </div>
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <input
        type="color"
        value={theme[propKey] || '#6366f1'}
        onChange={e => onChange(propKey, e.target.value)}
        style={{ width: '32px', height: '32px', border: 'none', background: 'none', cursor: 'pointer', padding: 0, borderRadius: '6px' }}
      />
      <span style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace', fontSize: '0.72rem' }}>
        {theme[propKey] || '#6366f1'}
      </span>
    </div>
  </div>
);

const SegmentedControl = ({ label, propKey, options, theme, onChange }) => (
  <div>
    <label style={labelStyle}>{label}</label>
    <div style={{ display: 'flex', gap: '4px' }}>
      {options.map(opt => (
        <button
          key={opt.value}
          onClick={() => onChange(propKey, opt.value)}
          style={{
            flex: 1, padding: '6px 4px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
            cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600,
            backgroundColor: theme[propKey] === opt.value ? (theme.primary_color || '#6366f1') : 'rgba(255,255,255,0.05)',
            color: theme[propKey] === opt.value ? '#fff' : 'rgba(255,255,255,0.5)',
            transition: 'all 0.15s',
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  </div>
);

/**
 * ThemeManager
 * Global theme configuration panel for the Store Builder.
 * Props:
 *   theme     — current theme config object
 *   onChange  — callback(updatedTheme)
 *   onSave    — callback to persist theme
 *   saving    — boolean loading state
 */
const ThemeManager = ({ theme = {}, onChange, onSave, saving = false }) => {
  const t = {
    primary_color:   '#6366f1',
    secondary_color: '#818cf8',
    button_color:    '#6366f1',
    header_color:    '#0f172a',
    footer_color:    '#0b0f19',
    bg_color:        '#0b0f19',
    text_color:      '#f1f5f9',
    border_radius:   'rounded',
    font_family:     'Outfit',
    font_size:       'md',
    shadow_style:    'soft',
    dark_mode:       true,
    ...theme,
  };

  const set = (key, value) => onChange({ ...t, [key]: value });

  return (
    <div style={{ padding: '0', display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{ padding: '16px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, color: '#fff', fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Palette size={15} style={{ color: '#818cf8' }} /> Global Theme
        </h3>
        <button
          onClick={onSave}
          disabled={saving}
          style={{
            padding: '7px 14px', backgroundColor: t.primary_color, border: 'none',
            borderRadius: '8px', color: '#fff', fontWeight: 700, fontSize: '0.75rem',
            cursor: saving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px',
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? <RefreshCw size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={12} />}
          Simpan
        </button>
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '20px' }}>

        {/* Dark/Light Mode */}
        <div>
          <label style={labelStyle}>MODE TAMPILAN</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => set('dark_mode', true)}
              style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700, backgroundColor: t.dark_mode ? t.primary_color : 'rgba(255,255,255,0.05)', color: '#fff' }}
            >
              <Moon size={14} /> Dark Mode
            </button>
            <button
              onClick={() => set('dark_mode', false)}
              style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 700, backgroundColor: !t.dark_mode ? '#f59e0b' : 'rgba(255,255,255,0.05)', color: !t.dark_mode ? '#fff' : 'rgba(255,255,255,0.5)' }}
            >
              <Sun size={14} /> Light Mode
            </button>
          </div>
        </div>

        {/* Color Palette */}
        <div>
          <label style={labelStyle}>PALET WARNA</label>
          <div style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', padding: '8px 12px' }}>
            <ColorRow label="Warna Utama" propKey="primary_color" theme={t} onChange={set} />
            <ColorRow label="Warna Sekunder" propKey="secondary_color" theme={t} onChange={set} />
            <ColorRow label="Warna Tombol" propKey="button_color" theme={t} onChange={set} />
            <ColorRow label="Warna Header" propKey="header_color" theme={t} onChange={set} />
            <ColorRow label="Warna Footer" propKey="footer_color" theme={t} onChange={set} />
            <ColorRow label="Warna Background" propKey="bg_color" theme={t} onChange={set} />
            <ColorRow label="Warna Teks" propKey="text_color" theme={t} onChange={set} />
          </div>
        </div>

        {/* Quick Palette Presets */}
        <div>
          <label style={labelStyle}>PRESET CEPAT</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            {[
              { name: 'Indigo Dark', primary_color: '#6366f1', bg_color: '#0b0f19', header_color: '#0f172a', footer_color: '#080b13', text_color: '#f1f5f9', dark_mode: true, button_color: '#6366f1', secondary_color: '#818cf8' },
              { name: 'Ocean Dark', primary_color: '#0ea5e9', bg_color: '#0a1929', header_color: '#0d2137', footer_color: '#071522', text_color: '#e0f2fe', dark_mode: true, button_color: '#0ea5e9', secondary_color: '#38bdf8' },
              { name: 'Green Dark', primary_color: '#10b981', bg_color: '#061a12', header_color: '#0a2a1e', footer_color: '#061510', text_color: '#d1fae5', dark_mode: true, button_color: '#10b981', secondary_color: '#34d399' },
              { name: 'Purple Dark', primary_color: '#a855f7', bg_color: '#13001f', header_color: '#1e0030', footer_color: '#0e0016', text_color: '#f3e8ff', dark_mode: true, button_color: '#a855f7', secondary_color: '#c084fc' },
              { name: 'Clean White', primary_color: '#6366f1', bg_color: '#f8fafc', header_color: '#ffffff', footer_color: '#f1f5f9', text_color: '#0f172a', dark_mode: false, button_color: '#6366f1', secondary_color: '#818cf8' },
              { name: 'Warm Light', primary_color: '#f59e0b', bg_color: '#fffbf0', header_color: '#ffffff', footer_color: '#fef3c7', text_color: '#1c1917', dark_mode: false, button_color: '#f59e0b', secondary_color: '#fbbf24' },
              { name: 'Rose Light', primary_color: '#e11d48', bg_color: '#fff5f7', header_color: '#ffffff', footer_color: '#ffe4e6', text_color: '#1a0010', dark_mode: false, button_color: '#e11d48', secondary_color: '#fb7185' },
              { name: 'Teal Light', primary_color: '#0d9488', bg_color: '#f0fdfb', header_color: '#ffffff', footer_color: '#ccfbf1', text_color: '#042f2e', dark_mode: false, button_color: '#0d9488', secondary_color: '#2dd4bf' },
            ].map((preset) => (
              <button
                key={preset.name}
                onClick={() => onChange({ ...t, ...preset })}
                style={{ padding: '8px 4px', backgroundColor: preset.bg_color, border: `2px solid ${preset.primary_color}`, borderRadius: '8px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}
                title={preset.name}
              >
                <div style={{ display: 'flex', gap: '2px' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: preset.primary_color }} />
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: preset.bg_color, border: `1px solid ${preset.primary_color}` }} />
                </div>
                <span style={{ color: preset.text_color, fontSize: '0.55rem', fontWeight: 700, textAlign: 'center', lineHeight: 1.2 }}>{preset.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Typography */}
        <div>
          <label style={labelStyle}>TIPOGRAFI</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Font Family</label>
              <select
                value={t.font_family}
                onChange={e => set('font_family', e.target.value)}
                style={inputStyle}
              >
                {FONT_OPTIONS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
              {/* Google Fonts preview */}
              <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: '0.7rem', marginTop: '4px' }}>
                Font dimuat otomatis dari Google Fonts.
              </p>
            </div>

            <SegmentedControl
              label="Ukuran Font"
              propKey="font_size"
              options={[{ value: 'sm', label: 'Kecil' }, { value: 'md', label: 'Sedang' }, { value: 'lg', label: 'Besar' }]}
              theme={t} onChange={set}
            />
          </div>
        </div>

        {/* Border Radius */}
        <SegmentedControl
          label="SUDUT BORDER (BORDER RADIUS)"
          propKey="border_radius"
          options={[{ value: 'sharp', label: 'Sharp' }, { value: 'rounded', label: 'Round' }, { value: 'pill', label: 'Pill' }]}
          theme={t} onChange={set}
        />

        {/* Shadow */}
        <SegmentedControl
          label="GAYA BAYANGAN (SHADOW)"
          propKey="shadow_style"
          options={[{ value: 'none', label: 'None' }, { value: 'soft', label: 'Soft' }, { value: 'strong', label: 'Strong' }]}
          theme={t} onChange={set}
        />

        {/* Live Preview swatch */}
        <div>
          <label style={labelStyle}>PREVIEW KOMBINASI</label>
          <div style={{
            padding: '16px', backgroundColor: t.bg_color, borderRadius: '10px',
            border: '1px solid rgba(255,255,255,0.08)', fontFamily: t.font_family + ', sans-serif',
          }}>
            <div style={{ backgroundColor: t.header_color, padding: '8px 12px', borderRadius: '6px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: t.text_color, fontWeight: 700, fontSize: '0.75rem' }}>Demo Toko</span>
              <div style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: t.primary_color }} />
            </div>
            <p style={{ color: t.text_color, fontSize: '0.8rem', fontWeight: 700, margin: '0 0 4px' }}>Judul Produk</p>
            <p style={{ color: t.secondary_color, fontSize: '0.72rem', margin: '0 0 8px' }}>Rp 150.000</p>
            <button style={{ padding: '6px 14px', backgroundColor: t.button_color, color: '#fff', border: 'none', borderRadius: t.border_radius === 'sharp' ? '2px' : t.border_radius === 'pill' ? '999px' : '8px', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
              Beli Sekarang
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ThemeManager;
