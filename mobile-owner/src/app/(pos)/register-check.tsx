import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Platform, StatusBar as RNStatusBar } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { usePosStore } from '../../store/posStore';
import api from '../../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND = '#f06209';

export default function RegisterCheckScreen() {
  const { user, loading } = useAuthStore();
  const { register, loadRegister } = usePosStore();
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [debugStep, setDebugStep] = useState<string>('Memulai otentikasi...');

  useEffect(() => {
    if (loading) {
      setDebugStep('Memuat profil otentikasi...');
      return;
    }

    setDebugStep('Memeriksa izin akses kasir...');
    const roleName = user?.role?.toLowerCase() || '';
    const isSuperOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin' || (user as any)?.roles?.[0] === 'super_admin';
    const hasPosAccess = isSuperOrAdmin || user?.permissions?.includes('pos_access');

    if (!hasPosAccess) {
      setDebugStep('Akses ditolak: Tidak memiliki izin kasir.');
      setError('Anda tidak memiliki izin Akses Kasir (POS).');
      setChecking(false);
      setTimeout(() => {
        router.replace('/(tabs)');
      }, 2500);
      return;
    }

    checkRegisterStatus();
  }, [loading, user]);

  const checkRegisterStatus = async () => {
    try {
      setDebugStep('Membaca sesi kasir lokal...');
      await loadRegister();

      setDebugStep('Menghubungkan ke server untuk status kas...');
      
      // Safety timeout: 8 seconds limit for the API request
      const apiPromise = api.get('/pos/register/status');
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Koneksi timeout ke server (8s)')), 8000)
      );

      const response = await Promise.race([apiPromise, timeoutPromise]);
      const data = response.data;
      
      setDebugStep('Menganalisis status sesi kasir...');
      const reg = data?.register;
      if (reg && reg.status === 'open') {
        setDebugStep('Kasir terbuka. Membuka layar kasir...');
        await usePosStore.getState().setRegister(reg);
        router.replace('/(pos)/cashier');
      } else {
        setDebugStep('Kasir ditutup. Membuka form buka kasir...');
        router.replace('/(pos)/open-register');
      }
    } catch (err: any) {
      console.log('checkRegisterStatus error details:', err);
      const errMsg = err?.response?.data?.message || err?.message || 'Terjadi kesalahan tidak diketahui.';
      setDebugStep(`Terjadi kesalahan: ${errMsg}`);
      
      if (err?.response?.status === 404 || err?.response?.data?.status === 'closed') {
        router.replace('/(pos)/open-register');
      } else {
        setError(`Gagal memeriksa status kasir: ${errMsg}`);
        setChecking(false);
      }
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDFCFB' }}>
      <View style={styles.container}>
        <StatusBar style="dark" />
        <MaterialCommunityIcons name="cash-register" size={64} color={BRAND} />
        <Text style={styles.title}>Menyiapkan Kasir</Text>
        <Text style={styles.subtitle}>Selamat datang, {user?.name || 'Kasir'}</Text>
        
        {checking && !error && (
          <View style={{ alignItems: 'center', marginTop: 24 }}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={{ fontSize: 12, color: '#A39081', marginTop: 12, fontWeight: '600' }}>
              {debugStep}
            </Text>
          </View>
        )}
        
        {error && (
          <View style={styles.errorBox}>
            <MaterialCommunityIcons name="wifi-off" size={20} color="#EF4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDFCFB',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2A1C15',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#A39081',
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 14,
    marginTop: 24,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 13,
    color: '#EF4444',
    fontWeight: '600',
    flex: 1,
  },
});
