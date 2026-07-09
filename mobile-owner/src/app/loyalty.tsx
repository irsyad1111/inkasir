import { showAlert } from '../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Platform,
  ActivityIndicator,
  TextInput,
  
  StatusBar as RNStatusBar, LayoutAnimation, UIManager, Animated } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Portal, Dialog, Divider, Button, Switch } from 'react-native-paper';
import api from '../services/api';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

const cleanQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '0';
  const num = parseFloat(val);
  return isNaN(num) ? '0' : String(Number(num));
};

const formatThousands = (val: any) => {
  if (val === null || val === undefined || val === '') return '';
  
  let str = String(val);
  
  if (typeof val === 'number') {
    str = String(Math.round(val));
  } else if (str.includes('.')) {
    const parts = str.split('.');
    if (parts.length === 2 && parts[1].length <= 2) {
      str = parts[0];
    } else {
      str = str.replace(/\./g, '');
    }
  }
  
  const clean = str.replace(/\D/g, '');
  if (!clean) return '';
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const parseThousands = (val: string) => {
  if (!val) return '0';
  return val.replace(/\./g, '');
};

const COLOR_CHIPS = [
  '#CD7F32', // Bronze
  '#64748B', // Silver
  '#D97706', // Gold
  '#0284C7', // Platinum/Blue
  '#8B5CF6', // Purple/Violet
  '#10B981', // Emerald/Green
  '#EF4444', // Ruby/Red
  '#EC4899', // Pink
];

export default function LoyaltyScreen() {
  const [activeTab, setActiveTab] = useState<'rules' | 'tiers'>('rules');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [tabProgress] = useState(new Animated.Value(activeTab === 'rules' ? 0 : 1));

  useEffect(() => {
    Animated.timing(tabProgress, {
      toValue: activeTab === 'rules' ? 0 : 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [activeTab]);

  const leftPos = tabProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['1%', '50%'],
  });

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  // Configuration States
  const [isEnabled, setIsEnabled] = useState(false);
  const [allowRedeem, setAllowRedeem] = useState(true);
  const [earnType, setEarnType] = useState<'per_amount' | 'per_transaction'>('per_amount');
  const [earnValue, setEarnValue] = useState('10000');
  const [earnPoint, setEarnPoint] = useState('1');
  const [minTransaction, setMinTransaction] = useState('0');
  const [redeemRate, setRedeemRate] = useState('1000');
  const [maxRedeemPercent, setMaxRedeemPercent] = useState('100');
  const [savingConfig, setSavingConfig] = useState(false);

  // Tiers States
  const [tiers, setTiers] = useState<any[]>([]);
  const [isTierModalOpen, setIsTierModalOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<any>(null);
  const [tierName, setTierName] = useState('');
  const [tierColor, setTierColor] = useState('#CD7F32');
  const [tierDiscountRate, setTierDiscountRate] = useState('0');
  const [tierMinSpent, setTierMinSpent] = useState('0');
  const [tierMinPoints, setTierMinPoints] = useState('0');
  const [savingTier, setSavingTier] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [configRes, tiersRes] = await Promise.all([
        api.get('/admin/point-config'),
        api.get('/admin/tiers'),
      ]);

      const conf = configRes.data;
      setIsEnabled(!!conf.is_enabled);
      setAllowRedeem(!!conf.allow_redeem);
      setEarnType(conf.earn_type || 'per_amount');
      setEarnValue(formatThousands(conf.earn_value ?? 10000));
      setEarnPoint(cleanQty(conf.earn_point ?? 1));
      setMinTransaction(formatThousands(conf.min_transaction ?? 0));
      setRedeemRate(formatThousands(conf.redeem_rate ?? 1000));
      setMaxRedeemPercent(cleanQty(conf.max_redeem_percent ?? 100));

      const tierList = Array.isArray(tiersRes.data) ? tiersRes.data : [];
      setTiers(tierList);
    } catch (err) {
      // Offline fallback values
      setIsEnabled(true);
      setAllowRedeem(true);
      setEarnType('per_amount');
      setEarnValue(formatThousands('10000'));
      setEarnPoint('1');
      setMinTransaction(formatThousands('0'));
      setRedeemRate(formatThousands('1000'));
      setMaxRedeemPercent('50');

      setTiers([
        { id: 1, name: 'Bronze Member', color: '#CD7F32', min_spent: 0, min_points: 0, discount_rate: 0 },
        { id: 2, name: 'Silver Member', color: '#64748B', min_spent: 1000000, min_points: 100, discount_rate: 2 },
        { id: 3, name: 'Gold Member', color: '#D97706', min_spent: 5000000, min_points: 500, discount_rate: 5 },
        { id: 4, name: 'Platinum Member', color: '#0284C7', min_spent: 15000000, min_points: 1500, discount_rate: 10 },
      ]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      const payload = {
        is_enabled: isEnabled,
        allow_redeem: allowRedeem,
        earn_type: earnType,
        earn_value: parseFloat(parseThousands(earnValue)) || 0,
        earn_point: parseFloat(earnPoint) || 0,
        min_transaction: parseFloat(parseThousands(minTransaction)) || 0,
        redeem_rate: parseFloat(parseThousands(redeemRate)) || 0,
        max_redeem_percent: parseFloat(maxRedeemPercent) || 0 };

      await api.put('/admin/point-config', payload);
      showAlert('Sukses', 'Konfigurasi Poin berhasil disimpan');
      loadData();
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal menyimpan konfigurasi poin');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleOpenTierModal = (tier: any = null) => {
    setEditingTier(tier);
    if (tier) {
      setTierName(tier.name);
      setTierColor(tier.color || '#CD7F32');
      setTierDiscountRate(cleanQty(tier.discount_rate || 0));
      setTierMinSpent(formatThousands(tier.min_spent || 0));
      setTierMinPoints(cleanQty(tier.min_points || 0));
    } else {
      setTierName('');
      setTierColor('#CD7F32');
      setTierDiscountRate('0');
      setTierMinSpent('0');
      setTierMinPoints('0');
    }
    setIsTierModalOpen(true);
  };

  const handleSaveTier = async () => {
    if (!tierName.trim()) {
      showAlert('Error', 'Nama Tier wajib diisi');
      return;
    }
    setSavingTier(true);
    try {
      const tierId = editingTier ? editingTier.id : '';
      const payload = {
        name: tierName,
        color: tierColor,
        discount_rate: parseFloat(tierDiscountRate) || 0,
        min_spent: parseFloat(parseThousands(tierMinSpent)) || 0,
        min_points: parseFloat(tierMinPoints) || 0 };

      await api.post(`/admin/tiers/${tierId}`, payload);
      showAlert('Sukses', 'Tingkat Tier berhasil disimpan');
      setIsTierModalOpen(false);
      loadData();
    } catch (err: any) {
      showAlert('Gagal', 'Gagal menyimpan tingkat tier');
    } finally {
      setSavingTier(false);
    }
  };

  // Helper calculation for simulated card
  const calculatedDeduction = Math.min(
    (150000 * (parseFloat(maxRedeemPercent) || 100)) / 100,
    50 * (parseFloat(redeemRate) || 1000)
  );

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* PREMIUM WHITE HEADER */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.push('/(tabs)')}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Loyalty & Poin</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* SEGMENTED TAB CAPSULE */}
      <View style={styles.tabsWrapper}>
        <View style={styles.segmentedContainer}>
          <Animated.View style={[
            styles.tabBtnActive,
            {
              position: 'absolute',
              top: 3,
              bottom: 3,
              width: '49%',
              left: leftPos
            }
          ]} />
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setActiveTab('rules');
            }}
            activeOpacity={0.9}
          >
            <MaterialCommunityIcons
              name="gift-outline"
              size={18}
              color={activeTab === 'rules' ? BRAND : '#8A7A71'}
            />
            <Text style={[styles.tabBtnText, activeTab === 'rules' && styles.tabBtnTextActive]}>
              Aturan Poin
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setActiveTab('tiers');
            }}
            activeOpacity={0.9}
          >
            <MaterialCommunityIcons
              name="trophy-outline"
              size={18}
              color={activeTab === 'tiers' ? BRAND : '#8A7A71'}
            />
            <Text style={[styles.tabBtnText, activeTab === 'tiers' && styles.tabBtnTextActive]}>
              Tingkat Tier
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadingText}>Memuat Loyalty & Poin...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 20 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[BRAND]} />
          }
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'rules' ? (
            <View>
              {/* Info banner */}
              <View style={styles.infoBanner}>
                <MaterialCommunityIcons name="information" size={20} color="#0284C7" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoTitle}>Cara Kerja Poin Member</Text>
                  <Text style={styles.infoDesc}>
                    Ketika member belanja di POS Kasir, perolehan poin dihitung otomatis. Poin bisa ditukar langsung sebagai diskon pembayaran belanja.
                  </Text>
                </View>
              </View>

              {/* Status Switches */}
              <View style={styles.card}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchLabel}>Aktifkan Poin Member</Text>
                    <Text style={styles.switchSub}>Mengaktifkan akumulasi poin belanja member</Text>
                  </View>
                  <Switch
                    value={isEnabled}
                    onValueChange={setIsEnabled}
                    color={BRAND}
                  />
                </View>

                <Divider style={{ marginVertical: 14, backgroundColor: '#F4EAE1' }} />

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchLabel}>Izinkan Penukaran di POS</Text>
                    <Text style={styles.switchSub}>Kasir diizinkan menukar poin member jadi potongan</Text>
                  </View>
                  <Switch
                    value={allowRedeem}
                    onValueChange={setAllowRedeem}
                    color={BRAND}
                  />
                </View>
              </View>

              {/* Earn Rules Config Section */}
              <Text style={styles.sectionHeader}>
                <MaterialCommunityIcons name="star-circle" size={16} color="#f06209" /> Perhitungan Perolehan Poin
              </Text>

              <View style={styles.card}>
                <Text style={styles.inputLabel}>Metode Perolehan Poin</Text>
                <View style={styles.pickerContainer}>
                  <TouchableOpacity
                    style={[styles.pickerItem, earnType === 'per_amount' && styles.pickerItemActive]}
                    onPress={() => setEarnType('per_amount')}
                  >
                    <Text style={[styles.pickerItemText, earnType === 'per_amount' && styles.pickerItemTextActive]}>
                      Kelipatan Belanja
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pickerItem, earnType === 'per_transaction' && styles.pickerItemActive]}
                    onPress={() => setEarnType('per_transaction')}
                  >
                    <Text style={[styles.pickerItemText, earnType === 'per_transaction' && styles.pickerItemTextActive]}>
                      Per Transaksi
                    </Text>
                  </TouchableOpacity>
                </View>

                {earnType === 'per_amount' && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.inputLabel}>Kelipatan Nominal Belanja (Rp)</Text>
                    <View style={styles.inputWithPrefix}>
                      <View style={styles.prefixBadge}>
                        <Text style={styles.prefixText}>Rp</Text>
                      </View>
                      <TextInput
                        style={styles.prefixInput}
                        value={earnValue}
                        onChangeText={(text) => setEarnValue(formatThousands(text))}
                        keyboardType="numeric"
                        placeholder="10.000"
                      />
                    </View>
                  </View>
                )}

                <View style={{ marginTop: 12 }}>
                  <Text style={styles.inputLabel}>Poin Yang Didapat</Text>
                  <TextInput
                    style={styles.textInput}
                    value={earnPoint}
                    onChangeText={setEarnPoint}
                    keyboardType="numeric"
                    placeholder="1"
                  />
                </View>

                <View style={{ marginTop: 12 }}>
                  <Text style={styles.inputLabel}>Minimal Belanja Untuk Dapat Poin (Rp)</Text>
                  <View style={styles.inputWithPrefix}>
                    <View style={styles.prefixBadge}>
                      <Text style={styles.prefixText}>Rp</Text>
                    </View>
                    <TextInput
                      style={styles.prefixInput}
                      value={minTransaction}
                      onChangeText={(text) => setMinTransaction(formatThousands(text))}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                  </View>
                </View>
              </View>

              {/* Redemption Rules Config Section */}
              <Text style={styles.sectionHeader}>
                <MaterialCommunityIcons name="ticket-percent" size={16} color="#f06209" /> Aturan Penukaran Poin
              </Text>

              <View style={styles.card}>
                <Text style={styles.inputLabel}>Nilai Tukar Poin (IDR per 1 Poin)</Text>
                <View style={styles.inputWithPrefix}>
                  <View style={styles.prefixBadge}>
                    <Text style={styles.prefixText}>Rp</Text>
                  </View>
                  <TextInput
                    style={styles.prefixInput}
                    value={redeemRate}
                    onChangeText={(text) => setRedeemRate(formatThousands(text))}
                    keyboardType="numeric"
                    placeholder="1.000"
                  />
                </View>

                <Text style={styles.inputLabel}>Maksimal Potongan dari Total Belanja (%)</Text>
                <TextInput
                  style={styles.textInput}
                  value={maxRedeemPercent}
                  onChangeText={setMaxRedeemPercent}
                  keyboardType="numeric"
                  placeholder="100"
                />
              </View>

              {/* Premium Simulation Card */}
              <View style={styles.simulationCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                  <MaterialCommunityIcons name="calculator" size={18} color="#f06209" />
                  <Text style={styles.simulationTitle}>Simulasi Penukaran Poin</Text>
                </View>

                <View style={styles.simRow}>
                  <Text style={styles.simLabel}>Total Belanja Pelanggan</Text>
                  <Text style={styles.simValue}>Rp 150.000</Text>
                </View>
                <View style={styles.simRow}>
                  <Text style={styles.simLabel}>Poin Dimiliki Member</Text>
                  <Text style={[styles.simValue, { color: '#f06209' }]}>50 Poin</Text>
                </View>
                <View style={styles.simRow}>
                  <Text style={styles.simLabel}>Nilai Tukar Poin (1 Poin)</Text>
                  <Text style={[styles.simValue, { color: '#10B981' }]}>{formatCurrency(parseFloat(parseThousands(redeemRate)) || 1000)}</Text>
                </View>

                <Divider style={{ marginVertical: 8, backgroundColor: '#FED7AA' }} />

                <View style={styles.simRow}>
                  <Text style={styles.simLabel}>Poin Ditukarkan (Maks)</Text>
                  <Text style={styles.simValue}>50 Poin</Text>
                </View>
                <View style={styles.simRow}>
                  <Text style={styles.simLabel}>Potongan Belanja</Text>
                  <Text style={[styles.simValue, { color: BRAND, fontWeight: '800' }]}>
                    - {formatCurrency(calculatedDeduction)}
                  </Text>
                </View>

                <Divider style={{ marginVertical: 8, backgroundColor: '#FED7AA' }} />

                <View style={styles.simRow}>
                  <Text style={styles.simLabelBold}>Grand Total Bayar</Text>
                  <Text style={styles.simValueBold}>
                    {formatCurrency(Math.max(0, 150000 - calculatedDeduction))}
                  </Text>
                </View>
              </View>

              <Button
                mode="contained"
                buttonColor={BRAND}
                onPress={handleSaveConfig}
                loading={savingConfig}
                style={styles.saveSubmitBtn}
                contentStyle={{ height: 48 }}
              >
                Simpan Aturan Loyalty Poin
              </Button>
            </View>
          ) : (
            <View>
              {/* Tiers List */}
              <View style={styles.tierHeaderRow}>
                <Text style={styles.tierTitle}>Keanggotaan ({tiers.length} Tiers)</Text>
                <TouchableOpacity
                  style={styles.addTierBtn}
                  onPress={() => handleOpenTierModal()}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
                  <Text style={styles.addTierText}>Tambah Tier</Text>
                </TouchableOpacity>
              </View>

              {tiers.map((item) => (
                <View key={item.id} style={styles.tierCard}>
                  <View style={styles.tierTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <MaterialCommunityIcons name="trophy" size={24} color={item.color} />
                      <Text style={[styles.tierNameText, { color: item.color }]}>
                        {String(item.name).toUpperCase()}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => handleOpenTierModal(item)}
                      style={styles.editBtn}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="pencil-outline" size={16} color="#8A7A71" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.tierMetricsGrid}>
                    <View style={styles.tierMetricItem}>
                      <Text style={styles.tierMetricLabel}>BELANJA AKUMULASI</Text>
                      <Text style={styles.tierMetricValue}>{formatCurrency(item.min_spent)}</Text>
                    </View>

                    <View style={styles.tierMetricItem}>
                      <Text style={styles.tierMetricLabel}>MINIMAL POIN</Text>
                      <Text style={styles.tierMetricValue}>{cleanQty(item.min_points)} Poin</Text>
                    </View>

                    <View style={styles.tierMetricItem}>
                      <Text style={styles.tierMetricLabel}>DISKON OTOMATIS</Text>
                      <View style={styles.diskonBadge}>
                        <Text style={styles.diskonText}>{cleanQty(item.discount_rate)}% Diskon</Text>
                      </View>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* ──────────────────────────────────────────
          MODAL: ADD / EDIT MEMBER TIER
          ────────────────────────────────────────── */}
      <Portal>
        <Dialog visible={isTierModalOpen} onDismiss={() => setIsTierModalOpen(false)} style={styles.dialog}>
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>
                {editingTier ? 'Edit Tingkat Keanggotaan' : 'Tambah Keanggotaan Baru'}
              </Text>
            </View>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Nama Tingkat Tier *</Text>
              <TextInput
                style={styles.textInput}
                value={tierName}
                onChangeText={setTierName}
                placeholder="Contoh: Gold Member"
                placeholderTextColor="#A39081"
              />

              <Text style={styles.inputLabel}>Warna Identitas Label</Text>
              <View style={styles.colorChipsRow}>
                {COLOR_CHIPS.map((color) => (
                  <TouchableOpacity
                    key={color}
                    style={[
                      styles.colorChip,
                      { backgroundColor: color },
                      tierColor === color && styles.colorChipSelected,
                    ]}
                    onPress={() => setTierColor(color)}
                    activeOpacity={0.7}
                  />
                ))}
              </View>

              <Text style={styles.inputLabel}>Diskon Otomatis POS (%)</Text>
              <TextInput
                style={styles.textInput}
                value={tierDiscountRate}
                onChangeText={setTierDiscountRate}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#A39081"
              />

              <Text style={styles.inputLabel}>Batas Akumulasi Belanja Historis (Rp)</Text>
              <View style={styles.inputWithPrefix}>
                <View style={styles.prefixBadge}>
                  <Text style={styles.prefixText}>Rp</Text>
                </View>
                <TextInput
                  style={styles.prefixInput}
                  value={tierMinSpent}
                  onChangeText={(text) => setTierMinSpent(formatThousands(text))}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#A39081"
                />
              </View>

              <Text style={styles.inputLabel}>Batas Akumulasi Poin Historis</Text>
              <TextInput
                style={styles.textInput}
                value={tierMinPoints}
                onChangeText={setTierMinPoints}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#A39081"
              />
            </ScrollView>

            <View style={styles.btnRow}>
              <Button mode="outlined" textColor="#5C4A41" onPress={() => setIsTierModalOpen(false)} style={styles.cancelBtn}>
                Batal
              </Button>
              <Button mode="contained" buttonColor={BRAND} onPress={handleSaveTier} disabled={savingTier} style={styles.saveBtn}>
                {savingTier ? <ActivityIndicator size="small" color="#fff" /> : 'Simpan Tier'}
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG },
  // PREMIUM WHITE HEADER
  whiteHeader: {
    height:
      Platform.OS === 'ios'
        ? 100
        : RNStatusBar.currentHeight
          ? RNStatusBar.currentHeight + 56
          : 80,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop:
      Platform.OS === 'ios'
        ? 44
        : RNStatusBar.currentHeight
          ? RNStatusBar.currentHeight + 4
          : 28,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    
    zIndex: 10 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center' },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: 0.3 },

  // SEGMENTED TAB CAPSULE STYLE
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F1F5F9' },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 34,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6 },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2 },
  tabBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B' },
  tabBtnTextActive: {
    color: BRAND,
    fontWeight: '800' },

  // LOADER VIEW
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40 },
  loadingText: {
    fontSize: 13,
    color: '#8A7A71',
    fontWeight: '700',
    marginTop: 12 },

  // BANNER VIEW
  infoBanner: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginBottom: 16 },
  infoTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E40AF',
    marginBottom: 2 },
  infoDesc: {
    fontSize: 11,
    fontWeight: '500',
    color: '#1E3A8A',
    lineHeight: 15 },

  // CARDS STYLING
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16,
    marginBottom: 16 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between' },
  switchLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 2 },
  switchSub: {
    fontSize: 11,
    fontWeight: '500',
    color: '#8A7A71' },

  // INPUTS & LABELS
  sectionHeader: {
    fontSize: 12,
    fontWeight: '900',
    color: '#5C4A41',
    marginTop: 8,
    marginBottom: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase' },
  inputLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#5C4A41',
    marginBottom: 6,
    letterSpacing: 0.5 },
  textInput: {
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15',
    marginBottom: 14 },

  // PICKERS
  pickerContainer: {
    flexDirection: 'row',
    backgroundColor: '#F7F4F0',
    borderRadius: 8,
    padding: 4,
    marginBottom: 14 },
  pickerItem: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6 },
  pickerItemActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEAE4' },
  pickerItemText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A7A71' },
  pickerItemTextActive: {
    color: BRAND,
    fontWeight: '900' },

  // SIMULATION CARD (ORANGE PREMIUM THEMED)
  simulationCard: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
    borderWidth: 1.2,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20 },
  simulationTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#f06209' },
  simRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4 },
  simLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7C2D12' },
  simValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#451A03' },
  simLabelBold: {
    fontSize: 13,
    fontWeight: '900',
    color: '#7C2D12' },
  simValueBold: {
    fontSize: 15,
    fontWeight: '900',
    color: '#16A34A' },
  saveSubmitBtn: {
    borderRadius: 12,
    marginBottom: 30 },

  // TIERS TAB STYLES
  tierHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8 },
  tierTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15' },
  addTierBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 8,
    gap: 4 },
  addTierText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF' },
  tierCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 16,
    marginBottom: 12 },
  tierTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14 },
  tierNameText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5 },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FDFCFB',
    borderWidth: 1,
    borderColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center' },
  tierMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FCFAF7',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8 },
  tierMetricItem: {
    flex: 1,
    alignItems: 'center' },
  tierMetricLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: '#8A7A71',
    marginBottom: 4,
    letterSpacing: 0.5 },
  tierMetricValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2A1C15' },
  diskonBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4 },
  diskonText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#10B981' },

  // DIALOG
  dialog: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    maxHeight: '82%' },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    color: '#2A1C15' },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1.2,
    borderTopColor: '#F4EAE1',
    marginTop: 10,
    gap: 8 },
  cancelBtn: {
    flex: 1,
    borderRadius: 8,
    borderColor: '#F4EAE1' },
  saveBtn: {
    flex: 1,
    borderRadius: 8 },

  // COLOR SELECTOR CHIPS
  colorChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
    marginTop: 2 },
  colorChip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'transparent' },
  colorChipSelected: {
    borderColor: '#2A1C15',
    transform: [{ scale: 1.1 }] },

  // PREFIX CURRENCY INPUT LAYOUT
  inputWithPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 14,
    overflow: 'hidden' },
  prefixBadge: {
    backgroundColor: '#F3EFEA',
    height: '100%',
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1.2,
    borderRightColor: '#F4EAE1' },
  prefixText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#5C4A41' },
  prefixInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15' } });
