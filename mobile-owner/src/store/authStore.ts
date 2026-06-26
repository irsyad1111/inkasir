import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  roles?: string[];
  phone?: string;
  pin?: string;
  photo?: string;
  tenant?: any;
  branch?: any;
  tenant_id: number;
  branch_id?: number | null;
  permissions?: string[];
}

interface AuthState {
  token: string | null;
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => Promise<void>;
  logout: () => Promise<void>;
  loadPersistedAuth: () => Promise<void>;
  updateUser: (updatedFields: Partial<User>) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  loading: true,
  login: async (token, user) => {
    await SecureStore.setItemAsync('auth_token', token);
    await SecureStore.setItemAsync('auth_user', JSON.stringify(user));
    set({ token, user, loading: false });
  },
  logout: async () => {
    await SecureStore.deleteItemAsync('auth_token');
    await SecureStore.deleteItemAsync('auth_user');
    set({ token: null, user: null, loading: false });
  },
  loadPersistedAuth: async () => {
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      const userStr = await SecureStore.getItemAsync('auth_user');
      if (token && userStr) {
        set({ token, user: JSON.parse(userStr), loading: false });
      } else {
        set({ token: null, user: null, loading: false });
      }
    } catch (e) {
      set({ token: null, user: null, loading: false });
    }
  },
  updateUser: async (updatedFields) => {
    set((state) => {
      if (!state.user) return state;
      const newUser = { ...state.user, ...updatedFields };
      SecureStore.setItemAsync('auth_user', JSON.stringify(newUser));
      return { user: newUser };
    });
  },
}));
