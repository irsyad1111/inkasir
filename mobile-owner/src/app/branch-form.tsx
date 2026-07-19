import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Platform, ActivityIndicator, TextInput,
  StatusBar as RNStatusBar, Modal, Switch
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND = '#f06209';
const BG = '#F7F7F7';

type Employee = { id: number; name: string; position?: string; nik?: string; phone?: string };

// ─── PIC Picker Modal ─────────────────────────────────────
function PicPickerModal({
  visible,
  employees,
  selectedId,
  onSelect,
  onClose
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

export default function BranchFormScreen() {
  const params = useLocalSearchParams();
  const id = params.id as string | undefined;

  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [picPickerVisible, setPicPickerVisible] = useState(false);

  // Form states
  const [fName, setFName] = useState('');
  const [fCode, setFCode] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fCity, setFCity] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fIsMain, setFIsMain] = useState(false);
  const [fIsActive, setFIsActive] = useState(true);
  const [fPicId, setFPicId] = useState<number | null>(null);
  const [fPicName, setFPicName] = useState('');

  const fetchEmployees = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/employees', { params: { per_page: 1000 } });
      setEmployees(data?.data || []);
    } catch {
      setEmployees([]);
    }
  }, []);

  const initializedRef = React.useRef(false);

  useEffect(() => {
    fetchEmployees();
    if (id && !initializedRef.current) {
      initializedRef.current = true;
      // Pre-fill form from route parameters
      setFName((params.name as string) || '');
      setFCode((params.code as string) || '');
      setFPhone((params.phone as string) || '');
      setFCity((params.city as string) || '');
      setFAddress((params.address as string) || '');
      setFIsMain(params.is_main === '1');
      setFIsActive(params.is_active === '1');
      setFPicId(params.pic_id ? Number(params.pic_id) : null);
      setFPicName((params.pic_name as string) || '');
    }
  }, [id, params, fetchEmployees]);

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
        pic_employee_id: fPicId || undefined
      };

      if (id) {
        await api.put(`/admin/branches/${id}`, payload);
        showAlert('Sukses', 'Cabang berhasil diperbarui.');
      } else {
        await api.post('/admin/branches', payload);
        showAlert('Sukses', 'Cabang baru berhasil ditambahkan.');
      }
      router.back();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Gagal menyimpan data cabang.';
      showAlert('Gagal', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7} style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {id ? 'Edit Cabang/Outlet' : 'Tambah Outlet Baru'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.fieldLabel}>Nama Cabang / Outlet *</Text>
          <TextInput
            style={styles.fieldInput}
            placeholder="e.g. InKasir Cabang Dago"
            placeholderTextColor="#A39081"
            value={fName}
            onChangeText={setFName}
          />

          <Text style={styles.fieldLabel}>Kode Cabang</Text>
          <TextInput
            style={styles.fieldInput}
            placeholder="e.g. CAB-DAGO (Opsional)"
            placeholderTextColor="#A39081"
            value={fCode}
            onChangeText={setFCode}
          />

          <Text style={styles.fieldLabel}>Nomor Telepon</Text>
          <TextInput
            style={styles.fieldInput}
            placeholder="e.g. 08123456789 (Opsional)"
            placeholderTextColor="#A39081"
            keyboardType="phone-pad"
            value={fPhone}
            onChangeText={setFPhone}
          />

          <Text style={styles.fieldLabel}>Kota / Wilayah</Text>
          <TextInput
            style={styles.fieldInput}
            placeholder="e.g. Bandung (Opsional)"
            placeholderTextColor="#A39081"
            value={fCity}
            onChangeText={setFCity}
          />

          <Text style={styles.fieldLabel}>Alamat Lengkap</Text>
          <TextInput
            style={[styles.fieldInput, { height: 80, paddingVertical: 10 }]}
            placeholder="e.g. Jl. Ir. H. Juanda No. 123"
            placeholderTextColor="#A39081"
            multiline
            numberOfLines={3}
            value={fAddress}
            onChangeText={setFAddress}
          />

          <Text style={styles.fieldLabel}>Penanggung Jawab (PIC)</Text>
          <TouchableOpacity
            style={[styles.fieldInput, { justifyContent: 'center' }]}
            onPress={() => setPicPickerVisible(true)}
            activeOpacity={0.8}
          >
            <Text style={{ color: fPicName ? '#2A1C15' : '#A39081', fontWeight: '600', fontSize: 14 }}>
              {fPicName || 'Pilih karyawan PIC'}
            </Text>
          </TouchableOpacity>

          {/* Toggle Main Outlet */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Jadikan Outlet Pusat</Text>
              <Text style={styles.toggleSub}>Hanya boleh ada 1 outlet pusat dalam sistem.</Text>
            </View>
            <Switch
              value={fIsMain}
              onValueChange={setFIsMain}
              trackColor={{ false: '#E2E8F0', true: BRAND + '80' }}
              thumbColor={fIsMain ? BRAND : '#F1F5F9'}
            />
          </View>

          {/* Toggle Active Status */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Status Outlet</Text>
              <Text style={styles.toggleSub}>Outlet nonaktif tidak bisa melayani penjualan POS.</Text>
            </View>
            <Switch
              value={fIsActive}
              onValueChange={setFIsActive}
              trackColor={{ false: '#E2E8F0', true: BRAND + '80' }}
              thumbColor={fIsActive ? BRAND : '#F1F5F9'}
            />
          </View>

          {/* Actions */}
          <View style={styles.formActions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
              <Text style={styles.cancelText}>Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, (!fName.trim() || saving) && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={!fName.trim() || saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.saveText}>{id ? 'Simpan' : 'Tambah Outlet'}</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* PIC Picker Modal */}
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

const picStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  handle: { width: 38, height: 4, backgroundColor: '#E2E8F0', borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 16, fontWeight: '900', color: '#2A1C15', marginBottom: 14 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F8FAFC', borderRadius: 10, borderWidth: 1.2, borderColor: '#E5E7EB', paddingHorizontal: 12, height: 42, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 13, color: '#2A1C15', fontWeight: '600' },
  empRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 10, marginBottom: 2 },
  empRowActive: { backgroundColor: '#FEF0ED' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF5EB', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 12, fontWeight: '900', color: BRAND },
  empName: { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  empPos: { fontSize: 11, color: '#8A7A71', fontWeight: '600', marginTop: 1 }
});

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1.2,
    borderBottomColor: '#E5E7EB'
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    textAlign: 'center'
  },
  scroll: { padding: 20, paddingBottom: 40 },
  fieldLabel: { fontSize: 11, fontWeight: '800', color: '#5C4A41', marginBottom: 6, marginTop: 12, textTransform: 'uppercase' },
  fieldInput: {
    borderWidth: 1.2, borderColor: '#E5E7EB', borderRadius: 10,
    paddingHorizontal: 14, height: 44, fontSize: 14, color: '#2A1C15',
    backgroundColor: '#FFFFFF', fontWeight: '600'
  },
  toggleRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.2, borderColor: '#E5E7EB',
    paddingHorizontal: 14, paddingVertical: 12, marginTop: 16, gap: 12
  },
  toggleLabel: { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  toggleSub: { fontSize: 10, color: '#8A7A71', fontWeight: '600', marginTop: 1 },
  formActions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  cancelBtn: { flex: 1, borderWidth: 1.2, borderColor: '#E5E7EB', borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: '#FFFFFF' },
  cancelText: { fontSize: 14, fontWeight: '800', color: '#8A7A71' },
  saveBtn: { flex: 2, backgroundColor: BRAND, borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 14, fontWeight: '900', color: '#FFFFFF' }
});
