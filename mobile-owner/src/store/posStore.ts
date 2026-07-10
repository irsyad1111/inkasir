import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

interface RegisterSession {
  id: number;
  branch_id: number;
  branch?: { id: number; name: string };
  opening_cash: number;
  status: 'open' | 'closed';
  opened_at: string;
}

interface PosState {
  register: RegisterSession | null;
  setRegister: (reg: RegisterSession | null) => Promise<void>;
  loadRegister: () => Promise<void>;
  clearRegister: () => Promise<void>;
  selectedContactPhone: string | null;
  setSelectedContactPhone: (phone: string | null) => void;
}

export const usePosStore = create<PosState>((set) => ({
  register: null,
  selectedContactPhone: null,
  setSelectedContactPhone: (phone) => set({ selectedContactPhone: phone }),

  setRegister: async (reg) => {
    if (reg) {
      await SecureStore.setItemAsync('pos_register', JSON.stringify(reg));
    } else {
      await SecureStore.deleteItemAsync('pos_register');
    }
    set({ register: reg });
  },

  loadRegister: async () => {
    try {
      const saved = await SecureStore.getItemAsync('pos_register');
      if (saved) {
        set({ register: JSON.parse(saved) });
      }
    } catch {
      set({ register: null });
    }
  },

  clearRegister: async () => {
    await SecureStore.deleteItemAsync('pos_register');
    set({ register: null });
  },
}));
