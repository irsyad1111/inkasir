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

export default function AccountInfoScreen() {
  const router = useRouter();
  const { user } = useAuthStore();

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [updatingProfile, setUpdatingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setProfilePhone(user.phone || '');
    }
  }, [user]);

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
        router.back();
      }
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal memperbarui profil.');
    } finally {
      setUpdatingProfile(false);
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
          <Text style={styles.headerTitle}>Informasi Akun</Text>
          <View style={{ width: 40 }} />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.card}>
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
                style={[styles.textInput, styles.disabledInput]}
                value={user?.email}
                editable={false}
                selectTextOnFocus={false}
              />
            </View>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleUpdateProfile}
              disabled={updatingProfile}
              activeOpacity={0.8}
            >
              {updatingProfile ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Simpan Perubahan</Text>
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
  disabledInput: {
    backgroundColor: '#F3ECE7',
    color: '#8C7B70' },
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
