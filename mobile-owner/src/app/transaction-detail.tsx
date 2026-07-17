import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Button } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatCurrency = (val: any) => {
  if (val === undefined || val === null || val === '') return 'Rp 0';
  const num = Math.round(Number(val));
  return `Rp ${num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
};

const formatDate = (dateStr: string) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).replace(/,/g, '');
  } catch {
    return dateStr;
  }
};

const getPaymentLabel = (method: string) => {
  const m = String(method || '').toLowerCase();
  if (m === 'cash') return 'TUNAI';
  if (m === 'qris') return 'QRIS';
  if (m === 'bank' || m === 'transfer') return 'TRANSFER';
  return m.toUpperCase();
};

export default function TransactionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [tx, setTx] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [refModalVisible, setRefModalVisible] = useState(false);

  const handleDelete = () => {
    Alert.alert(
      'Hapus Transaksi',
      'Apakah Anda yakin ingin menghapus transaksi ini? Tindakan ini tidak dapat dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await api.delete(`/admin/transactions/${tx.id}`);
              showAlert('Sukses', 'Transaksi berhasil dihapus');
              router.back();
            } catch (err: any) {
              showAlert('Gagal', err.response?.data?.message || 'Gagal menghapus transaksi');
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  useEffect(() => {
    const fetchTxDetail = async () => {
      try {
        const res = await api.get(`/admin/transactions/${id}`);
        setTx(res.data?.data || res.data);
      } catch (err) {
        console.error('Error fetching transaction detail', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) {
      fetchTxDetail();
    }
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadingText}>Memuat detail nota...</Text>
      </SafeAreaView>
    );
  }

  if (!tx) {
    return (
      <SafeAreaView style={styles.errorContainer}>
        <StatusBar style="dark" />
        <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#EF4444" />
        <Text style={styles.errorText}>Nota Transaksi Tidak Ditemukan</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.errorBackBtn}>
          <Text style={styles.errorBackText}>Kembali</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={styles.whiteHeaderTitle}>Detail Transaksi</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.receiptPaper}>
          {/* Paper header */}
          <View style={styles.receiptHeader}>
            <Text style={styles.receiptStoreName}>
              {user?.tenant?.name || 'INKASIR STORE'}
            </Text>
            <Text style={styles.receiptStoreBranch}>
              {tx.branch?.name || 'Cabang Utama'}
            </Text>
            <Text style={styles.receiptTitle}>
              *** NOTA PENJUALAN ***
            </Text>
          </View>

          <View style={styles.receiptDashDivider} />

          {/* Receipt general info */}
          <View style={styles.receiptInfoRow}>
            <Text style={styles.receiptInfoText}>NO. NOTA :</Text>
            <Text style={styles.receiptInfoValue}>{tx.transaction_code}</Text>
          </View>
          <View style={styles.receiptInfoRow}>
            <Text style={styles.receiptInfoText}>TANGGAL  :</Text>
            <Text style={styles.receiptInfoValue}>{formatDate(tx.created_at)}</Text>
          </View>
          <View style={styles.receiptInfoRow}>
            <Text style={styles.receiptInfoText}>KASIR    :</Text>
            <Text style={styles.receiptInfoValue}>{tx.cashier?.name || 'Kasir Toko'}</Text>
          </View>
          {tx.member && (
            <View style={styles.receiptInfoRow}>
              <Text style={styles.receiptInfoText}>MEMBER   :</Text>
              <Text style={[styles.receiptInfoValue, { color: '#D97706' }]}>
                {tx.member.name}
              </Text>
            </View>
          )}

          <View style={styles.receiptDashDivider} />

          {/* List of items */}
          <Text style={styles.receiptSectionTitle}>DAFTAR BELANJA:</Text>
          {tx.items?.map((prod: any, idx: number) => (
            <View key={idx} style={styles.receiptItemRow}>
              <View style={styles.receiptItemMain}>
                <Text style={styles.receiptItemName} numberOfLines={2}>
                  {prod.product_name || prod.product?.name}
                </Text>
                <Text style={styles.receiptItemTotal}>
                  {formatCurrency((prod.unit_price || prod.price) * parseFloat(prod.quantity))}
                </Text>
              </View>
              <Text style={styles.receiptItemDetails}>
                {parseFloat(prod.quantity)} {prod.product?.unit?.name || 'pcs'} x {formatCurrency(prod.unit_price || prod.price)}
              </Text>
            </View>
          ))}

          <View style={styles.receiptDashDivider} />

          {/* Pricing Breakdown */}
          <View style={styles.receiptTotalRow}>
            <Text style={styles.receiptTotalLabel}>TOTAL BELANJA</Text>
            <Text style={styles.receiptTotalValue}>
              {formatCurrency(tx.total)}
            </Text>
          </View>

          {Number(tx.tax_amount || 0) > 0 && (
            <View style={styles.receiptTotalRow}>
              <Text style={[styles.receiptInfoText, { color: '#D97706' }]}>PAJAK / PPN</Text>
              <Text style={[styles.receiptInfoValue, { color: '#D97706' }]}>
                +{formatCurrency(tx.tax_amount)}
              </Text>
            </View>
          )}

          {Number(tx.point_value || 0) > 0 && (
            <View style={styles.receiptTotalRow}>
              <Text style={styles.receiptRedeemedLabel}>POTONGAN POIN</Text>
              <Text style={styles.receiptRedeemedValue}>
                -{formatCurrency(tx.point_value)}
              </Text>
            </View>
          )}

          {Number(tx.point_earned || 0) > 0 && (
            <View style={styles.receiptTotalRow}>
              <Text style={styles.receiptEarnedLabel}>POIN DIPEROLEH</Text>
              <Text style={styles.receiptEarnedValue}>
                +{Number(tx.point_earned)} Pts
              </Text>
            </View>
          )}

          <View style={styles.receiptTotalRow}>
            <Text style={[styles.receiptInfoText, { color: '#10B981' }]}>ESTIMASI LABA</Text>
            <Text style={[styles.receiptInfoValue, { color: '#10B981' }]}>
              {formatCurrency(tx.profit || (tx.total * 0.45))}
            </Text>
          </View>

          <View style={styles.receiptTotalRow}>
            <Text style={styles.receiptInfoText}>METODE BAYAR</Text>
            <Text style={styles.receiptInfoValue}>
              {getPaymentLabel(tx.payments?.[0]?.method || tx.payment_method || 'cash')}
            </Text>
          </View>

          {tx.payments?.[0]?.reference && (
            <View style={styles.receiptTotalRow}>
              <Text style={styles.receiptInfoText}>NO. REFERENSI</Text>
              <TouchableOpacity
                onPress={() => setRefModalVisible(true)}
                style={{
                  paddingVertical: 4,
                  paddingHorizontal: 12,
                  backgroundColor: '#FFF7ED',
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: '#FFEDD5'
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#f06209' }}>Lihat</Text>
              </TouchableOpacity>
            </View>
          )}

          {Number(tx.payments?.[0]?.payment_data?.admin_fee || 0) > 0 && (
            <>
              <View style={styles.receiptTotalRow}>
                <Text style={styles.receiptInfoText}>BIAYA ADMIN QRIS</Text>
                <Text style={[styles.receiptInfoValue, { color: '#EF4444' }]}>
                  +{formatCurrency(tx.payments[0].payment_data.admin_fee)}
                </Text>
              </View>
              <View style={[styles.receiptTotalRow, { backgroundColor: '#F0FDF4', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 2, marginTop: 4 }]}>
                <Text style={[styles.receiptInfoText, { fontWeight: '700', color: '#059669' }]}>TOTAL BAYAR</Text>
                <Text style={[styles.receiptInfoValue, { fontWeight: '800', color: '#059669' }]}>
                  {formatCurrency(Number(tx.total) + Number(tx.payments[0].payment_data.admin_fee))}
                </Text>
              </View>
            </>
          )}


          <View style={styles.receiptDashDivider} />

          {/* Footer and Simulated Barcode */}
          <View style={styles.receiptFooter}>
            <Text style={styles.receiptFooterText}>* TERIMA KASIH ATAS KUNJUNGAN ANDA *</Text>
            <Text style={styles.receiptFooterSubtext}>InKasir - Solusi Kasir Terbaik</Text>
            
            <View style={styles.receiptBarcodeWrap}>
              <MaterialCommunityIcons name="barcode" size={40} color="#2A1C15" />
              <Text style={styles.receiptBarcodeText}>
                {tx.transaction_code}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleDelete}
          disabled={deleting}
          style={styles.deleteBtn}
          activeOpacity={0.8}
        >
          {deleting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <MaterialCommunityIcons name="trash-can-outline" size={20} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.deleteBtnText}>Hapus Transaksi</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal
        visible={refModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setRefModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', width: '100%', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '900', color: '#2A1C15' }}>Detail Nomor Referensi</Text>
              <TouchableOpacity onPress={() => setRefModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#8A7A71" />
              </TouchableOpacity>
            </View>
            <View style={{ backgroundColor: '#F8FAF5', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E6EFE0', marginBottom: 20 }}>
              <Text style={{ fontSize: 14, fontFamily: 'monospace', color: '#2A1C15', textAlign: 'center', fontWeight: '700' }} selectable={true}>
                {tx?.payments?.[0]?.reference || '-'}
              </Text>
            </View>
            <Button
              mode="contained"
              onPress={() => setRefModalVisible(false)}
              buttonColor={BRAND}
              labelStyle={{ fontWeight: '800', color: '#fff' }}
              style={{ borderRadius: 8 }}
            >
              Tutup
            </Button>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  loadingText: {
    marginTop: 12,
    color: '#8A7A71',
    fontSize: 14,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2A1C15',
    marginTop: 12,
    marginBottom: 20,
  },
  errorBackBtn: {
    backgroundColor: BRAND,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  errorBackText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 14,
  },
  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F4EAE1',
  },
  whiteHeaderTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: BRAND,
  },
  scroll: {
    padding: 16,
  },
  receiptPaper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16,
  },
  receiptHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  receiptStoreName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    textAlign: 'center',
  },
  receiptStoreBranch: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '700',
    marginTop: 2,
  },
  receiptTitle: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '800',
    marginTop: 8,
  },
  receiptDashDivider: {
    borderStyle: 'dashed',
    borderWidth: 0.8,
    borderColor: '#E6D8CE',
    marginVertical: 12,
  },
  receiptInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  receiptInfoText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#8A7A71',
  },
  receiptInfoValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2A1C15',
  },
  receiptSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#8A7A71',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  receiptItemRow: {
    marginBottom: 10,
  },
  receiptItemMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  receiptItemName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    flex: 1,
    marginRight: 12,
  },
  receiptItemTotal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
  },
  receiptItemDetails: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '700',
    marginTop: 2,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  receiptTotalLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
  },
  receiptTotalValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
  },
  receiptRedeemedLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#EF4444',
  },
  receiptRedeemedValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#EF4444',
  },
  receiptEarnedLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#10B981',
  },
  receiptEarnedValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#10B981',
  },
  receiptFooter: {
    alignItems: 'center',
    marginTop: 8,
  },
  receiptFooterText: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '800',
    textAlign: 'center',
  },
  receiptFooterSubtext: {
    fontSize: 10,
    color: '#A39288',
    fontWeight: '700',
    marginTop: 2,
  },
  receiptBarcodeWrap: {
    alignItems: 'center',
    marginTop: 12,
  },
  receiptBarcodeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2A1C15',
    marginTop: 2,
  },
  deleteBtn: {
    backgroundColor: '#EF4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 20,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  deleteBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
