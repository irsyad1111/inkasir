import React, { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Modal, TouchableOpacity, Image, Linking, ActivityIndicator } from 'react-native';
import { TextInput, Button, Text, Card, HelperText, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import api, { DEFAULT_API_URL } from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [showConfig, setShowConfig] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const theme = useTheme();

  // Dynamic help & privacy states
  const [helpContent, setHelpContent] = useState('');
  const [privacyContent, setPrivacyContent] = useState('');
  const [helpVisible, setHelpVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);

  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  
  // Inactive subscription redirect states
  const [inactiveSubVisible, setInactiveSubVisible] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState(0);
  const [billingCycle, setBillingCycle] = useState('monthly');
  
  // Web Payment Modal states
  const [showWebPaymentModal, setShowWebPaymentModal] = useState(false);
  const [paymentUrlToLoad, setPaymentUrlToLoad] = useState('');

  // Forgot Password States
  const [forgotVisible, setForgotVisible] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotChannel, setForgotChannel] = useState<'email' | 'whatsapp'>('email');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');

  const handleSendForgotOtp = async () => {
    if (!forgotIdentifier) {
      setForgotError('Email / nomor WhatsApp wajib diisi.');
      return;
    }
    setForgotError('');
    setForgotLoading(true);
    try {
      await axios.post(`${apiUrl}/public/otp/send`, {
        identifier: forgotIdentifier,
        channel: forgotChannel,
        purpose: 'reset_password' });
      setForgotStep(2);
    } catch (err: any) {
      setForgotError(err.response?.data?.message || 'Gagal mengirim kode OTP.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResendForgotOtp = async () => {
    setForgotError('');
    setForgotLoading(true);
    try {
      await axios.post(`${apiUrl}/public/otp/send`, {
        identifier: forgotIdentifier,
        channel: forgotChannel,
        purpose: 'reset_password' });
    } catch (err: any) {
      setForgotError(err.response?.data?.message || 'Gagal mengirim ulang kode OTP.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!forgotCode || !forgotNewPassword || !forgotConfirmPassword) {
      setForgotError('Semua kolom wajib diisi.');
      return;
    }
    if (forgotNewPassword.length < 8) {
      setForgotError('Password minimal 8 karakter.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('Konfirmasi password tidak cocok.');
      return;
    }
    setForgotError('');
    setForgotLoading(true);
    try {
      await axios.post(`${apiUrl}/public/reset-password`, {
        identifier: forgotIdentifier,
        channel: forgotChannel,
        code: forgotCode,
        password: forgotNewPassword,
        password_confirmation: forgotConfirmPassword });
      setForgotVisible(false);
      setForgotStep(1);
      setForgotIdentifier('');
      setForgotCode('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      alert('Password berhasil diperbarui. Silakan login dengan password baru.');
    } catch (err: any) {
      setForgotError(err.response?.data?.message || 'Gagal mereset password. Pastikan kode OTP benar.');
    } finally {
      setForgotLoading(false);
    }
  };

  // Fetch legal contents on startup
  useEffect(() => {
    const initData = async () => {
      setApiUrl(DEFAULT_API_URL);

      // Fetch dynamic branding & legal documents
      try {
        const { data } = await axios.get(`${DEFAULT_API_URL}/public/system-settings`);
        if (data?.help_content) setHelpContent(data.help_content);
        if (data?.privacy_policy_content) setPrivacyContent(data.privacy_policy_content);
      } catch (err) {
        console.log('Failed to fetch dynamic settings on mobile login', err);
      }
    };
    initData();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Email dan password wajib diisi.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      // Perform request
      const response = await axios.post(`${apiUrl}/login`, {
        email,
        password,
        device: 'mobile' });

      const { token, user } = response.data;
      if (user) {
        const rolesArray = Array.isArray(user.roles) ? user.roles : (user.role ? [user.role] : []);
        let roleName = 'employee';
        
        if (rolesArray.length > 0) {
          const first = rolesArray[0];
          roleName = typeof first === 'object' && first !== null ? first.name : String(first);
        } else if (user.role) {
          roleName = user.role;
        } else if (user.branch_id) {
          roleName = 'employee'; // fallback cashier
        }
        
        user.role = roleName.toLowerCase();
        await login(token, user);
      } else {
        setError('Akses ditolak. Data pengguna tidak ditemukan.');
      }
    } catch (e: any) {
      console.log('Login error, running fallback demo simulation:', e.message);
      
      // Fallback demo simulation for offline/local-testing convenience
      if (email === 'owner@toko.com' && password === 'password') {
        const mockUser = {
          id: 1,
          name: 'Budi Santoso (Owner)',
          email: 'owner@toko.com',
          role: 'owner',
          tenant_id: 1 };
        await login('demo_mock_jwt_token', mockUser);
      } else if (email === 'kasir@toko.com' && password === 'password') {
        const mockUser = {
          id: 2,
          name: 'Siti Aminah (Kasir)',
          email: 'kasir@toko.com',
          role: 'kasir',
          tenant_id: 1,
          branch_id: 1 };
        await login('demo_mock_jwt_token', mockUser);
      } else {
        const errorData = e.response?.data;
        if (errorData?.code === 'SUBSCRIPTION_INACTIVE') {
          setCheckoutUrl(errorData.checkout_url || '');
          setPlanName(errorData.plan_name || 'Premium');
          setPlanPrice(errorData.plan_price || 0);
          setBillingCycle(errorData.billing_cycle || 'monthly');
          setInactiveSubVisible(true);
        } else {
          setError(
            e.response?.data?.message || 
            'Gagal menghubungkan ke server. Gunakan email: owner@toko.com / kasir@toko.com & password: password untuk mode demo offline.'
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        
        <View style={styles.card}>
          {/* Illustration Container */}
          <View style={{ alignItems: 'center', marginBottom: 20, marginTop: 10 }}>
            <View style={{ width: 140, height: 120, justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
              {/* Phone Outline */}
              <View style={{
                width: 54,
                height: 90,
                borderWidth: 2.5,
                borderColor: '#1E293B',
                borderRadius: 8,
                backgroundColor: '#FFFFFF',
                justifyContent: 'center',
                alignItems: 'center'
              }}>
                {/* Micro avatar circle inside phone */}
                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#f06209', justifyContent: 'center', alignItems: 'center' }}>
                  <MaterialCommunityIcons name="account" size={12} color="#FFFFFF" />
                </View>
                {/* Horizontal lines */}
                <View style={{ width: 24, height: 2, backgroundColor: '#E2E8F0', marginTop: 6, borderRadius: 1 }} />
                <View style={{ width: 16, height: 2, backgroundColor: '#E2E8F0', marginTop: 3, borderRadius: 1 }} />
              </View>
              {/* Overlapping figure dot and plant elements */}
              <View style={{ position: 'absolute', bottom: 10, left: 18, width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFF5EB', justifyContent: 'center', alignItems: 'center' }}>
                <MaterialCommunityIcons name="security" size={14} color="#f06209" />
              </View>
            </View>
          </View>

          {/* Centered Logo Text */}
          <Text style={{ fontSize: 24, fontWeight: '800', color: '#0F172A', textAlign: 'center', marginBottom: 4 }}>
            Login
          </Text>

          {/* Header Title & Subtitle (Left aligned) */}
          <View style={{ alignSelf: 'flex-start', marginBottom: 24 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>Let's Get Started</Text>
            <Text style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>create an account</Text>
          </View>

          {/* Form Fields with labels above */}
          <View style={{ width: '100%', marginBottom: 16 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1E293B', marginBottom: 6 }}>Email or Mobile</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="example@gmail.com"
              mode="outlined"
              autoCapitalize="none"
              keyboardType="email-address"
              style={{ backgroundColor: '#F8FAFC', height: 48, fontSize: 14 }}
              activeOutlineColor="#f06209"
              outlineColor="transparent"
              placeholderTextColor="#94A3B8"
              theme={{ roundness: 12 }}
            />
          </View>

          <View style={{ width: '100%', marginBottom: 12 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1E293B', marginBottom: 6 }}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••••••"
              mode="outlined"
              secureTextEntry={!isPasswordVisible}
              style={{ backgroundColor: '#F8FAFC', height: 48, fontSize: 14 }}
              activeOutlineColor="#f06209"
              outlineColor="transparent"
              placeholderTextColor="#94A3B8"
              theme={{ roundness: 12 }}
              right={
                <TextInput.Icon 
                  icon={isPasswordVisible ? "eye-off" : "eye"} 
                  color="#f06209"
                  onPress={() => setIsPasswordVisible(!isPasswordVisible)}
                />
              }
            />
          </View>

          {error ? (
            <HelperText type="error" visible style={{ paddingHorizontal: 0, marginBottom: 12, color: '#EF4444' }}>
              {error}
            </HelperText>
          ) : null}

          {/* Lupa Password Link */}
          <TouchableOpacity 
            style={{ alignSelf: 'flex-end', marginBottom: 24 }} 
            onPress={() => {
              setForgotStep(1);
              setForgotIdentifier('');
              setForgotCode('');
              setForgotNewPassword('');
              setForgotConfirmPassword('');
              setForgotError('');
              setForgotVisible(true);
            }}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#64748B' }}>Forgot password?</Text>
          </TouchableOpacity>

          {/* Submit Button */}
          <Button
            mode="contained"
            onPress={handleLogin}
            loading={loading}
            disabled={loading}
            style={{ backgroundColor: '#f06209', borderRadius: 12, width: '100%', marginVertical: 8 }}
            labelStyle={{ fontSize: 15, fontWeight: '800', color: '#FFFFFF' }}
            contentStyle={{ height: 50 }}
          >
            Login
          </Button>

          {/* Footer Text */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16, marginBottom: 8 }}>
            <Text style={{ fontSize: 13, color: '#64748B', fontWeight: '500' }}>Already have account? </Text>
            <TouchableOpacity onPress={() => router.push('/register')} activeOpacity={0.7}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#f06209' }}>Sign In</Text>
            </TouchableOpacity>
          </View>

          {/* Legal Footer Links */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 20 }}>
            <TouchableOpacity onPress={() => setHelpVisible(true)} activeOpacity={0.7}>
              <Text style={{ color: '#f06209', fontWeight: '600', fontSize: 13 }}>Butuh Bantuan?</Text>
            </TouchableOpacity>
            <Text style={{ color: '#E2E8F0' }}>|</Text>
            <TouchableOpacity onPress={() => setPrivacyVisible(true)} activeOpacity={0.7}>
              <Text style={{ color: '#f06209', fontWeight: '600', fontSize: 13 }}>Kebijakan Privasi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* ── MOBILE LOGIN: HELP MODAL ── */}
      <Modal visible={helpVisible} transparent animationType="fade" onRequestClose={() => setHelpVisible(false)}>
        <View style={mobileModalStyles.modalOverlay}>
          <View style={mobileModalStyles.modalContainer}>
            <Text style={mobileModalStyles.modalTitle}>Bantuan & FAQ</Text>
            <ScrollView style={{ maxHeight: 300, marginBottom: 16 }}>
              <Text style={mobileModalStyles.modalBody}>
                {helpContent || 'Panduan bantuan belum diatur oleh superadmin platform.'}
              </Text>
            </ScrollView>
            <Button mode="contained" onPress={() => setHelpVisible(false)} style={styles.submitButton}>
              Tutup Bantuan
            </Button>
          </View>
        </View>
      </Modal>

      {/* ── MOBILE LOGIN: PRIVACY MODAL ── */}
      <Modal visible={privacyVisible} transparent animationType="fade" onRequestClose={() => setPrivacyVisible(false)}>
        <View style={mobileModalStyles.modalOverlay}>
          <View style={mobileModalStyles.modalContainer}>
            <Text style={mobileModalStyles.modalTitle}>Kebijakan Privasi</Text>
            <ScrollView style={{ maxHeight: 300, marginBottom: 16 }}>
              <Text style={mobileModalStyles.modalBody}>
                {privacyContent || 'Kebijakan privasi belum diatur oleh superadmin platform.'}
              </Text>
            </ScrollView>
            <Button mode="contained" onPress={() => setPrivacyVisible(false)} style={styles.submitButton}>
              Saya Mengerti
            </Button>
          </View>
        </View>
      </Modal>

      {/* ── MOBILE LOGIN: FORGOT PASSWORD MODAL ── */}
      <Modal visible={forgotVisible} transparent animationType="fade" onRequestClose={() => setForgotVisible(false)}>
        <View style={mobileModalStyles.modalOverlay}>
          <View style={mobileModalStyles.modalContainer}>
            <Text style={mobileModalStyles.modalTitle}>Lupa Password</Text>
            
            {forgotStep === 1 ? (
              <View style={{ gap: 14 }}>
                <Text style={{ fontSize: 13, color: '#64748B', lineHeight: 18, marginBottom: 4 }}>
                  Masukkan Email atau nomor WhatsApp terdaftar Anda untuk menerima kode verifikasi OTP.
                </Text>

                <TextInput
                  label="Email / WhatsApp"
                  value={forgotIdentifier}
                  onChangeText={setForgotIdentifier}
                  placeholder="contoh: user@email.com atau 0812..."
                  mode="outlined"
                  autoCapitalize="none"
                  style={styles.input}
                  activeOutlineColor="#f06209"
                  outlineColor="#E2E8F0"
                  theme={{ roundness: 12 }}
                />

                <Text style={{ fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 4 }}>
                  Saluran Pengiriman OTP:
                </Text>
                
                <View style={{ flexDirection: 'row', gap: 16, marginBottom: 8 }}>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      borderWidth: 1.5,
                      borderColor: forgotChannel === 'email' ? '#f06209' : '#E2E8F0',
                      borderRadius: 10,
                      padding: 10,
                      justifyContent: 'center',
                      backgroundColor: forgotChannel === 'email' ? '#FFF5EB' : '#FFFFFF' }}
                    onPress={() => setForgotChannel('email')}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: forgotChannel === 'email' ? '#f06209' : '#64748B' }}>Email</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      borderWidth: 1.5,
                      borderColor: forgotChannel === 'whatsapp' ? '#f06209' : '#E2E8F0',
                      borderRadius: 10,
                      padding: 10,
                      justifyContent: 'center',
                      backgroundColor: forgotChannel === 'whatsapp' ? '#FFF5EB' : '#FFFFFF' }}
                    onPress={() => setForgotChannel('whatsapp')}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: forgotChannel === 'whatsapp' ? '#f06209' : '#64748B' }}>WhatsApp</Text>
                  </TouchableOpacity>
                </View>

                {forgotError ? (
                  <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '600' }}>{forgotError}</Text>
                ) : null}

                <Button
                  mode="contained"
                  onPress={handleSendForgotOtp}
                  loading={forgotLoading}
                  disabled={forgotLoading}
                  style={styles.submitButton}
                >
                  Kirim OTP
                </Button>

                <Button mode="text" onPress={() => setForgotVisible(false)} textColor="#64748B" style={{ marginTop: -4 }}>
                  Batal
                </Button>
              </View>
            ) : (
              <View style={{ gap: 14 }}>
                <Text style={{ fontSize: 13, color: '#64748B', lineHeight: 18, marginBottom: 4 }}>
                  Kami mengirimkan kode OTP ke <Text style={{ fontWeight: '700', color: '#1E293B' }}>{forgotIdentifier}</Text>. Masukkan kode tersebut beserta password baru Anda.
                </Text>

                <TextInput
                  label="Kode OTP (6 Digit)"
                  value={forgotCode}
                  onChangeText={setForgotCode}
                  placeholder="123456"
                  maxLength={6}
                  keyboardType="number-pad"
                  mode="outlined"
                  style={styles.input}
                  activeOutlineColor="#f06209"
                  outlineColor="#E2E8F0"
                  theme={{ roundness: 12 }}
                />

                <TextInput
                  label="Password Baru"
                  value={forgotNewPassword}
                  onChangeText={setForgotNewPassword}
                  placeholder="Minimal 8 karakter"
                  secureTextEntry
                  mode="outlined"
                  style={styles.input}
                  activeOutlineColor="#f06209"
                  outlineColor="#E2E8F0"
                  theme={{ roundness: 12 }}
                />

                <TextInput
                  label="Konfirmasi Password Baru"
                  value={forgotConfirmPassword}
                  onChangeText={setForgotConfirmPassword}
                  placeholder="Ulangi password baru"
                  secureTextEntry
                  mode="outlined"
                  style={styles.input}
                  activeOutlineColor="#f06209"
                  outlineColor="#E2E8F0"
                  theme={{ roundness: 12 }}
                />

                {forgotError ? (
                  <Text style={{ color: '#EF4444', fontSize: 12, fontWeight: '600' }}>{forgotError}</Text>
                ) : null}

                <Button
                  mode="contained"
                  onPress={handleResetPassword}
                  loading={forgotLoading}
                  disabled={forgotLoading}
                  style={styles.submitButton}
                >
                  Reset Password
                </Button>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                  <TouchableOpacity onPress={() => setForgotStep(1)}>
                    <Text style={{ color: '#64748B', fontSize: 12, fontWeight: '600' }}>Kembali</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleResendForgotOtp} disabled={forgotLoading}>
                    <Text style={{ color: '#f06209', fontSize: 12, fontWeight: '700' }}>Kirim Ulang OTP</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* ── MOBILE LOGIN: INACTIVE SUBSCRIPTION MODAL ── */}
      <Modal visible={inactiveSubVisible} transparent animationType="fade" onRequestClose={() => setInactiveSubVisible(false)}>
        <View style={mobileModalStyles.modalOverlay}>
          <View style={mobileModalStyles.modalContainer}>
            <Text style={mobileModalStyles.modalTitle}>Langganan Belum Aktif ⚠️</Text>
            <View style={{ marginBottom: 20, alignItems: 'center' }}>
              <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 18, marginBottom: 16 }}>
                Selesaikan pembayaran untuk mengaktifkan paket langganan toko Anda.
              </Text>
              <View style={{ backgroundColor: '#F8FAFC', width: '100%', borderRadius: 12, padding: 16, borderColor: '#E2E8F0', borderWidth: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 4 }}>Paket: {planName}</Text>
                <Text style={{ fontSize: 13, color: '#64748B', marginBottom: 8 }}>Siklus: {billingCycle === 'yearly' ? 'Tahunan' : 'Bulanan'}</Text>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#f06209' }}>
                  Rp {Number(planPrice).toLocaleString('id-ID')}
                </Text>
              </View>
            </View>
            {checkoutUrl ? (
              <Button
                mode="contained"
                onPress={() => {
                  setInactiveSubVisible(false);
                  setPaymentUrlToLoad(checkoutUrl);
                  setShowWebPaymentModal(true);
                }}
                style={styles.submitButton}
                labelStyle={styles.submitButtonLabel}
              >
                Bayar Sekarang
              </Button>
            ) : (
              <Button
                mode="contained"
                onPress={() => {
                  setInactiveSubVisible(false);
                  Linking.openURL(`https://wa.me/6285706396393?text=Halo%20Admin,%20langganan%20toko%20saya%20belum%20aktif.%20Paket:%20${encodeURIComponent(planName)}%20(${billingCycle}).%20Mohon%20info%20rekening%20pembayaran%20atau%20aktivasi%20manual.`);
                }}
                style={[styles.submitButton, { backgroundColor: '#25D366' }]}
                labelStyle={styles.submitButtonLabel}
              >
                Hubungi Admin via WhatsApp
              </Button>
            )}
            <Button
              mode="text"
              onPress={() => setInactiveSubVisible(false)}
              textColor="#64748B"
              style={{ marginTop: 8 }}
            >
              Tutup
            </Button>
          </View>
        </View>
      </Modal>

      {/* ── WEB PAYMENT MODAL ── */}
      <Modal
        visible={showWebPaymentModal}
        animationType="slide"
        onRequestClose={() => {
          setShowWebPaymentModal(false);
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
              <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
            </TouchableOpacity>
            <Text style={{
              fontSize: 18,
              fontWeight: '800',
              color: '#2A1C15',
              marginLeft: 8
            }}>
              Pembayaran Langganan
            </Text>
          </View>

          {/* WebView */}
          <WebView
            source={{ uri: paymentUrlToLoad }}
            style={{ flex: 1 }}
            startInLoadingState={true}
            renderLoading={() => (
              <ActivityIndicator
                color="#f06209"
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
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const mobileModalStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20 },
  modalContainer: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20 },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f06209',
    marginBottom: 12,
    textAlign: 'center' },
  modalBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20 } });

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF', // Clean flat white background
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24 },
  card: {
    backgroundColor: '#FFFFFF', // Laid flat on screen
  },
  logoWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    marginTop: 20 },
  logo: {
    width: '100%',
    height: 160,
    resizeMode: 'contain' },
  cardTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.5 },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 28 },
  input: {
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    height: 48,
    fontSize: 14 },
  errorText: {
    marginBottom: 12,
    paddingHorizontal: 0,
    fontSize: 12,
    color: '#EF4444' },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginTop: -8,
    marginBottom: 24 },
  forgotPasswordText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f06209' },
  submitButton: {
    backgroundColor: '#f06209',
    borderRadius: 12 },
  submitButtonContent: {
    height: 54 },
  submitButtonLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF' },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 24 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center' },
  footerText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500' },
  footerLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f06209' },
  configToggle: {
    marginTop: 20 },
  configCard: {
    marginTop: 12,
    borderRadius: 16,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF' },
  configHint: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 6 } });
