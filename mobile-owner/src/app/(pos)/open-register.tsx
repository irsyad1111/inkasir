import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput,
  ActivityIndicator,  Platform, StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { usePosStore } from '../../store/posStore';
import api from '../../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';

const BRAND = '#f06209';
const GREEN = '#10B981';

interface Branch {
  id: number;
  name: string;
  address?: string;
}

export default function OpenRegisterScreen() {
  const { user, logout } = useAuthStore();
  const { setRegister } = usePosStore();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [openingCash, setOpeningCash] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchingBranches, setFetchingBranches] = useState(true);

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      const { data } = await api.get('/pos/branches');
      const list: Branch[] = Array.isArray(data) ? data : [];
      setBranches(list);
      // Auto-select if user has a branch or only one branch exists
      if (user?.branch_id) {
        const userBranch = list.find(b => b.id === user.branch_id);
        if (userBranch) setSelectedBranch(userBranch);
      } else if (list.length === 1) {
        setSelectedBranch(list[0]);
      }
    } catch (e: any) {
      console.log('Failed fetching branches list for cashier registration:', e);
      setBranches([]);
      setSelectedBranch(null);
      showAlert('Koneksi Gagal', 'Gagal mengambil daftar outlet aktif dari server.');
    } finally {
      setFetchingBranches(false);
    }
  };

  const formatThousands = (val: string) => {
    const num = val.replace(/\D/g, '');
    return num ? String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
  };

  const parseAmount = (val: string) => parseInt(val.replace(/\./g, '').replace(/,/g, ''), 10) || 0;

  const handleOpenRegister = async () => {
    if (!selectedBranch) {
      showAlert('Pilih Outlet', 'Silakan pilih outlet kasir terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        branch_id: selectedBranch.id,
        opening_cash: parseAmount(openingCash),
      };
      const { data } = await api.post('/pos/register/open', payload);
      await setRegister({
        ...data.register,
        branch: selectedBranch,
      });
      router.replace('/(pos)/cashier');
    } catch (err: any) {
      showAlert(
        'Gagal Buka Kasir',
        err?.response?.data?.message || 'Terjadi kesalahan. Coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    showAlert('Keluar', 'Yakin ingin keluar dari aplikasi?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDFCFB' }}>
      <View style={styles.root}>
        <StatusBar style="dark" />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {!user?.branch_id && (
              <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={{ marginRight: 12, padding: 2 }}>
                <MaterialCommunityIcons name="arrow-left" size={26} color="#2A1C15" />
              </TouchableOpacity>
            )}
            <MaterialCommunityIcons name="cash-register" size={22} color={BRAND} />
            <Text style={styles.headerTitle}>Buka Kasir</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <MaterialCommunityIcons name="logout" size={20} color="#A39081" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Welcome card */}
          <View style={styles.welcomeCard}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{(user?.name || 'K').charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={styles.welcomeName}>{user?.name || 'Kasir'}</Text>
            <Text style={styles.welcomeSub}>Siap memulai shift kerja Anda?</Text>
          </View>

          {/* Branch selection */}
          <Text style={styles.sectionLabel}>PILIH OUTLET</Text>
          {fetchingBranches ? (
            <ActivityIndicator color={BRAND} style={{ marginVertical: 20 }} />
          ) : (
            <View style={styles.branchList}>
              {branches.map((branch) => {
                const isSelected = selectedBranch?.id === branch.id;
                return (
                  <TouchableOpacity
                    key={branch.id}
                    style={[styles.branchCard, isSelected && styles.branchCardActive]}
                    onPress={() => setSelectedBranch(branch)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name="store-outline"
                      size={20}
                      color={isSelected ? BRAND : '#A39081'}
                    />
                    <Text style={[styles.branchName, isSelected && styles.branchNameActive]}>
                      {branch.name}
                    </Text>
                    {isSelected && (
                      <MaterialCommunityIcons name="check-circle" size={18} color={BRAND} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Opening cash */}
          <Text style={styles.sectionLabel}>UANG AWAL (OPTIONAL)</Text>
          <View style={styles.inputRow}>
            <Text style={styles.currencyPrefix}>Rp</Text>
            <TextInput
              style={styles.cashInput}
              value={openingCash}
              onChangeText={(t) => setOpeningCash(formatThousands(t))}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor="#CDBEB3"
            />
          </View>

          {/* Open button */}
          <TouchableOpacity
            style={[styles.openBtn, (!selectedBranch || loading) && styles.openBtnDisabled]}
            onPress={handleOpenRegister}
            disabled={!selectedBranch || loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="play-circle-outline" size={22} color="#fff" />
                <Text style={styles.openBtnText}>Mulai Shift Kasir</Text>
              </>
            )}
          </TouchableOpacity>

          <View style={{ height: 32 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FDFCFB',
  },
  header: {
    height: 56,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 18, fontWeight: '900', color: BRAND },
  logoutBtn: { padding: 8 },

  scroll: { padding: 20 },

  welcomeCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 24,
    alignItems: 'center',
    marginBottom: 28,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEF0ED',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 28, fontWeight: '900', color: BRAND },
  welcomeName: { fontSize: 18, fontWeight: '800', color: '#2A1C15', marginBottom: 4 },
  welcomeSub: { fontSize: 13, color: '#A39081', fontWeight: '600' },

  sectionLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#A39081',
    letterSpacing: 1.2,
    marginBottom: 10,
    marginTop: 4,
  },

  branchList: { gap: 10, marginBottom: 28 },
  branchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16,
  },
  branchCardActive: {
    borderColor: BRAND,
    backgroundColor: '#FEF0ED',
  },
  branchName: { flex: 1, fontSize: 14, fontWeight: '700', color: '#5C4A41' },
  branchNameActive: { color: BRAND },

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 16,
    height: 52,
    marginBottom: 28,
  },
  currencyPrefix: {
    fontSize: 14,
    fontWeight: '800',
    color: '#A39081',
    marginRight: 10,
  },
  cashInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: '#2A1C15',
  },

  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 16,
  },
  openBtnDisabled: { backgroundColor: '#A7F3D0', opacity: 0.6 },
  openBtnText: { fontSize: 16, fontWeight: '900', color: '#fff' },
});
