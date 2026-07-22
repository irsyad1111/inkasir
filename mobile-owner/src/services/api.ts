import axios from 'axios';
import { AppState, AppStateStatus } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { useOfflineStore } from '../store/offlineStore';
import * as SecureStore from 'expo-secure-store';
import * as Device from 'expo-device';

export const DEFAULT_API_URL = 'https://backend.inkasir.com/api';

const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 10000, // 10 detik timeout — optimal untuk koneksi mobile agar tidak menggantung lama
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Connection': 'keep-alive',   // Minta server jaga koneksi TCP tetap hidup
    'Keep-Alive': 'timeout=60',   // Server hold koneksi 60 detik
  },
});

// Always clear custom_api_url on startup to ensure we use default API URL
SecureStore.deleteItemAsync('custom_api_url').catch(() => {});

export const setCustomApiUrl = async (_url: string) => { /* disabled */ };
export const clearCustomApiUrl = async () => { /* disabled */ };

// ── AppState: Reset koneksi saat app kembali dari background ────────────────
// Ini memperbaiki bug "api mati setelah idle" karena OS menutup koneksi TCP
// yang sudah lama diam saat layar mati / app di-minimize.
let lastAppState: AppStateStatus = 'active';
let lastRequestTime = Date.now();

AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
  if (lastAppState !== 'active' && nextAppState === 'active') {
    // App baru saja kembali dari background/inactive — paksa baseURL di-set ulang
    // agar Axios tidak menggunakan koneksi TCP lama yang sudah mati (stale).
    api.defaults.baseURL = DEFAULT_API_URL;
    // Set lastRequestTime ke 0 agar request pertama setelah resume otomatis
    // menggunakan 'Connection': 'close' untuk membersihkan koneksi mati.
    lastRequestTime = 0;
  }
  lastAppState = nextAppState;
});

// ── Helpers ────────────────────────────────────────────────────────────────
// Deteksi apakah error adalah error jaringan/koneksi (bukan HTTP error dari server)
const isNetworkOrTimeoutError = (error: any): boolean => {
  if (error.response) return false; // Server merespons — ini bukan network error
  const code = error.code || '';
  return (
    code === 'ECONNABORTED' ||   // Timeout habis
    code === 'ECONNRESET' ||     // Koneksi di-reset (stale TCP setelah idle)
    code === 'ENOTFOUND' ||      // DNS gagal
    code === 'ETIMEDOUT' ||      // Timeout di level OS
    code === 'ERR_NETWORK' ||    // Generic network error (React Native)
    code === 'ERR_CANCELED' ||   // Request dibatalkan oleh AbortController (timeout JS)
    error.message?.includes('Network Error') ||
    error.message?.includes('timeout') ||
    error.message?.includes('canceled')
  );
};

// ── Request Interceptor ────────────────────────────────────────────────────
api.interceptors.request.use(
  async (config) => {
    const cfg = config as any;
    cfg.baseURL = DEFAULT_API_URL;

    // Bersihkan JS timeout yang tersisa dari percobaan sebelumnya (jika retry)
    if (cfg.timeoutId) {
      clearTimeout(cfg.timeoutId);
    }

    // Buat AbortController untuk membatalkan request secara manual di sisi JS
    // karena properti timeout bawaan Axios sering tidak direspon oleh React Native / OS
    const controller = new AbortController();
    cfg.signal = controller.signal;

    // Setel timer JS manual untuk membatalkan request setelah timeout
    const timeoutVal = cfg.timeout || 10000;
    cfg.timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutVal);

    const token = useAuthStore.getState().token;

    // Deteksi idle lama (misal > 30 detik). Jika ya, lakukan silent ping untuk membuang stale socket
    // dan menghangatkan connection pool sebelum mengirim request utama (terutama penting untuk POST/DELETE).
    const now = Date.now();
    if (!cfg.isPing && now - lastRequestTime > 30000) {
      lastRequestTime = now;
      try {
        const pingController = new AbortController();
        const pingTimeout = setTimeout(() => {
          pingController.abort();
        }, 2000); // Batasi maksimal 2 detik untuk deteksi koneksi mati

        await fetch(DEFAULT_API_URL + '/admin/license', {
          method: 'GET',
          signal: pingController.signal,
          headers: {
            'Authorization': token ? `Bearer ${token}` : '',
            'Connection': 'close',
            'Accept': 'application/json'
          }
        });
        clearTimeout(pingTimeout);
      } catch (err: any) {
        console.log('Stale socket cleared via silent ping error/timeout:', err.message);
      }
    }
    lastRequestTime = now;

    // Attach device info for diagnostic logging (sanitized for OkHttp / HTTP headers compatibility)
    const devBrand = Device.brand || '';
    const devModel = Device.modelName || '';
    const devOs = Device.osName || '';
    const devVer = Device.osVersion || '';

    // Alphanumeric, spaces, dots, and hyphens only to prevent header validation failures
    const rawInfo = `${devBrand} ${devModel} ${devOs} ${devVer}`;
    const cleanInfo = rawInfo.replace(/[^a-zA-Z0-9\s\.\-]/g, '').replace(/\s+/g, ' ').trim();

    cfg.headers['X-Device-Info'] = cleanInfo || 'Mobile App';

    if (token) {
      cfg.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor ───────────────────────────────────────────────────
api.interceptors.response.use(
  (response) => {
    const cfg = response.config as any;
    if (cfg && cfg.timeoutId) {
      clearTimeout(cfg.timeoutId);
    }
    useOfflineStore.getState().setIsOffline(false);
    return response;
  },
  async (error) => {
    const cfg = error.config as any;
    if (cfg && cfg.timeoutId) {
      clearTimeout(cfg.timeoutId);
    }

    // ── Auto-retry on Network/Timeout Error (stale connection after idle/sleep) ──
    // Retry hingga 2x dengan jeda eksponensial untuk menangani koneksi TCP
    // yang mati karena HP idle terlalu lama / layar mati.
    if (isNetworkOrTimeoutError(error) && cfg) {
      cfg._retryCount = cfg._retryCount ?? 0;

      if (cfg._retryCount < 2) { // Hanya retry 2x untuk menghindari waktu tunggu terlalu lama (max 20-30 detik)
        cfg._retryCount += 1;

        // Jeda eksponensial: 500ms → 1000ms
        const delay = 500 * Math.pow(2, cfg._retryCount - 1);
        await new Promise(resolve => setTimeout(resolve, delay));

        // Reset timeout agar request baru mendapat jendela waktu yang segar
        cfg.timeout = cfg.timeout || 10000;

        // Paksa tutup koneksi lama dan buka TCP socket segar di level OkHttp/NSURLSession pada request retry
        cfg.headers = cfg.headers || {};
        cfg.headers['Connection'] = 'close';

        return api(cfg);
      }

      // Semua retry habis — tandai sebagai offline
      useOfflineStore.getState().setIsOffline(true);
    } else if (!error.response) {
      useOfflineStore.getState().setIsOffline(true);
    } else {
      // Server merespons — koneksi OK
      useOfflineStore.getState().setIsOffline(false);

      if (error.response.status === 401) {
        // Automatic logout on expired / invalid token
        await useAuthStore.getState().logout();
      }
    }

    return Promise.reject(error);
  }
);

export default api;
