import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Platform,
  StatusBar as RNStatusBar
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Divider, Button, Portal, Dialog, Provider as PaperProvider } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

const formatDayDateYear = (dateStr: string | null | undefined): string => {
  if (!dateStr) return '-';
  try {
    const parts = dateStr.split(' ')[0].split('-');
    if (parts.length !== 3) {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return getIndoFormattedDate(date);
    }
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return getIndoFormattedDate(date);
  } catch (e) {
    return dateStr;
  }
};

const getIndoFormattedDate = (date: Date): string => {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const dayName = days[date.getDay()];
  const day = date.getDate();
  const monthName = months[date.getMonth()];
  const year = date.getFullYear();
  return `${dayName}, ${day} ${monthName} ${year}`;
};

const PO_STATUS_COLOR: Record<string, string> = {
  draft: '#64748B',
  ordered: '#2563EB',
  partial: '#D97706',
  received: '#10B981',
  cancelled: '#EF4444'
};

const PO_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  ordered: 'Dipesan',
  partial: 'Parsial',
  received: 'Diterima',
  cancelled: 'Dibatalkan'
};

export default function PODetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  const [poData, setPoData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Receive States
  const [poReceiveOpen, setPoReceiveOpen] = useState(false);
  const [poReceiveQtyInput, setPoReceiveQtyInput] = useState<Record<string, string>>({});
  const [poReceiveExpInput, setPoReceiveExpInput] = useState<Record<string, string>>({});
  const [poReceiveSaving, setPoReceiveSaving] = useState(false);

  const fetchPODetail = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/admin/purchase-orders/${id}`);
      setPoData(response.data);
    } catch (e: any) {
      console.log('Failed fetching PO detail:', e);
      showAlert('Gagal', 'Gagal memuat detail Purchase Order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchPODetail();
    }
  }, [id]);

  const openReceivePO = () => {
    if (!poData || !poData.items) return;
    const initialQties: Record<string, string> = {};
    const initialExps: Record<string, string> = {};
    (poData.items || []).forEach((prod: any, idx: number) => {
      const remaining = Math.max(0, Number(prod.quantity) - Number(prod.received_quantity || 0));
      initialQties[`qty_${idx}`] = String(remaining);
      initialExps[`exp_${idx}`] = '';
    });
    setPoReceiveQtyInput(initialQties);
    setPoReceiveExpInput(initialExps);
    setPoReceiveOpen(true);
  };

  const handleReceivePO = async () => {
    setPoReceiveSaving(true);
    try {
      const itemsPayload = (poData.items || []).map((item: any, idx: number) => ({
        id: item.id,
        received_qty: Number(poReceiveQtyInput[`qty_${idx}`]) || 0,
        expired_at: poReceiveExpInput[`exp_${idx}`] || null
      }));
      await api.post(`/admin/purchase-orders/${poData.id}/receive`, { items: itemsPayload });
      showAlert('Sukses', 'Barang berhasil diterima & stok diperbarui!');
      setPoReceiveOpen(false);
      fetchPODetail();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal memproses penerimaan barang.');
    } finally {
      setPoReceiveSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <StatusBar style="dark" />
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <Text style={styles.whiteHeaderTitle}>Detail Purchase Order</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.centerWrap}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={styles.loadingText}>Memuat rincian PO...</Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!poData) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <StatusBar style="dark" />
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <Text style={styles.whiteHeaderTitle}>Detail Purchase Order</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.centerWrap}>
            <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#8A7A71" />
            <Text style={styles.emptyTitle}>Data Tidak Ditemukan</Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <PaperProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }} edges={['top', 'left', 'right']}>
          <StatusBar style="dark" />

          {/* HEADER */}
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.whiteHeaderTitle}>Detail Purchase Order</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: BRAND, marginTop: 1 }}>
                {poData.po_number}
              </Text>
            </View>
            <View style={{ width: 40, alignItems: 'flex-end' }}>
              <View style={[styles.statusBadge, { backgroundColor: PO_STATUS_COLOR[poData.status] + '15' }]}>
                <Text style={[styles.statusBadgeText, { color: PO_STATUS_COLOR[poData.status] }]}>
                  {PO_STATUS_LABEL[poData.status]}
                </Text>
              </View>
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
            {/* INFO BOX */}
            <View style={styles.infoCard}>
              <Text style={styles.cardSectionTitle}>Informasi Pengadaan</Text>
              <Divider style={styles.cardDivider} />
              
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Outlet Penerima</Text>
                <Text style={styles.detailValue}>{poData.branch?.name}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Pemasok</Text>
                <Text style={styles.detailValue}>{poData.supplier?.name || '-'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Tanggal Pemesanan</Text>
                <Text style={styles.detailValue}>{formatDayDateYear(poData.order_date)}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Estimasi Tanggal Tiba</Text>
                <Text style={styles.detailValue}>{formatDayDateYear(poData.expected_date)}</Text>
              </View>
              <View style={[styles.detailRow, { marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F4EAE1' }]}>
                <Text style={[styles.detailLabel, { fontWeight: '800', color: '#2A1C15' }]}>Total Biaya</Text>
                <Text style={[styles.detailValue, { color: BRAND, fontWeight: '900', fontSize: 15 }]}>
                  {formatCurrency(poData.total)}
                </Text>
              </View>
            </View>

            {poData.notes && (
              <View style={[styles.infoCard, { marginTop: 12 }]}>
                <Text style={styles.cardSectionTitle}>Catatan</Text>
                <Divider style={styles.cardDivider} />
                <Text style={{ fontSize: 12, color: '#5C4A41', lineHeight: 18 }}>{poData.notes}</Text>
              </View>
            )}

            {/* LIST BARANG */}
            <View style={[styles.infoCard, { marginTop: 12 }]}>
              <Text style={styles.cardSectionTitle}>Daftar Barang yang Dipesan ({poData.items?.length || 0})</Text>
              <Divider style={styles.cardDivider} />

              {poData.items?.map((prod: any, idx: number) => {
                const receivedAll = (prod.received_quantity || 0) >= Number(prod.quantity);
                return (
                  <View key={idx} style={[styles.prodItemRow, idx > 0 && { borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 12, marginTop: 12 }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.prodName}>{prod.product_name}</Text>
                      <Text style={styles.prodPrice}>
                        {formatCurrency(prod.unit_price)} / unit
                      </Text>
                      <Text style={{ fontSize: 11, color: '#8A7A71', marginTop: 3 }}>
                        Jumlah Dipesan: <Text style={{ fontWeight: '800', color: '#2A1C15' }}>{prod.quantity} Pcs</Text>
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <View style={[styles.stockBadge, { backgroundColor: receivedAll ? '#ECFDF5' : '#FEF3C7' }]}>
                        <Text style={[styles.stockBadgeText, { color: receivedAll ? '#10B981' : '#D97706' }]}>
                          Diterima: {prod.received_quantity || 0}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          {/* BOTTOM BUTTON */}
          {['ordered', 'partial', 'draft'].includes(poData.status) && (
            <View style={styles.stickyFooter}>
              <TouchableOpacity
                style={styles.receiveBtn}
                onPress={openReceivePO}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="check-circle-outline" size={20} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.receiveBtnText}>Terima Barang Masuk</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* DIALOG RECEIVE PO */}
          <Portal>
            <Dialog visible={poReceiveOpen} onDismiss={() => setPoReceiveOpen(false)} style={styles.dialog}>
              <View style={{ paddingVertical: 10 }}>
                <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                  <Text style={styles.dialogTitle}>Penerimaan Barang PO</Text>
                  <Text style={{ textAlign: 'center', fontSize: 11, fontWeight: '700', color: BRAND }}>
                    {poData.po_number}
                  </Text>
                </View>

                <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#8A7A71', marginBottom: 12 }}>
                      Masukkan jumlah fisik yang telah sampai di toko/gudang:
                    </Text>

                    {(poData.items || []).map((prod: any, idx: number) => {
                      const remaining = Math.max(0, Number(prod.quantity) - Number(prod.received_quantity || 0));
                      return (
                        <View key={idx} style={{ marginBottom: 16, backgroundColor: '#FAF5F1', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E4D5C9' }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#2A1C15' }}>{prod.product_name}</Text>
                          <Text style={{ fontSize: 10, color: '#8A7A71', marginTop: 1, marginBottom: 8 }}>
                            Dipesan: {prod.quantity} • Sisa: {remaining} Pcs
                          </Text>

                          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 9, fontWeight: '900', color: '#8A7A71', textTransform: 'uppercase', marginBottom: 3 }}>Jumlah Diterima</Text>
                              <TextInput
                                style={{ backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: BRAND, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, fontWeight: '800', color: '#2A1C15' }}
                                keyboardType="number-pad"
                                value={poReceiveQtyInput[`qty_${idx}`]}
                                onChangeText={(text) => setPoReceiveQtyInput(prev => ({ ...prev, [`qty_${idx}`]: text }))}
                              />
                            </View>
                            <View style={{ flex: 1.3 }}>
                              <Text style={{ fontSize: 9, fontWeight: '900', color: '#8A7A71', textTransform: 'uppercase', marginBottom: 3 }}>Tgl Kedaluwarsa (Opsional)</Text>
                              <TextInput
                                style={{ backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#8A7A71', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, color: '#2A1C15' }}
                                placeholder="YYYY-MM-DD"
                                placeholderTextColor="#A39081"
                                value={poReceiveExpInput[`exp_${idx}`]}
                                onChangeText={(text) => setPoReceiveExpInput(prev => ({ ...prev, [`exp_${idx}`]: text }))}
                              />
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>

                <View style={styles.btnRow}>
                  <Button textColor="#5C4A41" onPress={() => setPoReceiveOpen(false)}>Batal</Button>
                  <Button
                    mode="contained"
                    buttonColor={BRAND}
                    loading={poReceiveSaving}
                    onPress={handleReceivePO}
                  >
                    Simpan Penerimaan
                  </Button>
                </View>
              </View>
            </Dialog>
          </Portal>

        </SafeAreaView>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F4EAE1'
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center'
  },
  whiteHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2A1C15',
    textAlign: 'center'
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignItems: 'center'
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase'
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '700'
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginTop: 12
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F4EAE1'
  },
  cardSectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#5C4A41'
  },
  cardDivider: {
    marginVertical: 10,
    backgroundColor: '#F4EAE1'
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6
  },
  detailLabel: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600'
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15'
  },
  prodItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  prodName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15'
  },
  prodPrice: {
    fontSize: 11,
    color: BRAND,
    fontWeight: '700',
    marginTop: 1
  },
  stockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  stockBadgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F4EAE1',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16
  },
  receiveBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%'
  },
  receiveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900'
  },
  dialog: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    maxHeight: '80%'
  },
  dialogTitle: {
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
    color: '#2A1C15'
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F4EAE1',
    gap: 8,
    marginTop: 12
  }
});
