import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, TextInput, Modal, FlatList,
  StatusBar as RNStatusBar, Alert, Platform
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

type TransactionItem = {
  id: number;
  product_name: string;
  variant_name?: string;
  quantity: number;
  unit_price: number;
  notes?: string;
};

type TableOrder = {
  id: number;
  transaction_code: string;
  table_number: string;
  queue_number?: number;
  total: number;
  notes: string;
  created_at: string;
  items: TransactionItem[];
  payments: { method: string; amount: number }[];
};

const BRAND = '#f06209';
const BG = '#F7F7F7';

export default function TableOrdersListScreen() {
  const [orders, setOrders] = useState<TableOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  // Settle modal states
  const [settleModalVisible, setSettleModalVisible] = useState(false);
  const [activeOrder, setActiveOrder] = useState<TableOrder | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [changeAmount, setChangeAmount] = useState(0);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get('/admin/table-orders');
      if (res.data && res.data.data) {
        setOrders(res.data.data);
      }
    } catch (err: any) {
      console.log('Fetch table orders error:', err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal memuat pesanan meja.');
    }
  }, []);

  const initData = useCallback(async () => {
    setLoading(true);
    await fetchOrders();
    setLoading(false);
  }, [fetchOrders]);

  useEffect(() => {
    initData();
  }, [initData]);

  const handleOpenSettle = (order: TableOrder) => {
    setActiveOrder(order);
    setPaymentMethod('cash');
    setPaidAmount(Math.round(order.total).toString());
    setChangeAmount(0);
    setSettleModalVisible(true);
  };

  const handlePaidAmountChange = (text: string) => {
    setPaidAmount(text);
    const amountNum = parseFloat(text) || 0;
    const total = activeOrder?.total || 0;
    setChangeAmount(Math.max(0, amountNum - total));
  };

  const handleConfirmSettle = async () => {
    if (!activeOrder) return;
    const amountNum = parseFloat(paidAmount) || 0;
    if (paymentMethod === 'cash' && amountNum < activeOrder.total) {
      showAlert('Peringatan', 'Jumlah bayar kurang dari total tagihan.');
      return;
    }

    setConfirming(true);
    try {
      await api.post(`/admin/table-orders/${activeOrder.id}/confirm`, {
        payment_method: paymentMethod,
        paid_amount: paymentMethod === 'cash' ? amountNum : activeOrder.total
      });

      showAlert('Sukses', 'Pembayaran berhasil dikonfirmasi.');
      setSettleModalVisible(false);
      fetchOrders();
    } catch (err: any) {
      console.log('Confirm payment error:', err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal mengonfirmasi pembayaran.');
    } finally {
      setConfirming(false);
    }
  };

  const formatCurrency = (val: number) => {
    const num = Math.round(val || 0);
    return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const parseCustomerName = (notes: string) => {
    if (!notes) return 'Pelanggan';
    return notes.replace('Self-Order: ', '');
  };

  const getRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.max(0, Math.floor(diffMs / 60000));
      
      if (diffMins < 1) return 'Baru saja';
      if (diffMins < 60) return `${diffMins} menit lalu`;
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (err) {
      return '';
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 8, padding: 4 }}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.brandName}>Pesanan QR Meja</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity style={{ marginRight: 16, padding: 4 }} onPress={() => router.push('/restaurant-tables')}>
            <MaterialCommunityIcons name="table-chair" size={22} color={BRAND} />
          </TouchableOpacity>
          <TouchableOpacity style={{ padding: 4 }} onPress={fetchOrders}>
            <MaterialCommunityIcons name="refresh" size={22} color={BRAND} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadingText}>Memuat pesanan masuk...</Text>
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 100 }}>
          {orders.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="bell-ring-outline" size={80} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Belum Ada Pesanan</Text>
              <Text style={styles.emptySub}>Pesanan dari pelanggan yang memindai QR code meja akan muncul di sini secara real-time.</Text>
            </View>
          ) : (
            orders.map((order) => (
              <View key={order.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.customerName}>
                      {parseCustomerName(order.notes)}
                    </Text>
                    <View style={styles.tableRow}>
                      <Text style={styles.tableBadge}>{order.table_number}</Text>
                      {order.queue_number && (
                        <Text style={styles.queueText}>Antrean #{order.queue_number}</Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.headerRight}>
                    <Text style={styles.timeText}>{getRelativeTime(order.created_at)}</Text>
                    <Text style={styles.payMethodBadge}>
                      {order.payments[0]?.method === 'qris_shared' ? 'QRIS (HP)' : 'Bayar Kasir'}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                {/* Items List */}
                <View style={styles.itemsContainer}>
                  {order.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName}>
                          {item.quantity}x {item.product_name}
                        </Text>
                        {item.variant_name && (
                          <Text style={styles.variantName}>Varian: {item.variant_name}</Text>
                        )}
                        {item.notes && (
                          <Text style={styles.itemNotes}>"{item.notes}"</Text>
                        )}
                      </View>
                      <Text style={styles.itemPrice}>{formatCurrency(item.unit_price * item.quantity)}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.divider} />

                <View style={styles.cardFooter}>
                  <View>
                    <Text style={styles.totalLabel}>TOTAL BILL</Text>
                    <Text style={styles.totalValue}>{formatCurrency(order.total)}</Text>
                  </View>

                  <TouchableOpacity style={styles.settleBtn} onPress={() => handleOpenSettle(order)}>
                    <MaterialCommunityIcons name="checkbox-marked-circle-outline" size={18} color="#fff" />
                    <Text style={styles.settleBtnText}>Proses Pembayaran</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* SETTLE PAYMENT MODAL */}
      <Modal visible={settleModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pembayaran: {parseCustomerName(activeOrder?.notes || '')}</Text>
              <TouchableOpacity onPress={() => setSettleModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Pilih Metode Pembayaran</Text>
              <View style={styles.pickerContainer}>
                {[
                  { id: 'cash', name: 'Tunai / Cash' },
                  { id: 'qris', name: 'QRIS' },
                  { id: 'debit', name: 'Debit Card' }
                ].map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.pickerItem,
                      paymentMethod === item.id && styles.pickerItemActive
                    ]}
                    onPress={() => {
                      setPaymentMethod(item.id);
                      if (item.id !== 'cash') {
                        setPaidAmount(Math.round(activeOrder?.total || 0).toString());
                        setChangeAmount(0);
                      }
                    }}
                  >
                    <Text style={[
                      styles.pickerText,
                      paymentMethod === item.id && styles.pickerTextActive
                    ]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {paymentMethod === 'cash' && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Jumlah Bayar (Tunai)</Text>
                <TextInput
                  style={styles.input}
                  value={paidAmount}
                  onChangeText={handlePaidAmountChange}
                  keyboardType="numeric"
                  placeholder="Masukkan nominal..."
                  placeholderTextColor="#94A3B8"
                />
              </View>
            )}

            <View style={styles.billBoard}>
              <View style={styles.billRow}>
                <Text style={styles.billLabel}>Total Tagihan</Text>
                <Text style={styles.billVal}>{formatCurrency(activeOrder?.total || 0)}</Text>
              </View>
              {paymentMethod === 'cash' && (
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Kembalian</Text>
                  <Text style={[styles.billVal, { color: BRAND, fontWeight: 'bold' }]}>{formatCurrency(changeAmount)}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity 
              style={[styles.saveBtn, confirming && { opacity: 0.7 }]} 
              onPress={handleConfirmSettle}
              disabled={confirming}
            >
              {confirming ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Selesaikan Transaksi</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1'
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  brandName: {
    fontSize: 20,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: -0.5
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 10,
    fontWeight: '500',
  },
  scroll: {
    flex: 1,
    padding: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#334155',
    marginTop: 16,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  customerName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  tableBadge: {
    fontSize: 11,
    fontWeight: 'bold',
    color: BRAND,
    backgroundColor: BRAND + '12',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  queueText: {
    fontSize: 11,
    color: '#64748B',
    marginLeft: 8,
    fontWeight: '600',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  timeText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  payMethodBadge: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#10B981',
    backgroundColor: '#10B98115',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  itemsContainer: {
    marginVertical: 4,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  variantName: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  itemNotes: {
    fontSize: 11,
    color: '#F59E0B',
    fontStyle: 'italic',
    marginTop: 1,
  },
  itemPrice: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#334155',
    marginLeft: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 9,
    color: '#94A3B8',
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: 'black',
    color: '#1E293B',
    marginTop: 1,
  },
  settleBtn: {
    flexDirection: 'row',
    backgroundColor: BRAND,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  settleBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#475569',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#1E293B',
    backgroundColor: '#F8FAFC',
  },
  pickerContainer: {
    flexDirection: 'row',
    marginTop: 4,
  },
  pickerItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  pickerItemActive: {
    backgroundColor: BRAND + '10',
    borderColor: BRAND,
  },
  pickerText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  pickerTextActive: {
    color: BRAND,
    fontWeight: 'bold',
  },
  billBoard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  billLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  billVal: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
  }
});
