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

// Always clear custom_api_url on startup to ensure we use default API URL
SecureStore.deleteItemAsync('custom_api_url').catch(() => {});

export const setCustomApiUrl = async (url: string) => {
  // disabled
};

export const clearCustomApiUrl = async () => {
  // disabled
};

// Interceptor to inject JWT Token dynamically
api.interceptors.request.use(
  (config) => {
    config.baseURL = DEFAULT_API_URL;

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
