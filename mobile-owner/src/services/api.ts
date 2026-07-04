import axios from 'axios';
import { AppState, AppStateStatus } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { useOfflineStore } from '../store/offlineStore';
import * as SecureStore from 'expo-secure-store';
import * as Device from 'expo-device';

export const DEFAULT_API_URL = 'https://backend.inkasir.com/api';

const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 20000, // 20 detik — sedikit lebih panjang untuk koneksi lambat setelah idle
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
AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
  if (lastAppState !== 'active' && nextAppState === 'active') {
    // App baru saja kembali dari background/inactive — paksa baseURL di-set ulang
    // agar Axios tidak menggunakan koneksi TCP lama yang sudah mati (stale).
    api.defaults.baseURL = DEFAULT_API_URL;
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
    error.message?.includes('Network Error') ||
    error.message?.includes('timeout')
  );
};

// ── Request Interceptor ────────────────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    config.baseURL = DEFAULT_API_URL;

    // Attach device info for diagnostic logging (sanitized for OkHttp / HTTP headers compatibility)
    const devBrand = Device.brand || '';
    const devModel = Device.modelName || '';
    const devOs = Device.osName || '';
    const devVer = Device.osVersion || '';

    // Alphanumeric, spaces, dots, and hyphens only to prevent header validation failures
    const rawInfo = `${devBrand} ${devModel} ${devOs} ${devVer}`;
    const cleanInfo = rawInfo.replace(/[^a-zA-Z0-9\s\.\-]/g, '').replace(/\s+/g, ' ').trim();

    config.headers['X-Device-Info'] = cleanInfo || 'Mobile App';

    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor ───────────────────────────────────────────────────
api.interceptors.response.use(
  (response) => {
    useOfflineStore.getState().setIsOffline(false);
    return response;
  },
  async (error) => {
    const config = error.config;

    // ── Auto-retry on Network/Timeout Error (stale connection after idle/sleep) ──
    // Retry hingga 3x dengan jeda eksponensial untuk menangani koneksi TCP
    // yang mati karena HP idle terlalu lama / layar mati.
    if (isNetworkOrTimeoutError(error) && config) {
      config._retryCount = config._retryCount ?? 0;

      if (config._retryCount < 3) {
        config._retryCount += 1;

        // Jeda eksponensial: 500ms → 1000ms → 2000ms
        const delay = 500 * Math.pow(2, config._retryCount - 1);
        await new Promise(resolve => setTimeout(resolve, delay));

        // Reset timeout agar request baru mendapat jendela waktu yang segar
        config.timeout = 20000;

        return api(config);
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
