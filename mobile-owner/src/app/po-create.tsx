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
  Dimensions,
  StatusBar as RNStatusBar
} from 'react-native';
import { useRouter } from 'expo-router';
import { Divider, Button, Portal, Dialog, Provider as PaperProvider, Searchbar } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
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

export default function POCreateScreen() {
  const router = useRouter();

  // Options
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  // Form States
  const [poBranchId, setPoBranchId] = useState<number | null>(null);
  const [poSupplierId, setPoSupplierId] = useState<number | null>(null);
  const [poOrderDate, setPoOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<any[]>([
    { product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 }
  ]);
  const [saving, setSaving] = useState(false);

  // Selector Modals
  const [supplierSelectVisible, setSupplierSelectVisible] = useState(false);
  const [productSelectVisible, setProductSelectVisible] = useState(false);
  const [activePoItemIdx, setActivePoItemIdx] = useState<number | null>(null);
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
  const [productSearchQuery, setProductSearchQuery] = useState('');

  // DatePicker
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<'po_order' | 'po_expected' | null>(null);

  const fetchOptions = async () => {
    setLoadingOptions(true);
    try {
      const [suppRes, branchRes, prodRes] = await Promise.all([
        api.get('/admin/suppliers/all'),
        api.get('/admin/branches/all'),
        api.get('/admin/products', { params: { per_page: 500, with_variants: 1 } })
      ]);
      setSuppliers(suppRes.data || []);
      const activeBranches = branchRes.data || [];
      setBranches(activeBranches);
      if (activeBranches.length > 0) {
        setPoBranchId(activeBranches[0].id); // Auto select first branch
      }
      setProducts(prodRes.data?.data || prodRes.data || []);
    } catch (e: any) {
      console.log('Failed fetching options in POCreate:', e);
    } finally {
      setLoadingOptions(false);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, []);

  const triggerDatePicker = (target: 'po_order' | 'po_expected') => {
    setDatePickerTarget(target);
    setShowDatePicker(true);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate && datePickerTarget) {
      const yyyy = selectedDate.getFullYear();
      const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const dd = String(selectedDate.getDate()).padStart(2, '0');
      const formatted = `${yyyy}-${mm}-${dd}`;
      
      if (datePickerTarget === 'po_order') {
        setPoOrderDate(formatted);
      } else if (datePickerTarget === 'po_expected') {
        setPoExpectedDate(formatted);
      }
    }
  };

  const updatePOItem = (idx: number, key: string, val: any) => {
    const updated = [...poItems];
    updated[idx] = { ...updated[idx], [key]: val };
    if (key === 'product_id') {
      updated[idx].variant_id = null;
      const prod = products.find((p) => p.id === val);
      updated[idx].unit_price = Math.round(Number(prod?.base_price || 0));
    }
    setPoItems(updated);
  };

  const addPOItem = () => {
    setPoItems([...poItems, { product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 }]);
  };

  const removePOItem = (idx: number) => {
    setPoItems(poItems.filter((_, i) => i !== idx));
  };

  const calcPOTotal = () => {
    return poItems.reduce(
      (sum, item) => sum + (Number(item.unit_price) - Number(item.discount || 0)) * Number(item.quantity || 0),
      0
    );
  };

  const handleCreatePO = async () => {
    if (!poBranchId) {
      showAlert('Peringatan', 'Harap pilih Outlet / Toko Penerima.');
      return;
    }
    const validItems = poItems.filter((i) => i.product_id && Number(i.quantity) > 0);
    if (validItems.length === 0) {
      showAlert('Peringatan', 'Tambahkan minimal 1 barang dengan jumlah valid.');
      return;
    }

    setSaving(true);
    const payload = {
      branch_id: poBranchId,
      supplier_id: poSupplierId,
      order_date: poOrderDate,
      expected_date: poExpectedDate || null,
      notes: poNotes || null,
      items: validItems.map((i) => ({
        product_id: i.product_id,
        variant_id: i.variant_id || null,
        quantity: parseInt(i.quantity, 10),
        unit_price: Number(i.unit_price),
        discount: Number(i.discount)
      }))
    };

    try {
      await api.post('/admin/purchase-orders', payload);
      showAlert('Sukses', 'Purchase Order berhasil dibuat.');
      router.back();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal membuat Purchase Order.');
    } finally {
      setSaving(false);
    }
  };

  const filteredSuppliers = suppliers.filter(s =>
    (s.name || '').toLowerCase().includes(supplierSearchQuery.toLowerCase())
  );

  const filteredProducts = products.filter(p =>
    (p.name || '').toLowerCase().includes(productSearchQuery.toLowerCase())
  );

  if (loadingOptions) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <StatusBar style="dark" />
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <Text style={styles.whiteHeaderTitle}>Buat PO Baru</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.centerWrap}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={styles.loadingText}>Memuat form formulir PO...</Text>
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
            <Text style={styles.whiteHeaderTitle}>Buat Purchase Order Baru</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
            {/* UTAMA */}
            <View style={styles.formCard}>
              <Text style={styles.inputLabel}>Outlet Penerima *</Text>
              <View style={styles.pickerContainer}>
                {branches.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.pickerItem, poBranchId === b.id && styles.pickerItemActive]}
                    onPress={() => setPoBranchId(b.id)}
                  >
                    <Text style={[styles.pickerItemText, poBranchId === b.id && styles.pickerItemTextActive]}>
                      {b.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Pemasok / Distributor</Text>
              <TouchableOpacity
                onPress={() => setSupplierSelectVisible(true)}
                style={styles.selectDropdownBtn}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: poSupplierId === null ? '#A39081' : '#2A1C15' }}>
                  {poSupplierId === null
                    ? 'Pilih Pemasok...'
                    : suppliers.find(s => s.id === poSupplierId)?.name || 'Pilih Pemasok...'}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={18} color="#8A7A71" />
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tgl Pesan</Text>
                  <TouchableOpacity
                    style={styles.dateSelectorBtn}
                    onPress={() => triggerDatePicker('po_order')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dateSelectorText}>{formatDayDateYear(poOrderDate)}</Text>
                    <MaterialCommunityIcons name="calendar" size={16} color={BRAND} />
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tgl Estimasi Tiba (Opsional)</Text>
                  <TouchableOpacity
                    style={styles.dateSelectorBtn}
                    onPress={() => triggerDatePicker('po_expected')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.dateSelectorText}>
                      {poExpectedDate ? formatDayDateYear(poExpectedDate) : 'Pilih tgl...'}
                    </Text>
                    <MaterialCommunityIcons name="calendar" size={16} color={BRAND} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.inputLabel}>Catatan Pengadaan</Text>
              <TextInput
                style={styles.textInput}
                value={poNotes}
                onChangeText={setPoNotes}
                placeholder="Tulis instruksi tambahan..."
                placeholderTextColor="#A39081"
                multiline
              />
            </View>

            {/* DAFTAR BARANG */}
            <View style={[styles.formCard, { marginTop: 12 }]}>
              <Text style={styles.cardSectionTitle}>Daftar Barang yang Dipesan</Text>
              <Divider style={styles.cardDivider} />

              {poItems.map((item, idx) => (
                <View key={idx} style={[styles.poFormItemCard, idx > 0 && { borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 16, marginTop: 16 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: BRAND }}>Barang #{idx + 1}</Text>
                    {poItems.length > 1 && (
                      <TouchableOpacity onPress={() => removePOItem(idx)}>
                        <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <Text style={styles.inputLabel}>Pilih Produk *</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setActivePoItemIdx(idx);
                      setProductSelectVisible(true);
                    }}
                    style={styles.selectDropdownBtn}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: item.product_id === null ? '#A39081' : '#2A1C15' }}>
                      {item.product_id === null
                        ? 'Pilih Produk Barang...'
                        : products.find(p => p.id === item.product_id)?.name || 'Pilih Produk Barang...'}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={18} color="#8A7A71" />
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Qty</Text>
                      <TextInput
                        style={styles.textInputStyle}
                        value={String(item.quantity)}
                        onChangeText={(t) => updatePOItem(idx, 'quantity', t)}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={{ flex: 1.5 }}>
                      <Text style={styles.inputLabel}>Harga Satuan</Text>
                      <TextInput
                        style={styles.textInputStyle}
                        value={item.unit_price === 0 ? '' : String(Math.round(Number(item.unit_price)))}
                        onChangeText={(t) => updatePOItem(idx, 'unit_price', t.replace(/[^0-9]/g, ''))}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                    <Text style={{ fontSize: 11, color: '#8A7A71', fontWeight: '800' }}>
                      Subtotal: <Text style={{ color: '#2A1C15' }}>{formatCurrency((Number(item.unit_price) - Number(item.discount || 0)) * Number(item.quantity || 0))}</Text>
                    </Text>
                  </View>
                </View>
              ))}

              <TouchableOpacity
                style={styles.addItemOutlineBtn}
                onPress={addPOItem}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="plus-circle-outline" size={16} color={BRAND} style={{ marginRight: 4 }} />
                <Text style={styles.addItemOutlineText}>Tambah Barang Pesanan</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* STICKY FOOTER */}
          <View style={styles.stickyFooter}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 12, color: '#8A7A71', fontWeight: '800' }}>Estimasi Total PO</Text>
              <Text style={{ fontSize: 16, fontWeight: '900', color: BRAND }}>
                {formatCurrency(calcPOTotal())}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleCreatePO}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.submitBtnText}>Buat & Kirim Purchase Order</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* DATE PICKER */}
          {showDatePicker && (
            <DateTimePicker
              value={new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handleDateChange}
            />
          )}

          {/* MODAL SELECT SUPPLIER */}
          <Portal>
            <Dialog visible={supplierSelectVisible} onDismiss={() => setSupplierSelectVisible(false)} style={styles.selectorDialog}>
              <Dialog.Title style={styles.selectorDialogTitle}>Pilih Pemasok / Supplier</Dialog.Title>
              <Dialog.Content style={{ paddingHorizontal: 12 }}>
                <Searchbar
                  placeholder="Cari Pemasok..."
                  onChangeText={setSupplierSearchQuery}
                  value={supplierSearchQuery}
                  style={styles.searchbar}
                  inputStyle={{ fontSize: 13 }}
                />
                <ScrollView style={{ maxHeight: 250, marginTop: 8 }} showsVerticalScrollIndicator={false}>
                  {filteredSuppliers.length === 0 ? (
                    <Text style={styles.noDataText}>Pemasok tidak ditemukan.</Text>
                  ) : (
                    filteredSuppliers.map((s) => (
                      <TouchableOpacity
                        key={s.id}
                        onPress={() => {
                          setPoSupplierId(s.id);
                          setSupplierSelectVisible(false);
                          setSupplierSearchQuery('');
                        }}
                        style={styles.selectorItem}
                      >
                        <Text style={styles.selectorItemText}>{s.name}</Text>
                        {poSupplierId === s.id && <MaterialCommunityIcons name="check" size={16} color={BRAND} />}
                      </TouchableOpacity>
                    ))
                  )}
                </ScrollView>
              </Dialog.Content>
              <Dialog.Actions>
                <Button onPress={() => setSupplierSelectVisible(false)} textColor="#8A7A71">Batal</Button>
              </Dialog.Actions>
            </Dialog>
          </Portal>

          {/* MODAL SELECT PRODUCT */}
          <Portal>
            <Dialog visible={productSelectVisible} onDismiss={() => setProductSelectVisible(false)} style={styles.selectorDialog}>
              <Dialog.Title style={styles.selectorDialogTitle}>Pilih Produk Barang</Dialog.Title>
              <Dialog.Content style={{ paddingHorizontal: 12 }}>
                <Searchbar
                  placeholder="Cari Produk..."
                  onChangeText={setProductSearchQuery}
                  value={productSearchQuery}
                  style={styles.searchbar}
                  inputStyle={{ fontSize: 13 }}
                />
                <ScrollView style={{ maxHeight: 250, marginTop: 8 }} showsVerticalScrollIndicator={false}>
                  {filteredProducts.length === 0 ? (
                    <Text style={styles.noDataText}>Produk tidak ditemukan.</Text>
                  ) : (
                    filteredProducts.map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        onPress={() => {
                          if (activePoItemIdx !== null) {
                            updatePOItem(activePoItemIdx, 'product_id', p.id);
                          }
                          setProductSelectVisible(false);
                          setProductSearchQuery('');
                        }}
                        style={styles.selectorItem}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.selectorItemText}>{p.name}</Text>
                          <Text style={{ fontSize: 10, color: BRAND, fontWeight: '700', marginTop: 1 }}>
                            {formatCurrency(p.base_price)} / unit
                          </Text>
                        </View>
                        {activePoItemIdx !== null && poItems[activePoItemIdx]?.product_id === p.id && (
                          <MaterialCommunityIcons name="check" size={16} color={BRAND} />
                        )}
                      </TouchableOpacity>
                    ))
                  )}
                </ScrollView>
              </Dialog.Content>
              <Dialog.Actions>
                <Button onPress={() => setProductSelectVisible(false)} textColor="#8A7A71">Batal</Button>
              </Dialog.Actions>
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
  formCard: {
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
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#8A7A71',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 6
  },
  pickerContainer: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 14
  },
  pickerItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    backgroundColor: '#FAF5F1'
  },
  pickerItemActive: {
    borderColor: BRAND,
    backgroundColor: BRAND
  },
  pickerItemText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41'
  },
  pickerItemTextActive: {
    color: '#FFFFFF'
  },
  selectDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5F1',
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14
  },
  dateSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5F1',
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14
  },
  dateSelectorText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15'
  },
  textInput: {
    backgroundColor: '#FAF5F1',
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 12,
    color: '#2A1C15',
    marginBottom: 14,
    minHeight: 60,
    textAlignVertical: 'top'
  },
  poFormItemCard: {
    backgroundColor: '#FDFCFB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6D8CE',
    marginBottom: 12
  },
  textInputStyle: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    color: '#2A1C15',
    marginBottom: 10,
    fontWeight: '700'
  },
  addItemOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BRAND,
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 8,
    borderStyle: 'dashed'
  },
  addItemOutlineText: {
    color: BRAND,
    fontSize: 12,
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
  submitBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%'
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900'
  },
  selectorDialog: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF'
  },
  selectorDialogTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2A1C15',
    textAlign: 'center'
  },
  searchbar: {
    elevation: 0,
    backgroundColor: '#FAF5F1',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E6D8CE',
    height: 40
  },
  noDataText: {
    fontSize: 11,
    color: '#8A7A71',
    textAlign: 'center',
    paddingVertical: 12,
    fontWeight: '700'
  },
  selectorItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F4EAE1'
  },
  selectorItemText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15'
  }
});
