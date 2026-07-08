import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal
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
        setPaymentUrlToLoad(data.checkout_url);
        setShowWebPaymentModal(true);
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
      <View style={{ marginTop: 8, marginBottom: 24 }}>
        {/* Toggle billing cycle */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>Pilih Paket Lainnya</Text>
          <View style={{ flexDirection: 'row', backgroundColor: '#F0ECE8', borderRadius: 8, padding: 3 }}>
            <TouchableOpacity
              onPress={() => setBillingCycle('monthly')}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                backgroundColor: billingCycle === 'monthly' ? '#FFFFFF' : 'transparent',
                borderRadius: 6,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: billingCycle === 'monthly' ? BRAND : '#8A7A71' }}>Bulanan</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setBillingCycle('yearly')}
              style={{
                paddingVertical: 6,
                paddingHorizontal: 12,
                backgroundColor: billingCycle === 'yearly' ? '#FFFFFF' : 'transparent',
                borderRadius: 6,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: billingCycle === 'yearly' ? BRAND : '#8A7A71' }}>Tahunan</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Prorate credit alert */}
        {upgradeOpts?.current_plan_remaining_value > 0 && (
          <View style={{
            backgroundColor: '#EFF6FF',
            borderColor: '#BFDBFE',
            borderWidth: 1,
            borderRadius: 12,
            padding: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginBottom: 16
          }}>
            <MaterialCommunityIcons name="information" size={20} color="#3B82F6" />
            <Text style={{ fontSize: 11, color: '#1E40AF', flex: 1, fontWeight: '600' }}>
              Kredit sisa paket lama sebesar Rp {Number(upgradeOpts.current_plan_remaining_value).toLocaleString('id-ID')} akan dipotong otomatis.
            </Text>
          </View>
        )}

        {/* Options list */}
        {loadingOpts ? (
          <ActivityIndicator size="small" color={BRAND} style={{ marginVertical: 20 }} />
        ) : !upgradeOpts ? (
          <View style={{ backgroundColor: '#FAF8F5', borderRadius: 12, padding: 20, alignItems: 'center' }}>
            <Text style={{ color: '#8A7A71', fontSize: 12, fontWeight: '600', marginBottom: 8 }}>Gagal memuat opsi paket.</Text>
            <TouchableOpacity onPress={fetchUpgradeOptions} style={{ backgroundColor: BRAND, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 }}>
              <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '700' }}>Coba Lagi</Text>
            </TouchableOpacity>
          </View>
        ) : !upgradeOpts.upgrade_options || upgradeOpts.upgrade_options.length === 0 ? (
          <View style={{ backgroundColor: '#FAF8F5', borderRadius: 12, padding: 20, alignItems: 'center' }}>
            <Text style={{ color: '#8A7A71', fontSize: 12, fontWeight: '600' }}>Tidak ada paket lain yang tersedia saat ini.</Text>
          </View>
        ) : (
          upgradeOpts.upgrade_options.map((opt: any) => {
            const isPopular = opt.slug === 'premium';
            const normalPrice = billingCycle === 'yearly' ? opt.price_yearly : opt.price_monthly;
            const finalPrice = billingCycle === 'yearly' ? opt.prorate_yearly : opt.prorate_monthly;
            const isUpgrade = opt.type === 'upgrade';
            
            return (
              <View key={opt.id} style={{
                backgroundColor: '#FFFFFF',
                borderWidth: isPopular ? 2 : 1.2,
                borderColor: isPopular ? BRAND : '#F4EAE1',
                borderRadius: 16,
                padding: 16,
                marginBottom: 16,
              }}>
                {isPopular && (
                  <View style={{
                    position: 'absolute',
                    top: 0,
                    right: 20,
                    backgroundColor: BRAND,
                    borderBottomLeftRadius: 6,
                    borderBottomRightRadius: 6,
                    paddingVertical: 3,
                    paddingHorizontal: 10
                  }}>
                    <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFF' }}>TERPOPULER</Text>
                  </View>
                )}
                
                <Text style={{ fontSize: 10, fontWeight: '800', color: isPopular ? BRAND : '#A39081', letterSpacing: 0.5 }}>
                  {opt.slug === 'starter' ? 'TRIAL' : opt.slug === 'premium' ? 'REKOMENDASI' : 'UNLIMITED'}
                </Text>
                
                <Text style={{ fontSize: 18, fontWeight: '900', color: '#2A1C15', marginTop: 4 }}>{opt.name}</Text>
                <Text style={{ fontSize: 12, color: '#8A7A71', marginTop: 4, lineHeight: 18 }}>{opt.description}</Text>

                <View style={{ backgroundColor: '#FAF8F5', borderRadius: 12, padding: 12, marginVertical: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 11, color: '#8A7A71' }}>Harga Normal</Text>
                    <Text style={{ fontSize: 11, color: '#A39081', textDecorationLine: 'line-through' }}>
                      Rp {normalPrice.toLocaleString('id-ID')}
                    </Text>
                  </View>
                  {upgradeOpts.current_plan_remaining_value > 0 && (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 11, color: '#8A7A71' }}>Potongan Prorate</Text>
                      <Text style={{ fontSize: 11, color: '#10B981', fontWeight: '700' }}>
                        - Rp {upgradeOpts.current_plan_remaining_value.toLocaleString('id-ID')}
                      </Text>
                    </View>
                  )}
                  <View style={{ height: 1, backgroundColor: '#EFE8E3', marginVertical: 6 }} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#2A1C15' }}>Harus Dibayar</Text>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: isPopular ? BRAND : '#2A1C15' }}>
                      {finalPrice === 0 ? 'GRATIS' : `Rp ${finalPrice.toLocaleString('id-ID')}`}
                    </Text>
                  </View>
                </View>

                {/* Limits info */}
                <View style={{ gap: 6, marginBottom: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#8A7A71' }}>Cabang / Outlet</Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#2A1C15' }}>
                      {opt.max_branches >= 999 ? 'Tak Terbatas' : `${opt.max_branches} Cabang`}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#8A7A71' }}>Karyawan / Staff</Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#2A1C15' }}>
                      {opt.max_users >= 999 ? 'Tak Terbatas' : `${opt.max_users} Karyawan`}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#8A7A71' }}>Batas Produk</Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#2A1C15' }}>
                      {opt.max_products >= 999 ? 'Tak Terbatas' : `${opt.max_products} Produk`}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => handleOpenPayModal(opt)}
                  style={{
                    backgroundColor: isPopular ? BRAND : '#FFFFFF',
                    borderWidth: isPopular ? 0 : 1.5,
                    borderColor: BRAND,
                    borderRadius: 12,
                    paddingVertical: 10,
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{
                    fontSize: 13,
                    fontWeight: '800',
                    color: isPopular ? '#FFF' : BRAND
                  }}>
                    {isUpgrade ? `Upgrade ke ${opt.name}` : `Downgrade ke ${opt.name}`}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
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
        {licenseData?.has_subscription && licenseData?.subscription?.status === 'pending' && licenseData?.subscription?.checkout_url && (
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
                <Text style={{ fontSize: 11, color: '#7C2D12', marginTop: 2 }}>
                  Menunggu pembayaran sebesar Rp {Number(licenseData.subscription.final_amount).toLocaleString('id-ID')}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  setPaymentUrlToLoad(licenseData.subscription.checkout_url);
                  setShowWebPaymentModal(true);
                }}
                style={{
                  flex: 1,
                  backgroundColor: BRAND,
                  borderRadius: 8,
                  paddingVertical: 8,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFF' }}>Bayar Sekarang</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCheckStatus}
                style={{
                  flex: 1,
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EFE8E3',
                  borderWidth: 1.2,
                  borderRadius: 8,
                  paddingVertical: 8,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#5C4A41' }}>Cek Status</Text>
              </TouchableOpacity>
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

                  <Text style={[styles.featuresTitle, { marginTop: 20 }]}>STATUS FITUR FUNGSIONAL</Text>

                  {[
                    // { key: 'has_ppob', label: 'Transaksi PPOB & Tagihan', icon: 'phone-sync' },
                    { key: 'has_member', label: 'Manajemen Member & Poin', icon: 'card-account-details' },
                    { key: 'has_employee', label: 'Manajemen Karyawan & Payroll', icon: 'account-tie' },
                    { key: 'has_attendance', label: 'Absensi Kehadiran Karyawan', icon: 'fingerprint' },
                    { key: 'has_multi_branch', label: 'Manajemen Multi Cabang', icon: 'source-fork' },
                    { key: 'has_custom_layout', label: 'Kustomisasi Layout Struk', icon: 'file-document-edit' },
                    { key: 'has_wa_notification', label: 'Notifikasi WhatsApp Otomatis', icon: 'whatsapp' },
                    { key: 'has_fnb_features', label: 'Fitur FnB (Meja & Menu Kasir)', icon: 'food-fork-drink' },
                    { key: 'has_ai_analyst', label: 'AI Business Analyst', icon: 'brain' }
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
