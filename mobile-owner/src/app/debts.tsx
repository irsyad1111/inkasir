import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TextInput as RNTextInput, TouchableOpacity,
  Platform, StatusBar as RNStatusBar, Linking
} from 'react-native';
import { Text, ActivityIndicator, Snackbar, Portal, Dialog, Button, Divider } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209';
const BG = '#F7F7F7';

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export default function DebtsScreen() {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'unpaid' | 'partially_paid' | 'paid' | 'all'>('all');
  const [debts, setDebts] = useState<any[]>([]);
  const [filteredDebts, setFilteredDebts] = useState<any[]>([]);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Settle/Pay Debt Modal states
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'transfer' | 'qris'>('cash');
  const [payNotes, setPayNotes] = useState('');
  const [payingLoading, setPayingLoading] = useState(false);

  // History/Detail Modal states
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  useEffect(() => {
    loadDebts();
  }, []);

  useEffect(() => {
    filterDebts();
  }, [searchQuery, statusFilter, debts]);

  const loadDebts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/pos/debts', { params: { status: 'all' } });
      if (res.data && res.data.success) {
        setDebts(res.data.data || []);
      }
    } catch (err: any) {
      console.log('Error loading debts:', err);
      showAlert('Error', err.response?.data?.message || 'Gagal memuat data kasbon.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await api.get('/pos/debts', { params: { status: 'all' } });
      if (res.data && res.data.success) {
        setDebts(res.data.data || []);
      }
    } catch (err) {
      console.log('Error refreshing debts:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const filterDebts = () => {
    let temp = [...debts];

    // Filter status
    if (statusFilter !== 'all') {
      temp = temp.filter(d => d.status === statusFilter);
    }

    // Filter search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      temp = temp.filter(d => 
        d.debt_code?.toLowerCase().includes(query) ||
        d.member?.name?.toLowerCase().includes(query) ||
        d.member?.phone?.toLowerCase().includes(query)
      );
    }

    setFilteredDebts(temp);
  };

  const handleOpenPayModal = (debt: any) => {
    const remaining = Number(debt.amount) - Number(debt.paid_amount);
    setSelectedDebt(debt);
    setPayAmount(remaining.toString());
    setPayMethod('cash');
    setPayNotes('');
    setPayModalVisible(true);
  };

  const handleWhatsAppReminder = (item: any) => {
    const phone = item.member?.phone;
    if (!phone) {
      showAlert('Error', 'Pelanggan tidak memiliki nomor WhatsApp/telepon terdaftar.');
      return;
    }
    
    // Format phone number to international standard (remove leading 0 or +)
    let formattedPhone = phone.replace(/[^0-9]/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '62' + formattedPhone.slice(1);
    }
    
    const remaining = Number(item.amount) - Number(item.paid_amount);
    const text = `Halo Kak ${item.member?.name || 'Pelanggan'},\n\nKami dari Toko ingin mengingatkan mengenai tagihan Kasbon Kakak dengan detail berikut:\n\n*Kode Tagihan*: ${item.debt_code}\n*Total Tagihan*: ${formatCurrency(item.amount)}\n*Sisa Belum Dibayar*: *${formatCurrency(remaining)}*\n\nMohon untuk segera melakukan pelunasan ya Kak. Terima kasih banyak atas kerjasamanya. 🙏✨`;
    
    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
    
    Linking.openURL(url).catch(err => {
      console.error('Error opening WhatsApp link:', err);
      showAlert('Error', 'Gagal membuka WhatsApp. Pastikan aplikasi WhatsApp terinstal.');
    });
  };

  const handleProcessPayment = async () => {
    if (!selectedDebt) return;
    const amountNum = Number(payAmount);
    const remaining = Number(selectedDebt.amount) - Number(selectedDebt.paid_amount);

    if (isNaN(amountNum) || amountNum <= 0) {
      showAlert('Input Validasi', 'Jumlah pembayaran harus lebih besar dari 0.');
      return;
    }

    if (amountNum > remaining) {
      showAlert('Input Validasi', `Jumlah pembayaran melebihi sisa kasbon (maksimal ${formatCurrency(remaining)}).`);
      return;
    }

    setPayingLoading(true);
    try {
      const res = await api.post(`/pos/debts/${selectedDebt.id}/pay`, {
        amount: amountNum,
        payment_method: payMethod,
        notes: payNotes.trim() || undefined
      });

      if (res.data && res.data.success) {
        setSnackbarMessage('Pembayaran kasbon berhasil dicatat.');
        setSnackbarVisible(true);
        setPayModalVisible(false);
        // Refresh data
        await loadDebts();
      }
    } catch (err: any) {
      console.log('Error paying debt:', err);
      showAlert('Error', err.response?.data?.message || 'Gagal memproses pembayaran kasbon.');
    } finally {
      setPayingLoading(false);
    }
  };

  const calculateTotals = () => {
    let totalDebt = 0;
    let totalPaid = 0;
    let totalRemaining = 0;

    debts.forEach(d => {
      const amt = Number(d.amount || 0);
      const paid = Number(d.paid_amount || 0);
      totalDebt += amt;
      totalPaid += paid;
      totalRemaining += (amt - paid);
    });

    return { totalDebt, totalPaid, totalRemaining };
  };

  const { totalDebt, totalPaid, totalRemaining } = calculateTotals();

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      
      {/* ── REDESIGNED WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: BRAND, fontWeight: '900' }]}>
          Manajemen Kasbon
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Summary Box */}
      <View style={styles.summaryContainer}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Total Kasbon</Text>
            <Text style={[styles.summaryVal, { color: '#2A1C15' }]}>{formatCurrency(totalDebt)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Terbayar</Text>
            <Text style={[styles.summaryVal, { color: '#16A34A' }]}>{formatCurrency(totalPaid)}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Sisa</Text>
            <Text style={[styles.summaryVal, { color: '#DC2626' }]}>{formatCurrency(totalRemaining)}</Text>
          </View>
        </View>
      </View>

      {/* Filters & Search */}
      <View style={styles.searchFilterContainer}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
          <RNTextInput
            style={styles.searchInput}
            placeholder="Cari member, nomor telepon, kode..."
            placeholderTextColor="#8A7A71"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.tabsRow}>
          {[
            { key: 'all', label: 'Semua' },
            { key: 'unpaid', label: 'Belum Lunas' },
            { key: 'partially_paid', label: 'Dicicil' },
            { key: 'paid', label: 'Lunas' }
          ].map(t => {
            const active = statusFilter === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setStatusFilter(t.key as any)}
                style={[styles.tabItem, active && styles.tabItemActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Main List */}
      {loading && debts.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator color={BRAND} size="large" />
        </View>
      ) : (
        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={{ padding: 16, paddingBottom: 80 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} />
          }
        >
          {filteredDebts.length === 0 ? (
            <View style={styles.emptyWrap}>
              <MaterialCommunityIcons name="file-document-outline" size={48} color="#CDBEB3" />
              <Text style={styles.emptyText}>Tidak ada data kasbon ditemukan.</Text>
            </View>
          ) : (
            filteredDebts.map((item) => {
              const remaining = Number(item.amount) - Number(item.paid_amount);
              return (
                <View key={item.id} style={styles.debtCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View>
                      <Text style={styles.debtCode}>{item.debt_code}</Text>
                      <Text style={styles.debtDate}>
                        {new Date(item.created_at).toLocaleDateString('id-ID', {
                          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </Text>
                    </View>
                    <View style={[
                      styles.statusBadge,
                      item.status === 'paid' && styles.statusBadgePaid,
                      item.status === 'partially_paid' && styles.statusBadgePartial,
                    ]}>
                      <Text style={[
                        styles.statusText,
                        item.status === 'paid' && styles.statusTextPaid,
                        item.status === 'partially_paid' && styles.statusTextPartial,
                      ]}>
                        {item.status === 'paid' ? 'LUNAS' : item.status === 'partially_paid' ? 'DICICIL' : 'BELUM LUNAS'}
                      </Text>
                    </View>
                  </View>

                  <Divider style={styles.cardDivider} />

                  {/* Customer Info */}
                  <View style={styles.customerRow}>
                    <MaterialCommunityIcons name="account-outline" size={18} color="#8C7A6B" />
                    <Text style={styles.customerName}>{item.member?.name || 'Guest Member'}</Text>
                    <Text style={styles.customerPhone}>({item.member?.phone || '-'})</Text>
                  </View>

                  {/* Details */}
                  <View style={styles.amountsRow}>
                    <View>
                      <Text style={styles.amountLabel}>Total Kasbon</Text>
                      <Text style={styles.amountVal}>{formatCurrency(item.amount)}</Text>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.amountLabel}>Terbayar</Text>
                      <Text style={[styles.amountVal, { color: '#16A34A' }]}>{formatCurrency(item.paid_amount)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.amountLabel}>Sisa</Text>
                      <Text style={[styles.amountVal, { color: '#DC2626', fontWeight: 'bold' }]}>{formatCurrency(remaining)}</Text>
                    </View>
                  </View>

                  {item.notes ? (
                    <View style={styles.notesBox}>
                      <Text style={styles.notesText} numberOfLines={1}>
                        Note: {item.notes}
                      </Text>
                    </View>
                  ) : null}

                  {/* Action Buttons */}
                  <View style={styles.cardActions}>
                    <Button
                      mode="outlined"
                      compact
                      onPress={() => {
                        setSelectedDebt(item);
                        setDetailModalVisible(true);
                      }}
                      textColor="#5C4A41"
                      style={styles.actionBtnOutlined}
                      labelStyle={{ fontSize: 12 }}
                    >
                      Riwayat
                    </Button>

                    {item.status !== 'paid' && item.member?.phone ? (
                      <Button
                        mode="contained"
                        compact
                        onPress={() => handleWhatsAppReminder(item)}
                        buttonColor="#25D366"
                        textColor="#FFF"
                        style={styles.actionBtnContained}
                        labelStyle={{ fontSize: 12 }}
                        icon="whatsapp"
                      >
                        Tagih WA
                      </Button>
                    ) : null}

                    {item.status !== 'paid' && (
                      <Button
                        mode="contained"
                        compact
                        onPress={() => handleOpenPayModal(item)}
                        buttonColor={BRAND}
                        textColor="#FFF"
                        style={styles.actionBtnContained}
                        labelStyle={{ fontSize: 12 }}
                      >
                        Bayar Cicilan
                      </Button>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Snackbar Notif */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        style={styles.snackbar}
      >
        {snackbarMessage}
      </Snackbar>

      {/* PORTAL FOR DIALOGS */}
      <Portal>
        {/* DIALOG: BAYAR KASBON */}
        <Dialog visible={payModalVisible} onDismiss={() => !payingLoading && setPayModalVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Catat Pembayaran Kasbon</Dialog.Title>
          <Dialog.Content>
            {selectedDebt && (
              <View>
                <Text style={styles.dialogText}>
                  Kode: <Text style={{ fontWeight: 'bold' }}>{selectedDebt.debt_code}</Text>
                </Text>
                <Text style={styles.dialogText}>
                  Member: <Text style={{ fontWeight: 'bold' }}>{selectedDebt.member?.name || 'Guest'}</Text>
                </Text>
                <Text style={[styles.dialogText, { marginBottom: 12 }]}>
                  Sisa Hutang: <Text style={{ fontWeight: 'bold', color: '#DC2626' }}>{formatCurrency(Number(selectedDebt.amount) - Number(selectedDebt.paid_amount))}</Text>
                </Text>

                <Text style={styles.inputLabel}>Jumlah Bayar (Rp)</Text>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputPrefix}>Rp</Text>
                  <RNTextInput
                    style={styles.inputField}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#CDBEB3"
                    value={payAmount}
                    onChangeText={setPayAmount}
                  />
                </View>

                <Text style={styles.inputLabel}>Metode Pembayaran</Text>
                <View style={styles.payMethodsRow}>
                  {[
                    { key: 'cash', label: 'Tunai', icon: 'cash' },
                    { key: 'transfer', label: 'Transfer', icon: 'bank' },
                    { key: 'qris', label: 'QRIS', icon: 'qrcode' }
                  ].map((m) => {
                    const active = payMethod === m.key;
                    return (
                      <TouchableOpacity
                        key={m.key}
                        onPress={() => setPayMethod(m.key as any)}
                        style={[styles.payMethodBtn, active && styles.payMethodBtnActive]}
                      >
                        <MaterialCommunityIcons name={m.icon as any} size={18} color={active ? '#fff' : '#8C7A6B'} />
                        <Text style={[styles.payMethodBtnTxt, active && styles.payMethodBtnTxtActive]}>{m.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>Catatan (Opsional)</Text>
                <View style={[styles.inputWrap, { height: 60, paddingVertical: 4 }]}>
                  <RNTextInput
                    style={[styles.inputField, { height: '100%', textAlignVertical: 'top' }]}
                    placeholder="Contoh: Cicilan pertama, Pelunasan"
                    placeholderTextColor="#CDBEB3"
                    multiline
                    numberOfLines={2}
                    value={payNotes}
                    onChangeText={setPayNotes}
                  />
                </View>
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPayModalVisible(false)} disabled={payingLoading} textColor="#A39081">Batal</Button>
            <Button onPress={handleProcessPayment} loading={payingLoading} disabled={payingLoading} textColor={BRAND}>Simpan</Button>
          </Dialog.Actions>
        </Dialog>

        {/* DIALOG: RIWAYAT PEMBAYARAN KASBON */}
        <Dialog visible={detailModalVisible} onDismiss={() => setDetailModalVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Detail & Riwayat Pembayaran</Dialog.Title>
          <Dialog.Content>
            {selectedDebt && (
              <ScrollView style={{ maxHeight: 300 }}>
                <Text style={styles.dialogText}>Kode: <Text style={{ fontWeight: 'bold' }}>{selectedDebt.debt_code}</Text></Text>
                <Text style={styles.dialogText}>Member: <Text style={{ fontWeight: 'bold' }}>{selectedDebt.member?.name || 'Guest'}</Text></Text>
                <Text style={styles.dialogText}>Total Kasbon: <Text style={{ fontWeight: 'bold' }}>{formatCurrency(selectedDebt.amount)}</Text></Text>
                <Text style={styles.dialogText}>Total Terbayar: <Text style={{ fontWeight: 'bold', color: '#16A34A' }}>{formatCurrency(selectedDebt.paid_amount)}</Text></Text>
                <Text style={[styles.dialogText, { marginBottom: 16 }]}>Sisa Hutang: <Text style={{ fontWeight: 'bold', color: '#DC2626' }}>{formatCurrency(Number(selectedDebt.amount) - Number(selectedDebt.paid_amount))}</Text></Text>

                <Divider style={{ marginBottom: 12 }} />
                <Text style={{ fontWeight: 'bold', fontSize: 13, color: '#5C4A41', marginBottom: 8 }}>Daftar Pembayaran/Cicilan:</Text>

                {!selectedDebt.payments || selectedDebt.payments.length === 0 ? (
                  <Text style={{ fontStyle: 'italic', color: '#A39081', fontSize: 12 }}>Belum ada pembayaran yang tercatat.</Text>
                ) : (
                  selectedDebt.payments.map((p: any, idx: number) => (
                    <View key={p.id || idx} style={styles.historyItem}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontWeight: '700', fontSize: 13, color: '#2A1C15' }}>
                          {formatCurrency(p.amount)}
                        </Text>
                        <Text style={{ fontSize: 11, color: '#8C7A6B' }}>
                          {p.payment_method.toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 11, color: '#A39081' }}>
                          {new Date(p.payment_date || p.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        </Text>
                        {p.notes ? <Text style={{ fontSize: 11, color: '#5C4A41', fontStyle: 'italic' }}>"{p.notes}"</Text> : null}
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDetailModalVisible(false)} textColor={BRAND}>Tutup</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  // PREMIUM WHITE HEADER WITH FLOATING SHADOW
  whiteHeader: {
    height:
      Platform.OS === 'ios'
        ? 100
        : RNStatusBar.currentHeight
          ? RNStatusBar.currentHeight + 56
          : 80,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop:
      Platform.OS === 'ios'
        ? 44
        : RNStatusBar.currentHeight
          ? RNStatusBar.currentHeight + 4
          : 28,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1'
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center'
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryContainer: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  summaryCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 35,
    backgroundColor: '#F4EAE1',
  },
  summaryLabel: {
    fontSize: 10,
    color: '#8A7A71',
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  summaryVal: {
    fontSize: 14,
    fontWeight: '800',
  },
  searchFilterContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: BG,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    color: '#2A1C15',
    padding: 0,
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tabItem: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
  },
  tabItemActive: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8A7A71',
  },
  tabTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  listScroll: {
    flex: 1,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: '#A39081',
    marginTop: 12,
    fontSize: 14,
  },
  debtCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  debtCode: {
    fontWeight: 'bold',
    fontSize: 14,
    color: '#2A1C15',
  },
  debtDate: {
    fontSize: 11,
    color: '#A39081',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: '#FEE2E2',
  },
  statusBadgePaid: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgePartial: {
    backgroundColor: '#FEF3C7',
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#991B1B',
  },
  statusTextPaid: {
    color: '#166534',
  },
  statusTextPartial: {
    color: '#92400E',
  },
  cardDivider: {
    marginVertical: 12,
    backgroundColor: '#F3F4F6',
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  customerName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#5C4A41',
    marginLeft: 6,
  },
  customerPhone: {
    fontSize: 12,
    color: '#8C7A6B',
    marginLeft: 4,
  },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FAFAFA',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  amountLabel: {
    fontSize: 10,
    color: '#A39081',
    marginBottom: 4,
  },
  amountVal: {
    fontSize: 13,
    color: '#2A1C15',
  },
  notesBox: {
    backgroundColor: '#FFFBEB',
    padding: 6,
    borderRadius: 4,
    marginBottom: 12,
  },
  notesText: {
    fontSize: 11,
    color: '#B45309',
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  actionBtnOutlined: {
    borderColor: '#CDBEB3',
    borderRadius: 6,
  },
  actionBtnContained: {
    borderRadius: 6,
  },
  snackbar: {
    backgroundColor: '#2A1C15',
  },
  dialog: {
    backgroundColor: '#FFF',
    borderRadius: 12,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2A1C15',
  },
  dialogText: {
    fontSize: 13,
    color: '#5C4A41',
    marginBottom: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C4A41',
    marginTop: 12,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 48,
  },
  inputPrefix: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#5C4A41',
    marginRight: 6,
  },
  inputField: {
    flex: 1,
    fontSize: 14,
    color: '#2A1C15',
    padding: 0,
  },
  payMethodsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  payMethodBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  payMethodBtnActive: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },
  payMethodBtnTxt: {
    fontSize: 12,
    color: '#8C7A6B',
  },
  payMethodBtnTxtActive: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  historyItem: {
    backgroundColor: '#F9FAFB',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  }
});
