import axios from 'axios';
import { AppState, AppStateStatus } from 'react-native';
import { useAuthStore } from '../store/authStore';
import * as SecureStore from 'expo-secure-store';
import * as Device from 'expo-device';

export const DEFAULT_API_URL = 'https://backend.inkasir.com/api';

const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 15000, // 15 seconds request timeout limit
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Always clear custom_api_url on startup to ensure we use default API URL
SecureStore.deleteItemAsync('custom_api_url').catch(() => {});

export const setCustomApiUrl = async (_url: string) => { /* disabled */ };
export const clearCustomApiUrl = async () => { /* disabled */ };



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

import { useOfflineStore } from '../store/offlineStore';

// ── Response Interceptor ───────────────────────────────────────────────────
api.interceptors.response.use(
  (response) => {
    useOfflineStore.getState().setIsOffline(false);
    return response;
  },
  async (error) => {
    const config = error.config;

    // ── Auto-retry on Network Error (stale connection after sleep) ──────────
    // Retry up to 2 times to handle transient drops.
    if (!error.response && config) {
      config._retryCount = config._retryCount ?? 0;

      if (config._retryCount < 2) {
        config._retryCount += 1;

        // Small delay before retry (800ms, 1600ms)
        await new Promise(resolve => setTimeout(resolve, 800 * config._retryCount));

        return api(config);
      }

      // All retries exhausted — mark as offline
      useOfflineStore.getState().setIsOffline(true);
    } else if (!error.response) {
      useOfflineStore.getState().setIsOffline(true);
    } else {
      // Server responded — we are connected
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
