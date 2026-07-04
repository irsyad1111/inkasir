import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209';
const BG = '#FCFCFC';

export default function SecurityScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cashierPin, setCashierPin] = useState(user?.pin || '');
  const [updatingSecurity, setUpdatingSecurity] = useState(false);

  useEffect(() => {
    if (user) {
      setCashierPin(user.pin || '');
    }
  }, [user]);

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
        router.back();
      }
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal memperbarui keamanan.');
    } finally {
      setUpdatingSecurity(false);
    }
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
          <Text style={styles.headerTitle}>Keamanan</Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.card}>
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
            </View>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleUpdateSecurity}
              disabled={updatingSecurity}
              activeOpacity={0.8}
            >
              {updatingSecurity ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Update Keamanan</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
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
    borderBottomColor: '#EFE8E3' },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center' },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND },
  scroll: {
    padding: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    
    marginBottom: 24 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 6,
    textTransform: 'uppercase' },
  textInput: {
    height: 46,
    backgroundColor: '#FCFCFC',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#2A1C15',
    marginBottom: 16,
    fontWeight: '600' },
  saveBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center' },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800' } });
