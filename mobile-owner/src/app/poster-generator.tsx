import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity,
  TextInput as RNTextInput, Platform, Animated, Dimensions
} from 'react-native';
import { Text, Snackbar, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import api from '../services/api';
import { DEFAULT_POSTER_BG } from '../utils/defaultPosterBg';
import { MODERN_02_BG } from '../utils/modern02Bg';
import { MODERN_03_BG } from '../utils/modern03Bg';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_W } = Dimensions.get('window');
const BRAND = '#f06209';

const THEMES = [
  {
    id: 'modern_01',
    name: 'Modern 01',
    icon: 'star',
    gradient: ['#ffe5d9', '#ffcab0'] as [string, string],
    bgImage: DEFAULT_POSTER_BG,
    colors: {
      bg1: '#fff4ed',
      bg2: '#ffd8c2',
      accent: '#f06209',
      accent2: '#ff8c42',
      card: 'rgba(255, 255, 255, 0.85)',
      text: '#2a1c15',
      subtext: '#6b5a50',
      price: '#f06209',
      storeName: '#ffffff',
      headerTagline: '#ffe5d9',
      dateText: '#ffffff',
      dateBg: 'rgba(255, 255, 255, 0.2)',
      dateBorder: 'rgba(255, 255, 255, 0.3)'
    }
  },
  {
    id: 'modern_02',
    name: 'Modern 02',
    icon: 'palette',
    gradient: ['#e6f0ed', '#c7ded6'] as [string, string],
    bgImage: MODERN_02_BG,
    colors: {
      bg1: '#e6f0ed',
      bg2: '#c7ded6',
      accent: '#0f5a47', // Emerald green
      accent2: '#c3a166', // Gold accent
      card: 'rgba(255, 255, 255, 0.88)',
      text: '#1c2e24',
      subtext: '#596c61',
      price: '#0f5a47',
      storeName: '#ffffff',
      headerTagline: '#d4e3dc',
      dateText: '#ffffff',
      dateBg: 'rgba(15, 90, 71, 0.25)',
      dateBorder: 'rgba(15, 90, 71, 0.4)'
    }
  },
  {
    id: 'modern_03',
    name: 'Modern 03',
    icon: 'image-outline',
    gradient: ['#e2ebf0', '#cfd9df'] as [string, string],
    bgImage: MODERN_03_BG,
    colors: {
      bg1: '#e2ebf0',
      bg2: '#cfd9df',
      accent: '#08483b', // Deep green
      accent2: '#f06209',
      card: 'transparent',
      text: '#1c2e24',
      subtext: '#596c61',
      price: '#08483b',
      storeName: '#ffffff',
      headerTagline: '#d4e3dc',
      dateText: '#ffffff',
      dateBg: 'rgba(15, 90, 71, 0.25)',
      dateBorder: 'rgba(15, 90, 71, 0.4)'
    }
  }
];

