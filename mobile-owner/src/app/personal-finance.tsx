import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TextInput as RNTextInput, TouchableOpacity,
  Platform, StatusBar as RNStatusBar, FlatList,
  Dimensions, Modal, KeyboardAvoidingView
} from 'react-native';
import { Text, ActivityIndicator, Snackbar, Portal, Dialog, Button, Divider } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209'; // Matches the brand orange color
const BG = '#F7F7F7'; // Matches general background color

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

const formatRupiahInput = (val: string) => {
  const clean = val.replace(/[^0-9]/g, '');
  if (!clean) return '';
  const formatted = clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

const formatRupiahInputOnlyDots = (val: string) => {
  const clean = val.replace(/[^0-9]/g, '');
  if (!clean) return '';
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const parseRupiahInput = (val: string) => {
  return Number(val.replace(/[^0-9]/g, '')) || 0;
};

const CATEGORIES = {
  expense: [
    { name: 'Makanan & Minuman', icon: 'food-fork-drink', color: '#EF4444' },
    { name: 'Belanja & Kebutuhan', icon: 'cart-outline', color: '#F59E0B' },
    { name: 'Transportasi', icon: 'car-outline', color: '#3B82F6' },
    { name: 'Tagihan & Utilitas', icon: 'flash-outline', color: '#10B981' },
    { name: 'Hiburan & Hobi', icon: 'gamepad-variant-outline', color: '#EC4899' },
    { name: 'Lainnya', icon: 'dots-horizontal-circle-outline', color: '#6B7280' },
  ],
  income: [
    { name: 'Gaji', icon: 'cash-multiple', color: '#10B981' },
    { name: 'Penjualan / Bisnis', icon: 'storefront-outline', color: '#3B82F6' },
    { name: 'Investasi', icon: 'chart-line', color: '#8B5CF6' },
    { name: 'Pemberian / Hadiah', icon: 'gift-outline', color: '#EC4899' },
    { name: 'Lainnya', icon: 'dots-horizontal-circle-outline', color: '#6B7280' },
  ]
};

export default function PersonalFinanceScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Data states
  const [summary, setSummary] = useState<any>({
    total_balance: 0,
    monthly_income: 0,
    monthly_expense: 0,
    accounts: [],
    recent_transactions: [],
    category_expenses: [],
  });
  
  // UI states
  const [walletModalVisible, setWalletModalVisible] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  
  const [txModalVisible, setTxModalVisible] = useState(false);
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txAccountId, setTxAccountId] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [savingTx, setSavingTx] = useState(false);
  
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  useEffect(() => {
    loadSummary();
  }, []);

  const loadSummary = async () => {
    setLoading(true);
    try {
      const res = await api.get('/personal-finance/summary');
      if (res.data && res.data.success) {
        setSummary(res.data.data);
      }
    } catch (err: any) {
      console.log('Error loading personal finance summary:', err);
      showAlert('Gagal memuat data', 'Pastikan paket langganan Anda aktif untuk menggunakan fitur ini.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await api.get('/personal-finance/summary');
      if (res.data && res.data.success) {
        setSummary(res.data.data);
      }
    } catch (err) {
      console.log('Error refreshing personal finance summary:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreateWallet = async () => {
    if (!newWalletName.trim()) {
      showAlert('Validasi', 'Nama dompet / rekening tidak boleh kosong.');
      return;
    }
    try {
      const res = await api.post('/personal-finance/accounts', {
        name: newWalletName,
        balance: parseRupiahInput(newWalletBalance)
      });
      if (res.data && res.data.success) {
        setWalletModalVisible(false);
        setNewWalletName('');
        setNewWalletBalance('');
        setSnackbarMessage('Dompet baru berhasil ditambahkan.');
        setSnackbarVisible(true);
        loadSummary();
      }
    } catch (err: any) {
      showAlert('Error', err.response?.data?.message || 'Gagal menambahkan dompet baru.');
    }
  };

  const handleCreateTransaction = async () => {
    const amtNum = parseRupiahInput(txAmount);
    if (isNaN(amtNum) || amtNum <= 0) {
      showAlert('Validasi', 'Jumlah nominal transaksi harus lebih besar dari 0.');
      return;
    }
    if (!txAccountId) {
      showAlert('Validasi', 'Silakan pilih dompet / rekening asal.');
      return;
    }
    if (!txCategory) {
      showAlert('Validasi', 'Silakan pilih kategori transaksi.');
      return;
    }

    setSavingTx(true);
    try {
      const res = await api.post('/personal-finance/transactions', {
        account_id: txAccountId,
        type: txType,
        amount: amtNum,
        category: txCategory,
        description: txDescription,
        transaction_date: txDate,
      });

      if (res.data && res.data.success) {
        setTxModalVisible(false);
        setTxAmount('');
        setTxDescription('');
        setTxCategory('');
        setSnackbarMessage('Transaksi berhasil disimpan.');
        setSnackbarVisible(true);
        loadSummary();
      }
    } catch (err: any) {
      showAlert('Error', err.response?.data?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTransaction = async (id: number) => {
    try {
      const res = await api.delete(`/personal-finance/transactions/${id}`);
      if (res.data && res.data.success) {
        setSnackbarMessage('Transaksi berhasil dihapus.');
        setSnackbarVisible(true);
        loadSummary();
      }
    } catch (err: any) {
      showAlert('Error', 'Gagal menghapus transaksi.');
    }
  };

  // 50-30-20 Rule Advisor
  const getFinancialAdvice = () => {
    const income = Number(summary.monthly_income || 0);
    const expense = Number(summary.monthly_expense || 0);
    if (income === 0 && expense === 0) {
      return {
        text: 'Mulai catat pemasukan dan pengeluaran Anda bulan ini untuk mendapatkan analisis anggaran pribadi.',
        color: '#7C3AED',
        bg: '#F3E8FF',
        icon: 'lightbulb-on-outline'
      };
    }
    if (income === 0 && expense > 0) {
      return {
        text: 'Anda mencatat pengeluaran tanpa adanya pemasukan bulan ini. Segera catat pemasukan untuk melacak arus kas bersih Anda.',
        color: '#DC2626',
        bg: '#FEF2F2',
        icon: 'alert-circle-outline'
      };
    }

    const expenseRatio = (expense / income) * 100;
    if (expenseRatio > 80) {
      return {
        text: `Pengeluaran Anda mencapai ${Math.round(expenseRatio)}% dari pemasukan. Batasi pengeluaran non-primer agar terhindar dari defisit tabungan.`,
        color: '#DC2626',
        bg: '#FEF2F2',
        icon: 'alert-outline'
      };
    }
    if (expenseRatio > 50) {
      return {
        text: `Pengeluaran berada di angka ${Math.round(expenseRatio)}% dari pemasukan. Gunakan prinsip 50/30/20: 50% Kebutuhan Pokok, 30% Keinginan, 20% Tabungan.`,
        color: '#D97706',
        bg: '#FFFBEB',
        icon: 'lightbulb-on-outline'
      };
    }
    return {
      text: `Luar biasa! Anggaran keuangan Anda sehat. Rasio pengeluaran Anda baru ${Math.round(expenseRatio)}% dari total pemasukan bulan ini.`,
      color: '#10B981',
      bg: '#ECFDF5',
      icon: 'check-circle-outline'
    };
  };

  const advice = getFinancialAdvice();

  if (loading && summary.accounts.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={{ marginTop: 12, color: '#8A7A71', fontSize: 13 }}>Memuat dasbor keuangan...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      
      {/* ── HEADER ── */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: BRAND, fontWeight: '900' }]}>
          Keuangan Pribadi
        </Text>
        <TouchableOpacity style={styles.plusBtn} onPress={() => setTxModalVisible(true)} activeOpacity={0.8}>
          <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── CARD TOTAL BALANCE ── */}
        <View style={styles.heroCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>ESTIMASI SALDO BERSIH</Text>
            <Text style={styles.heroTitle}>{formatCurrency(summary.total_balance)}</Text>
            <View style={styles.flowRow}>
              <View style={styles.flowCol}>
                <MaterialCommunityIcons name="arrow-up-circle" size={16} color="#FFF" />
                <Text style={styles.flowText}> Masuk: </Text>
                <View style={[styles.pillBadge, { backgroundColor: '#FFF' }]}>
                  <Text style={[styles.pillText, { color: '#10B981' }]}>{formatCurrency(summary.monthly_income)}</Text>
                </View>
              </View>
              <View style={[styles.flowCol, { marginLeft: 12 }]}>
                <MaterialCommunityIcons name="arrow-down-circle" size={16} color="#FFF" />
                <Text style={styles.flowText}> Keluar: </Text>
                <View style={[styles.pillBadge, { backgroundColor: '#FFF' }]}>
                  <Text style={[styles.pillText, { color: '#EF4444' }]}>{formatCurrency(summary.monthly_expense)}</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* ── RULE ADVISOR BAR ── */}
        <View style={[styles.adviceBox, { backgroundColor: advice.bg, borderColor: advice.color + '30', borderWidth: 1 }]}>
          <MaterialCommunityIcons name={advice.icon as any} size={20} color={advice.color} style={{ marginRight: 10 }} />
          <Text style={[styles.adviceText, { color: advice.color }]}>{advice.text}</Text>
        </View>

        {/* ── WALLETS SECTION ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Dompet & Rekening</Text>
          <TouchableOpacity onPress={() => setWalletModalVisible(true)}>
            <Text style={styles.sectionAction}>+ Tambah</Text>
          </TouchableOpacity>
        </View>

        {summary.accounts.length === 0 ? (
          <View style={styles.emptyAccounts}>
            <Text style={styles.emptySub}>Belum ada dompet terdaftar. Tambahkan seperti "Uang Tunai", "BCA", atau "Gopay" untuk mencatat.</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.walletsScroll}
          >
            {summary.accounts.map((acc: any) => (
              <View key={acc.id} style={styles.walletCard}>
                <MaterialCommunityIcons name="wallet-outline" size={24} color={BRAND} style={{ marginBottom: 12 }} />
                <Text style={styles.walletName}>{acc.name}</Text>
                <Text style={styles.walletBalance}>{formatCurrency(acc.balance)}</Text>
              </View>
            ))}
          </ScrollView>
        )}

        {/* ── RECENT TRANSACTIONS ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Riwayat Transaksi Pribadi</Text>
        </View>

        {summary.recent_transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={40} color="#8A7A71" />
            <Text style={styles.emptyTitle}>Belum Ada Transaksi</Text>
            <Text style={styles.emptySub}>Ketuk tombol "+" di kanan atas untuk mencatat pengeluaran atau pemasukan pribadi Anda.</Text>
          </View>
        ) : (
          <View style={styles.txListContainer}>
            {summary.recent_transactions.map((item: any) => {
              const catIcon = CATEGORIES[item.type as 'income' | 'expense']?.find(c => c.name === item.category);
              const color = item.type === 'income' ? '#10B981' : '#EF4444';
              const sign = item.type === 'income' ? '+' : '-';
              return (
                <View key={item.id} style={styles.txRow}>
                  <View style={[styles.txIconWrap, { backgroundColor: catIcon ? catIcon.color + '15' : '#E5E7EB' }]}>
                    <MaterialCommunityIcons 
                      name={(catIcon ? catIcon.icon : 'dots-horizontal') as any} 
                      size={20} 
                      color={catIcon ? catIcon.color : '#8A7A71'} 
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.txCategory}>{item.category}</Text>
                    {item.description ? <Text style={styles.txDesc} numberOfLines={1}>{item.description}</Text> : null}
                    <Text style={styles.txAccount}>Lewat {item.account?.name || 'Dompet'}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', marginRight: 10 }}>
                    <Text style={[styles.txAmount, { color }]}>{sign} {formatCurrency(item.amount)}</Text>
                    <Text style={styles.txDate}>{item.transaction_date}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteTransaction(item.id)}>
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ── MODAL TAMBAH DOMPET ── */}
      <Modal
        visible={walletModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setWalletModalVisible(false)}
      >
        <View style={sheetStyles.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setWalletModalVisible(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={sheetStyles.keyboardView}
          >
            <View style={sheetStyles.sheet}>
              <View style={sheetStyles.handle} />
              <Text style={sheetStyles.title}>Tambah Rekening/Dompet</Text>
              
              <Text style={styles.labelInput}>Nama Dompet / Rekening</Text>
              <RNTextInput
                style={styles.modalInput}
                placeholder="e.g. Kas Tunai, Bank BCA, ShopeePay"
                placeholderTextColor="#A39081"
                value={newWalletName}
                onChangeText={setNewWalletName}
              />
              
              <Text style={[styles.labelInput, { marginTop: 12 }]}>Saldo Awal (Opsional)</Text>
              <View style={[styles.modalInput, { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }]}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>Rp</Text>
                <RNTextInput
                  style={{ flex: 1, height: '100%', fontSize: 13, color: '#2A1C15', fontWeight: '700', padding: 0 }}
                  placeholder="0"
                  placeholderTextColor="#A39081"
                  keyboardType="numeric"
                  value={newWalletBalance.replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                  onChangeText={(text) => setNewWalletBalance(formatRupiahInputOnlyDots(text))}
                />
              </View>

              <View style={sheetStyles.actions}>
                <Button onPress={() => setWalletModalVisible(false)} textColor="#8A7A71" style={{ borderRadius: 8 }}>Batal</Button>
                <Button onPress={handleCreateWallet} mode="contained" buttonColor={BRAND} textColor="#FFF" style={{ borderRadius: 8 }}>Simpan</Button>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* ── MODAL TAMBAH TRANSAKSI ── */}
      <Modal
        visible={txModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTxModalVisible(false)}
      >
        <View style={sheetStyles.overlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setTxModalVisible(false)}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={sheetStyles.keyboardView}
          >
            <View style={sheetStyles.sheet}>
              <View style={sheetStyles.handle} />
              <Text style={sheetStyles.title}>Catat Transaksi</Text>
              
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
                {/* Income vs Expense Toggle */}
                <View style={styles.toggleRow}>
                  <TouchableOpacity 
                    onPress={() => { setTxType('expense'); setTxCategory(''); }} 
                    style={[styles.toggleBtn, txType === 'expense' && { backgroundColor: '#EF4444', borderColor: '#EF4444' }]}
                  >
                    <Text style={[styles.toggleBtnText, txType === 'expense' && { color: '#FFF' }]}>Pengeluaran</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => { setTxType('income'); setTxCategory(''); }} 
                    style={[styles.toggleBtn, txType === 'income' && { backgroundColor: '#10B981', borderColor: '#10B981' }]}
                  >
                    <Text style={[styles.toggleBtnText, txType === 'income' && { color: '#FFF' }]}>Pemasukan</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.labelInput}>Nominal Transaksi</Text>
                <View style={[styles.modalInput, { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }]}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>Rp</Text>
                  <RNTextInput
                    style={{ flex: 1, height: '100%', fontSize: 13, color: '#2A1C15', fontWeight: '700', padding: 0 }}
                    placeholder="0"
                    placeholderTextColor="#A39081"
                    keyboardType="numeric"
                    value={txAmount.replace(/[^0-9]/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                    onChangeText={(text) => setTxAmount(formatRupiahInputOnlyDots(text))}
                  />
                </View>

                <Text style={[styles.labelInput, { marginTop: 12 }]}>Pilih Rekening/Dompet</Text>
                {summary.accounts.length === 0 ? (
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      backgroundColor: '#FFF5EB',
                      borderWidth: 1.2,
                      borderColor: BRAND,
                      borderRadius: 10,
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      justifyContent: 'center',
                      marginTop: 4
                    }}
                    onPress={() => {
                      setTxModalVisible(false);
                      setWalletModalVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="wallet-plus-outline" size={16} color={BRAND} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: BRAND }}>
                      Belum ada dompet. Tambah Dompet Baru
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.accountsRowWrap}>
                    {summary.accounts.map((acc: any) => (
                      <TouchableOpacity
                        key={acc.id}
                        onPress={() => setTxAccountId(acc.id.toString())}
                        style={[styles.accountOption, txAccountId === acc.id.toString() && { borderColor: BRAND, backgroundColor: BRAND + '10' }]}
                      >
                        <Text style={[styles.accountOptionText, txAccountId === acc.id.toString() && { color: BRAND, fontWeight: 'bold' }]}>{acc.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <Text style={[styles.labelInput, { marginTop: 12 }]}>Pilih Kategori</Text>
                <View style={styles.categoriesWrap}>
                  {CATEGORIES[txType].map((cat) => (
                    <TouchableOpacity
                      key={cat.name}
                      onPress={() => setTxCategory(cat.name)}
                      style={[styles.catOption, txCategory === cat.name && { borderColor: cat.color, backgroundColor: cat.color + '15' }]}
                    >
                      <MaterialCommunityIcons name={cat.icon as any} size={14} color={cat.color} style={{ marginRight: 4 }} />
                      <Text style={[styles.catOptionText, { color: cat.color }, txCategory === cat.name && { fontWeight: 'bold' }]}>{cat.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={[styles.labelInput, { marginTop: 12 }]}>Deskripsi/Catatan (Opsional)</Text>
                <RNTextInput
                  style={styles.modalInput}
                  placeholder="e.g. Nasi goreng malam"
                  placeholderTextColor="#A39081"
                  value={txDescription}
                  onChangeText={setTxDescription}
                />
              </ScrollView>

              <View style={sheetStyles.actions}>
                <Button onPress={() => setTxModalVisible(false)} textColor="#8A7A71" style={{ borderRadius: 8 }}>Batal</Button>
                <Button onPress={handleCreateTransaction} loading={savingTx} disabled={savingTx} mode="contained" buttonColor={BRAND} textColor="#FFF" style={{ borderRadius: 8 }}>Catat</Button>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={2500}
        style={styles.snackbar}
      >
        {snackbarMessage}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
  },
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
    borderBottomColor: '#E5E7EB'
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center'
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20
  },
  plusBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  heroCard: {
    backgroundColor: BRAND,
    borderRadius: 18,
    margin: 16,
    padding: 20,
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6
  },
  heroLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 24,
    color: '#FFF',
    fontWeight: '900',
    marginTop: 4,
    marginBottom: 16,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 12,
  },
  flowCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flowText: {
    fontSize: 11,
    color: '#FFF',
    fontWeight: '500',
  },
  pillBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 4,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  adviceBox: {
    marginHorizontal: 16,
    marginBottom: 20,
    padding: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  adviceText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15',
  },
  sectionAction: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND,
  },
  walletsScroll: {
    paddingLeft: 16,
    paddingRight: 8,
    marginBottom: 24,
  },
  walletCard: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    padding: 14,
    width: 140,
    marginRight: 10,
  },
  walletName: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600',
  },
  walletBalance: {
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '800',
    marginTop: 4,
  },
  emptyAccounts: {
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#FFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  emptyCard: {
    marginHorizontal: 16,
    padding: 30,
    backgroundColor: '#FFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 11.5,
    color: '#8A7A71',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  txListContainer: {
    marginHorizontal: 16,
    backgroundColor: '#FFF',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    padding: 12,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  txIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txCategory: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2A1C15',
  },
  txDesc: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 1,
  },
  txAccount: {
    fontSize: 9.5,
    color: '#A39081',
    marginTop: 2,
    fontWeight: '600',
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
  txDate: {
    fontSize: 9,
    color: '#A39081',
    marginTop: 2,
  },
  dialog: {
    backgroundColor: '#FFF',
    borderRadius: 16,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
  },
  labelInput: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8A7A71',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  modalInput: {
    backgroundColor: '#FFF',
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: '#2A1C15',
  },
  toggleRow: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  toggleBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A7A71',
  },
  accountsRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  accountOption: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
  },
  accountOptionText: {
    fontSize: 11.5,
    color: '#8A7A71',
  },
  categoriesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  catOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
  },
  catOptionText: {
    fontSize: 11,
  },
  snackbar: {
    backgroundColor: '#2A1C15',
  },
});

const sheetStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  keyboardView: {
    width: '100%',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: Dimensions.get('window').height * 0.9,
  },
  handle: {
    width: 40,
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 2.5,
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 16,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  }
});
