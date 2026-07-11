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
  KeyboardAvoidingView,
  Image
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

const BRAND = '#f06209';
const BG = '#FDFCFB';

// ─── Full color palette (all hues × 3 shades) ───────────────────────────────
const ALL_COLORS = [
  // Reds
  '#fef2f2','#fca5a5','#ef4444','#dc2626','#991b1b',
  // Orange
  '#fff7ed','#fdba74','#f97316','#f06209','#c2410c',
  // Amber
  '#fffbeb','#fcd34d','#f59e0b','#d97706','#92400e',
  // Yellow
  '#fefce8','#fde047','#eab308','#ca8a04','#854d0e',
  // Lime
  '#f7fee7','#bef264','#84cc16','#65a30d','#3f6212',
  // Green
  '#f0fdf4','#86efac','#22c55e','#16a34a','#166534',
  // Emerald
  '#ecfdf5','#6ee7b7','#10b981','#059669','#065f46',
  // Teal
  '#f0fdfa','#5eead4','#14b8a6','#0d9488','#134e4a',
  // Cyan
  '#ecfeff','#67e8f9','#06b6d4','#0891b2','#155e75',
  // Sky
  '#f0f9ff','#7dd3fc','#0ea5e9','#0284c7','#0c4a6e',
  // Blue
  '#eff6ff','#93c5fd','#3b82f6','#2563eb','#1e3a8a',
  // Indigo
  '#eef2ff','#a5b4fc','#6366f1','#4338ca','#312e81',
  // Violet
  '#f5f3ff','#c4b5fd','#8b5cf6','#7c3aed','#4c1d95',
  // Purple
  '#faf5ff','#d8b4fe','#a855f7','#9333ea','#581c87',
  // Fuchsia
  '#fdf4ff','#f0abfc','#e879f9','#d946ef','#86198f',
  // Pink
  '#fdf2f8','#f9a8d4','#ec4899','#db2777','#831843',
  // Rose
  '#fff1f2','#fda4af','#f43f5e','#e11d48','#881337',
  // Slate
  '#f8fafc','#cbd5e1','#64748b','#475569','#0f172a',
  // Gray
  '#f9fafb','#d1d5db','#6b7280','#374151','#111827',
  // White & Black
  '#ffffff','#f4f4f4','#e5e7eb','#000000',
];

