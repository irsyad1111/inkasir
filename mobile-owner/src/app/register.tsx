import React, { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Modal, TouchableOpacity, Image, Linking } from 'react-native';
import { TextInput, Button, Text, Card, HelperText, Checkbox } from 'react-native-paper';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { DEFAULT_API_URL } from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const BUSINESS_TYPES = [
  { value: 'retail',  label: 'Toko Ritel / Minimarket' },
  { value: 'fnb',     label: 'Warung Makan / Restoran / Café' },
  { value: 'other',   label: 'Lainnya' },
];

const STEPS = ['Informasi Toko', 'Verifikasi OTP', 'Akun Owner', 'Konfirmasi'];

interface Plan {
  id: number;
  name: string;
  price_monthly: number;
  price_yearly: number;
}

const DEFAULT_PLANS: Plan[] = [
  {
    id: 1,
    name: 'Standart',
    price_monthly: 35000,
    price_yearly: 350000 },
  {
    id: 2,
    name: 'Premium',
    price_monthly: 199000,
    price_yearly: 1990000 },
  {
    id: 3,
    name: 'Enterprise',
    price_monthly: 499000,
    price_yearly: 4990000 }
];

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export default function RegisterScreen() {
  const router = useRouter();
  const [appName, setAppName] = useState('InKasir');
  const [step, setStep] = useState(0);
  const otpInputRef = React.useRef<any>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<any>(null);
  const [errors, setErrors] = useState<any>({});
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);

  // OTP State
  const [otpChannel, setOtpChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [devOtp, setDevOtp] = useState('');

  // Coupon State
  const [couponCode, setCouponCode] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);

  // Form State
  const [form, setForm] = useState({
    store_name: '',
    store_phone: '',
    store_address: '',
    business_type: 'retail',
    owner_name: '',
    email: '',
    password: '',
    password_confirmation: '',
    plan_id: '',
    billing_cycle: 'monthly',
    referral_code: '',
    coupon_code: '',
    agree: false });

  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLANS);

  // Password visibility
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Modal selector states
  const [businessTypeModalVisible, setBusinessTypeModalVisible] = useState(false);
  const [planModalVisible, setPlanModalVisible] = useState(false);

  // Legal Modal States
  const [helpContent, setHelpContent] = useState('');
  const [privacyContent, setPrivacyContent] = useState('');
  const [helpVisible, setHelpVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);

  // Load dynamic settings & plans on startup
  useEffect(() => {
    const initData = async () => {
      setApiUrl(DEFAULT_API_URL);

      // Fetch dynamic settings & plans
      try {
        const settingsRes = await axios.get(`${DEFAULT_API_URL}/public/system-settings`);
        if (settingsRes.data?.app_name) setAppName(settingsRes.data.app_name);
        if (settingsRes.data?.help_content) setHelpContent(settingsRes.data.help_content);
        if (settingsRes.data?.privacy_policy_content) setPrivacyContent(settingsRes.data.privacy_policy_content);
      } catch (err) {
        console.log('Failed to fetch system settings on registration', err);
      }

      try {
        const plansRes = await axios.get(`${DEFAULT_API_URL}/public/plans`);
        if (plansRes.data && Array.isArray(plansRes.data) && plansRes.data.length > 0) {
          setPlans(plansRes.data);
        }
      } catch (err) {
        console.log('Failed to fetch plans on registration', err);
      }
    };
    initData();
  }, []);

  // OTP Countdown
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const set = (key: string, val: any) => setForm(f => ({ ...f, [key]: val }));

  const getSelectedPlanPrice = () => {
    if (!form.plan_id) return 0;
    const selectedPlan = plans.find(p => String(p.id) === String(form.plan_id));
    if (!selectedPlan) return 0;
    return form.billing_cycle === 'yearly' ? selectedPlan.price_yearly : selectedPlan.price_monthly;
  };

  // Reset coupon if plan or billing cycle changes
  useEffect(() => {
    setAppliedCoupon(null);
    setCouponError('');
    set('coupon_code', '');
  }, [form.plan_id, form.billing_cycle]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponError('Silakan masukkan kode kupon.');
      return;
    }
    const amt = getSelectedPlanPrice();
    if (amt <= 0) {
      setCouponError('Kupon tidak dapat digunakan pada paket gratis.');
      return;
    }
    setCheckingCoupon(true);
    setCouponError('');
    setAppliedCoupon(null);
    try {
      const { data } = await axios.get(`${apiUrl}/public/coupons/check`, {
        params: { code: couponCode.trim(), amount: amt }
      });
      if (data.valid) {
        setAppliedCoupon(data);
        set('coupon_code', data.code);
      }
    } catch (err: any) {
      setCouponError(err.response?.data?.message || 'Kupon tidak valid.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const validate = (currentStep: number) => {
    const e: any = {};
    if (currentStep === 0) {
      if (!form.store_name.trim()) e.store_name = 'Nama toko wajib diisi';
      if (!form.store_phone.trim()) e.store_phone = 'Nomor telepon wajib diisi';
      else if (!/^08[0-9]{8,11}$/.test(form.store_phone.replace(/\D/g, ''))) {
        e.store_phone = 'Nomor telepon tidak valid (harus diawali 08xx)';
      }
      if (!form.plan_id) e.plan_id = 'Pilih paket langganan Anda';
      if (!form.billing_cycle) e.billing_cycle = 'Pilih siklus tagihan Anda';
    }
    if (currentStep === 1) {
      if (!otpVerified) {
        e.otp = 'Verifikasi kode OTP terlebih dahulu';
      }
    }
    if (currentStep === 2) {
      if (!form.owner_name.trim()) e.owner_name = 'Nama owner wajib diisi';
      if (!form.email.trim()) e.email = 'Email wajib diisi';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Format email tidak valid';
      if (!form.password) e.password = 'Password wajib diisi';
      else if (form.password.length < 8) e.password = 'Password minimal 8 karakter';
      if (form.password !== form.password_confirmation) e.password_confirmation = 'Konfirmasi password tidak cocok';
    }
    if (currentStep === 3) {
      if (!form.agree) e.agree = 'Anda harus menyetujui syarat & ketentuan';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (validate(step)) setStep(s => s + 1); };
  const prev = () => setStep(s => s - 1);

  // Send OTP
  const handleSendOtp = async () => {
    setLoading(true);
    setErrors({});
    setOtpMessage('');
    setDevOtp('');
    const identifier = otpChannel === 'email' ? form.email : form.store_phone;

    if (otpChannel === 'email' && !form.email) {
      setErrors({ otp_send: 'Silakan isi alamat email Anda di tab Akun Owner terlebih dahulu atau gunakan metode WhatsApp.' });
      setLoading(false);
      return;
    }

    try {
      const { data } = await axios.post(`${apiUrl}/public/otp/send`, {
        identifier,
        channel: otpChannel,
        purpose: 'registration'
      });
      setOtpSent(true);
      setOtpMessage(data.message || 'Kode OTP berhasil dikirim!');
      setCountdown(60);

      if (data._dev) {
        setDevOtp(data._dev);
      }
    } catch (err: any) {
      setOtpSent(false);
      setErrors({ otp_send: err.response?.data?.message || 'Gagal mengirim OTP. Coba beberapa saat lagi.' });
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setErrors({ otp_code: 'Kode OTP harus berisi 6 digit angka.' });
      return;
    }
    setLoading(true);
    setErrors({});
    const identifier = otpChannel === 'email' ? form.email : form.store_phone;

    try {
      const { data } = await axios.post(`${apiUrl}/public/otp/verify`, {
        identifier,
        channel: otpChannel,
        code: otpCode,
        purpose: 'registration'
      });

      if (data.verified) {
        setOtpVerified(true);
        setOtpMessage('OTP Berhasil Diverifikasi!');
        setTimeout(() => {
          setStep(2);
        }, 800);
      }
    } catch (err: any) {
      setOtpVerified(false);
      setErrors({ otp_code: err.response?.data?.message || 'Kode OTP tidak cocok atau sudah kadaluarsa.' });
    } finally {
      setLoading(false);
    }
  };

  // Final Registration Submit
  const handleSubmit = async () => {
    if (!validate(3)) return;
    setLoading(true);
    try {
      const payload = {
        ...form,
        otp_channel:    otpChannel,
        otp_identifier: otpChannel === 'email' ? form.email : form.store_phone,
        device:         'mobile' };
      if (!payload.plan_id)      delete (payload as any).plan_id;
      if (!payload.billing_cycle) delete (payload as any).billing_cycle;
      if (!payload.coupon_code)  delete (payload as any).coupon_code;
      delete (payload as any).agree;

      const { data } = await axios.post(`${apiUrl}/public/register`, payload);
      if (data.requires_payment) {
        setSuccess({ ...data, _redirect: true });
        return;
      }
      setSuccess(data);
    } catch (err: any) {
      const apiErrors = err.response?.data?.errors || {};
      setErrors(apiErrors);
      if (err.response?.data?.message) {
        setErrors((e: any) => ({ ...e, _general: err.response.data.message }));
      }
      if (apiErrors.email || apiErrors.password || apiErrors.owner_name) setStep(2);
      else if (apiErrors.store_name || apiErrors.store_phone) setStep(0);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    // Paid subscription redirect / info
    if (success._redirect) {
      return (
        <ScrollView contentContainerStyle={styles.successScroll} style={styles.container}>
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>Akun Berhasil Dibuat!</Text>
            <Text style={styles.successSubtitle}>{success.message}</Text>
            
            <View style={styles.planSummaryBox}>
              <Text style={styles.planSummaryName}>Paket: {success.plan_name}</Text>
              <Text style={styles.planSummaryPrice}>
                Rp {formatCurrency(success.plan_price)}
                <Text style={{ fontSize: 13, fontWeight: '500' }}> / {success.billing_cycle === 'yearly' ? 'tahun' : 'bulan'}</Text>
              </Text>
            </View>

            {success.checkout_url ? (
              <>
                <View style={styles.paymentInfoBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={16} color="#B45309" />
                    <Text style={[styles.paymentInfoText, { flex: 1, marginTop: 0 }]}>Silakan klik tombol di bawah untuk menyelesaikan pembayaran di halaman Duitku.</Text>
                  </View>
                </View>                 <Button
                  mode="contained"
                  onPress={() => Linking.openURL(success.checkout_url)}
                  style={styles.submitButton}
                  labelStyle={styles.submitButtonLabel}
                  contentStyle={styles.submitButtonContent}
                >
                  Bayar Sekarang
                </Button>
              </>
            ) : (
              <>
                <View style={styles.errorPaymentBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#EF4444" />
                    <Text style={[styles.errorPaymentTitle, { marginTop: 0 }]}>Pembayaran Otomatis Gangguan</Text>
                  </View>
                  <Text style={styles.errorPaymentText}>
                    Sistem pembayaran otomatis sedang dalam pemeliharaan. Detail tagihan juga telah dikirim ke WhatsApp Anda. Silakan hubungi Administrator untuk rekening transfer.
                  </Text>
                </View>
                <Button
                  mode="contained"
                  onPress={() => Linking.openURL(`https://wa.me/6285706396393?text=Halo%20Admin,%20saya%20baru%20saja%20mendaftar%20toko%20${encodeURIComponent(success.tenant_name)}%20dengan%20paket%20${encodeURIComponent(success.plan_name)}.%20Mohon%20info%20rekening%20pembayaran.`)}
                  style={[styles.submitButton, { backgroundColor: '#25D366' }]}
                  labelStyle={styles.submitButtonLabel}
                  contentStyle={styles.submitButtonContent}
                >
                  Hubungi Admin via WhatsApp
                </Button>
              </>
            )}

            <Button mode="text" onPress={() => router.replace('/login')} style={{ marginTop: 16 }} textColor="#64748B">
              Kembali ke Login
            </Button>
          </View>
        </ScrollView>
      );
    }

    // Free plan success screen
    return (
      <ScrollView contentContainerStyle={styles.successScroll} style={styles.container}>
        <View style={styles.successCard}>
          <Text style={styles.successTitle}>Pendaftaran Berhasil!</Text>
          <Text style={styles.successSubtitle}>{success.message}</Text>
          
          {success.trial_until && (
            <View style={styles.trialBox}>
              <Text style={styles.trialText}>Masa Trial aktif hingga {success.trial_until}</Text>
            </View>
          )}

          <Button
            mode="contained"
            onPress={() => router.replace('/login')}
            style={styles.submitButton}
            labelStyle={styles.submitButtonLabel}
            contentStyle={styles.submitButtonContent}
          >
            Login Sekarang →
          </Button>
        </View>
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        {/* Back navigation */}
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={18} color="#475569" />
          <Text style={styles.backButtonText}>Kembali</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <View style={styles.logoWrapper}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={styles.logo}
            />
          </View>

          <Text style={styles.cardTitle}>Daftar ke {appName}</Text>
          <Text style={styles.cardSubtitle}>
            Amankan akun bisnis Anda dalam beberapa langkah mudah
          </Text>

          {/* Step Indicator */}
          <View style={styles.stepIndicatorContainer}>
            {STEPS.map((s, i) => (
              <React.Fragment key={s}>
                <View style={styles.stepWrapper}>
                  <View style={[
                    styles.stepBadge,
                    {
                      backgroundColor: i < step ? '#10B981' : i === step ? '#f06209' : '#FFFFFF',
                      borderColor: i < step ? '#10B981' : i === step ? '#f06209' : '#E2E8F0' }
                  ]}>
                    {i < step ? (
                      <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />
                    ) : (
                      <Text style={[
                        styles.stepBadgeText,
                        { color: i <= step ? '#FFFFFF' : '#94A3B8' }
                      ]}>
                        {i + 1}
                      </Text>
                    )}
                  </View>
                </View>
                {i < STEPS.length - 1 && (
                  <View style={[
                    styles.stepLine,
                    { backgroundColor: i < step ? '#10B981' : '#E2E8F0' }
                  ]} />
                )}
              </React.Fragment>
            ))}
          </View>

          {errors._general && (
            <View style={[styles.errorGeneralBox, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
              <MaterialCommunityIcons name="alert-circle-outline" size={16} color="#EF4444" />
              <Text style={[styles.errorGeneralText, { flex: 1, marginTop: 0 }]}>{errors._general}</Text>
            </View>
          )}

          {/* Step 0: Informasi Toko */}
          {/* Step 0: Informasi Toko */}
          {step === 0 && (
            <View>
              <TextInput
                label="Nama Toko / Outlet *"
                value={form.store_name}
                onChangeText={val => set('store_name', val)}
                placeholder="Contoh: Warung Soto Pak Budi"
                mode="outlined"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor={errors.store_name ? '#EF4444' : '#E2E8F0'}
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="store" color="#94A3B8" />}
              />
              {errors.store_name && <HelperText type="error" visible>{errors.store_name}</HelperText>}

              <TextInput
                label="Nomor Telepon WhatsApp Toko *"
                value={form.store_phone}
                onChangeText={val => set('store_phone', val)}
                placeholder="Contoh: 081234567890"
                mode="outlined"
                keyboardType="phone-pad"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor={errors.store_phone ? '#EF4444' : '#E2E8F0'}
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="phone" color="#94A3B8" />}
              />
              {errors.store_phone && <HelperText type="error" visible>{errors.store_phone}</HelperText>}

              <TextInput
                label="Alamat Toko (opsional)"
                value={form.store_address}
                onChangeText={val => set('store_address', val)}
                placeholder="Jl. Merdeka No. 1, Jakarta"
                mode="outlined"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor="#E2E8F0"
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="map-marker" color="#94A3B8" />}
              />

              <TextInput
                label="Kode Referral Sales (opsional)"
                value={form.referral_code}
                onChangeText={val => set('referral_code', val)}
                placeholder="Contoh: KHOIRUL"
                mode="outlined"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor="#E2E8F0"
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="tag" color="#94A3B8" />}
              />

              <Text style={styles.inputLabel}>Jenis Usaha</Text>
              <TouchableOpacity onPress={() => setBusinessTypeModalVisible(true)} style={styles.selectorTrigger}>
                <Text style={styles.selectorTriggerText}>
                  {BUSINESS_TYPES.find(b => b.value === form.business_type)?.label || 'Pilih Jenis Usaha'}
                </Text>
                <Text style={styles.selectorArrow}>▼</Text>
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Pilih Paket Langganan *</Text>
              <TouchableOpacity onPress={() => setPlanModalVisible(true)} style={[styles.selectorTrigger, errors.plan_id ? { borderColor: '#EF4444' } : {}]}>
                <Text style={styles.selectorTriggerText}>
                  {plans.find(p => String(p.id) === String(form.plan_id)) 
                    ? `${plans.find(p => String(p.id) === String(form.plan_id))?.name} - ${plans.find(p => String(p.id) === String(form.plan_id))?.price_monthly === 0 ? 'Gratis' : `Rp ${formatCurrency(plans.find(p => String(p.id) === String(form.plan_id))?.price_monthly || 0)}/bulan`}`
                    : '-- Silakan Pilih Paket --'}
                </Text>
                <Text style={styles.selectorArrow}>▼</Text>
              </TouchableOpacity>
              {errors.plan_id && <HelperText type="error" visible>{errors.plan_id}</HelperText>}

              <Text style={styles.inputLabel}>Siklus Tagihan *</Text>
              <View style={styles.cycleContainer}>
                <TouchableOpacity
                  style={[styles.cycleBtn, form.billing_cycle === 'monthly' ? styles.cycleBtnActive : {}]}
                  onPress={() => set('billing_cycle', 'monthly')}
                >
                  <Text style={[styles.cycleBtnText, form.billing_cycle === 'monthly' ? styles.cycleBtnTextActive : {}]}>Bulanan</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.cycleBtn, form.billing_cycle === 'yearly' ? styles.cycleBtnActive : {}]}
                  onPress={() => set('billing_cycle', 'yearly')}
                >
                  <Text style={[styles.cycleBtnText, form.billing_cycle === 'yearly' ? styles.cycleBtnTextActive : {}]}>Tahunan</Text>
                </TouchableOpacity>
              </View>

              {/* Discount Coupon code entry */}
              {getSelectedPlanPrice() > 0 && (
                <View style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                    <TextInput
                      label="Kupon Diskon (opsional)"
                      value={couponCode}
                      onChangeText={val => setCouponCode(val.toUpperCase())}
                      placeholder="Contoh: PROMO100"
                      mode="outlined"
                      dense
                      style={{ flex: 1, backgroundColor: '#FFFFFF' }}
                      activeOutlineColor="#f06209"
                      outlineColor="#E2E8F0"
                      theme={{ roundness: 12 }}
                    />
                    <Button
                      mode="contained"
                      onPress={handleApplyCoupon}
                      loading={checkingCoupon}
                      style={styles.applyCouponBtn}
                      labelStyle={{ fontSize: 13, fontWeight: '700' }}
                    >
                      Pakai
                    </Button>
                  </View>
                  {couponError ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <MaterialCommunityIcons name="alert-circle-outline" size={14} color="#EF4444" />
                      <Text style={[styles.couponErrorText, { marginTop: 0 }]}>{couponError}</Text>
                    </View>
                  ) : null}
                  {appliedCoupon && (
                    <View style={styles.couponSuccessBox}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <MaterialCommunityIcons name="check-circle-outline" size={16} color="#16A34A" />
                        <Text style={[styles.couponSuccessText, { marginTop: 0 }]}>{appliedCoupon.message}</Text>
                      </View>
                      <Text style={styles.couponDiscountText}>Potongan: Rp {formatCurrency(appliedCoupon.discount)}</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Price Preview Box */}
              {form.plan_id && getSelectedPlanPrice() > 0 && (
                <View style={styles.pricePreviewCard}>
                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>Harga Asli:</Text>
                    <Text style={styles.priceVal}>Rp {formatCurrency(getSelectedPlanPrice())}</Text>
                  </View>
                  {appliedCoupon && (
                    <View style={styles.priceRow}>
                      <Text style={[styles.priceLabel, { color: '#EF4444' }]}>Diskon Kupon:</Text>
                      <Text style={[styles.priceVal, { color: '#EF4444', fontWeight: '700' }]}>- Rp {formatCurrency(appliedCoupon.discount)}</Text>
                    </View>
                  )}
                  <View style={[styles.priceRow, styles.priceTotalRow]}>
                     <Text style={styles.priceTotalLabel}>Total Bayar:</Text>
                     <Text style={styles.priceTotalVal}>
                       Rp {formatCurrency(appliedCoupon ? appliedCoupon.final_amount : getSelectedPlanPrice())}
                     </Text>
                  </View>
                </View>
              )}

              <Button
                mode="contained"
                onPress={next}
                style={[styles.submitButton, { marginTop: 16 }]}
                labelStyle={styles.submitButtonLabel}
                contentStyle={styles.submitButtonContent}
              >
                Lanjut →
              </Button>
            </View>
          )}

          {/* Step 1: Verifikasi OTP */}
          {step === 1 && (
            <View>
              {!otpSent ? (
                // Step 1A: Choose channel and send
                <View>
                  <Text style={[styles.inputLabel, { marginBottom: 8 }]}>Pilih Saluran Pengiriman OTP</Text>
                  <View style={styles.channelWrapper}>
                    <TouchableOpacity
                      style={[styles.channelCard, otpChannel === 'whatsapp' ? styles.channelCardActive : {}]}
                      onPress={() => { setOtpChannel('whatsapp'); }}
                    >
                      <MaterialCommunityIcons 
                        name="whatsapp" 
                        size={22} 
                        color={otpChannel === 'whatsapp' ? '#f06209' : '#94A3B8'} 
                        style={{ marginBottom: 4 }}
                      />
                      <Text style={[styles.channelText, otpChannel === 'whatsapp' ? styles.channelTextActive : {}]}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.channelCard, otpChannel === 'email' ? styles.channelCardActive : {}]}
                      onPress={() => { setOtpChannel('email'); }}
                    >
                      <MaterialCommunityIcons 
                        name="email-outline" 
                        size={22} 
                        color={otpChannel === 'email' ? '#f06209' : '#94A3B8'} 
                        style={{ marginBottom: 4 }}
                      />
                      <Text style={[styles.channelText, otpChannel === 'email' ? styles.channelTextActive : {}]}>Email</Text>
                    </TouchableOpacity>
                  </View>

                  {otpChannel === 'email' && (
                    <View style={{ marginBottom: 16 }}>
                      <TextInput
                        label="Alamat Email Owner *"
                        value={form.email}
                        onChangeText={val => set('email', val)}
                        placeholder="Masukkan email Anda"
                        mode="outlined"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        style={styles.input}
                        activeOutlineColor="#f06209"
                        outlineColor="#E2E8F0"
                        theme={{ roundness: 12 }}
                        left={<TextInput.Icon icon="email" color="#94A3B8" />}
                      />
                    </View>
                  )}

                  <View style={styles.otpInfoBox}>
                    <MaterialCommunityIcons name="shield-check-outline" size={24} color="#f06209" style={{ marginBottom: 6 }} />
                    <Text style={styles.otpInfoTitle}>Kode OTP akan dikirimkan ke:</Text>
                    <Text style={styles.otpInfoIdentifier}>
                      {otpChannel === 'whatsapp' ? form.store_phone : form.email || 'Email belum diisi'}
                    </Text>

                    <Button
                      mode="contained"
                      onPress={handleSendOtp}
                      loading={loading}
                      disabled={loading || (otpChannel === 'email' && !form.email)}
                      style={[styles.sendOtpBtn, { marginTop: 16 }]}
                      labelStyle={{ fontSize: 13, fontWeight: '700' }}
                    >
                      Kirim Kode OTP
                    </Button>
                  </View>

                  {errors.otp_send && <Text style={styles.couponErrorText}>{errors.otp_send}</Text>}

                  <View style={[styles.navRow, { marginTop: 24 }]}>
                    <Button mode="outlined" onPress={prev} style={styles.navBtnBack} labelStyle={styles.navBtnLabelBack}>
                      ← Kembali
                    </Button>
                  </View>
                </View>
              ) : (
                // Step 1B: OTP Verification Screen (Screenshot Style)
                <View style={{ position: 'relative', minHeight: 450, paddingHorizontal: 8 }}>
                  
                  {/* Top Back Arrow */}
                  <TouchableOpacity 
                    onPress={() => { setOtpSent(false); setOtpCode(''); }}
                    style={{ position: 'absolute', top: -10, left: 0, zIndex: 10, padding: 8 }}
                  >
                    <MaterialCommunityIcons name="arrow-left" size={24} color="#0F172A" />
                  </TouchableOpacity>

                  {/* Centered Phone Illustration */}
                  <View style={{ alignItems: 'center', marginTop: 10, marginBottom: 20 }}>
                    <View style={{ width: 120, height: 120, justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
                      {/* Phone Body Outline */}
                      <View style={{ 
                        width: 58, 
                        height: 100, 
                        borderWidth: 3, 
                        borderColor: '#f06209', 
                        borderRadius: 12, 
                        backgroundColor: '#FFFFFF',
                        justifyContent: 'flex-start',
                        alignItems: 'center',
                        paddingTop: 6,
                        position: 'relative'
                      }}>
                        {/* Speaker line */}
                        <View style={{ width: 16, height: 2.5, backgroundColor: '#f06209', borderRadius: 2 }} />
                        {/* Inner home button dot */}
                        <View style={{ position: 'absolute', bottom: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: '#f06209' }} />
                      </View>
                      
                      {/* Speech Bubble Icon overlapping */}
                      <View style={{
                        position: 'absolute',
                        top: 24,
                        right: 12,
                        backgroundColor: '#f06209',
                        borderRadius: 8,
                        width: 44,
                        height: 34,
                        justifyContent: 'center',
                        alignItems: 'center',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.15,
                        shadowRadius: 3,
                        elevation: 3
                      }}>
                        {/* Speech bubble lines */}
                        <View style={{ width: 22, height: 2.5, backgroundColor: '#FFFFFF', borderRadius: 1.5, marginBottom: 3 }} />
                        <View style={{ width: 16, height: 2.5, backgroundColor: '#FFFFFF', borderRadius: 1.5, alignSelf: 'flex-start', marginLeft: 11 }} />
                        
                        {/* Little triangle tail */}
                        <View style={{
                          position: 'absolute',
                          bottom: -5,
                          left: 12,
                          width: 0,
                          height: 0,
                          borderLeftWidth: 5,
                          borderLeftColor: 'transparent',
                          borderRightWidth: 5,
                          borderRightColor: 'transparent',
                          borderTopWidth: 5,
                          borderTopColor: '#f06209'
                        }} />
                      </View>
                    </View>
                  </View>

                  {/* Title */}
                  <Text style={{ fontSize: 21, fontWeight: '700', color: '#0F172A', textAlign: 'center', marginBottom: 12 }}>
                    OTP Verification
                  </Text>

                  {/* Salutation & Text */}
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#0F172A', textAlign: 'center', marginBottom: 6 }}>
                    Hello {form.owner_name || form.store_name || 'Pelanggan'},
                  </Text>
                  <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19, paddingHorizontal: 16, marginBottom: 24 }}>
                    Thank you for registering with us. Please type the OTP as shared on your {otpChannel === 'whatsapp' ? 'WhatsApp' : 'email'} {
                      otpChannel === 'whatsapp' 
                        ? (form.store_phone.length > 3 ? 'XXXXXXX' + form.store_phone.replace(/\D/g, '').slice(-3) : form.store_phone)
                        : (form.email.includes('@') ? form.email.split('@')[0].slice(0, 2) + '***@' + form.email.split('@')[1] : form.email)
                    }
                  </Text>

                  {/* Hidden Code Input */}
                  <TextInput
                    ref={otpInputRef}
                    value={otpCode}
                    onChangeText={val => setOtpCode(val.replace(/\D/g, ''))}
                    maxLength={6}
                    keyboardType="number-pad"
                    style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
                  />

                  {/* 6 Styling Code Input Boxes */}
                  <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
                    {[0, 1, 2, 3, 4, 5].map((index) => {
                      const digit = otpCode[index] || '';
                      const isActive = otpCode.length === index;
                      return (
                        <TouchableOpacity
                          key={index}
                          activeOpacity={1}
                          onPress={() => otpInputRef.current?.focus()}
                          style={{
                            width: 44,
                            height: 54,
                            borderWidth: 1.5,
                            borderColor: isActive ? '#f06209' : '#E2E8F0',
                            borderRadius: 10,
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: '#FFFFFF',
                          }}
                        >
                          <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>{digit}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {errors.otp_code && <Text style={[styles.couponErrorText, { textAlign: 'center', marginBottom: 10 }]}>{errors.otp_code}</Text>}

                  {devOtp ? (
                    <View style={[styles.devOtpBox, { alignSelf: 'center', marginBottom: 16 }]}>
                      <Text style={styles.devOtpText}>Kode OTP Pengujian: {devOtp}</Text>
                    </View>
                  ) : null}

                  {/* Resend Link */}
                  <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 }}>
                    <Text style={{ fontSize: 13, color: '#64748B' }}>OTP not received? </Text>
                    <TouchableOpacity 
                      disabled={countdown > 0 || loading} 
                      onPress={handleSendOtp}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#f06209' }}>
                        {countdown > 0 ? `RESEND (${countdown}s)` : 'RESEND'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Submit Button */}
                  <Button
                    mode="contained"
                    onPress={handleVerifyOtp}
                    loading={loading}
                    disabled={loading || otpCode.length !== 6}
                    style={{
                      backgroundColor: '#f06209',
                      borderRadius: 12,
                      marginTop: 36,
                    }}
                    labelStyle={{ fontSize: 16, fontWeight: '700', color: '#FFFFFF' }}
                    contentStyle={{ height: 48 }}
                  >
                    Submit
                  </Button>
                </View>
              )}
            </View>
          )}

          {/* Step 2: Akun Owner */}
          {step === 2 && (
            <View>
              <TextInput
                label="Nama Lengkap Owner *"
                value={form.owner_name}
                onChangeText={val => set('owner_name', val)}
                placeholder="Nama lengkap Anda"
                mode="outlined"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor={errors.owner_name ? '#EF4444' : '#E2E8F0'}
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="account" color="#94A3B8" />}
              />
              {errors.owner_name && <HelperText type="error" visible>{errors.owner_name}</HelperText>}

              <TextInput
                label="Email *"
                value={form.email}
                onChangeText={val => set('email', val)}
                placeholder="email@example.com"
                mode="outlined"
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor={errors.email ? '#EF4444' : '#E2E8F0'}
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="email" color="#94A3B8" />}
              />
              {errors.email && <HelperText type="error" visible>{errors.email}</HelperText>}

              <TextInput
                label="Password *"
                value={form.password}
                onChangeText={val => set('password', val)}
                placeholder="Minimal 8 karakter"
                secureTextEntry={!showPass}
                mode="outlined"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor={errors.password ? '#EF4444' : '#E2E8F0'}
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="lock" color="#94A3B8" />}
                right={<TextInput.Icon icon={showPass ? "eye-off" : "eye"} onPress={() => setShowPass(!showPass)} color="#94A3B8" />}
              />
              {errors.password && <HelperText type="error" visible>{errors.password}</HelperText>}

              <TextInput
                label="Konfirmasi Password *"
                value={form.password_confirmation}
                onChangeText={val => set('password_confirmation', val)}
                placeholder="Ulangi password"
                secureTextEntry={!showConfirmPass}
                mode="outlined"
                style={styles.input}
                activeOutlineColor="#f06209"
                outlineColor={errors.password_confirmation ? '#EF4444' : '#E2E8F0'}
                theme={{ roundness: 12 }}
                left={<TextInput.Icon icon="lock" color="#94A3B8" />}
                right={<TextInput.Icon icon={showConfirmPass ? "eye-off" : "eye"} onPress={() => setShowConfirmPass(!showConfirmPass)} color="#94A3B8" />}
              />
              {errors.password_confirmation && <HelperText type="error" visible>{errors.password_confirmation}</HelperText>}

              <View style={styles.navRow}>
                <Button mode="outlined" onPress={prev} style={styles.navBtnBack} labelStyle={styles.navBtnLabelBack}>
                  ← Kembali
                </Button>
                <Button
                  mode="contained"
                  onPress={next}
                  style={styles.navBtnNext}
                  labelStyle={styles.submitButtonLabel}
                  contentStyle={styles.submitButtonContent}
                >
                  Lanjut →
                </Button>
              </View>
            </View>
          )}

          {/* Step 3: Konfirmasi */}
          {step === 3 && (
            <View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Ringkasan Pendaftaran</Text>
                
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Nama Toko</Text>
                  <Text style={styles.summaryVal}>{form.store_name}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Telepon</Text>
                  <Text style={styles.summaryVal}>{form.store_phone}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Jenis Usaha</Text>
                  <Text style={styles.summaryVal}>
                    {BUSINESS_TYPES.find(b => b.value === form.business_type)?.label || form.business_type}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Owner</Text>
                  <Text style={styles.summaryVal}>{form.owner_name}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Email</Text>
                  <Text style={styles.summaryVal}>{form.email}</Text>
                </View>

                <View style={styles.otpSuccessBadge}>
                  <Text style={styles.otpSuccessBadgeText}>
                    OTP Terverifikasi ({otpChannel === 'whatsapp' ? 'WhatsApp' : 'Email'})
                  </Text>
                </View>
              </View>

              <View style={styles.agreeRow}>
                <Checkbox.Android
                  status={form.agree ? 'checked' : 'unchecked'}
                  onPress={() => set('agree', !form.agree)}
                  color="#f06209"
                />
                <Text style={styles.agreeText}>
                  Saya menyetujui{' '}
                  <Text style={styles.agreeLink} onPress={() => setHelpVisible(true)}>Syarat & Ketentuan</Text>
                  {' '}dan{' '}
                  <Text style={styles.agreeLink} onPress={() => setPrivacyVisible(true)}>Kebijakan Privasi</Text>
                  {' '}{appName}.
                </Text>
              </View>
              {errors.agree && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={14} color="#EF4444" />
                  <Text style={[styles.couponErrorText, { marginTop: 0 }]}>{errors.agree}</Text>
                </View>
              )}

              <View style={styles.navRow}>
                <Button mode="outlined" onPress={prev} disabled={loading} style={styles.navBtnBack} labelStyle={styles.navBtnLabelBack}>
                  ← Kembali
                </Button>
                <Button
                  mode="contained"
                  onPress={handleSubmit}
                  loading={loading}
                  disabled={loading}
                  style={styles.navBtnNext}
                  labelStyle={styles.submitButtonLabel}
                  contentStyle={styles.submitButtonContent}
                >
                  Daftar Sekarang
                </Button>
              </View>
            </View>
          )}

          <TouchableOpacity style={{ marginTop: 24, alignSelf: 'center' }} onPress={() => router.replace('/login')}>
            <Text style={{ fontSize: 13, color: '#64748B', fontWeight: '500' }}>
              Sudah punya akun? <Text style={{ color: '#f06209', fontWeight: '700' }}>Masuk di sini</Text>
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── CUSTOM BOTTOM SELECTOR MODAL: BUSINESS TYPE ── */}
        <Modal visible={businessTypeModalVisible} transparent animationType="slide" onRequestClose={() => setBusinessTypeModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Pilih Jenis Usaha</Text>
                <TouchableOpacity onPress={() => setBusinessTypeModalVisible(false)}>
                  <Text style={styles.modalCloseBtn}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 300 }}>
                {BUSINESS_TYPES.map(bt => (
                  <TouchableOpacity
                    key={bt.value}
                    style={[styles.modalItem, form.business_type === bt.value ? styles.modalItemActive : {}]}
                    onPress={() => {
                      set('business_type', bt.value);
                      setBusinessTypeModalVisible(false);
                    }}
                  >
                    <Text style={[styles.modalItemText, form.business_type === bt.value ? styles.modalItemTextActive : {}]}>
                      {bt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* ── CUSTOM BOTTOM SELECTOR MODAL: SUBSCRIPTION PLANS ── */}
        <Modal visible={planModalVisible} transparent animationType="slide" onRequestClose={() => setPlanModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Pilih Paket Langganan</Text>
                <TouchableOpacity onPress={() => setPlanModalVisible(false)}>
                  <Text style={styles.modalCloseBtn}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 300 }}>
                {plans.map(p => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.modalItem, String(form.plan_id) === String(p.id) ? styles.modalItemActive : {}]}
                    onPress={() => {
                      set('plan_id', String(p.id));
                      setPlanModalVisible(false);
                    }}
                  >
                    <Text style={[styles.modalItemText, String(form.plan_id) === String(p.id) ? styles.modalItemTextActive : {}]}>
                      {p.name} - {p.price_monthly === 0 ? 'Gratis' : `Rp ${formatCurrency(p.price_monthly)}/bulan`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* ── HELP MODAL ── */}
        <Modal visible={helpVisible} transparent animationType="fade" onRequestClose={() => setHelpVisible(false)}>
          <View style={styles.modalOverlayCenter}>
            <View style={styles.modalContentCenter}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, justifyContent: 'center' }}>
                <MaterialCommunityIcons name="information-outline" size={20} color="#f06209" />
                <Text style={styles.modalTitleCenter}>Syarat & Ketentuan</Text>
              </View>
              <ScrollView style={{ maxHeight: 300, marginBottom: 16 }}>
                <Text style={styles.modalBodyCenter}>
                  {helpContent || 'Syarat & ketentuan belum diatur oleh administrator.'}
                </Text>
              </ScrollView>
              <Button mode="contained" onPress={() => setHelpVisible(false)} style={styles.submitButton}>
                Tutup
              </Button>
            </View>
          </View>
        </Modal>

        {/* ── PRIVACY MODAL ── */}
        <Modal visible={privacyVisible} transparent animationType="fade" onRequestClose={() => setPrivacyVisible(false)}>
          <View style={styles.modalOverlayCenter}>
            <View style={styles.modalContentCenter}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, justifyContent: 'center' }}>
                <MaterialCommunityIcons name="shield-account-outline" size={20} color="#10B981" />
                <Text style={[styles.modalTitleCenter, { color: '#10B981' }]}>Kebijakan Privasi</Text>
              </View>
              <ScrollView style={{ maxHeight: 300, marginBottom: 16 }}>
                <Text style={styles.modalBodyCenter}>
                  {privacyContent || 'Kebijakan privasi belum diatur oleh administrator.'}
                </Text>
              </ScrollView>
              <Button mode="contained" onPress={() => setPrivacyVisible(false)} style={[styles.submitButton, { backgroundColor: '#10B981' }]}>
                Saya Setuju
              </Button>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF', // Clean flat white background
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 30,
    alignSelf: 'flex-start',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  backButtonText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '700',
    marginLeft: 6 },
  card: {
    backgroundColor: '#FFFFFF', // Laid flat on screen
  },
  logoWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    marginTop: 10 },
  logo: {
    width: 280,
    height: 96,
    resizeMode: 'contain' },
  cardTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.5 },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24 },
  stepIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28 },
  stepWrapper: {
    flexDirection: 'column',
    alignItems: 'center' },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center' },
  stepBadgeText: {
    fontSize: 12,
    fontWeight: '700' },
  stepLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 8,
    maxWidth: 40 },
  errorGeneralBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.2)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 20 },
  errorGeneralText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '500' },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    marginTop: 12 },
  input: {
    marginBottom: 4,
    backgroundColor: '#FFFFFF',
    height: 48,
    fontSize: 14 },
  selectorTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    backgroundColor: '#FFFFFF',
    marginBottom: 12 },
  selectorTriggerText: {
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '500' },
  selectorArrow: {
    fontSize: 10,
    color: '#94A3B8' },
  cycleContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12 },
  cycleBtn: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF' },
  cycleBtnActive: {
    borderColor: '#f06209',
    backgroundColor: 'rgba(240, 98, 9, 0.05)' },
  cycleBtnText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600' },
  cycleBtnTextActive: {
    color: '#f06209',
    fontWeight: '700' },
  applyCouponBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    justifyContent: 'center',
    height: 42,
    alignSelf: 'flex-end' },
  couponErrorText: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500' },
  couponSuccessBox: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 8 },
  couponSuccessText: {
    color: '#16A34A',
    fontSize: 13,
    fontWeight: '700' },
  couponDiscountText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2 },
  pricePreviewCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginVertical: 14 },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6 },
  priceLabel: {
    fontSize: 13,
    color: '#64748B' },
  priceVal: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500' },
  priceTotalRow: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    paddingTop: 8,
    marginTop: 4 },
  priceTotalLabel: {
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '700' },
  priceTotalVal: {
    fontSize: 15,
    color: '#f06209',
    fontWeight: '800' },
  submitButton: {
    backgroundColor: '#f06209',
    borderRadius: 12 },
  submitButtonContent: {
    height: 54, // Match login page button height
  },
  submitButtonLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF' },
  // Step 1: OTP styles
  channelWrapper: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16 },
  channelCard: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center' },
  channelCardActive: {
    borderColor: '#f06209',
    backgroundColor: 'rgba(240, 98, 9, 0.05)',
    borderWidth: 1.5 },
  channelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569' },
  channelTextActive: {
    color: '#f06209' },
  otpInfoBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    alignItems: 'center' },
  otpInfoTitle: {
    fontSize: 12,
    color: '#64748B' },
  otpInfoIdentifier: {
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '700',
    marginVertical: 4 },
  sendOtpBtn: {
    marginTop: 10,
    backgroundColor: '#f06209',
    borderRadius: 10 },
  resendBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6 },
  resendBtnText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600' },
  otpCodeInput: {
    width: 160,
    height: 48,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 4,
    backgroundColor: '#FFFFFF',
    marginBottom: 8 },
  devOtpBox: {
    backgroundColor: 'rgba(251, 191, 36, 0.06)',
    borderColor: '#FBBF24',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 8 },
  devOtpText: {
    color: '#D97706',
    fontSize: 12,
    fontWeight: '700' },
  otpStatusText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
    marginVertical: 12 },
  navRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16 },
  navBtnBack: {
    flex: 1,
    borderRadius: 12,
    borderColor: '#E2E8F0' },
  navBtnLabelBack: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700' },
  navBtnNext: {
    flex: 2,
    backgroundColor: '#f06209',
    borderRadius: 12 },
  // Step 3: Confirmation Styles
  summaryCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16 },
  summaryTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8 },
  summaryLabel: {
    fontSize: 13,
    color: '#64748B' },
  summaryVal: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600' },
  otpSuccessBadge: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center' },
  otpSuccessBadgeText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '700' },
  agreeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16 },
  agreeText: {
    fontSize: 12,
    color: '#64748B',
    flex: 1,
    lineHeight: 18,
    marginTop: 4 },
  agreeLink: {
    color: '#f06209',
    fontWeight: '700' },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 20 },
  // Selector Modal styling
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end' },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12 },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A' },
  modalCloseBtn: {
    fontSize: 18,
    color: '#94A3B8',
    fontWeight: '600' },
  modalItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC' },
  modalItemActive: {
    backgroundColor: 'rgba(240, 98, 9, 0.05)',
    borderRadius: 8,
    paddingHorizontal: 8 },
  modalItemText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500' },
  modalItemTextActive: {
    color: '#f06209',
    fontWeight: '700' },
  // Legal Center modals
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20 },
  modalContentCenter: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20 },
  modalTitleCenter: {
    fontSize: 16,
    fontWeight: '800',
    color: '#f06209',
    marginBottom: 12,
    textAlign: 'center' },
  modalBodyCenter: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20 },
  // Success Card styling
  successScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20 },
  successCard: {
    backgroundColor: '#FFFFFF', // Laid flat on screen
    paddingHorizontal: 20,
    paddingVertical: 40,
    alignItems: 'stretch' },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8 },
  successSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20 },
  planSummaryBox: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center' },
  planSummaryName: {
    color: '#C2410C',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 4 },
  planSummaryPrice: {
    color: '#EA580C',
    fontSize: 20,
    fontWeight: '800' },
  paymentInfoBox: {
    backgroundColor: 'rgba(16,185,129,0.06)',
    borderColor: 'rgba(16,185,129,0.2)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 20 },
  paymentInfoText: {
    color: '#10B981',
    fontWeight: '600',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18 },
  errorPaymentBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 20 },
  errorPaymentTitle: {
    fontWeight: '700',
    color: '#991B1B',
    fontSize: 14,
    marginBottom: 4 },
  errorPaymentText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#B91C1C' },
  trialBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.2)',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginVertical: 20,
    alignItems: 'center' },
  trialText: {
    color: '#10B981',
    fontWeight: '600',
    fontSize: 13 } });
