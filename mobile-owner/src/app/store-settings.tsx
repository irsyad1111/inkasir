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
  Image,
  StatusBar as RNStatusBar,
  Linking,
  KeyboardAvoidingView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import api, { DEFAULT_API_URL } from '../services/api';
import { useLocalSearchParams, router } from 'expo-router';
import axios from 'axios';
import { usePrinterStore } from '../store/printerStore';
import { scanPrinters, connectToPrinter, printTestPage } from '../utils/printer-utility';

const BRAND = '#f06209';
const BG = '#FDFCFB';

export default function StoreSettingsScreen() {
  const { user } = useAuthStore();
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

  // ─── Store Settings States ───
  const [storeName, setStoreName] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [storeEmail, setStoreEmail] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeLogo, setStoreLogo] = useState('');
  const [loadingStore, setLoadingStore] = useState(false);
  const [updatingStore, setUpdatingStore] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // ─── Business Type States ───
  const [businessType, setBusinessType] = useState('retail');
  const [businessTypeLabel, setBusinessTypeLabel] = useState('');
  const [fnbOrderTypeEnabled, setFnbOrderTypeEnabled] = useState(true);
  const [fnbTableEnabled, setFnbTableEnabled] = useState(true);
  const [fnbTableCount, setFnbTableCount] = useState(10);
  const [fnbServiceCharge, setFnbServiceCharge] = useState(0);
  const [selfOrderQrisActive, setSelfOrderQrisActive] = useState(true);

  // ─── Receipt & Tax Settings States ───
  const [receiptHeader, setReceiptHeader] = useState('');
  const [receiptFooter, setReceiptFooter] = useState('');
  const [socialMedia, setSocialMedia] = useState('');
  const [receiptShowAddress, setReceiptShowAddress] = useState(true);
  const [receiptShowPhone, setReceiptShowPhone] = useState(true);
  const [receiptShowEmail, setReceiptShowEmail] = useState(false);
  const [receiptShowLogo, setReceiptShowLogo] = useState(true);
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState('0');
  const [taxType, setTaxType] = useState('exclusive');
  const [taxLabel, setTaxLabel] = useState('PPN');

  // ─── Print Feature Toggles ───
  const [printReceipt, setPrintReceipt] = useState(true);
  const [printQueue, setPrintQueue] = useState(true);
  const [printKitchen, setPrintKitchen] = useState(true);

  // ─── Payment Methods States ───
  const [paymentCashActive, setPaymentCashActive] = useState(true);
  const [paymentQrisManualActive, setPaymentQrisManualActive] = useState(false);
  const [paymentQrisManualImage, setPaymentQrisManualImage] = useState('');
  const [uploadingQrisImage, setUploadingQrisImage] = useState(false);
  const [paymentBankActive, setPaymentBankActive] = useState(false);
  const [paymentBankName, setPaymentBankName] = useState('');
  const [paymentBankAccountNumber, setPaymentBankAccountNumber] = useState('');
  const [paymentBankAccountName, setPaymentBankAccountName] = useState('');
  const [paymentIpaymuActive, setPaymentIpaymuActive] = useState(false);
  const [paymentDuitkuMerchantCode, setPaymentDuitkuMerchantCode] = useState('');
  const [paymentDuitkuApiKey, setPaymentDuitkuApiKey] = useState('');
  const [paymentDuitkuSandbox, setPaymentDuitkuSandbox] = useState(true);
  const [paymentQrisSharedActive, setPaymentQrisSharedActive] = useState(false);
  const [qrisStatus, setQrisStatus] = useState('unverified');
  const [hasSharedQris, setHasSharedQris] = useState(false);

  // ─── WhatsApp & Loyalty Settings States ───
  const [fonnteToken, setFonnteToken] = useState('');
  const [blastDelay, setBlastDelay] = useState(15);
  const [sendReceiptWa, setSendReceiptWa] = useState(false);
  const [sendReceiptEmail, setSendReceiptEmail] = useState(false);
  const [enableMemberPoints, setEnableMemberPoints] = useState(false);

  // ─── WhatsApp Fonnte Local Settings States ───
  const [fonnteKey, setFonnteKey] = useState('');
  const [waSender, setWaSender] = useState('');
  const [loadingTest, setLoadingTest] = useState(false);

  // ─── Store Active Tab ───
  const [storeSubTab, setStoreSubTab] = useState<'business' | 'info' | 'receipt' | 'payment' | 'whatsapp_poin' | 'printer'>('info');
  const [activePlan, setActivePlan] = useState<any>(null);
  const [publicSettings, setPublicSettings] = useState<any>(null);
  const [isWhatsappModuleActive, setIsWhatsappModuleActive] = useState(false);

  // ─── Printer Store ───
  const printerStore = usePrinterStore();
  const [scanningPrinter, setScanningPrinter] = useState(false);
  const [printerDevices, setPrinterDevices] = useState<any[]>([]);
  const [connectingPrinterMac, setConnectingPrinterMac] = useState<string | null>(null);
  const [testingPrint, setTestingPrint] = useState(false);

  // Load configured keys from secure store & store details from api on load
  const fetchStoreData = async () => {
    setLoadingStore(true);
    try {
      const licRes = await api.get('/admin/license');
      if (licRes.data?.plan) {
        setActivePlan(licRes.data.plan);
      }
    } catch (err) {
      console.log('Failed fetching license details in mobile settings:', err);
    }

    try {
      const modRes = await api.get('/admin/modules');
      const mods = modRes.data?.modules || [];
      const waActive = mods.find((m: any) => m.key === 'inwhatsapp')?.is_active;
      setIsWhatsappModuleActive(!!waActive);
    } catch (err) {
      console.log('Failed fetching modules on mobile:', err);
    }

    try {
      const { data } = await api.get('/admin/store-settings');
      setStoreName(data.name || '');
      setStorePhone(data.phone || '');
      setStoreEmail(data.email || '');
      setStoreAddress(data.address || '');
      setStoreLogo(data.logo || '');

      const s = data.settings || {};
      
      // Business Type Settings
      setBusinessType(s.business_type || 'retail');
      setBusinessTypeLabel(s.business_type_label || '');
      setFnbOrderTypeEnabled(s.fnb_order_type_enabled !== false);
      setFnbTableEnabled(s.fnb_table_enabled !== false);
      setFnbTableCount(Number(s.fnb_table_count || 10));
      setFnbServiceCharge(Number(s.fnb_service_charge || 0));
      setSelfOrderQrisActive(s.self_order_qris_active !== false);

      // Receipt Settings
      setReceiptHeader(s.receipt_header || '');
      setReceiptFooter(s.receipt_footer || '');
      setSocialMedia(s.social_media || '');
      setReceiptShowAddress(s.receipt_show_address !== false);
      setReceiptShowPhone(s.receipt_show_phone !== false);
      setReceiptShowEmail(s.receipt_show_email === true);
      setReceiptShowLogo(s.receipt_show_logo !== false);

      // Print Feature Toggles
      setPrintReceipt(s.print_receipt !== false);
      setPrintQueue(s.print_queue !== false);
      setPrintKitchen(s.print_kitchen !== false);

      // Tax / PPN Settings
      setTaxEnabled(s.tax_enabled === true);
      setTaxRate(String(s.tax_rate ?? 0));
      setTaxType(s.tax_type || 'exclusive');
      setTaxLabel(s.tax_label || 'PPN');

      // Payment Methods Settings
      setPaymentCashActive(s.payment_cash_active !== false);
      setPaymentQrisManualActive(s.payment_qris_manual_active === true);
      setPaymentQrisManualImage(s.payment_qris_manual_image || '');
      setPaymentBankActive(s.payment_bank_active === true);
      setPaymentBankName(s.payment_bank_name || '');
      setPaymentBankAccountNumber(s.payment_bank_account_number || '');
      setPaymentBankAccountName(s.payment_bank_account_name || '');
      setPaymentIpaymuActive(s.payment_ipaymu_active === true);
      setPaymentDuitkuMerchantCode(s.payment_duitku_merchant_code || s.payment_ipaymu_va || '');
      setPaymentDuitkuApiKey(s.payment_duitku_api_key || s.payment_ipaymu_api_key || '');
      setPaymentDuitkuSandbox(s.payment_duitku_sandbox !== false);
      setPaymentQrisSharedActive(s.payment_qris_shared_active === true);
      setQrisStatus(data.qris_status || 'unverified');
      setHasSharedQris(!!data.has_shared_qris);

      // WhatsApp & Poin Settings
      setFonnteToken(s.fonnte_token || '');
      setBlastDelay(Number(s.blast_delay ?? 15));
      setSendReceiptWa(s.send_receipt_wa === true);
      setSendReceiptEmail(s.send_receipt_email === true);
      setEnableMemberPoints(s.enable_member_points === true);

    } catch (e) {
      console.log('Failed to fetch store settings', e);
    } finally {
      setLoadingStore(false);
    }
  };

  useEffect(() => {
    if (user && !isOwnerOrAdmin) {
      router.replace('/(tabs)');
      return;
    }

    const loadFonnte = async () => {
      const key = await SecureStore.getItemAsync('fonnte_api_key');
      const sender = await SecureStore.getItemAsync('wa_sender_number');
      if (key) setFonnteKey(key);
      if (sender) setWaSender(sender);
    };
    loadFonnte();
    fetchStoreData();

    api.get('/public/system-settings')
      .then(res => {
        setPublicSettings(res.data);
      })
      .catch((err) => {
        console.log('Failed fetching public settings in mobile store settings:', err);
      });
  }, [user]);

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

  // ─── Select and Upload Logo Toko ───
  const handlePickLogo = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      showAlert('Izin Ditolak', 'Aplikasi memerlukan izin galeri untuk memilih logo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8 });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const selectedUri = result.assets[0].uri;
      setUploadingLogo(true);
      try {
        const formData = new FormData();
        formData.append('logo', createFormFile(selectedUri));

        const { data } = await api.post('/admin/store-settings/logo', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (data.logo) {
          setStoreLogo(data.logo);
          showAlert('Sukses', 'Logo toko berhasil diperbarui!');
        }
      } catch (e: any) {
        showAlert('Gagal', e.response?.data?.message || 'Gagal mengunggah logo toko.');
      } finally {
        setUploadingLogo(false);
      }
    }
  };

  // ─── Pick and Upload QRIS Image ───
  const handlePickQris = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      showAlert('Izin Ditolak', 'Aplikasi memerlukan izin galeri untuk memilih QRIS.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8 });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const selectedUri = result.assets[0].uri;
      setUploadingQrisImage(true);
      try {
        const formData = new FormData();
        formData.append('qris_image', createFormFile(selectedUri));

        const { data } = await api.post('/admin/store-settings/qris-image', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        if (data.qris_image) {
          setPaymentQrisManualImage(data.qris_path || data.qris_image);
          showAlert('Sukses', 'Gambar QRIS manual berhasil diperbarui!');
        }
      } catch (e: any) {
        showAlert('Gagal', e.response?.data?.message || 'Gagal mengunggah gambar QRIS.');
      } finally {
        setUploadingQrisImage(false);
      }
    }
  };

  // ─── Update Store Details (Tenant Info) ───
  const handleUpdateStore = async () => {
    if (!storeName.trim()) {
      showAlert('Peringatan', 'Nama toko tidak boleh kosong.');
      return;
    }
    setUpdatingStore(true);
    try {
      await api.put('/admin/store-settings', {
        name: storeName,
        phone: storePhone,
        email: storeEmail,
        address: storeAddress,
        settings: {
          business_type: businessType,
          business_type_label: businessTypeLabel,
          fnb_order_type_enabled: fnbOrderTypeEnabled,
          fnb_table_enabled: fnbTableEnabled,
          fnb_table_count: fnbTableCount,
          fnb_service_charge: fnbServiceCharge,
          self_order_qris_active: selfOrderQrisActive,
          
          receipt_header: receiptHeader,
          receipt_footer: receiptFooter,
          social_media: socialMedia,
          receipt_show_address: receiptShowAddress,
          receipt_show_phone: receiptShowPhone,
          receipt_show_email: receiptShowEmail,
          receipt_show_logo: receiptShowLogo,
          
          tax_enabled: taxEnabled,
          tax_rate: parseFloat(taxRate || '0'),
          tax_type: taxType,
          tax_label: taxLabel,
          
          payment_cash_active: paymentCashActive,
          payment_qris_manual_active: paymentQrisManualActive,
          payment_qris_manual_image: paymentQrisManualImage,
          payment_bank_active: paymentBankActive,
          payment_bank_name: paymentBankName,
          payment_bank_account_number: paymentBankAccountNumber,
          payment_bank_account_name: paymentBankAccountName,
          payment_ipaymu_active: paymentIpaymuActive,
          payment_duitku_merchant_code: paymentDuitkuMerchantCode,
          payment_duitku_api_key: paymentDuitkuApiKey,
          payment_duitku_sandbox: paymentDuitkuSandbox,
          payment_qris_shared_active: paymentQrisSharedActive,
          
          fonnte_token: fonnteToken,
          blast_delay: blastDelay,
          send_receipt_wa: sendReceiptWa,
          send_receipt_email: sendReceiptEmail,
          enable_member_points: enableMemberPoints,

          print_receipt: printReceipt,
          print_queue: printQueue,
          print_kitchen: printKitchen }
      });

      showAlert('Sukses', 'Pengaturan toko berhasil disimpan!');
      router.back();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal menyimpan pengaturan toko.');
    } finally {
      setUpdatingStore(false);
    }
  };

  const handleTestInwhatsappConnection = async () => {
    setLoadingTest(true);
    try {
      const inwhatsappUrl = publicSettings?.inwhatsapp_url || 'https://inwhatsapp.inkasir.com';
      const response = await axios.post(
        `${inwhatsappUrl}/api/send?apiKey=inwhatsapp_secret`,
        {
          number: user?.phone || '081234567890',
          message: `Halo, ini adalah pesan uji dari aplikasi Owner InKasir POS. Integrasi WhatsApp Anda dengan InWhatsApp aktif dan bekerja dengan baik!`,
          sessionId: user?.tenant_id ? `tenant_${user.tenant_id}` : 'superadmin' }
      );

      if (response.data.success) {
        showAlert('Sukses', 'Koneksi berhasil! Pesan tes telah dimasukkan ke antrean InWhatsApp.');
      } else {
        showAlert('Gagal', `InWhatsApp mengembalikan respon error: ${response.data.error || 'Terjadi kesalahan'}`);
      }
    } catch (err: any) {
      showAlert('Gagal', 'Gagal menghubungi server InWhatsApp. Pastikan WhatsApp telah ditautkan dan server InWhatsApp Gateway port 5001 berjalan.');
    } finally {
      setLoadingTest(false);
    }
  };

  // ─── Printer Handlers (Store Settings) ───
  const handleScanPrintersInStoreSettings = async () => {
    setScanningPrinter(true);
    try {
      const list = await scanPrinters();
      setPrinterDevices(list);
      if (list.length === 0) {
        showAlert('Scan Selesai', 'Tidak ada printer Bluetooth ditemukan. Pastikan printer menyala.');
      }
    } catch (err: any) {
      showAlert('Gagal Scan', err.message || 'Gagal memindai Bluetooth.');
    } finally {
      setScanningPrinter(false);
    }
  };

  const handleConnectStorePrinter = async (device: any, role: 'cashier' | 'kitchen') => {
    setConnectingPrinterMac(device.mac_address);
    try {
      await connectToPrinter(device.mac_address);
      if (role === 'cashier') {
        await printerStore.setSelectedPrinter(device);
        await printerStore.setEnabled(true);
      } else {
        await printerStore.setSelectedKitchenPrinter(device);
        await printerStore.setKitchenEnabled(true);
      }
      showAlert('Tersambung', `Berhasil menyambungkan ke ${device.device_name}`);
    } catch (err: any) {
      showAlert('Gagal Sambung', err.message || 'Gagal terhubung ke printer.');
    } finally {
      setConnectingPrinterMac(null);
    }
  };

  const handleTestPrintInStore = async () => {
    setTestingPrint(true);
    try {
      await printTestPage(printerStore.paperSize);
      showAlert('Sukses', 'Halaman test berhasil dikirim ke printer!');
    } catch (err: any) {
      showAlert('Gagal Print', err.message || 'Gagal mencetak halaman test.');
    } finally {
      setTestingPrint(false);
    }
  };

  // Determine logo uri safely
  const logoUrl = storeLogo
    ? (storeLogo.startsWith('http') ? storeLogo : `${baseUrl}/storage/${storeLogo}`)
    : '';

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="dark" />

      {/* ── REDESIGNED WHITE HEADER WITH BACK BUTTON ── */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 8, padding: 4 }}>
            <MaterialCommunityIcons name="chevron-left" size={28} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.brandName}>Pengaturan Toko</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Sub Tab Navigation */}
        <View style={styles.tabsWrapper}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.tabsContainer}
          >
            {[
              { key: 'business', label: 'Jenis Usaha' },
              { key: 'info', label: 'Informasi Toko' },
              { key: 'receipt', label: 'Nota & Struk' },
              { key: 'payment', label: 'Metode Pembayaran' },
              { key: 'whatsapp_poin', label: 'Loyalitas & Struk' },
              { key: 'printer', label: 'Printer' },
            ].map((t) => (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabBtn, storeSubTab === t.key && styles.tabBtnActive]}
                onPress={() => setStoreSubTab(t.key as any)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabLabel, storeSubTab === t.key && styles.tabLabelActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 16 }}>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, width: '100%' }}>
            {loadingStore ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={BRAND} />
                <Text style={{ marginTop: 10, color: '#A39081', fontSize: 13, fontWeight: '600' }}>Memuat Detail Toko...</Text>
              </View>
            ) : (
              <>
                {storeSubTab === 'business' && (
                  // TAB 1: JENIS USAHA / MODE OPERASIONAL
                  <View style={{ paddingTop: 8 }}>
                    <Text style={styles.inputLabel}>Jenis Usaha / Mode Operasional</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      {[
                        { value: 'retail', label: 'Retail', icon: 'storefront-outline' },
                        { value: 'fnb', label: 'F&B (Resto)', icon: 'food-fork-drink' },
                        { value: 'salon', label: 'Salon/Jasa', icon: 'content-cut' },
                        { value: 'other', label: 'Lainnya', icon: 'dots-horizontal' },
                      ].map((item) => {
                        const isSel = businessType === item.value;
                        return (
                          <TouchableOpacity
                            key={item.value}
                            onPress={() => setBusinessType(item.value)}
                            style={{
                              flex: 1,
                              minWidth: '45%',
                              backgroundColor: isSel ? '#FEF0ED' : '#FDFCFB',
                              borderWidth: 1.2,
                              borderColor: isSel ? BRAND : '#F4EAE1',
                              borderRadius: 10,
                              padding: 12,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 8 }}
                          >
                            <MaterialCommunityIcons name={item.icon as any} size={20} color={isSel ? BRAND : '#A39081'} />
                            <Text style={{ fontSize: 12, fontWeight: '700', color: isSel ? BRAND : '#2A1C15' }}>{item.label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={styles.inputLabel}>Label Kustom Jenis Usaha</Text>
                    <TextInput
                      style={styles.textInput}
                      value={businessTypeLabel}
                      onChangeText={setBusinessTypeLabel}
                      placeholder="Contoh: Butik, Cafe, Barber..."
                      placeholderTextColor="#A39081"
                    />

                    {businessType === 'fnb' && (
                      <View style={{ marginTop: 8, padding: 10, backgroundColor: '#FFF7ED', borderRadius: 10, borderWidth: 1.2, borderColor: '#FED7AA', marginBottom: 14 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: BRAND, marginBottom: 10 }}>Konfigurasi F&B (Restoran)</Text>
                        
                        {/* Toggle FnB Order Type */}
                        <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 10 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>Dine In / Takeaway</Text>
                            <Text style={styles.toggleSub}>Aktifkan pilihan jenis pesanan di kasir.</Text>
                          </View>
                          <TouchableOpacity 
                            onPress={() => setFnbOrderTypeEnabled(!fnbOrderTypeEnabled)}
                            activeOpacity={0.8}
                            style={[styles.toggleBtn, { backgroundColor: fnbOrderTypeEnabled ? BRAND : '#E2E8F0' }]}
                          >
                            <View style={[styles.toggleCircle, { transform: [{ translateX: fnbOrderTypeEnabled ? 18 : 2 }] }]} />
                          </TouchableOpacity>
                        </View>


                        {/* Toggle FnB Table */}
                        <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 10 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>Sistem Meja</Text>
                            <Text style={styles.toggleSub}>Gunakan nomor meja untuk pesanan pelanggan.</Text>
                          </View>
                          <TouchableOpacity 
                            onPress={() => setFnbTableEnabled(!fnbTableEnabled)}
                            activeOpacity={0.8}
                            style={[styles.toggleBtn, { backgroundColor: fnbTableEnabled ? BRAND : '#E2E8F0' }]}
                          >
                            <View style={[styles.toggleCircle, { transform: [{ translateX: fnbTableEnabled ? 18 : 2 }] }]} />
                          </TouchableOpacity>
                        </View>

                        {fnbTableEnabled && (
                          <>
                            <Text style={styles.inputLabel}>Jumlah Meja</Text>
                            <TextInput
                              style={[styles.textInput, { backgroundColor: '#fff' }]}
                              value={String(fnbTableCount)}
                              onChangeText={(val) => setFnbTableCount(Number(val.replace(/[^0-9]/g, '')) || 0)}
                              placeholder="Masukkan jumlah meja..."
                              placeholderTextColor="#A39081"
                              keyboardType="number-pad"
                            />
                          </>
                        )}

                        <Text style={styles.inputLabel}>Biaya Layanan / Service Charge (%)</Text>
                        <TextInput
                          style={[styles.textInput, { backgroundColor: '#fff', marginBottom: 0 }]}
                          value={String(fnbServiceCharge)}
                          onChangeText={(val) => setFnbServiceCharge(Number(val.replace(/[^0-9]/g, '')) || 0)}
                          placeholder="Contoh: 5..."
                          placeholderTextColor="#A39081"
                          keyboardType="number-pad"
                        />
                      </View>
                    )}
                  </View>
                )}

                {storeSubTab === 'info' && (
                  // TAB 2: INFORMASI TOKO & UPLOAD LOGO
                  <View style={{ paddingTop: 8 }}>
                    {/* Logo Toko Area */}
                    <View style={styles.logoSection}>
                      <Text style={styles.inputLabel}>Logo Bisnis / Toko</Text>
                      <View style={styles.logoWrapper}>
                        {uploadingLogo ? (
                          <View style={[styles.logoImage, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4EAE1' }]}>
                            <ActivityIndicator size="small" color={BRAND} />
                          </View>
                        ) : logoUrl ? (
                          <Image source={{ uri: logoUrl }} style={styles.logoImage} />
                        ) : (
                          <View style={styles.logoPlaceholder}>
                            <MaterialCommunityIcons name="store-outline" size={32} color="#CDBEB3" />
                            <Text style={{ fontSize: 10, color: '#A39081', fontWeight: '700', marginTop: 4 }}>Belum ada logo</Text>
                          </View>
                        )}
                        <TouchableOpacity style={styles.editLogoBtn} activeOpacity={0.85} onPress={handlePickLogo}>
                          <MaterialCommunityIcons name="camera" size={14} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Text Fields */}
                    <Text style={styles.inputLabel}>Nama Bisnis / Toko</Text>
                    <TextInput
                      style={styles.textInput}
                      value={storeName}
                      onChangeText={setStoreName}
                      placeholder="Masukkan nama toko..."
                      placeholderTextColor="#A39081"
                    />

                    <Text style={styles.inputLabel}>Telepon Toko</Text>
                    <TextInput
                      style={styles.textInput}
                      value={storePhone}
                      onChangeText={setStorePhone}
                      placeholder="Format: 0812xxxx"
                      placeholderTextColor="#A39081"
                      keyboardType="phone-pad"
                    />

                    <Text style={styles.inputLabel}>Email Toko</Text>
                    <TextInput
                      style={styles.textInput}
                      value={storeEmail}
                      onChangeText={setStoreEmail}
                      placeholder="Format: info@toko.com"
                      placeholderTextColor="#A39081"
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />

                    <Text style={styles.inputLabel}>Alamat Lengkap</Text>
                    <TextInput
                      style={[styles.textInput, { height: 70, textAlignVertical: 'top', paddingTop: 10 }]}
                      value={storeAddress}
                      onChangeText={setStoreAddress}
                      placeholder="Masukkan alamat lengkap toko..."
                      placeholderTextColor="#A39081"
                      multiline
                    />
                  </View>
                )}

                {storeSubTab === 'receipt' && (
                  // TAB 3: NOTA & STRUK CONFIG
                  <View style={{ paddingTop: 8 }}>
                    <Text style={styles.sectionSubtitle}>
                      Sesuaikan tampilan informasi dan tulisan yang akan dicetak pada nota/struk belanja pelanggan.
                    </Text>

                    {/* Toggle Show Logo */}
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>Tampilkan Logo Toko</Text>
                        <Text style={styles.toggleSub}>Cetak logo di bagian atas nota.</Text>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setReceiptShowLogo(!receiptShowLogo)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: receiptShowLogo ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: receiptShowLogo ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>

                    {/* Toggle Show Address */}
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>Tampilkan Alamat Toko</Text>
                        <Text style={styles.toggleSub}>Cetak alamat lengkap toko di bagian atas nota.</Text>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setReceiptShowAddress(!receiptShowAddress)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: receiptShowAddress ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: receiptShowAddress ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>

                    {/* Toggle Show Phone */}
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>Tampilkan Telepon Toko</Text>
                        <Text style={styles.toggleSub}>Cetak nomor telepon toko di bagian atas nota.</Text>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setReceiptShowPhone(!receiptShowPhone)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: receiptShowPhone ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: receiptShowPhone ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>

                    {/* Toggle Show Email */}
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>Tampilkan Email Toko</Text>
                        <Text style={styles.toggleSub}>Cetak email toko di bagian atas nota.</Text>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setReceiptShowEmail(!receiptShowEmail)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: receiptShowEmail ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: receiptShowEmail ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.inputLabel}>Deskripsi Atas (Header Struk)</Text>
                    <TextInput
                      style={[styles.textInput, { height: 60, textAlignVertical: 'top', paddingTop: 8 }]}
                      value={receiptHeader}
                      onChangeText={setReceiptHeader}
                      placeholder="Contoh: Selamat Datang / Promo Hari Ini..."
                      placeholderTextColor="#A39081"
                      multiline
                    />

                    <Text style={styles.inputLabel}>Deskripsi Bawah (Footer Struk)</Text>
                    <TextInput
                      style={[styles.textInput, { height: 60, textAlignVertical: 'top', paddingTop: 8 }]}
                      value={receiptFooter}
                      onChangeText={setReceiptFooter}
                      placeholder="Contoh: Barang yang sudah dibeli tidak dapat ditukar..."
                      placeholderTextColor="#A39081"
                      multiline
                    />

                    <Text style={styles.inputLabel}>Media Sosial Toko</Text>
                    <TextInput
                      style={styles.textInput}
                      value={socialMedia}
                      onChangeText={setSocialMedia}
                      placeholder="Contoh: @tokokita.id"
                      placeholderTextColor="#A39081"
                    />

                    {/* Tax / PPN Settings */}
                    <View style={{ marginTop: 8, padding: 12, backgroundColor: '#F0FDF4', borderRadius: 10, borderWidth: 1.2, borderColor: '#BBF7D0', marginBottom: 14 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#16A34A', marginBottom: 10 }}>Pajak & Biaya Tambahan (PPN)</Text>
                      
                      <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 10 }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.toggleTitle}>Aktifkan Pajak</Text>
                          <Text style={styles.toggleSub}>Hitung pajak untuk setiap transaksi.</Text>
                        </View>
                        <TouchableOpacity 
                          onPress={() => setTaxEnabled(!taxEnabled)}
                          activeOpacity={0.8}
                          style={[styles.toggleBtn, { backgroundColor: taxEnabled ? '#16A34A' : '#E2E8F0' }]}
                        >
                          <View style={[styles.toggleCircle, { transform: [{ translateX: taxEnabled ? 18 : 2 }] }]} />
                        </TouchableOpacity>
                      </View>

                      {taxEnabled && (
                        <>
                          <Text style={styles.inputLabel}>Label Pajak</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff' }]}
                            value={taxLabel}
                            onChangeText={setTaxLabel}
                            placeholder="Contoh: PPN, PB1..."
                            placeholderTextColor="#A39081"
                          />

                          <Text style={styles.inputLabel}>Tarif Pajak (%)</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff' }]}
                            value={taxRate}
                            onChangeText={(val) => setTaxRate(val.replace(/[^0-9.]/g, ''))}
                            placeholder="Contoh: 11..."
                            placeholderTextColor="#A39081"
                            keyboardType="numeric"
                          />

                          <Text style={styles.inputLabel}>Jenis Pajak</Text>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            {[
                              { value: 'exclusive', label: 'Exclusive' },
                              { value: 'inclusive', label: 'Inclusive' },
                            ].map((item) => {
                              const isSel = taxType === item.value;
                              return (
                                <TouchableOpacity
                                  key={item.value}
                                  onPress={() => setTaxType(item.value)}
                                  style={{
                                    flex: 1,
                                    backgroundColor: isSel ? '#E8F5E9' : '#fff',
                                    borderWidth: 1.2,
                                    borderColor: isSel ? '#16A34A' : '#F4EAE1',
                                    borderRadius: 8,
                                    padding: 10,
                                    alignItems: 'center',
                                    justifyContent: 'center' }}
                                >
                                  <Text style={{ fontSize: 11, fontWeight: '800', textAlign: 'center', color: isSel ? '#16A34A' : '#2A1C15' }}>{item.label}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </>
                      )}
                    </View>

                    {/* F&B Print Toggles — hanya tampil jika jenis usaha F&B */}
                    {businessType === 'fnb' && (
                      <View style={{ marginTop: 0, padding: 12, backgroundColor: '#FFF7ED', borderRadius: 10, borderWidth: 1.2, borderColor: '#FED7AA', marginBottom: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                          <MaterialCommunityIcons name="food-fork-drink" size={16} color={BRAND} />
                          <Text style={{ fontSize: 12, fontWeight: '800', color: BRAND }}>Cetak F&B (Resto / Kafe)</Text>
                        </View>

                        {/* Toggle: Cetak Nomor Antrian */}
                        <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 10 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>Cetak Nomor Antrian</Text>
                            <Text style={styles.toggleSub}>Cetak slip nomor antrian untuk pelanggan resto/kafe.</Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => setPrintQueue(!printQueue)}
                            activeOpacity={0.8}
                            style={[styles.toggleBtn, { backgroundColor: printQueue ? BRAND : '#E2E8F0' }]}
                          >
                            <View style={[styles.toggleCircle, { transform: [{ translateX: printQueue ? 18 : 2 }] }]} />
                          </TouchableOpacity>
                        </View>

                        {/* Toggle: Cetak Nota Dapur */}
                        <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 0 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>Cetak Nota Dapur</Text>
                            <Text style={styles.toggleSub}>Cetak slip pesanan ke dapur/koki secara otomatis.</Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => setPrintKitchen(!printKitchen)}
                            activeOpacity={0.8}
                            style={[styles.toggleBtn, { backgroundColor: printKitchen ? BRAND : '#E2E8F0' }]}
                          >
                            <View style={[styles.toggleCircle, { transform: [{ translateX: printKitchen ? 18 : 2 }] }]} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                )}

                {storeSubTab === 'payment' && (
                  // TAB 4: METODE PEMBAYARAN
                  <View style={{ paddingTop: 8 }}>
                    <Text style={styles.sectionSubtitle}>
                      Aktifkan metode pembayaran yang ingin tersedia di kasir.
                    </Text>

                    {/* Tunai */}
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <MaterialCommunityIcons name="cash" size={24} color="#16A34A" />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.toggleTitle}>Tunai (Cash)</Text>
                          <Text style={styles.toggleSub}>Menerima pembayaran tunai langsung.</Text>
                        </View>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setPaymentCashActive(!paymentCashActive)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: paymentCashActive ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: paymentCashActive ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>

                    {/* QRIS Manual */}
                    <View style={[styles.toggleRow, { flexDirection: 'column', alignItems: 'stretch' }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: paymentQrisManualActive ? 12 : 0 }}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <MaterialCommunityIcons name="qrcode" size={24} color="#7C3AED" />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>QRIS Manual</Text>
                            <Text style={styles.toggleSub}>Tampilkan gambar QRIS toko Anda.</Text>
                          </View>
                        </View>
                        <TouchableOpacity 
                          onPress={() => setPaymentQrisManualActive(!paymentQrisManualActive)}
                          activeOpacity={0.8}
                          style={[styles.toggleBtn, { backgroundColor: paymentQrisManualActive ? BRAND : '#E2E8F0' }]}
                        >
                          <View style={[styles.toggleCircle, { transform: [{ translateX: paymentQrisManualActive ? 18 : 2 }] }]} />
                        </TouchableOpacity>
                      </View>

                      {paymentQrisManualActive && (
                        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 12 }}>
                          {paymentQrisManualImage ? (
                            <Image
                              source={{ uri: paymentQrisManualImage.startsWith('http') ? paymentQrisManualImage : `${baseUrl}/storage/${paymentQrisManualImage}` }}
                              style={{ width: 80, height: 80, borderRadius: 8, borderWidth: 1.5, borderColor: '#F4EAE1' }}
                            />
                          ) : (
                            <View style={{ width: 80, height: 80, borderRadius: 8, borderWidth: 1.5, borderColor: '#F4EAE1', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', backgroundColor: '#FDFCFB' }}>
                              <MaterialCommunityIcons name="qrcode-scan" size={24} color="#CDBEB3" />
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <TouchableOpacity
                              onPress={handlePickQris}
                              disabled={uploadingQrisImage}
                              style={{ backgroundColor: '#F5F3FF', borderWidth: 1.2, borderColor: '#DDD6FE', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                            >
                              {uploadingQrisImage ? (
                                <ActivityIndicator size="small" color="#7C3AED" />
                              ) : (
                                <Text style={{ fontSize: 11, fontWeight: '800', color: '#7C3AED' }}>Upload Gambar QRIS</Text>
                              )}
                            </TouchableOpacity>
                            <Text style={{ fontSize: 9, color: '#A39081', marginTop: 4, fontWeight: '500' }}>Gunakan format JPG/PNG/WebP maks 2MB.</Text>
                          </View>
                        </View>
                      )}
                    </View>

                    {/* Transfer Bank Manual */}
                    <View style={[styles.toggleRow, { flexDirection: 'column', alignItems: 'stretch' }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: paymentBankActive ? 12 : 0 }}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <MaterialCommunityIcons name="bank" size={24} color="#0891B2" />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>Transfer Bank Manual</Text>
                            <Text style={styles.toggleSub}>Tampilkan nomor rekening tujuan transfer.</Text>
                          </View>
                        </View>
                        <TouchableOpacity 
                          onPress={() => setPaymentBankActive(!paymentBankActive)}
                          activeOpacity={0.8}
                          style={[styles.toggleBtn, { backgroundColor: paymentBankActive ? BRAND : '#E2E8F0' }]}
                        >
                          <View style={[styles.toggleCircle, { transform: [{ translateX: paymentBankActive ? 18 : 2 }] }]} />
                        </TouchableOpacity>
                      </View>

                      {paymentBankActive && (
                        <View style={{ borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 12, gap: 10 }}>
                          <Text style={styles.inputLabel}>Nama Bank</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff', marginBottom: 0 }]}
                            value={paymentBankName}
                            onChangeText={setPaymentBankName}
                            placeholder="Contoh: BCA, Mandiri..."
                            placeholderTextColor="#A39081"
                          />

                          <Text style={styles.inputLabel}>Nomor Rekening</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff', marginBottom: 0 }]}
                            value={paymentBankAccountNumber}
                            onChangeText={setPaymentBankAccountNumber}
                            placeholder="Contoh: 1234567890..."
                            placeholderTextColor="#A39081"
                            keyboardType="number-pad"
                          />

                          <Text style={styles.inputLabel}>Atas Nama (Pemilik Rekening)</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff', marginBottom: 0 }]}
                            value={paymentBankAccountName}
                            onChangeText={setPaymentBankAccountName}
                            placeholder="Contoh: Budi Santoso..."
                            placeholderTextColor="#A39081"
                          />
                        </View>
                      )}
                    </View>

                    {/* QRIS Terpusat (InKasir) */}
                    <View style={[styles.toggleRow, { flexDirection: 'column', alignItems: 'stretch', backgroundColor: '#FFF7ED', borderColor: '#FED7AA', marginBottom: 16, borderRadius: 10, borderWidth: 1, padding: 12 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <MaterialCommunityIcons name="security" size={24} color="#F97316" />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.toggleTitle, { color: '#C2410C' }]}>QRIS Terpusat (InKasir)</Text>
                            <Text style={[styles.toggleSub, { color: '#EA580C' }]}>QRIS otomatis instan terpusat.</Text>
                            {(!hasSharedQris || qrisStatus !== 'approved') && (
                              <Text style={{ fontSize: 10, color: '#EF4444', marginTop: 4, fontWeight: 'bold' }}>
                                ⚠️ Terkunci: Butuh KYC Approved & lisensi Premium.
                              </Text>
                            )}
                          </View>
                        </View>
                        <TouchableOpacity 
                          onPress={() => {
                            if (!hasSharedQris || qrisStatus !== 'approved') {
                              showAlert(
                                '🔒 Fitur Terkunci',
                                'Paket lisensi Anda harus mendukung QRIS Terpusat dan status KYC harus Disetujui (Approved) oleh Super Admin.'
                              );
                              return;
                            }
                            setPaymentQrisSharedActive(!paymentQrisSharedActive);
                          }}
                          disabled={!hasSharedQris || qrisStatus !== 'approved'}
                          activeOpacity={0.8}
                          style={[styles.toggleBtn, { backgroundColor: paymentQrisSharedActive ? BRAND : '#E2E8F0', opacity: (!hasSharedQris || qrisStatus !== 'approved') ? 0.5 : 1 }]}
                        >
                          <View style={[styles.toggleCircle, { transform: [{ translateX: paymentQrisSharedActive ? 18 : 2 }] }]} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Duitku Gateway */}
                    <View style={[styles.toggleRow, { flexDirection: 'column', alignItems: 'stretch', backgroundColor: '#FFFBEB', borderColor: '#FBBF24' }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: paymentIpaymuActive ? 12 : 0 }}>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <MaterialCommunityIcons name="web" size={24} color="#D97706" />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.toggleTitle, { color: '#92400E' }]}>QRIS / Online via Duitku</Text>
                            <Text style={[styles.toggleSub, { color: '#B45309' }]}>Pembayaran online terverifikasi otomatis.</Text>
                          </View>
                        </View>
                        <TouchableOpacity 
                          onPress={() => setPaymentIpaymuActive(!paymentIpaymuActive)}
                          activeOpacity={0.8}
                          style={[styles.toggleBtn, { backgroundColor: paymentIpaymuActive ? BRAND : '#E2E8F0' }]}
                        >
                          <View style={[styles.toggleCircle, { transform: [{ translateX: paymentIpaymuActive ? 18 : 2 }] }]} />
                        </TouchableOpacity>
                      </View>

                      {paymentIpaymuActive && (
                        <View style={{ borderTopWidth: 1, borderTopColor: '#FBBF24', paddingTop: 12, gap: 10 }}>
                          {publicSettings?.tutorial_duitku_url ? (
                            <TouchableOpacity
                              onPress={() => Linking.openURL(publicSettings.tutorial_duitku_url)}
                              style={{
                                backgroundColor: '#FEF3C7',
                                borderWidth: 1,
                                borderColor: '#F59E0B',
                                borderRadius: 8,
                                padding: 10,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                marginBottom: 4 }}
                            >
                              <MaterialCommunityIcons name="information" size={18} color="#D97706" />
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: '#92400E' }}>Butuh bantuan?</Text>
                                <Text style={{ fontSize: 10, color: '#B45309', textDecorationLine: 'underline', marginTop: 1 }}>
                                  Klik disini untuk mempelajari Tutorial Cara Pemakaian Duitku
                                </Text>
                              </View>
                            </TouchableOpacity>
                          ) : null}
                          <Text style={[styles.inputLabel, { color: '#92400E' }]}>Duitku Merchant Code</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff', marginBottom: 0 }]}
                            value={paymentDuitkuMerchantCode}
                            onChangeText={setPaymentDuitkuMerchantCode}
                            placeholder="Duitku Merchant Code Anda..."
                            placeholderTextColor="#A39081"
                          />

                          <Text style={[styles.inputLabel, { color: '#92400E' }]}>Duitku API Key (Merchant Key)</Text>
                          <TextInput
                            style={[styles.textInput, { backgroundColor: '#fff', marginBottom: 0 }]}
                            value={paymentDuitkuApiKey}
                            onChangeText={setPaymentDuitkuApiKey}
                            placeholder="API Key dari dashboard Duitku..."
                            placeholderTextColor="#A39081"
                            secureTextEntry
                          />

                          {/* Sandbox switch */}
                          <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 0 }]}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.toggleTitle}>Mode Sandbox (Testing)</Text>
                              <Text style={styles.toggleSub}>Aktifkan untuk mencoba tanpa uang sungguhan.</Text>
                            </View>
                            <TouchableOpacity 
                              onPress={() => setPaymentDuitkuSandbox(!paymentDuitkuSandbox)}
                              activeOpacity={0.8}
                              style={[styles.toggleBtn, { backgroundColor: paymentDuitkuSandbox ? BRAND : '#E2E8F0' }]}
                            >
                              <View style={[styles.toggleCircle, { transform: [{ translateX: paymentDuitkuSandbox ? 18 : 2 }] }]} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {storeSubTab === 'whatsapp_poin' && (
                  // TAB 5: LOYALITAS & STRUK
                  <View style={{ paddingTop: 8 }}>
                    <Text style={styles.sectionSubtitle}>
                      Otomatisasi pengiriman nota belanja via Email & loyalitas poin member secara real-time.
                    </Text>

                    {/* Kirim Nota Email */}
                    <Text style={styles.inputLabel}>Pengiriman Nota Otomatis</Text>
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>Kirim Nota via Email</Text>
                        <Text style={styles.toggleSub}>Kirim struk digital otomatis ke member via Email.</Text>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setSendReceiptEmail(!sendReceiptEmail)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: sendReceiptEmail ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: sendReceiptEmail ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>

                    {/* Loyalty Member Points Toggle */}
                    <Text style={[styles.inputLabel, { marginTop: 4 }]}>Sistem Loyalitas Pelanggan</Text>
                    <View style={[styles.toggleRow, { backgroundColor: '#FFFBEB', borderColor: '#FBBF24' }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.toggleTitle, { color: '#92400E' }]}>Aktifkan Poin Member</Text>
                        <Text style={[styles.toggleSub, { color: '#B45309' }]}>Akumulasi poin belanja member di kasir.</Text>
                      </View>
                      <TouchableOpacity 
                        onPress={() => setEnableMemberPoints(!enableMemberPoints)}
                        activeOpacity={0.8}
                        style={[styles.toggleBtn, { backgroundColor: enableMemberPoints ? BRAND : '#E2E8F0' }]}
                      >
                        <View style={[styles.toggleCircle, { transform: [{ translateX: enableMemberPoints ? 18 : 2 }] }]} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {storeSubTab === 'printer' && (
                  <View style={{ paddingTop: 8 }}>
                    <Text style={[styles.sectionSubtitle, { marginBottom: 16 }]}>
                      Konfigurasi printer thermal Bluetooth untuk mencetak struk, nota antrian, dan pesanan dapur.
                    </Text>

                    {/* Toggle Enable Printer */}
                    <View style={styles.toggleRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>Aktifkan Printer Kasir</Text>
                        <Text style={styles.toggleSub}>Gunakan printer thermal untuk mencetak struk setiap transaksi.</Text>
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
                            <Text style={styles.toggleTitle}>Cetak Struk Otomatis</Text>
                            <Text style={styles.toggleSub}>Langsung cetak struk setelah transaksi berhasil tanpa konfirmasi.</Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => printerStore.setAutoPrint(!printerStore.isAutoPrint)}
                            activeOpacity={0.8}
                            style={[styles.toggleBtn, { backgroundColor: printerStore.isAutoPrint ? BRAND : '#E2E8F0' }]}
                          >
                            <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isAutoPrint ? 18 : 2 }] }]} />
                          </TouchableOpacity>
                        </View>

                        {/* Paper Width */}
                        <Text style={styles.inputLabel}>Lebar Kertas Printer Kasir</Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
                          {[{ key: '58mm', label: '58 mm (Standar)' }, { key: '80mm', label: '80 mm (Lebar)' }].map(sz => (
                            <TouchableOpacity
                              key={sz.key}
                              onPress={() => printerStore.setPaperSize(sz.key as any)}
                              style={{
                                flex: 1, paddingVertical: 12, borderRadius: 10,
                                borderWidth: 1.5, alignItems: 'center',
                                backgroundColor: printerStore.paperSize === sz.key ? '#FEF0ED' : '#FAFAFA',
                                borderColor: printerStore.paperSize === sz.key ? BRAND : '#E2E8F0' }}
                            >
                              <Text style={{ fontSize: 13, fontWeight: '700', color: printerStore.paperSize === sz.key ? BRAND : '#4B5563' }}>
                                {sz.label}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>

                        {/* Kitchen Printer Section */}
                        <View style={{ padding: 12, backgroundColor: '#F3E8FF', borderRadius: 10, borderWidth: 1.2, borderColor: '#E9D5FF', marginBottom: 14 }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#7C3AED', marginBottom: 10 }}>Printer Dapur (Kitchen Printer)</Text>

                          <View style={[styles.toggleRow, { backgroundColor: '#fff', marginBottom: 10 }]}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.toggleTitle}>Aktifkan Printer Dapur</Text>
                              <Text style={styles.toggleSub}>Cetak pesanan otomatis ke printer di dapur/bar.</Text>
                            </View>
                            <TouchableOpacity
                              onPress={() => printerStore.setKitchenEnabled(!printerStore.isKitchenEnabled)}
                              activeOpacity={0.8}
                              style={[styles.toggleBtn, { backgroundColor: printerStore.isKitchenEnabled ? '#7C3AED' : '#E2E8F0' }]}
                            >
                              <View style={[styles.toggleCircle, { transform: [{ translateX: printerStore.isKitchenEnabled ? 18 : 2 }] }]} />
                            </TouchableOpacity>
                          </View>

                          {printerStore.isKitchenEnabled && (
                            <>
                              <Text style={styles.inputLabel}>Lebar Kertas Printer Dapur</Text>
                              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 0 }}>
                                {[{ key: '58mm', label: '58 mm' }, { key: '80mm', label: '80 mm' }].map(sz => (
                                  <TouchableOpacity
                                    key={sz.key}
                                    onPress={() => printerStore.setKitchenPaperSize(sz.key as any)}
                                    style={{
                                      flex: 1, paddingVertical: 10, borderRadius: 8,
                                      borderWidth: 1.5, alignItems: 'center',
                                      backgroundColor: printerStore.kitchenPaperSize === sz.key ? '#EDE9FE' : '#fff',
                                      borderColor: printerStore.kitchenPaperSize === sz.key ? '#7C3AED' : '#E2E8F0' }}
                                  >
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: printerStore.kitchenPaperSize === sz.key ? '#7C3AED' : '#4B5563' }}>
                                      {sz.label}
                                    </Text>
                                  </TouchableOpacity>
                                ))}
                              </View>
                            </>
                          )}
                        </View>

                        {/* Bluetooth Scan */}
                        <Text style={styles.inputLabel}>Koneksi Printer Bluetooth</Text>
                        <TouchableOpacity
                          onPress={handleScanPrintersInStoreSettings}
                          disabled={scanningPrinter}
                          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#EFF6FF', borderWidth: 1.2, borderColor: '#BFDBFE', borderRadius: 10, paddingVertical: 12, marginBottom: 12 }}
                        >
                          {scanningPrinter
                            ? <ActivityIndicator size="small" color="#3B82F6" />
                            : <MaterialCommunityIcons name="bluetooth-audio" size={18} color="#3B82F6" />
                          }
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#3B82F6' }}>
                            {scanningPrinter ? 'Memindai...' : 'Scan Printer Bluetooth'}
                          </Text>
                        </TouchableOpacity>

                        {printerDevices.length > 0 && (
                          <View style={{ marginBottom: 14 }}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#6B7280', letterSpacing: 0.5, marginBottom: 8 }}>PRINTER DITEMUKAN</Text>
                            {printerDevices.map((device: any) => (
                              <View key={device.mac_address} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10, padding: 12, marginBottom: 8, gap: 10 }}>
                                <MaterialCommunityIcons name="printer-wireless" size={20} color={BRAND} />
                                <View style={{ flex: 1 }}>
                                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>{device.device_name}</Text>
                                  <Text style={{ fontSize: 11, color: '#8A7A71' }}>{device.mac_address}</Text>
                                </View>
                                <View style={{ gap: 6 }}>
                                  <TouchableOpacity
                                    onPress={() => handleConnectStorePrinter(device, 'cashier')}
                                    disabled={connectingPrinterMac === device.mac_address}
                                    style={{ backgroundColor: '#FEF0ED', borderWidth: 1, borderColor: BRAND, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                                  >
                                    <Text style={{ fontSize: 10, fontWeight: '800', color: BRAND }}>Kasir</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => handleConnectStorePrinter(device, 'kitchen')}
                                    disabled={connectingPrinterMac === device.mac_address}
                                    style={{ backgroundColor: '#F3E8FF', borderWidth: 1, borderColor: '#7C3AED', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                                  >
                                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#7C3AED' }}>Dapur</Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                            ))}
                          </View>
                        )}

                        {/* Printer yang terpilih */}
                        {printerStore.selectedPrinter && (
                          <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1.2, borderColor: '#A7F3D0', borderRadius: 10, padding: 12, marginBottom: 12 }}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#065F46', marginBottom: 4 }}>PRINTER KASIR AKTIF</Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>{printerStore.selectedPrinter.device_name}</Text>
                          </View>
                        )}

                        {/* Test Print */}
                        <TouchableOpacity
                          onPress={handleTestPrintInStore}
                          disabled={testingPrint || !printerStore.selectedPrinter}
                          style={{
                            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                            backgroundColor: printerStore.selectedPrinter ? BRAND : '#F3F4F6',
                            borderRadius: 10, paddingVertical: 12, opacity: printerStore.selectedPrinter ? 1 : 0.5
                          }}
                        >
                          {testingPrint
                            ? <ActivityIndicator size="small" color="#fff" />
                            : <MaterialCommunityIcons name="printer-check" size={18} color={printerStore.selectedPrinter ? '#fff' : '#9CA3AF'} />
                          }
                          <Text style={{ fontSize: 13, fontWeight: '700', color: printerStore.selectedPrinter ? '#fff' : '#9CA3AF' }}>
                            {testingPrint ? 'Mencetak...' : 'Test Print Struk'}
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </>
            )}
          </ScrollView>

          <View style={[styles.btnRow, { marginTop: 16, marginBottom: Platform.OS === 'ios' ? 40 : 24 }]}>
            <TouchableOpacity 
              style={[styles.modalActionBtn, { backgroundColor: BRAND, flex: 1.2 }]}
              onPress={handleUpdateStore}
              disabled={updatingStore || loadingStore}
            >
              {updatingStore ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.modalActionText}>Simpan Semua Pengaturan</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalActionBtn, { backgroundColor: '#FFF7ED', borderWidth: 1.2, borderColor: '#FED7AA', flex: 1 }]}
              onPress={() => router.back()}
            >
              <Text style={[styles.modalActionText, { color: BRAND }]}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  // REDESIGNED WHITE HEADER (100% matched to index.tsx)
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1' },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8 },
  brandName: {
    fontSize: 22,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: -0.5 },

  // Store Settings (InWhatsApp API Layout)
  sectionSubtitle: {
    fontSize: 11,
    color: '#5C4A41',
    lineHeight: 16,
    marginBottom: 14,
    fontWeight: '500' },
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

  // SEGMENTED TAB CAPSULES (Header Slider)
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1' },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: '#F5EAE4' },
  tabBtn: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16 },
  tabBtnActive: {
    backgroundColor: '#FFF5EB' },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A7A71' },
  tabLabelActive: {
    color: BRAND,
    fontWeight: '800' },

  // Tab Menu Styles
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
    color: '#FFFFFF' },

  // Logo Section Styles
  logoSection: {
    alignItems: 'center',
    marginBottom: 16 },
  logoWrapper: {
    position: 'relative',
    marginTop: 6 },
  logoImage: {
    width: 80,
    height: 80,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#F4EAE1',
    backgroundColor: '#FFF7ED' },
  logoPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#F4EAE1',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FDFCFB' },
  editLogoBtn: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff' } });
