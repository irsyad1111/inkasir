import { create } from 'zustand';
import * as FileSystem from 'expo-file-system/legacy';

const PRODUCTS_CACHE_FILE = `${FileSystem.documentDirectory}cached_products.json`;
const CATEGORIES_CACHE_FILE = `${FileSystem.documentDirectory}cached_categories.json`;
const SETTINGS_CACHE_FILE = `${FileSystem.documentDirectory}cached_settings.json`;
const QUEUE_FILE = `${FileSystem.documentDirectory}offline_queue.json`;

export interface OfflineTransaction {
  offlineId: string;
  payload: any;
  timestamp: string;
  totalAmount: number;
  paymentMethod: string;
  cartItemsName: string;
  status: 'pending' | 'failed';
  errorMessage?: string;
}

interface OfflineState {
  isOffline: boolean;
  setIsOffline: (val: boolean) => void;
  offlineQueue: OfflineTransaction[];
  cachedProducts: any[];
  cachedCategories: any[];
  cachedSettings: any | null;
  cachedPointConfig: any | null;
  
  // Cache methods
  loadAllCaches: () => Promise<void>;
  saveProductsCache: (products: any[]) => Promise<void>;
  saveCategoriesCache: (categories: any[]) => Promise<void>;
  saveSettingsCache: (settings: any, pointConfig: any) => Promise<void>;
  
  // Queue methods
  addToQueue: (payload: any, totalAmount: number, paymentMethod: string, cartItemsName: string) => Promise<OfflineTransaction>;
  removeFromQueue: (offlineId: string) => Promise<void>;
  updateTransactionStatus: (offlineId: string, status: 'pending' | 'failed', error?: string) => Promise<void>;
  clearQueue: () => Promise<void>;
  
  // Sync logic
  syncQueue: () => Promise<{ successCount: number; failedCount: number }>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  isOffline: false,
  setIsOffline: (val) => set({ isOffline: val }),
  
  offlineQueue: [],
  cachedProducts: [],
  cachedCategories: [],
  cachedSettings: null,
  cachedPointConfig: null,

  loadAllCaches: async () => {
    try {
      // 1. Load Products Cache
      const productsInfo = await FileSystem.getInfoAsync(PRODUCTS_CACHE_FILE);
      if (productsInfo.exists) {
        const productsRaw = await FileSystem.readAsStringAsync(PRODUCTS_CACHE_FILE);
        set({ cachedProducts: JSON.parse(productsRaw) });
      }

      // 2. Load Categories Cache
      const categoriesInfo = await FileSystem.getInfoAsync(CATEGORIES_CACHE_FILE);
      if (categoriesInfo.exists) {
        const categoriesRaw = await FileSystem.readAsStringAsync(CATEGORIES_CACHE_FILE);
        set({ cachedCategories: JSON.parse(categoriesRaw) });
      }

      // 3. Load Settings Cache
      const settingsInfo = await FileSystem.getInfoAsync(SETTINGS_CACHE_FILE);
      if (settingsInfo.exists) {
        const settingsRaw = await FileSystem.readAsStringAsync(SETTINGS_CACHE_FILE);
        const parsed = JSON.parse(settingsRaw);
        set({
          cachedSettings: parsed.storeSettings,
          cachedPointConfig: parsed.pointConfig
        });
      }

      // 4. Load Offline Queue
      const queueInfo = await FileSystem.getInfoAsync(QUEUE_FILE);
      if (queueInfo.exists) {
        const queueRaw = await FileSystem.readAsStringAsync(QUEUE_FILE);
        set({ offlineQueue: JSON.parse(queueRaw) });
      }
    } catch (err) {
      console.warn('Gagal memuat offline caches:', err);
    }
  },

  saveProductsCache: async (products) => {
    try {
      await FileSystem.writeAsStringAsync(PRODUCTS_CACHE_FILE, JSON.stringify(products));
      set({ cachedProducts: products });
    } catch (err) {
      console.warn('Gagal menyimpan cache produk:', err);
    }
  },

