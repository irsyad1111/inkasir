import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Platform,
  Alert,
  StatusBar as RNStatusBar
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Divider, Button, Provider as PaperProvider } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';
import { useAuthStore } from '../store/authStore';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const cleanQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '0';
  const num = parseFloat(val);
  return isNaN(num) ? '0' : String(Number(num));
};

const formatDayDateYear = (dateStr: string | null | undefined): string => {
  if (!dateStr) return '-';
  try {
    const parts = dateStr.split(' ')[0].split('-');
    if (parts.length !== 3) {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return getIndoFormattedDate(date);
    }
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return getIndoFormattedDate(date);
  } catch (e) {
    return dateStr;
  }
};

const getIndoFormattedDate = (date: Date): string => {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const dayName = days[date.getDay()];
  const day = date.getDate();
  const monthName = months[date.getMonth()];
  const year = date.getFullYear();
  return `${dayName}, ${day} ${monthName} ${year}`;
};

export default function OpnameSessionScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuthStore();

  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];
  const canEditOpname = isOwnerOrAdmin || userPermissions.includes('opname_edit');
  const canCompleteOpname = isOwnerOrAdmin || userPermissions.includes('opname_complete');

  const [sessionData, setSessionData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actualInput, setActualInput] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);

  const fetchSessionDetail = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/admin/stock-opnames/${id}`);
      const data = response.data;
      setSessionData(data);
      
      const inputs: Record<string, string> = {};
      (data.items || []).forEach((itm: any) => {
        inputs[String(itm.id)] = itm.actual_quantity !== null ? cleanQty(itm.actual_quantity) : '';
      });
      setActualInput(inputs);
    } catch (e: any) {
      console.log('Failed fetching opname session detail:', e);
      showAlert('Gagal', 'Gagal memuat detail sesi opname.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchSessionDetail();
    }
  }, [id]);

  const handleUpdateActual = (itemId: number, text: string) => {
    setActualInput((prev) => ({ ...prev, [String(itemId)]: text }));
  };

  const handleSaveProgress = async () => {
    setSaving(true);
    try {
      const itemsPayload = Object.entries(actualInput)
        .filter(([_, val]) => val !== '')
        .map(([itemId, val]) => ({
          id: parseInt(itemId, 10),
          actual_quantity: parseInt(val, 10)
        }));

      await api.post(`/admin/stock-opnames/${id}/items`, { items: itemsPayload });
      showAlert('Sukses', 'Progress opname berhasil disimpan.');
      fetchSessionDetail();
    } catch (e: any) {
      showAlert('Gagal', e.response?.data?.message || 'Gagal menyimpan progress opname.');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteOpnameAction = () => {
    Alert.alert(
      'Selesaikan Opname?',
      'Stok sistem akan disesuaikan mengikuti hitungan fisik Anda. Tindakan ini tidak dapat dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Selesaikan',
          style: 'destructive',
          onPress: async () => {
            setCompleting(true);
            try {
              // Save first
              const itemsPayload = Object.entries(actualInput)
                .filter(([_, val]) => val !== '')
                .map(([itemId, val]) => ({
                  id: parseInt(itemId, 10),
                  actual_quantity: parseInt(val, 10)
                }));
              await api.post(`/admin/stock-opnames/${id}/items`, { items: itemsPayload });
              await api.post(`/admin/stock-opnames/${id}/complete`);
              showAlert('Sukses', 'Opname selesai! Stok toko telah disesuaikan.');
              router.back();
            } catch (e: any) {
              showAlert('Gagal', e.response?.data?.message || 'Gagal menyelesaikan sesi opname.');
            } finally {
              setCompleting(false);
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <StatusBar style="dark" />
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <Text style={styles.whiteHeaderTitle}>Lembar Hitung Stok</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.centerWrap}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={styles.loadingText}>Memuat produk opname...</Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!sessionData) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }}>
          <StatusBar style="dark" />
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <Text style={styles.whiteHeaderTitle}>Lembar Hitung Stok</Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.centerWrap}>
            <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#8A7A71" />
            <Text style={styles.emptyTitle}>Data Sesi Tidak Ditemukan</Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <PaperProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: BG }} edges={['top', 'left', 'right']}>
          <StatusBar style="dark" />

          {/* HEADER */}
          <View style={styles.whiteHeader}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
            </TouchableOpacity>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.whiteHeaderTitle}>Lembar Hitung Stok Fisik</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: BRAND, marginTop: 1 }}>
                {sessionData.opname_number}
              </Text>
            </View>
            <View style={{ width: 40, alignItems: 'flex-end' }}>
              <View style={[styles.statusBadge, { backgroundColor: sessionData.status === 'completed' ? '#ECFDF5' : '#EFF6FF' }]}>
                <Text style={[styles.statusBadgeText, { color: sessionData.status === 'completed' ? '#10B981' : '#2563EB' }]}>
                  {sessionData.status === 'completed' ? 'SELESAI' : 'PROSES'}
                </Text>
              </View>
            </View>
          </View>

          {/* INFO CARD */}
          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              <Text style={{ fontWeight: '800', color: '#2A1C15' }}>Outlet:</Text> {sessionData.branch?.name}
            </Text>
            <Text style={[styles.infoText, { marginTop: 4 }]}>
              <Text style={{ fontWeight: '800', color: '#2A1C15' }}>Perekam:</Text> {sessionData.user?.name || '-'}
            </Text>
            <Text style={[styles.infoText, { marginTop: 4 }]}>
              <Text style={{ fontWeight: '800', color: '#2A1C15' }}>Tanggal Sesi:</Text> {formatDayDateYear(sessionData.opname_date)}
            </Text>
            {sessionData.notes && (
              <Text style={[styles.infoText, { marginTop: 4 }]}>
                <Text style={{ fontWeight: '800', color: '#2A1C15' }}>Catatan:</Text> {sessionData.notes}
              </Text>
            )}
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
            {/* ITEMS LIST */}
            <View style={{ paddingHorizontal: 16, marginTop: 12 }}>
              {(sessionData.items || []).map((item: any) => {
                const actualText = actualInput[String(item.id)] || '';
                const actualVal = actualText !== '' ? parseFloat(actualText) : null;
                const diff = actualVal !== null ? actualVal - parseFloat(item.system_quantity) : null;

                return (
                  <View key={item.id} style={styles.opnameItemCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.prodName}>{item.product_name}</Text>
                        <Text style={styles.prodSku}>SKU: {item.product_sku || '-'}</Text>
                      </View>

                      {/* Selisih Badge */}
                      {diff !== null && (
                        <View
                          style={[
                            styles.diffBadge,
                            { backgroundColor: diff === 0 ? '#ECFDF5' : diff > 0 ? '#EFF6FF' : '#FEF2F2' }
                          ]}
                        >
                          <Text
                            style={[
                              styles.diffBadgeText,
                              { color: diff === 0 ? '#10B981' : diff > 0 ? '#2563EB' : '#EF4444' }
                            ]}
                          >
                            {diff === 0 ? 'Sesuai' : diff > 0 ? `Selisih: +${cleanQty(diff)}` : `Selisih: ${cleanQty(diff)}`} Pcs
                          </Text>
                        </View>
                      )}
                    </View>

                    <Divider style={{ marginVertical: 10, backgroundColor: '#F4EAE1' }} />

                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                      <View style={{ flex: 1, backgroundColor: '#FAF5F1', borderRadius: 8, padding: 8, borderWidth: 1, borderColor: '#E6D8CE' }}>
                        <Text style={styles.cardLabel}>Stok Sistem</Text>
                        <Text style={styles.cardValue}>{cleanQty(item.system_quantity)} Pcs</Text>
                      </View>

                      <View style={{ flex: 1.2 }}>
                        <Text style={styles.inputLabel}>Jumlah Fisik (Rak) *</Text>
                        <TextInput
                          style={styles.textInput}
                          value={actualText}
                          onChangeText={(text) => handleUpdateActual(item.id, text)}
                          placeholder="Masukkan fisik..."
                          placeholderTextColor="#A39081"
                          keyboardType="number-pad"
                          editable={sessionData.status === 'in_progress' && canEditOpname}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          {/* STICKY FOOTER ACTIONS */}
          {sessionData.status === 'in_progress' && (canEditOpname || canCompleteOpname) && (
            <View style={styles.stickyFooter}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {canEditOpname && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { borderColor: BRAND, borderWidth: 1.5, backgroundColor: '#FFFFFF', flex: 1 }]}
                    onPress={handleSaveProgress}
                    disabled={saving}
                    activeOpacity={0.8}
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color={BRAND} />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="content-save-outline" size={18} color={BRAND} style={{ marginRight: 4 }} />
                        <Text style={[styles.actionBtnText, { color: BRAND }]}>Simpan</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {canCompleteOpname && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: BRAND, flex: 1.4 }]}
                    onPress={handleCompleteOpnameAction}
                    disabled={completing}
                    activeOpacity={0.8}
                  >
                    {completing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="check-all" size={18} color="#FFFFFF" style={{ marginRight: 4 }} />
                        <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>Selesaikan Opname</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

        </SafeAreaView>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F4EAE1'
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center'
  },
  whiteHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2A1C15',
    textAlign: 'center'
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignItems: 'center'
  },
  statusBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase'
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '700'
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    marginTop: 12
  },
  infoCard: {
    backgroundColor: '#FAF5F1',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E6D8CE'
  },
  infoText: {
    fontSize: 12,
    color: '#5C4A41'
  },
  opnameItemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F4EAE1'
  },
  prodName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15'
  },
  prodSku: {
    fontSize: 10,
    color: '#8A7A71',
    marginTop: 1
  },
  diffBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start'
  },
  diffBadgeText: {
    fontSize: 10,
    fontWeight: '900'
  },
  cardLabel: {
    fontSize: 9,
    color: '#8A7A71',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3
  },
  cardValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
    marginTop: 2
  },
  inputLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#8A7A71',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 4
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: BRAND,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15'
  },
  stickyFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F4EAE1',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16
  },
  actionBtn: {
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center'
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '900'
  }
});
