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
  Linking,
  StatusBar as RNStatusBar,
  KeyboardAvoidingView,
  Image,
  Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import api from '../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showAlert } from '../utils/showAlert';
import { useAuthStore } from '../store/authStore';

import * as WebBrowser from 'expo-web-browser';
import { WebView } from 'react-native-webview';

const BRAND = '#f06209';
const BG = '#FDFCFB';

export default function ModulesScreen() {
  const router = useRouter();
  const { token, user } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [modules, setModules] = useState<any[]>([]);
  const [storeSettings, setStoreSettings] = useState<any>(null);
  const [publicSettings, setPublicSettings] = useState<any>(null);
  const [tenantSlug, setTenantSlug] = useState('');

  // InWhatsApp Gateway States
  const [blastDelay, setBlastDelay] = useState(15);
  const [sendReceiptWa, setSendReceiptWa] = useState(false);
  const [loadingTest, setLoadingTest] = useState(false);

  // Connection Info State
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [connectionInfo, setConnectionInfo] = useState<any>(null);

  // Layout navigation state
  const [showSettings, setShowSettings] = useState(false);

  // Activation modal state
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);
  const [selectedCycle, setSelectedCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [activating, setActivating] = useState(false);
  const [selectedModule, setSelectedModule] = useState<any>(null);
  
  // Payment QRIS / VA modal states
  const [showPaymentQrModal, setShowPaymentQrModal] = useState(false);
  const [paymentQrData, setPaymentQrData] = useState<any>(null); // { qr_string, va_number, payment_method, amount, merchant_ref, module_name }

  const [paymentChannels, setPaymentChannels] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string>('NQ'); // Default to QRIS 'NQ'
  const [loadingChannels, setLoadingChannels] = useState(false);

  // Web Payment Modal states
  const [showWebPaymentModal, setShowWebPaymentModal] = useState(false);
  const [paymentUrlToLoad, setPaymentUrlToLoad] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Fetch modules list
      const modRes = await api.get('/admin/modules');
      const mods = modRes.data?.modules || [];
      setModules(mods);

      const active = mods.find((m: any) => m.key === 'inwhatsapp')?.is_active;

      // 2. Fetch store settings
      const settingsRes = await api.get('/admin/store-settings');
      const settings = settingsRes.data?.settings || {};
      setStoreSettings(settings);
      setBlastDelay(settings.blast_delay ?? 15);
      setSendReceiptWa(!!settings.send_receipt_wa);
      setTenantSlug(settingsRes.data?.slug || '');

      // 3. Fetch public settings
      const publicRes = await api.get('/public/system-settings');
      setPublicSettings(publicRes.data || null);

      if (active) {
        checkInWhatsAppStatus();
      }
    } catch {
      showAlert('Gagal', 'Gagal memuat data modul toko.');
    } finally {
      setLoading(false);
    }
  };

  const checkInWhatsAppStatus = async () => {
    setCheckingConnection(true);
    try {
      const { data } = await api.get('/admin/inwhatsapp/status');
      setConnectionInfo(data);
    } catch {
      setConnectionInfo({
        status: 'disconnected',
        server_active: false,
        message: 'Gagal terhubung ke gateway InWhatsApp lokal.'
      });
    } finally {
      setCheckingConnection(false);
    }
  };

  const loadPaymentChannels = async () => {
    setLoadingChannels(true);
    try {
      const { data } = await api.get('/admin/license/payment-channels');
      const channels = Array.isArray(data) ? data : (data?.data || []);
      setPaymentChannels(channels);
      if (channels.length > 0) {
        const qris = channels.find((c: any) => c.code === 'NQ' || c.code === 'qris' || c.code.includes('qris'));
        setSelectedChannel(qris ? qris.code : channels[0].code);
      }
    } catch (err) {
      console.warn('Gagal memuat channel pembayaran:', err);
      setPaymentChannels([
        { code: 'NQ', name: 'QRIS (Otomatis)', fee: 0 },
        { code: 'BC', name: 'BCA Virtual Account', fee: 0 },
        { code: 'BR', name: 'BRI Virtual Account', fee: 0 },
        { code: 'M2', name: 'Mandiri Virtual Account', fee: 0 },
        { code: 'BT', name: 'Permata Virtual Account', fee: 0 },
        { code: 'B1', name: 'CIMB Niaga Virtual Account', fee: 0 },
        { code: 'IR', name: 'Indomaret', fee: 0 },
      ]);
      setSelectedChannel('NQ');
    } finally {
      setLoadingChannels(false);
    }
  };

  useEffect(() => {
    loadData();
    loadPaymentChannels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateWaSettings = async (newDelay: number, newSendWa: boolean) => {
    try {
      await api.put('/admin/store-settings', {
        settings: {
          ...storeSettings,
          blast_delay: newDelay,
          send_receipt_wa: newSendWa ? 1 : 0
        }
      });
      setStoreSettings((prev: any) => ({
        ...prev,
        blast_delay: newDelay,
        send_receipt_wa: newSendWa ? 1 : 0
      }));
      setBlastDelay(newDelay);
      setSendReceiptWa(newSendWa);
    } catch {
      showAlert('Gagal', 'Gagal menyimpan perubahan pengaturan.');
    }
  };

  const handleTestConnection = async () => {
    setLoadingTest(true);
    try {
      const inwhatsappUrl = publicSettings?.inwhatsapp_url || 'https://inwhatsapp.inkasir.com';
      const tId = storeSettings?.tenant_id || user?.tenant_id;
      const response = await api.post(
        `${inwhatsappUrl}/api/send?apiKey=inwhatsapp_secret`,
        {
          number: user?.phone || '081234567890',
          message: `Halo, ini adalah pesan uji dari aplikasi Owner InKasir POS. Integrasi WhatsApp Anda dengan InWhatsApp aktif dan bekerja dengan baik!`,
          sessionId: tId ? `tenant_${tId}` : 'superadmin' }
      );
      if (response.data.status === 'success') {
        showAlert('Sukses', 'Koneksi berhasil! Pesan tes telah dimasukkan ke antrean InWhatsApp.');
        checkInWhatsAppStatus();
      } else {
        showAlert('Gagal', `InWhatsApp mengembalikan respon error: ${response.data.error || 'Terjadi kesalahan'}`);
      }
    } catch {
      showAlert('Gagal', 'Gagal menghubungi server InWhatsApp. Pastikan WhatsApp telah ditautkan dan server InWhatsApp Gateway port 5001 berjalan.');
    } finally {
      setLoadingTest(false);
    }
  };

  const handleLogoutSession = async () => {
    showAlert(
      'Putuskan Sesi WhatsApp?',
      'Tindakan ini akan menghapus sesi login WhatsApp di gateway lokal. Anda harus memindai ulang QR Code untuk menghubungkannya kembali.',
      [
        { text: 'Batal', style: 'cancel' },
        { 
          text: 'Putuskan Sesi', 
          style: 'destructive',
          onPress: async () => {
            try {
              const inwhatsappUrl = publicSettings?.inwhatsapp_url || 'https://inwhatsapp.inkasir.com';
              const tId = storeSettings?.tenant_id || user?.tenant_id;
              await api.post(`${inwhatsappUrl}/api/logout?apiKey=inwhatsapp_secret&sessionId=tenant_${tId}`);
              showAlert('Sukses', 'Berhasil logout sesi WhatsApp.');
              setTimeout(() => checkInWhatsAppStatus(), 1500);
            } catch {
              showAlert('Gagal', 'Gagal logout sesi WhatsApp. Pastikan gateway berjalan.');
            }
          }
        }
      ]
    );
  };

  const handleActivateModule = async () => {
    if (!selectedModule) return;
    setActivating(true);
    try {
      const response = await api.post(`/admin/modules/${selectedModule.key}/activate`, {
        billing_cycle: selectedCycle,
        payment_method: selectedChannel
      });
      const data = response.data;
      setIsActivateModalOpen(false);
      if (data.free) {
        showAlert('Sukses', data.message || `Modul ${selectedModule.name} berhasil diaktifkan!`);
        loadData();
      } else if (data.qr_string || data.va_number) {
        setPaymentQrData({
          qr_string: data.qr_string,
          va_number: data.va_number,
          payment_method: data.payment_method,
          amount: data.amount,
          merchant_ref: data.merchant_ref,
          module_name: selectedModule.name,
          checkout_url: data.checkout_url
        });
        setShowPaymentQrModal(true);
        loadData();
      } else if (data.checkout_url) {
        Linking.openURL(data.checkout_url).catch((err) => {
          console.warn('Failed to open checkout URL:', err);
          showAlert('Gagal', 'Tidak dapat membuka browser untuk pembayaran.');
        });
        loadData();
      } else {
        showAlert('Sukses', data.message || `Modul ${selectedModule.name} berhasil didaftarkan.`);
        loadData();
      }
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Gagal mengaktifkan modul';
      showAlert('Gagal', msg);
    } finally {
      setActivating(false);
    }
  };

  const handleOpenActivateModal = (module: any) => {
    setSelectedModule(module);
    setSelectedCycle('monthly');
    setIsActivateModalOpen(true);
  };

  const handleKelolaModul = (module: any) => {
    if (module.key === 'inwhatsapp') {
      setShowSettings(true);
      checkInWhatsAppStatus();
    } else if (module.key === 'inabsen') {
      router.push({
        pathname: '/employee-management',
        params: { view: 'attendance' }
      } as any);
    } else if (module.key === 'inmarketplace') {
      let url = publicSettings?.inmarketplace_url || 'http://localhost:5002';
      if (url.endsWith('/')) {
        url = url.slice(0, -1);
      }
      if (url.includes('localhost') || url.includes('127.0.0.1')) {
        url = `${url}/dashboard?tenant=${tenantSlug}&token=${token}`;
      } else {
        try {
          if (url.startsWith('http://') || url.startsWith('https://')) {
            const protocol = url.split('://')[0];
            const remaining = url.split('://')[1];
            url = `${protocol}://${tenantSlug}.${remaining}/dashboard?token=${token}`;
          } else {
            url = `${url}/dashboard?tenant=${tenantSlug}&token=${token}`;
          }
        } catch (e) {
          url = `${url}/dashboard?tenant=${tenantSlug}&token=${token}`;
        }
      }
      Linking.openURL(url);
    }
  };

  const inwhatsappModule = modules.find((m: any) => m.key === 'inwhatsapp') || {
    key: 'inwhatsapp',
    name: 'InWhatsApp Gateway',
    is_active: false,
    status: 'inactive',
    price_monthly: 35000,
    price_yearly: 350000,
    description: 'Integrasi WhatsApp Gateway mandiri yang aman dengan antrean pengiriman ala manusia (humanized queues) dan simulasi mengetik untuk menghindari blokir WhatsApp.'
  };

  const upcomingModules = [
    {
      key: 'accounting',
      name: 'Keuangan & Akuntansi',
      icon: 'chart-line' as const,
      color: '#8B5CF6',
      bgColor: '#f5f3ff',
      description: 'Analisis laba-rugi mendalam, buku besar, neraca keuangan otomatis, dan integrasi pajak usaha dalam satu klik.' },
    {
      key: 'ai_marketing',
      name: 'Smart AI Marketing',
      icon: 'robot-outline' as const,
      color: '#EC4899',
      bgColor: '#fdf2f8',
      description: 'Asisten AI untuk blasting promo cerdas terpersonalisasi, pembuatan kupon diskon dinamis, dan segmentasi loyalitas pelanggan.' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="dark" />

      {/* ── WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <TouchableOpacity 
            onPress={() => {
              if (showSettings) {
                setShowSettings(false);
              } else {
                router.back();
              }
            }} 
            style={{ marginRight: 6 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.brandName}>
            {showSettings ? 'Kelola Modul' : 'Modul Tambahan'}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
              <ActivityIndicator size="large" color={BRAND} />
              <Text style={{ marginTop: 12, color: '#A39081', fontSize: 13, fontWeight: '700' }}>Memuat data modul...</Text>
            </View>
          ) : showSettings ? (
            /* ── DETAILED SETTINGS PANEL (ONLY IF INWHATSAPP IS ACTIVE) ── */
            <View style={{ gap: 14 }}>
              {/* Back breadcrumb button */}
              <TouchableOpacity 
                style={styles.backToModulesBtn} 
                onPress={() => setShowSettings(false)}
              >
                <MaterialCommunityIcons name="arrow-left" size={16} color={BRAND} />
                <Text style={styles.backToModulesText}>Kembali ke Daftar Modul</Text>
              </TouchableOpacity>

              <View style={styles.moduleCard}>
                <View style={styles.moduleHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <MaterialCommunityIcons name="whatsapp" size={24} color="#25D366" />
                    <Text style={styles.moduleTitleText}>InWhatsApp Gateway</Text>
                  </View>
                  <View style={[
                    styles.statusBadge, 
                    { backgroundColor: '#DCFCE7' }
                  ]}>
                    <Text style={[
                      styles.statusText, 
                      { color: '#15803D' }
                    ]}>
                      AKTIF
                    </Text>
                  </View>
                </View>

                <Text style={styles.moduleDesc}>
                  Hubungkan sistem kasir dengan akun WhatsApp Anda secara native. Kirim struk transaksi secara instan berupa gambar PNG beresolusi tinggi, kelola antrean aman (blast delay), dan kirim kode OTP dengan aman.
                </Text>

                {/* Disclaimer Unofficial */}
                <View style={styles.disclaimerBox}>
                  <MaterialCommunityIcons name="alert-decagram-outline" size={16} color="#B45309" style={{ marginTop: 1 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.disclaimerTitle}>Pemberitahuan Unofficial</Text>
                    <Text style={styles.disclaimerText}>
                      Layanan integrasi InWhatsApp POS ini adalah layanan unofficial (tidak resmi). Layanan ini tidak berafiliasi, disponsori, atau dikelola secara resmi oleh WhatsApp Inc. atau Meta Platforms Inc.
                    </Text>
                  </View>
                </View>

                <View style={{ borderTopWidth: 1, borderTopColor: '#F4EAE1', paddingTop: 16, marginTop: 12, gap: 14 }}>
                  
                  {/* Status check area */}
                  <View style={styles.statusBox}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#2A1C15' }}>Status Layanan Gateway</Text>
                      <TouchableOpacity onPress={checkInWhatsAppStatus} disabled={checkingConnection}>
                        {checkingConnection ? (
                          <ActivityIndicator size="small" color={BRAND} />
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <MaterialCommunityIcons name="sync" size={14} color={BRAND} />
                            <Text style={{ fontSize: 11, color: BRAND, fontWeight: '700' }}>Refresh</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    </View>

                    {connectionInfo ? (
                      connectionInfo.status === 'connected' ? (
                        <View style={styles.connectionActive}>
                          <MaterialCommunityIcons name="check-circle" size={18} color="#15803D" />
                          <Text style={styles.connectionActiveText}>
                            {connectionInfo.gateway_type === 'meta' 
                              ? 'Terhubung Meta Cloud API (Aktif)' 
                              : 'Terhubung Natively (Aktif)'}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.connectionInactive}>
                          <MaterialCommunityIcons name="close-circle" size={18} color="#B91C1C" />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.connectionInactiveText}>Belum Terhubung</Text>
                            <Text style={styles.connectionInactiveSub}>
                              {connectionInfo.message || 'Tautkan akun WhatsApp Anda untuk mulai mengirim pesan.'}
                            </Text>
                          </View>
                        </View>
                      )
                    ) : (
                      <ActivityIndicator size="small" color={BRAND} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
                    )}
                  </View>

                  {/* Connection Info Statistics (grid) */}
                  <View style={styles.statsGrid}>
                    <View style={styles.statCard}>
                      <Text style={styles.statTitle}>Status Koneksi</Text>
                      <Text style={[
                        styles.statValue, 
                        { color: connectionInfo?.status === 'connected' ? '#15803D' : '#EF4444' }
                      ]}>
                        {connectionInfo?.status === 'connected' ? 'Aktif' : 'Terputus'}
                      </Text>
                    </View>
                    <View style={styles.statCard}>
                      <Text style={styles.statTitle}>Antrean Pesan</Text>
                      <Text style={[styles.statValue, { color: '#F59E0B' }]}>
                        {connectionInfo?.queue_length || 0}
                      </Text>
                    </View>
                    <View style={styles.statCard}>
                      <Text style={styles.statTitle}>Tipe Gateway</Text>
                      <Text style={[styles.statValue, { color: '#f06209' }]}>
                        {connectionInfo?.gateway_type === 'meta' ? 'Meta Cloud API' : 'InWhatsApp'}
                      </Text>
                    </View>
                  </View>

                  {/* QR Code Scan Tautan directly on screen if disconnected */}
                  {connectionInfo?.status !== 'connected' && (
                    <View style={styles.qrContainer}>
                      <Text style={styles.qrTitle}>Pindai QR Code Tautan</Text>
                      <Text style={styles.qrSubtitle}>
                        Buka WhatsApp, pilih Perangkat Tertaut, lalu klik Tautkan Perangkat di HP Anda, lalu arahkan kameranya ke QR code di bawah ini.
                      </Text>
                      
                      {connectionInfo?.qr_image ? (
                        <View style={styles.qrImageWrapper}>
                          <Image 
                            source={{ uri: connectionInfo.qr_image }} 
                            style={styles.qrImage}
                            resizeMode="contain"
                          />
                        </View>
                      ) : (
                        <View style={styles.qrLoadingBox}>
                          <ActivityIndicator size="small" color={BRAND} />
                          <Text style={styles.qrLoadingText}>
                            {connectionInfo?.server_active === false 
                              ? 'Server Gateway Offline. Hubungkan ke service port 5001.' 
                              : 'Menunggu QR Code dari Server...'}
                          </Text>
                        </View>
                      )}
                      
                      <TouchableOpacity 
                        style={styles.refreshBtn} 
                        onPress={checkInWhatsAppStatus}
                      >
                        <MaterialCommunityIcons name="sync" size={16} color="#fff" />
                        <Text style={styles.refreshBtnText}>Perbarui QR Code</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {/* Disconnect/Logout Session (Only if connected) */}
                  {connectionInfo?.status === 'connected' && (
                    <TouchableOpacity 
                      style={styles.logoutBtn} 
                      onPress={handleLogoutSession}
                    >
                      <MaterialCommunityIcons name="power" size={18} color="#fff" />
                      <Text style={styles.logoutBtnText}>Putuskan Sesi WhatsApp</Text>
                    </TouchableOpacity>
                  )}

                  {/* Blast Delay config */}
                  <View>
                    <Text style={styles.inputLabel}>Jeda Pengiriman Antrean (Detik)</Text>
                    <TextInput
                      style={styles.textInput}
                      value={String(blastDelay)}
                      onChangeText={(val) => {
                        const num = Number(val.replace(/[^0-9]/g, '')) || 0;
                        setBlastDelay(num);
                      }}
                      onBlur={() => handleUpdateWaSettings(blastDelay, sendReceiptWa)}
                      placeholder="Contoh: 10..."
                      placeholderTextColor="#A39081"
                      keyboardType="number-pad"
                    />
                    <Text style={styles.inputTip}>
                      Jeda pengiriman berurutan secara berkala layaknya perilaku penulisan manusia (rekomendasi: 5-15 detik).
                    </Text>
                  </View>

                  {/* Toggle: Kirim Nota via WhatsApp */}
                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.toggleTitle}>Kirim Nota via WhatsApp</Text>
                      <Text style={styles.toggleSub}>
                        Kirim struk kasir otomatis berdesain gambar PNG ke kontak WhatsApp pelanggan saat transaksi selesai.
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleUpdateWaSettings(blastDelay, !sendReceiptWa)}
                      activeOpacity={0.8}
                      style={[styles.toggleBtn, { backgroundColor: sendReceiptWa ? BRAND : '#E2E8F0' }]}
                    >
                      <View style={[styles.toggleCircle, { transform: [{ translateX: sendReceiptWa ? 18 : 2 }] }]} />
                    </TouchableOpacity>
                  </View>

                  {/* Test blast connection */}
                  <TouchableOpacity
                    style={[styles.testBtn, { opacity: loadingTest ? 0.6 : 1 }]}
                    onPress={handleTestConnection}
                    disabled={loadingTest}
                  >
                    {loadingTest ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <MaterialCommunityIcons name="send-circle-outline" size={18} color="#fff" />
                        <Text style={styles.testBtnText}>Uji Antrean WA Gateway</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : (
            /* ── GRID/LIST VIEW OF MODULES (MATCHES WEB PANEL) ── */
            <View style={{ gap: 16 }}>
              {/* Dark Gradient Welcome Banner */}
              <LinearGradient
                colors={['#1e293b', '#0f172a']}
                style={styles.banner}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.bannerBadge}>
                  <MaterialCommunityIcons name="toy-brick-outline" size={14} color="#FF7A45" />
                  <Text style={styles.bannerBadgeText}>ADD-ONS & INTEGRASI</Text>
                </View>
                <Text style={styles.bannerTitle}>Modul Kasir InKasir</Text>
                <Text style={styles.bannerDesc}>
                  Perluas fungsionalitas dan skalabilitas sistem kasir Anda. Aktifkan modul add-on premium secara mandiri untuk meningkatkan efisiensi operasional dan loyalitas pelanggan.
                </Text>
              </LinearGradient>

              {/* AVAILABLE DYNAMIC MODULES */}
              {modules.map((module: any) => {
                const isActive = module.is_active;
                const isPending = module.status === 'pending';
                
                const getIconName = (key: string) => {
                  switch (key) {
                    case 'inwhatsapp': return 'whatsapp';
                    case 'inabsen': return 'calendar-clock';
                    case 'inmarketplace': return 'cart-outline';
                    default: return 'toy-brick-outline';
                  }
                };

                const getIconColor = (key: string, isAct: boolean, isPend: boolean) => {
                  if (isAct) return '#10B981';
                  if (isPend) return '#FF9900';
                  return '#64748B';
                };

                return (
                  <View 
                    key={module.key}
                    style={[
                      styles.moduleCard, 
                      {
                        borderColor: isActive ? '#10B981' : (isPending ? '#ff9900' : '#F4EAE1'),
                        borderWidth: isActive || isPending ? 2 : 1.2,
                        marginBottom: 16 }
                    ]}
                  >
                    {/* Module Card Header */}
                    <View style={styles.moduleHeader}>
                      <View style={[
                        styles.iconContainer,
                        {
                          backgroundColor: isActive ? '#DCFCE7' : (isPending ? '#FFF3E0' : '#F1F5F9') }
                      ]}>
                        <MaterialCommunityIcons 
                          name={getIconName(module.key) as any} 
                          size={28} 
                          color={getIconColor(module.key, isActive, isPending)} 
                        />
                      </View>
                      <View style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isActive ? '#DCFCE7' : (isPending ? '#FFF3E0' : '#F1F5F9') }
                      ]}>
                        <Text style={[
                          styles.statusText,
                          {
                            color: isActive ? '#15803D' : (isPending ? '#D97706' : '#64748B') }
                        ]}>
                          {isActive ? 'AKTIF' : (isPending ? 'PENDING' : 'TERSEDIA')}
                        </Text>
                      </View>
                    </View>

                    {/* Module Details */}
                    <Text style={[styles.moduleTitleText, { fontSize: 16, marginBottom: 8, color: '#0F172A' }]}>
                      {module.name}
                    </Text>
                    <Text style={[styles.moduleDesc, { fontSize: 12.5, color: '#475569', marginBottom: 16 }]}>
                      {module.description}
                    </Text>

                    {/* Pricing / Details Box */}
                    <View style={styles.pricingBox}>
                      <View style={styles.pricingRow}>
                        <Text style={styles.pricingLabel}>Siklus</Text>
                        <Text style={styles.pricingValue}>Bulanan / Tahunan</Text>
                      </View>
                      <View style={[styles.pricingRow, { marginBottom: 0 }]}>
                        <Text style={styles.pricingLabel}>Biaya</Text>
                        <Text style={[styles.pricingCost, module.price_monthly <= 0 ? { color: '#10B981', fontWeight: '800' } : {}]}>
                          {module.price_monthly <= 0 ? 'GRATIS' : `Rp ${module.price_monthly.toLocaleString('id-ID')} / bln`}
                        </Text>
                      </View>
                    </View>

                    {/* Action Button */}
                    {isActive ? (
                      <TouchableOpacity 
                        style={styles.actionBtnActive} 
                        onPress={() => handleKelolaModul(module)}
                      >
                        <MaterialCommunityIcons name="cog-outline" size={18} color="#FFFFFF" />
                        <Text style={styles.actionBtnText}>Kelola Modul</Text>
                      </TouchableOpacity>
                    ) : isPending && module.checkout_url ? (
                      <TouchableOpacity 
                        style={styles.actionBtnPending} 
                        onPress={() => {
                          if (module.checkout_url) {
                            Linking.openURL(module.checkout_url).catch((err) => {
                              console.warn('Failed to open checkout URL:', err);
                              showAlert('Gagal', 'Tidak dapat membuka browser untuk pembayaran.');
                            });
                          }
                        }}
                      >
                        <MaterialCommunityIcons name="credit-card-outline" size={18} color="#FFFFFF" />
                        <Text style={styles.actionBtnText}>Bayar Sekarang</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity 
                        style={styles.actionBtnInactive} 
                        onPress={() => handleOpenActivateModal(module)}
                      >
                        <MaterialCommunityIcons name="plus-circle-outline" size={18} color="#FFFFFF" />
                        <Text style={styles.actionBtnText}>Aktifkan Modul</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}

              {/* 2. UPCOMING MODULES */}
              {upcomingModules.map((item) => (
                <View key={item.key} style={styles.upcomingCard}>
                  <View style={styles.moduleHeader}>
                    <View style={[styles.iconContainer, { backgroundColor: item.bgColor }]}>
                      <MaterialCommunityIcons name={item.icon} size={28} color={item.color} />
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: '#F1F5F9' }]}>
                      <Text style={[styles.statusText, { color: '#64748B' }]}>Segera Hadir</Text>
                    </View>
                  </View>

                  <Text style={[styles.moduleTitleText, { fontSize: 16, marginBottom: 8, color: '#64748B' }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.moduleDesc, { fontSize: 12.5, color: '#94A3B8', marginBottom: 16 }]}>
                    {item.description}
                  </Text>

                  <TouchableOpacity style={styles.actionBtnDisabled} disabled>
                    <Text style={styles.actionBtnTextDisabled}>Segera Hadir</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── ACTIVATION CYCLE SELECTION MODAL ── */}
      <Modal
        visible={isActivateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsActivateModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitleText}>Aktifkan Modul {selectedModule?.name || ''}</Text>
            <Text style={styles.modalDescText}>
              Silakan pilih siklus penagihan untuk modul {selectedModule?.name || ''} toko Anda. Biaya akan ditambahkan ke tagihan langganan InKasir Anda.
            </Text>

            {/* Option: Monthly */}
            <TouchableOpacity 
              style={[
                styles.cycleOption,
                selectedCycle === 'monthly' && styles.cycleOptionActive
              ]}
              onPress={() => setSelectedCycle('monthly')}
            >
              {/* Radio Indicator */}
              <View style={{
                height: 18,
                width: 18,
                borderRadius: 9,
                borderWidth: 2,
                borderColor: selectedCycle === 'monthly' ? BRAND : '#D1D5DB',
                alignItems: 'center',
                justifyContent: 'center' }}>
                {selectedCycle === 'monthly' && (
                  <View style={{
                    height: 10,
                    width: 10,
                    borderRadius: 5,
                    backgroundColor: BRAND }} />
                )}
              </View>

              <View style={styles.cycleDetails}>
                <View>
                  <Text style={styles.cycleTitleText}>Bulanan (Monthly)</Text>
                  <Text style={styles.cycleSubText}>Ditagih setiap 30 hari</Text>
                </View>
                <Text style={[styles.cyclePriceText, (selectedModule?.price_monthly || 0) <= 0 ? { color: '#10B981', fontWeight: '800' } : {}]}>
                  {(selectedModule?.price_monthly || 0) <= 0 ? 'GRATIS' : `Rp ${selectedModule?.price_monthly ? selectedModule.price_monthly.toLocaleString('id-ID') : '0'}`}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Option: Yearly */}
            <TouchableOpacity 
              style={[
                styles.cycleOption,
                selectedCycle === 'yearly' && styles.cycleOptionActive
              ]}
              onPress={() => setSelectedCycle('yearly')}
            >
              {/* Radio Indicator */}
              <View style={{
                height: 18,
                width: 18,
                borderRadius: 9,
                borderWidth: 2,
                borderColor: selectedCycle === 'yearly' ? BRAND : '#D1D5DB',
                alignItems: 'center',
                justifyContent: 'center' }}>
                {selectedCycle === 'yearly' && (
                  <View style={{
                    height: 10,
                    width: 10,
                    borderRadius: 5,
                    backgroundColor: BRAND }} />
                )}
              </View>

              <View style={styles.cycleDetails}>
                <View>
                  <Text style={styles.cycleTitleText}>Tahunan (Yearly)</Text>
                  <Text style={styles.cycleDiscountText}>DISKON 15% - Lebih hemat</Text>
                </View>
                <Text style={[styles.cyclePriceText, (selectedModule?.price_yearly || 0) <= 0 ? { color: '#10B981', fontWeight: '800' } : {}]}>
                  {(selectedModule?.price_yearly || 0) <= 0 ? 'GRATIS' : `Rp ${selectedModule?.price_yearly ? selectedModule.price_yearly.toLocaleString('id-ID') : '0'}`}
                </Text>
              </View>
            </TouchableOpacity>

            {(selectedCycle === 'yearly' ? selectedModule?.price_yearly : selectedModule?.price_monthly) > 0 && (
              <>
                <Text style={{ marginTop: 16, marginBottom: 8, fontSize: 12, fontWeight: '800', color: '#2A1C15' }}>
                  Metode Pembayaran
                </Text>
                {loadingChannels ? (
                  <ActivityIndicator size="small" color={BRAND} style={{ marginVertical: 10 }} />
                ) : (
                  <View style={{ maxHeight: 180, marginBottom: 12 }}>
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', paddingRight: 4 }}>
                        {paymentChannels.map((ch: any) => {
                          const isSelected = selectedChannel === ch.code;
                          const imageUrl = ch.image || ch.icon_url || `https://tripay.co.id/assets/images/logo.png`;
                          return (
                            <TouchableOpacity
                              key={ch.code}
                              onPress={() => setSelectedChannel(ch.code)}
                              style={{
                                width: '48%',
                                paddingVertical: 10,
                                paddingHorizontal: 8,
                                borderRadius: 8,
                                borderWidth: 1.5,
                                borderColor: isSelected ? BRAND : '#E5E7EB',
                                backgroundColor: isSelected ? '#FFFAF8' : '#FFFFFF',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: 4
                              }}
                              activeOpacity={0.8}
                            >
                              <Image
                                source={{ uri: imageUrl }}
                                style={{ width: 60, height: 20, marginBottom: 6 }}
                                resizeMode="contain"
                              />
                              <Text style={{
                                fontSize: 10,
                                fontWeight: '700',
                                color: isSelected ? BRAND : '#475569',
                                textAlign: 'center'
                              }}>
                                {ch.name.replace(' Virtual Account', ' VA')}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
                  </View>
                )}
              </>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.modalBtnCancel} 
                onPress={() => setIsActivateModalOpen(false)}
                disabled={activating}
              >
                <Text style={styles.modalBtnCancelText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.modalBtnConfirm, { opacity: activating ? 0.6 : 1 }]} 
                onPress={handleActivateModule}
                disabled={activating}
              >
                {activating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalBtnConfirmText}>
                    {(selectedCycle === 'yearly' ? selectedModule?.price_yearly : selectedModule?.price_monthly) > 0 
                      ? "Konfirmasi & Bayar" 
                      : "Konfirmasi & Aktifkan Gratis"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── PAYMENT QRIS / VA CODE MODAL ── */}
      <Modal
        visible={showPaymentQrModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPaymentQrModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxWidth: 340, paddingVertical: 20 }]}>
            <Text style={[styles.modalTitleText, { textAlign: 'center' }]}>
              {paymentQrData?.qr_string ? 'Pembayaran QRIS' : 'Pembayaran Virtual Account'}
            </Text>
            
            {paymentQrData && (
              <View style={{ alignItems: 'center', marginTop: 10, width: '100%' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#64748B', marginBottom: 4 }}>
                  Modul: {paymentQrData.module_name}
                </Text>
                <Text style={{ fontSize: 11, color: '#94A3B8', marginBottom: 12 }}>
                  Ref: {paymentQrData.merchant_ref}
                </Text>

                {paymentQrData.qr_string ? (
                  // ── QRIS Render ──
                  <>
                    <View style={{
                      padding: 10,
                      backgroundColor: '#FFF',
                      borderRadius: 16,
                      borderWidth: 1.2,
                      borderColor: '#E2E8F0',
                      marginBottom: 16
                    }}>
                      <Image
                        style={{ width: 200, height: 200 }}
                        source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(paymentQrData.qr_string)}&format=png&ecc=M` }}
                        resizeMode="contain"
                      />
                    </View>
                    <Text style={{ fontSize: 11, color: '#64748B', textAlign: 'center', paddingHorizontal: 10, marginBottom: 16 }}>
                      Pindai QRIS di atas menggunakan mobile banking atau e-wallet Anda untuk menyelesaikan pembayaran.
                    </Text>
                  </>
                ) : (
                  // ── VA Render ──
                  <View style={{
                    width: '100%',
                    padding: 16,
                    backgroundColor: '#F8FAF6',
                    borderRadius: 12,
                    borderWidth: 1.2,
                    borderColor: '#E2E8F0',
                    marginBottom: 16,
                    alignItems: 'center'
                  }}>
                    <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '800', letterSpacing: 0.5 }}>
                      METODE: {(() => {
                        switch (paymentQrData.payment_method?.toUpperCase()) {
                          case 'BC': return 'BCA Virtual Account';
                          case 'BR': return 'BRI Virtual Account';
                          case 'M2': return 'Mandiri Virtual Account';
                          case 'BT': return 'Permata Virtual Account';
                          case 'B1': return 'CIMB Niaga Virtual Account';
                          case 'IR': return 'Indomaret';
                          default: return paymentQrData.payment_method || 'Virtual Account';
                        }
                      })()}
                    </Text>

                    <Text style={{ fontSize: 12, color: '#475569', marginTop: 12, fontWeight: '500' }}>
                      Nomor Virtual Account / Kode Bayar:
                    </Text>

                    <Text style={{ fontSize: 22, color: '#0F172A', fontWeight: '900', letterSpacing: 1, marginVertical: 8 }}>
                      {paymentQrData.va_number}
                    </Text>

                    <Text style={{ fontSize: 10, color: '#94A3B8', textAlign: 'center' }}>
                      Gunakan nomor di atas untuk melakukan pembayaran melalui ATM atau Mobile Banking Anda.
                    </Text>
                  </View>
                )}

                <Text style={{ fontSize: 12, color: '#475569', fontWeight: '500' }}>Total Tagihan</Text>
                <Text style={{ fontSize: 20, color: BRAND, fontWeight: '900', marginTop: 2, marginBottom: 16 }}>
                  Rp {paymentQrData.amount.toLocaleString('id-ID')}
                </Text>
              </View>
            )}

            <View style={[styles.modalActions, { flexDirection: 'column', gap: 10, marginTop: 10 }]}>
              <TouchableOpacity 
                style={[styles.modalBtnConfirm, { width: '100%', height: 44, justifyContent: 'center', alignItems: 'center' }]} 
                onPress={() => {
                  setShowPaymentQrModal(false);
                  loadData(); // This will refresh list and check status!
                  showAlert('Sukses', 'Status pembayaran sedang diperbarui.');
                }}
              >
                <Text style={styles.modalBtnConfirmText}>Saya Sudah Bayar</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.modalBtnCancel, { width: '100%', height: 44, justifyContent: 'center', alignItems: 'center' }]} 
                onPress={() => setShowPaymentQrModal(false)}
              >
                <Text style={styles.modalBtnCancelText}>Tutup</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── WEB PAYMENT MODAL ── */}
      <Modal
        visible={showWebPaymentModal}
        animationType="slide"
        onRequestClose={() => {
          setShowWebPaymentModal(false);
          loadData();
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFF' }}>
          {/* Header */}
          <View style={{
            height: 56,
            backgroundColor: '#FFFFFF',
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            borderBottomWidth: 1.2,
            borderBottomColor: '#F4EAE1'
          }}>
            <TouchableOpacity
              onPress={() => {
                setShowWebPaymentModal(false);
                loadData();
              }}
              style={{
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 20
              }}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <Text style={{
              fontSize: 20,
              fontWeight: '900',
              color: BRAND,
              letterSpacing: -0.5,
              marginLeft: 8
            }}>
              Pembayaran Modul
            </Text>
          </View>

          {/* WebView */}
          <WebView
            source={{ uri: paymentUrlToLoad }}
            style={{ flex: 1 }}
            startInLoadingState={true}
            renderLoading={() => (
              <ActivityIndicator
                color={BRAND}
                size="large"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: [{ translateX: -20 }, { translateY: -20 }]
                }}
              />
            )}
          />
        </SafeAreaView>
      </Modal>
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
    borderBottomColor: '#F4EAE1' },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8 },
  brandName: {
    fontSize: 20,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: -0.5 },
  scroll: {
    padding: 20 },
  banner: {
    borderRadius: 16,
    padding: 24,
    marginBottom: 20,
    overflow: 'hidden' },
  bannerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8 },
  bannerBadgeText: {
    color: '#FF7A45',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1 },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 8 },
  bannerDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 18 },
  moduleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16 },
  moduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12 },
  moduleTitleText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15' },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6 },
  statusText: {
    fontSize: 9.5,
    fontWeight: '900' },
  moduleDesc: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 18,
    marginBottom: 12 },
  pricingBox: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9' },
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6 },
  pricingLabel: {
    fontSize: 11,
    color: '#64748B' },
  pricingValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155' },
  pricingCost: {
    fontSize: 11,
    fontWeight: '900',
    color: BRAND },
  actionBtnActive: {
    backgroundColor: '#10B981',
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6 },
  actionBtnPending: {
    backgroundColor: '#FF9900',
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6 },
  actionBtnInactive: {
    backgroundColor: BRAND,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6 },
  actionBtnDisabled: {
    backgroundColor: '#E2E8F0',
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center' },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13 },
  actionBtnTextDisabled: {
    color: '#94A3B8',
    fontWeight: '700',
    fontSize: 13 },
  backToModulesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    paddingVertical: 8 },
  backToModulesText: {
    fontSize: 12,
    color: BRAND,
    fontWeight: '800' },
  upcomingCard: {
    backgroundColor: '#FAF9F8',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    padding: 16,
    opacity: 0.85 },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center' },
  disclaimerBox: {
    padding: 10,
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12 },
  disclaimerTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 2 },
  disclaimerText: {
    fontSize: 9.5,
    color: '#B45309',
    lineHeight: 13 },
  statusBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  connectionActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4 },
  connectionActiveText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D' },
  connectionInactive: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 4 },
  connectionInactiveText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B91C1C' },
  connectionInactiveSub: {
    fontSize: 10,
    color: '#7F1D1D',
    lineHeight: 14,
    marginTop: 2 },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 4 },
  textInput: {
    height: 40,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#2A1C15',
    fontWeight: '700' },
  inputTip: {
    fontSize: 10,
    color: '#8A7A71',
    lineHeight: 13,
    marginTop: 4 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDFCFB',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 12 },
  toggleTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 2 },
  toggleSub: {
    fontSize: 10,
    color: '#A39081',
    fontWeight: '500',
    lineHeight: 13 },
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
  testBtn: {
    backgroundColor: '#047857',
    height: 38,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4 },
  testBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#fff' },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4 },
  statCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60 },
  statTitle: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center' },
  statValue: {
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center' },
  qrContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    padding: 16,
    alignItems: 'center',
    marginTop: 8 },
  qrTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 6 },
  qrSubtitle: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 15,
    marginBottom: 16 },
  qrImageWrapper: {
    width: 220,
    height: 220,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center' },
  qrImage: {
    width: 200,
    height: 200 },
  qrLoadingBox: {
    width: 220,
    height: 220,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12 },
  qrLoadingText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 14 },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BRAND,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 16 },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#fff' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EF4444',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 8 },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#fff' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20 },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 360 },
  modalTitleText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 12,
    textAlign: 'center' },
  modalDescText: {
    fontSize: 12,
    color: '#4B5563',
    lineHeight: 18,
    marginBottom: 20,
    textAlign: 'center' },
  cycleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
    gap: 12 },
  cycleOptionActive: {
    borderColor: BRAND,
    backgroundColor: '#FFFAF8' },
  cycleDetails: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  cycleTitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827' },
  cycleSubText: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2 },
  cycleDiscountText: {
    fontSize: 10,
    color: '#10B981',
    fontWeight: '700',
    marginTop: 2 },
  cyclePriceText: {
    fontSize: 13,
    fontWeight: '800',
    color: BRAND },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8 },
  modalBtnCancel: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center' },
  modalBtnCancelText: {
    color: '#4B5563',
    fontWeight: '700',
    fontSize: 13 },
  modalBtnConfirm: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center' },
  modalBtnConfirmText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13 } });