// ─── Reusable full color picker component ─────────────────────────────────────
function ColorPickerFull({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const isValidHex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(value);
  return (
    <View style={{ marginBottom: 18 }}>
      {/* Label + live preview */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <View style={{
          width: 32, height: 32, borderRadius: 8,
          backgroundColor: isValidHex ? value : '#ccc',
          borderWidth: 1.5, borderColor: '#e2e8f0',
        }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: '800', color: '#5C4A41' }}>{label}</Text>
          <Text style={{ fontSize: 10, color: '#A39081', fontWeight: '600', marginTop: 1 }}>{value}</Text>
        </View>
      </View>

      {/* Color grid */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 }}>
        {ALL_COLORS.map((color) => {
          const selected = value.toLowerCase() === color.toLowerCase();
          return (
            <TouchableOpacity
              key={color}
              onPress={() => onChange(color)}
              style={[
                {
                  width: 30, height: 30, borderRadius: 8,
                  backgroundColor: color,
                  borderWidth: selected ? 3 : 1,
                  borderColor: selected ? '#000' : '#E2E8F0',
                  alignItems: 'center', justifyContent: 'center',
                }
              ]}
            >
              {selected && (
                <MaterialCommunityIcons
                  name="check"
                  size={16}
                  color={color === '#ffffff' || color === '#f8fafc' || color === '#f9fafb' || color === '#fef2f2' || color === '#fff7ed' || color === '#fffbeb' || color === '#fefce8' || color === '#f7fee7' || color === '#f0fdf4' || color === '#ecfdf5' || color === '#f0fdfa' || color === '#ecfeff' || color === '#f0f9ff' || color === '#eff6ff' || color === '#eef2ff' || color === '#f5f3ff' || color === '#faf5ff' || color === '#fdf4ff' || color === '#fdf2f8' || color === '#fff1f2' || color === '#f4f4f4' || color === '#e5e7eb' ? '#000' : '#fff'}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Hex input */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 28, height: 28, borderRadius: 6, backgroundColor: isValidHex ? value : '#e2e8f0', borderWidth: 1, borderColor: '#e2e8f0' }} />
        <TextInput
          style={{
            flex: 1, height: 40,
            backgroundColor: '#FFFFFF',
            borderRadius: 8, borderWidth: 1.2, borderColor: isValidHex ? '#86efac' : '#fca5a5',
            paddingHorizontal: 12, fontSize: 13, color: '#2A1C15', fontWeight: '700',
          }}
          value={value}
          onChangeText={onChange}
          placeholder="#rrggbb"
          placeholderTextColor="#A39081"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>
      {!isValidHex && value.length > 0 && (
        <Text style={{ fontSize: 10, color: '#ef4444', fontWeight: '600', marginTop: 4 }}>Format hex tidak valid (contoh: #f06209)</Text>
      )}
    </View>
  );
}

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
  const [selfOrderPromoEnabled, setSelfOrderPromoEnabled] = useState(false);
  const [selfOrderPromoText, setSelfOrderPromoText] = useState('');
  const [selfOrderPromoImage, setSelfOrderPromoImage] = useState('');
  const [uploadingPromo, setUploadingPromo] = useState(false);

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
      setSelfOrderPromoEnabled(s.self_order_promo_enabled === true);
      setSelfOrderPromoText(s.self_order_promo_text || '');
      setSelfOrderPromoImage(s.self_order_promo_image || '');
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

  const createFormFile = (uri: string) => {
    const filename = uri.split('/').pop() || 'image.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : `image/jpeg`;
    return {
      uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
      name: filename,
      type } as any;
  };

  const handlePickPromoImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      showAlert('Izin Ditolak', 'Aplikasi memerlukan izin galeri untuk memilih gambar.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const selectedUri = result.assets[0].uri;
      setUploadingPromo(true);
      try {
        const formData = new FormData();
        formData.append('image', createFormFile(selectedUri));

        const { data } = await api.post('/admin/store-settings/promo-banner', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (data.image_path) {
          setSelfOrderPromoImage(data.image_path);
          showAlert('Sukses', 'Gambar banner promo berhasil diperbarui!');
        }
      } catch (e: any) {
        showAlert('Gagal', e.response?.data?.message || 'Gagal mengunggah gambar banner promo.');
      } finally {
        setUploadingPromo(false);
      }
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        settings: {
          fnb_order_type_enabled: fnbOrderTypeEnabled,
          fnb_table_enabled: fnbTableEnabled,
          fnb_table_count: fnbTableCount,
          fnb_service_charge: fnbServiceCharge,
          self_order_primary_color: selfOrderPrimaryColor,
          self_order_header_color: selfOrderHeaderColor,
          self_order_promo_enabled: selfOrderPromoEnabled,
          self_order_promo_text: selfOrderPromoText,
          self_order_promo_image: selfOrderPromoImage,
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

          <ColorPickerFull
            label={`Warna Tema QR Order`}
            value={selfOrderPrimaryColor}
            onChange={setSelfOrderPrimaryColor}
          />

          <ColorPickerFull
            label={`Warna Header QR Order`}
            value={selfOrderHeaderColor}
            onChange={setSelfOrderHeaderColor}
          />


          {/* Section: Promo Banner */}
          <Text style={[styles.sectionDivider, { marginTop: 12 }]}>BANNER PROMO</Text>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>🔥 Tampilkan Banner Promo</Text>
              <Text style={styles.toggleSub}>Strip promo muncul di atas menu halaman order pelanggan</Text>
            </View>
            <TouchableOpacity
              onPress={() => setSelfOrderPromoEnabled(!selfOrderPromoEnabled)}
              activeOpacity={0.8}
              style={[styles.toggleBtn, { backgroundColor: selfOrderPromoEnabled ? BRAND : '#E2E8F0' }]}
            >
              <View style={[styles.toggleCircle, { transform: [{ translateX: selfOrderPromoEnabled ? 18 : 2 }] }]} />
            </TouchableOpacity>
          </View>
          {selfOrderPromoEnabled && (
            <View style={{ marginBottom: 14 }}>
              <Text style={styles.inputLabel}>Teks Promo</Text>
              <TextInput
                style={[styles.textInput, { height: 60, textAlignVertical: 'top', paddingTop: 10 }]}
                value={selfOrderPromoText}
                onChangeText={setSelfOrderPromoText}
                placeholder="Contoh: Happy hour! Diskon 20% minuman pukul 15.00-18.00"
                placeholderTextColor="#A39081"
                multiline
                maxLength={120}
              />
              <Text style={{ fontSize: 10, color: '#A39081', textAlign: 'right', marginBottom: 12 }}>{selfOrderPromoText.length}/120</Text>

              <Text style={styles.inputLabel}>Gambar Banner Promo</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
                {selfOrderPromoImage ? (
                  <View style={{ position: 'relative', width: 64, height: 64, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#FED7AA' }}>
                    <Image source={{ uri: `https://backend.inkasir.com/storage/${selfOrderPromoImage}` }} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <TouchableOpacity
                      onPress={() => setSelfOrderPromoImage('')}
                      style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <MaterialCommunityIcons name="delete" size={20} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ width: 64, height: 64, borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: '#A39081', backgroundColor: '#FFFDFB', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name="image" size={24} color="#A39081" />
                  </View>
                )}
                
                <TouchableOpacity
                  onPress={handlePickPromoImage}
                  disabled={uploadingPromo}
                  style={{
                    backgroundColor: '#FFF7ED',
                    borderWidth: 1.2,
                    borderColor: '#FED7AA',
                    borderRadius: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  {uploadingPromo ? (
                    <ActivityIndicator size="small" color={BRAND} />
                  ) : (
                    <>
                      <MaterialCommunityIcons name="upload" size={16} color={BRAND} />
                      <Text style={{ color: BRAND, fontSize: 13, fontWeight: '700' }}>Pilih Gambar</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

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
