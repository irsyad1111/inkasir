import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';

export const getApiBaseURL = () => {
  return 'https://backend.inkasir.com/api';
};

export const getDefaultRoute = (user) => {
  if (!user) return '/login';
  if (user.roles?.includes('super_admin')) return '/superadmin/dashboard';
  if (user.roles?.includes('sales')) return '/sales/dashboard';
  if (user.roles?.includes('admin')) return '/admin/dashboard';

  // For employee, find the first permitted route
  const userPerms = user.permissions || [];
  if (userPerms.includes('report_view')) return '/admin/dashboard';
  if (userPerms.includes('product_view')) return '/admin/products';
  if (userPerms.includes('branches_view')) return '/admin/branches';
  if (userPerms.includes('supplier_view')) return '/admin/suppliers';
  if (userPerms.includes('inventory_view')) return '/admin/inventory/purchase-orders';
  if (userPerms.includes('opname_view')) return '/admin/inventory/opname';
  if (userPerms.includes('employee_view')) return '/admin/employees';
  if (userPerms.includes('crm_view')) return '/admin/members';
  if (userPerms.includes('loyalty_view')) return '/admin/loyalty';
  if (userPerms.includes('ppob_view')) return '/admin/ppob';
  if (userPerms.includes('cash_reconciliation_view')) return '/admin/cash-reconciliation';
  
  if (userPerms.includes('pos_access')) return '/pos/login';
  return '/pos/login';
};

export const getStorageURL = (path) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `https://backend.inkasir.com/storage/${path}`;
};

// Konfigurasi default axios
axios.defaults.baseURL = getApiBaseURL();
axios.defaults.headers.common['Accept'] = 'application/json';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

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
            message: error.response?.data?.message || 'Gagal login. Periksa email dan password.'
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
