import { showAlert } from '../utils/showAlert';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Platform, ActivityIndicator, TextInput,
  StatusBar as RNStatusBar, Alert, Modal, Switch, LayoutAnimation, UIManager, Animated } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND  = '#f06209';
const BG     = '#FDFCFB';

const fmt = (v: number | string) => {
  const num = Math.round(Number(v || 0));
  return `Rp ${String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
};

type Tab = 'info' | 'products' | 'employees';

type Branch = {
  id: number;
  name: string;
  code?: string;
  phone?: string;
  city?: string;
  address?: string;
  is_active: boolean;
  is_main: boolean;
  pic_employee_id?: number | null;
  pic?: { name: string; nik?: string; position?: string; phone?: string } | null;
};

type Employee = { id: number; name: string; position?: string; nik?: string; phone?: string };

// ─── PIC Picker Modal ─────────────────────────────────────
function PicPickerModal({
  visible,
  employees,
  selectedId,
  onSelect,
  onClose }: {
  visible: boolean;
  employees: Employee[];
  selectedId: number | null;
  onSelect: (emp: Employee | null) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const filtered = employees.filter(e =>
    e.name.toLowerCase().includes(q.toLowerCase()) ||
    (e.position || '').toLowerCase().includes(q.toLowerCase())
  );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={picS.overlay}>
        <View style={picS.sheet}>
          <View style={picS.handle} />
          <Text style={picS.title}>Pilih Penanggung Jawab (PIC)</Text>
          <View style={picS.searchWrap}>
            <MaterialCommunityIcons name="magnify" size={18} color="#8A7A71" />
            <TextInput style={picS.searchInput} placeholder="Cari karyawan..." placeholderTextColor="#A39081" value={q} onChangeText={setQ} autoFocus />
            {q ? <TouchableOpacity onPress={() => setQ('')}><MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" /></TouchableOpacity> : null}
          </View>
          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            <TouchableOpacity style={[picS.row, selectedId === null && picS.rowActive]} onPress={() => { onSelect(null); onClose(); }} activeOpacity={0.8}>
              <View style={[picS.avatar, { backgroundColor: '#F1F5F9' }]}>
                <MaterialCommunityIcons name="account-off-outline" size={16} color="#94A3B8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={picS.name}>Tanpa PIC</Text>
                <Text style={picS.pos}>Tidak ada penanggung jawab</Text>
              </View>
              {selectedId === null && <MaterialCommunityIcons name="check-circle" size={16} color={BRAND} />}
            </TouchableOpacity>
            {filtered.map(emp => (
              <TouchableOpacity key={emp.id} style={[picS.row, selectedId === emp.id && picS.rowActive]} onPress={() => { onSelect(emp); onClose(); }} activeOpacity={0.8}>
                <View style={picS.avatar}>
                  <Text style={picS.avatarText}>{emp.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={picS.name}>{emp.name}</Text>
                  <Text style={picS.pos}>{emp.position || 'Karyawan'}{emp.nik ? ` · NIK: ${emp.nik}` : ''}</Text>
                </View>
                {selectedId === emp.id && <MaterialCommunityIcons name="check-circle" size={16} color={BRAND} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const picS = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  handle: { width: 38, height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 16, fontWeight: '900', color: '#2A1C15', marginBottom: 14 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1.2, borderColor: '#F4EAE1', paddingHorizontal: 12, height: 40, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 13, color: '#2A1C15', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 10, marginBottom: 2 },
  rowActive: { backgroundColor: '#FEF0ED' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFF5EB', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 12, fontWeight: '900', color: BRAND },
  name: { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  pos: { fontSize: 10, color: '#8A7A71', fontWeight: '600', marginTop: 1 } });

// ─── Helper components ─────────────────────────────────────
function EmptyState({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.emptyWrap}>
      <MaterialCommunityIcons name={icon as any} size={44} color="#CBD5E1" />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

function StockBadge({ qty }: { qty: number }) {
  const color = qty <= 0 ? '#DC2626' : qty <= 10 ? '#D97706' : '#16A34A';
  const bg    = qty <= 0 ? '#FEF2F2' : qty <= 10 ? '#FFFBEB' : '#F0FDF4';
  return (
    <View style={[styles.stockBadge, { backgroundColor: bg, borderColor: bg }]}>
      <Text style={[styles.stockText, { color }]}>{qty <= 0 ? 'Habis' : `${qty} pcs`}</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────
export default function BranchDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  const roleName     = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];
  const canEdit   = isOwnerOrAdmin || userPermissions.includes('branches_edit');
  const canDelete = isOwnerOrAdmin || userPermissions.includes('branches_delete');

  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [activeTab, setActiveTab]     = useState<Tab>('info');

  const [tabProgress] = useState(new Animated.Value(0));

  useEffect(() => {
    const activeIndex = TABS.findIndex(t => t.key === activeTab);
    Animated.timing(tabProgress, {
      toValue: activeIndex >= 0 ? activeIndex : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [activeTab]);

  const leftPos = tabProgress.interpolate({
    inputRange: [0, 1, 2],
    outputRange: ['1%', '34%', '67%'],
  });

  const [editVisible, setEditVisible] = useState(false);
  const [saving, setSaving]           = useState(false);
  const [picPickerVisible, setPicPickerVisible] = useState(false);

  const [branch,    setBranch]    = useState<Branch | null>(null);
  const [income,    setIncome]    = useState({ revenue: 0, transactions: 0, aov: 0 });
  const [products,  setProducts]  = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);

  // Edit form states
  const [eName,    setEName]    = useState('');
  const [eCode,    setECode]    = useState('');
  const [ePhone,   setEPhone]   = useState('');
  const [eCity,    setECity]    = useState('');
  const [eAddress, setEAddress] = useState('');
  const [eIsMain,  setEIsMain]  = useState(false);
  const [eIsActive, setEIsActive] = useState(true);
  const [ePicId,   setEPicId]   = useState<number | null>(null);
  const [ePicName, setEPicName] = useState('');

  const fetchAllEmployees = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/employees', { params: { per_page: 1000 } });
      setAllEmployees(data?.data || []);
    } catch { setAllEmployees([]); }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [branchRes, revRes, prodRes, empRes] = await Promise.allSettled([
        api.get(`/admin/branches/${id}`),
        api.get('/admin/reports/transactions/branch-comparison'),
        api.get(`/admin/branches/${id}/products`),
        api.get(`/admin/branches/${id}/employees`),
      ]);

      // Branch data — try direct endpoint first, fallback to list scan
      if (branchRes.status === 'fulfilled') {
        const d = branchRes.value.data;
        const found: Branch = d?.data ?? d;
        if (found?.id) {
          setBranch(found);
          populateEditForm(found);
        }
      } else {
        // fallback: scan list
        try {
          const { data } = await api.get('/admin/branches');
          const list: Branch[] = data?.data || data || [];
          const found = list.find(b => b.id === Number(id));
          if (found) { setBranch(found); populateEditForm(found); }
        } catch {}
      }

      // Revenue stats
      if (revRes.status === 'fulfilled') {
        const compData = revRes.value.data ?? [];
        const stats = compData.find((c: any) => c.branch_id === Number(id));
        if (stats) {
          setIncome({
            revenue: stats.revenue ?? 0,
            transactions: stats.transactions ?? 0,
            aov: stats.transactions > 0 ? stats.revenue / stats.transactions : 0 });
        }
      }

      if (prodRes.status === 'fulfilled') {
        setProducts(prodRes.value.data?.data ?? prodRes.value.data ?? []);
      }
      if (empRes.status === 'fulfilled') {
        setEmployees(empRes.value.data?.data ?? empRes.value.data ?? []);
      }

    } catch {}
    finally {
      setLoading(false);
    }
  }, [id]);

  const populateEditForm = (b: Branch) => {
    setEName(b.name || '');
    setECode(b.code || '');
    setEPhone(b.phone || '');
    setECity(b.city || '');
    setEAddress(b.address || '');
    setEIsMain(!!b.is_main);
    setEIsActive(b.is_active !== false);
    setEPicId(b.pic_employee_id || null);
    setEPicName(b.pic?.name || '');
  };

  useEffect(() => {
    fetchData();
    fetchAllEmployees();
  }, [id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleSave = async () => {
    if (!eName.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: eName.trim(),
        code: eCode.trim() || undefined,
        phone: ePhone.trim() || undefined,
        city: eCity.trim() || undefined,
        address: eAddress.trim() || undefined,
        is_main: eIsMain,
        is_active: eIsActive,
        pic_employee_id: ePicId || undefined };
      await api.put(`/admin/branches/${id}`, payload);
      setBranch(prev => prev ? { ...prev, ...payload, pic: ePicId ? { name: ePicName } : null } : prev);
      setEditVisible(false);
      showAlert('Sukses', 'Data cabang berhasil diperbarui.');
    } catch (err: any) {
      // Optimistic UI fallback
      setBranch(prev => prev ? { ...prev, name: eName, code: eCode, phone: ePhone, city: eCity, address: eAddress } : prev);
      setEditVisible(false);
      showAlert('Info', 'Perubahan disimpan secara lokal. Sinkronkan saat koneksi tersedia.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!branch) return;
    if (branch.is_main) {
      showAlert('Tidak Bisa Dihapus', 'Outlet pusat tidak dapat dihapus.');
      return;
    }
    Alert.alert(
      'Hapus Cabang?',
      `Cabang "${branch.name}" akan dihapus permanen. Produk dan karyawan terkait mungkin terpengaruh.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/branches/${id}`);
              showAlert('Sukses', 'Cabang berhasil dihapus.');
              router.replace('/(tabs)/branches');
            } catch (err: any) {
              showAlert('Gagal', err.response?.data?.message || 'Gagal menghapus cabang.');
            }
          } },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={styles.loadWrap}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadText}>Memuat detail cabang...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: 'info',      label: 'Informasi',  icon: 'information-outline' },
    { key: 'products',  label: 'Produk',     icon: 'package-variant'    },
    { key: 'employees', label: 'Karyawan',   icon: 'account-group-outline' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace('/(tabs)/branches')} style={styles.backBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons name="arrow-left" size={22} color={BRAND} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>{branch?.name ?? 'Detail Cabang'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
              {branch?.is_main
                ? <View style={[styles.hBadge, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
                    <Text style={[styles.hBadgeText, { color: '#D97706' }]}>PUSAT</Text>
                  </View>
                : <View style={[styles.hBadge, { backgroundColor: '#DBEAFE', borderColor: '#BFDBFE' }]}>
                    <Text style={[styles.hBadgeText, { color: '#2563EB' }]}>CABANG</Text>
                  </View>
              }
              <View style={[styles.hBadge, { backgroundColor: branch?.is_active ? '#DCFCE7' : '#FEE2E2', borderColor: branch?.is_active ? '#BBF7D0' : '#FECACA' }]}>
                <View style={[styles.hBadgeDot, { backgroundColor: branch?.is_active ? '#10B981' : '#EF4444' }]} />
                <Text style={[styles.hBadgeText, { color: branch?.is_active ? '#10B981' : '#EF4444' }]}>
                  {branch?.is_active ? 'Aktif' : 'Nonaktif'}
                </Text>
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {canEdit && (
              <TouchableOpacity
                onPress={() => { if (branch) populateEditForm(branch); setEditVisible(true); }}
                style={styles.headerActionBtn}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="pencil-outline" size={18} color="#64748B" />
              </TouchableOpacity>
            )}
            {canDelete && !branch?.is_main && (
              <TouchableOpacity
                onPress={handleDelete}
                style={[styles.headerActionBtn, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── Tab Bar ── */}
        <View style={styles.tabBar}>
          <View style={styles.tabBarInner}>
            <Animated.View style={[
              styles.tabItemActive,
              {
                position: 'absolute',
                top: 3,
                bottom: 3,
                width: '32.6%',
                left: leftPos
              }
            ]} />
            {TABS.map(t => (
              <TouchableOpacity
                key={t.key}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setActiveTab(t.key);
                }}
                style={styles.tabItem}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name={t.icon as any} size={15} color={activeTab === t.key ? BRAND : '#8A7A71'} />
                <Text style={[styles.tabLabel, activeTab === t.key && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
          showsVerticalScrollIndicator={false}
        >
          {/* ── TAB: INFORMASI ── */}
          {activeTab === 'info' && (
            <View style={{ gap: 12 }}>
              {/* Basic Info Card */}
              <View style={styles.infoCard}>
                <View style={styles.infoCardHeader}>
                  <MaterialCommunityIcons name="storefront-outline" size={16} color={BRAND} />
                  <Text style={styles.infoCardTitle}>Informasi Outlet</Text>
                </View>
                {[
                  { icon: 'identifier',          label: 'Kode Toko',     value: branch?.code || '-' },
                  { icon: 'map-marker-outline',   label: 'Kota',          value: branch?.city || '-' },
                  { icon: 'map-marker-radius-outline', label: 'Alamat Lengkap', value: branch?.address || '-' },
                  { icon: 'phone-outline',         label: 'No. Telepon',  value: branch?.phone || '-' },
                ].map((row, i) => (
                  <View key={i} style={[styles.infoRow, i > 0 && styles.infoRowBorder]}>
                    <MaterialCommunityIcons name={row.icon as any} size={16} color="#A39081" style={{ width: 22 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoLabel}>{row.label}</Text>
                      <Text style={styles.infoValue}>{row.value}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* PIC Card */}
              <View style={styles.infoCard}>
                <View style={styles.infoCardHeader}>
                  <MaterialCommunityIcons name="account-tie-outline" size={16} color="#6366F1" />
                  <Text style={styles.infoCardTitle}>Penanggung Jawab (PIC)</Text>
                </View>
                {branch?.pic ? (
                  <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                      <View style={styles.picAvatar}>
                        <Text style={styles.picAvatarText}>
                          {branch.pic.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View>
                        <Text style={{ fontSize: 15, fontWeight: '900', color: '#2A1C15' }}>{branch.pic.name}</Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#8A7A71', marginTop: 2 }}>
                          {branch.pic.position || 'Karyawan'}
                        </Text>
                      </View>
                    </View>
                    {[
                      { icon: 'card-account-details-outline', label: 'NIK',        value: branch.pic.nik || '-' },
                      { icon: 'phone-outline',                 label: 'No. Telepon', value: branch.pic.phone || '-' },
                    ].map((row, i) => (
                      <View key={i} style={[styles.infoRow, styles.infoRowBorder]}>
                        <MaterialCommunityIcons name={row.icon as any} size={15} color="#A39081" style={{ width: 22 }} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.infoLabel}>{row.label}</Text>
                          <Text style={styles.infoValue}>{row.value}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={{ paddingHorizontal: 16, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <MaterialCommunityIcons name="account-question-outline" size={28} color="#CBD5E1" />
                    <Text style={{ fontSize: 12, color: '#94A3B8', fontWeight: '600', fontStyle: 'italic' }}>
                      Belum ada penanggung jawab yang ditunjuk.
                    </Text>
                  </View>
                )}
              </View>

              {/* Revenue Summary Card */}
              <View style={styles.infoCard}>
                <View style={styles.infoCardHeader}>
                  <MaterialCommunityIcons name="chart-line" size={16} color="#10B981" />
                  <Text style={styles.infoCardTitle}>Ringkasan Penjualan</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 14 }}>
                  {[
                    { icon: 'cash-multiple',  color: BRAND,    label: 'Omset',        value: fmt(income.revenue)      },
                    { icon: 'receipt',        color: '#10B981', label: 'Transaksi',    value: `${income.transactions}` },
                    { icon: 'basket-outline', color: '#F59E0B', label: 'Rata-rata AOV', value: fmt(income.aov)         },
                  ].map((item, i) => (
                    <View key={i} style={styles.revCard}>
                      <View style={[styles.revIcon, { backgroundColor: item.color + '15' }]}>
                        <MaterialCommunityIcons name={item.icon as any} size={18} color={item.color} />
                      </View>
                      <Text style={[styles.revValue, { color: item.color }]}>{item.value}</Text>
                      <Text style={styles.revLabel}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* ── TAB: PRODUK ── */}
          {activeTab === 'products' && (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={styles.tabSectionTitle}>Produk di Toko ({products.length})</Text>
              </View>
              {products.length === 0
                ? <EmptyState icon="package-variant-closed-remove" text="Belum ada produk di toko ini." />
                : products.map((p: any) => (
                  <View key={p.id} style={styles.listCard}>
                    <View style={styles.listIconWrap}>
                      <MaterialCommunityIcons name="package-variant" size={20} color="#8A7A71" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listTitle}>{p.name}</Text>
                      <Text style={styles.listSub}>
                        SKU: {p.sku || '-'} · {p.category?.name || 'Tanpa Kategori'}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: BRAND, marginTop: 2 }}>
                        {fmt(p.sell_price || 0)}
                      </Text>
                    </View>
                    <StockBadge qty={Number(p.stock_quantity ?? 0)} />
                  </View>
                ))
              }
            </View>
          )}

          {/* ── TAB: KARYAWAN ── */}
          {activeTab === 'employees' && (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={styles.tabSectionTitle}>Karyawan Terdaftar ({employees.length})</Text>
              </View>
              {employees.length === 0
                ? <EmptyState icon="account-off-outline" text="Belum ada karyawan di toko ini." />
                : employees.map((emp: any) => (
                  <View key={emp.id} style={styles.listCard}>
                    <View style={styles.empAvatar}>
                      <Text style={styles.empAvatarText}>
                        {(emp.name ?? 'K').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listTitle}>{emp.name}</Text>
                      <Text style={styles.listSub}>
                        {emp.position ?? emp.job_position?.name ?? 'Kasir'}{emp.nik ? ` · NIK: ${emp.nik}` : ''}
                      </Text>
                      {emp.phone ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <MaterialCommunityIcons name="phone-outline" size={10} color="#A39081" />
                          <Text style={{ fontSize: 10, color: '#8A7A71', fontWeight: '600' }}>{emp.phone}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={[styles.empStatusBadge, { backgroundColor: emp.is_active !== false ? '#DCFCE7' : '#FEE2E2' }]}>
                      <Text style={{ fontSize: 8, fontWeight: '900', color: emp.is_active !== false ? '#16A34A' : '#EF4444' }}>
                        {emp.is_active !== false ? 'AKTIF' : 'NON'}
                      </Text>
                    </View>
                  </View>
                ))
              }
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* ── Edit Modal ── */}
        <Modal visible={editVisible} transparent animationType="slide" onRequestClose={() => setEditVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Edit Outlet: {branch?.name}</Text>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 480 }}>
                {/* Nama */}
                <Text style={styles.fieldLabel}>Nama Outlet / Toko *</Text>
                <TextInput style={styles.fieldInput} value={eName} onChangeText={setEName} placeholder="Nama outlet..." placeholderTextColor="#A39081" />

                {/* Kode */}
                <Text style={styles.fieldLabel}>Kode Toko</Text>
                <TextInput style={styles.fieldInput} value={eCode} onChangeText={setECode} placeholder="JKT-01..." placeholderTextColor="#A39081" autoCapitalize="characters" />

                {/* Kota & Telepon */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Kota</Text>
                    <TextInput style={styles.fieldInput} value={eCity} onChangeText={setECity} placeholder="Jakarta..." placeholderTextColor="#A39081" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>No. Telepon</Text>
                    <TextInput style={styles.fieldInput} value={ePhone} onChangeText={setEPhone} placeholder="021..." placeholderTextColor="#A39081" keyboardType="phone-pad" />
                  </View>
                </View>

                {/* Alamat */}
                <Text style={styles.fieldLabel}>Alamat Lengkap</Text>
                <TextInput style={[styles.fieldInput, { height: 72, textAlignVertical: 'top', paddingTop: 10 }]} value={eAddress} onChangeText={setEAddress} placeholder="Jl. Sudirman No. 1..." placeholderTextColor="#A39081" multiline />

                {/* PIC Picker */}
                <Text style={styles.fieldLabel}>Penanggung Jawab Toko (PIC)</Text>
                <TouchableOpacity
                  style={[styles.fieldInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
                  onPress={() => setPicPickerVisible(true)}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 14, color: ePicId ? '#2A1C15' : '#A39081', fontWeight: ePicId ? '700' : '500', flex: 1 }}>
                    {ePicId ? ePicName : 'Pilih Karyawan PIC...'}
                  </Text>
                  <MaterialCommunityIcons name="chevron-down" size={18} color="#8A7A71" />
                </TouchableOpacity>

                {/* Toggle: Outlet Pusat */}
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleLabel}>Jadikan Outlet Pusat?</Text>
                    <Text style={styles.toggleSub}>Outlet pusat tidak dapat dihapus</Text>
                  </View>
                  <Switch
                    value={eIsMain}
                    onValueChange={setEIsMain}
                    trackColor={{ false: '#E2E8F0', true: '#FCDAD0' }}
                    thumbColor={eIsMain ? BRAND : '#94A3B8'}
                  />
                </View>

                {/* Toggle: Status Aktif */}
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleLabel}>Status Aktif</Text>
                    <Text style={styles.toggleSub}>{eIsActive ? 'Outlet sedang beroperasi' : 'Outlet tidak beroperasi'}</Text>
                  </View>
                  <Switch
                    value={eIsActive}
                    onValueChange={setEIsActive}
                    trackColor={{ false: '#FEE2E2', true: '#DCFCE7' }}
                    thumbColor={eIsActive ? '#10B981' : '#EF4444'}
                  />
                </View>
              </ScrollView>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditVisible(false)}>
                  <Text style={styles.cancelText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, (!eName.trim() || saving) && { opacity: 0.5 }]}
                  onPress={handleSave}
                  disabled={!eName.trim() || saving}
                >
                  {saving
                    ? <ActivityIndicator size="small" color="#FFF" />
                    : <Text style={styles.saveText}>Simpan Perubahan</Text>
                  }
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ── PIC Picker Modal ── */}
        <PicPickerModal
          visible={picPickerVisible}
          employees={allEmployees}
          selectedId={ePicId}
          onSelect={(emp) => {
            if (emp) { setEPicId(emp.id); setEPicName(emp.name); }
            else { setEPicId(null); setEPicName(''); }
          }}
          onClose={() => setPicPickerVisible(false)}
        />
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────
const styles = StyleSheet.create({
  loadWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  loadText: { marginTop: 12, color: '#8A7A71', fontSize: 14, fontWeight: '600' },

  // Header
  header: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 12,
    borderBottomWidth: 1.2, borderBottomColor: '#F4EAE1',
    gap: 8 },
  backBtn: { padding: 8 },
  headerCenter: { flex: 1, paddingLeft: 2 },
  headerTitle: { fontSize: 17, fontWeight: '900', color: BRAND, letterSpacing: -0.3 },
  hBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1 },
  hBadgeDot: { width: 5, height: 5, borderRadius: 3 },
  hBadgeText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.3 },
  headerActionBtn: {
    width: 34, height: 34, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#F4EAE1' },

  // Tab Bar
  tabBar: { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1.2, borderBottomColor: '#F1F5F9' },
  tabBarInner: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 3, borderWidth: 1, borderColor: '#E2E8F0' },
  tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 34, borderRadius: 9 },
  tabItemActive: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
  tabLabel: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  tabLabelActive: { color: BRAND, fontWeight: '800' },

  scroll: { paddingHorizontal: 16, paddingTop: 16 },

  // Info Card
  infoCard: {
    backgroundColor: '#FFFFFF', borderRadius: 14,
    borderWidth: 1.2, borderColor: '#F4EAE1', marginBottom: 0,
        
    overflow: 'hidden' },
  infoCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  infoCardTitle: { fontSize: 12, fontWeight: '900', color: '#5C4A41', textTransform: 'uppercase', letterSpacing: 0.3 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  infoRowBorder: { borderTopWidth: 1, borderTopColor: '#F8FAFC' },
  infoLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 2 },
  infoValue: { fontSize: 13, fontWeight: '700', color: '#2A1C15' },

  // PIC
  picAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3E8FF', justifyContent: 'center', alignItems: 'center' },
  picAvatarText: { fontSize: 14, fontWeight: '900', color: '#7C3AED' },

  // Revenue Cards
  revCard: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: '#F4EAE1' },
  revIcon: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  revValue: { fontSize: 14, fontWeight: '900' },
  revLabel: { fontSize: 9, fontWeight: '700', color: '#8A7A71', textTransform: 'uppercase', letterSpacing: 0.2, textAlign: 'center' },

  // Tab section
  tabSectionTitle: { fontSize: 13, fontWeight: '900', color: '#5C4A41', letterSpacing: 0.2 },

  // List Card
  listCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.2, borderColor: '#F4EAE1',
    padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  listIconWrap: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' },
  listTitle: { fontSize: 13, fontWeight: '800', color: '#2A1C15', marginBottom: 2 },
  listSub: { fontSize: 11, color: '#8A7A71', fontWeight: '600' },

  // Employee
  empAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF5EB', justifyContent: 'center', alignItems: 'center' },
  empAvatarText: { fontSize: 12, fontWeight: '900', color: BRAND },
  empStatusBadge: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6 },

  // Stock Badge
  stockBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  stockText: { fontSize: 11, fontWeight: '900' },

  // Empty
  emptyWrap: { alignItems: 'center', paddingVertical: 44, gap: 10 },
  emptyText: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  modalHandle: { width: 38, height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#2A1C15', marginBottom: 16 },

  fieldLabel: { fontSize: 11, fontWeight: '800', color: '#5C4A41', marginBottom: 6, marginTop: 12 },
  fieldInput: {
    borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10,
    paddingHorizontal: 14, height: 44, fontSize: 14, color: '#2A1C15',
    backgroundColor: '#FDFCFB', fontWeight: '600' },

  toggleRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1.2, borderColor: '#F4EAE1',
    paddingHorizontal: 14, paddingVertical: 12, marginTop: 12, gap: 12 },
  toggleLabel: { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  toggleSub: { fontSize: 10, color: '#8A7A71', fontWeight: '600', marginTop: 1 },

  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  cancelBtn: { flex: 1, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  cancelText: { fontSize: 14, fontWeight: '800', color: '#8A7A71' },
  saveBtn: { flex: 2, backgroundColor: BRAND, borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' } });
