import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import axios from 'axios';

export const usePosStore = create(
  persist(
    (set, get) => ({
      posUser: null,
      posToken: null,
      posAuthenticated: false,
      register: null, // CashRegister yang sedang open

      // Login kasir via email+password
      loginPos: async (email, password) => {
        try {
          const { data } = await axios.post('/login', { email, password, device: 'pos-terminal' });
          const { token, user } = data;
          // Simpan token untuk pos di header
          set({ posUser: user, posToken: token, posAuthenticated: true });
          return { success: true, user };
        } catch (e) {
          return { success: false, message: e.response?.data?.message || 'Login gagal.' };
        }
      },

      // Login kasir via PIN
      loginPin: async (branchId, pin) => {
        try {
          const { data } = await axios.post('/pos/login', { branch_id: branchId, pin });
          const { token, user } = data;
          set({ posUser: user, posToken: token, posAuthenticated: true });
          return { success: true, user };
        } catch (e) {
          return { success: false, message: e.response?.data?.message || 'PIN salah.' };
        }
      },

      logoutPos: () => {
        try { sessionStorage.setItem('pos_manual_logout', 'true'); } catch {}
        set({ posUser: null, posToken: null, posAuthenticated: false, register: null });
      },

      setRegister: (register) => set({ register }),
    }),
    {
      name: 'pos-cashier-storage',
      onRehydrateStorage: () => (state) => {
        if (state?.posToken) {
          // token dihandle oleh tiap request via header langsung
        }
      },
    }
  )
);
