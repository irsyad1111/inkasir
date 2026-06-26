import { create } from 'zustand';
import api from '../services/api';

interface InventoryState {
  lowStockCount: number;
  fetchLowStockCount: () => Promise<void>;
  setLowStockCount: (count: number) => void;
}

export const useInventoryStore = create<InventoryState>((set) => ({
  lowStockCount: 0,
  fetchLowStockCount: async () => {
    try {
      const response = await api.get('/admin/inventory/reorder-suggestions');
      const list = Array.isArray(response.data)
        ? response.data
        : (response.data?.data ?? []);
      set({ lowStockCount: list.length });
    } catch (e) {
      console.log('Failed fetching low stock count in store:', e);
    }
  },
  setLowStockCount: (count) => set({ lowStockCount: count }),
}));
