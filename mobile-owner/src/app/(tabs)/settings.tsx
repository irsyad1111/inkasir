import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Modal,
  TextInput,
  ActivityIndicator,
  Image,
  StatusBar as RNStatusBar,
  Linking,
  KeyboardAvoidingView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import api, { DEFAULT_API_URL } from '../../services/api';
import { useLocalSearchParams, useRouter } from 'expo-router';

const BRAND = '#f06209';
const BG = '#FCFCFC';
const CARD_BG = '#FFFFFF';
const SEPARATOR = '#F0EBE8';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const params = useLocalSearchParams();
  
  // Determine if current user is owner or admin (non-cashier)
  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';

  const [baseUrl, setBaseUrl] = useState('http://192.168.1.15:8000');

  // Load dynamic baseUrl configuration
  useEffect(() => {
    const loadBaseUrl = async () => {
      const customUrl = await SecureStore.getItemAsync('custom_api_url');
      if (customUrl) {
        setBaseUrl(customUrl.replace('/api', ''));
      } else {
        setBaseUrl(DEFAULT_API_URL.replace('/api', ''));
      }
    };
    loadBaseUrl();
  }, []);

  // ─── Profile Fields States ───
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [appVersion, setAppVersion] = useState('v1.0.0');
  const [appName, setAppName] = useState('InKasir POS');
  const [qrisEnabled, setQrisEnabled] = useState(true);

  // Fetch app settings from public system settings
  const fetchAppSettings = async () => {
    try {
      const { data } = await api.get('/public/system-settings');
      if (data?.app_version) setAppVersion(data.app_version);
      if (data?.app_name) setAppName(data.app_name);
      if (data && data.qris_activation_enabled !== undefined) {
        setQrisEnabled(data.qris_activation_enabled === '1');
      }
    } catch (e) {
      console.log('Failed to fetch public app settings', e);
    }
  };

  // ─── Image Upload Helper ───
  const createFormFile = (uri: string) => {
    const filename = uri.split('/').pop() || 'image.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : `image/jpeg`;
    return {
      uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
      name: filename,
      type } as any;
  };

  // ─── Select and Upload Photo Profil (Avatar) ───
  const handlePickAvatar = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      showAlert('Izin Ditolak', 'Aplikasi memerlukan izin galeri untuk memilih foto.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8 });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const selectedUri = result.assets[0].uri;
      setUploadingAvatar(true);
      try {
        const formData = new FormData();
        formData.append('photo', createFormFile(selectedUri));
        formData.append('_method', 'PUT');

        const { data } = await api.post('/profile', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (data.user) {
          useAuthStore.setState({ user: data.user });
          showAlert('Sukses', 'Foto profil berhasil diperbarui!');
        }
      } catch (e: any) {
        showAlert('Gagal', e.response?.data?.message || 'Gagal mengunggah foto profil.');
      } finally {
        setUploadingAvatar(false);
      }
    }
  };

  useEffect(() => {
    fetchAppSettings();
  }, []);

  const handleLogout = () => {
    showAlert(
      'Keluar Aplikasi',
      'Apakah Anda yakin ingin keluar dari aplikasi portal owner?',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: async () => await logout() },
      ]
    );
  };

  // Determine avatar uri safely
  const avatarUrl = user?.photo
    ? `${baseUrl}/storage/${user.photo}`
    : 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80';

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

      {/* ── HEADER: Profil Pengguna ── */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <Text style={styles.brandName}>Profil Pengguna</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile Avatar & Info ── */}
        <View style={styles.profileSection}>
          <View style={styles.avatarWrap}>
            {uploadingAvatar ? (
              <View style={[styles.avatarImage, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4EAE1' }]}>
                <ActivityIndicator size="small" color={BRAND} />
              </View>
            ) : (
              <Image
                source={{ uri: avatarUrl }}
                style={styles.avatarImage}
              />
            )}
            <TouchableOpacity style={styles.editAvatarBtn} activeOpacity={0.85} onPress={handlePickAvatar}>
              <MaterialCommunityIcons name="pencil" size={13} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={styles.userName}>{user?.name || 'Budi Santoso'}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{isOwnerOrAdmin ? 'Admin Utama' : 'Kasir / Staff'}</Text>
          </View>
        </View>

        {/* ── Separate Menu Cards ── */}
        <View style={styles.menuListWrap}>
          {[
            {
              title: 'Informasi Akun',
              icon: 'account-circle-outline',
              onPress: () => router.push('/account-info'),
              show: isOwnerOrAdmin },
            {
              title: 'Keamanan',
              icon: 'shield-outline',
              onPress: () => router.push('/security'),
              show: true },
            {
              title: 'Pengaturan Printer',
              icon: 'printer-outline',
              onPress: () => router.push('/printer-settings'),
              show: true },
            {
              title: 'Lisensi & Langganan',
              icon: 'shield-star-outline',
              onPress: () => router.push('/license'),
              show: isOwnerOrAdmin },
             {
              title: 'Aktivasi QRIS InKasir',
              icon: 'qrcode-scan',
              onPress: () => {
                if (qrisEnabled) {
                  router.push('/qris-activation');
                } else {
                  showAlert('Pendaftaran Tutup', 'Pendaftaran QRIS Terpusat saat ini sedang ditutup karena pendaftaran penuh. Silakan hubungi Customer Service untuk informasi lebih lanjut.');
                }
              },
              show: isOwnerOrAdmin,
              disabled: !qrisEnabled
            },
            {
              title: 'Pusat Bantuan',
              icon: 'help-circle-outline',
              onPress: () => router.push('/help'),
              show: true },
          ]
            .filter((item: any) => item.show)
            .map((item: any, index: number) => (
              <TouchableOpacity
                key={index}
                style={[styles.menuCard, item.disabled && { opacity: 0.65 }]}
                onPress={item.onPress}
                activeOpacity={0.75}
              >
                <View style={styles.menuIconWrap}>
                  <MaterialCommunityIcons name={item.icon as any} size={22} color={BRAND} />
                </View>
                <Text style={styles.menuText}>{item.title}</Text>
                {item.disabled && (
                  <View style={{ marginLeft: 'auto', marginRight: 8, backgroundColor: '#FEF2F2', borderColor: '#FEE2E2', borderWidth: 1, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                    <Text style={{ color: '#EF4444', fontSize: 9, fontWeight: 'bold' }}>TUTUP</Text>
                  </View>
                )}
                {!item.disabled && <MaterialCommunityIcons name="chevron-right" size={20} color="#BFAEAA" />}
              </TouchableOpacity>
            ))}

          {/* Logout card */}
          <TouchableOpacity
            style={styles.menuCard}
            onPress={handleLogout}
            activeOpacity={0.75}
          >
            <View style={styles.menuIconWrap}>
              <MaterialCommunityIcons name="logout" size={22} color={BRAND} />
            </View>
            <Text style={[styles.menuText, { color: BRAND }]}>Keluar</Text>
          </TouchableOpacity>
        </View>

        {/* ── Footer Info ── */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>{appName} {appVersion} (Enterprise)</Text>
          <Text style={styles.footerSub}>Sistem Point of Sale Terpercaya</Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // ── HEADER ──
  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE8E3' },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8 },
  brandName: {
    fontSize: 22,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: -0.5 },

  scroll: { paddingHorizontal: 16, paddingTop: 24 },

  // ── Profile Section ──
  profileSection: {
    alignItems: 'center',
    marginBottom: 28 },
  avatarWrap: {
    position: 'relative',
    marginBottom: 14 },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: '#F5EEE8' },
  editAvatarBtn: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2.5,
    borderColor: '#fff' },
  userName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1008',
    marginBottom: 8,
    letterSpacing: -0.3 },
  roleBadge: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: BRAND,
    backgroundColor: 'transparent' },
  roleText: {
    fontSize: 13,
    fontWeight: '600',
    color: BRAND },

  // ── Menu List (separate cards) ──
  menuListWrap: {
    gap: 10,
    marginBottom: 30 },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
    // Same as actionCard in index.tsx
    
    borderWidth: 1.2,
    borderColor: '#F4EAE1' },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14 },
  menuText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1b1c1c' },
  // kept for backward compat with modal uses
  menuContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 4,
    paddingHorizontal: 6,
    
    marginBottom: 24 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderBottomWidth: 1.2,
    borderBottomColor: '#FDFCFB' },

  // ── Footer ──
  footer: {
    alignItems: 'center',
    marginTop: 0,
    marginBottom: 16 },
  footerTitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#C4B5AB',
    marginBottom: 2 },
  footerSub: {
    fontSize: 11,
    fontWeight: '400',
    color: '#C4B5AB' },

  // Modals Styling
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end' },
  fullHeightModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20 },
  fullHeightModalSheet: {
    height: '94%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20 },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F4EAE1',
    alignSelf: 'center',
    marginBottom: 16 },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 14,
    textAlign: 'center' },
  modalInfoContent: {
    gap: 12,
    marginBottom: 18 },
  infoField: {
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 14,
    paddingVertical: 10 },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#A39081',
    marginBottom: 2 },
  fieldVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2A1C15' },
  closeBtn: {
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 12,
    alignItems: 'center' },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#5C4A41' },

  // Help Section
  helpDesc: {
    fontSize: 12,
    color: '#5C4A41',
    lineHeight: 18,
    marginBottom: 8,
    fontWeight: '500' },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    padding: 12,
    gap: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1' },
  contactTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15' },
  contactDetail: {
    fontSize: 11,
    color: '#A39081',
    fontWeight: '600',
    marginTop: 1 },

  // Store Settings (InWhatsApp API Layout)
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 12,
    marginBottom: 14 },
  toggleTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 2 },
  toggleSub: {
    fontSize: 10,
    color: '#A39081',
    fontWeight: '500' },
  toggleBtn: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center' },
  toggleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff' },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 4,
    paddingHorizontal: 2 },
  textInput: {
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#2A1C15',
    marginBottom: 14,
    fontWeight: '600' },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
    marginBottom: 10 },
  modalActionBtn: {
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center' },
  modalActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff' },

  // Tab Menu Styles
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F4EAE1',
    borderRadius: 8,
    padding: 2,
    marginBottom: 16 },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6 },
  tabButtonActive: {
    backgroundColor: '#fff' },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A39081' },
  tabButtonTextActive: {
    color: BRAND },
  tabButtonTextActiveInverse: {
    color: '#FFFFFF' } });
