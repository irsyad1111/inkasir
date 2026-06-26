import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

interface BluetoothDevice {
  device_name: string;
  mac_address: string;
}

interface PrinterState {
  isEnabled: boolean;
  selectedPrinter: BluetoothDevice | null;
  selectedKitchenPrinter: BluetoothDevice | null;
  paperSize: '58' | '80';
  kitchenPaperSize: '58' | '80';
  isAutoPrint: boolean;
  printReceiptEnabled: boolean;
  isKitchenEnabled: boolean;
  setEnabled: (val: boolean) => Promise<void>;
  setSelectedPrinter: (val: BluetoothDevice | null) => Promise<void>;
  setSelectedKitchenPrinter: (val: BluetoothDevice | null) => Promise<void>;
  setPaperSize: (val: '58' | '80') => Promise<void>;
  setKitchenPaperSize: (val: '58' | '80') => Promise<void>;
  setAutoPrint: (val: boolean) => Promise<void>;
  setPrintReceiptEnabled: (val: boolean) => Promise<void>;
  setKitchenEnabled: (val: boolean) => Promise<void>;
  loadSettings: () => Promise<void>;
}

export const usePrinterStore = create<PrinterState>((set) => ({
  isEnabled: false,
  selectedPrinter: null,
  selectedKitchenPrinter: null,
  paperSize: '58',
  kitchenPaperSize: '58',
  isAutoPrint: false,
  printReceiptEnabled: true,
  isKitchenEnabled: false,

  setEnabled: async (val) => {
    await SecureStore.setItemAsync('printer_enabled', String(val));
    set({ isEnabled: val });
  },

  setSelectedPrinter: async (val) => {
    if (val) {
      await SecureStore.setItemAsync('printer_selected', JSON.stringify(val));
    } else {
      await SecureStore.deleteItemAsync('printer_selected');
    }
    set({ selectedPrinter: val });
  },

  setSelectedKitchenPrinter: async (val) => {
    if (val) {
      await SecureStore.setItemAsync('printer_selected_kitchen', JSON.stringify(val));
    } else {
      await SecureStore.deleteItemAsync('printer_selected_kitchen');
    }
    set({ selectedKitchenPrinter: val });
  },

  setPaperSize: async (val) => {
    await SecureStore.setItemAsync('printer_paper_size', val);
    set({ paperSize: val });
  },

  setKitchenPaperSize: async (val) => {
    await SecureStore.setItemAsync('printer_kitchen_paper_size', val);
    set({ kitchenPaperSize: val });
  },

  setAutoPrint: async (val) => {
    await SecureStore.setItemAsync('printer_auto_print', String(val));
    set({ isAutoPrint: val });
  },

  setPrintReceiptEnabled: async (val) => {
    await SecureStore.setItemAsync('printer_print_receipt_enabled', String(val));
    set({ printReceiptEnabled: val });
  },

  setKitchenEnabled: async (val) => {
    await SecureStore.setItemAsync('printer_kitchen_enabled', String(val));
    set({ isKitchenEnabled: val });
  },

  loadSettings: async () => {
    try {
      const enabled = await SecureStore.getItemAsync('printer_enabled');
      const selected = await SecureStore.getItemAsync('printer_selected');
      const selectedKitchen = await SecureStore.getItemAsync('printer_selected_kitchen');
      const paperSize = await SecureStore.getItemAsync('printer_paper_size');
      const kitchenPaperSize = await SecureStore.getItemAsync('printer_kitchen_paper_size');
      const autoPrint = await SecureStore.getItemAsync('printer_auto_print');
      const printReceipt = await SecureStore.getItemAsync('printer_print_receipt_enabled');
      const kitchenEnabled = await SecureStore.getItemAsync('printer_kitchen_enabled');

      set({
        isEnabled: enabled === 'true',
        selectedPrinter: selected ? JSON.parse(selected) : null,
        selectedKitchenPrinter: selectedKitchen ? JSON.parse(selectedKitchen) : null,
        paperSize: (paperSize === '80' ? '80' : '58') as '58' | '80',
        kitchenPaperSize: (kitchenPaperSize === '80' ? '80' : '58') as '58' | '80',
        isAutoPrint: autoPrint === 'true',
        printReceiptEnabled: printReceipt !== 'false',
        isKitchenEnabled: kitchenEnabled === 'true',
      });
    } catch {
      // Keep defaults
    }
  },
}));
