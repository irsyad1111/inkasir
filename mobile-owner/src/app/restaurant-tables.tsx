import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator, TextInput, Image,
  StatusBar as RNStatusBar, Modal, FlatList, Share
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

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
const BG = '#F7F7F7';

export default function RestaurantTablesScreen() {
  const [tables, setTables] = useState<Table[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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
      console.log('Fetch tables error:', err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal memuat daftar meja.');
    }
  }, []);

  const fetchBranches = useCallback(async () => {
    try {
      const res = await api.get('/admin/branches/all');
      if (res.data) {
        setBranches(res.data);
      }
    } catch (err: any) {
      console.log('Fetch branches error:', err);
    }
  }, []);

  const initData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchTables(), fetchBranches()]);
    setLoading(false);
  }, [fetchTables, fetchBranches]);

  useEffect(() => {
    initData();
  }, [initData]);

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
      const payload = {
        name: tableName,
        branch_id: selectedBranchId,
        status: tableStatus
      };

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
      console.log('Save table error:', err);
      showAlert('Gagal', err.response?.data?.message || 'Gagal menyimpan data meja.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/restaurant-tables/${id}`);
      showAlert('Sukses', 'Meja berhasil dihapus.');
      fetchTables();
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal menghapus meja.');
    }
  };

  const shareTableQr = async (table: Table) => {
    const url = `https://inkasir.com/order/${table.qrcode_token}`;
    try {
      await Share.share({
        message: `Pesan makanan online langsung di ${table.name} lewat link ini: ${url}`,
        url: url
      });
    } catch (err) {
      console.log('Share error:', err);
    }
  };

  const viewQrCode = (table: Table) => {
    setSelectedTable(table);
    setQrModalVisible(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'occupied': return '#EF4444'; // Red
      case 'reserved': return '#F59E0B'; // Orange/Yellow
      default: return '#10B981'; // Green
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'occupied': return 'Terisi';
      case 'reserved': return 'Dipesan';
      default: return 'Kosong';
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
          <Text style={styles.brandName}>Meja & QR Code</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadingText}>Memuat data meja...</Text>
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 100 }}>
          {tables.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="table-chair" size={80} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Belum Ada Meja</Text>
              <Text style={styles.emptySub}>Buat meja makan per cabang untuk menghasilkan QR Code pemesanan mandiri.</Text>
            </View>
          ) : (
            tables.map((table) => {
              const orderUrl = `https://inkasir.com/order/${table.qrcode_token}`;
              const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(orderUrl)}`;

              return (
                <View key={table.id} style={styles.card}>
                  <View style={styles.cardInfo}>
                    <View style={styles.cardHeader}>
                      <Text style={styles.tableName}>{table.name}</Text>
                      <View style={[styles.badge, { backgroundColor: getStatusColor(table.status) + '15' }]}>
                        <View style={[styles.badgeDot, { backgroundColor: getStatusColor(table.status) }]} />
                        <Text style={[styles.badgeText, { color: getStatusColor(table.status) }]}>
                          {getStatusLabel(table.status)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.branchName}>
                      <MaterialCommunityIcons name="storefront" size={14} color="#64748B" /> {table.branch?.name || 'Pusat'}
                    </Text>
                    <Text style={styles.tokenText} numberOfLines={1}>
                      Token: {table.qrcode_token}
                    </Text>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.cardActions}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => viewQrCode(table)}>
                      <MaterialCommunityIcons name="qrcode" size={18} color={BRAND} />
                      <Text style={styles.actionText}>Tampilkan QR</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity style={styles.actionBtn} onPress={() => shareTableQr(table)}>
                      <MaterialCommunityIcons name="share-variant" size={18} color="#64748B" />
                      <Text style={[styles.actionText, { color: '#64748B' }]}>Bagikan Link</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleOpenEdit(table)}>
                      <MaterialCommunityIcons name="pencil-outline" size={18} color="#3B82F6" />
                      <Text style={[styles.actionText, { color: '#3B82F6' }]}>Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionBtn} onPress={() => handleDelete(table.id)}>
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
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
                placeholder="Contoh: Meja 05"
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
                      style={[
                        styles.pickerItem,
                        selectedBranchId === item.id && styles.pickerItemActive
                      ]}
                      onPress={() => setSelectedBranchId(item.id)}
                    >
                      <Text style={[
                        styles.pickerText,
                        selectedBranchId === item.id && styles.pickerTextActive
                      ]}>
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
                  {['available', 'occupied', 'reserved'].map((st) => (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.statusBtn,
                        tableStatus === st && { backgroundColor: getStatusColor(st) + '20', borderColor: getStatusColor(st) }
                      ]}
                      onPress={() => setTableStatus(st)}
                    >
                      <Text style={[
                        styles.statusBtnText,
                        tableStatus === st && { color: getStatusColor(st), fontWeight: 'bold' }
                      ]}>
                        {getStatusLabel(st)}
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
                <Text style={styles.qrSub}>Pelanggan dapat langsung memindai QR Code ini untuk memesan.</Text>
                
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
    paddingVertical: 80,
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
    borderRadius: 16,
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
  cardInfo: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  branchName: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  tokenText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 6,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
  },
  actionText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: BRAND,
    marginLeft: 4,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: BRAND,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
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
    fontSize: 16,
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
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13,
    color: '#1E293B',
    backgroundColor: '#F8FAFC',
  },
  pickerContainer: {
    flexDirection: 'row',
    marginTop: 4,
  },
  pickerItem: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pickerItemActive: {
    backgroundColor: BRAND + '10',
    borderColor: BRAND,
  },
  pickerText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  pickerTextActive: {
    color: BRAND,
    fontWeight: 'bold',
  },
  statusGroup: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statusBtn: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  statusBtnText: {
    fontSize: 11,
    color: '#64748B',
  },
  saveBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
  },
  qrModalContent: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
  },
  qrContainer: {
    alignItems: 'center',
    width: '100%',
  },
  qrImage: {
    width: 200,
    height: 200,
    marginVertical: 16,
  },
  qrSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  shareFullBtn: {
    flexDirection: 'row',
    backgroundColor: BRAND,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  shareFullText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold',
    marginLeft: 8,
  }
});
