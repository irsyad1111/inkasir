import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator, TextInput, Image,
  StatusBar as RNStatusBar, Modal, FlatList, Share, Alert
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

type Branch = { id: number; name: string };
type Table = {
  id: number;
  name: string;
  qrcode_token: string;
  status: string; // available, occupied, reserved
  branch_id?: number | null;
  branch?: { id: number; name: string } | null;
};

const BRAND = '#f06209';
const BG = '#F7F3F0';

const STATUS_CONFIG: Record<string, { color: string; bg: string; border: string; label: string; icon: string }> = {
  available: { color: '#166534', bg: '#f0fdf4', border: '#86efac', label: 'Kosong', icon: 'check-circle' },
  occupied:  { color: '#9a3412', bg: '#fff7ed', border: '#fdba74', label: 'Terisi', icon: 'account-group' },
  reserved:  { color: '#1e3a8a', bg: '#eff6ff', border: '#93c5fd', label: 'Dipesan', icon: 'clock-outline' },
};

export default function RestaurantTablesScreen() {
  const [tables, setTables] = useState<Table[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusLoadingId, setStatusLoadingId] = useState<number | null>(null);

  // Form states
  const [formVisible, setFormVisible] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [tableName, setTableName] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [tableStatus, setTableStatus] = useState('available');

  // QR Modal States
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);

  const fetchTables = useCallback(async () => {
    try {
      const res = await api.get('/admin/restaurant-tables');
      if (res.data && res.data.data) {
        setTables(res.data.data);
      }
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal memuat daftar meja.');
    }
  }, []);

  const fetchBranches = useCallback(async () => {
    try {
      const res = await api.get('/admin/branches/all');
      if (res.data) setBranches(res.data);
    } catch (err: any) {
      console.log('Fetch branches error:', err);
    }
  }, []);

  const initData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchTables(), fetchBranches()]);
    setLoading(false);
  }, [fetchTables, fetchBranches]);

  useEffect(() => { initData(); }, [initData]);

  const handleOpenAdd = () => {
    setEditId(null);
    setTableName('');
    setSelectedBranchId(branches[0]?.id || null);
    setTableStatus('available');
    setFormVisible(true);
  };

  const handleOpenEdit = (table: Table) => {
    setEditId(table.id);
    setTableName(table.name);
    setSelectedBranchId(table.branch_id || null);
    setTableStatus(table.status);
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!tableName.trim()) {
      showAlert('Peringatan', 'Nama meja tidak boleh kosong.');
      return;
    }
    setSaving(true);
    try {
      const payload = { name: tableName, branch_id: selectedBranchId, status: tableStatus };
      if (editId) {
        await api.put(`/admin/restaurant-tables/${editId}`, payload);
        showAlert('Sukses', 'Meja berhasil diperbarui.');
      } else {
        await api.post('/admin/restaurant-tables', payload);
        showAlert('Sukses', 'Meja berhasil ditambahkan.');
      }
      setFormVisible(false);
      fetchTables();
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal menyimpan data meja.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number) => {
    Alert.alert(
      'Hapus Meja?',
      'Meja beserta token QR-nya akan dihapus permanen.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/restaurant-tables/${id}`);
              showAlert('Sukses', 'Meja berhasil dihapus.');
              fetchTables();
            } catch (err: any) {
              showAlert('Gagal', err.response?.data?.message || 'Gagal menghapus meja.');
            }
          }
        }
      ]
    );
  };

  // Quick status change — no full edit needed
  const handleQuickStatus = async (table: Table, newStatus: string) => {
    const cfg = STATUS_CONFIG[newStatus];
    const confirmMsg = newStatus === 'available'
      ? `Kosongkan ${table.name}? (Tamu sudah selesai & pergi?)`
      : `Tandai ${table.name} sebagai "${cfg?.label}"?`;

    Alert.alert(
      'Ubah Status Meja',
      confirmMsg,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Ubah',
          onPress: async () => {
            setStatusLoadingId(table.id);
            try {
              await api.patch(`/admin/restaurant-tables/${table.id}/status`, { status: newStatus });
              // Instant local update without full reload
              setTables(prev => prev.map(t => t.id === table.id ? { ...t, status: newStatus } : t));
            } catch (err: any) {
              showAlert('Gagal', err.response?.data?.message || 'Gagal mengubah status meja.');
            } finally {
              setStatusLoadingId(null);
            }
          }
        }
      ]
    );
  };

  const shareTableQr = async (table: Table) => {
    const url = `https://inkasir.com/order/${table.qrcode_token}`;
    try {
      await Share.share({ message: `Pesan makanan online di ${table.name}: ${url}`, url });
    } catch (err) { /* ignore */ }
  };

  const viewQrCode = (table: Table) => {
    setSelectedTable(table);
    setQrModalVisible(true);
  };

  const totalAvailable = tables.filter(t => t.status === 'available').length;
  const totalOccupied  = tables.filter(t => t.status === 'occupied').length;
  const totalReserved  = tables.filter(t => t.status === 'reserved').length;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 8, padding: 4 }}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.brandName}>Meja & QR Code</Text>
        </View>
        <TouchableOpacity onPress={initData} style={{ padding: 6 }}>
          <MaterialCommunityIcons name="refresh" size={22} color={BRAND} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadingText}>Memuat data meja...</Text>
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 100 }}>
          
          {/* Stats Summary */}
          <View style={styles.statsRow}>
            {[
              { label: 'Total', value: tables.length, color: '#6366f1', bg: '#eef2ff', border: '#c7d2fe' },
              { label: 'Kosong', value: totalAvailable, ...STATUS_CONFIG.available },
              { label: 'Terisi', value: totalOccupied,  ...STATUS_CONFIG.occupied },
              { label: 'Dipesan', value: totalReserved, ...STATUS_CONFIG.reserved },
            ].map((s, i) => (
              <View key={i} style={[styles.statCard, { backgroundColor: s.bg, borderColor: s.border }]}>
                <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
                <Text style={[styles.statLabel, { color: s.color }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          {tables.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="table-chair" size={80} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Belum Ada Meja</Text>
              <Text style={styles.emptySub}>Buat meja makan per cabang untuk menghasilkan QR Code pemesanan mandiri.</Text>
            </View>
          ) : (
            tables.map((table) => {
              const cfg = STATUS_CONFIG[table.status] || STATUS_CONFIG.available;
              const isLoading = statusLoadingId === table.id;
              const orderUrl = `https://inkasir.com/order/${table.qrcode_token}`;

              return (
                <View key={table.id} style={[styles.card, { borderLeftColor: cfg.color, borderLeftWidth: 4 }]}>
                  {/* Table Header */}
                  <View style={styles.cardHeader}>
                    <View style={styles.tableNameRow}>
                      <View style={[styles.tableCircle, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
                        <Text style={[styles.tableCircleText, { color: cfg.color }]}>
                          {table.name.length <= 3 ? table.name : table.name.charAt(0)}
                        </Text>
                      </View>
                      <View>
                        <Text style={styles.tableName}>Meja {table.name}</Text>
                        <Text style={styles.branchName}>
                          {table.branch?.name || 'Pusat'}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.badge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
                      <MaterialCommunityIcons name={cfg.icon as any} size={12} color={cfg.color} />
                      <Text style={[styles.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
                    </View>
                  </View>

                  {/* Quick Status Action Buttons */}
                  <View style={styles.quickStatusRow}>
                    <Text style={styles.quickStatusLabel}>Ubah Status:</Text>
                    <View style={styles.quickStatusBtns}>
                      {table.status !== 'available' && (
                        <TouchableOpacity
                          style={[styles.quickBtn, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]}
                          onPress={() => handleQuickStatus(table, 'available')}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <ActivityIndicator size={10} color="#166534" />
                          ) : (
                            <MaterialCommunityIcons name="check-circle-outline" size={14} color="#166534" />
                          )}
                          <Text style={[styles.quickBtnText, { color: '#166534' }]}>Kosongkan</Text>
                        </TouchableOpacity>
                      )}
                      {table.status !== 'occupied' && (
                        <TouchableOpacity
                          style={[styles.quickBtn, { backgroundColor: '#fff7ed', borderColor: '#fdba74' }]}
                          onPress={() => handleQuickStatus(table, 'occupied')}
                          disabled={isLoading}
                        >
                          <MaterialCommunityIcons name="account-group-outline" size={14} color="#9a3412" />
                          <Text style={[styles.quickBtnText, { color: '#9a3412' }]}>Isi Meja</Text>
                        </TouchableOpacity>
                      )}
                      {table.status !== 'reserved' && (
                        <TouchableOpacity
                          style={[styles.quickBtn, { backgroundColor: '#eff6ff', borderColor: '#93c5fd' }]}
                          onPress={() => handleQuickStatus(table, 'reserved')}
                          disabled={isLoading}
                        >
                          <MaterialCommunityIcons name="clock-outline" size={14} color="#1e3a8a" />
                          <Text style={[styles.quickBtnText, { color: '#1e3a8a' }]}>Pesan</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  <View style={styles.divider} />

                  {/* Secondary Actions */}
                  <View style={styles.cardActions}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => viewQrCode(table)}>
                      <MaterialCommunityIcons name="qrcode" size={17} color={BRAND} />
                      <Text style={styles.actionText}>QR Code</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity style={styles.actionBtn} onPress={() => shareTableQr(table)}>
                      <MaterialCommunityIcons name="share-variant" size={17} color="#64748B" />
                      <Text style={[styles.actionText, { color: '#64748B' }]}>Bagikan</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenEdit(table)}>
                      <MaterialCommunityIcons name="pencil-outline" size={17} color="#3B82F6" />
                      <Text style={[styles.actionText, { color: '#3B82F6' }]}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(table.id)}>
                      <MaterialCommunityIcons name="trash-can-outline" size={17} color="#EF4444" />
                      <Text style={[styles.actionText, { color: '#EF4444' }]}>Hapus</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={handleOpenAdd} activeOpacity={0.85}>
        <MaterialCommunityIcons name="plus" size={28} color="#fff" />
      </TouchableOpacity>

      {/* FORM MODAL */}
      <Modal visible={formVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editId ? 'Edit Data Meja' : 'Tambah Meja Baru'}</Text>
              <TouchableOpacity onPress={() => setFormVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Nama / Nomor Meja</Text>
              <TextInput
                style={styles.input}
                value={tableName}
                onChangeText={setTableName}
                placeholder="Contoh: Meja 05, VIP-A"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Cabang Outlet</Text>
              <View style={styles.pickerContainer}>
                <FlatList
                  data={branches}
                  keyExtractor={(item) => item.id.toString()}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[styles.pickerItem, selectedBranchId === item.id && styles.pickerItemActive]}
                      onPress={() => setSelectedBranchId(item.id)}
                    >
                      <Text style={[styles.pickerText, selectedBranchId === item.id && styles.pickerTextActive]}>
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  )}
                />
              </View>
            </View>

            {editId && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Status Meja</Text>
                <View style={styles.statusGroup}>
                  {Object.entries(STATUS_CONFIG).map(([st, cfg]) => (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.statusBtn,
                        tableStatus === st && { backgroundColor: cfg.bg, borderColor: cfg.color }
                      ]}
                      onPress={() => setTableStatus(st)}
                    >
                      <MaterialCommunityIcons name={cfg.icon as any} size={14} color={tableStatus === st ? cfg.color : '#64748B'} />
                      <Text style={[styles.statusBtnText, tableStatus === st && { color: cfg.color, fontWeight: '800' }]}>
                        {cfg.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Simpan Data</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* QR CODE VIEW MODAL */}
      <Modal visible={qrModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.qrModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>QR Code {selectedTable?.name}</Text>
              <TouchableOpacity onPress={() => setQrModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {selectedTable && (
              <View style={styles.qrContainer}>
                <Image
                  source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(`https://inkasir.com/order/${selectedTable.qrcode_token}`)}` }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
                <Text style={styles.qrSub}>Pelanggan scan QR ini untuk langsung memesan dari meja.</Text>
                
                <TouchableOpacity
                  style={styles.shareFullBtn}
                  onPress={() => selectedTable && shareTableQr(selectedTable)}
                >
                  <MaterialCommunityIcons name="share" size={20} color="#fff" />
                  <Text style={styles.shareFullText}>Bagikan URL Pemesanan</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { fontSize: 20, fontWeight: '900', color: BRAND, letterSpacing: -0.5 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  loadingText: { fontSize: 13, color: '#64748B', marginTop: 10, fontWeight: '500' },
  scroll: { flex: 1, padding: 16 },

  // Stats
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statCard: {
    flex: 1, borderRadius: 12, padding: 10, alignItems: 'center',
    borderWidth: 1.2,
  },
  statValue: { fontSize: 22, fontWeight: '900', lineHeight: 26 },
  statLabel: { fontSize: 10, fontWeight: '700', marginTop: 1 },

  // Cards
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#334155', marginTop: 16 },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 8, lineHeight: 18 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  tableNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tableCircle: {
    width: 44, height: 44, borderRadius: 12, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  tableCircleText: { fontSize: 15, fontWeight: '900' },
  tableName: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
  branchName: { fontSize: 11, color: '#64748B', marginTop: 1 },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: '800' },

  // Quick Status
  quickStatusRow: { marginBottom: 12 },
  quickStatusLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  quickStatusBtns: { flexDirection: 'row', gap: 6 },
  quickBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, borderWidth: 1,
  },
  quickBtnText: { fontSize: 11, fontWeight: '700' },

  divider: { height: 1, backgroundColor: '#F1F5F9', marginBottom: 12 },
  cardActions: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', padding: 4, gap: 3 },
  actionText: { fontSize: 11, fontWeight: '700', color: BRAND },

  fab: {
    position: 'absolute', right: 20, bottom: 30,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center',
    shadowColor: BRAND, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 8, elevation: 5,
  },

  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 24, padding: 20, maxHeight: '85%' },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 12, marginBottom: 16,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  formGroup: { marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13, color: '#1E293B', backgroundColor: '#F8FAFC',
  },
  pickerContainer: { flexDirection: 'row', marginTop: 4 },
  pickerItem: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10,
    backgroundColor: '#F1F5F9', marginRight: 8, borderWidth: 1, borderColor: 'transparent',
  },
  pickerItemActive: { backgroundColor: BRAND + '10', borderColor: BRAND },
  pickerText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  pickerTextActive: { color: BRAND, fontWeight: '800' },
  statusGroup: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  statusBtn: {
    flex: 1, paddingVertical: 10, borderWidth: 1, borderColor: '#CBD5E1',
    borderRadius: 10, alignItems: 'center', gap: 3,
  },
  statusBtnText: { fontSize: 11, color: '#64748B' },
  saveBtn: {
    backgroundColor: BRAND, borderRadius: 12, paddingVertical: 13,
    alignItems: 'center', justifyContent: 'center', marginTop: 12,
  },
  saveBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },

  // QR Modal
  qrModalContent: { backgroundColor: '#fff', borderRadius: 24, padding: 20, alignItems: 'center' },
  qrContainer: { alignItems: 'center', width: '100%' },
  qrImage: { width: 200, height: 200, marginVertical: 16 },
  qrSub: {
    fontSize: 12, color: '#64748B', textAlign: 'center',
    lineHeight: 18, paddingHorizontal: 16, marginBottom: 20,
  },
  shareFullBtn: {
    flexDirection: 'row', backgroundColor: BRAND, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 20,
    alignItems: 'center', justifyContent: 'center', width: '100%',
  },
  shareFullText: { color: '#fff', fontSize: 13, fontWeight: '800', marginLeft: 8 },
});
