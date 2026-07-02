import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Platform, ActivityIndicator, TextInput,
  StatusBar as RNStatusBar, Alert, Modal,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND = '#f06209';
const BG = '#FCFCFC';
const fmt = (v: number | string) => {
  const num = Math.round(Number(v || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

export default function BranchesScreen() {
  const { user } = useAuthStore();
  
  // Determine if current user is owner or admin (non-cashier)
  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];
  
  const canCreateBranch = isOwnerOrAdmin || userPermissions.includes('branches_create');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [growth, setGrowth] = useState(12);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form states for adding branch
  const [addVisible, setAddVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newAddress, setNewAddress] = useState('');

  const handleAddBranch = async () => {
    if (!newName.trim()) {
      Alert.alert('Validasi', 'Nama cabang wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/admin/branches', {
        name: newName,
        code: newCode,
        phone: newPhone,
        city: newCity,
        address: newAddress,
        is_active: true,
      });
      Alert.alert('Sukses', res.data.message || 'Cabang berhasil ditambahkan.');
      setAddVisible(false);
      setNewName('');
      setNewCode('');
      setNewPhone('');
      setNewCity('');
      setNewAddress('');
      fetchBranches();
    } catch (err: any) {
      console.log('Failed to add branch:', err);
      const errMsg = err.response?.data?.message || 'Gagal menambahkan cabang.';
      Alert.alert('Gagal Tambah Cabang', errMsg);
    } finally {
      setSaving(false);
    }
  };

  const fetchBranches = async () => {
    try {
      const res = await api.get('/admin/reports/transactions/branch-comparison');
      const list = Array.isArray(res.data) ? res.data : [];
      const mapped = list.map((b: any, i: number) => ({
        id: b.branch_id ?? i + 1,
        name: b.branch_name ?? 'Tanpa Nama',
        revenue: b.revenue ?? 0,
        transactions: b.transactions ?? 0,
        is_active: true,
      }));
      setBranches(mapped);
      setTotalRevenue(mapped.reduce((s: number, b: any) => s + b.revenue, 0));
    } catch (e: any) {
      console.log('Failed fetching branches comparison:', e);
      setBranches([]);
      setTotalRevenue(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBranches();
    setRefreshing(false);
  };

  const filtered = branches.filter(b =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={styles.loadWrap}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadText}>Memuat data cabang...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

      {/* Redesigned White Header */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <Text style={styles.brandName}>Cabang</Text>
        </View>
        <TouchableOpacity
          onPress={() => setSearchVisible(!searchVisible)}
          style={styles.searchIconBtn}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="magnify" size={24} color="#2A1C15" />
        </TouchableOpacity>
      </View>

      {/* Inline Search Input */}
      {searchVisible && (
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari cabang..."
            placeholderTextColor="#8A7A71"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
          <TouchableOpacity onPress={() => { setSearchVisible(false); setSearchQuery(''); }}>
            <MaterialCommunityIcons name="close" size={20} color="#8A7A71" />
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[BRAND]}
            tintColor={BRAND}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Total Revenue Hero Card (Cream styled) */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Total Penjualan Hari Ini</Text>
          <Text style={styles.heroAmount}>{fmt(totalRevenue)}</Text>
          <View style={styles.heroGrowthRow}>
            <MaterialCommunityIcons name="trending-up" size={16} color={BRAND} />
            <Text style={styles.heroGrowthText}>+{growth}% vs Kemarin</Text>
          </View>
        </View>

        {/* Branch Cards */}
        {filtered.map((branch) => (
          <View key={branch.id} style={styles.branchCard}>
            {/* Card Header Section */}
            <View style={styles.cardTop}>
              <View style={[styles.branchIconWrap, { backgroundColor: branch.is_active ? '#EFF6FF' : '#E5E7EB' }]}>
                <MaterialCommunityIcons
                  name={branch.is_active ? "map-marker" : "map-marker-off"}
                  size={22}
                  color={branch.is_active ? '#2563EB' : '#8A7A71'}
                />
              </View>
              <View style={styles.cardMeta}>
                <Text style={styles.branchNameText}>{branch.name}</Text>
                <View style={styles.statusRow}>
                  <View style={[styles.statusDot, { backgroundColor: branch.is_active ? '#10B981' : '#9CA3AF' }]} />
                  <Text style={[styles.statusText, { color: branch.is_active ? '#10B981' : '#9CA3AF' }]}>
                    {branch.is_active ? 'Online' : 'Offline'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={styles.moreBtn}>
                <MaterialCommunityIcons name="dots-vertical" size={20} color="#8A7A71" />
              </TouchableOpacity>
            </View>

            {/* Seamless layout space instead of hard divider */}
            <View style={styles.cardSpace} />

            {/* Card Footer Section */}
            <View style={styles.cardBottom}>
              <View>
                <Text style={styles.revenueLabel}>Total Penjualan</Text>
                <Text style={styles.revenueValue}>{fmt(branch.revenue)}</Text>
              </View>
              <TouchableOpacity
                style={styles.detailBtn}
                onPress={() => router.push(`/(tabs)/branch-details?id=${branch.id}`)}
                activeOpacity={0.7}
              >
                <Text style={styles.detailBtnText}>Detail</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Floating Action Button (Rounded Square styled FAB) */}
      {canCreateBranch && (
        <TouchableOpacity 
          style={styles.fab} 
          activeOpacity={0.85}
          onPress={() => setAddVisible(true)}
        >
          <MaterialCommunityIcons name="plus" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      {/* ── Add Branch Modal ── */}
      <Modal visible={addVisible} transparent animationType="slide" onRequestClose={() => setAddVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Tambah Cabang / Outlet Baru</Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              {[
                { label: 'Nama Cabang *', value: newName, onChange: setNewName, placeholder: 'Cabang Jakarta Pusat...' },
                { label: 'Kode Cabang',   value: newCode, onChange: setNewCode, placeholder: 'JKT-PUSAT...' },
                { label: 'No. Telepon',   value: newPhone, onChange: setNewPhone, placeholder: '0812...', keyboard: 'phone-pad' as any },
                { label: 'Kota',          value: newCity, onChange: setNewCity, placeholder: 'Jakarta...' },
                { label: 'Alamat',        value: newAddress, onChange: setNewAddress, placeholder: 'Jl. Sudirman...', multi: true },
              ].map((f, i) => (
                <View key={i}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.fieldInput, f.multi && { height: 72, textAlignVertical: 'top', paddingTop: 10 }]}
                    value={f.value}
                    onChangeText={f.onChange}
                    placeholder={f.placeholder}
                    placeholderTextColor="#8A7A71"
                    keyboardType={f.keyboard}
                    multiline={f.multi}
                  />
                </View>
              ))}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setAddVisible(false)}>
                <Text style={styles.cancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, (!newName.trim() || saving) && { opacity: 0.5 }]}
                onPress={handleAddBranch}
                disabled={!newName.trim() || saving}
              >
                <Text style={styles.saveText}>{saving ? 'Menyimpan...' : 'Simpan'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  loadText: {
    marginTop: 12,
    color: '#8A7A71',
    fontSize: 14,
    fontWeight: '600',
  },

  // REDESIGNED WHITE HEADER
  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandName: {
    fontSize: 22,
    fontWeight: '900',
    color: '#f06209',
    letterSpacing: -0.5,
  },
  searchIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // SEARCH BAR INLINE
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '600',
  },

  scroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },

  // MOCKUP-PERFECT CREAM HERO SUMMARY CARD
  heroCard: {
    backgroundColor: '#FDF0EA',
    borderRadius: 10,
    padding: 22,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F9E6DE',
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 6,
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: '#f06209',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  heroGrowthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroGrowthText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#f06209',
  },

  // MOCKUP-PERFECT FLOATING BRANCH CARD
  branchCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 14,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 20,
    elevation: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  branchIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMeta: {
    flex: 1,
  },
  branchNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  moreBtn: {
    padding: 4,
  },

  cardSpace: {
    height: 10,
  },

  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  revenueLabel: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600',
    marginBottom: 3,
  },
  revenueValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
  },
  detailBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  detailBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#374151',
  },

  // MOCKUP-PERFECT ROUNDED SQUARE FAB
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#f06209',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#f06209',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },

  // MODAL STYLES FOR ADD BRANCH
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 6,
    marginTop: 10,
  },
  fieldInput: {
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14,
    color: '#2A1C15',
    backgroundColor: '#ffffff',
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#8A7A71',
  },
  saveBtn: {
    flex: 2,
    backgroundColor: BRAND,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#ffffff',
  },
});
