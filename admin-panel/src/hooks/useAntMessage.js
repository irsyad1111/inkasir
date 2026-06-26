/**
 * useAntMessage – helper hook agar seluruh halaman bisa
 * memakai Ant Design message yang context-aware (menghindari
 * warning "Static function can not consume context").
 *
 * Cukup impor hook ini di komponen manapun:
 *   import { useAntMessage } from '../../hooks/useAntMessage';
 *   const message = useAntMessage();
 *   message.success('Berhasil!');
 */
import { App } from 'antd';

export function useAntMessage() {
  const { message } = App.useApp();
  return message;
}

export function useAntModal() {
  const { modal } = App.useApp();
  return modal;
}

export function useAntNotification() {
  const { notification } = App.useApp();
  return notification;
}
