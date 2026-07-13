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
  StatusBar as RNStatusBar, LayoutAnimation, UIManager } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Divider, Button, Switch } from 'react-native-paper';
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

export default function LoyaltyScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  const loadData = async () => {
    setLoading(true);
    try {
      const configRes = await api.get('/admin/point-config');

      const conf = configRes.data;
      setIsEnabled(!!conf.is_enabled);
      setAllowRedeem(!!conf.allow_redeem);
      setEarnType(conf.earn_type || 'per_amount');
      setEarnValue(formatThousands(conf.earn_value ?? 10000));
      setEarnPoint(cleanQty(conf.earn_point ?? 1));
      setMinTransaction(formatThousands(conf.min_transaction ?? 0));
      setRedeemRate(formatThousands(conf.redeem_rate ?? 1000));
      setMaxRedeemPercent(cleanQty(conf.max_redeem_percent ?? 100));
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
        max_redeem_percent: parseFloat(maxRedeemPercent) || 0
      };

      await api.put('/admin/point-config', payload);
      showAlert('Sukses', 'Konfigurasi Poin berhasil disimpan');
      loadData();
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal menyimpan konfigurasi poin');
    } finally {
      setSavingConfig(false);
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
              <TouchableOpacity 
                activeOpacity={0.8}
                onPress={() => setIsEnabled(!isEnabled)}
                style={styles.switchRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Aktifkan Poin Member</Text>
                  <Text style={styles.switchSub}>Mengaktifkan akumulasi poin belanja member</Text>
                </View>
                <View pointerEvents="none">
                  <Switch
                    value={isEnabled}
                    color={BRAND}
                  />
                </View>
              </TouchableOpacity>

              <Divider style={{ marginVertical: 14, backgroundColor: '#F1F5F9' }} />

              <TouchableOpacity 
                activeOpacity={0.8}
                onPress={() => {
                  if (isEnabled) {
                    setAllowRedeem(!allowRedeem);
                  }
                }}
                style={styles.switchRow}
                disabled={!isEnabled}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.switchLabel, !isEnabled && { opacity: 0.5 }]}>Izinkan Penukaran Poin di POS</Text>
                  <Text style={[styles.switchSub, !isEnabled && { opacity: 0.5 }]}>Kasir dapat memotong transaksi menggunakan poin member</Text>
                </View>
                <View pointerEvents="none">
                  <Switch
                    value={allowRedeem}
                    color={BRAND}
                    disabled={!isEnabled}
                  />
                </View>
              </TouchableOpacity>
            </View>

            {/* Point Earning Rules Config Section */}
            <Text style={styles.sectionHeader}>
              <MaterialCommunityIcons name="star-circle" size={16} color="#f06209" /> Perhitungan Perolehan Poin
            </Text>

            <View style={styles.card}>
              <Text style={styles.inputLabel}>Metode Perolehan Poin</Text>
              <View style={styles.pickerContainer}>
                <TouchableOpacity
                  style={[styles.pickerItem, earnType === 'per_amount' && styles.pickerItemActive]}
                  onPress={() => setEarnType('per_amount')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.pickerItemText, earnType === 'per_amount' && styles.pickerItemTextActive]}>Kelipatan Belanja</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pickerItem, earnType === 'per_transaction' && styles.pickerItemActive]}
                  onPress={() => setEarnType('per_transaction')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.pickerItemText, earnType === 'per_transaction' && styles.pickerItemTextActive]}>Per Transaksi</Text>
                </TouchableOpacity>
              </View>

              {earnType === 'per_amount' && (
                <View>
                  <Text style={styles.inputLabel}>Setiap Nominal Belanja (Kelipatan Rp)</Text>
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
        </ScrollView>
      )}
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

  // PREFIX INPUT GROUP
  inputWithPrefix: {
    flexDirection: 'row',
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    overflow: 'hidden',
    marginBottom: 14 },
  prefixBadge: {
    backgroundColor: '#F7F4F0',
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1.2,
    borderColor: '#F4EAE1' },
  prefixText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8A7A71' },
  prefixInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15' }
});
