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
  KeyboardAvoidingView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import api, { DEFAULT_API_URL } from '../../services/api';
import { usePrinterStore } from '../../store/printerStore';
import { scanPrinters, connectToPrinter, printTestPage } from '../../utils/printer-utility';
import { useLocalSearchParams } from 'expo-router';

const BRAND = '#f06209';
const BG = '#FDFCFB';

export default function SettingsScreen() {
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
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // ─── Security Fields States ───
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cashierPin, setCashierPin] = useState(user?.pin || '');
  const [updatingSecurity, setUpdatingSecurity] = useState(false);

  // ─── Help Sub Tab & Contents ───
  const [helpSubTab, setHelpSubTab] = useState<'guide' | 'privacy' | 'contact'>('guide');
  const [helpContent, setHelpContent] = useState('');
  const [privacyContent, setPrivacyContent] = useState('');
  const [appVersion, setAppVersion] = useState('v1.0.0');
  const [appName, setAppName] = useState('InKasir POS');
  const [supportWhatsapp, setSupportWhatsapp] = useState('6281234567890');
  const [supportEmail, setSupportEmail] = useState('support@inkasir.com');

  // ─── License States ───
  const [licenseVisible, setLicenseVisible] = useState(false);
  const [licenseData, setLicenseData] = useState<any>(null);
  const [loadingLicense, setLoadingLicense] = useState(false);

  // Modal Visibility states
  const [infoVisible, setInfoVisible] = useState(false);
  const [securityVisible, setSecurityVisible] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [printerVisible, setPrinterVisible] = useState(false);

  // Printer settings states
  const printerStore = usePrinterStore();
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<any[]>([]);
  const [connectingMac, setConnectingMac] = useState(null);
  const [testPrinting, setTestPrinting] = useState(false);
  const [testPrintingKitchen, setTestPrintingKitchen] = useState(false);

  useEffect(() => {
    printerStore.loadSettings();
  }, []);

  // Fetch help & privacy content from public system settings
  const fetchLegalContent = async () => {
    try {
      const { data } = await api.get('/public/system-settings');
      if (data?.help_content) setHelpContent(data.help_content);
      if (data?.privacy_policy_content) setPrivacyContent(data.privacy_policy_content);
      if (data?.app_version) setAppVersion(data.app_version);
      if (data?.app_name) setAppName(data.app_name);
      if (data?.support_whatsapp) setSupportWhatsapp(data.support_whatsapp);
      if (data?.support_email) setSupportEmail(data.support_email);
    } catch (e) {
      console.log('Failed to fetch public legal content', e);
    }
  };

  // Update profile fields when store state changes
  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setProfilePhone(user.phone || '');
      setCashierPin(user.pin || '');
    }
  }, [user]);

  useEffect(() => {
    fetchLegalContent();
  }, []);

  // ─── Fetch License Info ───
  const fetchLicense = async () => {
    setLoadingLicense(true);
    try {
      const { data } = await api.get('/admin/license');
      setLicenseData(data);
    } catch (e) {
      console.log('Failed fetching license:', e);
    } finally {
      setLoadingLicense(false);
    }
  };

  const handleOpenLicense = () => {
    setLicenseVisible(true);
    fetchLicense();
  };

  // ─── Image Upload Helper ───
  const createFormFile = (uri: string) => {
    const filename = uri.split('/').pop() || 'image.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : `image/jpeg`;
    return {
      uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
      name: filename,
      type,
    } as any;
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
      quality: 0.8,
    });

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

  // ─── Bluetooth Printer Handlers ───
  const handleScanPrinters = async () => {
    setScanning(true);
    try {
      const list = await scanPrinters();
      setDevices(list);
      if (list.length === 0) {
        showAlert('Scan Selesai', 'Tidak ditemukan printer Bluetooth. Pastikan printer menyala dan bluetooth aktif.');
      }
    } catch (err: any) {
      showAlert('Gagal Scan', err.message || 'Gagal memindai perangkat Bluetooth.');
    } finally {
      setScanning(false);
    }
  };

  const handleConnectPrinter = async (device: any, role: 'cashier' | 'kitchen') => {
    setConnectingMac(device.mac_address);
    try {
      await connectToPrinter(device.mac_address);
      if (role === 'cashier') {
        await printerStore.setSelectedPrinter(device);
        await printerStore.setEnabled(true);
      } else {
        await printerStore.setSelectedKitchenPrinter(device);
        await printerStore.setKitchenEnabled(true);
      }
      showAlert('Tersambung', `Berhasil menyambungkan ke ${device.device_name} sebagai Printer ${role === 'cashier' ? 'Kasir' : 'Dapur'}`);
    } catch (err: any) {
      showAlert('Gagal Sambung', err.message || 'Gagal menyambungkan ke printer.');
    } finally {
      setConnectingMac(null);
    }
  };

  const handleTestPrint = async () => {
    setTestPrinting(true);
    try {
      await printTestPage(printerStore.paperSize);
      showAlert('Sukses', 'Halaman test telah dikirim ke Printer Kasir!');
    } catch (err: any) {
      showAlert('Gagal Print', err.message || 'Gagal mencetak halaman test.');
    } finally {
      setTestPrinting(false);
    }
  };

  const handleTestPrintKitchen = async () => {
    if (!printerStore.selectedKitchenPrinter) return;
    setTestPrintingKitchen(true);
    try {
      await connectToPrinter(printerStore.selectedKitchenPrinter.mac_address);
      await printTestPage(printerStore.kitchenPaperSize);
      showAlert('Sukses', 'Halaman test telah dikirim ke Printer Dapur!');
    } catch (err: any) {
      showAlert('Gagal Print', err.message || 'Gagal mencetak halaman test.');
    } finally {
      setTestPrintingKitchen(false);
    }
  };

  // ─── Update Profile Information ───
  const handleUpdateProfile = async () => {
    if (!profileName.trim()) {
      showAlert('Peringatan', 'Nama lengkap tidak boleh kosong.');
      return;
    }
    setUpdatingProfile(true);
    try {
      const formData = new FormData();
      formData.append('name', profileName);
      formData.append('phone', profilePhone);
      formData.append('_method', 'PUT');

      const { data } = await api.post('/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (data.user) {
        useAuthStore.setState({ user: data.user });
        showAlert('Sukses', 'Profil berhasil diperbarui!');
        setInfoVisible(false);
      }
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal memperbarui profil.');
    } finally {
      setUpdatingProfile(false);
    }
  };

  // ─── Update Security Settings (Password & PIN) ───
  const handleUpdateSecurity = async () => {
    if (newPassword) {
      if (newPassword.length < 8) {
        showAlert('Peringatan', 'Kata sandi baru minimal 8 karakter.');
        return;
      }
      if (newPassword !== confirmPassword) {
        showAlert('Peringatan', 'Konfirmasi kata sandi baru tidak cocok.');
        return;
      }
    }
    if (cashierPin && cashierPin.length !== 6) {
      showAlert('Peringatan', 'PIN keamanan kasir harus tepat 6 digit.');
      return;
    }

    setUpdatingSecurity(true);
    try {
      const formData = new FormData();
      formData.append('_method', 'PUT');
      if (newPassword) {
        formData.append('password', newPassword);
        formData.append('password_confirmation', confirmPassword);
      }
      if (cashierPin) {
        formData.append('pin', cashierPin);
      }

      const { data } = await api.post('/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (data.user) {
        useAuthStore.setState({ user: data.user });
        showAlert('Sukses', 'Keamanan akun berhasil diperbarui!');
        setNewPassword('');
        setConfirmPassword('');
        setSecurityVisible(false);
      }
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal memperbarui keamanan.');
    } finally {
      setUpdatingSecurity(false);
    }
  };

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
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

      {/* ── PURE WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <Text style={styles.brandName}>Profil Anda</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile Avatar & Info Card ── */}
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
              <MaterialCommunityIcons name="camera" size={14} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={styles.userName}>{user?.name || 'Budi Santoso'}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{isOwnerOrAdmin ? 'Owner / Admin Utama' : 'Kasir / Staff'}</Text>
          </View>
        </View>


        {/* ── Menu List Container ── */}
        <View style={styles.menuContainer}>
          {[
            {
              title: 'Edit Profil Owner',
              icon: 'account-edit-outline',
              color: '#DB2777',
              bg: '#FDF2F8',
              onPress: () => setInfoVisible(true),
            },
            {
              title: 'Keamanan & PIN',
              icon: 'shield-lock-outline',
              color: '#3B82F6',
              bg: '#EFF6FF',
              onPress: () => setSecurityVisible(true),
            },
            {
              title: 'Printer Bluetooth',
              icon: 'printer-outline',
              color: '#10B981',
              bg: '#ECFDF5',
              onPress: () => {
                setPrinterVisible(true);
                handleScanPrinters();
              },
            },
            {
              title: 'Lisensi & Langganan',
              icon: 'shield-star-outline',
              color: '#8B5CF6',
              bg: '#F5F3FF',
              onPress: handleOpenLicense,
            },
            {
              title: 'Pusat Bantuan',
              icon: 'help-circle-outline',
              color: '#D97706',
              bg: '#FEF3C7',
              onPress: () => setHelpVisible(true),
            },
            {
              title: 'Keluar',
              icon: 'logout',
              color: '#EF4444',
              bg: '#FEE2E2',
              onPress: handleLogout,
              isLogout: true,
            },
          ].filter((item: any) => {
            if (item.title === 'Edit Profil Owner') {
              return isOwnerOrAdmin;
            }
            if (item.title === 'Lisensi & Langganan') {
              return isOwnerOrAdmin;
            }
            return true;
          }).map((item: any, index: number) => (
            <TouchableOpacity
              key={index}
              style={styles.menuItem}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: item.bg }]}>
                <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
              </View>
              <Text style={[styles.menuText, item.isLogout && { color: '#EF4444' }]}>
                {item.title}
              </Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#A39081" />
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Footer Info ── */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>{appName} {appVersion} (Enterprise)</Text>
          <Text style={styles.footerSub}>Sistem Point of Sale Terpercaya</Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── MODAL: EDIT PROFIL OWNER ── */}
      <Modal visible={infoVisible} transparent animationType="slide" onRequestClose={() => setInfoVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'transparent' }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1 }}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalSheet}>
                <View style={styles.modalHandle} />
                <Text style={styles.modalTitle}>Pengaturan Akun & Profil</Text>
                
                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
                  <Text style={styles.inputLabel}>Nama Lengkap</Text>
                  <TextInput
                    style={styles.textInput}
                    value={profileName}
                    onChangeText={setProfileName}
                    placeholder="Masukkan nama lengkap Anda..."
                    placeholderTextColor="#A39081"
                  />

                  <Text style={styles.inputLabel}>WhatsApp Owner</Text>
                  <TextInput
                    style={styles.textInput}
                    value={profilePhone}
                    onChangeText={setProfilePhone}
                    placeholder="Format: 0812xxxx"
                    placeholderTextColor="#A39081"
                    keyboardType="phone-pad"
                  />

                  <Text style={styles.inputLabel}>Alamat Email (Akun Utama)</Text>
                  <TextInput
                    style={[styles.textInput, { backgroundColor: '#F3ECE7', color: '#8C7B70' }]}
                    value={user?.email}
                    editable={false}
                    selectTextOnFocus={false}
                  />

                  <View style={styles.btnRow}>
                    <TouchableOpacity 
                      style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 1 }]}
                      onPress={handleUpdateProfile}
                      disabled={updatingProfile}
                    >
                      {updatingProfile ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.modalActionText}>Simpan Perubahan</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.modalActionBtn, { backgroundColor: '#FFF7ED', borderWidth: 1.2, borderColor: '#FED7AA', flex: 1 }]}
                      onPress={() => setInfoVisible(false)}
                    >
                      <Text style={[styles.modalActionText, { color: BRAND }]}>Batal</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── MODAL: KEAMANAN & PIN ── */}
      <Modal visible={securityVisible} transparent animationType="slide" onRequestClose={() => setSecurityVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'transparent' }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1 }}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalSheet}>
                <View style={styles.modalHandle} />
                <Text style={styles.modalTitle}>Keamanan Akun & Sandi</Text>
                
                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
                  <Text style={styles.inputLabel}>Kata Sandi Baru (Kosongkan jika tidak ingin diubah)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Minimal 8 karakter..."
                    placeholderTextColor="#A39081"
                    secureTextEntry
                    autoCapitalize="none"
                  />

                  <Text style={styles.inputLabel}>Konfirmasi Kata Sandi Baru</Text>
                  <TextInput
                    style={styles.textInput}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Ulangi sandi baru..."
                    placeholderTextColor="#A39081"
                    secureTextEntry
                    autoCapitalize="none"
                  />

                  <Text style={styles.inputLabel}>PIN Transaksi Kasir (6 Digit)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={cashierPin}
                    onChangeText={setCashierPin}
                    placeholder="Masukkan 6 digit angka PIN..."
                    placeholderTextColor="#A39081"
                    keyboardType="number-pad"
                    maxLength={6}
                    secureTextEntry
                  />

                  <View style={styles.btnRow}>
                    <TouchableOpacity 
                      style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 1 }]}
                      onPress={handleUpdateSecurity}
                      disabled={updatingSecurity}
                    >
                      {updatingSecurity ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.modalActionText}>Update Keamanan</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.modalActionBtn, { backgroundColor: '#FFF7ED', borderWidth: 1.2, borderColor: '#FED7AA', flex: 1 }]}
                      onPress={() => setSecurityVisible(false)}
                    >
                      <Text style={[styles.modalActionText, { color: BRAND }]}>Batal</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── MODAL: PUSAT BANTUAN & PRIVASI ── */}
      <Modal visible={helpVisible} transparent animationType="slide" onRequestClose={() => setHelpVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Dukungan & Legalitas</Text>

            {/* Sub Tab Pusat Bantuan */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tabButton, helpSubTab === 'guide' && styles.tabButtonActive]}
                onPress={() => setHelpSubTab('guide')}
              >
                <Text style={[styles.tabButtonText, helpSubTab === 'guide' && styles.tabButtonTextActive]}>Bantuan & FAQ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabButton, helpSubTab === 'privacy' && styles.tabButtonActive]}
                onPress={() => setHelpSubTab('privacy')}
              >
                <Text style={[styles.tabButtonText, helpSubTab === 'privacy' && styles.tabButtonTextActive]}>Privasi</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabButton, helpSubTab === 'contact' && styles.tabButtonActive]}
                onPress={() => setHelpSubTab('contact')}
              >
                <Text style={[styles.tabButtonText, helpSubTab === 'contact' && styles.tabButtonTextActive]}>Kontak</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView showsVerticalScrollIndicator={true} style={{ maxHeight: 380, marginBottom: 16 }}>
              {helpSubTab === 'guide' && (
                <View style={{ paddingVertical: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    <MaterialCommunityIcons name="book-open-page-variant-outline" size={16} color={BRAND} />
                    <Text style={{ fontWeight: '700', fontSize: 13, color: BRAND }}>Panduan & Cara Penggunaan Platform</Text>
                  </View>
                  <Text style={[styles.helpDesc, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10, padding: 12, fontSize: 12.5, color: '#3B2A20', lineHeight: 20 }]}>
                    {helpContent || 'Panduan belum tersedia dari Superadmin. Silakan hubungi support.'}
                  </Text>
                </View>
              )}

              {helpSubTab === 'privacy' && (
                <View style={{ paddingVertical: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    <MaterialCommunityIcons name="shield-check-outline" size={16} color="#10B981" />
                    <Text style={{ fontWeight: '700', fontSize: 13, color: '#10B981' }}>Kebijakan Privasi Pengguna</Text>
                  </View>
                  <Text style={[styles.helpDesc, { backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10, padding: 12, fontSize: 12.5, color: '#3B2A20', lineHeight: 20 }]}>
                    {privacyContent || 'Kebijakan Privasi sedang diperbarui oleh Superadmin.'}
                  </Text>
                </View>
              )}

              {helpSubTab === 'contact' && (
                <View style={styles.modalInfoContent}>
                  <Text style={styles.helpDesc}>
                    Butuh bantuan langsung dengan akun atau memiliki kendala operasional? Hubungi tim Customer Support kami.
                  </Text>
                  <TouchableOpacity 
                    style={styles.contactItem}
                    onPress={() => Linking.openURL(`https://wa.me/${supportWhatsapp}`)}
                  >
                    <MaterialCommunityIcons name="whatsapp" size={24} color="#25D366" />
                    <View>
                      <Text style={styles.contactTitle}>WhatsApp Support</Text>
                      <Text style={styles.contactDetail}>
                        {supportWhatsapp.startsWith('62') ? `+62 ${supportWhatsapp.slice(2).replace(/(\d{3,4})/g, '$1-').replace(/-$/, '')}` : supportWhatsapp}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={styles.contactItem}
                    onPress={() => Linking.openURL(`mailto:${supportEmail}`)}
                  >
                    <MaterialCommunityIcons name="email-outline" size={24} color={BRAND} />
                    <View>
                      <Text style={styles.contactTitle}>Email Support</Text>
                      <Text style={styles.contactDetail}>{supportEmail}</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity style={styles.closeBtn} onPress={() => setHelpVisible(false)}>
              <Text style={styles.closeBtnText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: LISENSI & LANGGANAN ── */}
      <Modal visible={licenseVisible} transparent animationType="slide" onRequestClose={() => setLicenseVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'transparent' }}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Lisensi & Langganan</Text>

              {loadingLicense ? (
                <View style={{ padding: 32, alignItems: 'center' }}>
                  <ActivityIndicator size="large" color="#8B5CF6" />
                  <Text style={{ marginTop: 12, color: '#8A7A71', fontSize: 13, fontWeight: '600' }}>Memuat info lisensi...</Text>
                </View>
              ) : licenseData && licenseData.has_subscription ? (() => {
                const sub = licenseData.subscription || {};
                const plan = licenseData.plan || {};
                const isActive = sub.status === 'active';
                const isExpiring = sub.days_remaining != null && sub.days_remaining <= 14 && sub.days_remaining > 0;
                const isExpired = sub.status === 'expired' || sub.is_expired || sub.days_remaining <= 0;
                const bannerBg = isExpired ? '#FEF2F2' : isExpiring ? '#FFFBEB' : '#ECFDF5';
                const bannerBorder = isExpired ? '#FECACA' : isExpiring ? '#FDE68A' : '#A7F3D0';
                const bannerIcon = isExpired ? 'close-circle' : isExpiring ? 'alert-circle' : 'check-circle';
                const bannerColor = isExpired ? '#EF4444' : isExpiring ? '#F59E0B' : '#10B981';
                const bannerText = isExpired ? 'Lisensi Telah Kadaluarsa' : isExpiring ? `Lisensi habis dalam ${sub.days_remaining} hari` : 'Lisensi Aktif & Valid';

                return (
                  <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
                    {/* Status Banner */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: bannerBg, borderWidth: 1.2, borderColor: bannerBorder, borderRadius: 12, padding: 14, marginBottom: 16 }}>
                      <MaterialCommunityIcons name={bannerIcon as any} size={22} color={bannerColor} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: bannerColor }}>{bannerText}</Text>
                        <Text style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>Status berlangganan Anda saat ini</Text>
                      </View>
                    </View>

                    {/* Plan Card */}
                    <View style={{ backgroundColor: '#F5F3FF', borderWidth: 1.2, borderColor: '#DDD6FE', borderRadius: 14, padding: 16, marginBottom: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                        <MaterialCommunityIcons name="crown" size={22} color="#8B5CF6" />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 16, fontWeight: '900', color: '#5B21B6' }}>
                            {plan.name || 'Basic Plan'}
                          </Text>
                          <Text style={{ fontSize: 11, color: '#7C3AED', fontWeight: '600' }}>Paket Berlangganan Aktif</Text>
                        </View>
                      </View>

                      {/* Dates */}
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#EDE9FE' }}>
                          <Text style={{ fontSize: 9, fontWeight: '900', color: '#8B5CF6', letterSpacing: 0.5, marginBottom: 4 }}>TANGGAL MULAI</Text>
                          <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                            {sub.start_date || '-'}
                          </Text>
                        </View>
                        <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#EDE9FE' }}>
                          <Text style={{ fontSize: 9, fontWeight: '900', color: '#8B5CF6', letterSpacing: 0.5, marginBottom: 4 }}>TANGGAL BERAKHIR</Text>
                          <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                            {sub.end_date || 'Selamanya'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Feature list */}
                    {plan.features && (
                      <View>
                        <Text style={{ fontSize: 11, fontWeight: '900', color: '#6B7280', letterSpacing: 0.8, marginBottom: 10 }}>FITUR YANG TERSEDIA</Text>
                        {Array.isArray(plan.features) ? (
                          plan.features.map((feat: string, idx: number) => (
                            <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                              <MaterialCommunityIcons name="check-circle" size={18} color="#10B981" />
                              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: '#2A1C15' }}>
                                {feat}
                              </Text>
                            </View>
                          ))
                        ) : (
                          Object.entries(plan.features as Record<string, boolean>).map(([key, val]) => (
                            <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                              <MaterialCommunityIcons name={val ? 'check-circle' : 'close-circle'} size={18} color={val ? '#10B981' : '#D1D5DB'} />
                              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: val ? '#2A1C15' : '#9CA3AF' }}>
                                {key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                              </Text>
                            </View>
                          ))
                        )}
                      </View>
                    )}

                    <View style={{ height: 16 }} />
                  </ScrollView>
                );
              })() : licenseData && !licenseData.has_subscription ? (
                <View style={{ padding: 32, alignItems: 'center' }}>
                  <MaterialCommunityIcons name="alert-decagram-outline" size={48} color="#D97706" />
                  <Text style={{ marginTop: 12, fontSize: 15, fontWeight: '800', color: '#374151' }}>Belum Ada Langganan Aktif</Text>
                  <Text style={{ marginTop: 6, fontSize: 13, color: '#6B7280', textAlign: 'center' }}>
                    Tenant Anda belum memiliki paket langganan aktif. Silakan hubungi administrator atau aktifkan paket di web panel.
                  </Text>
                </View>
              ) : (
                <View style={{ padding: 32, alignItems: 'center' }}>
                  <MaterialCommunityIcons name="shield-off-outline" size={48} color="#D1D5DB" />
                  <Text style={{ marginTop: 12, fontSize: 15, fontWeight: '800', color: '#374151' }}>Tidak Ada Data Lisensi</Text>
                  <Text style={{ marginTop: 6, fontSize: 13, color: '#6B7280', textAlign: 'center' }}>Gagal memuat informasi lisensi. Coba lagi nanti.</Text>
                </View>
              )}

              <TouchableOpacity style={styles.closeBtn} onPress={() => setLicenseVisible(false)}>
                <Text style={styles.closeBtnText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: PRINTER BLUETOOTH CONFIG ── */}
      <Modal visible={printerVisible} transparent animationType="slide" onRequestClose={() => setPrinterVisible(false)}>
        <View style={styles.fullHeightModalOverlay}>
          <View style={styles.fullHeightModalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Pengaturan Printer Bluetooth</Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, width: '100%' }}>
              {/* Toggle Enable Printer */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Aktifkan Printer</Text>
                  <Text style={styles.toggleSub}>Gunakan printer thermal untuk cetak struk kasir.</Text>
                </View>
                <TouchableOpacity 
                  onPress={() => printerStore.setEnabled(!printerStore.isEnabled)}
                  activeOpacity={0.8}
                  style={[styles.toggleBtn, { backgroundColor: printerStore.isEnabled ? BRAND : '#E2E8F0' }]}
                >
                  <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isEnabled ? 18 : 2 }] }]} />
                </TouchableOpacity>
              </View>

              {printerStore.isEnabled && (
                <>
                  {/* Toggle Auto Print */}
                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleTitle}>Cetak Otomatis</Text>
                      <Text style={styles.toggleSub}>Langsung cetak struk setelah transaksi berhasil.</Text>
                    </View>
                    <TouchableOpacity 
                      onPress={() => printerStore.setAutoPrint(!printerStore.isAutoPrint)}
                      activeOpacity={0.8}
                      style={[styles.toggleBtn, { backgroundColor: printerStore.isAutoPrint ? BRAND : '#E2E8F0' }]}
                    >
                      <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isAutoPrint ? 18 : 2 }] }]} />
                    </TouchableOpacity>
                  </View>

                  {/* Printer Paper Size Option */}
                  <Text style={styles.inputLabel}>Ukuran Kertas Printer Kasir</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    {[
                      { key: '58mm', label: '58 mm' },
                      { key: '80mm', label: '80 mm' }
                    ].map((sz) => (
                      <TouchableOpacity
                        key={sz.key}
                        style={[
                          styles.tabButton,
                          { flex: 1, height: 42, justifyContent: 'center', alignItems: 'center' },
                          printerStore.paperSize === sz.key && { backgroundColor: BRAND, borderColor: BRAND }
                        ]}
                        onPress={() => printerStore.setPaperSize(sz.key as any)}
                      >
                        <Text style={[styles.tabButtonText, printerStore.paperSize === sz.key && styles.tabButtonTextActiveInverse]}>
                          {sz.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {/* Toggle Kitchen Printer */}
                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.toggleTitle}>Aktifkan Printer Dapur</Text>
                      <Text style={styles.toggleSub}>Gunakan printer tambahan untuk orderan dapur.</Text>
                    </View>
                    <TouchableOpacity 
                      onPress={() => printerStore.setKitchenEnabled(!printerStore.isKitchenEnabled)}
                      activeOpacity={0.8}
                      style={[styles.toggleBtn, { backgroundColor: printerStore.isKitchenEnabled ? BRAND : '#E2E8F0' }]}
                    >
                      <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isKitchenEnabled ? 18 : 2 }] }]} />
                    </TouchableOpacity>
                  </View>

                  {printerStore.isKitchenEnabled && (
                    <>
                      <Text style={styles.inputLabel}>Ukuran Kertas Printer Dapur</Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                        {[
                          { key: '58mm', label: '58 mm' },
                          { key: '80mm', label: '80 mm' }
                        ].map((sz) => (
                          <TouchableOpacity
                            key={sz.key}
                            style={[
                              styles.tabButton,
                              { flex: 1, height: 42, justifyContent: 'center', alignItems: 'center' },
                              printerStore.kitchenPaperSize === sz.key && { backgroundColor: BRAND, borderColor: BRAND }
                            ]}
                            onPress={() => printerStore.setKitchenPaperSize(sz.key as any)}
                          >
                            <Text style={[styles.tabButtonText, printerStore.kitchenPaperSize === sz.key && styles.tabButtonTextActiveInverse]}>
                              {sz.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </>
                  )}

                  {/* Print Action Buttons */}
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    <TouchableOpacity 
                      onPress={handleTestPrint}
                      disabled={testPrinting}
                      style={{ flex: 1, backgroundColor: '#FFF7ED', borderWidth: 1.2, borderColor: '#FED7AA', paddingVertical: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                    >
                      {testPrinting ? (
                        <ActivityIndicator size="small" color={BRAND} />
                      ) : (
                        <Text style={{ fontSize: 11, color: BRAND, fontWeight: '800' }}>Test Print Kasir</Text>
                      )}
                    </TouchableOpacity>

                    {printerStore.isKitchenEnabled && printerStore.selectedKitchenPrinter && (
                      <TouchableOpacity 
                        onPress={handleTestPrintKitchen}
                        disabled={testPrintingKitchen}
                        style={{ flex: 1, backgroundColor: '#F3E8FF', borderWidth: 1.2, borderColor: '#D8B4FE', paddingVertical: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                      >
                        {testPrintingKitchen ? (
                          <ActivityIndicator size="small" color="#722ED1" />
                        ) : (
                          <Text style={{ fontSize: 11, color: '#722ED1', fontWeight: '800' }}>Test Print Dapur</Text>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* Bluetooth scan results */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 10 }}>
                    <Text style={[styles.inputLabel, { marginBottom: 0 }]}>Perangkat Bluetooth Tersedia</Text>
                    <TouchableOpacity 
                      onPress={handleScanPrinters}
                      disabled={scanning}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                    >
                      {scanning ? (
                        <ActivityIndicator size="small" color={BRAND} />
                      ) : (
                        <>
                          <MaterialCommunityIcons name="cached" size={16} color={BRAND} />
                          <Text style={{ fontSize: 12, color: BRAND, fontWeight: '700' }}>Pindai Ulang</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>

                  {scanning ? (
                    <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                      <ActivityIndicator size="small" color={BRAND} />
                      <Text style={{ fontSize: 12, color: '#A39081', marginTop: 8, fontWeight: '600' }}>Mencari printer Bluetooth...</Text>
                    </View>
                  ) : devices.length === 0 ? (
                    <View style={{ paddingVertical: 14, alignItems: 'center', backgroundColor: '#FDFCFB', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 8, marginBottom: 16 }}>
                      <Text style={{ fontSize: 11, color: '#A39081', fontWeight: '600' }}>Tidak ada perangkat terdeteksi.</Text>
                    </View>
                  ) : (
                    <View style={{ marginBottom: 16, gap: 8 }}>
                      {devices.map((device: any, idx) => {
                        const isConnecting = connectingMac === device.mac_address;
                        const isSelectedCashier = printerStore.selectedPrinter?.mac_address === device.mac_address;
                        const isSelectedKitchen = printerStore.selectedKitchenPrinter?.mac_address === device.mac_address;
                        
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.contactItem,
                              (isSelectedCashier || isSelectedKitchen) && { borderColor: isSelectedCashier ? '#10B981' : '#722ED1', backgroundColor: isSelectedCashier ? '#ECFDF5' : '#F3E8FF' }
                            ]}
                          >
                            <MaterialCommunityIcons 
                              name="bluetooth" 
                              size={20} 
                              color={isSelectedCashier ? '#10B981' : (isSelectedKitchen ? '#722ED1' : '#A39081')} 
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.contactTitle}>{device.device_name}</Text>
                              <Text style={styles.contactDetail}>{device.mac_address}</Text>
                            </View>
                            {isConnecting ? (
                              <ActivityIndicator size="small" color={BRAND} />
                            ) : (
                              <View style={{ flexDirection: 'row', gap: 6 }}>
                                {isSelectedCashier ? (
                                  <View style={{ backgroundColor: '#10B981', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                                    <Text style={{ fontSize: 9, color: '#FFF', fontWeight: '800' }}>KASIR</Text>
                                  </View>
                                ) : isSelectedKitchen ? (
                                  <View style={{ backgroundColor: '#722ED1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
                                    <Text style={{ fontSize: 9, color: '#FFF', fontWeight: '800' }}>DAPUR</Text>
                                  </View>
                                ) : (
                                  <>
                                    <TouchableOpacity 
                                      onPress={() => handleConnectPrinter(device, 'cashier')}
                                      style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#A7F3D0' }}
                                    >
                                      <Text style={{ fontSize: 9, color: '#10B981', fontWeight: '800' }}>+ Kasir</Text>
                                    </TouchableOpacity>
                                    {printerStore.isKitchenEnabled && (
                                      <TouchableOpacity 
                                        onPress={() => handleConnectPrinter(device, 'kitchen')}
                                        style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#D8B4FE' }}
                                      >
                                        <Text style={{ fontSize: 9, color: '#722ED1', fontWeight: '800' }}>+ Dapur</Text>
                                      </TouchableOpacity>
                                    )}
                                  </>
                                )}
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            <TouchableOpacity style={styles.closeBtn} onPress={() => setPrinterVisible(false)}>
              <Text style={styles.closeBtnText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // REDESIGNED WHITE HEADER (100% matched to index.tsx)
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
    color: BRAND,
    letterSpacing: -0.5,
  },

  scroll: { paddingHorizontal: 18, paddingTop: 20 },

  // Profile Section
  profileSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: '#FFF7ED',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  editAvatarBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    elevation: 2,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 4,
  },
  roleBadge: {
    backgroundColor: '#FEF0ED',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '800',
    color: BRAND,
  },

  // Stats Row
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  statNum: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A39081',
  },

  // Menu List Container
  menuContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 4,
    paddingHorizontal: 6,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
    marginBottom: 24,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderBottomWidth: 1.2,
    borderBottomColor: '#FDFCFB',
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#2A1C15',
  },

  // Footer
  footer: {
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  footerTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#CDBEB3',
    marginBottom: 2,
  },
  footerSub: {
    fontSize: 9,
    fontWeight: '600',
    color: '#DCCFC6',
  },

  // Modals Styling
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end',
  },
  fullHeightModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 20,
  },
  fullHeightModalSheet: {
    height: '94%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 20,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F4EAE1',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 14,
    textAlign: 'center',
  },
  modalInfoContent: {
    gap: 12,
    marginBottom: 18,
  },
  infoField: {
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  fieldLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#A39081',
    marginBottom: 2,
  },
  fieldVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2A1C15',
  },
  closeBtn: {
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#5C4A41',
  },

  // Help Section
  helpDesc: {
    fontSize: 12,
    color: '#5C4A41',
    lineHeight: 18,
    marginBottom: 8,
    fontWeight: '500',
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    padding: 12,
    gap: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
  },
  contactTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
  },
  contactDetail: {
    fontSize: 11,
    color: '#A39081',
    fontWeight: '600',
    marginTop: 1,
  },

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
  toggleBtn: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
  },
  toggleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 4,
    paddingHorizontal: 2,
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
    marginBottom: 14,
    fontWeight: '600',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
    marginBottom: 10,
  },
  modalActionBtn: {
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalActionText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff',
  },

  // Tab Menu Styles
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F4EAE1',
    borderRadius: 8,
    padding: 2,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  tabButtonActive: {
    backgroundColor: '#fff',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A39081',
  },
  tabButtonTextActive: {
    color: BRAND,
  },
  tabButtonTextActiveInverse: {
    color: '#FFFFFF',
  },
});
