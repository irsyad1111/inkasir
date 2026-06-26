import { create } from 'zustand';

export type AlertType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AlertState {
  visible: boolean;
  type: AlertType;
  title: string;
  message: string;
  buttons: AlertButton[];
  // Actions
  showAlert: (params: {
    type?: AlertType;
    title: string;
    message?: string;
    buttons?: AlertButton[];
  }) => void;
  hideAlert: () => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  visible: false,
  type: 'info',
  title: '',
  message: '',
  buttons: [],

  showAlert: ({ type = 'info', title, message = '', buttons = [{ text: 'OK' }] }) => {
    set({ visible: true, type, title, message, buttons });
  },

  hideAlert: () => {
    set({ visible: false });
  },
}));
