import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';
import { useAuthStore } from '../store/authStore';
import { WebView } from 'react-native-webview';

const BRAND = '#f06209';
const BG = '#FCFCFC';

export default function LicenseScreen() {
  const router = useRouter();
  const { logout } = useAuthStore();
  
  const [licenseData, setLicenseData] = useState<any>(null);
  const [loadingLicense, setLoadingLicense] = useState(false);

  const [upgradeOpts, setUpgradeOpts] = useState<any>(null);
  const [loadingOpts, setLoadingOpts] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  // Checkout / Payment Modal states
  const [showWebPaymentModal, setShowWebPaymentModal] = useState(false);
  const [paymentUrlToLoad, setPaymentUrlToLoad] = useState('');
  const [paymentChannels, setPaymentChannels] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string>('NQ'); // Default to QRIS 'NQ'
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [submittingPay, setSubmittingPay] = useState(false);

  const fetchLicense = async () => {
    setLoadingLicense(true);
    try {
      const { data } = await api.get('/admin/license');
      setLicenseData(data);
    } catch (e) {
      console.log('Failed fetching license:', e);
      showAlert('Gagal', 'Gagal memuat data lisensi.');
    } finally {
      setLoadingLicense(false);
    }
  };

  const fetchUpgradeOptions = async () => {
    setLoadingOpts(true);
    try {
      const { data } = await api.get('/admin/license/upgrade-options');
      setUpgradeOpts(data);
    } catch (e: any) {
      console.log('Failed fetching upgrade options:', e);
      showAlert('Gagal Opsi Paket', e.response?.data?.message || e.message || 'Gagal memuat opsi paket.');
    } finally {
      setLoadingOpts(false);
    }
  };

  const fetchChannels = async () => {
    setLoadingChannels(true);
    try {
      const { data } = await api.get('/admin/license/payment-channels');
      const ch = data?.data || data || [];
      setPaymentChannels(ch);
      if (ch.length > 0) {
        setSelectedChannel(ch[0].code);
      }
    } catch (err) {
      console.warn('Gagal memuat channel pembayaran:', err);
      setPaymentChannels([
        { code: 'NQ', name: 'QRIS (Otomatis)', fee: 0 },
        { code: 'BC', name: 'BCA Virtual Account', fee: 0 },
        { code: 'BR', name: 'BRI Virtual Account', fee: 0 },
        { code: 'M2', name: 'Mandiri Virtual Account', fee: 0 },
        { code: 'BT', name: 'Permata Virtual Account', fee: 0 },
        { code: 'B1', name: 'CIMB VA', fee: 0 },
        { code: 'IR', name: 'Indomaret', fee: 0 }
      ]);
    } finally {
      setLoadingChannels(false);
    }
  };

  const handleForceLogout = async (title: string, message: string) => {
    showAlert(
      title,
      message,
      [
        {
          text: 'OK',
          onPress: async () => {
            await logout();
            router.replace('/login');
          }
        }
      ]
    );
  };

  const handleCheckStatus = async () => {
    try {
      const { data } = await api.get('/admin/license');
      if (data?.subscription?.status === 'active') {
        handleForceLogout(
          'Pembayaran Sukses',
          'Pembayaran upgrade/downgrade Anda telah diverifikasi. Aplikasi akan keluar otomatis, silakan login kembali.'
        );
      } else {
        showAlert('Info', 'Pembayaran belum terverifikasi. Silakan selesaikan pembayaran Anda terlebih dahulu.');
      }
    } catch (e) {
      showAlert('Gagal', 'Gagal memverifikasi status pembayaran.');
    }
  };

  const handleOpenPayModal = (plan: any) => {
    const price = billingCycle === 'yearly' ? plan.prorate_yearly : plan.prorate_monthly;
    if (price === 0) {
      // Free upgrade/downgrade immediately
      showAlert(
        'Konfirmasi',
        `Apakah Anda yakin ingin mengaktifkan paket ${plan.name} secara gratis?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Aktifkan', onPress: () => processUpgrade(plan, 'NQ') }
        ]
      );
    } else {
      setSelectedPlan(plan);
      setIsPayModalOpen(true);
      fetchChannels();
    }
  };

  const processUpgrade = async (plan: any, channelCode: string) => {
    setSubmittingPay(true);
    try {
      const { data } = await api.post('/admin/license/upgrade', {
        plan_id: plan.id,
        billing_cycle: billingCycle,
        payment_method: channelCode,
        device: 'mobile'
      });

      setIsPayModalOpen(false);

      if (data.free) {
        handleForceLogout(
          'Perubahan Paket Berhasil',
          'Paket baru Anda sudah aktif. Aplikasi akan keluar otomatis, silakan login kembali.'
        );
      } else if (data.checkout_url) {
        Linking.openURL(data.checkout_url).catch((err) => {
          console.warn('Failed to open checkout URL:', err);
          showAlert('Gagal', 'Tidak dapat membuka browser untuk pembayaran.');
        });
      } else {
        showAlert('Info', 'Permintaan upgrade berhasil dikirim. Mohon selesaikan pembayaran.');
      }
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal memproses perubahan paket.');
    } finally {
      setSubmittingPay(false);
    }
  };

  useEffect(() => {
    fetchLicense();
    fetchUpgradeOptions();
  }, []);

  const renderPlanSelection = () => {
    return (
      <View style={{
        marginTop: 8,
        marginBottom: 24,
        backgroundColor: '#FFFFFF',
        borderWidth: 1.2,
        borderColor: '#F4EAE1',
        borderRadius: 16,
        padding: 20,
        alignItems: 'center',
      }}>
        <MaterialCommunityIcons name="web" size={40} color={BRAND} style={{ marginBottom: 12 }} />
        <Text style={{ fontSize: 15, fontWeight: '800', color: '#2A1C15', marginBottom: 8, textAlign: 'center' }}>
          Kelola Langganan & Upgrade Paket
        </Text>
        <Text style={{ fontSize: 12, color: '#8A7A71', textAlign: 'center', lineHeight: 18, marginBottom: 16 }}>
          Untuk melakukan perpanjangan lisensi, mengubah paket (upgrade/downgrade), atau melakukan pembayaran, silakan masuk ke Dashboard Web InKasir melalui peramban (browser) Anda.
        </Text>
        <Text style={{ fontSize: 13, fontWeight: '800', color: BRAND, textDecorationLine: 'underline' }}>
          https://inkasir.com
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Lisensi & Langganan</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* ─── Pending Payment Alert ─── */}
        {licenseData?.has_subscription && licenseData?.subscription?.status === 'pending' && (
          <View style={{
            margin: 16,
            marginBottom: 0,
            padding: 16,
            backgroundColor: '#FFFBEB',
            borderColor: '#FDE68A',
            borderWidth: 1.2,
            borderRadius: 14,
          }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <MaterialCommunityIcons name="clock-outline" size={24} color="#D97706" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#D97706' }}>Pembayaran Tertunda</Text>
                <Text style={{ fontSize: 11, color: '#7C2D12', marginTop: 4 }}>
                  Silakan selesaikan pembayaran tagihan lisensi Anda melalui Dashboard Web InKasir.
                </Text>
              </View>
            </View>
          </View>
        )}

        {loadingLicense ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={{ marginTop: 12, color: '#8A7A71', fontSize: 14, fontWeight: '600' }}>Memuat info lisensi...</Text>
          </View>
        ) : licenseData && licenseData.has_subscription ? (() => {
          const sub = licenseData.subscription || {};
          const plan = licenseData.plan || {};
          const isExpiring = sub.days_remaining != null && sub.days_remaining <= 14 && sub.days_remaining > 0;
          const isExpired = sub.status === 'expired' || sub.is_expired || sub.days_remaining <= 0;
          const bannerBg = isExpired ? '#FEF2F2' : isExpiring ? '#FFFBEB' : '#ECFDF5';
          const bannerBorder = isExpired ? '#FECACA' : isExpiring ? '#FDE68A' : '#A7F3D0';
          const bannerIcon = isExpired ? 'close-circle' : isExpiring ? 'alert-circle' : 'check-circle';
          const bannerColor = isExpired ? '#EF4444' : isExpiring ? '#F59E0B' : '#10B981';
          const bannerText = isExpired ? 'Lisensi Telah Kadaluarsa' : isExpiring ? `Lisensi habis dalam ${sub.days_remaining} hari` : 'Lisensi Aktif & Valid';

          return (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
              {/* Status Banner */}
              <View style={[styles.banner, { backgroundColor: bannerBg, borderColor: bannerBorder }]}>
                <MaterialCommunityIcons name={bannerIcon as any} size={24} color={bannerColor} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: bannerColor }}>{bannerText}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Status berlangganan Anda saat ini</Text>
                </View>
              </View>

              {/* Plan Card */}
              <View style={styles.planCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <MaterialCommunityIcons name="crown" size={26} color="#8B5CF6" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#5B21B6' }}>
                      {plan.name || 'Basic Plan'}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#7C3AED', fontWeight: '600' }}>Paket Berlangganan Aktif</Text>
                  </View>
                </View>

                {/* Dates */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={styles.dateBox}>
                    <Text style={styles.dateLabel}>TANGGAL MULAI</Text>
                    <Text style={styles.dateValue}>{sub.start_date || '-'}</Text>
                  </View>
                  <View style={styles.dateBox}>
                    <Text style={styles.dateLabel}>TANGGAL BERAKHIR</Text>
                    <Text style={styles.dateValue}>{sub.end_date || 'Selamanya'}</Text>
                  </View>
                </View>
              </View>

              {/* ─── Upgrade & Downgrade Options ─── */}
              {renderPlanSelection()}

              {/* Feature list */}
              {plan && (
                <View style={styles.featuresContainer}>
                  <Text style={styles.featuresTitle}>BATAS DAN KAPASITAS PAKET</Text>
                  
                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="store" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Maksimal Cabang / Outlet</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.max_branches >= 999 ? 'Tak Terbatas' : `${plan.max_branches} Cabang`}
                    </Text>
                  </View>

                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="account-group" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Maksimal Karyawan / Staff</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.max_users >= 999 ? 'Tak Terbatas' : `${plan.max_users} Staff`}
                    </Text>
                  </View>

                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="package-variant-closed" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Maksimal Daftar Produk</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.max_products >= 999 ? 'Tak Terbatas' : `${plan.max_products.toLocaleString('id-ID')} Produk`}
                    </Text>
                  </View>

                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="credit-card-outline" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Limit Transaksi Bulanan</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.max_transactions_monthly === 0 ? 'Tak Terbatas' : `${Number(plan.max_transactions_monthly).toLocaleString('id-ID')} Trx`}
                    </Text>
                  </View>

                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="calendar-range" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Riwayat Laporan</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.max_report_history_days === 0 ? 'Selamanya' : `${plan.max_report_history_days} Hari`}
                    </Text>
                  </View>

                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="whatsapp" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Limit WhatsApp Harian</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.max_wa_daily_limit === 0 ? 'Tak Terbatas' : `${plan.max_wa_daily_limit} Pesan`}
                    </Text>
                  </View>

                  <View style={styles.featureItem}>
                    <MaterialCommunityIcons name="watermark" size={20} color="#8B5CF6" />
                    <Text style={styles.featureText}>Watermark Struk WA</Text>
                    <Text style={{ fontWeight: '800', color: '#2A1C15', fontSize: 13 }}>
                      {plan.has_wa_watermark ? 'Ya (Ada)' : 'Tidak (Bersih)'}
                    </Text>
                  </View>

                  <Text style={[styles.featuresTitle, { marginTop: 20 }]}>STATUS FITUR FUNGSIONAL</Text>

                  {[
                    { key: 'has_member',              label: 'Member & Poin Loyalty',              icon: 'card-account-details' },
                    { key: 'has_employee',             label: 'Manajemen Karyawan & Payroll',       icon: 'account-tie' },
                    { key: 'has_attendance',           label: 'Absensi Kehadiran',                  icon: 'fingerprint' },
                    { key: 'has_multi_branch',         label: 'Multi Cabang / Outlet',              icon: 'source-fork' },
                    { key: 'has_custom_layout',        label: 'Tampilan Kasir (Kustomisasi)',       icon: 'file-document-edit' },
                    { key: 'has_wa_notification',      label: 'Notifikasi WhatsApp Otomatis',       icon: 'whatsapp' },
                    { key: 'has_fnb_features',         label: 'F&B QR Order (Meja & Menu Resto)',  icon: 'qrcode-scan' },
                    { key: 'has_ai_analyst',           label: 'Analisis AI (AI Analyst)',           icon: 'brain' },
                    { key: 'has_cash_reconciliation',  label: 'Kas Harian & Rekonsiliasi (EOD)',    icon: 'clipboard-check' },
                    { key: 'has_manual_transaction',   label: 'Transaksi Manual (Custom Nominal)',  icon: 'calculator' },
                    { key: 'has_kasbon',               label: 'Kasbon & Cicilan Piutang',          icon: 'account-cash' },
                    { key: 'has_personal_finance',     label: 'Keuangan Pribadi',                  icon: 'piggy-bank' },
                    { key: 'has_product_bundling',     label: 'Bundling Produk / Paket',            icon: 'gift-outline' },
                    { key: 'has_shared_qris',          label: 'QRIS Terpusat',                     icon: 'qrcode' },
                    { key: 'has_report_sales',         label: 'Laporan Penjualan',                 icon: 'chart-line' },
                    { key: 'has_report_po',            label: 'Laporan Stok & Purchase Order',     icon: 'package-variant' },
                    { key: 'has_report_loyalty',       label: 'Laporan Loyalty & Poin',            icon: 'gift' },
                    { key: 'has_report_finance',       label: 'Laporan Keuangan Toko',             icon: 'finance' },
                  ].map((feat) => {
                    const isActive = !!plan[feat.key];
                    return (
                      <View key={feat.key} style={styles.featureItem}>
                        <MaterialCommunityIcons name={feat.icon as any} size={20} color={isActive ? '#10B981' : '#9CA3AF'} />
                        <Text style={[styles.featureText, !isActive && { color: '#9CA3AF' }]}>{feat.label}</Text>
                        <View style={{
                          backgroundColor: isActive ? '#ECFDF5' : '#F3F4F6',
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                          borderRadius: 6
                        }}>
                          <Text style={{
                            fontSize: 10,
                            fontWeight: '800',
                            color: isActive ? '#10B981' : '#9CA3AF'
                          }}>
                            {isActive ? 'AKTIF' : 'TIDAK'}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          );
        })() : licenseData && !licenseData.has_subscription ? (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <View style={[styles.emptyContainer, { paddingBottom: 0 }]}>
              <MaterialCommunityIcons name="alert-decagram-outline" size={54} color="#D97706" />
              <Text style={styles.emptyTitle}>Belum Ada Langganan Aktif</Text>
              <Text style={styles.emptyDesc}>
                Tenant Anda belum memiliki paket langganan aktif. Silakan aktifkan salah satu paket di bawah ini.
              </Text>
            </View>
            {renderPlanSelection()}
          </ScrollView>
        ) : (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="shield-off-outline" size={54} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Tidak Ada Data Lisensi</Text>
            <Text style={styles.emptyDesc}>Gagal memuat informasi lisensi. Coba lagi nanti.</Text>
          </View>
        )}
      </View>

      {/* ── BILLING METHOD MODAL ── */}
      <Modal
        visible={isPayModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsPayModalOpen(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          justifyContent: 'flex-end'
        }}>
          <View style={{
            backgroundColor: '#FFFFFF',
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 20,
            maxHeight: '80%'
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>Pilih Metode Pembayaran</Text>
              <TouchableOpacity onPress={() => setIsPayModalOpen(false)} style={{ padding: 4 }}>
                <MaterialCommunityIcons name="close" size={24} color="#2A1C15" />
              </TouchableOpacity>
            </View>

            {selectedPlan && (
              <View style={{
                backgroundColor: '#FFF7ED',
                borderColor: '#FFEDD5',
                borderWidth: 1,
                borderRadius: 12,
                padding: 12,
                marginBottom: 16
              }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: BRAND }}>
                  {selectedPlan.type === 'downgrade' ? 'Downgrade' : 'Upgrade'} ke {selectedPlan.name}
                </Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
                  Total prorate yang harus dibayar:{' '}
                  <Text style={{ fontWeight: '800', color: '#2A1C15' }}>
                    Rp {(billingCycle === 'yearly' ? selectedPlan.prorate_yearly : selectedPlan.prorate_monthly).toLocaleString('id-ID')}
                  </Text>
                </Text>
              </View>
            )}

            <Text style={{ fontSize: 12, fontWeight: '800', color: '#2A1C15', marginBottom: 8 }}>
              Pilih Channel Pembayaran Duitku
            </Text>

            {loadingChannels ? (
              <ActivityIndicator size="small" color={BRAND} style={{ marginVertical: 10 }} />
            ) : (
              <View style={{ maxHeight: 200, marginBottom: 16 }}>
                <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={true}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', paddingRight: 4 }}>
                    {paymentChannels.map((ch: any) => {
                      const isSelected = selectedChannel === ch.code;
                      const imageUrl = ch.image || ch.icon_url || `https://images.duitku.com/ggw/${ch.code}.png`;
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
                            {ch.name.replace(' Virtual Account', ' VA').replace(' (Duitku)', '')}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}

            <TouchableOpacity
              onPress={() => processUpgrade(selectedPlan, selectedChannel)}
              disabled={submittingPay || !selectedChannel}
              style={{
                backgroundColor: BRAND,
                borderRadius: 12,
                paddingVertical: 12,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: submittingPay ? 0.6 : 1
              }}
            >
              {submittingPay ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFFFFF' }}>Konfirmasi & Bayar Sekarang</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── WEB PAYMENT MODAL ── */}
      <Modal
        visible={showWebPaymentModal}
        animationType="slide"
        onRequestClose={() => {
          setShowWebPaymentModal(false);
          fetchLicense();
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
                fetchLicense();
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
              Pembayaran Lisensi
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE8E3'
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND
  },
  scroll: {
    padding: 20
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.2,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20
  },
  planCard: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1.2,
    borderColor: '#DDD6FE',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24
  },
  dateBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDE9FE'
  },
  dateLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#8B5CF6',
    letterSpacing: 0.5,
    marginBottom: 4
  },
  dateValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15'
  },
  featuresContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24
  },
  featuresTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#6B7280',
    letterSpacing: 0.8,
    marginBottom: 16
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6'
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#2A1C15'
  },
  emptyContainer: {
    flex: 1,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyTitle: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '800',
    color: '#374151'
  },
  emptyDesc: {
    marginTop: 8,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20
  }
});