  saveCategoriesCache: async (categories) => {
    try {
      await FileSystem.writeAsStringAsync(CATEGORIES_CACHE_FILE, JSON.stringify(categories));
      set({ cachedCategories: categories });
    } catch (err) {
      console.warn('Gagal menyimpan cache kategori:', err);
    }
  },

  saveSettingsCache: async (storeSettings, pointConfig) => {
    try {
      await FileSystem.writeAsStringAsync(
        SETTINGS_CACHE_FILE,
        JSON.stringify({ storeSettings, pointConfig })
      );
      set({ cachedSettings: storeSettings, cachedPointConfig: pointConfig });
    } catch (err) {
      console.warn('Gagal menyimpan cache settings:', err);
    }
  },

  addToQueue: async (payload, totalAmount, paymentMethod, cartItemsName) => {
    const offlineId = `OFFLINE-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const newTx: OfflineTransaction = {
      offlineId,
      payload: {
        ...payload,
        local_id: offlineId,
        created_at: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
      totalAmount,
      paymentMethod,
      cartItemsName,
      status: 'pending',
    };

    const updatedQueue = [...get().offlineQueue, newTx];
    try {
      await FileSystem.writeAsStringAsync(QUEUE_FILE, JSON.stringify(updatedQueue));
    } catch (err) {
      console.warn('Gagal menyimpan antrean offline ke disk:', err);
    }
    set({ offlineQueue: updatedQueue });
    return newTx;
  },

  removeFromQueue: async (offlineId) => {
    const updatedQueue = get().offlineQueue.filter((tx) => tx.offlineId !== offlineId);
    try {
      await FileSystem.writeAsStringAsync(QUEUE_FILE, JSON.stringify(updatedQueue));
    } catch (err) {
      console.warn('Gagal menyimpan antrean offline ke disk setelah penghapusan:', err);
    }
    set({ offlineQueue: updatedQueue });
  },

  updateTransactionStatus: async (offlineId, status, error) => {
    const updatedQueue = get().offlineQueue.map((tx) => {
      if (tx.offlineId === offlineId) {
        return { ...tx, status, errorMessage: error };
      }
      return tx;
    });
    try {
      await FileSystem.writeAsStringAsync(QUEUE_FILE, JSON.stringify(updatedQueue));
    } catch (err) {
      console.warn('Gagal memperbarui status transaksi offline:', err);
    }
    set({ offlineQueue: updatedQueue });
  },

  clearQueue: async () => {
    try {
      await FileSystem.deleteAsync(QUEUE_FILE, { idempotent: true });
    } catch (err) {
      console.warn('Gagal membersihkan file antrean offline:', err);
    }
    set({ offlineQueue: [] });
  },

  syncQueue: async () => {
    const queue = get().offlineQueue;
    if (queue.length === 0) {
      return { successCount: 0, failedCount: 0 };
    }

    // Lazy load api to avoid circular dependencies
    const api = require('../services/api').default;
    let successCount = 0;
    let failedCount = 0;

    // We sync transactions sequentially
    for (const tx of queue) {
      // Skip transactions that are already processed or failed due to hard validation error
      // but allow retrying of pending ones.
      try {
        const payloadToSubmit = {
          transactions: [tx.payload]
        };

        const { data } = await api.post('/pos/sync-offline', payloadToSubmit);
        const result = data.results?.[0] || {};

        if (result.status === 'synced' || result.status === 'duplicate') {
          // Successfully synced or already exists in database
          await get().removeFromQueue(tx.offlineId);
          successCount++;
        } else {
          // Failed validation or server side issue
          await get().updateTransactionStatus(
            tx.offlineId,
            'failed',
            result.error || 'Server error during sync'
          );
          failedCount++;
        }
      } catch (err: any) {
        console.warn('Sync request error for transaction:', tx.offlineId, err);
        // Keep in queue for future retry, flag as failed with message
        const errMsg = err.response?.data?.message || err.message || 'Koneksi gagal saat sinkronisasi';
        await get().updateTransactionStatus(tx.offlineId, 'failed', errMsg);
        failedCount++;
      }
    }

    return { successCount, failedCount };
  }
}));
