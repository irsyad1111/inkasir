import { showAlert } from '../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  TextInput,
  ActivityIndicator,
  StatusBar as RNStatusBar,
  KeyboardAvoidingView
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { router } from 'expo-router';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const PRIMARY_PRESETS = ['#f06209', '#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#0f172a'];
const HEADER_PRESETS = ['#0f172a', '#2A1C15', '#475569', '#f06209', '#1e293b', '#111827'];

export default function QrOrderSettingsScreen() {
  const { user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingSettings, setExistingSettings] = useState<any>({});

  // F&B settings states
  const [fnbOrderTypeEnabled, setFnbOrderTypeEnabled] = useState(true);
  const [fnbTableEnabled, setFnbTableEnabled] = useState(true);
  const [fnbTableCount, setFnbTableCount] = useState(10);
  const [fnbServiceCharge, setFnbServiceCharge] = useState(0);
  const [selfOrderPrimaryColor, setSelfOrderPrimaryColor] = useState('#f06209');
  const [selfOrderHeaderColor, setSelfOrderHeaderColor] = useState('#0f172a');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/store-settings');
      const s = data.settings || {};
      setExistingSettings(s);
      
      setFnbOrderTypeEnabled(s.fnb_order_type_enabled !== false);
      setFnbTableEnabled(s.fnb_table_enabled !== false);
      setFnbTableCount(Number(s.fnb_table_count || 10));
      setFnbServiceCharge(Number(s.fnb_service_charge || 0));
      setSelfOrderPrimaryColor(s.self_order_primary_color || '#f06209');
      setSelfOrderHeaderColor(s.self_order_header_color || '#0f172a');
    } catch (err) {
      console.log('Failed fetching store settings in mobile qr-order settings:', err);
      showAlert('Gagal', 'Gagal memuat pengaturan QR Order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        settings: {
          ...existingSettings,
          fnb_order_type_enabled: fnbOrderTypeEnabled,
          fnb_table_enabled: fnbTableEnabled,
          fnb_table_count: fnbTableCount,
          fnb_service_charge: fnbServiceCharge,
          self_order_primary_color: selfOrderPrimaryColor,
          self_order_header_color: selfOrderHeaderColor,
        }
      };
      await api.put('/admin/store-settings', payload);
      showAlert('Sukses', 'Pengaturan QR Order berhasil disimpan!');
      router.back();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: BG, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={{ marginTop: 12, fontSize: 13, color: '#A39081', fontWeight: '600' }}>Memuat Pengaturan...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="dark" />

      {/* Header bar */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 8, padding: 4 }}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.brandName}>Pengaturan QR Order</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          
          {/* Guide Card */}
          <View style={styles.guideCard}>
            <Text style={styles.guideTitle}>🍽️ Panduan Setup Cepat</Text>
            <Text style={styles.guideDesc}>Ikuti langkah berikut untuk mengaktifkan order meja mandiri:</Text>
            
            <View style={styles.guideSteps}>
              <View style={styles.stepRow}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#10B981" style={{ marginRight: 6 }} />
                <Text style={styles.stepText}>Langkah 1: Aktifkan Fitur QR Order di bawah ini lalu Simpan.</Text>
              </View>
              <View style={styles.stepRow}>
                <MaterialCommunityIcons name="circle-outline" size={16} color="#EA580C" style={{ marginRight: 6 }} />
                <Text style={styles.stepText}>Langkah 2: Daftarkan nomor meja & cetak stiker QR Code meja.</Text>
              </View>
              <View style={styles.stepRow}>
                <MaterialCommunityIcons name="circle-outline" size={16} color="#EA580C" style={{ marginRight: 6 }} />
                <Text style={styles.stepText}>Langkah 3: Kelola makanan & minuman di menu Kelola Produk.</Text>
              </View>
            </View>
          </View>

          {/* Section: Operasional Resto */}
          <Text style={styles.sectionDivider}>KONFIGURASI OPERASIONAL</Text>

          {/* Toggle Dine In / Takeaway */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Dine In / Takeaway</Text>
              <Text style={styles.toggleSub}>Kasir wajib memilih jenis pesanan sebelum checkout.</Text>
            </View>
            <TouchableOpacity 
              onPress={() => setFnbOrderTypeEnabled(!fnbOrderTypeEnabled)}
              activeOpacity={0.8}
              style={[styles.toggleBtn, { backgroundColor: fnbOrderTypeEnabled ? BRAND : '#E2E8F0' }]}
            >
              <View style={[styles.toggleCircle, { transform: [{ translateX: fnbOrderTypeEnabled ? 18 : 2 }] }]} />
            </TouchableOpacity>
          </View>

          {/* Toggle Sistem Meja */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Sistem Meja</Text>
              <Text style={styles.toggleSub}>Kasir bisa memilih atau memasukkan nomor meja.</Text>
            </View>
            <TouchableOpacity 
              onPress={() => setFnbTableEnabled(!fnbTableEnabled)}
              activeOpacity={0.8}
              style={[styles.toggleBtn, { backgroundColor: fnbTableEnabled ? BRAND : '#E2E8F0' }]}
            >
              <View style={[styles.toggleCircle, { transform: [{ translateX: fnbTableEnabled ? 18 : 2 }] }]} />
            </TouchableOpacity>
          </View>

          {/* Table Count (Visible only if fnbTableEnabled) */}
          {fnbTableEnabled && (
            <View style={{ marginBottom: 14 }}>
              <Text style={styles.inputLabel}>Jumlah Meja</Text>
              <TextInput
                style={styles.textInput}
                value={String(fnbTableCount)}
                onChangeText={(val) => setFnbTableCount(Number(val.replace(/[^0-9]/g, '')) || 0)}
                placeholder="Tentukan jumlah meja..."
                placeholderTextColor="#A39081"
                keyboardType="number-pad"
              />
            </View>
          )}

          {/* Service Charge */}
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.inputLabel}>Biaya Layanan / Service Charge (%)</Text>
            <TextInput
              style={styles.textInput}
              value={String(fnbServiceCharge)}
              onChangeText={(val) => setFnbServiceCharge(Number(val.replace(/[^0-9]/g, '')) || 0)}
              placeholder="Contoh: 5 untuk 5%..."
              placeholderTextColor="#A39081"
              keyboardType="number-pad"
            />
          </View>

          {/* Section: Kustomisasi Warna QR */}
          <Text style={styles.sectionDivider}>KUSTOMISASI QR & LAYANAN</Text>

          {/* Warna Tema */}
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.inputLabel}>Warna Tema QR Order ({selfOrderPrimaryColor})</Text>
            <View style={styles.presetsRow}>
              {PRIMARY_PRESETS.map((color) => (
                <TouchableOpacity
                  key={color}
                  onPress={() => setSelfOrderPrimaryColor(color)}
                  style={[
                    styles.colorPresetCircle,
                    { backgroundColor: color },
                    selfOrderPrimaryColor === color && styles.colorPresetCircleSelected
                  ]}
                />
              ))}
            </View>
            <TextInput
              style={[styles.textInput, { marginTop: 8 }]}
              value={selfOrderPrimaryColor}
              onChangeText={setSelfOrderPrimaryColor}
              placeholder="Ketik kode hex, contoh: #f06209"
              placeholderTextColor="#A39081"
              autoCapitalize="none"
            />
          </View>

          {/* Warna Header */}
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.inputLabel}>Warna Header QR Order ({selfOrderHeaderColor})</Text>
            <View style={styles.presetsRow}>
              {HEADER_PRESETS.map((color) => (
                <TouchableOpacity
                  key={color}
                  onPress={() => setSelfOrderHeaderColor(color)}
                  style={[
                    styles.colorPresetCircle,
                    { backgroundColor: color },
                    selfOrderHeaderColor === color && styles.colorPresetCircleSelected
                  ]}
                />
              ))}
            </View>
            <TextInput
              style={[styles.textInput, { marginTop: 8 }]}
              value={selfOrderHeaderColor}
              onChangeText={setSelfOrderHeaderColor}
              placeholder="Ketik kode hex, contoh: #0f172a"
              placeholderTextColor="#A39081"
              autoCapitalize="none"
            />
          </View>

          {/* Action Buttons */}
          <View style={styles.btnRow}>
            <TouchableOpacity 
              style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 1.2 }]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.modalActionText}>Simpan Pengaturan</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalActionBtn, { backgroundColor: '#FFF7ED', borderWidth: 1.2, borderColor: '#FED7AA', flex: 1 }]}
              onPress={() => router.back()}
            >
              <Text style={[styles.modalActionText, { color: BRAND }]}>Batal</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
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
  guideCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#FED7AA',
    padding: 14,
    marginBottom: 20
  },
  guideTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#C2410C',
    marginBottom: 4
  },
  guideDesc: {
    fontSize: 11,
    color: '#7C2D12',
    fontWeight: '500',
    marginBottom: 10
  },
  guideSteps: {
    gap: 6
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start'
  },
  stepText: {
    fontSize: 10,
    color: '#5C4A41',
    fontWeight: '600',
    flex: 1
  },
  sectionDivider: {
    fontSize: 10,
    fontWeight: '800',
    color: '#8A7A71',
    letterSpacing: 1,
    marginTop: 10,
    marginBottom: 12
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 12,
    marginBottom: 14
  },
  toggleTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 2
  },
  toggleSub: {
    fontSize: 10,
    color: '#A39081',
    fontWeight: '500'
  },
  toggleBtn: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center'
  },
  toggleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff'
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 4,
    paddingHorizontal: 2
  },
  textInput: {
    height: 44,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#2A1C15',
    marginBottom: 14,
    fontWeight: '600'
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 4,
    paddingVertical: 4
  },
  colorPresetCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  colorPresetCircleSelected: {
    borderWidth: 3,
    borderColor: BRAND
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    marginBottom: 10
  },
  modalActionBtn: {
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  modalActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff'
  }
});
