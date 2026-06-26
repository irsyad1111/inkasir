import { useAlertStore } from '../store/alertStore';
import type { AlertButton, AlertType } from '../store/alertStore';

/**
 * Drop-in replacement untuk Alert.alert()
 * Usage:
 *   showAlert('Judul', 'Pesan')
 *   showAlert('Sukses', 'Berhasil!', [{ text: 'OK' }], 'success')
 *   showAlert('Hapus?', 'Yakin?', [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: () => {} }], 'confirm')
 */
export function showAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[],
  type?: AlertType
) {
  // Auto-detect type dari title jika tidak diberikan
  const autoType: AlertType = type ?? (() => {
    const t = title.toLowerCase();
    if (t.includes('sukses') || t.includes('berhasil') || t.includes('selesai')) return 'success';
    if (t.includes('gagal') || t.includes('error') || t.includes('salah') || t.includes('keluar')) return 'error';
    if (t.includes('hapus') || t.includes('konfirmasi') || t.includes('yakin') || t.includes('warning') || t.includes('perhatian') || t.includes('kurang') || t.includes('habis')) return 'warning';
    if (t.includes('pilih') || t.includes('info')) return 'info';
    return 'info';
  })();

  useAlertStore.getState().showAlert({
    type: autoType,
    title,
    message: message ?? '',
    buttons: buttons ?? [{ text: 'OK' }],
  });
}
