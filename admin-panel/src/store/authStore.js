import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';

export const getApiBaseURL = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://127.0.0.1:8001/api';
  }
  return 'https://backend.inkasir.com/api';
};

export const getDefaultRoute = (user) => {
  if (!user) return '/login';
  if (user.roles?.includes('super_admin')) return '/superadmin/dashboard';
  if (user.roles?.includes('sales')) return '/sales/dashboard';
  
  // If user has admin role OR any admin custom permissions (any permission other than just pos_access)
  const hasAdminPermissions = user.permissions?.some(p => p !== 'pos_access');
  if (user.roles?.includes('admin') || hasAdminPermissions) {
    return '/admin/dashboard';
  }
  
  return '/pos/login';
};

export const getStorageURL = (path) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `http://127.0.0.1:8001/storage/${path}`;
  }
  return `https://backend.inkasir.com/storage/${path}`;
};

// Konfigurasi default axios
axios.defaults.baseURL = getApiBaseURL();
axios.defaults.headers.common['Accept'] = 'application/json';

// Interceptor untuk menangani token kadaluarsa / tidak sah (401 Unauthorized)
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Abaikan jika user memang sedang berada di halaman login
      if (!window.location.pathname.includes('/login')) {
        // Reset auth state agar ProtectedRoute di React Router mendeteksi perubahan
        delete axios.defaults.headers.common['Authorization'];
        useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
      }
    }
    return Promise.reject(error);
  }
);

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      activePlan: null,
      setActivePlan: (plan) => set({ activePlan: plan }),

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const response = await axios.post('/login', { email, password });
          const { token, user } = response.data;

          // Set token to axios defaults
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

          set({ user, token, isAuthenticated: true, isLoading: false });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return {
            success: false,
            message: error.response?.data?.message || 'Gagal login. Periksa email dan password.',
            code: error.response?.data?.code,
            checkout_url: error.response?.data?.checkout_url,
            plan_name: error.response?.data?.plan_name,
            plan_price: error.response?.data?.plan_price,
            billing_cycle: error.response?.data?.billing_cycle,
          };
        }
      },

      logout: async () => {
        try {
          if (get().token) {
            await axios.post('/logout');
          }
        } catch (e) {
          console.error('Logout error', e);
        } finally {
          delete axios.defaults.headers.common['Authorization'];
          set({ user: null, token: null, isAuthenticated: false });
        }
      },
    }),
    {
      name: 'pos-auth-storage',
      onRehydrateStorage: () => (state) => {
        // Re-apply token to axios when app reloads
        if (state && state.token) {
          axios.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
        }
      },
    }
  )
);
