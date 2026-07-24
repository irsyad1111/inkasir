import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Image,
  Platform,
  Modal,
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209';
const BG = '#FCFCFC';
const CARD_BG = '#FFFFFF';
const SEPARATOR = '#F0EBE8';

export default function QrisActivationScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [qrisData, setQrisData] = useState<any>(null);

  // Form states
  const [ownerName, setOwnerName] = useState('');
  const [ktpNumber, setKtpNumber] = useState('');
  const [businessLocation, setBusinessLocation] = useState('');
  const [ktpImageUri, setKtpImageUri] = useState<string | null>(null);
  const [businessImageUri, setBusinessImageUri] = useState<string | null>(null);

  // Withdrawal States
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');

  // Available Banks
  const [availableBanks, setAvailableBanks] = useState<{ bank_name: string; bank_code: string }[]>([]);
  const [bankPickerVisible, setBankPickerVisible] = useState(false);
  const [bankPickerTarget, setBankPickerTarget] = useState<'withdraw' | 'change'>('withdraw');
  const [bankPickerSearch, setBankPickerSearch] = useState('');

  // Mutation states
  const [balanceHistoryCash, setBalanceHistoryCash] = useState<any[]>([]);
  const [balanceHistoryCashLoading, setBalanceHistoryCashLoading] = useState(false);
  const [balanceHistoryCashError, setBalanceHistoryCashError] = useState<string | null>(null);

  const [balanceHistoryHolding, setBalanceHistoryHolding] = useState<any[]>([]);
  const [balanceHistoryHoldingLoading, setBalanceHistoryHoldingLoading] = useState(false);
  const [balanceHistoryHoldingError, setBalanceHistoryHoldingError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'mutations_cash' | 'mutations_holding' | 'withdrawals'>('mutations_cash');

  const fetchWithdrawals = async () => {
    try {
      const { data } = await api.get('/admin/qris/withdrawals');
      setWithdrawals(data || []);
    } catch (e) {
      console.log('Failed fetching withdrawals list:', e);
    }
  };

  const fetchBalanceHistoryCash = async () => {
    setBalanceHistoryCashLoading(true);
    setBalanceHistoryCashError(null);
    try {
      const { data } = await api.get('/admin/qris/balance-history?account_type=CASH');
      setBalanceHistoryCash(data || []);
    } catch (e: any) {
      console.log('Failed fetching cash balance history:', e);
      setBalanceHistoryCashError(e.response?.data?.message || 'Gagal memuat riwayat mutasi saldo utama.');
    } finally {
      setBalanceHistoryCashLoading(false);
    }
  };

  const fetchBalanceHistoryHolding = async () => {
    setBalanceHistoryHoldingLoading(true);
    setBalanceHistoryHoldingError(null);
    try {
      const { data } = await api.get('/admin/qris/balance-history?account_type=HOLDING');
      setBalanceHistoryHolding(data || []);
    } catch (e: any) {
      console.log('Failed fetching holding balance history:', e);
      setBalanceHistoryHoldingError(e.response?.data?.message || 'Gagal memuat riwayat mutasi saldo tertunda.');
    } finally {
      setBalanceHistoryHoldingLoading(false);
    }
  };

  const fetchQrisStatus = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/qris/status');
      setQrisData(data);
      if (data?.last_request) {
        setOwnerName(data.last_request.owner_name || '');
        setKtpNumber(data.last_request.ktp_number || '');
        setBusinessLocation(data.last_request.business_location || '');
      }
      if (data?.qris_status === 'approved') {
        fetchWithdrawals();
        fetchBalanceHistoryCash();
        fetchBalanceHistoryHolding();
      }
    } catch (e) {
      console.log('Failed fetching QRIS status:', e);
      showAlert('Gagal', 'Gagal memuat status aktivasi QRIS.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQrisStatus();
    fetchAvailableBanks();
  }, []);

  const fetchAvailableBanks = async () => {
    try {
      const { data } = await api.get('/admin/qris/withdraw/available-banks');
      setAvailableBanks(data || []);
    } catch (e) {
      console.log('Failed to fetch available banks:', e);
    }
  };

  const createFormFile = (uri: string) => {
    const filename = uri.split('/').pop() || 'image.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : `image/jpeg`;
    return {
      uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
      name: filename,
      type
    } as any;
  };

  const handlePickImage = async (target: 'ktp' | 'business') => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      showAlert('Izin Ditolak', 'Aplikasi memerlukan izin galeri untuk memilih foto.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      if (target === 'ktp') {
        setKtpImageUri(result.assets[0].uri);
      } else {
        setBusinessImageUri(result.assets[0].uri);
      }
    }
  };
  const [changeBankModalVisible, setChangeBankModalVisible] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [newBankName, setNewBankName] = useState('');
  const [newBankAccountNumber, setNewBankAccountNumber] = useState('');
  const [newBankAccountName, setNewBankAccountName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  const handleRequestChangeBankOtp = async () => {
    if (!newBankName || !newBankAccountNumber || !newBankAccountName) {
      showAlert('Peringatan', 'Harap isi semua data bank baru!');
      return;
    }
    setOtpLoading(true);
    try {
      await api.post('/admin/qris/withdraw/change-bank-otp');
      showAlert('Sukses', 'Kode OTP berhasil dikirim ke email terdaftar Anda.');
      setOtpSent(true);
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal mengirim OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyChangeBankOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      showAlert('Peringatan', 'Kode OTP harus 6 digit!');
      return;
    }
    setOtpLoading(true);
    try {
      await api.post('/admin/qris/withdraw/change-bank-verify', {
        otp_code: otpCode,
        bank_name: newBankName,
        bank_account_number: newBankAccountNumber,
        bank_account_name: newBankAccountName,
      });
      showAlert('Sukses', 'Rekening penarikan berhasil diperbarui.');
      setChangeBankModalVisible(false);
      setOtpSent(false);
      setOtpCode('');
      setNewBankName('');
      setNewBankAccountNumber('');
      setNewBankAccountName('');
      fetchQrisStatus();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Kode OTP tidak valid atau gagal memperbarui rekening.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleWithdrawSubmit = async () => {
    const totalBalance = Number(qrisData?.qris_balance || 0);
    if (totalBalance < 10000) {
      showAlert('Peringatan', 'Minimal penarikan adalah Rp 10.000!');
      return;
    }

    // Jika belum punya rekening paten, divalidasi
    if (!qrisData?.withdraw_bank_name) {
      if (!bankName || !bankAccountNumber || !bankAccountName) {
        showAlert('Peringatan', 'Harap isi semua kolom rekening!');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: any = { amount: totalBalance };
      if (!qrisData?.withdraw_bank_name) {
        payload.bank_name = bankName;
        payload.bank_account_number = bankAccountNumber;
        payload.bank_account_name = bankAccountName;
      }
      const { data } = await api.post('/admin/qris/withdraw', payload);
      showAlert('Sukses', data.message || 'Permohonan penarikan dana berhasil dikirim.');
      setWithdrawModalVisible(false);
      setWithdrawAmount('');
      setBankName('');
      setBankAccountNumber('');
      setBankAccountName('');
      fetchQrisStatus();
      fetchWithdrawals();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal mengajukan penarikan dana.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (!ownerName || !ktpNumber || !businessLocation) {
      showAlert('Peringatan', 'Harap isi semua kolom wajib!');
      return;
    }
    if (ktpNumber.length !== 16) {
      showAlert('Peringatan', 'Nomor NIK KTP harus terdiri dari 16 digit!');
      return;
    }
    if (!ktpImageUri) {
      showAlert('Peringatan', 'Harap unggah foto KTP Anda!');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('owner_name', ownerName);
      formData.append('ktp_number', ktpNumber);
      formData.append('business_location', businessLocation);
      formData.append('ktp_image', createFormFile(ktpImageUri));
      if (businessImageUri) {
        formData.append('business_image', createFormFile(businessImageUri));
      }

      await api.post('/admin/qris/request', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      showAlert('Sukses', 'Permohonan aktivasi QRIS berhasil dikirim.');
      fetchQrisStatus();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal mengirim permohonan.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderMutationList = (list: any[], loading: boolean, error: string | null, emptyText: string) => {
    if (loading) {
      return <ActivityIndicator size="small" color={BRAND} style={{ marginVertical: 20 }} />;
    }
    return (
      <>
        {error && (
          <View style={{ backgroundColor: '#fffbe6', borderColor: '#ffe58f', borderWidth: 1, padding: 10, borderRadius: 6, marginBottom: 10 }}>
            <Text style={{ color: '#d46b08', fontSize: 11, lineHeight: 16 }}>⚠️ {error}</Text>
          </View>
        )}
        {list.length === 0 ? (
          <Text style={{ color: '#888', fontStyle: 'italic', paddingVertical: 10 }}>{emptyText}</Text>
        ) : (
          list.map((w: any) => {
            const rawAmount = Number(w.amount || 0);
            const isCredit = w.type === 'PAYMENT' || w.type === 'PAYMENT_IN' || (w.type === 'TRANSFER' && rawAmount > 0) || rawAmount > 0;
            const sign = isCredit ? '+' : '-';
            const color = isCredit ? '#16a34a' : '#ef4444';
            
            const rawStatus = String(w.status || 'SUCCESS').toUpperCase();
            const isSuccess = rawStatus === 'SUCCESS' || rawStatus === 'SUCCESSFUL' || rawStatus === 'COMPLETED' || rawStatus === 'APPROVED' || rawStatus === 'SELESAI';
            const isPending = rawStatus === 'PENDING' || rawStatus === 'PROCESSING' || rawStatus === 'DIPROSES';

            const badgeBg = isSuccess ? '#e6ffed' : (isPending ? '#fffbe6' : '#ffeef0');
            const badgeTextColor = isSuccess ? '#237804' : (isPending ? '#d46b08' : '#b91c1c');

            return (
              <View key={w.id || Math.random().toString()} style={{ borderBottomWidth: 1, borderBottomColor: '#f4eae1', paddingVertical: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontWeight: '700', color: '#2A1C15', fontSize: 12 }}>
                      {w.type || 'MUTASI'}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#8C7A6B', marginTop: 2 }}>
                      Channel: {w.channel_category || 'QRIS'}
                    </Text>
                    {(() => {
                      const feeNum = Number(w.fee);
                      if (!isNaN(feeNum) && feeNum > 0) {
                        return (
                          <Text style={{ fontSize: 10, color: '#ef4444' }}>
                            Biaya: -Rp {feeNum.toLocaleString('id-ID')}
                          </Text>
                        );
                      }
                      return null;
                    })()}
                    <Text style={{ fontSize: 10, color: '#8C7A6B' }}>
                      Ref: {w.reference_id || w.id || '-'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 13, color, fontWeight: 'bold' }}>
                      {sign}Rp {Math.abs(rawAmount).toLocaleString('id-ID')}
                    </Text>
                    <View style={{ backgroundColor: badgeBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginTop: 4 }}>
                      <Text style={{ color: badgeTextColor, fontSize: 9, fontWeight: '700' }}>
                        {rawStatus}
                      </Text>
                    </View>
                  </View>
                </View>
                <Text style={{ fontSize: 10, color: '#8C7A6B', marginTop: 4 }}>
                  {w.created ? new Date(w.created).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                </Text>
              </View>
            );
          })
        )}
      </>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Aktivasi QRIS Terpusat</Text>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={{ marginTop: 10, color: '#888' }}>Memuat status QRIS...</Text>
        </View>
      ) : !qrisData?.features_shared_qris ? (
        /* Scenario 1: Plan not supported */
        <View style={styles.lockedContainer}>
          <MaterialCommunityIcons name="lock-outline" size={80} color="#CBD5E1" />
          <Text style={styles.lockedTitle}>Fitur QRIS Terkunci</Text>
          <Text style={styles.lockedDesc}>
            Paket langganan aktif toko Anda saat ini belum mendukung fitur QRIS Otomatis Terpusat. 
            Silakan upgrade paket Anda ke paket Premium terlebih dahulu.
          </Text>
          <TouchableOpacity 
            style={styles.primaryBtn} 
            activeOpacity={0.8}
            onPress={() => router.push('/license')}
          >
            <Text style={styles.primaryBtnText}>Upgrade Paket Sekarang</Text>
          </TouchableOpacity>
        </View>
      ) : qrisData.qris_status === 'approved' ? (
        /* Scenario 2: Active / Approved */
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {qrisData?.balance_sync_failed && (
            <View style={[styles.statusCard, { borderColor: '#ffe58f', backgroundColor: '#fffbe6', marginBottom: 12 }]}>
              <Text style={{ color: '#d46b08', fontSize: 11, lineHeight: 16 }}>
                ⚠️ Gagal mengambil saldo real-time dari Xendit (periksa izin API Key Balance). Menampilkan saldo rekaman lokal.
              </Text>
            </View>
          )}
          <View style={[styles.statusCard, { borderColor: '#d9f7be', backgroundColor: '#f6ffed' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <MaterialCommunityIcons name="check-circle" size={24} color="#52c41a" />
              <Text style={[styles.statusLabel, { color: '#237804' }]}>STATUS: AKTIF / TERVERIFIKASI</Text>
            </View>
          </View>

          <View style={styles.balanceCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 4 }}>
              <Text style={styles.balanceTitle}>Saldo QRIS Utama</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff2e8', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 }}>
                <Text style={{ fontSize: 8, fontWeight: '700', color: '#f06209', marginRight: 4 }}>powered by</Text>
                <Text style={{ fontSize: 9, fontWeight: '900', color: '#d46b08', letterSpacing: 0.5 }}>tripay</Text>
              </View>
            </View>

            <Text style={styles.balanceVal}>
              Rp {Number(qrisData.qris_balance || 0).toLocaleString('id-ID')}
            </Text>
            
            <View style={{ height: 1, backgroundColor: '#FFE7D9', marginVertical: 14, width: '100%' }} />
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <View>
                <Text style={{ fontSize: 10, color: '#8C7A6B', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>Saldo Tertunda (Holding)</Text>
                <Text style={{ fontSize: 16, color: '#f06209', fontWeight: '800', marginTop: 2 }}>
                  Rp {Number(qrisData.pending_balance || 0).toLocaleString('id-ID')}
                </Text>
              </View>
              <TouchableOpacity 
                style={[styles.drawBtn, { marginTop: 0, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }]}
                activeOpacity={0.8}
                onPress={() => setWithdrawModalVisible(true)}
              >
                <Text style={styles.drawBtnText}>Tarik Dana</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.cardHeader}>Identitas Merchant</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Nama Pemilik</Text>
              <Text style={styles.detailVal}>{qrisData.last_request?.owner_name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>NIK KTP</Text>
              <Text style={styles.detailVal}>{qrisData.last_request?.ktp_number}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Alamat Usaha</Text>
              <Text style={[styles.detailVal, { lineHeight: 18 }]}>{qrisData.last_request?.business_location}</Text>
            </View>
          </View>

          <View style={[styles.formCard, { marginTop: 16 }]}>
            {/* Tab Header */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ borderBottomWidth: 1, borderBottomColor: '#f4eae1', marginBottom: 12 }}>
              <TouchableOpacity 
                style={{ paddingBottom: 10, paddingHorizontal: 12, borderBottomWidth: activeTab === 'mutations_cash' ? 2 : 0, borderBottomColor: BRAND }}
                onPress={() => setActiveTab('mutations_cash')}
              >
                <Text style={{ fontWeight: 'bold', color: activeTab === 'mutations_cash' ? BRAND : '#8C7A6B', fontSize: 12 }}>
                  Saldo Utama (CASH)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={{ paddingBottom: 10, paddingHorizontal: 12, borderBottomWidth: activeTab === 'mutations_holding' ? 2 : 0, borderBottomColor: BRAND }}
                onPress={() => setActiveTab('mutations_holding')}
              >
                <Text style={{ fontWeight: 'bold', color: activeTab === 'mutations_holding' ? BRAND : '#8C7A6B', fontSize: 12 }}>
                  Saldo Tertunda (HOLDING)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={{ paddingBottom: 10, paddingHorizontal: 12, borderBottomWidth: activeTab === 'withdrawals' ? 2 : 0, borderBottomColor: BRAND }}
                onPress={() => setActiveTab('withdrawals')}
              >
                <Text style={{ fontWeight: 'bold', color: activeTab === 'withdrawals' ? BRAND : '#8C7A6B', fontSize: 12 }}>
                  Riwayat Penarikan
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {activeTab === 'mutations_cash' && renderMutationList(
              balanceHistoryCash,
              balanceHistoryCashLoading,
              balanceHistoryCashError,
              'Belum ada riwayat transaksi saldo utama.'
            )}

            {activeTab === 'mutations_holding' && renderMutationList(
              balanceHistoryHolding,
              balanceHistoryHoldingLoading,
              balanceHistoryHoldingError,
              'Belum ada riwayat transaksi saldo tertunda.'
            )}

            {activeTab === 'withdrawals' && (
              withdrawals.length === 0 ? (
                <Text style={{ color: '#888', fontStyle: 'italic', paddingVertical: 10 }}>Belum ada riwayat penarikan dana.</Text>
              ) : (
                withdrawals.map((w: any) => (
                  <View key={w.id} style={{ borderBottomWidth: 1, borderBottomColor: '#f4eae1', paddingVertical: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View>
                        <Text style={{ fontSize: 11, color: '#8C7A6B' }}>
                          Nominal Kotor: <Text style={{ fontWeight: '700', color: '#2A1C15' }}>Rp {Number(w.amount).toLocaleString('id-ID')}</Text>
                        </Text>
                        <Text style={{ fontSize: 11, color: '#ef4444' }}>
                          Biaya Admin: -Rp {Number(w.admin_fee || 0).toLocaleString('id-ID')}
                        </Text>
                        <Text style={{ fontSize: 11, color: '#16a34a', fontWeight: 'bold' }}>
                          Uang Bersih: Rp {Number(w.net_amount || w.amount).toLocaleString('id-ID')}
                        </Text>
                      </View>
                      <View>
                        {w.status === 'approved' && (
                          <View style={{ backgroundColor: '#e6ffed', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 }}>
                            <Text style={{ color: '#237804', fontSize: 10, fontWeight: '700' }}>SELESAI</Text>
                          </View>
                        )}
                        {w.status === 'rejected' && (
                          <View style={{ backgroundColor: '#ffeef0', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 }}>
                            <Text style={{ color: '#b91c1c', fontSize: 10, fontWeight: '700' }}>DITOLAK</Text>
                          </View>
                        )}
                        {w.status === 'processing' && (
                          <View style={{ backgroundColor: '#e6f7ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 }}>
                            <Text style={{ color: '#1890ff', fontSize: 10, fontWeight: '700' }}>DIPROSES</Text>
                          </View>
                        )}
                        {w.status === 'pending' && (
                          <View style={{ backgroundColor: '#fffbe6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 }}>
                            <Text style={{ color: '#d46b08', fontSize: 10, fontWeight: '700' }}>PENDING</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Text style={{ fontSize: 11, color: '#8C7A6B', marginTop: 4 }}>
                      {new Date(w.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#8C7A6B', marginTop: 2 }}>
                      Transfer Ke: {w.bank_name} - {w.bank_account_number} (a.n. {w.bank_account_name})
                    </Text>
                    {w.rejection_reason && (
                      <Text style={{ fontSize: 11, color: '#b91c1c', marginTop: 2, fontStyle: 'italic' }}>
                        Ket ditolak: {w.rejection_reason}
                      </Text>
                    )}
                    {w.payment_receipt && (
                      <View style={{ marginTop: 4 }}>
                        {(() => {
                          const isFile = w.payment_receipt.includes('qris_withdrawals/') ||
                            w.payment_receipt.toLowerCase().endsWith('.jpg') ||
                            w.payment_receipt.toLowerCase().endsWith('.jpeg') ||
                            w.payment_receipt.toLowerCase().endsWith('.png');

                          if (isFile) {
                            const baseUrl = api.defaults.baseURL || '';
                            const apiOrigin = baseUrl.startsWith('http') ? new URL(baseUrl).origin : '';
                            const fullUrl = w.payment_receipt.startsWith('http') ? w.payment_receipt : `${apiOrigin}/storage/${w.payment_receipt}`;
                            return (
                              <TouchableOpacity onPress={() => setPreviewImage(fullUrl)}>
                                <Text style={{ fontSize: 11, color: '#0284c7', fontWeight: '700', textDecorationLine: 'underline' }}>
                                  Lihat Bukti Transfer
                                </Text>
                              </TouchableOpacity>
                            );
                          } else {
                            return (
                              <Text style={{ fontSize: 11, color: '#10b981' }}>
                                Ref Transfer: {w.payment_receipt}
                              </Text>
                            );
                          }
                        })()}
                      </View>
                    )}
                  </View>
                ))
              )
            )}
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      ) : qrisData.qris_status === 'pending' ? (
        /* Scenario 3: Pending */
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.statusCard, { borderColor: '#bfdbfe', backgroundColor: '#eff6ff', alignItems: 'center', padding: 20 }]}>
            <MaterialCommunityIcons name="clock-outline" size={48} color="#3b82f6" />
            <Text style={[styles.lockedTitle, { marginTop: 10, marginBottom: 4, textAlign: 'center' }]}>Sedang Diverifikasi</Text>
            <Text style={[styles.lockedDesc, { marginBottom: 12, textAlign: 'center' }]}>
              Berkas pendaftaran NIK KTP dan bukti lokasi usaha Anda telah diterima dan sedang ditinjau oleh Super Admin. 
              Proses verifikasi membutuhkan waktu maks 1 x 24 jam.
            </Text>
             <View style={styles.pendingStatusTag}>
              <Text style={styles.pendingStatusText}>MASIH DALAM PROSES VERIFIKASI</Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.cardHeader}>Identitas yang Diajukan</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Nama Pemilik</Text>
              <Text style={styles.detailVal}>{qrisData.last_request?.owner_name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>NIK KTP</Text>
              <Text style={styles.detailVal}>{qrisData.last_request?.ktp_number}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Alamat Usaha</Text>
              <Text style={[styles.detailVal, { lineHeight: 18 }]}>{qrisData.last_request?.business_location}</Text>
            </View>
            
            <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: '#f4eae1', paddingTop: 14 }}>
              <Text style={styles.detailLabel}>Foto KTP yang Diajukan</Text>
              {qrisData.last_request?.ktp_image ? (
                <Image
                  source={{ uri: qrisData.last_request.ktp_image }}
                  style={{ width: '100%', height: 180, borderRadius: 8, marginTop: 6, resizeMode: 'contain', backgroundColor: '#f5f5f5', borderWidth: 1, borderColor: '#e2e8f0' }}
                />
              ) : (
                <Text style={{ color: '#888', fontStyle: 'italic', marginTop: 4 }}>Foto tidak tersedia</Text>
              )}
            </View>
            
            {qrisData.last_request?.business_image && (
              <View style={{ marginTop: 14 }}>
                <Text style={styles.detailLabel}>Foto Toko yang Diajukan</Text>
                <Image
                  source={{ uri: qrisData.last_request.business_image }}
                  style={{ width: '100%', height: 180, borderRadius: 8, marginTop: 6, resizeMode: 'contain', backgroundColor: '#f5f5f5', borderWidth: 1, borderColor: '#e2e8f0' }}
                />
              </View>
            )}
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      ) : (
        /* Scenario 4: Unverified / Rejected */
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {qrisData.qris_status === 'rejected' && (
            <View style={styles.rejectAlert}>
              <Text style={styles.rejectAlertTitle}>Pendaftaran QRIS Ditolak</Text>
              <Text style={styles.rejectAlertDesc}>
                Alasan: "{qrisData.last_request?.rejection_reason || 'Berkas tidak valid'}"
              </Text>
              <Text style={styles.rejectAlertHint}>Silakan perbaiki data & kirim ulang berkas Anda di bawah.</Text>
            </View>
          )}

          <View style={styles.infoAlert}>
            <Text style={styles.infoAlertTitle}>💡 Informasi QRIS Terpusat</Text>
            <Text style={styles.infoAlertDesc}>
              - Semua transaksi QRIS pelanggan disalurkan melalui gerbang pembayaran utama Super Admin.{"\n"}
              - Hasil pembayaran dicatat instan di Saldo Toko Anda.{"\n"}
              - Tarik saldo kapan saja ke rekening bank Anda dengan mengajukan pencairan.
            </Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.formLabel}>Nama Lengkap Sesuai KTP *</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Budi Santoso"
              value={ownerName}
              onChangeText={setOwnerName}
            />

            <Text style={styles.formLabel}>Nomor NIK KTP *</Text>
            <TextInput
              style={styles.input}
              placeholder="16 Digit NIK KTP"
              keyboardType="numeric"
              maxLength={16}
              value={ktpNumber}
              onChangeText={setKtpNumber}
            />

            <Text style={styles.formLabel}>Alamat Lengkap & Lokasi Usaha *</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Tulis alamat toko fisik detail..."
              multiline
              numberOfLines={3}
              value={businessLocation}
              onChangeText={setBusinessLocation}
            />

            <Text style={styles.formLabel}>Foto E-KTP Asli *</Text>
            <TouchableOpacity style={styles.uploadBtn} activeOpacity={0.7} onPress={() => handlePickImage('ktp')}>
              <MaterialCommunityIcons name="camera" size={20} color={BRAND} />
              <Text style={styles.uploadBtnText}>
                {ktpImageUri ? 'Ubah Foto KTP' : 'Pilih Foto KTP'}
              </Text>
            </TouchableOpacity>
            {ktpImageUri && (
              <View style={{ marginTop: 8 }}>
                <Image
                  source={{ uri: ktpImageUri }}
                  style={{ width: '100%', height: 160, borderRadius: 8, resizeMode: 'contain', backgroundColor: '#f7fafc', borderWidth: 1, borderColor: '#cbd5e1' }}
                />
                <Text style={styles.fileSelectedText}>✓ Foto KTP terpilih</Text>
              </View>
            )}

            <Text style={styles.formLabel}>Foto Lokasi Usaha / Toko (Opsional)</Text>
            <TouchableOpacity style={styles.uploadBtn} activeOpacity={0.7} onPress={() => handlePickImage('business')}>
              <MaterialCommunityIcons name="storefront-outline" size={20} color={BRAND} />
              <Text style={styles.uploadBtnText}>
                {businessImageUri ? 'Ubah Foto Toko' : 'Pilih Foto Toko'}
              </Text>
            </TouchableOpacity>
            {businessImageUri && (
              <View style={{ marginTop: 8 }}>
                <Image
                  source={{ uri: businessImageUri }}
                  style={{ width: '100%', height: 160, borderRadius: 8, resizeMode: 'contain', backgroundColor: '#f7fafc', borderWidth: 1, borderColor: '#cbd5e1' }}
                />
                <Text style={styles.fileSelectedText}>✓ Foto toko terpilih</Text>
              </View>
            )}

            <TouchableOpacity 
              style={[styles.primaryBtn, { marginTop: 24 }]} 
              activeOpacity={0.8}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>Kirim Berkas Verifikasi</Text>
              )}
            </TouchableOpacity>
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      <Modal
        visible={withdrawModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setWithdrawModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 20, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>Tarik Dana Saldo QRIS</Text>
              <TouchableOpacity onPress={() => setWithdrawModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#8A7A71" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Alert */}
              <View style={{ backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 10, padding: 12, marginBottom: 16 }}>
                <Text style={{ fontSize: 12, color: '#1d4ed8', fontWeight: '800', marginBottom: 4 }}>Syarat & Ketentuan</Text>
                <Text style={{ fontSize: 12, color: '#1e40af', lineHeight: 18 }}>
                  Setiap penarikan dikenakan biaya administrasi sebesar Rp {Number(qrisData?.qris_withdrawal_fee ?? 5000).toLocaleString('id-ID')}. Minimal penarikan dana adalah Rp 10.000. Dana akan ditransfer oleh pihak InKasir ke rekening tujuan dalam waktu maksimal 1x24 jam kerja setelah disetujui.
                </Text>
              </View>

              {/* Balance */}
              <View style={{ backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#ffedd5', padding: 14, borderRadius: 10, marginBottom: 16 }}>
                <Text style={{ fontSize: 11, color: '#c2410c', fontWeight: '700' }}>Jumlah Penarikan (Seluruh Saldo):</Text>
                <Text style={{ fontSize: 24, fontWeight: '900', color: '#FF750F', marginTop: 4 }}>
                  Rp {Number(qrisData?.qris_balance || 0).toLocaleString('id-ID')}
                </Text>
              </View>

              {qrisData?.withdraw_bank_name ? (
                <View style={{ backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', borderRadius: 10, padding: 12, marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, color: '#166534', fontWeight: '800', marginBottom: 6 }}>Rekening Penerima (Paten)</Text>
                  <Text style={{ fontSize: 13, color: '#14532d', lineHeight: 20 }}>
                    • Bank: {qrisData.withdraw_bank_name}{'\n'}
                    • No. Rekening: {qrisData.withdraw_bank_account_number}{'\n'}
                    • Atas Nama: {qrisData.withdraw_bank_account_name}
                  </Text>
                  <TouchableOpacity 
                    onPress={() => {
                      setChangeBankModalVisible(true);
                      setOtpSent(false);
                      setNewBankName('');
                      setNewBankAccountNumber('');
                      setNewBankAccountName('');
                      setOtpCode('');
                    }}
                    style={{ marginTop: 8 }}
                  >
                    <Text style={{ fontSize: 12, color: '#166534', fontWeight: '800', textDecorationLine: 'underline' }}>
                      Ubah Rekening Penarikan (Perlu OTP)
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Nama Bank Penerima *</Text>
                  <TouchableOpacity
                    onPress={() => { setBankPickerTarget('withdraw'); setBankPickerSearch(''); setBankPickerVisible(true); }}
                    style={{ borderWidth: 1.2, borderColor: bankName ? '#FF750F' : '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, backgroundColor: '#fafafa', marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {bankName && (() => {
                        const found = availableBanks.find(b => b.bank_name === bankName);
                        const shortLabel = found?.short_name || bankName.split(' ')[0];
                        const BANK_COLORS: Record<string, string> = { bank_bca: '#0066AE', bank_mandiri: '#003d79', bank_bri: '#00529B', bank_bni: '#f77f00', bank_bsm: '#00833e', bank_btn: '#003087', bank_kesejahteraan_ekonomi: '#2DB34A', bank_danamon: '#EF3340', bank_cimb: '#B40915', bank_permata: '#0055a5' };
                        const bgColor = found ? (BANK_COLORS[found.bank_code] ?? '#FF750F') : '#FF750F';
                        return <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: bgColor, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 8 }}>{shortLabel}</Text></View>;
                      })()}
                      <Text style={{ fontSize: 14, color: bankName ? '#0f172a' : '#a0aec0', fontWeight: bankName ? '600' : '400' }}>
                        {bankName ? (availableBanks.find(b => b.bank_name === bankName)?.short_name || bankName.split(' ')[0]) : 'Pilih bank penerima...'}
                      </Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-down" size={18} color="#94a3b8" />
                  </TouchableOpacity>

                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Nomor Rekening Bank *</Text>
                  <TextInput
                    placeholder="Contoh: 7140123456"
                    keyboardType="numeric"
                    style={{ borderWidth: 1.2, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, fontSize: 14, backgroundColor: '#fafafa', marginBottom: 14 }}
                    value={bankAccountNumber}
                    onChangeText={setBankAccountNumber}
                  />

                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Nama Pemilik Rekening *</Text>
                  <TextInput
                    placeholder="Contoh: Budi Santoso"
                    style={{ borderWidth: 1.2, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, fontSize: 14, backgroundColor: '#fafafa', marginBottom: 16 }}
                    value={bankAccountName}
                    onChangeText={setBankAccountName}
                  />
                </View>
              )}

              <TouchableOpacity
                style={{ height: 44, borderRadius: 8, backgroundColor: '#FF750F', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}
                activeOpacity={0.8}
                onPress={handleWithdrawSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Kirim Permohonan Tarik Dana</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL UBAH REKENING BANK PENARIKAN (PERLU OTP EMAIL) */}
      <Modal
        visible={changeBankModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setChangeBankModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 20, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#2A1C15' }}>Ubah Rekening Penarikan</Text>
              <TouchableOpacity onPress={() => setChangeBankModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#8A7A71" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Alert */}
              <View style={{ backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#ffedd5', borderRadius: 10, padding: 12, marginBottom: 16 }}>
                <Text style={{ fontSize: 12, color: '#c2410c', fontWeight: '800', marginBottom: 4 }}>Verifikasi Keamanan</Text>
                <Text style={{ fontSize: 12, color: '#9a3412', lineHeight: 18 }}>
                  Perubahan rekening penarikan adalah tindakan berisiko tinggi. Anda wajib melakukan verifikasi kode OTP yang dikirimkan ke email terdaftar Anda.
                </Text>
              </View>

              {!otpSent ? (
                <View>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Nama Bank Baru *</Text>
                  <TouchableOpacity
                    onPress={() => { setBankPickerTarget('change'); setBankPickerSearch(''); setBankPickerVisible(true); }}
                    style={{ borderWidth: 1.2, borderColor: newBankName ? '#FF750F' : '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, backgroundColor: '#fafafa', marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {newBankName && (() => {
                        const found = availableBanks.find(b => b.bank_name === newBankName);
                        const shortLabel = found?.short_name || newBankName.split(' ')[0];
                        const BANK_COLORS: Record<string, string> = { bank_bca: '#0066AE', bank_mandiri: '#003d79', bank_bri: '#00529B', bank_bni: '#f77f00', bank_bsm: '#00833e', bank_btn: '#003087', bank_kesejahteraan_ekonomi: '#2DB34A', bank_danamon: '#EF3340', bank_cimb: '#B40915', bank_permata: '#0055a5' };
                        const bgColor = found ? (BANK_COLORS[found.bank_code] ?? '#FF750F') : '#FF750F';
                        return <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: bgColor, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 8 }}>{shortLabel}</Text></View>;
                      })()}
                      <Text style={{ fontSize: 14, color: newBankName ? '#0f172a' : '#a0aec0', fontWeight: newBankName ? '600' : '400' }}>
                        {newBankName ? (availableBanks.find(b => b.bank_name === newBankName)?.short_name || newBankName.split(' ')[0]) : 'Pilih bank baru...'}
                      </Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-down" size={18} color="#94a3b8" />
                  </TouchableOpacity>

                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Nomor Rekening Baru *</Text>
                  <TextInput
                    placeholder="Contoh: 7140123456"
                    keyboardType="numeric"
                    style={{ borderWidth: 1.2, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, fontSize: 14, backgroundColor: '#fafafa', marginBottom: 14 }}
                    value={newBankAccountNumber}
                    onChangeText={setNewBankAccountNumber}
                  />

                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Nama Pemilik Rekening Baru *</Text>
                  <TextInput
                    placeholder="Contoh: Budi Santoso"
                    style={{ borderWidth: 1.2, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, fontSize: 14, backgroundColor: '#fafafa', marginBottom: 16 }}
                    value={newBankAccountName}
                    onChangeText={setNewBankAccountName}
                  />

                  <TouchableOpacity
                    style={{ height: 44, borderRadius: 8, backgroundColor: '#FF750F', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}
                    activeOpacity={0.8}
                    onPress={handleRequestChangeBankOtp}
                    disabled={otpLoading}
                  >
                    {otpLoading ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Kirim Kode OTP ke Email</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <View style={{ backgroundColor: '#f8fafc', padding: 12, borderRadius: 8, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' }}>
                    <Text style={{ fontSize: 11, color: '#64748b', fontWeight: '600' }}>Rekening Baru yang Diajukan:</Text>
                    <Text style={{ fontSize: 13, color: '#0f172a', fontWeight: '600', marginTop: 4, lineHeight: 18 }}>
                      • Bank: {newBankName}{'\n'}
                      • Rekening: {newBankAccountNumber}{'\n'}
                      • Atas Nama: {newBankAccountName}
                    </Text>
                  </View>

                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4a5568', marginBottom: 6 }}>Kode OTP (Cek Email Anda) *</Text>
                  <TextInput
                    placeholder="Contoh: 123456"
                    keyboardType="numeric"
                    maxLength={6}
                    style={{ borderWidth: 1.2, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, height: 44, fontSize: 16, backgroundColor: '#fafafa', marginBottom: 16, textAlign: 'center', letterSpacing: 4 }}
                    value={otpCode}
                    onChangeText={setOtpCode}
                  />

                  <TouchableOpacity
                    style={{ height: 44, borderRadius: 8, backgroundColor: '#47a130', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}
                    activeOpacity={0.8}
                    onPress={handleVerifyChangeBankOtp}
                    disabled={otpLoading}
                  >
                    {otpLoading ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Verifikasi & Perbarui Rekening</Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ marginTop: 12, alignItems: 'center' }}
                    onPress={() => setOtpSent(false)}
                  >
                    <Text style={{ color: '#FF750F', fontWeight: '600', fontSize: 13 }}>Kembali & Koreksi Data Bank</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* SECURE PREVIEW BUKTI TRANSFER MODAL */}
      <Modal
        visible={!!previewImage}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <TouchableOpacity 
            style={{ position: 'absolute', top: 50, right: 20, zIndex: 10, padding: 10 }}
            onPress={() => setPreviewImage(null)}
          >
            <MaterialCommunityIcons name="close" size={32} color="#fff" />
          </TouchableOpacity>
          {previewImage && (
            <Image 
              source={{ uri: previewImage }} 
              style={{ width: '100%', height: '80%', resizeMode: 'contain' }} 
            />
          )}
        </View>
      </Modal>

      {/* BANK PICKER MODAL */}
      <Modal
        visible={bankPickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setBankPickerVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%' }}>
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>Pilih Bank</Text>
              <TouchableOpacity onPress={() => setBankPickerVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12, height: 42 }}>
                <MaterialCommunityIcons name="magnify" size={18} color="#94a3b8" />
                <TextInput
                  placeholder="Cari nama bank..."
                  style={{ flex: 1, marginLeft: 8, fontSize: 14, color: '#0f172a' }}
                  value={bankPickerSearch}
                  onChangeText={setBankPickerSearch}
                  autoCorrect={false}
                />
                {bankPickerSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setBankPickerSearch('')}>
                    <MaterialCommunityIcons name="close-circle" size={16} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* List */}
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {availableBanks
                .filter(b => {
                  const q = bankPickerSearch.toLowerCase();
                  return b.bank_name.toLowerCase().includes(q) || (b.short_name || '').toLowerCase().includes(q);
                })
                .map((bank) => {
                  const isSelected = bankPickerTarget === 'withdraw' ? bankName === bank.bank_name : newBankName === bank.bank_name;
                  const shortLabel = bank.short_name || bank.bank_name.split(' ')[0];
                  const BANK_COLORS: Record<string, { color: string; text: string }> = {
                    bank_bca: { color: '#0066AE', text: '#fff' },
                    bank_mandiri: { color: '#003d79', text: '#fff' },
                    bank_bri: { color: '#00529B', text: '#fff' },
                    bank_bni: { color: '#f77f00', text: '#fff' },
                    bank_bsm: { color: '#00833e', text: '#fff' },
                    bank_btn: { color: '#003087', text: '#fff' },
                    bank_kesejahteraan_ekonomi: { color: '#2DB34A', text: '#fff' },
                    bank_danamon: { color: '#EF3340', text: '#fff' },
                    bank_cimb: { color: '#B40915', text: '#fff' },
                    bank_permata: { color: '#0055a5', text: '#fff' },
                    bank_jago: { color: '#3E8EDE', text: '#fff' },
                    bank_aladin: { color: '#00B5AD', text: '#fff' },
                    bank_btpn: { color: '#C8102E', text: '#fff' },
                    bank_raya: { color: '#5D2E8C', text: '#fff' },
                    bank_neo_commerce: { color: '#01C0B3', text: '#fff' },
                    bank_dki: { color: '#003580', text: '#fff' },
                    bank_bjb: { color: '#005BAC', text: '#fff' },
                    bank_megasyariah: { color: '#D4001A', text: '#fff' },
                    bank_muamalat: { color: '#006837', text: '#fff' },
                  };
                  const meta = BANK_COLORS[bank.bank_code] ?? { color: '#64748b', text: '#fff' };
                  const badgeColor = isSelected ? '#FF750F' : meta.color;
                  return (
                    <TouchableOpacity
                      key={bank.bank_code}
                      onPress={() => {
                        if (bankPickerTarget === 'withdraw') {
                          setBankName(bank.bank_name);
                        } else {
                          setNewBankName(bank.bank_name);
                        }
                        setBankPickerVisible(false);
                      }}
                      style={{
                        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                        paddingHorizontal: 20, paddingVertical: 12,
                        borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
                        backgroundColor: isSelected ? '#fff7ed' : '#fff'
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        {/* Colored Badge Logo */}
                        <View style={{ width: 42, height: 42, borderRadius: 10, backgroundColor: badgeColor, alignItems: 'center', justifyContent: 'center', shadowColor: badgeColor, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 2 }}>
                          <Text style={{ color: '#fff', fontWeight: '900', fontSize: shortLabel.length > 4 ? 8 : shortLabel.length > 3 ? 9 : 11, textAlign: 'center', letterSpacing: -0.3 }}>{shortLabel}</Text>
                        </View>
                        {/* Names */}
                        <View>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: isSelected ? '#FF750F' : '#0f172a' }}>{shortLabel}</Text>
                          <Text style={{ fontSize: 11, color: '#64748b', marginTop: 1 }} numberOfLines={1}>{bank.bank_name}</Text>
                        </View>
                      </View>
                      {isSelected && <MaterialCommunityIcons name="check-circle" size={20} color="#FF750F" />}
                    </TouchableOpacity>
                  );
                })}
              <View style={{ height: 32 }} />
            </ScrollView>
          </View>
        </View>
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
    paddingHorizontal: 16,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1'
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: BRAND,
    marginLeft: 8,
    letterSpacing: -0.5
  },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG
  },
  lockedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    backgroundColor: BG
  },
  lockedTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#334155',
    marginTop: 16,
    marginBottom: 8
  },
  lockedDesc: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24
  },
  primaryBtn: {
    backgroundColor: BRAND,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15
  },
  scroll: {
    flex: 1,
    backgroundColor: BG,
    padding: 16
  },
  statusCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16
  },
  statusLabel: {
    fontWeight: '800',
    fontSize: 14,
    marginLeft: 8
  },
  balanceCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 18,
    borderWidth: 1.2,
    borderColor: '#FFE8DB',
    marginBottom: 16,
    alignItems: 'stretch'
  },
  balanceTitle: {
    fontSize: 12,
    color: '#a1887f',
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6
  },
  balanceVal: {
    fontSize: 28,
    fontWeight: '900',
    color: BRAND
  },
  drawBtn: {
    backgroundColor: BRAND,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 14
  },
  drawBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13
  },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1.2,
    borderColor: SEPARATOR
  },
  cardHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5d4037',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f4eae1',
    paddingBottom: 8
  },
  detailRow: {
    marginBottom: 14
  },
  detailLabel: {
    fontSize: 11,
    color: '#8d6e63',
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4
  },
  detailVal: {
    fontSize: 14,
    color: '#4e342e',
    fontWeight: '700'
  },
  pendingStatusTag: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8
  },
  pendingStatusText: {
    color: '#1d4ed8',
    fontWeight: '800',
    fontSize: 12
  },
  rejectAlert: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 14,
    marginBottom: 16
  },
  rejectAlertTitle: {
    color: '#b91c1c',
    fontWeight: '800',
    fontSize: 14,
    marginBottom: 4
  },
  rejectAlertDesc: {
    color: '#7f1d1d',
    fontSize: 13,
    fontWeight: '600'
  },
  rejectAlertHint: {
    color: '#991b1b',
    fontSize: 11,
    marginTop: 8
  },
  infoAlert: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    padding: 14,
    marginBottom: 16
  },
  infoAlertTitle: {
    color: '#b45309',
    fontWeight: '800',
    fontSize: 13,
    marginBottom: 6
  },
  infoAlertDesc: {
    color: '#78350f',
    fontSize: 12,
    lineHeight: 18
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4a5568',
    marginBottom: 6,
    marginTop: 14
  },
  input: {
    borderWidth: 1.2,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    backgroundColor: '#fafafa'
  },
  uploadBtn: {
    borderWidth: 1.2,
    borderColor: BRAND,
    borderStyle: 'dashed',
    borderRadius: 8,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fffcfb'
  },
  uploadBtnText: {
    color: BRAND,
    fontWeight: '700',
    fontSize: 13
  },
  fileSelectedText: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '600',
    marginTop: 4,
    marginLeft: 2
  }
});
