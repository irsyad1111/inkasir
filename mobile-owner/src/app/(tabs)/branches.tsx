import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Platform, ActivityIndicator, TextInput,
  StatusBar as RNStatusBar, Alert, Modal, Switch,
} from 'react-native';

import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const fmt = (v: number | string) => {
  const num = Math.round(Number(v || 0));
  return `Rp ${String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
};

// ─── Types ───────────────────────────────────────────────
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

type FormMode = 'add' | 'edit';

// ─── PIC Picker Modal ─────────────────────────────────────
function PicPickerModal({
  visible,
  employees,
  selectedId,
  onSelect,
  onClose,
}: {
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
      <View style={picStyles.overlay}>
        <View style={picStyles.sheet}>
          <View style={picStyles.handle} />
          <Text style={picStyles.title}>Pilih Penanggung Jawab (PIC)</Text>
          <View style={picStyles.searchWrap}>
            <MaterialCommunityIcons name="magnify" size={18} color="#8A7A71" />
            <TextInput
              style={picStyles.searchInput}
              placeholder="Cari karyawan..."
              placeholderTextColor="#A39081"
              value={q}
              onChangeText={setQ}
              autoFocus
            />
            {q ? <TouchableOpacity onPress={() => setQ('')}><MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" /></TouchableOpacity> : null}
          </View>
          <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
            {/* No PIC option */}
            <TouchableOpacity
              style={[picStyles.empRow, selectedId === null && picStyles.empRowActive]}
              onPress={() => { onSelect(null); onClose(); }}
              activeOpacity={0.8}
            >
              <View style={[picStyles.avatar, { backgroundColor: '#F1F5F9' }]}>
                <MaterialCommunityIcons name="account-off-outline" size={18} color="#94A3B8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={picStyles.empName}>Tanpa PIC</Text>
                <Text style={picStyles.empPos}>Tidak ada penanggung jawab</Text>
              </View>
              {selectedId === null && <MaterialCommunityIcons name="check-circle" size={18} color={BRAND} />}
            </TouchableOpacity>
            {filtered.map(emp => (
              <TouchableOpacity
                key={emp.id}
                style={[picStyles.empRow, selectedId === emp.id && picStyles.empRowActive]}
                onPress={() => { onSelect(emp); onClose(); }}
                activeOpacity={0.8}
              >
                <View style={picStyles.avatar}>
                  <Text style={picStyles.avatarText}>
                    {emp.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={picStyles.empName}>{emp.name}</Text>
                  <Text style={picStyles.empPos}>{emp.position || 'Karyawan'}</Text>
                </View>
                {selectedId === emp.id && <MaterialCommunityIcons name="check-circle" size={18} color={BRAND} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const picStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  handle: { width: 38, height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 16, fontWeight: '900', color: '#2A1C15', marginBottom: 14 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1.2, borderColor: '#F4EAE1', paddingHorizontal: 12, height: 42, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 13, color: '#2A1C15', fontWeight: '600' },
  empRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 10, marginBottom: 2 },
  empRowActive: { backgroundColor: '#FEF0ED' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF5EB', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 12, fontWeight: '900', color: BRAND },
  empName: { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  empPos: { fontSize: 11, color: '#8A7A71', fontWeight: '600', marginTop: 1 },
});

// ─── Main Screen ──────────────────────────────────────────
export default function BranchesScreen() {
  const { user } = useAuthStore();
  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];
  const canCreate = isOwnerOrAdmin || userPermissions.includes('branches_create');
  const canEdit   = isOwnerOrAdmin || userPermissions.includes('branches_edit');
  const canDelete = isOwnerOrAdmin || userPermissions.includes('branches_delete');

  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [branches, setBranches]     = useState<Branch[]>([]);
  const [employees, setEmployees]   = useState<Employee[]>([]);
  const [searchQuery, setSearchQuery]     = useState('');
  const [searchVisible, setSearchVisible] = useState(false);

  // ── Form state ──
  const [formVisible, setFormVisible] = useState(false);
  const [formMode, setFormMode]       = useState<FormMode>('add');
  const [editTarget, setEditTarget]   = useState<Branch | null>(null);
  const [saving, setSaving]           = useState(false);

  const [fName,    setFName]    = useState('');
  const [fCode,    setFCode]    = useState('');
  const [fPhone,   setFPhone]   = useState('');
  const [fCity,    setFCity]    = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fIsMain,  setFIsMain]  = useState(false);
  const [fIsActive, setFIsActive] = useState(true);
  const [fPicId,   setFPicId]   = useState<number | null>(null);
  const [fPicName, setFPicName] = useState('');
  const [picPickerVisible, setPicPickerVisible] = useState(false);

  // ── Fetch helpers ──
  const fetchBranches = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/branches');
      const list: Branch[] = data?.data || data || [];
      setBranches(list);
    } catch (e) {
      console.log('Failed fetching branches:', e);
      setBranches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchEmployees = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/employees', { params: { per_page: 1000 } });
      setEmployees(data?.data || []);
    } catch {
      setEmployees([]);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
    fetchEmployees();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBranches();
    setRefreshing(false);
  };

  // ── Form helpers ──
  const resetForm = () => {
    setFName(''); setFCode(''); setFPhone(''); setFCity(''); setFAddress('');
    setFIsMain(false); setFIsActive(true); setFPicId(null); setFPicName('');
  };

  const openAdd = () => {
    resetForm();
    setFormMode('add');
    setEditTarget(null);
    setFormVisible(true);
  };

  const openEdit = (branch: Branch) => {
    setFName(branch.name || '');
    setFCode(branch.code || '');
    setFPhone(branch.phone || '');
    setFCity(branch.city || '');
    setFAddress(branch.address || '');
    setFIsMain(!!branch.is_main);
    setFIsActive(branch.is_active !== false);
    setFPicId(branch.pic_employee_id || null);
    setFPicName(branch.pic?.name || '');
    setFormMode('edit');
    setEditTarget(branch);
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!fName.trim()) {
      showAlert('Validasi', 'Nama cabang wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: fName.trim(),
        code: fCode.trim() || undefined,
        phone: fPhone.trim() || undefined,
        city: fCity.trim() || undefined,
        address: fAddress.trim() || undefined,
        is_main: fIsMain,
        is_active: fIsActive,
        pic_employee_id: fPicId || undefined,
      };

      if (formMode === 'edit' && editTarget) {
        await api.put(`/admin/branches/${editTarget.id}`, payload);
        showAlert('Sukses', 'Cabang berhasil diperbarui.');
      } else {
        await api.post('/admin/branches', payload);
        showAlert('Sukses', 'Cabang baru berhasil ditambahkan.');
      }
      setFormVisible(false);
      resetForm();
      fetchBranches();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal menyimpan data cabang.';
      showAlert('Gagal', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (branch: Branch) => {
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
              await api.delete(`/admin/branches/${branch.id}`);
              showAlert('Sukses', 'Cabang berhasil dihapus.');
              fetchBranches();
            } catch (err: any) {
              showAlert('Gagal', err.response?.data?.message || 'Gagal menghapus cabang.');
            }
          },
        },
      ]
    );
  };

  const filtered = branches.filter(b =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (b.city || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (b.code || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalActive   = branches.filter(b => b.is_active).length;
  const totalInactive = branches.filter(b => !b.is_active).length;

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

        {/* ── Header ── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Manajemen Cabang</Text>
            <Text style={styles.headerSub}>{branches.length} Outlet Terdaftar</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              onPress={() => setSearchVisible(v => !v)}
              style={styles.headerIconBtn}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name={searchVisible ? 'close' : 'magnify'} size={22} color="#2A1C15" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Inline Search ── */}
        {searchVisible && (
          <View style={styles.searchBar}>
            <MaterialCommunityIcons name="magnify" size={18} color="#8A7A71" />
            <TextInput
              style={styles.searchInput}
              placeholder="Cari nama, kota, kode cabang..."
              placeholderTextColor="#A39081"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" />
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Summary Cards ── */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, { backgroundColor: '#FEF0ED', borderColor: '#FCDAD0' }]}>
              <MaterialCommunityIcons name="storefront-outline" size={20} color={BRAND} />
              <Text style={[styles.summaryVal, { color: BRAND }]}>{branches.length}</Text>
              <Text style={styles.summaryLbl}>Total Outlet</Text>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={20} color="#10B981" />
              <Text style={[styles.summaryVal, { color: '#10B981' }]}>{totalActive}</Text>
              <Text style={styles.summaryLbl}>Aktif</Text>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }]}>
              <MaterialCommunityIcons name="minus-circle-outline" size={20} color="#EF4444" />
              <Text style={[styles.summaryVal, { color: '#EF4444' }]}>{totalInactive}</Text>
              <Text style={styles.summaryLbl}>Nonaktif</Text>
            </View>
          </View>

          {/* ── Branch Cards ── */}
          {filtered.length === 0 ? (
            <View style={styles.emptyWrap}>
              <MaterialCommunityIcons name="store-off-outline" size={52} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Belum Ada Cabang</Text>
              <Text style={styles.emptySub}>Tekan tombol + untuk menambah cabang baru.</Text>
            </View>
          ) : (
            filtered.map(branch => (
              <View key={branch.id} style={styles.card}>
                {/* Card Top */}
                <View style={styles.cardTop}>
                  <View style={[styles.cardIconWrap, { backgroundColor: branch.is_main ? '#FFF7ED' : '#EFF6FF' }]}>
                    <MaterialCommunityIcons
                      name={branch.is_main ? 'crown' : 'map-marker-outline'}
                      size={22}
                      color={branch.is_main ? '#D97706' : '#2563EB'}
                    />
                  </View>

                  <View style={styles.cardMeta}>
                    <Text style={styles.cardName} numberOfLines={1}>{branch.name}</Text>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                      {/* PUSAT / CABANG badge */}
                      <View style={[styles.badge, { backgroundColor: branch.is_main ? '#FEF3C7' : '#DBEAFE', borderColor: branch.is_main ? '#FDE68A' : '#BFDBFE' }]}>
                        <Text style={[styles.badgeText, { color: branch.is_main ? '#D97706' : '#2563EB' }]}>
                          {branch.is_main ? 'PUSAT' : 'CABANG'}
                        </Text>
                      </View>
                      {/* Aktif / Nonaktif badge */}
                      <View style={[styles.badge, { backgroundColor: branch.is_active ? '#DCFCE7' : '#FEE2E2', borderColor: branch.is_active ? '#BBF7D0' : '#FECACA' }]}>
                        <View style={[styles.statusDot, { backgroundColor: branch.is_active ? '#10B981' : '#EF4444' }]} />
                        <Text style={[styles.badgeText, { color: branch.is_active ? '#10B981' : '#EF4444' }]}>
                          {branch.is_active ? 'Aktif' : 'Nonaktif'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Action Buttons */}
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    {canEdit && (
                      <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => openEdit(branch)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="pencil-outline" size={18} color="#64748B" />
                      </TouchableOpacity>
                    )}
                    {canDelete && !branch.is_main && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#FEF2F2' }]}
                        onPress={() => handleDelete(branch)}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Card Info Rows */}
                <View style={styles.cardInfo}>
                  {branch.city ? (
                    <View style={styles.infoRow}>
                      <MaterialCommunityIcons name="map-marker-outline" size={13} color="#A39081" />
                      <Text style={styles.infoText} numberOfLines={1}>{branch.city}{branch.address ? ` — ${branch.address}` : ''}</Text>
                    </View>
                  ) : null}
                  {branch.phone ? (
                    <View style={styles.infoRow}>
                      <MaterialCommunityIcons name="phone-outline" size={13} color="#A39081" />
                      <Text style={styles.infoText}>{branch.phone}</Text>
                    </View>
                  ) : null}
                  {branch.pic?.name ? (
                    <View style={styles.infoRow}>
                      <MaterialCommunityIcons name="account-tie-outline" size={13} color="#A39081" />
                      <Text style={styles.infoText}>PIC: {branch.pic.name}</Text>
                    </View>
                  ) : null}
                  {branch.code ? (
                    <View style={styles.infoRow}>
                      <MaterialCommunityIcons name="identifier" size={13} color="#A39081" />
                      <Text style={styles.infoText}>Kode: {branch.code}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Card Footer */}
                <View style={styles.cardFooter}>
                  <TouchableOpacity
                    style={styles.detailBtn}
                    onPress={() => router.push(`/(tabs)/branch-details?id=${branch.id}`)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="store-outline" size={14} color={BRAND} />
                    <Text style={styles.detailBtnText}>Detail Toko</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <View style={{ height: 110 }} />
        </ScrollView>

        {/* ── FAB ── */}
        {canCreate && (
          <TouchableOpacity style={styles.fab} onPress={openAdd} activeOpacity={0.85}>
            <MaterialCommunityIcons name="plus" size={28} color="#fff" />
          </TouchableOpacity>
        )}

        {/* ── Add / Edit Modal ── */}
        <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>
                {formMode === 'add' ? 'Tambah Outlet Baru' : `Edit: ${editTarget?.name}`}
              </Text>

              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 480 }}>
                {/* Nama */}
                <Text style={styles.fieldLabel}>Nama Outlet / Toko *</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={fName}
                  onChangeText={setFName}
                  placeholder="Contoh: Toko Cabang Sudirman"
                  placeholderTextColor="#A39081"
                />

                {/* Kode */}
                <Text style={styles.fieldLabel}>Kode Toko</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={fCode}
                  onChangeText={setFCode}
                  placeholder="Contoh: JKT-01"
                  placeholderTextColor="#A39081"
                  autoCapitalize="characters"
                />

                {/* Kota & Telepon */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Kota</Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={fCity}
                      onChangeText={setFCity}
                      placeholder="Jakarta..."
                      placeholderTextColor="#A39081"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>No. Telepon</Text>
                    <TextInput
                      style={styles.fieldInput}
                      value={fPhone}
                      onChangeText={setFPhone}
                      placeholder="021..."
                      placeholderTextColor="#A39081"
                      keyboardType="phone-pad"
                    />
                  </View>
                </View>

                {/* Alamat */}
                <Text style={styles.fieldLabel}>Alamat Lengkap</Text>
                <TextInput
                  style={[styles.fieldInput, { height: 72, textAlignVertical: 'top', paddingTop: 10 }]}
                  value={fAddress}
                  onChangeText={setFAddress}
                  placeholder="Jl. Sudirman No. 1..."
                  placeholderTextColor="#A39081"
                  multiline
                />

                {/* PIC Picker */}
                <Text style={styles.fieldLabel}>Penanggung Jawab Toko (PIC)</Text>
                <TouchableOpacity
                  style={[styles.fieldInput, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
                  onPress={() => setPicPickerVisible(true)}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 14, color: fPicId ? '#2A1C15' : '#A39081', fontWeight: fPicId ? '700' : '500', flex: 1 }}>
                    {fPicId ? fPicName : 'Pilih Karyawan PIC...'}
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
                    value={fIsMain}
                    onValueChange={setFIsMain}
                    trackColor={{ false: '#E2E8F0', true: '#FCDAD0' }}
                    thumbColor={fIsMain ? BRAND : '#94A3B8'}
                  />
                </View>

                {/* Toggle: Status Aktif */}
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleLabel}>Status Aktif</Text>
                    <Text style={styles.toggleSub}>{fIsActive ? 'Outlet sedang beroperasi' : 'Outlet tidak beroperasi'}</Text>
                  </View>
                  <Switch
                    value={fIsActive}
                    onValueChange={setFIsActive}
                    trackColor={{ false: '#FEE2E2', true: '#DCFCE7' }}
                    thumbColor={fIsActive ? '#10B981' : '#EF4444'}
                  />
                </View>
              </ScrollView>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setFormVisible(false)}>
                  <Text style={styles.cancelText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, (!fName.trim() || saving) && { opacity: 0.5 }]}
                  onPress={handleSave}
                  disabled={!fName.trim() || saving}
                >
                  {saving
                    ? <ActivityIndicator size="small" color="#FFF" />
                    : <Text style={styles.saveText}>{formMode === 'add' ? 'Tambah Outlet' : 'Simpan Perubahan'}</Text>
                  }
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ── PIC Picker Modal ── */}
        <PicPickerModal
          visible={picPickerVisible}
          employees={employees}
          selectedId={fPicId}
          onSelect={(emp) => {
            if (emp) {
              setFPicId(emp.id);
              setFPicName(emp.name);
            } else {
              setFPicId(null);
              setFPicName('');
            }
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

  header: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: '900', color: BRAND, letterSpacing: -0.5 },
  headerSub: { fontSize: 11, fontWeight: '600', color: '#8A7A71', marginTop: 1 },
  headerIconBtn: { width: 38, height: 38, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#F4EAE1' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fff', paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1.2, borderBottomColor: '#F4EAE1',
  },
  searchInput: { flex: 1, fontSize: 13, color: '#2A1C15', fontWeight: '600' },

  scroll: { paddingHorizontal: 16, paddingTop: 16 },

  // Summary
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  summaryCard: {
    flex: 1, borderRadius: 12, padding: 12, alignItems: 'center',
    borderWidth: 1.2, gap: 4,
    shadowColor: '#2A1C15', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.02, shadowRadius: 6, elevation: 1,
  },
  summaryVal: { fontSize: 20, fontWeight: '900' },
  summaryLbl: { fontSize: 9, fontWeight: '800', color: '#8A7A71', textTransform: 'uppercase', letterSpacing: 0.3 },

  // Branch Card
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 14,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 12,
    elevation: 1,
    overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  cardIconWrap: { width: 46, height: 46, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  cardMeta: { flex: 1 },
  cardName: { fontSize: 15, fontWeight: '900', color: '#2A1C15' },

  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, borderWidth: 1,
  },
  badgeText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.3 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },

  actionBtn: {
    width: 34, height: 34, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#F4EAE1',
  },

  cardInfo: { paddingHorizontal: 14, paddingBottom: 10, gap: 4 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { fontSize: 11.5, color: '#64748B', fontWeight: '600', flex: 1 },

  cardFooter: {
    flexDirection: 'row', justifyContent: 'flex-end',
    paddingHorizontal: 14, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: '#F8FAFC',
    backgroundColor: '#FDFCFB',
  },
  detailBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEF0ED', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: '#FCDAD0',
  },
  detailBtnText: { fontSize: 12, fontWeight: '900', color: BRAND },

  // Empty
  emptyWrap: { alignItems: 'center', paddingVertical: 52, gap: 10 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#5C4A41' },
  emptySub: { fontSize: 12, color: '#A39081', fontWeight: '600', textAlign: 'center' },

  // FAB
  fab: {
    position: 'absolute', right: 20, bottom: 28,
    width: 56, height: 56, borderRadius: 14,
    backgroundColor: BRAND,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: BRAND, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 4,
  },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    padding: 22, paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  modalHandle: { width: 38, height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#2A1C15', marginBottom: 16 },

  fieldLabel: { fontSize: 11, fontWeight: '800', color: '#5C4A41', marginBottom: 6, marginTop: 12 },
  fieldInput: {
    borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10,
    paddingHorizontal: 14, height: 44, fontSize: 14, color: '#2A1C15',
    backgroundColor: '#FDFCFB', fontWeight: '600',
  },

  toggleRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1.2, borderColor: '#F4EAE1',
    paddingHorizontal: 14, paddingVertical: 12, marginTop: 12, gap: 12,
  },
  toggleLabel: { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  toggleSub: { fontSize: 10, color: '#8A7A71', fontWeight: '600', marginTop: 1 },

  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  cancelBtn: { flex: 1, borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  cancelText: { fontSize: 14, fontWeight: '800', color: '#8A7A71' },
  saveBtn: { flex: 2, backgroundColor: BRAND, borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' },
});
