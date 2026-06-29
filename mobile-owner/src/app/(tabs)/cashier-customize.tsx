import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  StatusBar as RNStatusBar,
  TextInput as RNTextInput,
  Switch,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Portal, Snackbar } from 'react-native-paper';
import api from '../../services/api';

const BRAND = '#f06209';
const BG = '#FDFCFB';

export default function CashierCustomizeScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // States
  const [kasirPrimaryColor, setKasirPrimaryColor] = useState('#FF4F18');
  const [kasirThemeMode, setKasirThemeMode] = useState<'light' | 'dark'>('light');
  const [kasirProductLayout, setKasirProductLayout] = useState<'grid' | 'list'>('grid');
  const [kasirCardSize, setKasirCardSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [kasirButtonStyle, setKasirButtonStyle] = useState<'solid' | 'outline' | 'rounded'>('solid');
  const [kasirShowProductImage, setKasirShowProductImage] = useState(true);
  const [kasirShowCashierName, setKasirShowCashierName] = useState(true);

  // Snackbar States
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  const showToast = (msg: string) => {
    setSnackbarMessage(msg);
    setSnackbarVisible(true);
  };

  const fetchKasirSettings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/store-settings');
      const s = data.settings || {};
      setKasirPrimaryColor(s.kasir_primary_color || '#FF4F18');
      setKasirThemeMode(s.kasir_theme_mode || 'light');
      setKasirProductLayout(s.kasir_product_layout || 'grid');
      setKasirCardSize(s.kasir_card_size || 'medium');
      setKasirButtonStyle(s.kasir_button_style || 'solid');
      setKasirShowProductImage(s.kasir_show_product_image !== false);
      setKasirShowCashierName(s.kasir_show_cashier_name !== false);
    } catch (e) {
      console.log('Failed fetching cashier settings:', e);
      showToast('Gagal memuat pengaturan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveKasirSettings = async () => {
    setSaving(true);
    try {
      const { data: currentData } = await api.get('/admin/store-settings');
      const currentSettings = currentData.settings || {};
      
      await api.put('/admin/store-settings', {
        name: currentData.name || '',
        phone: currentData.phone || '',
        email: currentData.email || '',
        address: currentData.address || '',
        settings: {
          ...currentSettings,
          kasir_primary_color: kasirPrimaryColor,
          kasir_theme_mode: kasirThemeMode,
          kasir_product_layout: kasirProductLayout,
          kasir_card_size: kasirCardSize,
          kasir_button_style: kasirButtonStyle,
          kasir_show_product_image: kasirShowProductImage,
          kasir_show_cashier_name: kasirShowCashierName,
        }
      });
      showToast('Pengaturan tampilan kasir berhasil disimpan!');
      setTimeout(() => {
        router.back();
      }, 1000);
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    fetchKasirSettings();
  }, []);

  if (loading) {
    return (
      <View style={styles.loadWrap}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadText}>Memuat Pengaturan Tampilan...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* ── WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={styles.whiteHeaderTitle}>Tampilan Kasir</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* ── REVIEW TAMPILAN KASIR (MOCKUP) ── */}
        <View style={styles.card}>
          <Text style={styles.previewTitle}>Review Tampilan Kasir (Real-time)</Text>
          <Text style={styles.sectionSubtitle}>
            Mockup di bawah ini merespons pilihan warna, tema, layout, ukuran kartu, gaya tombol, dan visibilitas elemen secara langsung.
          </Text>

          <View style={[
            styles.previewContainer,
            { backgroundColor: kasirThemeMode === 'dark' ? '#0F172A' : '#F8FAFC' }
          ]}>
            {/* Mock Header */}
            <View style={[
              styles.previewHeader,
              { 
                backgroundColor: kasirThemeMode === 'dark' ? '#1E293B' : '#FFFFFF', 
                borderBottomColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0' 
              }
            ]}>
              <View style={styles.previewHeaderLeft}>
                <MaterialCommunityIcons name="menu" size={14} color={kasirThemeMode === 'dark' ? '#94A3B8' : '#64748B'} />
                <Text style={[styles.previewHeaderText, { color: kasirThemeMode === 'dark' ? '#F8FAFC' : '#0F172A' }]}>
                  POS KASIR
                </Text>
              </View>
              {kasirShowCashierName && (
                <View style={[styles.previewCashierBadge, { backgroundColor: kasirPrimaryColor }]}>
                  <MaterialCommunityIcons name="account" size={10} color="#FFFFFF" />
                  <Text style={styles.previewCashierText} numberOfLines={1}>Kasir: Ahmad</Text>
                </View>
              )}
            </View>

            {/* Mock Search Bar */}
            <View style={styles.previewSearchBar}>
              <View style={[
                styles.previewSearchInput,
                { backgroundColor: kasirThemeMode === 'dark' ? '#1E293B' : '#FFFFFF', borderColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0' }
              ]}>
                <MaterialCommunityIcons name="magnify" size={12} color="#94A3B8" />
                <Text style={{ fontSize: 9, color: '#94A3B8', marginLeft: 4 }}>Cari produk...</Text>
              </View>
            </View>

            {/* Mock Product Catalog */}
            <View style={
              kasirProductLayout === 'grid' 
                ? styles.previewCatalogGrid 
                : styles.previewCatalogList
            }>
              {/* Product 1: Kopi Susu */}
              <View style={[
                kasirProductLayout === 'grid' ? styles.previewCardGrid : styles.previewCardList,
                { 
                  backgroundColor: kasirThemeMode === 'dark' ? '#1E293B' : '#FFFFFF',
                  borderColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0',
                },
                kasirProductLayout === 'grid' && {
                  padding: kasirCardSize === 'small' ? 6 : kasirCardSize === 'medium' ? 8 : 12,
                  height: kasirCardSize === 'small' ? 95 : kasirCardSize === 'medium' ? 115 : 135,
                }
              ]}>
                {kasirShowProductImage && (
                  <View style={[
                    styles.previewProductImage,
                    { 
                      backgroundColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0',
                      width: kasirProductLayout === 'grid' ? '100%' : 40,
                      height: kasirProductLayout === 'grid' 
                        ? (kasirCardSize === 'small' ? 35 : kasirCardSize === 'medium' ? 50 : 65) 
                        : 40,
                    }
                  ]}>
                    <MaterialCommunityIcons 
                      name="coffee" 
                      size={kasirProductLayout === 'grid' ? (kasirCardSize === 'small' ? 12 : 16) : 16} 
                      color={kasirThemeMode === 'dark' ? '#94A3B8' : '#64748B'} 
                    />
                  </View>
                )}
                <View style={[styles.previewProductInfo, kasirProductLayout === 'list' && { marginLeft: 8 }]}>
                  <Text style={[
                    styles.previewProductName, 
                    { color: kasirThemeMode === 'dark' ? '#F8FAFC' : '#0F172A' },
                    kasirCardSize === 'small' && kasirProductLayout === 'grid' && { fontSize: 8, lineHeight: 10 }
                  ]} numberOfLines={1}>
                    Kopi Gula Aren
                  </Text>
                  <Text style={[
                    styles.previewProductPrice, 
                    { color: kasirPrimaryColor },
                    kasirCardSize === 'small' && kasirProductLayout === 'grid' && { fontSize: 7 }
                  ]}>
                    Rp 15.000
                  </Text>
                </View>
                {/* Accent add icon */}
                <View style={[styles.previewAddIcon, { backgroundColor: kasirPrimaryColor }]}>
                  <MaterialCommunityIcons name="plus" size={8} color="#FFFFFF" />
                </View>
              </View>

              {/* Product 2: Roti Bakar */}
              <View style={[
                kasirProductLayout === 'grid' ? styles.previewCardGrid : styles.previewCardList,
                { 
                  backgroundColor: kasirThemeMode === 'dark' ? '#1E293B' : '#FFFFFF',
                  borderColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0',
                },
                kasirProductLayout === 'grid' && {
                  padding: kasirCardSize === 'small' ? 6 : kasirCardSize === 'medium' ? 8 : 12,
                  height: kasirCardSize === 'small' ? 95 : kasirCardSize === 'medium' ? 115 : 135,
                }
              ]}>
                {kasirShowProductImage && (
                  <View style={[
                    styles.previewProductImage,
                    { 
                      backgroundColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0',
                      width: kasirProductLayout === 'grid' ? '100%' : 40,
                      height: kasirProductLayout === 'grid' 
                        ? (kasirCardSize === 'small' ? 35 : kasirCardSize === 'medium' ? 50 : 65) 
                        : 40,
                    }
                  ]}>
                    <MaterialCommunityIcons 
                      name="food-variant" 
                      size={kasirProductLayout === 'grid' ? (kasirCardSize === 'small' ? 12 : 16) : 16} 
                      color={kasirThemeMode === 'dark' ? '#94A3B8' : '#64748B'} 
                    />
                  </View>
                )}
                <View style={[styles.previewProductInfo, kasirProductLayout === 'list' && { marginLeft: 8 }]}>
                  <Text style={[
                    styles.previewProductName, 
                    { color: kasirThemeMode === 'dark' ? '#F8FAFC' : '#0F172A' },
                    kasirCardSize === 'small' && kasirProductLayout === 'grid' && { fontSize: 8, lineHeight: 10 }
                  ]} numberOfLines={1}>
                    Roti Bakar Cokelat
                  </Text>
                  <Text style={[
                    styles.previewProductPrice, 
                    { color: kasirPrimaryColor },
                    kasirCardSize === 'small' && kasirProductLayout === 'grid' && { fontSize: 7 }
                  ]}>
                    Rp 18.000
                  </Text>
                </View>
                {/* Accent add icon */}
                <View style={[styles.previewAddIcon, { backgroundColor: kasirPrimaryColor }]}>
                  <MaterialCommunityIcons name="plus" size={8} color="#FFFFFF" />
                </View>
              </View>
            </View>

            {/* Bottom Checkout Actions */}
            <View style={[
              styles.previewFooter,
              { 
                backgroundColor: kasirThemeMode === 'dark' ? '#1E293B' : '#FFFFFF',
                borderTopColor: kasirThemeMode === 'dark' ? '#334155' : '#E2E8F0' 
              }
            ]}>
              <View style={styles.previewTotalWrap}>
                <Text style={{ fontSize: 7, color: '#94A3B8', fontWeight: '600' }}>Total (2 item)</Text>
                <Text style={[styles.previewTotalText, { color: kasirThemeMode === 'dark' ? '#F8FAFC' : '#0F172A' }]}>
                  Rp 33.000
                </Text>
              </View>
              
              {/* Checkout Button */}
              <View style={[
                styles.previewCheckoutBtn,
                kasirButtonStyle === 'solid' && { backgroundColor: kasirPrimaryColor, borderRadius: 4 },
                kasirButtonStyle === 'outline' && { backgroundColor: 'transparent', borderWidth: 1.2, borderColor: kasirPrimaryColor, borderRadius: 4 },
                kasirButtonStyle === 'rounded' && { backgroundColor: kasirPrimaryColor, borderRadius: 16 },
              ]}>
                <Text style={[
                  styles.previewCheckoutBtnText,
                  { color: kasirButtonStyle === 'outline' ? kasirPrimaryColor : '#FFFFFF' }
                ]}>
                  Bayar
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionSubtitle}>
            Sesuaikan aksen warna, mode tema, dan tata letak katalog produk kasir POS agar sesuai dengan branding toko Anda.
          </Text>

          {/* 1. Primary Color Selection */}
          <Text style={styles.inputLabel}>Warna Primer Aksentuasi</Text>
          <View style={styles.colorsGrid}>
            {[
              // Reds & Roses
              '#DC2626', '#EF4444', '#F43F5E', '#EC4899', '#DB2777', '#D946EF',
              // Purples & Blues
              '#7C3AED', '#6366F1', '#2563EB', '#3B82F6', '#06B6D4', '#0D9488',
              // Greens & Yellows
              '#10B981', '#057857', '#22C55E', '#84CC16', '#EAB308', '#D97706',
              // Oranges, Browns & Grays
              '#F97316', '#FF4F18', '#f06209', '#854D0E', '#78350F', '#4B5563'
            ].map((color) => (
              <TouchableOpacity
                key={color}
                style={[
                  styles.colorCircle,
                  { backgroundColor: color, borderColor: kasirPrimaryColor === color ? '#000000' : 'transparent' }
                ]}
                onPress={() => setKasirPrimaryColor(color)}
                activeOpacity={0.8}
              />
            ))}
          </View>
          <RNTextInput
            style={styles.textInput}
            value={kasirPrimaryColor}
            onChangeText={setKasirPrimaryColor}
            placeholder="Atau input kode HEX (e.g. #f06209)..."
            placeholderTextColor="#A39081"
          />

          {/* 2. Theme Mode Selection */}
          <Text style={styles.inputLabel}>Tema Dasar Halaman</Text>
          <View style={styles.tabRow}>
            {[
              { key: 'light', label: 'Terang (Light)' },
              { key: 'dark', label: 'Gelap (Dark)' }
            ].map((mode) => (
              <TouchableOpacity
                key={mode.key}
                style={[
                  styles.tabButton,
                  kasirThemeMode === mode.key && { backgroundColor: BRAND, borderColor: BRAND }
                ]}
                onPress={() => setKasirThemeMode(mode.key as any)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabButtonText, kasirThemeMode === mode.key && styles.tabButtonTextActive]}>
                  {mode.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* 3. Product Catalog Layout */}
          <Text style={styles.inputLabel}>Layout Katalog Produk</Text>
          <View style={styles.tabRow}>
            {[
              { key: 'grid', label: 'Kotak (Grid)' },
              { key: 'list', label: 'Daftar (List)' }
            ].map((lay) => (
              <TouchableOpacity
                key={lay.key}
                style={[
                  styles.tabButton,
                  kasirProductLayout === lay.key && { backgroundColor: BRAND, borderColor: BRAND }
                ]}
                onPress={() => setKasirProductLayout(lay.key as any)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabButtonText, kasirProductLayout === lay.key && styles.tabButtonTextActive]}>
                  {lay.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* 4. Product Card Size */}
          <Text style={styles.inputLabel}>Ukuran Kartu Produk (Grid)</Text>
          <View style={styles.tabRow}>
            {[
              { key: 'small', label: 'Kecil' },
              { key: 'medium', label: 'Sedang' },
              { key: 'large', label: 'Besar' }
            ].map((sz) => (
              <TouchableOpacity
                key={sz.key}
                style={[
                  styles.tabButton,
                  kasirCardSize === sz.key && { backgroundColor: BRAND, borderColor: BRAND }
                ]}
                onPress={() => setKasirCardSize(sz.key as any)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabButtonText, kasirCardSize === sz.key && styles.tabButtonTextActive]}>
                  {sz.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* 5. Action Button Style */}
          <Text style={styles.inputLabel}>Gaya Tombol Utama</Text>
          <View style={styles.tabRow}>
            {[
              { key: 'solid', label: 'Solid Kotak' },
              { key: 'outline', label: 'Garis Tepi' },
              { key: 'rounded', label: 'Melingkar' }
            ].map((styleOption) => (
              <TouchableOpacity
                key={styleOption.key}
                style={[
                  styles.tabButton,
                  kasirButtonStyle === styleOption.key && { backgroundColor: BRAND, borderColor: BRAND }
                ]}
                onPress={() => setKasirButtonStyle(styleOption.key as any)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabButtonText, kasirButtonStyle === styleOption.key && styles.tabButtonTextActive]}>
                  {styleOption.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* 6. Show product image toggle */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.toggleTitle}>Tampilkan Gambar Produk</Text>
              <Text style={styles.toggleSub}>Sembunyikan foto produk untuk performa lebih cepat.</Text>
            </View>
            <Switch
              value={kasirShowProductImage}
              onValueChange={setKasirShowProductImage}
              trackColor={{ false: '#E2E8F0', true: BRAND }}
              thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
            />
          </View>

          {/* 7. Show Cashier Name in Header toggle */}
          <View style={styles.toggleRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.toggleTitle}>Tampilkan Nama Kasir</Text>
              <Text style={styles.toggleSub}>Menampilkan nama petugas kasir yang aktif di header POS.</Text>
            </View>
            <Switch
              value={kasirShowCashierName}
              onValueChange={setKasirShowCashierName}
              trackColor={{ false: '#E2E8F0', true: BRAND }}
              thumbColor={Platform.OS === 'ios' ? undefined : '#FFFFFF'}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSaveKasirSettings}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>Simpan Pengaturan</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* SNACKBAR */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={2000}
        style={{ backgroundColor: '#2A1C15', borderRadius: 12 }}
      >
        {snackbarMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
  loadWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  loadText: {
    marginTop: 12,
    fontSize: 14,
    color: '#8A7A71',
    fontWeight: '600',
  },
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: BRAND,
    textAlign: 'center',
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16,
    marginBottom: 20,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.02,
    shadowRadius: 10,
    elevation: 1,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#5C4A41',
    lineHeight: 16,
    marginBottom: 16,
    fontWeight: '500',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 8,
    paddingHorizontal: 2,
    marginTop: 8,
  },
  colorsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 8,
  },
  colorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  textInput: {
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#2A1C15',
    marginTop: 10,
    marginBottom: 14,
    fontWeight: '600',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FDFCFB',
    height: 42,
    justifyContent: 'center',
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A39081',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 12,
    marginBottom: 14,
  },
  toggleTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 2,
  },
  toggleSub: {
    fontSize: 10,
    color: '#A39081',
    fontWeight: '500',
  },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  previewTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 4,
    marginTop: 4,
  },
  previewContainer: {
    borderWidth: 1.5,
    borderColor: '#F4EAE1',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 12,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  previewHeader: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderBottomWidth: 1.2,
  },
  previewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  previewHeaderText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  previewCashierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
    maxWidth: 90,
  },
  previewCashierText: {
    color: '#FFFFFF',
    fontSize: 7,
    fontWeight: '800',
  },
  previewSearchBar: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
  },
  previewSearchInput: {
    height: 22,
    borderRadius: 4,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  previewCatalogGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    gap: 8,
  },
  previewCatalogList: {
    flexDirection: 'column',
    padding: 8,
    gap: 6,
  },
  previewCardGrid: {
    width: '47.5%',
    borderRadius: 8,
    borderWidth: 1,
    position: 'relative',
  },
  previewCardList: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    position: 'relative',
  },
  previewProductImage: {
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewProductInfo: {
    marginTop: 4,
    flex: 1,
  },
  previewProductName: {
    fontSize: 9,
    fontWeight: '700',
  },
  previewProductPrice: {
    fontSize: 8,
    fontWeight: '800',
    marginTop: 1,
  },
  previewAddIcon: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewFooter: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderTopWidth: 1.2,
  },
  previewTotalWrap: {
    flexDirection: 'column',
  },
  previewTotalText: {
    fontSize: 9,
    fontWeight: '900',
  },
  previewCheckoutBtn: {
    height: 22,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewCheckoutBtnText: {
    fontSize: 8,
    fontWeight: '800',
  },
});
