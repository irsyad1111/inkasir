import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const DEFAULT_API_URL = 'https://backend.inkasir.com/api';


const api = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 15000, // 15 seconds request timeout limit
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

let cachedCustomApiUrl: string | null = null;

// Pre-load the custom URL from SecureStore in the background on startup
SecureStore.getItemAsync('custom_api_url')
  .then((url) => {
    if (url) {
      cachedCustomApiUrl = url;
      api.defaults.baseURL = url;
    }
  })
  .catch((err) => {
    console.log('Failed to pre-load custom_api_url:', err);
  });

export const setCustomApiUrl = async (url: string) => {
  cachedCustomApiUrl = url;
  api.defaults.baseURL = url;
  await SecureStore.setItemAsync('custom_api_url', url);
};

export const clearCustomApiUrl = async () => {
  cachedCustomApiUrl = null;
  api.defaults.baseURL = DEFAULT_API_URL;
  await SecureStore.deleteItemAsync('custom_api_url');
};

// Interceptor to inject JWT Token dynamically
api.interceptors.request.use(
  (config) => {
    if (cachedCustomApiUrl) {
      config.baseURL = cachedCustomApiUrl;
    } else {
      config.baseURL = DEFAULT_API_URL;
    }

    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

import { useOfflineStore } from '../store/offlineStore';

// Interceptor to handle auth errors (e.g. expired tokens) and network connectivity status
api.interceptors.response.use(
  (response) => {
    useOfflineStore.getState().setIsOffline(false);
    return response;
  },
  async (error) => {
    if (!error.response) {
      // No response received (network error or timeout)
      useOfflineStore.getState().setIsOffline(true);
    } else {
      // Server responded, meaning we are connected
      useOfflineStore.getState().setIsOffline(false);
      if (error.response.status === 401) {
        // Automatic logout on unauthorized token
        await useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
