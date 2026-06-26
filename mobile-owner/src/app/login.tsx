import React, { useState, useEffect } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Modal, TouchableOpacity, Image } from 'react-native';
import { TextInput, Button, Text, Card, HelperText, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import api, { DEFAULT_API_URL } from '../services/api';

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

  // Load custom API URL preference and fetch legal contents
  useEffect(() => {
    const initData = async () => {
      let activeUrl = DEFAULT_API_URL;
      try {
        const storedUrl = await SecureStore.getItemAsync('custom_api_url');
        if (storedUrl) {
          activeUrl = storedUrl;
          setApiUrl(storedUrl);
        }
      } catch (e) {}

      // Fetch dynamic branding & legal documents
      try {
        const { data } = await axios.get(`${activeUrl}/public/system-settings`);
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
      // Save the custom API URL preference
      await SecureStore.setItemAsync('custom_api_url', apiUrl);

      // Perform request
      const response = await axios.post(`${apiUrl}/login`, {
        email,
        password,
      });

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
          tenant_id: 1,
        };
        await login('demo_mock_jwt_token', mockUser);
      } else if (email === 'kasir@toko.com' && password === 'password') {
        const mockUser = {
          id: 2,
          name: 'Siti Aminah (Kasir)',
          email: 'kasir@toko.com',
          role: 'kasir',
          tenant_id: 1,
          branch_id: 1,
        };
        await login('demo_mock_jwt_token', mockUser);
      } else {
        setError(
          e.response?.data?.message || 
          'Gagal menghubungkan ke server. Gunakan email: owner@toko.com / kasir@toko.com & password: password untuk mode demo offline.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        
        <View style={styles.card}>
          {/* Logo */}
          <View style={styles.logoWrapper}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={styles.logo}
            />
          </View>

          {/* Header Title & Subtitle */}
          <Text style={styles.cardTitle}>Selamat Datang Kembali</Text>
          <Text style={styles.cardSubtitle}>
            Masuk ke akun InKasir Anda untuk mulai mengelola bisnis.
          </Text>

          {/* Form Fields */}
          <Text style={styles.inputLabel}>Email atau Nomor Telepon</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="user@email.com"
            mode="outlined"
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
            activeOutlineColor="#FF750F"
            outlineColor="#E2E8F0"
            placeholderTextColor="#94A3B8"
            theme={{ roundness: 12 }}
            left={<TextInput.Icon icon="account" color="#94A3B8" />}
          />

          <Text style={styles.inputLabel}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            mode="outlined"
            secureTextEntry={!isPasswordVisible}
            style={styles.input}
            activeOutlineColor="#FF750F"
            outlineColor="#E2E8F0"
            placeholderTextColor="#94A3B8"
            theme={{ roundness: 12 }}
            left={<TextInput.Icon icon="lock" color="#94A3B8" />}
            right={
              <TextInput.Icon 
                icon={isPasswordVisible ? "eye-off" : "eye"} 
                color="#94A3B8"
                onPress={() => setIsPasswordVisible(!isPasswordVisible)}
              />
            }
          />

          {error ? (
            <HelperText type="error" visible style={styles.errorText}>
              {error}
            </HelperText>
          ) : null}

          {/* Lupa Password Link */}
          <TouchableOpacity 
            style={styles.forgotPasswordContainer} 
            onPress={() => setHelpVisible(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.forgotPasswordText}>Lupa Password?</Text>
          </TouchableOpacity>

          {/* Submit Button */}
          <Button
            mode="contained"
            onPress={handleLogin}
            loading={loading}
            disabled={loading}
            style={styles.submitButton}
            labelStyle={styles.submitButtonLabel}
            contentStyle={styles.submitButtonContent}
          >
            Masuk →
          </Button>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Footer Text */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Belum punya akun? </Text>
            <TouchableOpacity onPress={() => router.push('/register')} activeOpacity={0.7}>
              <Text style={styles.footerLink}>Daftar Sekarang</Text>
            </TouchableOpacity>
          </View>

          {/* Legal Footer Links */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 20 }}>
            <TouchableOpacity onPress={() => setHelpVisible(true)} activeOpacity={0.7}>
              <Text style={{ color: '#FF750F', fontWeight: '600', fontSize: 13 }}>Butuh Bantuan?</Text>
            </TouchableOpacity>
            <Text style={{ color: '#E2E8F0' }}>|</Text>
            <TouchableOpacity onPress={() => setPrivacyVisible(true)} activeOpacity={0.7}>
              <Text style={{ color: '#FF750F', fontWeight: '600', fontSize: 13 }}>Kebijakan Privasi</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Toggle Server Config for easier local networking */}
        <Button 
          mode="text" 
          onPress={() => setShowConfig(!showConfig)}
          style={styles.configToggle}
          textColor="#64748B"
        >
          {showConfig ? 'Sembunyikan Pengaturan Server' : 'Pengaturan Alamat Server API'}
        </Button>

        {showConfig ? (
          <Card style={styles.configCard} mode="outlined">
            <Card.Content>
              <TextInput
                label="Base API URL"
                value={apiUrl}
                onChangeText={setApiUrl}
                mode="outlined"
                dense
                autoCapitalize="none"
                style={styles.input}
              />
              <Text style={styles.configHint}>
                * Gunakan alamat IP komputer server Anda (misal: http://192.168.1.100:8000/api) jika menguji menggunakan HP fisik di jaringan Wi-Fi yang sama.
              </Text>
            </Card.Content>
          </Card>
        ) : null}
      </ScrollView>

      {/* ── MOBILE LOGIN: HELP MODAL ── */}
      <Modal visible={helpVisible} transparent animationType="fade" onRequestClose={() => setHelpVisible(false)}>
        <View style={mobileModalStyles.modalOverlay}>
          <View style={mobileModalStyles.modalContainer}>
            <Text style={mobileModalStyles.modalTitle}>ℹ️ Bantuan & FAQ</Text>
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
            <Text style={[mobileModalStyles.modalTitle, { color: '#10B981' }]}>🛡️ Kebijakan Privasi</Text>
            <ScrollView style={{ maxHeight: 300, marginBottom: 16 }}>
              <Text style={mobileModalStyles.modalBody}>
                {privacyContent || 'Kebijakan privasi belum diatur oleh superadmin platform.'}
              </Text>
            </ScrollView>
            <Button mode="contained" onPress={() => setPrivacyVisible(false)} style={[styles.submitButton, { backgroundColor: '#10B981' }]}>
              Saya Mengerti
            </Button>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const mobileModalStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FF750F',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6', // light warm grey
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 36,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 3,
  },
  logoWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 140,
    height: 48,
    resizeMode: 'contain',
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 28,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  input: {
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    height: 48,
    fontSize: 14,
  },
  errorText: {
    marginBottom: 12,
    paddingHorizontal: 0,
    fontSize: 12,
    color: '#EF4444',
  },
  forgotPasswordContainer: {
    alignSelf: 'flex-end',
    marginTop: -8,
    marginBottom: 24,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FF750F',
  },
  submitButton: {
    backgroundColor: '#FF750F',
    borderRadius: 12,
    shadowColor: '#FF750F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonContent: {
    height: 48,
  },
  submitButtonLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 24,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FF750F',
  },
  configToggle: {
    marginTop: 20,
  },
  configCard: {
    marginTop: 12,
    borderRadius: 16,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  configHint: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 6,
  },
});
