import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Platform,
  ActivityIndicator,
  TextInput,
  
  StatusBar as RNStatusBar,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Portal, Dialog, Divider, Button } from 'react-native-paper';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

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

const cleanQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '0';
  const num = parseFloat(val);
  return isNaN(num) ? '0' : String(Number(num));
};

const PO_STATUS_COLOR: Record<string, string> = {
  draft: '#64748B',
  ordered: '#2563EB',
  partial: '#D97706',
  received: '#10B981',
  cancelled: '#EF4444',
};

const PO_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  ordered: 'Dipesan',
  partial: 'Parsial',
  received: 'Diterima',
  cancelled: 'Dibatalkan',
};

const OP_STATUS_COLOR: Record<string, string> = {
  draft: '#64748B',
  in_progress: '#2563EB',
  completed: '#10B981',
  cancelled: '#EF4444',
};

const OP_STATUS_LABEL: Record<string, string> = {
  draft: 'DRAFT',
  in_progress: 'DALAM PROSES',
  completed: 'SELESAI',
  cancelled: 'DIBATALKAN',
};

export default function WarehouseScreen() {
  const { user } = useAuthStore();

  // Determine if current user is owner or admin (non-cashier)
  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];

  const canCreatePO = isOwnerOrAdmin || userPermissions.includes('inventory_create') || userPermissions.includes('po_create');
  const canReceivePO = isOwnerOrAdmin || userPermissions.includes('inventory_edit') || userPermissions.includes('po_receive');
  
  const canViewOpname = isOwnerOrAdmin || userPermissions.includes('opname_view');
  const canCreateOpname = isOwnerOrAdmin || userPermissions.includes('opname_create');
  const canEditOpname = isOwnerOrAdmin || userPermissions.includes('opname_edit');
  const canCompleteOpname = isOwnerOrAdmin || userPermissions.includes('opname_complete');

  const [activeTab, setActiveTab] = useState<'po' | 'opname'>('po');

  // Shared options data
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  // ──────────────────────────────────────────
  const [poOrders, setPoOrders] = useState<any[]>([]);
  const [poLoading, setPoLoading] = useState(true);
  const [poRefreshing, setPoRefreshing] = useState(false);
  const [poFilterStatus, setPoFilterStatus] = useState<string | null>(null);

  // PO Create States
  const [poCreateOpen, setPoCreateOpen] = useState(false);
  const [poBranchId, setPoBranchId] = useState<number | null>(null);
  const [poSupplierId, setPoSupplierId] = useState<number | null>(null);
  const [poOrderDate, setPoOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<any[]>([
    { product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 },
  ]);
  const [poSaving, setPoSaving] = useState(false);

  // PO Detail States
  const [poDetailOpen, setPoDetailOpen] = useState(false);
  const [poDetailData, setPoDetailData] = useState<any>(null);
  const [poDetailLoading, setPoDetailLoading] = useState(false);

  // PO Receive States
  const [poReceiveOpen, setPoReceiveOpen] = useState(false);
  const [poReceiveQtyInput, setPoReceiveQtyInput] = useState<Record<string, string>>({});
  const [poReceiveExpInput, setPoReceiveExpInput] = useState<Record<string, string>>({});
  const [poReceiveSaving, setPoReceiveSaving] = useState(false);
  const [poReceiveLoading, setPoReceiveLoading] = useState(false);

  // ──────────────────────────────────────────
  // STOCK OPNAME STATES
  // ──────────────────────────────────────────
  const [opnames, setOpnames] = useState<any[]>([]);
  const [opnameLoading, setOpnameLoading] = useState(true);
  const [opnameRefreshing, setOpnameRefreshing] = useState(false);

  // Opname Create States
  const [opnameCreateOpen, setOpnameCreateOpen] = useState(false);
  const [opnameBranchId, setOpnameBranchId] = useState<number | null>(null);
  const [opnameDate, setOpnameDate] = useState(new Date().toISOString().split('T')[0]);
  const [opnameNotes, setOpnameNotes] = useState('');
  const [opnameSaving, setOpnameSaving] = useState(false);

  // Opname Session States
  const [opnameSessionOpen, setOpnameSessionOpen] = useState(false);
  const [opnameActiveSession, setOpnameActiveSession] = useState<any>(null);

  // Native DatePicker & Search Select States
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<string | null>(null);
  const [supplierSelectVisible, setSupplierSelectVisible] = useState(false);
  const [productSelectVisible, setProductSelectVisible] = useState(false);
  const [activePoItemIdx, setActivePoItemIdx] = useState<number | null>(null);
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
  const [productSearchQuery, setProductSearchQuery] = useState('');

  const triggerDatePicker = (target: string, currentVal: string) => {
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
      } else if (datePickerTarget === 'opname') {
        setOpnameDate(formatted);
      } else if (datePickerTarget.startsWith('exp_')) {
        setPoReceiveExpInput((prev) => ({
          ...prev,
          [datePickerTarget]: formatted,
        }));
      }
    }
  };
  const [opnameSessionLoading, setOpnameSessionLoading] = useState(false);
  const [opnameSessionSaving, setOpnameSessionSaving] = useState(false);
  const [opnameActualInput, setOpnameActualInput] = useState<Record<string, string>>({});

  // ──────────────────────────────────────────
  // FETCH METHODS
  // ──────────────────────────────────────────

  const fetchOptions = async () => {
    try {
      const [suppRes, branchRes, prodRes] = await Promise.all([
        api.get('/admin/suppliers/all'),
        api.get('/admin/branches/all'),
        api.get('/admin/products', { params: { per_page: 500, with_variants: 1 } }),
      ]);
      setSuppliers(suppRes.data || []);
      setBranches(branchRes.data || []);
      setProducts(prodRes.data?.data || prodRes.data || []);
    } catch (e: any) {
      console.log('Failed fetching options in warehouse:', e);
      setSuppliers([]);
      setBranches([]);
      setProducts([]);
    }
  };

  const fetchPOOrders = async (status = poFilterStatus) => {
    setPoLoading(true);
    try {
      const response = await api.get('/admin/purchase-orders', {
        params: { status: status || undefined },
      });
      setPoOrders(response.data?.data || response.data || []);
    } catch (e: any) {
      console.log('Failed fetching purchase orders:', e);
      setPoOrders([]);
    } finally {
      setPoLoading(false);
    }
  };

  const fetchOpnames = async () => {
    setOpnameLoading(true);
    try {
      const response = await api.get('/admin/stock-opnames');
      setOpnames(response.data?.data || response.data || []);
    } catch (e: any) {
      console.log('Failed fetching stock opnames:', e);
      setOpnames([]);
    } finally {
      setOpnameLoading(false);
    }
  };

  useEffect(() => {
    fetchOptions();
    fetchPOOrders();
    fetchOpnames();
  }, []);

  const onRefresh = async () => {
    if (activeTab === 'po') {
      setPoRefreshing(true);
      await fetchPOOrders();
      setPoRefreshing(false);
    } else {
      setOpnameRefreshing(true);
      await fetchOpnames();
      setOpnameRefreshing(false);
    }
  };

  // ──────────────────────────────────────────
  // PURCHASE ORDER (PO) WORKFLOW LOGIC
  // ──────────────────────────────────────────

  const updatePOItem = (idx: number, key: string, val: any) => {
    const updated = [...poItems];
    updated[idx] = { ...updated[idx], [key]: val };
    if (key === 'product_id') {
      updated[idx].variant_id = null;
      const prod = products.find((p) => p.id === val);
      updated[idx].unit_price = prod?.base_price || 0;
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

    setPoSaving(true);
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
        discount: Number(i.discount),
      })),
    };

    try {
      await api.post('/admin/purchase-orders', payload);
      showAlert('Sukses', 'Purchase Order berhasil dibuat.');
      setPoCreateOpen(false);
      // Reset form
      setPoBranchId(null);
      setPoSupplierId(null);
      setPoNotes('');
      setPoItems([{ product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 }]);
      fetchPOOrders();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal membuat Purchase Order.');
    } finally {
      setPoSaving(false);
    }
  };

  const handleViewPODetail = async (item: any) => {
    setPoDetailLoading(true);
    setPoDetailOpen(true);
    setPoDetailData(item);
    try {
      const response = await api.get(`/admin/purchase-orders/${item.id}`);
      setPoDetailData(response.data);
    } catch (e: any) {
      console.log('Failed fetching PO detail:', e);
    } finally {
      setPoDetailLoading(false);
    }
  };

  const openReceivePO = async (item: any) => {
    setPoDetailOpen(false);
    setPoReceiveOpen(true);
    setPoReceiveLoading(true);
    setPoDetailData(item);

    let fullItem = item;
    if (!item.items || item.items.length === 0) {
      try {
        const response = await api.get(`/admin/purchase-orders/${item.id}`);
        fullItem = response.data;
        setPoDetailData(fullItem);
      } catch (e: any) {
        console.log('Failed fetching PO detail for receiving:', e);
        showAlert('Gagal', 'Gagal memuat detail Purchase Order.');
        setPoReceiveOpen(false);
        setPoReceiveLoading(false);
        return;
      }
    }

    const initialQties: Record<string, string> = {};
    const initialExps: Record<string, string> = {};
    (fullItem.items || []).forEach((prod: any, idx: number) => {
      const remaining = Math.max(0, Number(prod.quantity) - Number(prod.received_quantity || 0));
      initialQties[`qty_${idx}`] = String(remaining);
      initialExps[`exp_${idx}`] = '';
    });
    setPoReceiveQtyInput(initialQties);
    setPoReceiveExpInput(initialExps);
    setPoReceiveLoading(false);
  };

  const handleReceivePO = async () => {
    setPoReceiveSaving(true);
    try {
      const itemsPayload = (poDetailData.items || []).map((item: any, idx: number) => ({
        id: item.id,
        received_qty: Number(poReceiveQtyInput[`qty_${idx}`]) || 0,
        expired_at: poReceiveExpInput[`exp_${idx}`] || null,
      }));
      await api.post(`/admin/purchase-orders/${poDetailData.id}/receive`, { items: itemsPayload });
      showAlert('Sukses', 'Barang berhasil diterima & stok diperbarui!');
      setPoReceiveOpen(false);
      fetchPOOrders();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal memproses penerimaan barang.');
    } finally {
      setPoReceiveSaving(false);
    }
  };

  // ──────────────────────────────────────────
  // STOCK OPNAME WORKFLOW LOGIC
  // ──────────────────────────────────────────

  const handleCreateOpname = async () => {
    if (!opnameBranchId) {
      showAlert('Peringatan', 'Harap pilih Outlet / Toko.');
      return;
    }

    setOpnameSaving(true);
    const payload = {
      branch_id: opnameBranchId,
      opname_date: opnameDate,
      notes: opnameNotes || null,
    };

    try {
      const { data } = await api.post('/admin/stock-opnames', payload);
      showAlert('Sukses', 'Sesi opname dimulai! Silakan hitung stok fisik.');
      setOpnameCreateOpen(false);
      setOpnameBranchId(null);
      setOpnameNotes('');
      // Open direct count sheet
      openOpnameSession(data.data);
      fetchOpnames();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal membuat sesi opname.');
    } finally {
      setOpnameSaving(false);
    }
  };

  const openOpnameSession = async (item: any) => {
    setOpnameSessionLoading(true);
    setOpnameSessionOpen(true);
    setOpnameActiveSession(item);
    const initialInputs: Record<string, string> = {};
    (item.items || []).forEach((itm: any) => {
      initialInputs[String(itm.id)] = itm.actual_quantity !== null ? cleanQty(itm.actual_quantity) : '';
    });
    setOpnameActualInput(initialInputs);
    try {
      const response = await api.get(`/admin/stock-opnames/${item.id}`);
      setOpnameActiveSession(response.data);
      const inputs: Record<string, string> = {};
      (response.data.items || []).forEach((itm: any) => {
        inputs[String(itm.id)] = itm.actual_quantity !== null ? cleanQty(itm.actual_quantity) : '';
      });
      setOpnameActualInput(inputs);
    } catch (e: any) {
      console.log('Failed fetching active opname session detail:', e);
    } finally {
      setOpnameSessionLoading(false);
    }
  };

  const handleUpdateActualInSession = (itemId: number, text: string) => {
    setOpnameActualInput((prev) => ({ ...prev, [String(itemId)]: text }));
  };

  const handleSaveOpnameSession = async () => {
    setOpnameSessionSaving(true);
    try {
      const itemsPayload = Object.entries(opnameActualInput)
        .filter(([_, val]) => val !== '')
        .map(([id, val]) => ({
          id: parseInt(id, 10),
          actual_quantity: parseInt(val, 10),
        }));

      await api.post(`/admin/stock-opnames/${opnameActiveSession.id}/items`, { items: itemsPayload });
      showAlert('Sukses', 'Progress opname berhasil disimpan.');
      fetchOpnames();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal menyimpan progress opname.');
    } finally {
      setOpnameSessionSaving(false);
    }
  };

  const handleCompleteOpname = () => {
    showAlert(
      'Selesaikan Opname?',
      'Stok sistem akan disesuaikan mengikuti hitungan fisik Anda. Tindakan ini tidak dapat dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Selesaikan',
          style: 'destructive',
          onPress: async () => {
            setOpnameSessionSaving(true);
            try {
              // Save first
              const itemsPayload = Object.entries(opnameActualInput)
                .filter(([_, val]) => val !== '')
                .map(([id, val]) => ({
                  id: parseInt(id, 10),
                  actual_quantity: parseInt(val, 10),
                }));
              await api.post(`/admin/stock-opnames/${opnameActiveSession.id}/items`, { items: itemsPayload });
              await api.post(`/admin/stock-opnames/${opnameActiveSession.id}/complete`);
              showAlert('Sukses', 'Opname selesai! Stok toko telah disesuaikan.');
              setOpnameSessionOpen(false);
              fetchOpnames();
            } catch (e: any) {
              showAlert('Gagal', e.response?.data?.message || 'Gagal menyelesaikan sesi opname.');
            } finally {
              setOpnameSessionSaving(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="dark" />

      {/* ── WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
          Gudang & Stok
        </Text>
        {((activeTab === 'po' && canCreatePO) || (activeTab === 'opname' && canCreateOpname)) && (
          <TouchableOpacity
            style={styles.plusBtn}
            onPress={() => (activeTab === 'po' ? setPoCreateOpen(true) : setOpnameCreateOpen(true))}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      {/* ── TAB SELECTOR (SEGMENTED CAPSULE CONTROL) ── */}
      <View style={styles.tabsWrapper}>
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'po' && styles.tabBtnActive]}
            onPress={() => setActiveTab('po')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="shopping-outline"
              size={18}
              color={activeTab === 'po' ? BRAND : '#8A7A71'}
            />
            <Text style={[styles.tabLabel, activeTab === 'po' && styles.tabLabelActive]}>Purchase Order</Text>
          </TouchableOpacity>
          {canViewOpname && (
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'opname' && styles.tabBtnActive]}
              onPress={() => setActiveTab('opname')}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="clipboard-check-outline"
                size={18}
                color={activeTab === 'opname' ? BRAND : '#8A7A71'}
              />
              <Text style={[styles.tabLabel, activeTab === 'opname' && styles.tabLabelActive]}>Stock Opname</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={activeTab === 'po' ? poRefreshing : opnameRefreshing}
            onRefresh={onRefresh}
            colors={[BRAND]}
            tintColor={BRAND}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ──────────────────────────────────────────
            TAB 1: PURCHASE ORDER (PO) LISTING
            ────────────────────────────────────────── */}
        {activeTab === 'po' && (
          <View>
            {/* Filter Toolbar */}
            <View style={styles.filterBar}>
              <Text style={styles.filterTitle}>Filter Status PO:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
                <TouchableOpacity
                  style={[styles.filterChip, poFilterStatus === null && styles.filterChipActive]}
                  onPress={() => {
                    setPoFilterStatus(null);
                    fetchPOOrders(null);
                  }}
                >
                  <Text style={[styles.filterChipText, poFilterStatus === null && styles.filterChipTextActive]}>Semua</Text>
                </TouchableOpacity>
                {Object.entries(PO_STATUS_LABEL).map(([k, v]) => (
                  <TouchableOpacity
                    key={k}
                    style={[styles.filterChip, poFilterStatus === k && styles.filterChipActive]}
                    onPress={() => {
                      setPoFilterStatus(k);
                      fetchPOOrders(k);
                    }}
                  >
                    <Text style={[styles.filterChipText, poFilterStatus === k && styles.filterChipTextActive]}>{v}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {poLoading && poOrders.length === 0 ? (
              <View style={styles.centerWrap}>
                <ActivityIndicator size="large" color={BRAND} />
                <Text style={styles.loadingText}>Mengunduh Purchase Orders...</Text>
              </View>
            ) : poOrders.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="cart-off" size={48} color="#8A7A71" />
                <Text style={styles.emptyTitle}>PO Tidak Ditemukan</Text>
                <Text style={styles.emptyText}>Mulai buat formulir Purchase Order baru untuk menyuplai stok toko.</Text>
              </View>
            ) : (
              poOrders.map((item) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{item.po_number}</Text>
                      <Text style={styles.itemMeta}>Pemasok: {item.supplier?.name || 'Tanpa Pemasok'}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: PO_STATUS_COLOR[item.status] + '15' }]}>
                      <Text style={[styles.statusBadgeText, { color: PO_STATUS_COLOR[item.status] }]}>
                        {PO_STATUS_LABEL[item.status].toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Divider style={styles.cardDivider} />

                  <View style={styles.poMetricsContainer}>
                    <View style={styles.poMetricRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.poLabel}>Toko Penerima</Text>
                        <Text style={styles.poValue}>{item.branch?.name}</Text>
                      </View>
                      <View style={{ flex: 1, paddingLeft: 10 }}>
                        <Text style={styles.poLabel}>Total Biaya</Text>
                        <Text style={[styles.poValue, { color: BRAND, fontWeight: '900' }]}>{formatCurrency(item.total)}</Text>
                      </View>
                    </View>
                    <View style={[styles.poMetricRow, { marginTop: 8 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.poLabel}>Tgl Pesan</Text>
                        <Text style={styles.poValue}>{item.order_date}</Text>
                      </View>
                      <View style={{ flex: 1, paddingLeft: 10 }}>
                        <Text style={styles.poLabel}>Estimasi Tiba</Text>
                        <Text style={styles.poValue}>{item.expected_date || '-'}</Text>
                      </View>
                    </View>
                  </View>

                  <Divider style={styles.cardDivider} />

                  <View style={styles.cardActionsRow}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#EFF6FF' }]}
                      onPress={() => handleViewPODetail(item)}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="eye-outline" size={15} color="#2563EB" />
                      <Text style={[styles.actionBtnText, { color: '#2563EB' }]}>Detail PO</Text>
                    </TouchableOpacity>

                    {['ordered', 'partial', 'draft'].includes(item.status) && canReceivePO && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#ECFDF5' }]}
                        onPress={() => openReceivePO(item)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="check-circle-outline" size={15} color="#10B981" />
                        <Text style={[styles.actionBtnText, { color: '#10B981' }]}>Terima Barang</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* ──────────────────────────────────────────
            TAB 2: STOCK OPNAME LISTING
            ────────────────────────────────────────── */}
        {activeTab === 'opname' && (
          <View>
            <View style={styles.opnameTipBox}>
              <MaterialCommunityIcons name="information" size={18} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.opnameTipText}>
                Gunakan menu opname untuk mencocokkan jumlah stok fisik di rak/gudang dengan angka sistem secara berkala.
              </Text>
            </View>

            {opnameLoading && opnames.length === 0 ? (
              <View style={styles.centerWrap}>
                <ActivityIndicator size="large" color={BRAND} />
                <Text style={styles.loadingText}>Mengunduh Sesi Opname...</Text>
              </View>
            ) : opnames.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="file-document-edit-outline" size={48} color="#8A7A71" />
                <Text style={styles.emptyTitle}>Sesi Opname Kosong</Text>
                <Text style={styles.emptyText}>Mulai buat sesi opname baru untuk merapikan stok toko fisik.</Text>
              </View>
            ) : (
              opnames.map((item) => (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>{item.opname_number}</Text>
                      <Text style={styles.itemMeta}>Cabang: {item.branch?.name}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: OP_STATUS_COLOR[item.status] + '15' }]}>
                      <Text style={[styles.statusBadgeText, { color: OP_STATUS_COLOR[item.status] }]}>
                        {OP_STATUS_LABEL[item.status]}
                      </Text>
                    </View>
                  </View>

                  <Divider style={styles.cardDivider} />

                  <View style={styles.poMetricsContainer}>
                    <View style={styles.poMetricRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.poLabel}>Perekam Sesi</Text>
                        <Text style={styles.poValue}>{item.user?.name || '-'}</Text>
                      </View>
                      <View style={{ flex: 1, paddingLeft: 10 }}>
                        <Text style={styles.poLabel}>Tanggal Opname</Text>
                        <Text style={styles.poValue}>{formatDayDateYear(item.opname_date)}</Text>
                      </View>
                    </View>
                    {item.notes && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={styles.poLabel}>Catatan</Text>
                        <Text style={styles.poValue}>{item.notes}</Text>
                      </View>
                    )}
                  </View>

                  <Divider style={styles.cardDivider} />

                  <View style={{ padding: 12 }}>
                    <TouchableOpacity
                      style={[
                        styles.opnameActionBtn,
                        {
                          backgroundColor: (item.status === 'in_progress' && (canEditOpname || canCompleteOpname)) ? BRAND : '#FAF5F1',
                        },
                      ]}
                      onPress={() => openOpnameSession(item)}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons
                        name={(item.status === 'in_progress' && (canEditOpname || canCompleteOpname)) ? 'clipboard-edit-outline' : 'eye-outline'}
                        size={16}
                        color={(item.status === 'in_progress' && (canEditOpname || canCompleteOpname)) ? '#FFFFFF' : '#5C4A41'}
                      />
                      <Text
                        style={[
                          styles.opnameActionBtnText,
                          {
                            color: (item.status === 'in_progress' && (canEditOpname || canCompleteOpname)) ? '#FFFFFF' : '#5C4A41',
                          },
                        ]}
                      >
                        {(item.status === 'in_progress' && (canEditOpname || canCompleteOpname)) ? 'Lanjutkan Hitung Stok' : 'Lihat Rincian Opname'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ──────────────────────────────────────────
          MODAL: CREATE PO FORM
          ────────────────────────────────────────── */}
      <Portal>
        <Dialog visible={poCreateOpen} onDismiss={() => setPoCreateOpen(false)} style={styles.dialog}>
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Buat Purchase Order Baru</Text>
            </View>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Outlet / Toko Penerima *</Text>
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
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#FFF',
                  borderWidth: 1.2,
                  borderColor: '#F4EAE1',
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginBottom: 14,
                }}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: poSupplierId === null ? '#A39081' : '#2A1C15' }}>
                  {poSupplierId === null
                    ? 'Pilih Pemasok...'
                    : suppliers.find(s => s.id === poSupplierId)?.name || 'Pilih Pemasok...'}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={18} color="#8A7A71" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Tgl Pesan</Text>
              <TouchableOpacity
                style={styles.dateSelectorBtn}
                onPress={() => triggerDatePicker('po_order', poOrderDate)}
                activeOpacity={0.8}
              >
                <Text style={styles.dateSelectorText}>{formatDayDateYear(poOrderDate)}</Text>
                <MaterialCommunityIcons name="calendar" size={18} color="#f06209" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Tgl Estimasi Tiba (Opsional)</Text>
              <TouchableOpacity
                style={styles.dateSelectorBtn}
                onPress={() => triggerDatePicker('po_expected', poExpectedDate)}
                activeOpacity={0.8}
              >
                <Text style={styles.dateSelectorText}>
                  {poExpectedDate ? formatDayDateYear(poExpectedDate) : 'Pilih tanggal estimasi tiba...'}
                </Text>
                <MaterialCommunityIcons name="calendar" size={18} color="#f06209" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Catatan</Text>
              <TextInput
                style={styles.textInput}
                value={poNotes}
                onChangeText={setPoNotes}
                placeholder="Tulis instruksi tambahan..."
                placeholderTextColor="#A39081"
              />

              <Divider style={{ marginVertical: 10 }} />
              <Text style={[styles.dialogSectionTitle, { marginBottom: 6 }]}>Daftar Barang Dipesan</Text>

              {poItems.map((item, idx) => (
                <View key={idx} style={styles.poFormItemCard}>
                  <Text style={styles.inputLabel}>Pilih Produk</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setActivePoItemIdx(idx);
                      setProductSelectVisible(true);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: '#FFF',
                      borderWidth: 1.2,
                      borderColor: '#F4EAE1',
                      borderRadius: 10,
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      marginBottom: 8,
                    }}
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
                        style={styles.textInput}
                        value={String(item.quantity)}
                        onChangeText={(t) => updatePOItem(idx, 'quantity', t)}
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={{ flex: 1.5 }}>
                      <Text style={styles.inputLabel}>Harga Satuan</Text>
                      <TextInput
                        style={styles.textInput}
                        value={String(item.unit_price)}
                        onChangeText={(t) => updatePOItem(idx, 'unit_price', t)}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, color: '#8A7A71', fontWeight: '600' }}>
                      Subtotal: {formatCurrency((Number(item.unit_price) - Number(item.discount || 0)) * Number(item.quantity || 0))}
                    </Text>
                    {poItems.length > 1 && (
                      <TouchableOpacity onPress={() => removePOItem(idx)}>
                        <MaterialCommunityIcons name="trash-can-outline" size={18} color={BRAND} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}

              <Button mode="outlined" style={{ marginVertical: 10 }} onPress={addPOItem} textColor={BRAND}>
                + Tambah Item Barang
              </Button>
            </ScrollView>

            <View style={{ paddingHorizontal: 20, paddingVertical: 10, alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 14, fontWeight: '900', color: '#2A1C15' }}>
                Estimasi Total PO: {formatCurrency(calcPOTotal())}
              </Text>
            </View>

            <View style={styles.btnRow}>
              <Button mode="outlined" textColor="#5C4A41" onPress={() => setPoCreateOpen(false)} style={styles.cancelBtn}>
                Batal
              </Button>
              <Button mode="contained" buttonColor={BRAND} onPress={handleCreatePO} disabled={poSaving} style={styles.saveBtn}>
                {poSaving ? <ActivityIndicator size="small" color="#fff" /> : 'Buat PO'}
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>

      {/* ──────────────────────────────────────────
          MODAL: VIEW PO DETAILS
          ────────────────────────────────────────── */}
      <Portal>
        <Dialog visible={poDetailOpen} onDismiss={() => setPoDetailOpen(false)} style={styles.dialog}>
          {poDetailData && (
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Detail Purchase Order</Text>
                <Text style={{ textAlign: 'center', fontSize: 12, fontWeight: '700', color: BRAND, marginTop: 2 }}>
                  {poDetailData.po_number}
                </Text>
              </View>

              <ScrollView style={{ paddingHorizontal: 20, maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {poDetailLoading ? (
                  <View style={styles.centerWrap}>
                    <ActivityIndicator size="small" color={BRAND} />
                    <Text style={styles.loadingText}>Memuat rincian PO...</Text>
                  </View>
                ) : (
                  <View>
                    <View style={styles.detailInfoBox}>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Outlet Penerima</Text>
                        <Text style={styles.detailValue}>{poDetailData.branch?.name}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Pemasok</Text>
                        <Text style={styles.detailValue}>{poDetailData.supplier?.name || '-'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Tgl Pesan</Text>
                        <Text style={styles.detailValue}>{formatDayDateYear(poDetailData.order_date)}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Estimasi Tiba</Text>
                        <Text style={styles.detailValue}>{formatDayDateYear(poDetailData.expected_date)}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Total Biaya</Text>
                        <Text style={[styles.detailValue, { color: BRAND, fontWeight: '900' }]}>
                          {formatCurrency(poDetailData.total)}
                        </Text>
                      </View>
                    </View>

                    <Divider style={styles.dialogDivider} />
                    <Text style={styles.dialogSectionTitle}>Daftar Barang yang Dipesan ({poDetailData.items?.length || 0})</Text>

                    {poDetailData.items?.map((prod: any, idx: number) => (
                      <View key={idx} style={styles.prodItemRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.prodName}>{prod.product_name}</Text>
                          <Text style={styles.prodPrice}>
                            Dipesan: {prod.quantity} Pcs • {formatCurrency(prod.unit_price)}/unit
                          </Text>
                        </View>
                        <View style={[styles.stockBadge, { backgroundColor: prod.received_quantity >= prod.quantity ? '#ECFDF5' : '#FAF5F1' }]}>
                          <Text style={[styles.stockBadgeText, { color: prod.received_quantity >= prod.quantity ? '#10B981' : '#D97706' }]}>
                            Diterima: {prod.received_quantity || 0}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>

              <View style={styles.btnRow}>
                <Button textColor="#5C4A41" onPress={() => setPoDetailOpen(false)}>Tutup</Button>
                {['ordered', 'partial', 'draft'].includes(poDetailData.status) && (
                  <Button mode="contained" buttonColor={BRAND} onPress={() => openReceivePO(poDetailData)}>
                    Terima Barang
                  </Button>
                )}
              </View>
            </View>
          )}
        </Dialog>
      </Portal>

      {/* ──────────────────────────────────────────
          MODAL: RECEIVE PO (CONFIIRM & BATCH FIFO)
          ────────────────────────────────────────── */}
      <Portal>
        <Dialog visible={poReceiveOpen} onDismiss={() => setPoReceiveOpen(false)} style={styles.dialog}>
          {poDetailData && (
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Penerimaan Barang PO</Text>
                <Text style={{ textAlign: 'center', fontSize: 11, fontWeight: '700', color: BRAND }}>
                  {poDetailData.po_number}
                </Text>
              </View>

              <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                {poReceiveLoading ? (
                  <View style={styles.centerWrap}>
                    <ActivityIndicator size="small" color={BRAND} />
                    <Text style={styles.loadingText}>Memuat rincian barang PO...</Text>
                  </View>
                ) : (
                  <>
                    <Text style={{ fontSize: 12, color: '#8A7A71', marginBottom: 12, fontWeight: '600', textAlign: 'center' }}>
                      Silakan masukkan kuantitas barang fisik yang benar-benar diterima hari ini beserta tanggal kadaluwarsa (Batch FIFO).
                    </Text>

                    {poDetailData.items?.map((item: any, idx: number) => (
                      <View key={idx} style={styles.poFormItemCard}>
                        <Text style={styles.prodName}>{item.product_name}</Text>
                        <Text style={{ fontSize: 11, color: '#8A7A71', marginBottom: 6 }}>
                          Dipesan: {item.quantity} • Sudah Diterima: {item.received_quantity || 0}
                        </Text>

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.inputLabel}>Terima Sekarang</Text>
                            <TextInput
                              style={styles.textInput}
                              value={poReceiveQtyInput[`qty_${idx}`]}
                              onChangeText={(t) => setPoReceiveQtyInput((prev) => ({ ...prev, [`qty_${idx}`]: t }))}
                              keyboardType="number-pad"
                            />
                          </View>
                          <View style={{ flex: 1.5 }}>
                            <Text style={styles.inputLabel}>Kadaluwarsa (Opsional)</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', height: 44, marginBottom: 12 }}>
                              <TouchableOpacity
                                style={[styles.dateSelectorBtn, { flex: 1, marginBottom: 0 }]}
                                onPress={() => triggerDatePicker(`exp_${idx}`, poReceiveExpInput[`exp_${idx}`] || '')}
                                activeOpacity={0.8}
                              >
                                <Text style={styles.dateSelectorText} numberOfLines={1} ellipsizeMode="tail">
                                  {poReceiveExpInput[`exp_${idx}`] || 'Pilih...'}
                                </Text>
                                <MaterialCommunityIcons name="calendar" size={16} color="#f06209" />
                              </TouchableOpacity>
                              {poReceiveExpInput[`exp_${idx}`] ? (
                                <TouchableOpacity
                                  style={{ paddingLeft: 6, justifyContent: 'center' }}
                                  onPress={() => setPoReceiveExpInput((prev) => ({ ...prev, [`exp_${idx}`]: '' }))}
                                >
                                  <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
                                </TouchableOpacity>
                              ) : null}
                            </View>
                          </View>
                        </View>
                      </View>
                    ))}
                  </>
                )}
              </ScrollView>

              <View style={styles.btnRow}>
                <Button mode="outlined" textColor="#5C4A41" onPress={() => setPoReceiveOpen(false)} style={styles.cancelBtn}>
                  Batal
                </Button>
                <Button mode="contained" buttonColor={BRAND} onPress={handleReceivePO} disabled={poReceiveSaving || poReceiveLoading} style={styles.saveBtn}>
                  {poReceiveSaving ? <ActivityIndicator size="small" color="#fff" /> : 'Simpan Penerimaan'}
                </Button>
              </View>
            </View>
          )}
        </Dialog>
      </Portal>

      {/* ──────────────────────────────────────────
          MODAL: CREATE STOCK OPNAME
          ────────────────────────────────────────── */}
      <Portal>
        <Dialog visible={opnameCreateOpen} onDismiss={() => setOpnameCreateOpen(false)} style={styles.dialog}>
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Mulai Sesi Opname Baru</Text>
            </View>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: 300 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Pilih Outlet / Toko *</Text>
              <View style={styles.pickerContainer}>
                {branches.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.pickerItem, opnameBranchId === b.id && styles.pickerItemActive]}
                    onPress={() => setOpnameBranchId(b.id)}
                  >
                    <Text style={[styles.pickerItemText, opnameBranchId === b.id && styles.pickerItemTextActive]}>
                      {b.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Tanggal Sesi Opname</Text>
              <TouchableOpacity
                style={styles.dateSelectorBtn}
                onPress={() => triggerDatePicker('opname', opnameDate)}
                activeOpacity={0.8}
              >
                <Text style={styles.dateSelectorText}>{formatDayDateYear(opnameDate)}</Text>
                <MaterialCommunityIcons name="calendar" size={18} color="#f06209" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Catatan Sesi</Text>
              <TextInput
                style={[styles.textInput, { height: 60, paddingTop: 6 }]}
                value={opnameNotes}
                onChangeText={setOpnameNotes}
                placeholder="Masukkan keterangan sesi opname..."
                placeholderTextColor="#A39081"
                multiline
              />
            </ScrollView>

            <View style={styles.btnRow}>
              <Button mode="outlined" textColor="#5C4A41" onPress={() => setOpnameCreateOpen(false)} style={styles.cancelBtn}>
                Batal
              </Button>
              <Button mode="contained" buttonColor={BRAND} onPress={handleCreateOpname} disabled={opnameSaving} style={styles.saveBtn}>
                {opnameSaving ? <ActivityIndicator size="small" color="#fff" /> : 'Mulai Opname'}
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>

      {/* ──────────────────────────────────────────
          MODAL: INTERACTIVE OPNAME COUNT SHEET
          ────────────────────────────────────────── */}
      <Portal>
        <Dialog visible={opnameSessionOpen} onDismiss={() => setOpnameSessionOpen(false)} style={styles.dialog}>
          {opnameActiveSession && (
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Lembar Hitung Stok Fisik</Text>
                <Text style={{ textAlign: 'center', fontSize: 11, fontWeight: '700', color: BRAND }}>
                  {opnameActiveSession.opname_number}
                </Text>
              </View>

              <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }} showsVerticalScrollIndicator={false}>
                {opnameSessionLoading ? (
                  <View style={styles.centerWrap}>
                    <ActivityIndicator size="small" color={BRAND} />
                    <Text style={styles.loadingText}>Memuat produk opname...</Text>
                  </View>
                ) : (
                  <View>
                    {/* Sesi info banner */}
                    <View style={styles.sessionBanner}>
                      <Text style={styles.sessionBannerTitle}>Toko: {opnameActiveSession.branch?.name}</Text>
                      <Text style={styles.sessionBannerSub}>Tanggal Pencatatan: {formatDayDateYear(opnameActiveSession.opname_date)}</Text>
                    </View>

                    {opnameActiveSession.items?.map((item: any, idx: number) => {
                      const actualText = opnameActualInput[String(item.id)] || '';
                      const actualVal = actualText !== '' ? parseFloat(actualText) : null;
                      const diff = actualVal !== null ? actualVal - parseFloat(item.system_quantity) : null;

                      return (
                        <View key={item.id} style={styles.opnameItemCard}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.prodName}>{item.product_name}</Text>
                              <Text style={styles.prodPrice}>SKU: {item.product_sku || '-'}</Text>
                            </View>

                            {/* Discrepancy indicator badge */}
                            {diff !== null && (
                              <View
                                style={[
                                  styles.diffBadge,
                                  {
                                    backgroundColor:
                                      diff === 0 ? '#ECFDF5' : diff > 0 ? '#EFF6FF' : '#FFF5EB',
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.diffBadgeText,
                                    {
                                      color:
                                        diff === 0 ? '#10B981' : diff > 0 ? '#2563EB' : BRAND,
                                    },
                                  ]}
                                >
                                  {diff > 0 ? `+${cleanQty(diff)}` : cleanQty(diff)} Pcs
                                </Text>
                              </View>
                            )}
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
                            <View style={styles.qtyBox}>
                              <Text style={styles.poLabel}>Stok Sistem</Text>
                              <Text style={styles.poValue}>{cleanQty(item.system_quantity)} Pcs</Text>
                            </View>

                            <View style={{ flex: 1 }}>
                              <Text style={styles.inputLabel}>Fisik (Rak)</Text>
                              <TextInput
                                style={[styles.textInput, { marginBottom: 0 }]}
                                value={actualText}
                                onChangeText={(t) => handleUpdateActualInSession(item.id, t)}
                                placeholder="Hitung..."
                                placeholderTextColor="#A39081"
                                keyboardType="number-pad"
                                editable={opnameActiveSession.status === 'in_progress' && canEditOpname}
                              />
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>

              <View style={styles.btnRow}>
                <Button mode="outlined" textColor="#5C4A41" onPress={() => setOpnameSessionOpen(false)} style={styles.cancelBtn}>
                  Tutup
                </Button>

                {opnameActiveSession.status === 'in_progress' && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {canEditOpname && (
                      <Button mode="outlined" textColor={BRAND} onPress={handleSaveOpnameSession} disabled={opnameSessionSaving}>
                        Simpan Progress
                      </Button>
                    )}
                    {canCompleteOpname && (
                      <Button mode="contained" buttonColor={BRAND} onPress={handleCompleteOpname} disabled={opnameSessionSaving}>
                        Selesaikan
                      </Button>
                    )}
                  </View>
                )}
              </View>
            </View>
          )}
        </Dialog>
      </Portal>

      {showDatePicker && (
        <DateTimePicker
          value={
            datePickerTarget === 'po_order' && poOrderDate
              ? new Date(poOrderDate)
              : datePickerTarget === 'po_expected' && poExpectedDate
              ? new Date(poExpectedDate)
              : datePickerTarget === 'opname' && opnameDate
              ? new Date(opnameDate)
              : datePickerTarget && datePickerTarget.startsWith('exp_') && poReceiveExpInput[datePickerTarget]
              ? new Date(poReceiveExpInput[datePickerTarget])
              : new Date()
          }
          mode="date"
          display="default"
          onChange={handleDateChange}
        />
      )}

      {/* dialog for Select Pemasok / Supplier */}
      <Portal>
        <Dialog
          visible={supplierSelectVisible}
          onDismiss={() => {
            setSupplierSelectVisible(false);
            setSupplierSearchQuery('');
          }}
          style={styles.dialog}
        >
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Pilih Pemasok / Supplier</Text>
            </View>

            {/* Search bar Pemasok */}
            <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F1F5F9',
                borderRadius: 10,
                paddingHorizontal: 12,
                height: 40
              }}>
                <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
                <TextInput
                  placeholder="Cari pemasok..."
                  value={supplierSearchQuery}
                  onChangeText={setSupplierSearchQuery}
                  style={{ flex: 1, marginLeft: 8, fontSize: 13, color: '#1E293B', fontWeight: '600' }}
                  placeholderTextColor="#A78B7A"
                />
                {supplierSearchQuery ? (
                  <TouchableOpacity onPress={() => setSupplierSearchQuery('')}>
                    <MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
              <ScrollView style={{ maxHeight: 260 }}>
                {suppliers
                  .filter((s: any) =>
                    !supplierSearchQuery ||
                    s.name.toLowerCase().includes(supplierSearchQuery.toLowerCase())
                  )
                  .map((s) => {
                    const active = poSupplierId === s.id;
                    return (
                      <TouchableOpacity
                        key={s.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 12,
                          borderBottomWidth: 0.8,
                          borderBottomColor: '#F1F5F9',
                        }}
                        onPress={() => {
                          setPoSupplierId(s.id);
                          setSupplierSelectVisible(false);
                          setSupplierSearchQuery('');
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 13, fontWeight: active ? '900' : '600', color: active ? BRAND : '#475569' }}>
                          {s.name}
                        </Text>
                        {active && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                      </TouchableOpacity>
                    );
                  })}
              </ScrollView>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12 }}>
              <Button
                textColor={BRAND}
                onPress={() => {
                  setSupplierSelectVisible(false);
                  setSupplierSearchQuery('');
                }}
              >
                Tutup
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>

      {/* dialog for Select Produk */}
      <Portal>
        <Dialog
          visible={productSelectVisible}
          onDismiss={() => {
            setProductSelectVisible(false);
            setProductSearchQuery('');
            setActivePoItemIdx(null);
          }}
          style={styles.dialog}
        >
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Pilih Produk</Text>
            </View>

            {/* Search bar Produk */}
            <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F1F5F9',
                borderRadius: 10,
                paddingHorizontal: 12,
                height: 40
              }}>
                <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
                <TextInput
                  placeholder="Cari produk..."
                  value={productSearchQuery}
                  onChangeText={setProductSearchQuery}
                  style={{ flex: 1, marginLeft: 8, fontSize: 13, color: '#1E293B', fontWeight: '600' }}
                  placeholderTextColor="#A78B7A"
                />
                {productSearchQuery ? (
                  <TouchableOpacity onPress={() => setProductSearchQuery('')}>
                    <MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
              <ScrollView style={{ maxHeight: 260 }}>
                {products
                  .filter((p: any) =>
                    !productSearchQuery ||
                    p.name.toLowerCase().includes(productSearchQuery.toLowerCase())
                  )
                  .map((p) => {
                    const isSelected = activePoItemIdx !== null && poItems[activePoItemIdx]?.product_id === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 12,
                          borderBottomWidth: 0.8,
                          borderBottomColor: '#F1F5F9',
                        }}
                        onPress={() => {
                          if (activePoItemIdx !== null) {
                            updatePOItem(activePoItemIdx, 'product_id', p.id);
                          }
                          setProductSelectVisible(false);
                          setProductSearchQuery('');
                          setActivePoItemIdx(null);
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 13, fontWeight: isSelected ? '900' : '600', color: isSelected ? BRAND : '#475569' }}>
                          {p.name}
                        </Text>
                        {isSelected && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                      </TouchableOpacity>
                    );
                  })}
              </ScrollView>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12 }}>
              <Button
                textColor={BRAND}
                onPress={() => {
                  setProductSelectVisible(false);
                  setProductSearchQuery('');
                  setActivePoItemIdx(null);
                }}
              >
                Tutup
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  // PREMIUM WHITE HEADER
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
    borderBottomColor: '#F4EAE1',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center',
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    marginRight: 4,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2A1C15',
    letterSpacing: -0.5,
  },
  plusBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // SEGMENTED TAB CAPSULES
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: '#F5EAE4',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#FFF5EB',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A7A71',
  },
  tabLabelActive: {
    color: BRAND,
    fontWeight: '800',
  },

  scroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },

  // FILTER BAR
  filterBar: {
    marginBottom: 16,
  },
  filterTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: '#8A7A71',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  filterScroll: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: {
    backgroundColor: '#FFF5EB',
    borderColor: BRAND,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8A7A71',
  },
  filterChipTextActive: {
    color: BRAND,
    fontWeight: '800',
  },

  // ITEMS AND CARD DESIGNS
  itemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 16,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 20,
    elevation: 1,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15',
  },
  itemMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  cardDivider: {
    height: 1.2,
    backgroundColor: '#F4EAE1',
  },
  poMetricsContainer: {
    backgroundColor: '#FDF8F5',
    padding: 14,
  },
  poMetricRow: {
    flexDirection: 'row',
  },
  poLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#8A7A71',
    letterSpacing: 0.3,
  },
  poValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15',
    marginTop: 1,
  },

  // CARD ACTIONS
  cardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },

  // OPNAME SPECIAL ELEMENTS
  opnameTipBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 12,
    marginBottom: 16,
  },
  opnameTipText: {
    flex: 1,
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
    lineHeight: 16,
  },
  opnameActionBtn: {
    flexDirection: 'row',
    height: 38,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  opnameActionBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },

  // STATE MANAGEMENT UI
  centerWrap: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8A7A71',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 36,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 20,
    elevation: 1,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2A1C15',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#8A7A71',
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },

  // DIALOG ELEMENTS
  dialog: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    maxHeight: '82%',
  },
  dialogSmall: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    maxHeight: '65%',
  },
  dateSelectorBtn: {
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dateSelectorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15',
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    color: '#2A1C15',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#5C4A41',
    marginBottom: 6,
    marginTop: 10,
    letterSpacing: 0.5,
  },
  textInput: {
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15',
    marginBottom: 12,
  },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  pickerItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FDFCFB',
  },
  pickerItemActive: {
    backgroundColor: '#FFF5EB',
    borderColor: BRAND,
  },
  pickerItemText: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '700',
  },
  pickerItemTextActive: {
    color: BRAND,
    fontWeight: '800',
  },
  poFormItemCard: {
    backgroundColor: '#FDF8F5',
    borderWidth: 1,
    borderColor: '#F4EAE1',
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 12,
  },
  cancelBtn: {
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
  },
  saveBtn: {
    borderRadius: 8,
  },
  dialogSectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 8,
  },

  // PO AND OPNAME DETAILS
  detailInfoBox: {
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 12,
    color: '#2A1C15',
    fontWeight: '800',
  },
  dialogDivider: {
    marginVertical: 14,
    backgroundColor: '#F0E5DE',
  },
  prodItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FAF5F1',
  },
  prodName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
  },
  prodPrice: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 2,
    fontWeight: '600',
  },
  stockBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stockBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },

  // STOCK OPNAME INTERACTIVE COUNT SPECIFICS
  sessionBanner: {
    backgroundColor: '#FDF0EA',
    borderWidth: 1,
    borderColor: '#F9E6DE',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  sessionBannerTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: BRAND,
  },
  sessionBannerSub: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '600',
    marginTop: 2,
  },
  opnameItemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F4EAE1',
    padding: 12,
    marginBottom: 10,
  },
  qtyBox: {
    flex: 1,
    backgroundColor: '#FDF8F5',
    borderRadius: 6,
    padding: 8,
    justifyContent: 'center',
  },
  diffBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  diffBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },
});