const formatRp = (val: number | string) => {
  const num = typeof val === 'string' ? parseFloat(String(val)) : val;
  if (isNaN(num)) return 'Rp 0';
  return 'Rp ' + Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

// Injects html2canvas from CDN and auto-captures the poster as base64 PNG on load
function buildPosterHTML(products: any[], theme: typeof THEMES[0], storeName: string, tagline: string, promoText: string, storeAddress: string, forCapture = false) {
  const c = theme.colors;
  const now = new Date();
  const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const isTableLayout = theme.id === 'modern_01' || theme.id === 'modern_02';

  // html2canvas capture script injected only when exporting
  const captureScript = forCapture ? `
  <script>
    window.addEventListener('load', function() {
      // Wait for fonts/orbs
      setTimeout(function() {
        html2canvas(document.body, {
          width: 1080, height: 1920,
          scale: 1,
          useCORS: true,
          logging: false,
          backgroundColor: null
        }).then(function(canvas) {
          var base64 = canvas.toDataURL('image/png', 1.0);
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PNG_CAPTURE', data: base64 }));
        }).catch(function(err) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PNG_ERROR', message: err.message }));
        });
      }, 600);
    });
  </script>` : '';

  const backgroundStyle = theme.bgImage
    ? `background-image:url(${theme.bgImage});background-size:1080px 1920px;background-position:center;background-repeat:no-repeat;`
    : `background:linear-gradient(160deg,${c.bg1} 0%,${c.bg2} 60%,${c.bg1} 100%);`;

  const orbsStyle = theme.bgImage ? 'display:none;' : '';
  const gridStyle = theme.bgImage ? 'display:none;' : '';

  let contentHtml = '';
  if (isTableLayout) {
    const tableRows = products.slice(0, 15).map((p, i) => `
      <tr>
        <td class="col-no">${i + 1}</td>
        <td class="col-name">${p.name || ''}${p.is_bundle ? ' <span class="badge-bundle">Paket</span>' : ''}</td>
        <td class="col-price">${formatRp(p.sell_price || p.price || 0)}</td>
      </tr>
    `).join('');

    contentHtml = `
      <div class="store-info-box">
        <div class="info-row">
          <div class="info-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </div>
          <div class="info-label">Nama Toko</div>
          <div class="info-divider">:</div>
          <div class="info-value">${storeName || '-'}</div>
        </div>
        <div class="info-row">
          <div class="info-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
          </div>
          <div class="info-label">Alamat Toko</div>
          <div class="info-divider">:</div>
          <div class="info-value">${storeAddress || '-'}</div>
        </div>
      </div>

      <table class="pricelist-table">
        <thead>
          <tr>
            <th class="col-no">No</th>
            <th class="col-name">Nama Produk</th>
            <th class="col-price">Harga</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>

      <div class="thank-you-section">
        <div class="thank-you-title">Terima Kasih <span style="font-size: 38px; vertical-align: middle;">🧡🧡</span></div>
        <div class="thank-you-sub">Selamat Berbelanja!</div>
        <div class="thank-you-line"></div>
      </div>
    `;
  } else {
    const tableRows = products.slice(0, 15).map((p, i) => `
      <tr>
        <td class="col-no-03"><span class="number-circle-03">${i + 1}</span></td>
        <td class="col-name-03">${p.name || ''}${p.is_bundle ? ' <span class="badge-bundle-03">Paket</span>' : ''}</td>
        <td class="col-price-03">${formatRp(p.sell_price || p.price || 0)}</td>
      </tr>
    `).join('');

    contentHtml = `
      <div class="tagline-03">${tagline || 'Belanja Hemat, Kualitas Terjamin!'}</div>

      <div class="store-info-03">
        <div class="info-tag-03">INFORMASI TOKO</div>
        
        <div class="info-row-03 row-name-03">
          <div class="info-label-03">NAMA TOKO</div>
          <div class="info-value-03">${storeName || 'Toko Anda'}</div>
        </div>

        <div class="info-row-03 row-address-03">
          <div class="info-label-03">ALAMAT TOKO</div>
          <div class="info-value-03">${storeAddress || 'Padenganploso'}</div>
        </div>

        <div class="info-thanks-container-03">
          <div class="info-thanks-title-03">Terima Kasih</div>
          <div class="info-thanks-sub-03">Selamat Berbelanja!</div>
        </div>
      </div>

      <table class="pricelist-table-03">
        <tbody>
          ${tableRows}
        </tbody>
      </table>

      <div class="footer-slogans-03">
        <div class="slogan-03 slogan-03-1">
          <div>Harga Terjangkau</div>
          <div class="slogan-sub-03">Kualitas Terbaik</div>
        </div>
        <div class="slogan-03 slogan-03-2">
          <div>Produk Original</div>
          <div class="slogan-sub-03">100% Terjamin</div>
        </div>
        <div class="slogan-03 slogan-03-3">
          <div>Pelayanan Ramah</div>
          <div class="slogan-sub-03">Belanja Nyaman</div>
        </div>
      </div>
    `;
  }

  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=1080"/>
${forCapture ? '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>' : ''}
<style>
@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Outfit:wght@400;600;700;800;900&display=swap');
*{margin:0;padding:0;box-sizing:border-box}
html,body{margin:0;padding:0;width:1080px;height:1920px;overflow:hidden;font-family:'Outfit',system-ui,-apple-system,sans-serif;${backgroundStyle}color:${c.text};position:relative}
.orb{position:absolute;border-radius:50%;filter:blur(120px);opacity:.35;pointer-events:none;${orbsStyle}}
.orb-1{width:600px;height:600px;background:${c.accent};top:-100px;left:-150px}
.orb-2{width:500px;height:500px;background:${c.accent2};bottom:200px;right:-100px}
.grid{position:absolute;inset:0;background-image:linear-gradient(${c.accent}12 1px,transparent 1px),linear-gradient(90deg,${c.accent}12 1px,transparent 1px);background-size:80px 80px;${gridStyle}}
.wrapper{position:relative;z-index:10;width:100%;height:100%;display:flex;flex-direction:column;padding:60px 64px 56px}
.header{display:flex;align-items:center;justify-content:space-between;margin-bottom:48px}
.store-badge{display:flex;align-items:center;gap:18px}
.store-icon{width:88px;height:88px;background:${c.accent}30;border:2.5px solid ${c.accent};border-radius:24px;display:flex;align-items:center;justify-content:center;font-size:44px}
.store-name{font-size:36px;font-weight:900;color:${c.storeName};letter-spacing:-.5px;line-height:1.1}
.store-tagline{font-size:18px;color:${(theme as any).colors.headerTagline || c.subtext};margin-top:4px}
.date-badge{background:${(theme as any).colors.dateBg || c.card};border:1px solid ${(theme as any).colors.dateBorder || c.accent + '40'};border-radius:14px;padding:12px 22px;font-size:17px;color:${(theme as any).colors.dateText || c.subtext};font-weight:600}
.hero{text-align:center;margin-bottom:48px}
.hero-label{display:inline-block;background:${c.accent}25;border:1px solid ${c.accent}60;color:${c.accent2};font-size:18px;font-weight:700;letter-spacing:3px;text-transform:uppercase;padding:8px 24px;border-radius:40px;margin-bottom:20px}
.hero-title{font-size:100px;font-weight:900;line-height:1;letter-spacing:-2px;background:linear-gradient(135deg,${c.text} 0%,${c.accent2} 60%,${c.accent} 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:16px}
.hero-sub{font-size:26px;color:${c.subtext}}
.promo-banner{background:linear-gradient(90deg,${c.accent} 0%,${c.accent2} 100%);border-radius:20px;padding:22px 40px;margin-bottom:40px;display:flex;align-items:center;justify-content:center;gap:16px;box-shadow:0 8px 40px ${c.accent}50}
.promo-text{font-size:28px;font-weight:800;color:#fff}
.section-title{font-size:22px;font-weight:700;color:${c.subtext};letter-spacing:2.5px;text-transform:uppercase;margin-bottom:20px;display:flex;align-items:center;gap:12px}
.section-title::after{content:'';flex:1;height:1px;background:${c.accent}40}
.product-card{display:flex;align-items:center;gap:20px;background:${c.card};border:1px solid ${c.accent}25;border-radius:18px;padding:22px 28px;margin-bottom:14px;position:relative;overflow:hidden}
.product-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(180deg,${c.accent} 0%,${c.accent2} 100%);border-radius:4px 0 0 4px}
.prod-num{font-size:22px;font-weight:900;color:${c.accent};min-width:42px;opacity:.7}
.prod-info{flex:1}
.prod-name{font-size:28px;font-weight:800;color:${c.text};line-height:1.2;margin-bottom:4px}
.prod-cat{font-size:17px;color:${c.subtext}}
.prod-price{font-size:30px;font-weight:900;color:${c.price};white-space:nowrap}
.footer{margin-top:auto;padding-top:32px;border-top:1px solid ${c.accent}25;display:flex;align-items:center;justify-content:space-between}
.footer-dot{width:10px;height:10px;border-radius:50%;background:${c.accent}}
.footer-info{font-size:18px;color:${c.subtext};font-weight:500}
.footer-brand{display:flex;align-items:center;gap:10px;background:${c.card};border:1px solid ${c.accent}30;border-radius:40px;padding:10px 22px}
.footer-brand-text{font-size:17px;font-weight:700;color:${c.accent2}}

/* Default Theme Custom Header */
.header-default {
  text-align: center;
  margin-top: 20px;
  margin-bottom: 24px;
}
.pricelist-main-title {
  font-size: 78px;
  font-weight: 900;
  color: #1e293b;
  letter-spacing: 6px;
  line-height: 1;
}
.pricelist-sub-title {
  font-size: 64px;
  font-weight: 900;
  color: ${c.accent};
  letter-spacing: 4px;
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Store info */
.store-info-box {
  background: #ffffff;
  border: 2.5px solid ${c.accent};
  border-radius: 28px;
  padding: 16px 28px;
  margin-bottom: 28px;
  width: 100%;
}
.info-row {
  display: flex;
  align-items: center;
  padding: 10px 0;
}
.info-row:not(:last-child) {
  border-bottom: 1.5px solid ${c.accent}30;
}
.info-icon {
  width: 44px;
  height: 44px;
  background: ${c.accent};
  color: #ffffff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  margin-right: 20px;
}
.info-label {
  font-size: 22px;
  font-weight: 800;
  color: #1e293b;
  width: 160px;
}
.info-divider {
  font-size: 22px;
  font-weight: 800;
  color: #1e293b;
  margin-right: 12px;
}
.info-value {
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
}

/* Table Pricelist */
.pricelist-table {
  width: 100%;
  border-collapse: collapse;
  background: #ffffff;
  border: 2.5px solid ${c.accent};
  border-radius: 28px;
  overflow: hidden;
  margin-bottom: 28px;
}
.pricelist-table th {
  background: ${c.accent};
  color: #ffffff;
  font-size: 22px;
  font-weight: 900;
  padding: 16px 18px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.pricelist-table td {
  padding: 14px 18px;
  font-size: 22px;
  font-weight: 700;
  color: #2a1c15;
  border-bottom: 1.5px solid ${c.accent}30;
}
.pricelist-table tr:last-child td {
  border-bottom: none;
}
.col-no {
  width: 90px;
  text-align: center;
  border-right: 2.5px solid ${c.accent}30;
}
.col-name {
  text-align: left;
  border-right: 2.5px solid ${c.accent}30;
}
.col-price {
  width: 280px;
  text-align: right;
  padding-right: 28px !important;
  font-weight: 900;
  color: ${c.price};
}
.badge-bundle {
  background: ${c.accent}15;
  color: ${c.accent};
  font-size: 14px;
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 8px;
  font-weight: 800;
  text-transform: uppercase;
}

/* Thank you section */
.thank-you-section {
  text-align: center;
  margin-top: auto;
  padding-bottom: 20px;
}
.thank-you-title {
  font-family: 'Caveat', cursive;
  font-size: 56px;
  color: ${c.accent};
  font-weight: 700;
  margin-bottom: 2px;
}
.thank-you-sub {
  font-size: 22px;
  font-weight: 800;
  color: #1e293b;
  margin-bottom: 10px;
}
.thank-you-line {
  width: 160px;
  height: 4px;
  background: ${c.accent};
  border-radius: 2px;
  margin: 0 auto;
}

/* Modern 03 Layout Overrides */
.wrapper-absolute {
  position: relative;
  width: 1080px;
  height: 1920px;
}
.tagline-03 {
  position: absolute;
  top: 500px;
  left: 64px;
  width: 500px;
  font-size: 22px;
  font-weight: 800;
  color: #2a1c15;
}
.store-info-03 {
  position: absolute;
  top: 40px;
  left: 580px;
  width: 480px;
  height: 380px;
}
.info-tag-03 {
  position: absolute;
  top: 10px;
  left: 172px;
  width: 220px;
  height: 34px;
  background-color: #f59e0b;
  color: #ffffff;
  font-size: 14px;
  font-weight: 900;
  border-radius: 17px;
  display: flex;
  align-items: center;
  justify-content: center;
  letter-spacing: 0.5px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}
.info-row-03 {
  position: absolute;
  left: 180px;
  display: flex;
  flex-direction: column;
}
.row-name-03 {
  top: 104px;
}
.row-address-03 {
  top: 254px;
}
.info-label-03 {
  font-size: 30px;
  font-weight: 900;
  color: #f59e0b;
  letter-spacing: 0.5px;
}
.info-value-03 {
  font-size: 30px;
  font-weight: 800;
  color: #ffffff;
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 300px;
}
.info-thanks-container-03 {
  position: absolute;
  top: 282px;
  left: 220px;
  display: none;
  flex-direction: column;
}
.info-thanks-title-03 {
  font-family: 'Caveat', cursive;
  font-size: 38px;
  font-weight: 700;
  color: #f59e0b;
  line-height: 1;
}
.info-thanks-sub-03 {
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
  margin-top: 2px;
}

.pricelist-table-03 {
  position: absolute;
  top: 630px;
  left: 64px;
  width: 952px;
  border-collapse: collapse;
  background: transparent;
}
.pricelist-table-03 td {
  height: 83.33px;
  padding: 0 20px;
  font-size: 22px;
  font-weight: 700;
  color: #1c2e24;
  border: none;
  vertical-align: middle;
}
.col-no-03 {
  width: 118px;
  text-align: center;
}
.number-circle-03 {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background-color: #08483b;
  color: #ffffff;
  border-radius: 50%;
  font-size: 18px;
  font-weight: 800;
}
.col-name-03 {
  text-align: left;
  padding-left: 20px !important;
}
.col-price-03 {
  width: 320px;
  text-align: right;
  padding-right: 40px !important;
  color: #1c2e24;
  font-weight: 900;
}
.badge-bundle-03 {
  background: #0f5a4718;
  color: #0f5a47;
  font-size: 15px;
  padding: 3px 8px;
  border-radius: 5px;
  margin-left: 10px;
  font-weight: 900;
  text-transform: uppercase;
}
.footer-slogans-03 {
  position: absolute;
  bottom: 44px;
  left: 40px;
  width: 1000px;
  height: 80px;
}
.slogan-03 {
  position: absolute;
  top: 10px;
  display: flex;
  flex-direction: column;
  color: #ffffff;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.25;
}
.slogan-sub-03 {
  font-size: 13px;
  font-weight: 500;
  color: #ffd8c2;
  opacity: 0.95;
}
.slogan-03-1 { left: 208px; }
.slogan-03-2 { left: 462px; }
.slogan-03-3 { left: 712px; }
</style></head><body>
<div class="orb orb-1"></div>
<div class="orb orb-2"></div>
<div class="grid"></div>
<div class="${isTableLayout ? 'wrapper' : 'wrapper-absolute'}">
  ${isTableLayout ? `
    <div class="header-default">
      <div class="pricelist-main-title">PRICELIST</div>
      <div class="pricelist-sub-title">
        <svg width="30" height="24" viewBox="0 0 30 24" style="vertical-align: middle; margin-right: 12px;">
          <path d="M10,12 L2,10" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>
          <path d="M12,9 L5,3" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>
          <path d="M14,7 L11,1" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>
        </svg>
        PRODUK
        <svg width="30" height="24" viewBox="0 0 30 24" style="vertical-align: middle; margin-left: 12px;">
          <path d="M20,12 L28,10" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>
          <path d="M18,9 L25,3" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>
          <path d="M16,7 L19,1" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>
        </svg>
      </div>
    </div>
  ` : ''}
  ${contentHtml}
</div>
${captureScript}
</body></html>`;
}

export default function PosterGeneratorScreen() {
  const [step, setStep] = useState<'setup' | 'preview'>('setup');
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [selectedTheme, setSelectedTheme] = useState(THEMES[0]);
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [tagline, setTagline] = useState('');
  const [promoText, setPromoText] = useState('');
  const [filterCatId, setFilterCatId] = useState<number | null>(null);
  const [searchText, setSearchText] = useState('');
  const [posterHTML, setPosterHTML] = useState('');
  const [captureHTML, setCaptureHTML] = useState(''); // HTML with html2canvas injected
  const [exporting, setExporting] = useState(false);
  const [capturingPng, setCapturingPng] = useState(false); // hidden WebView for PNG capture
  const [snackMsg, setSnackMsg] = useState('');
  const [snackVisible, setSnackVisible] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const captureWebViewRef = useRef<any>(null);

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    fetchData();
  }, []);

  const showSnack = (msg: string) => { setSnackMsg(msg); setSnackVisible(true); };

  const fetchData = async () => {
    setLoadingProducts(true);
    try {
      const [prodRes, catRes, storeRes] = await Promise.all([
        api.get('/admin/products', { params: { per_page: 200, status: 'active' } }),
        api.get('/admin/categories'),
        api.get('/admin/store-settings').catch(() => ({ data: null })),
      ]);
      setProducts(prodRes.data?.data || prodRes.data || []);
      setCategories(catRes.data?.data || catRes.data || []);
      const store = (storeRes as any)?.data?.data || (storeRes as any)?.data;
      if (store?.name) setStoreName(store.name);
      if (store?.address) setStoreAddress(store.address);
    } catch (e) {
      showSnack('Gagal memuat data produk');
    } finally {
      setLoadingProducts(false);
    }
  };

  const filteredProducts = products.filter(p => {
    const matchCat = filterCatId === null || p.category_id === filterCatId;
    const matchSearch = !searchText || p.name?.toLowerCase().includes(searchText.toLowerCase());
    return matchCat && matchSearch;
  });

  const toggleProduct = (p: any) => {
    const exists = selectedProducts.find(sp => sp.id === p.id);
    if (exists) { setSelectedProducts(prev => prev.filter(sp => sp.id !== p.id)); return; }
    const limit = 15;
    if (selectedProducts.length >= limit) { showSnack(`Maksimal ${limit} produk untuk tema ini`); return; }
    setSelectedProducts(prev => [...prev, p]);
  };

  const buildPreview = () => {
    if (selectedProducts.length === 0) { showSnack('Pilih minimal 1 produk'); return; }
    setPosterHTML(buildPosterHTML(selectedProducts, selectedTheme, storeName, tagline, promoText, storeAddress));
    setStep('preview');
  };

  // Triggered when user taps Export PNG → loads hidden WebView with html2canvas
  const handleExport = () => {
    if (exporting || capturingPng) return;
    showSnack('⏳ Memproses poster... harap tunggu sebentar');
    // Build the capture HTML with html2canvas CDN injected
    setCaptureHTML(buildPosterHTML(selectedProducts, selectedTheme, storeName, tagline, promoText, storeAddress, true));
    setCapturingPng(true);
    setExporting(true);
  };

  // Handler for messages from the hidden capture WebView
  const onCaptureMessage = useCallback(async (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'PNG_CAPTURE') {
        const base64Data = msg.data.replace(/^data:image\/png;base64,/, '');
        const fileName = `poster_${selectedTheme.id}_${Date.now()}.png`;
        const filePath = (FileSystem.cacheDirectory || FileSystem.documentDirectory || '') + fileName;
        await FileSystem.writeAsStringAsync(filePath, base64Data, { encoding: FileSystem.EncodingType.Base64 });
        setCapturingPng(false);
        setExporting(false);
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(filePath, { mimeType: 'image/png', dialogTitle: 'Simpan Poster PNG', UTI: 'public.png' });
          showSnack('✅ Poster PNG berhasil diekspor!');
        } else {
          showSnack('Sharing tidak tersedia di perangkat ini');
        }
      } else if (msg.type === 'PNG_ERROR') {
        setCapturingPng(false);
        setExporting(false);
        showSnack('❌ Gagal render PNG: ' + msg.message);
      }
    } catch (e: any) {
      setCapturingPng(false);
      setExporting(false);
      showSnack('❌ Error saat ekspor: ' + e.message);
    }
  }, [selectedTheme, selectedProducts, storeName, tagline, promoText, storeAddress]);

  if (step === 'preview') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0a0a0f' }} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <LinearGradient colors={['#0a0a0f', '#0a0a0f']} style={styles.previewHeader}>
          <TouchableOpacity onPress={() => setStep('setup')} style={styles.headerBtn}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.previewHeaderTitle}>Preview Poster</Text>
          <TouchableOpacity onPress={() => setStep('setup')} style={[styles.headerBtn, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
            <MaterialCommunityIcons name="pencil" size={18} color="#fff" />
          </TouchableOpacity>
        </LinearGradient>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', paddingVertical: 16, paddingBottom: 120 }}>
          <View style={{ width: SCREEN_W - 32, height: (SCREEN_W - 32) * (1920 / 1080), borderRadius: 16, overflow: 'hidden', backgroundColor: '#000', shadowColor: selectedTheme.colors.accent, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 24, elevation: 16 }}>
            <WebView source={{ html: posterHTML }} style={{ flex: 1 }} scrollEnabled={false} scalesPageToFit originWhitelist={['*']} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
            <MaterialCommunityIcons name="information-outline" size={15} color="#64748b" />
            <Text style={{ color: '#64748b', fontSize: 12 }}>1080 × 1920 px (9:16) • Tema: {selectedTheme.name} • {selectedProducts.length} produk</Text>
          </View>
        </ScrollView>

        <View style={styles.previewFooter}>
          <TouchableOpacity style={[styles.exportBtn, exporting && { opacity: 0.6 }]} onPress={handleExport} disabled={exporting} activeOpacity={0.85}>
            <LinearGradient colors={[selectedTheme.colors.accent, selectedTheme.colors.accent2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.exportBtnGrad}>
              {exporting ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={styles.exportBtnText}>Memproses PNG...</Text>
                </View>
              ) : (
                <>
                  <MaterialCommunityIcons name="image-outline" size={22} color="#fff" />
                  <Text style={styles.exportBtnText}>Export Poster PNG</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Hidden WebView for html2canvas PNG capture */}
        {capturingPng && (
          <View style={{ position: 'absolute', width: 1080, height: 1920, opacity: 0, pointerEvents: 'none' }}>
            <WebView
              ref={captureWebViewRef}
              source={{ html: captureHTML }}
              javaScriptEnabled
              originWhitelist={['*']}
              onMessage={onCaptureMessage}
              style={{ width: 1080, height: 1920 }}
            />
          </View>
        )}

        <Snackbar visible={snackVisible} onDismiss={() => setSnackVisible(false)} duration={4000} style={{ backgroundColor: '#1e293b' }}>{snackMsg}</Snackbar>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0a0a0f' }} edges={['top', 'bottom']}>
      <Animated.View style={[{ flex: 1 }, { opacity: fadeAnim }]}>
        <StatusBar style="light" />
        <LinearGradient colors={['#0f0f1a', '#0a0a0f']} style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.headerTitle}>AI Poster Generator</Text>
            <Text style={styles.headerSub}>Generate poster promosi produk kekinian</Text>
          </View>
          <View style={styles.aiBadge}>
            <MaterialCommunityIcons name="robot-excited" size={16} color="#a855f7" />
            <Text style={styles.aiBadgeText}>AI</Text>
          </View>
        </LinearGradient>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

        {/* TEMA */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="palette" size={18} color="#a855f7" />
            <Text style={styles.sectionTitle}>Tema Poster</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
            {THEMES.map(theme => (
              <TouchableOpacity key={theme.id} onPress={() => setSelectedTheme(theme)} activeOpacity={0.8} style={[styles.themeCard, selectedTheme.id === theme.id && { borderColor: theme.colors.accent }]}>
                <LinearGradient colors={theme.gradient} style={styles.themeGrad}>
                  <MaterialCommunityIcons name={theme.icon as any} size={28} color={theme.colors.accent} />
                  <Text style={[styles.themeLabel, { color: theme.colors.accent2 }]}>{theme.name}</Text>
                </LinearGradient>
                {selectedTheme.id === theme.id && <View style={[styles.themeCheck, { backgroundColor: theme.colors.accent }]}><MaterialCommunityIcons name="check" size={12} color="#fff" /></View>}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* INFO TOKO */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="store" size={18} color="#0ea5e9" />
            <Text style={styles.sectionTitle}>Info Toko</Text>
          </View>
          <View style={styles.sectionBody}>
            {[
              { label: 'Nama Toko', icon: 'store-outline', value: storeName, set: setStoreName, placeholder: 'Nama toko Anda...' },
              { label: 'Alamat Toko', icon: 'map-marker-outline', value: storeAddress, set: setStoreAddress, placeholder: 'Alamat toko Anda...' },
              { label: 'Tagline / Slogan', icon: 'format-quote-close', value: tagline, set: setTagline, placeholder: 'Belanja hemat & berkualitas...' },
              { label: 'Teks Promo (opsional)', icon: 'fire', value: promoText, set: setPromoText, placeholder: 'Diskon 10% Hari Ini!' },
            ].map((f) => (
              <View key={f.label} style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{f.label}</Text>
                <View style={styles.inputWrap}>
                  <MaterialCommunityIcons name={f.icon as any} size={18} color="#64748b" />
                  <RNTextInput value={f.value} onChangeText={f.set} placeholder={f.placeholder} placeholderTextColor="#475569" style={styles.textInput} />
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* PILIH PRODUK */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="package-variant-closed" size={18} color="#10b981" />
            <Text style={styles.sectionTitle}>Pilih Produk</Text>
            <View style={styles.countBadge}><Text style={styles.countBadgeText}>{selectedProducts.length}/15</Text></View>
          </View>
          <View style={styles.sectionBody}>
            <View style={styles.inputWrap}>
              <MaterialCommunityIcons name="magnify" size={18} color="#64748b" />
              <RNTextInput value={searchText} onChangeText={setSearchText} placeholder="Cari produk..." placeholderTextColor="#475569" style={styles.textInput} />
              {searchText ? <TouchableOpacity onPress={() => setSearchText('')}><MaterialCommunityIcons name="close-circle" size={16} color="#475569" /></TouchableOpacity> : null}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10, paddingBottom: 4 }}>
              <TouchableOpacity onPress={() => setFilterCatId(null)} style={[styles.catChip, filterCatId === null && styles.catChipActive]}>
                <Text style={[styles.catChipText, filterCatId === null && styles.catChipTextActive]}>Semua</Text>
              </TouchableOpacity>
              {categories.slice(0, 12).map(cat => (
                <TouchableOpacity key={cat.id} onPress={() => setFilterCatId(cat.id === filterCatId ? null : cat.id)} style={[styles.catChip, filterCatId === cat.id && styles.catChipActive]}>
                  <Text style={[styles.catChipText, filterCatId === cat.id && styles.catChipTextActive]}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {loadingProducts ? (
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <ActivityIndicator color={BRAND} />
              <Text style={{ color: '#64748b', marginTop: 8, fontSize: 13 }}>Memuat produk...</Text>
            </View>
          ) : filteredProducts.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <MaterialCommunityIcons name="package-variant" size={40} color="#334155" />
              <Text style={{ color: '#64748b', marginTop: 8, fontSize: 13 }}>Tidak ada produk</Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 16, gap: 8, marginTop: 8 }}>
              {filteredProducts.slice(0, 60).map(p => {
                const isSelected = !!selectedProducts.find(sp => sp.id === p.id);
                return (
                  <TouchableOpacity key={p.id} onPress={() => toggleProduct(p)} activeOpacity={0.8} style={[styles.productRow, isSelected && { backgroundColor: selectedTheme.colors.accent + '22', borderColor: selectedTheme.colors.accent + '66' }]}>
                    <View style={[styles.checkbox, isSelected && { backgroundColor: selectedTheme.colors.accent, borderColor: selectedTheme.colors.accent }]}>
                      {isSelected && <MaterialCommunityIcons name="check" size={13} color="#fff" />}
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.productName} numberOfLines={1}>{p.name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <Text style={styles.productCat}>{p.category?.name || '-'}</Text>
                        {p.is_bundle && <View style={styles.bundleBadge}><Text style={styles.bundleBadgeText}>Paket</Text></View>}
                      </View>
                    </View>
                    <Text style={[styles.productPrice, { color: selectedTheme.colors.price || '#fbbf24' }]}>{formatRp(p.sell_price || p.price || 0)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* SELECTED STRIP */}
        {selectedProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <MaterialCommunityIcons name="star-shooting" size={18} color="#f59e0b" />
              <Text style={styles.sectionTitle}>Dipilih ({selectedProducts.length})</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 4 }}>
              {selectedProducts.map((p, i) => (
                <TouchableOpacity key={p.id} onPress={() => toggleProduct(p)} activeOpacity={0.8} style={[styles.selectedChip, { borderColor: selectedTheme.colors.accent + '60', backgroundColor: selectedTheme.colors.accent + '18' }]}>
                  <Text style={[styles.chipNum, { color: selectedTheme.colors.accent }]}>{i + 1}</Text>
                  <Text style={styles.chipName} numberOfLines={1}>{p.name}</Text>
                  <MaterialCommunityIcons name="close-circle" size={15} color="#64748b" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* GENERATE BTN */}
      <View style={styles.footer}>
        <TouchableOpacity onPress={buildPreview} activeOpacity={0.85} style={{ borderRadius: 16, overflow: 'hidden' }}>
          <LinearGradient colors={[selectedTheme.colors.accent, selectedTheme.colors.accent2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.generateBtnGrad}>
            <MaterialCommunityIcons name="auto-fix" size={22} color="#fff" />
            <Text style={styles.generateBtnText}>Generate Poster</Text>
            {selectedProducts.length > 0 && <View style={styles.genBadge}><Text style={styles.genBadgeText}>{selectedProducts.length}</Text></View>}
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <Snackbar visible={snackVisible} onDismiss={() => setSnackVisible(false)} duration={3000} style={{ backgroundColor: '#1e293b', marginBottom: 80 }}>{snackMsg}</Snackbar>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 16, paddingBottom: 16, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  headerBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 1, fontWeight: '500' },
  aiBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(168,85,247,0.15)', borderWidth: 1, borderColor: 'rgba(168,85,247,0.35)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  aiBadgeText: { fontSize: 12, fontWeight: '800', color: '#a855f7', letterSpacing: 0.5 },
  section: { marginTop: 20 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#e2e8f0', flex: 1, letterSpacing: -0.2 },
  sectionBody: { paddingHorizontal: 16, gap: 10 },
  themeCard: { width: 104, borderRadius: 14, borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden', position: 'relative' },
  themeGrad: { padding: 16, alignItems: 'center', gap: 8 },
  themeLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  themeCheck: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  inputGroup: { gap: 6 },
  inputLabel: { fontSize: 11, fontWeight: '700', color: '#94a3b8', letterSpacing: 0.3, textTransform: 'uppercase' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 14, height: 48 },
  textInput: { flex: 1, color: '#e2e8f0', fontSize: 14, fontWeight: '500' },
  catChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  catChipActive: { backgroundColor: BRAND + '25', borderColor: BRAND + '70' },
  catChipText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  catChipTextActive: { color: BRAND },
  productRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
  productName: { fontSize: 14, fontWeight: '700', color: '#e2e8f0' },
  productCat: { fontSize: 11, color: '#64748b', fontWeight: '500' },
  productPrice: { fontSize: 14, fontWeight: '900' },
  bundleBadge: { backgroundColor: 'rgba(124,58,237,0.2)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 },
  bundleBadgeText: { fontSize: 9, fontWeight: '700', color: '#a855f7' },
  selectedChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  chipNum: { fontSize: 12, fontWeight: '900' },
  chipName: { fontSize: 12, fontWeight: '600', color: '#cbd5e1', maxWidth: 100 },
  countBadge: { backgroundColor: 'rgba(16,185,129,0.2)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  countBadgeText: { fontSize: 11, fontWeight: '800', color: '#34d399' },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingVertical: 12, paddingBottom: Platform.OS === 'ios' ? 28 : 12, backgroundColor: 'rgba(10,10,15,0.95)', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  generateBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 16 },
  generateBtnText: { fontSize: 16, fontWeight: '900', color: '#fff', letterSpacing: 0.3 },
  genBadge: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
  genBadgeText: { fontSize: 12, fontWeight: '900', color: '#fff' },
  previewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 16, paddingBottom: 16, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  previewHeaderTitle: { fontSize: 16, fontWeight: '900', color: '#fff', flex: 1, textAlign: 'center' },
  previewFooter: { padding: 16, paddingBottom: Platform.OS === 'ios' ? 28 : 16, backgroundColor: 'rgba(10,10,15,0.97)', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  exportBtn: { borderRadius: 16, overflow: 'hidden' },
  exportBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16, borderRadius: 16 },
  exportBtnText: { fontSize: 16, fontWeight: '900', color: '#fff', letterSpacing: 0.3 },
});
