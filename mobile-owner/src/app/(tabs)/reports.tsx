import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TextInput as RNTextInput, TouchableOpacity, Platform,
  StatusBar as RNStatusBar, Alert
} from 'react-native';
import {
  Text, Card, Title, Paragraph, Button, ActivityIndicator,
  Portal, Dialog, Divider
} from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useOfflineStore } from '../../store/offlineStore';

const BRAND = '#f06209';
const BG = '#FDFCFB';

export default function MasterReportScreen() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // ─── Active Top Level Tab ───
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<'sales' | 'po' | 'loyalty' | 'finance' | 'offline'>(
    (tab === 'sales' || tab === 'po' || tab === 'loyalty' || tab === 'finance' || tab === 'offline') ? tab : 'sales'
  );

  // Filters
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('week');
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedTxType, setSelectedTxType] = useState<string>('all');
  const [customDateEnabled, setCustomDateEnabled] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  
  // Custom Date Picker States (2016 - 2026)
  const [startYear, setStartYear] = useState('2026');
  const [startMonth, setStartMonth] = useState('05');
  const [startDay, setStartDay] = useState('01');
  const [endYear, setEndYear] = useState('2026');
  const [endMonth, setEndMonth] = useState('05');
  const [endDay, setEndDay] = useState('29');

  // Export Action States
  const [downloadModalVisible, setDownloadModalVisible] = useState(false);
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');
  const [downloading, setDownloading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Data States
  const [transactions, setTransactions] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);

  // Purchase Order (PO) States
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [loadingPO, setLoadingPO] = useState(false);
  const [poSummary, setPoSummary] = useState({
    total_po_cost: 0,
    total_po_count: 0,
    po_received_count: 0,
    po_ordered_count: 0
  });

  // Loyalty & Member States
  const [members, setMembers] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loyaltySummary, setLoyaltySummary] = useState({
    total_members: 0,
    total_points_circulating: 0,
    top_member_name: '-',
    top_member_points: 0
  });

  // Fetch standard sales statistics & transactions list
  const fetchSalesReport = async () => {
    setLoading(true);
    try {
      let startDate = '';
      let endDate = '';
      const today = new Date();
      
      if (customDateEnabled) {
        startDate = `${startYear}-${startMonth}-${startDay}`;
        endDate = `${endYear}-${endMonth}-${endDay}`;
      } else {
        if (period === 'today') {
          startDate = today.toISOString().split('T')[0];
        } else if (period === 'week') {
          const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
          startDate = lastWeek.toISOString().split('T')[0];
        } else if (period === 'month') {
          const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
          startDate = lastMonth.toISOString().split('T')[0];
        }
      }

      // Fetch summary stats
      const summaryRes = await api.get('/admin/reports/transactions/summary', {
        params: { 
          start_date: startDate, 
          end_date: endDate || undefined,
          transaction_type: selectedTxType !== 'all' ? selectedTxType : undefined,
          branch_id: selectedBranch !== 'all' ? selectedBranch : undefined,
          payment_method: selectedPaymentMethod !== 'all' ? selectedPaymentMethod : undefined
        }
      });
      setSummary(summaryRes.data);

      // Fetch transactions
      const txRes = await api.get('/admin/reports/transactions', {
        params: { 
          start_date: startDate, 
          end_date: endDate || undefined, 
          search: search || undefined,
          transaction_type: selectedTxType !== 'all' ? selectedTxType : undefined,
          branch_id: selectedBranch !== 'all' ? selectedBranch : undefined,
          payment_method: selectedPaymentMethod !== 'all' ? selectedPaymentMethod : undefined
        }
      });
      const rawList = txRes.data.data ? txRes.data.data : txRes.data;
      let list = rawList || [];

      // Apply local interactive filters (as backup)
      if (selectedPaymentMethod !== 'all') {
        list = list.filter((item: any) => {
          const method = item.payments?.[0]?.method || 'cash';
          if (selectedPaymentMethod === 'qris_manual' || selectedPaymentMethod === 'qris') {
            return method === 'qris' || method === 'qris_manual';
          }
          if (selectedPaymentMethod === 'qris_ipaymu' || selectedPaymentMethod === 'ipaymu') {
            return method === 'qris_ipaymu' || method === 'ipaymu' || method === 'duitku' || method === 'qris_duitku';
          }
          return method === selectedPaymentMethod;
        });
      }
      if (selectedBranch !== 'all') {
        list = list.filter((item: any) => {
          return String(item.branch_id || item.branch?.id) === String(selectedBranch);
        });
      }

      setTransactions(list);
    } catch (e) {
      console.log('Failed fetching live sales reports:', e);
      setSummary({
        total_revenue: 0,
        total_profit: 0,
        total_transactions: 0,
        average_order_value: 0,
        total_items_sold: 0,
        total_ppob_revenue: 0,
        total_ppob_transactions: 0,
      });
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Purchase Orders
  const fetchPurchaseOrders = async () => {
    setLoadingPO(true);
    try {
      const { data } = await api.get('/admin/purchase-orders', { params: { per_page: 500 } });
      const orders = data.data || [];
      setPurchaseOrders(orders);

      let totalCost = 0;
      let receivedCount = 0;
      let orderedCount = 0;

      orders.forEach((o: any) => {
        totalCost += parseFloat(o.total || 0);
        if (o.status === 'received') receivedCount++;
        else if (o.status === 'ordered') orderedCount++;
      });

      setPoSummary({
        total_po_cost: totalCost,
        total_po_count: orders.length,
        po_received_count: receivedCount,
        po_ordered_count: orderedCount
      });
    } catch (e) {
      console.log('Failed fetching purchase orders:', e);
    } finally {
      setLoadingPO(false);
    }
  };

  // Fetch Member Loyalty points
  const fetchMembersLoyalty = async () => {
    setLoadingMembers(true);
    try {
      const { data } = await api.get('/admin/members', { params: { per_page: 500 } });
      const membersList = data.data || [];
      setMembers(membersList);

      let totalPoints = 0;
      let topName = '-';
      let maxPoints = -1;

      membersList.forEach((m: any) => {
        const pts = parseInt(m.total_points || 0);
        totalPoints += pts;
        if (pts > maxPoints) {
          maxPoints = pts;
          topName = m.name;
        }
      });

      setLoyaltySummary({
        total_members: membersList.length,
        total_points_circulating: totalPoints,
        top_member_name: topName,
        top_member_points: maxPoints > 0 ? maxPoints : 0
      });
    } catch (e) {
      console.log('Failed fetching member points:', e);
    } finally {
      setLoadingMembers(false);
    }
  };



  const fetchBranches = async () => {
    try {
      const res = await api.get('/admin/branches/all');
      setBranches(res.data || []);
    } catch (e) {
      console.log('Failed fetching branches list for reports:', e);
      setBranches([]);
    }
  };

  // Load everything
  const fetchAllData = async () => {
    await fetchSalesReport();
    await fetchPurchaseOrders();
    await fetchMembersLoyalty();
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  useEffect(() => {
    if (tab === 'ai') {
      router.replace('/(tabs)/ai-analyst');
    } else if (tab && ['sales', 'po', 'loyalty', 'finance', 'offline'].includes(tab)) {
      setActiveTab(tab as any);
    }
  }, [tab]);

  useEffect(() => {
    if (activeTab === 'offline') {
      useOfflineStore.getState().loadAllCaches();
    } else {
      fetchAllData();
    }
  }, [period, activeTab]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (activeTab === 'offline') {
      await useOfflineStore.getState().loadAllCaches();
    } else {
      await fetchAllData();
    }
    setRefreshing(false);
  };

  const handleSyncQueue = async () => {
    setIsSyncing(true);
    try {
      const res = await useOfflineStore.getState().syncQueue();
      showAlert('Hasil Sinkronisasi', `Sukses sinkron: ${res.successCount} transaksi.\nGagal: ${res.failedCount} transaksi.`);
    } catch (error: any) {
      showAlert('Gagal', error.message || 'Gagal melakukan sinkronisasi.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearQueue = () => {
    Alert.alert(
      'Hapus Antrean',
      'Apakah Anda yakin ingin menghapus semua transaksi offline yang belum sinkron dari perangkat ini? Tindakan ini tidak dapat dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        { 
          text: 'Hapus Semua', 
          style: 'destructive',
          onPress: async () => {
            await useOfflineStore.getState().clearQueue();
            showAlert('Sukses', 'Semua antrean offline telah dibersihkan.');
          }
        }
      ]
    );
  };

  const formatCurrency = (val: number | string) => {
    const num = Math.round(Number(val || 0));
    const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `Rp ${formatted}`;
  };

  const formatNumber = (val: number | string) => {
    const num = Math.round(Number(val || 0));
    return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getPaymentLabel = (method: string) => {
    const labels: Record<string, string> = {
      cash: 'Tunai',
      qris_manual: 'QRIS Manual',
      qris: 'QRIS Manual',
      bank_transfer: 'Transfer Bank',
      qris_ipaymu: 'QRIS',
      ipaymu: 'QRIS',
    };
    return labels[method] || method;
  };

  // Export report to secure directory file sharing
  const handleDownloadReport = async () => {
    setDownloading(true);
    try {
      let fileContent = '';
      const periodLabel = customDateEnabled 
        ? `${startDay}/${startMonth}/${startYear} s/d ${endDay}/${endMonth}/${endYear}` 
        : period.toUpperCase();
      
      const fileExt = exportFormat === 'excel' ? 'csv' : 'txt';
      const mimeType = exportFormat === 'excel' ? 'text/csv' : 'text/plain';

      // ─── 1. TAB PENJUALAN ───
      if (activeTab === 'sales') {
        if (transactions.length === 0) {
          showAlert('Data Kosong', 'Tidak ada data transaksi untuk diexport');
          setDownloading(false);
          setDownloadModalVisible(false);
          return;
        }

        if (exportFormat === 'excel') {
          fileContent = 'LAPORAN REKAP PENJUALAN POS INKASIR\n';
          fileContent += `Periode: ${periodLabel}\n`;
          fileContent += `Total Pendapatan (Omset): Rp ${formatNumber(summary?.total_revenue || 0)}\n`;
          fileContent += `Total Laba Bersih Produk: Rp ${formatNumber(summary?.total_profit || 0)}\n`;
          fileContent += `Total Transaksi: ${transactions.length} Nota\n\n`;
          fileContent += 'Kode Nota,Jenis Transaksi,Tanggal,Cabang/Outlet,Kasir Bertugas,Nama Member,Metode Pembayaran,Total Belanja,Laba Bersih\n';
          
          transactions.forEach((tx) => {
            const code = tx.transaction_code;
            const type = tx.type === 'ppob' ? 'PPOB' : 'Kasir';
            const date = formatDate(tx.created_at);
            const branch = tx.branch?.name || 'Cabang Utama';
            const cashier = tx.cashier?.name || 'Kasir';
            const member = tx.member?.name || '-';
            const method = getPaymentLabel(tx.payments?.[0]?.method || 'cash');
            const total = tx.total;
            const profit = tx.profit || (total * 0.45);
            fileContent += `"${code}","${type}","${date}","${branch}","${cashier}","${member}","${method}",${total},${profit}\n`;
          });
        } else {
          fileContent = '==================================================\n';
          fileContent += '         LAPORAN RESMI PENJUALAN POS INKASIR     \n';
          fileContent += '==================================================\n';
          fileContent += `Periode   : ${periodLabel}\n`;
          fileContent += `Dicetak   : ${new Date().toLocaleString('id-ID')}\n`;
          fileContent += '--------------------------------------------------\n';
          fileContent += `Total Omset : Rp ${formatNumber(summary?.total_revenue || 0)}\n`;
          fileContent += `Laba Bersih : Rp ${formatNumber(summary?.total_profit || 0)}\n`;
          fileContent += `Total Nota  : ${transactions.length} Transaksi\n`;
          fileContent += '==================================================\n\n';
          
          transactions.forEach((tx, index) => {
            fileContent += `${index + 1}. Kode Nota : ${tx.transaction_code}\n`;
            fileContent += `   Jenis     : ${tx.type === 'ppob' ? 'PPOB' : 'Kasir'}\n`;
            fileContent += `   Tanggal   : ${formatDate(tx.created_at)}\n`;
            fileContent += `   Cabang    : ${tx.branch?.name || 'Cabang Utama'}\n`;
            fileContent += `   Kasir     : ${tx.cashier?.name || '-'}\n`;
            fileContent += `   Metode    : ${getPaymentLabel(tx.payments?.[0]?.method || 'cash')}\n`;
            fileContent += `   Total     : Rp ${formatNumber(tx.total)}\n`;
            fileContent += `   Laba      : Rp ${formatNumber(tx.profit || (tx.total * 0.45))}\n`;
            fileContent += '   ----------------------------------------------\n';
          });
        }
      }
      // ─── 2. TAB PURCHASE ORDER ───
      else if (activeTab === 'po') {
        if (purchaseOrders.length === 0) {
          showAlert('Data Kosong', 'Tidak ada data Purchase Order untuk diexport');
          setDownloading(false);
          setDownloadModalVisible(false);
          return;
        }

        if (exportFormat === 'excel') {
          fileContent = 'LAPORAN LOG PENGADAAN BARANG & PURCHASE ORDERS (PO)\n';
          fileContent += `Total Belanja PO (Modal): Rp ${formatNumber(poSummary.total_po_cost)}\n`;
          fileContent += `Total Surat PO Diajukan: ${poSummary.total_po_count} PO\n\n`;
          fileContent += 'Nomor PO,Tanggal Order,Cabang Penerima,Nama Supplier,Status PO,Total Belanja PO\n';

          purchaseOrders.forEach((po) => {
            const num = po.po_number;
            const date = formatDate(po.order_date).split(',')[0];
            const branch = po.branch?.name || 'Gudang Pusat';
            const supplier = po.supplier?.name || '-';
            const status = po.status.toUpperCase();
            const total = po.total;
            fileContent += `"${num}","${date}","${branch}","${supplier}","${status}",${total}\n`;
          });
        } else {
          fileContent = '==================================================\n';
          fileContent += '       LAPORAN PENGADAAN BARANG & PURCHASE ORDERS  \n';
          fileContent += '==================================================\n';
          fileContent += `Total Modal PO : Rp ${formatNumber(poSummary.total_po_cost)}\n`;
          fileContent += `Diajukan       : ${poSummary.total_po_count} Surat PO\n`;
          fileContent += `Diterima       : ${poSummary.po_received_count} Selesai\n`;
          fileContent += '--------------------------------------------------\n\n';

          purchaseOrders.forEach((po, index) => {
            fileContent += `${index + 1}. Nomor PO : ${po.po_number}\n`;
            fileContent += `   Tanggal  : ${formatDate(po.order_date).split(',')[0]}\n`;
            fileContent += `   Pemasok  : ${po.supplier?.name || '-'}\n`;
            fileContent += `   Cabang   : ${po.branch?.name || 'Gudang Pusat'}\n`;
            fileContent += `   Status   : ${po.status.toUpperCase()}\n`;
            fileContent += `   Total    : Rp ${formatNumber(po.total)}\n`;
            fileContent += '   ----------------------------------------------\n';
          });
        }
      }
      // ─── 3. TAB LOYALTY ───
      else if (activeTab === 'loyalty') {
        if (members.length === 0) {
          showAlert('Data Kosong', 'Tidak ada data member untuk diexport');
          setDownloading(false);
          setDownloadModalVisible(false);
          return;
        }

        if (exportFormat === 'excel') {
          fileContent = 'DATABASE LOYALTY & PEROLEHAN POIN MEMBER\n';
          fileContent += `Total Member Terdaftar: ${loyaltySummary.total_members} Pelanggan\n`;
          fileContent += `Total Poin Beredar: ${formatNumber(loyaltySummary.total_points_circulating)} Pts\n\n`;
          fileContent += 'Nama Pelanggan,Nomor WhatsApp,Email Terdaftar,Poin Loyalty Aktif,Status Member\n';

          members.forEach((m) => {
            const name = m.name;
            const phone = m.phone || '-';
            const email = m.email || '-';
            const points = m.total_points || 0;
            const status = m.status === 'active' ? 'Aktif' : 'Nonaktif';
            fileContent += `"${name}","${phone}","${email}",${points},"${status}"\n`;
          });
        } else {
          fileContent = '==================================================\n';
          fileContent += '      DATABASE LOYALTY & PEROLEHAN POIN MEMBER     \n';
          fileContent += '==================================================\n';
          fileContent += `Total Member : ${loyaltySummary.total_members} Pelanggan\n`;
          fileContent += `Poin Beredar : ${formatNumber(loyaltySummary.total_points_circulating)} Pts\n`;
          fileContent += `Member Aktif : ${loyaltySummary.top_member_name} (Rekor: ${formatNumber(loyaltySummary.top_member_points)} Pts)\n`;
          fileContent += '--------------------------------------------------\n\n';

          members.forEach((m, index) => {
            fileContent += `${index + 1}. Nama    : ${m.name}\n`;
            fileContent += `   WA      : ${m.phone || '-'}\n`;
            fileContent += `   Email   : ${m.email || '-'}\n`;
            fileContent += `   Poin    : ${formatNumber(m.total_points || 0)} Pts\n`;
            fileContent += `   Status  : ${m.status === 'active' ? 'Aktif' : 'Nonaktif'}\n`;
            fileContent += '   ----------------------------------------------\n';
          });
        }
      }
      // ─── 4. TAB KEUANGAN ───
      else if (activeTab === 'finance') {
        const grossRevenue = summary?.total_revenue || 0;
        const totalExpense = poSummary.total_po_cost || 0;
        const grossProfit = summary?.total_profit || (grossRevenue * 0.45);
        const netProfit = grossProfit - totalExpense;

        if (exportFormat === 'excel') {
          fileContent = 'LAPORAN LABA RUGI PERUSAHAAN (P&L STATEMENT)\n';
          fileContent += `Tanggal Cetak: ${new Date().toLocaleString('id-ID')}\n\n`;
          fileContent += 'Deskripsi Keuangan,Jumlah Nominal (Rupiah)\n';
          fileContent += `1. Omset Kotor Penjualan (Sales),${grossRevenue}\n`;
          fileContent += `- Harga Pokok Penjualan (HPP Dasar Produk),${grossRevenue - grossProfit}\n`;
          fileContent += `Laba Kotor Produk (Gross Profit),${grossProfit}\n`;
          fileContent += `- Biaya Pengadaan Stok (Purchase Order),-${totalExpense}\n`;
          fileContent += `ESTIMASI LABA OPERASIONAL BERSIH (NET INCOME),${netProfit}\n`;
        } else {
          fileContent = '==================================================\n';
          fileContent += '        LAPORAN RESMI LABA RUGI (P&L STATEMENT)   \n';
          fileContent += '==================================================\n';
          fileContent += `Dicetak Pada : ${new Date().toLocaleString('id-ID')}\n`;
          fileContent += '--------------------------------------------------\n';
          fileContent += `1. Omset Kotor Penjualan  : Rp ${formatNumber(grossRevenue)}\n`;
          fileContent += `   - HPP Pokok Produk     : Rp ${formatNumber(grossRevenue - grossProfit)}\n`;
          fileContent += '   ----------------------------------------------\n';
          fileContent += `   Laba Kotor Produk      : Rp ${formatNumber(grossProfit)}\n`;
          fileContent += `   - Pengadaan Barang PO  : Rp -${formatNumber(totalExpense)}\n`;
          fileContent += '==================================================\n';
          fileContent += `ESTIMASI LABA OPERASIONAL : Rp ${formatNumber(netProfit)}\n`;
          fileContent += '==================================================\n';
        }
      }

      const cleanFileName = `Laporan_${activeTab.toUpperCase()}_Master_${periodLabel.replace(/[\/\s]/g, '_')}.${fileExt}`;
      const fileUri = `${FileSystem.documentDirectory}${cleanFileName}`;
      
      await FileSystem.writeAsStringAsync(fileUri, fileContent, { encoding: 'utf8' });

      const isShareAvailable = await Sharing.isAvailableAsync();
      if (isShareAvailable) {
        await Sharing.shareAsync(fileUri, {
          mimeType: mimeType,
          dialogTitle: `Ekspor Laporan ${activeTab.toUpperCase()} (${exportFormat.toUpperCase()})`
        });
        
        showAlert(
          'Ekspor Berhasil',
          `Berkas laporan "${cleanFileName}" berhasil diunduh dan siap dibagikan.`
        );
      } else {
        showAlert('Gagal', 'Fitur berbagi berkas tidak didukung perangkat.');
      }
    } catch (e: any) {
      showAlert('Gagal Ekspor', `Gagal mengekspor laporan: ${e.message}`);
    } finally {
      setDownloading(false);
      setDownloadModalVisible(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* PURE WHITE CUSTOM HEADER */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: BRAND, fontWeight: '900' }]}>
          Master Laporan & Analisis
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── Sub Navigation Tabs Bar ── */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {[
            { key: 'sales', label: 'Penjualan', icon: 'chart-line' },
            { key: 'po', label: 'Stok & PO', icon: 'package-variant-closed' },
            { key: 'loyalty', label: 'Loyalty', icon: 'gift-outline' },
            { key: 'finance', label: 'Keuangan', icon: 'currency-usd' },
            { key: 'offline', label: 'Offline Sync', icon: 'sync' }
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.key as any)}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name={tab.icon as any} size={16} color={active ? BRAND : '#8A7A71'} />
                <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Filter and Date Period Sub Header (Only shown for Sales/Finance tab) */}
      {activeTab === 'sales' && (
        <View style={styles.listSubHeader}>
          <View style={styles.periodRow}>
            {['today', 'week', 'month'].map((p) => {
              const label = p === 'today' ? 'Hari Ini' : p === 'week' ? '7 Hari' : '30 Hari';
              const active = period === p && !customDateEnabled;
              return (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.periodButton,
                    active && { backgroundColor: BRAND, borderColor: BRAND }
                  ]}
                  onPress={() => {
                    setCustomDateEnabled(false);
                    setPeriod(p as any);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodButtonText, active && { color: '#fff' }]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.customSearchContainer}>
            <MaterialCommunityIcons name="magnify" size={22} color="#8A7A71" />
            <RNTextInput
              placeholder="Cari Kode Transaksi / Nota..."
              value={search}
              onChangeText={setSearch}
              onSubmitEditing={fetchSalesReport}
              style={styles.customSearchInput}
              placeholderTextColor="#A78B7A"
            />
            {search ? (
              <TouchableOpacity onPress={() => { setSearch(''); fetchSalesReport(); }}>
                <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <TouchableOpacity
              style={[styles.actionButtonOutline, (customDateEnabled || selectedPaymentMethod !== 'all' || selectedBranch !== 'all' || selectedTxType !== 'all') && { borderColor: BRAND, backgroundColor: '#FEF0ED' }]}
              onPress={() => setFilterModalVisible(true)}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="filter-variant" size={16} color={(customDateEnabled || selectedPaymentMethod !== 'all' || selectedBranch !== 'all' || selectedTxType !== 'all') ? BRAND : '#8A7A71'} />
              <Text style={[styles.actionButtonOutlineText, (customDateEnabled || selectedPaymentMethod !== 'all' || selectedBranch !== 'all' || selectedTxType !== 'all') && { color: BRAND }]}>
                {(customDateEnabled || selectedPaymentMethod !== 'all' || selectedBranch !== 'all' || selectedTxType !== 'all') ? 'Filter Aktif' : 'Filter Lengkap'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButtonSolid}
              onPress={() => setDownloadModalVisible(true)}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="download" size={16} color="#FFF" />
              <Text style={styles.actionButtonSolidText}>Download Laporan</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView
        style={{ flex: 1, paddingHorizontal: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingTop: 16, paddingBottom: 100 }}>
          
          {/* ─── TAB 1: PENJUALAN & TRANSAKSI ─── */}
          {activeTab === 'sales' && (
            <>
              {summary && (
                <>
                  <View style={styles.summaryGrid}>
                    <View style={[styles.summaryCard, { backgroundColor: '#FEF0ED', borderColor: '#FCDAD0', borderWidth: 1 }]}>
                      <MaterialCommunityIcons name="wallet" size={20} color={BRAND} />
                      <Text style={[styles.summaryLabel, { color: '#8A7A71' }]}>REVENUE KASIR</Text>
                      <Text style={[styles.summaryValue, { color: BRAND }]}>{formatCurrency(summary.total_revenue - (summary.total_ppob_revenue || 0))}</Text>
                    </View>

                    <View style={[styles.summaryCard, { backgroundColor: '#F3E8FF', borderColor: '#E9D5FF', borderWidth: 1 }]}>
                      <MaterialCommunityIcons name="cellphone" size={20} color="#722ED1" />
                      <Text style={[styles.summaryLabel, { color: '#6B21A8' }]}>OMSET PPOB</Text>
                      <Text style={[styles.summaryValue, { color: '#722ED1' }]}>{formatCurrency(summary.total_ppob_revenue || 0)}</Text>
                    </View>
                  </View>
                  <View style={styles.summaryGrid}>
                    <View style={[styles.summaryCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', borderWidth: 1 }]}>
                      <MaterialCommunityIcons name="trending-up" size={20} color="#10B981" />
                      <Text style={[styles.summaryLabel, { color: '#065F46' }]}>NET PROFIT</Text>
                      <Text style={[styles.summaryValue, { color: '#10B981' }]}>{formatCurrency(summary.total_profit || (summary.total_revenue * 0.45))}</Text>
                    </View>

                    <View style={[styles.summaryCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1 }]}>
                      <MaterialCommunityIcons name="clipboard-text-clock" size={20} color="#3B82F6" />
                      <Text style={[styles.summaryLabel, { color: '#1E3A8A' }]}>TRANSAKSI</Text>
                      <Text style={[styles.summaryValue, { color: '#3B82F6' }]}>{summary.total_transactions} Nota</Text>
                    </View>
                  </View>
                </>
              )}

              <Text style={styles.sectionTitle}>Semua Riwayat Transaksi</Text>

              {loading ? (
                <View style={styles.loaderContainer}>
                  <ActivityIndicator size="large" color={BRAND} />
                  <Text style={styles.loaderText}>Memuat log penjualan...</Text>
                </View>
              ) : transactions.length === 0 ? (
                <View style={styles.emptyCard}>
                  <MaterialCommunityIcons name="printer-off-outline" size={48} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Nota Tidak Ditemukan</Text>
                  <Text style={styles.emptySubtitle}>Tidak ada transaksi tercatat pada periode ini.</Text>
                </View>
              ) : (
                transactions.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.mockupCard}
                    onPress={() => setSelectedTx(item)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.mockupCardPressable}>
                      <View style={styles.mockupCardLeft}>
                        <View style={styles.iconCircle}>
                          <MaterialCommunityIcons name="receipt-text-outline" size={22} color={BRAND} />
                        </View>
                        <View style={styles.mockupDetails}>
                          <Text style={styles.mockupName}>{item.transaction_code}</Text>
                          <Text style={styles.mockupSku}>{formatDate(item.created_at)}</Text>
                        </View>
                      </View>

                      <View style={styles.mockupCardRight}>
                        <Text style={[styles.mockupPrice, { color: BRAND }]}>{formatCurrency(item.total)}</Text>
                        <View style={[styles.mockupStatusBadge, { backgroundColor: '#ECFDF5', marginTop: 4 }]}>
                          <Text style={[styles.mockupStatusText, { color: '#10B981', fontSize: 8, textTransform: 'uppercase' }]}>SUKSES</Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.cardFooterDivider} />

                    <View style={styles.cardFooterRow}>
                      <View style={styles.footerBadge}>
                        <MaterialCommunityIcons name="storefront-outline" size={13} color="#8A7A71" />
                        <Text style={styles.footerBadgeText}> {item.branch?.name || 'Cabang Utama'}</Text>
                      </View>
                      <View style={[styles.footerBadge, { backgroundColor: '#F0E5DE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }]}>
                        <MaterialCommunityIcons name="credit-card-outline" size={13} color={BRAND} />
                        <Text style={[styles.footerBadgeText, { color: BRAND, fontWeight: '800' }]}>
                          {' '}{getPaymentLabel(item.payments?.[0]?.method || 'cash')}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </>
          )}

          {/* ─── TAB 2: PURCHASE ORDERS & STOK ─── */}
          {activeTab === 'po' && (
            <>
              {/* PO Stats Summary Cards */}
              <View style={styles.summaryGrid}>
                <View style={[styles.summaryCard, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA', borderWidth: 1 }]}>
                  <MaterialCommunityIcons name="cube-send" size={20} color="#EA580C" />
                  <Text style={[styles.summaryLabel, { color: '#C2410C' }]}>BIAYA PO (MODAL)</Text>
                  <Text style={[styles.summaryValue, { color: '#EA580C' }]}>{formatCurrency(poSummary.total_po_cost)}</Text>
                </View>

                <View style={[styles.summaryCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1 }]}>
                  <MaterialCommunityIcons name="file-document-outline" size={20} color="#2563EB" />
                  <Text style={[styles.summaryLabel, { color: '#1E40AF' }]}>DIAJUKAN</Text>
                  <Text style={[styles.summaryValue, { color: '#2563EB' }]}>{poSummary.total_po_count} PO</Text>
                </View>

                <View style={[styles.summaryCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', borderWidth: 1 }]}>
                  <MaterialCommunityIcons name="check-circle-outline" size={20} color="#10B981" />
                  <Text style={[styles.summaryLabel, { color: '#065F46' }]}>DITERIMA</Text>
                  <Text style={[styles.summaryValue, { color: '#10B981' }]}>{poSummary.po_received_count} PO</Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Log Pengadaan Barang (Purchase Orders)</Text>

              {loadingPO ? (
                <View style={styles.loaderContainer}>
                  <ActivityIndicator size="large" color="#EA580C" />
                  <Text style={styles.loaderText}>Memuat log pengadaan...</Text>
                </View>
              ) : purchaseOrders.length === 0 ? (
                <View style={styles.emptyCard}>
                  <MaterialCommunityIcons name="cube-outline" size={48} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Log PO Kosong</Text>
                  <Text style={styles.emptySubtitle}>Belum ada pengajuan Purchase Order.</Text>
                </View>
              ) : (
                purchaseOrders.map((po) => {
                  let statusColor = '#64748B';
                  let statusBg = '#F1F5F9';
                  if (po.status === 'received') { statusColor = '#10B981'; statusBg = '#ECFDF5'; }
                  else if (po.status === 'ordered') { statusColor = '#3B82F6'; statusBg = '#EFF6FF'; }
                  else if (po.status === 'draft') { statusColor = '#F59E0B'; statusBg = '#FEF3C7'; }

                  return (
                    <View key={po.id} style={styles.mockupCard}>
                      <View style={styles.mockupCardPressable}>
                        <View style={styles.mockupCardLeft}>
                          <View style={[styles.iconCircle, { backgroundColor: '#FFF7ED' }]}>
                            <MaterialCommunityIcons name="clipboard-text-outline" size={22} color="#EA580C" />
                          </View>
                          <View style={styles.mockupDetails}>
                            <Text style={styles.mockupName}>{po.po_number}</Text>
                            <Text style={styles.mockupSku}>{formatDate(po.order_date)}</Text>
                          </View>
                        </View>
                        <View style={styles.mockupCardRight}>
                          <Text style={[styles.mockupPrice, { color: '#EA580C' }]}>{formatCurrency(po.total)}</Text>
                          <View style={[styles.mockupStatusBadge, { backgroundColor: statusBg, marginTop: 4 }]}>
                            <Text style={[styles.mockupStatusText, { color: statusColor, fontSize: 8, textTransform: 'uppercase' }]}>
                              {po.status}
                            </Text>
                          </View>
                        </View>
                      </View>
                      
                      <View style={styles.cardFooterDivider} />
                      
                      <View style={styles.cardFooterRow}>
                        <View style={styles.footerBadge}>
                          <MaterialCommunityIcons name="truck-delivery-outline" size={13} color="#8A7A71" />
                          <Text style={styles.footerBadgeText}> Supplier: {po.supplier?.name || 'Umum'}</Text>
                        </View>
                        <View style={styles.footerBadge}>
                          <MaterialCommunityIcons name="storefront-outline" size={13} color="#8A7A71" />
                          <Text style={styles.footerBadgeText}> {po.branch?.name || 'Cabang Dago'}</Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </>
          )}

          {/* ─── TAB 3: LOYALTY & MEMBER POIN ─── */}
          {activeTab === 'loyalty' && (
            <>
              {/* Loyalty summary */}
              <View style={styles.summaryGrid}>
                <View style={[styles.summaryCard, { backgroundColor: '#F3E8FF', borderColor: '#E9D5FF', borderWidth: 1 }]}>
                  <MaterialCommunityIcons name="gift-outline" size={20} color="#722ED1" />
                  <Text style={[styles.summaryLabel, { color: '#6B21A8' }]}>POIN BEREDAR</Text>
                  <Text style={[styles.summaryValue, { color: '#722ED1' }]}>{formatNumber(loyaltySummary.total_points_circulating)} Pts</Text>
                </View>

                <View style={[styles.summaryCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1 }]}>
                  <MaterialCommunityIcons name="account-group-outline" size={20} color="#3B82F6" />
                  <Text style={[styles.summaryLabel, { color: '#1E3A8A' }]}>TOTAL MEMBER</Text>
                  <Text style={[styles.summaryValue, { color: '#3B82F6' }]}>{loyaltySummary.total_members} Orang</Text>
                </View>

                <View style={[styles.summaryCard, { backgroundColor: '#FDF2F8', borderColor: '#FBCFE8', borderWidth: 1 }]}>
                  <MaterialCommunityIcons name="star-face" size={20} color="#DB2777" />
                  <Text style={[styles.summaryLabel, { color: '#9D174D' }]}>LOYAIST TERAKTIF</Text>
                  <Text style={[styles.summaryValue, { color: '#DB2777', fontSize: 9 }]} numberOfLines={1}>
                    {loyaltySummary.top_member_name}
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Daftar Loyalitas & Poin Member</Text>

              {loadingMembers ? (
                <View style={styles.loaderContainer}>
                  <ActivityIndicator size="large" color="#722ED1" />
                  <Text style={styles.loaderText}>Memuat data member...</Text>
                </View>
              ) : members.length === 0 ? (
                <View style={styles.emptyCard}>
                  <MaterialCommunityIcons name="gift-off-outline" size={48} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>Member Kosong</Text>
                  <Text style={styles.emptySubtitle}>Belum ada pelanggan terdaftar sebagai member.</Text>
                </View>
              ) : (
                members.map((mem) => (
                  <View key={mem.id} style={styles.mockupCard}>
                    <View style={styles.mockupCardPressable}>
                      <View style={styles.mockupCardLeft}>
                        <View style={[styles.iconCircle, { backgroundColor: '#F3E8FF' }]}>
                          <MaterialCommunityIcons name="account-heart-outline" size={22} color="#722ED1" />
                        </View>
                        <View style={styles.mockupDetails}>
                          <Text style={styles.mockupName}>{mem.name}</Text>
                          <Text style={styles.mockupSku}>{mem.phone || 'No WhatsApp -'}</Text>
                        </View>
                      </View>
                      <View style={styles.mockupCardRight}>
                        <Text style={[styles.mockupPrice, { color: '#722ED1', fontSize: 14 }]}>
                          {formatNumber(mem.total_points || 0)} Pts
                        </Text>
                        <View style={[styles.mockupStatusBadge, { backgroundColor: '#F3E8FF', marginTop: 4 }]}>
                          <Text style={[styles.mockupStatusText, { color: '#722ED1', fontSize: 8 }]}>MEMBER AKTIF</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {/* ─── TAB 4: KEUANGAN & LABA RUGI (P&L) ─── */}
          {activeTab === 'finance' && (() => {
            const grossRevenue = summary?.total_revenue || 0;
            const totalExpense = poSummary.total_po_cost || 0;
            const grossProfit = summary?.total_profit || (grossRevenue * 0.45);
            const netProfit = grossProfit - totalExpense;

            return (
              <>
                <View style={styles.summaryGrid}>
                  <View style={[styles.summaryCard, { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', borderWidth: 1 }]}>
                    <MaterialCommunityIcons name="cash-register" size={20} color="#1E293B" />
                    <Text style={[styles.summaryLabel, { color: '#64748B' }]}>KAS MASUK (OMSET)</Text>
                    <Text style={[styles.summaryValue, { color: '#1E293B' }]}>{formatCurrency(grossRevenue)}</Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2', borderWidth: 1 }]}>
                    <MaterialCommunityIcons name="cash-refund" size={20} color="#EF4444" />
                    <Text style={[styles.summaryLabel, { color: '#991B1B' }]}>KAS KELUAR (PO)</Text>
                    <Text style={[styles.summaryValue, { color: '#EF4444' }]}>{formatCurrency(totalExpense)}</Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: netProfit >= 0 ? '#ECFDF5' : '#FEF2F2', borderColor: netProfit >= 0 ? '#A7F3D0' : '#FEE2E2', borderWidth: 1 }]}>
                    <MaterialCommunityIcons name="finance" size={20} color={netProfit >= 0 ? '#10B981' : '#EF4444'} />
                    <Text style={[styles.summaryLabel, { color: netProfit >= 0 ? '#065F46' : '#991B1B' }]}>LABA BERSIH (NET)</Text>
                    <Text style={[styles.summaryValue, { color: netProfit >= 0 ? '#10B981' : '#EF4444' }]}>{formatCurrency(netProfit)}</Text>
                  </View>
                </View>

                <Text style={styles.sectionTitle}>Ringkasan Laba Rugi Perusahaan</Text>
                
                <Card style={styles.financeCard}>
                  <Card.Content>
                    <View style={styles.financeRow}>
                      <Text style={styles.financeLabel}>1. Omset Kotor Penjualan (Sales)</Text>
                      <Text style={[styles.financeVal, { color: '#10B981' }]}>{formatCurrency(grossRevenue)}</Text>
                    </View>

                    <View style={styles.financeRow}>
                      <Text style={styles.financeSubLabel}>- Harga Pokok Penjualan (HPP Dasar)</Text>
                      <Text style={styles.financeSubVal}>{formatCurrency(grossRevenue - grossProfit)}</Text>
                    </View>

                    <Divider style={{ marginVertical: 6, backgroundColor: '#FAF5F1' }} />

                    <View style={[styles.financeRow, { backgroundColor: '#F8FAFC', padding: 8, borderRadius: 6 }]}>
                      <Text style={styles.financeLabel}>Laba Kotor Produk (Gross Profit)</Text>
                      <Text style={[styles.financeVal, { color: '#10B981' }]}>{formatCurrency(grossProfit)}</Text>
                    </View>

                    <View style={styles.financeRow}>
                      <Text style={styles.financeSubLabel}>- Biaya Pengadaan Stok (Purchase Order)</Text>
                      <Text style={[styles.financeSubVal, { color: '#EF4444' }]}>-{formatCurrency(totalExpense)}</Text>
                    </View>

                    <Divider style={{ marginVertical: 10, backgroundColor: '#E6D8CE', height: 1.5 }} />

                    <View style={[styles.financeRow, { backgroundColor: '#ECFDF5', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#A7F3D0' }]}>
                      <Text style={[styles.financeLabel, { fontSize: 13, color: '#065F46' }]}>ESTIMASI LABA NET OPERASIONAL</Text>
                      <Text style={[styles.financeVal, { fontSize: 14, color: netProfit >= 0 ? '#10B981' : '#EF4444' }]}>
                        {formatCurrency(netProfit)}
                      </Text>
                    </View>

                    <Text style={styles.financeNote}>
                      * Laba operasional bersih diestimasi dari total omset kasir terpotong modal pokok produk keluar dan pengeluaran modal PO stok masuk.
                    </Text>
                  </Card.Content>
                </Card>
              </>
            );
          })()}

          {/* ─── TAB 5: OFFLINE SYNC REPORT ─── */}
          {activeTab === 'offline' && (() => {
            const queue = useOfflineStore((state) => state.offlineQueue);
            const isOfflineMode = useOfflineStore((state) => state.isOffline);

            return (
              <>
                {/* Status Card */}
                <View style={styles.summaryGrid}>
                  <View style={[styles.summaryCard, { backgroundColor: isOfflineMode ? '#FEF2F2' : '#ECFDF5', borderColor: isOfflineMode ? '#FEE2E2' : '#A7F3D0', borderWidth: 1 }]}>
                    <MaterialCommunityIcons name={isOfflineMode ? 'wifi-off' : 'wifi'} size={20} color={isOfflineMode ? '#EF4444' : '#10B981'} />
                    <Text style={[styles.summaryLabel, { color: isOfflineMode ? '#991B1B' : '#065F46' }]}>STATUS KONEKSI</Text>
                    <Text style={[styles.summaryValue, { color: isOfflineMode ? '#EF4444' : '#10B981' }]}>
                      {isOfflineMode ? 'Mode Offline' : 'Mode Online'}
                    </Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: queue.length > 0 ? '#FFF7ED' : '#F8FAFC', borderColor: queue.length > 0 ? '#FED7AA' : '#E2E8F0', borderWidth: 1 }]}>
                    <MaterialCommunityIcons name="cloud-sync-outline" size={20} color={queue.length > 0 ? '#EA580C' : '#64748B'} />
                    <Text style={[styles.summaryLabel, { color: queue.length > 0 ? '#C2410C' : '#64748B' }]}>TRANSAKSI TERTUNDA</Text>
                    <Text style={[styles.summaryValue, { color: queue.length > 0 ? '#EA580C' : '#1E293B' }]}>
                      {queue.length} Nota
                    </Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={{ flexDirection: 'row', gap: 10, marginVertical: 12 }}>
                  <TouchableOpacity
                    style={[styles.actionButtonSolid, { flex: 1, backgroundColor: BRAND, opacity: (isSyncing || queue.length === 0) ? 0.6 : 1 }]}
                    onPress={handleSyncQueue}
                    disabled={isSyncing || queue.length === 0}
                    activeOpacity={0.85}
                  >
                    {isSyncing ? (
                      <ActivityIndicator size="small" color="#FFF" style={{ marginRight: 6 }} />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="sync" size={16} color="#FFF" />
                        <Text style={styles.actionButtonSolidText}>Sinkronisasi Sekarang</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButtonOutline, { borderColor: '#EF4444', opacity: queue.length === 0 ? 0.6 : 1 }]}
                    onPress={handleClearQueue}
                    disabled={queue.length === 0}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={16} color="#EF4444" />
                    <Text style={[styles.actionButtonOutlineText, { color: '#EF4444' }]}>Hapus Antrean</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.sectionTitle}>Antrean Transaksi Offline</Text>

                {queue.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <MaterialCommunityIcons name="cloud-check-outline" size={48} color="#10B981" />
                    <Text style={[styles.emptyTitle, { color: '#10B981' }]}>Semua Tersinkronisasi</Text>
                    <Text style={styles.emptySubtitle}>Tidak ada transaksi offline yang tertunda di perangkat ini.</Text>
                  </View>
                ) : (
                  queue.map((item) => (
                    <View key={item.offlineId} style={styles.mockupCard}>
                      <View style={styles.mockupCardPressable}>
                        <View style={styles.mockupCardLeft}>
                          <View style={[styles.iconCircle, { backgroundColor: item.status === 'failed' ? '#FEF2F2' : '#FFF7ED' }]}>
                            <MaterialCommunityIcons 
                              name={item.status === 'failed' ? 'alert-circle-outline' : 'clock-outline'} 
                              size={22} 
                              color={item.status === 'failed' ? '#EF4444' : '#EA580C'} 
                            />
                          </View>
                          <View style={styles.mockupDetails}>
                            <Text style={styles.mockupName}>{item.offlineId}</Text>
                            <Text style={styles.mockupSku}>{formatDate(item.timestamp)}</Text>
                            <Text style={[styles.mockupSku, { color: '#4B5563', marginTop: 2 }]} numberOfLines={1}>
                              {item.cartItemsName || 'Tanpa Nama Item'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.mockupCardRight}>
                          <Text style={[styles.mockupPrice, { color: BRAND }]}>{formatCurrency(item.totalAmount)}</Text>
                          <View style={[
                            styles.mockupStatusBadge, 
                            { backgroundColor: item.status === 'failed' ? '#FEF2F2' : '#FFF7ED', marginTop: 4 }
                          ]}>
                            <Text style={[
                              styles.mockupStatusText, 
                              { color: item.status === 'failed' ? '#EF4444' : '#EA580C', fontSize: 8, textTransform: 'uppercase' }
                            ]}>
                              {item.status === 'failed' ? 'GAGAL SYNC' : 'TERTUNDA'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {item.errorMessage && (
                        <View style={{ backgroundColor: '#FEE2E2', padding: 8, borderRadius: 6, marginHorizontal: 12, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: '#EF4444' }}>
                          <Text style={{ fontSize: 10, color: '#991B1B', fontWeight: '500' }}>
                            Error: {item.errorMessage}
                          </Text>
                        </View>
                      )}

                      <View style={styles.cardFooterDivider} />

                      <View style={styles.cardFooterRow}>
                        <View style={styles.footerBadge}>
                          <MaterialCommunityIcons name="credit-card-outline" size={13} color="#8A7A71" />
                          <Text style={styles.footerBadgeText}> {item.paymentMethod === 'cash' ? 'Tunai' : item.paymentMethod}</Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </>
            );
          })()}

        </View>
      </ScrollView>

      {/* ─── MODALS & PORTALS ─── */}
      <Portal>
        
        {/* Modal Detail Transaksi */}
        <Dialog visible={!!selectedTx} onDismiss={() => setSelectedTx(null)} style={styles.dialog}>
          {selectedTx && (
            <View style={{ padding: 10 }}>
              <View style={styles.receiptPaper}>
                {/* Paper header */}
                <View style={styles.receiptHeader}>
                  <Text style={styles.receiptStoreName}>
                    {user?.tenant?.name || 'INKASIR STORE'}
                  </Text>
                  <Text style={styles.receiptStoreBranch}>
                    {selectedTx.branch?.name || 'Cabang Utama'}
                  </Text>
                  <Text style={styles.receiptTitle}>
                    *** NOTA PENJUALAN ***
                  </Text>
                </View>

                <View style={styles.receiptDashDivider} />

                {/* Receipt general info */}
                <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
                  <View style={styles.receiptInfoRow}>
                    <Text style={styles.receiptInfoText}>NO. NOTA :</Text>
                    <Text style={styles.receiptInfoValue}>{selectedTx.transaction_code}</Text>
                  </View>
                  <View style={styles.receiptInfoRow}>
                    <Text style={styles.receiptInfoText}>TANGGAL  :</Text>
                    <Text style={styles.receiptInfoValue}>{formatDate(selectedTx.created_at)}</Text>
                  </View>
                  <View style={styles.receiptInfoRow}>
                    <Text style={styles.receiptInfoText}>KASIR    :</Text>
                    <Text style={styles.receiptInfoValue}>{selectedTx.cashier?.name || 'Kasir Toko'}</Text>
                  </View>
                  {selectedTx.member && (
                    <View style={styles.receiptInfoRow}>
                      <Text style={styles.receiptInfoText}>MEMBER   :</Text>
                      <Text style={[styles.receiptInfoValue, { color: '#D97706' }]}>
                        {selectedTx.member.name}
                      </Text>
                    </View>
                  )}

                  <View style={styles.receiptDashDivider} />

                  {/* List of items */}
                  <Text style={styles.receiptSectionTitle}>DAFTAR BELANJA:</Text>
                  {selectedTx.items?.map((prod: any, idx: number) => (
                    <View key={idx} style={styles.receiptItemRow}>
                      <View style={styles.receiptItemMain}>
                        <Text style={styles.receiptItemName} numberOfLines={2}>
                          {prod.product_name || prod.product?.name}
                        </Text>
                        <Text style={styles.receiptItemTotal}>
                          {formatCurrency((prod.unit_price || prod.price) * parseFloat(prod.quantity))}
                        </Text>
                      </View>
                      <Text style={styles.receiptItemDetails}>
                        {parseFloat(prod.quantity)} {prod.product?.unit?.name || 'pcs'} x {formatCurrency(prod.unit_price || prod.price)}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.receiptDashDivider} />

                  {/* Pricing Breakdown */}
                  <View style={styles.receiptTotalRow}>
                    <Text style={styles.receiptTotalLabel}>TOTAL BELANJA</Text>
                    <Text style={styles.receiptTotalValue}>
                      {formatCurrency(selectedTx.total)}
                    </Text>
                  </View>

                  {Number(selectedTx.tax_amount || 0) > 0 && (
                    <View style={styles.receiptTotalRow}>
                      <Text style={[styles.receiptInfoText, { color: '#D97706' }]}>PAJAK / PPN</Text>
                      <Text style={[styles.receiptInfoValue, { color: '#D97706' }]}>
                        +{formatCurrency(selectedTx.tax_amount)}
                      </Text>
                    </View>
                  )}

                  {Number(selectedTx.point_value || 0) > 0 && (
                    <View style={styles.receiptTotalRow}>
                      <Text style={styles.receiptRedeemedLabel}>POTONGAN POIN</Text>
                      <Text style={styles.receiptRedeemedValue}>
                        -{formatCurrency(selectedTx.point_value)}
                      </Text>
                    </View>
                  )}

                  {Number(selectedTx.point_earned || 0) > 0 && (
                    <View style={styles.receiptTotalRow}>
                      <Text style={styles.receiptEarnedLabel}>POIN DIPEROLEH</Text>
                      <Text style={styles.receiptEarnedValue}>
                        +{Number(selectedTx.point_earned)} Pts
                      </Text>
                    </View>
                  )}

                  <View style={styles.receiptTotalRow}>
                    <Text style={[styles.receiptInfoText, { color: '#10B981' }]}>ESTIMASI LABA</Text>
                    <Text style={[styles.receiptInfoValue, { color: '#10B981' }]}>
                      {formatCurrency(selectedTx.profit || (selectedTx.total * 0.45))}
                    </Text>
                  </View>

                  <View style={styles.receiptTotalRow}>
                    <Text style={styles.receiptInfoText}>METODE BAYAR</Text>
                    <Text style={styles.receiptInfoValue}>
                      {getPaymentLabel(selectedTx.payments?.[0]?.method || selectedTx.payment_method || 'cash')}
                    </Text>
                  </View>
                </ScrollView>

                <View style={styles.receiptDashDivider} />

                {/* Footer and Simulated Barcode */}
                <View style={styles.receiptFooter}>
                  <Text style={styles.receiptFooterText}>* TERIMA KASIH ATAS KUNJUNGAN ANDA *</Text>
                  <Text style={styles.receiptFooterSubtext}>InKasir - Solusi Kasir Terbaik</Text>
                  
                  <View style={styles.receiptBarcodeWrap}>
                    <MaterialCommunityIcons name="barcode" size={40} color="#2A1C15" />
                    <Text style={styles.receiptBarcodeText}>
                      {selectedTx.transaction_code}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10 }}>
                <Button
                  mode="contained"
                  buttonColor={BRAND}
                  textColor="#FFFFFF"
                  style={{ borderRadius: 10, width: '100%' }}
                  onPress={() => setSelectedTx(null)}
                >
                  Tutup Nota
                </Button>
              </View>
            </View>
          )}
        </Dialog>

        {/* Modal Filter Lengkap */}
        <Dialog visible={filterModalVisible} onDismiss={() => setFilterModalVisible(false)} style={styles.dialog}>
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Filter Lengkap Laporan</Text>
            </View>

            <ScrollView style={{ maxHeight: 380, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.dialogSectionTitle}>Rentang Tanggal</Text>
              
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                <TouchableOpacity
                  style={[styles.periodButton, !customDateEnabled && { backgroundColor: BRAND, borderColor: BRAND }]}
                  onPress={() => setCustomDateEnabled(false)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodButtonText, !customDateEnabled && { color: '#fff' }]}>Periode Cepat</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.periodButton, customDateEnabled && { backgroundColor: BRAND, borderColor: BRAND }]}
                  onPress={() => setCustomDateEnabled(true)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodButtonText, customDateEnabled && { color: '#fff' }]}>Custom Tanggal</Text>
                </TouchableOpacity>
              </View>

              {customDateEnabled && (
                <View style={{ backgroundColor: '#FAF5F1', borderRadius: 12, padding: 12, borderWidth: 1.2, borderColor: '#E6D8CE', marginBottom: 16 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#8A7A71', marginBottom: 6 }}>Custom Tanggal (Format Angka):</Text>
                  
                  {/* Start Date */}
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#2A1C15', marginBottom: 4 }}>Tanggal Mulai:</Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                    <View style={{ flex: 1 }}><RNTextInput placeholder="DD" value={startDay} onChangeText={setStartDay} keyboardType="numeric" maxLength={2} style={styles.dateInputCompact} /></View>
                    <View style={{ flex: 1.2 }}><RNTextInput placeholder="MM" value={startMonth} onChangeText={setStartMonth} keyboardType="numeric" maxLength={2} style={styles.dateInputCompact} /></View>
                    <View style={{ flex: 1.5 }}><RNTextInput placeholder="YYYY" value={startYear} onChangeText={setStartYear} keyboardType="numeric" maxLength={4} style={styles.dateInputCompact} /></View>
                  </View>

                  {/* End Date */}
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#2A1C15', marginBottom: 4 }}>Tanggal Akhir:</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <View style={{ flex: 1 }}><RNTextInput placeholder="DD" value={endDay} onChangeText={setEndDay} keyboardType="numeric" maxLength={2} style={styles.dateInputCompact} /></View>
                    <View style={{ flex: 1.2 }}><RNTextInput placeholder="MM" value={endMonth} onChangeText={setEndMonth} keyboardType="numeric" maxLength={2} style={styles.dateInputCompact} /></View>
                    <View style={{ flex: 1.5 }}><RNTextInput placeholder="YYYY" value={endYear} onChangeText={setEndYear} keyboardType="numeric" maxLength={4} style={styles.dateInputCompact} /></View>
                  </View>
                </View>
              )}

              <Divider style={styles.dialogDivider} />

              <Text style={styles.dialogSectionTitle}>Metode Pembayaran</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { id: 'all', label: 'Semua' },
                    { id: 'cash', label: 'Tunai' },
                    { id: 'qris_ipaymu', label: 'QRIS' },
                    { id: 'qris', label: 'QRIS Manual' },
                    { id: 'bank_transfer', label: 'Transfer Bank' }
                  ].map((item) => {
                    const active = selectedPaymentMethod === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setSelectedPaymentMethod(item.id)}
                        style={[styles.chipFilter, active && { backgroundColor: BRAND, borderColor: BRAND }]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.chipFilterText, active && { color: '#FFF' }]}>{item.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <Divider style={styles.dialogDivider} />

              <Text style={styles.dialogSectionTitle}>Jenis Transaksi</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { id: 'all', label: 'Semua Transaksi' },
                    { id: 'cashier', label: 'Transaksi Kasir' },
                    { id: 'ppob', label: 'Transaksi PPOB' }
                  ].map((item) => {
                    const active = selectedTxType === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setSelectedTxType(item.id)}
                        style={[styles.chipFilter, active && { backgroundColor: BRAND, borderColor: BRAND }]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.chipFilterText, active && { color: '#FFF' }]}>{item.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <Divider style={styles.dialogDivider} />

              <Text style={styles.dialogSectionTitle}>Cabang / Outlet</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { id: 'all', name: 'Semua Cabang' },
                    ...branches.map((b: any) => ({ id: String(b.id), name: b.name }))
                  ].map((item) => {
                    const active = selectedBranch === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => setSelectedBranch(item.id)}
                        style={[styles.chipFilter, active && { backgroundColor: BRAND, borderColor: BRAND }]}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.chipFilterText, active && { color: '#FFF' }]}>{item.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </ScrollView>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0E5DE', gap: 8 }}>
              <Button textColor="#8A7A71" onPress={() => setFilterModalVisible(false)}>Batal</Button>
              <Button mode="contained" buttonColor={BRAND} textColor="#FFF" onPress={() => { setFilterModalVisible(false); fetchSalesReport(); }}>
                Terapkan Filter
              </Button>
            </View>
          </View>
        </Dialog>

        {/* Modal Download Laporan */}
        <Dialog visible={downloadModalVisible} onDismiss={() => setDownloadModalVisible(false)} style={styles.dialog}>
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Unduh Laporan Penjualan</Text>
            </View>

            <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
              <Text style={{ fontSize: 12, color: '#8A7A71', lineHeight: 18, marginBottom: 14 }}>
                Laporan POS akan diekspor sesuai dengan rentang tanggal dan filter aktif saat ini.
              </Text>

              <Text style={styles.dialogSectionTitle}>Pilih Format Dokumen:</Text>
              
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={[styles.periodButton, exportFormat === 'excel' && { backgroundColor: '#10B981', borderColor: '#10B981' }]}
                  onPress={() => setExportFormat('excel')}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="file-excel-outline" size={18} color={exportFormat === 'excel' ? '#FFF' : '#8A7A71'} style={{ marginBottom: 4 }} />
                  <Text style={[styles.periodButtonText, exportFormat === 'excel' && { color: '#FFF' }]}>Microsoft Excel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.periodButton, exportFormat === 'pdf' && { backgroundColor: '#EF4444', borderColor: '#EF4444' }]}
                  onPress={() => setExportFormat('pdf')}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="file-pdf-box" size={18} color={exportFormat === 'pdf' ? '#FFF' : '#8A7A71'} style={{ marginBottom: 4 }} />
                  <Text style={[styles.periodButtonText, exportFormat === 'pdf' && { color: '#FFF' }]}>Dokumen PDF</Text>
                </TouchableOpacity>
              </View>

              {downloading && (
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF0ED', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#FCDAD0' }}>
                  <ActivityIndicator size="small" color={BRAND} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: BRAND, marginLeft: 10 }}>Mengekspor laporan penjualan POS...</Text>
                </View>
              )}
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0E5DE', gap: 8 }}>
              <Button textColor="#8A7A71" disabled={downloading} onPress={() => setDownloadModalVisible(false)}>Batal</Button>
              <Button mode="contained" buttonColor={BRAND} textColor="#FFF" loading={downloading} disabled={downloading} onPress={handleDownloadReport}>
                Unduh Laporan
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
    backgroundColor: BG,
  },
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: BRAND,
    textAlign: 'center',
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  
  // Custom navigation tabs
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: '#F5EAE4',
  },
  tabBtn: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  tabBtnActive: {
    backgroundColor: '#FFF5EB',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A7A71',
  },
  tabBtnTextActive: {
    color: BRAND,
    fontWeight: '800',
  },

  listSubHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  periodButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  periodButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A7A71',
  },
  customSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    height: 42,
  },
  customSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryLabel: {
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginVertical: 4,
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 10,
    marginTop: 4,
    paddingLeft: 2,
  },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 10,
    color: '#8A7A71',
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderColor: '#F4EAE1',
    borderStyle: 'dashed',
    borderWidth: 1.5,
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5C4A41',
    marginTop: 10,
  },
  emptySubtitle: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 4,
    fontWeight: '500',
  },
  mockupCard: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 6,
    elevation: 1,
  },
  mockupCardPressable: {
    flexDirection: 'row',
    padding: 12,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mockupCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF0ED',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F4EAE1',
  },
  mockupDetails: {
    marginLeft: 10,
    flex: 1,
  },
  mockupName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#2A1C15',
  },
  mockupSku: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2,
  },
  mockupCardRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  mockupPrice: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  mockupStatusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mockupStatusText: {
    fontWeight: '800',
  },
  cardFooterDivider: {
    height: 1,
    backgroundColor: '#FDFCFB',
  },
  cardFooterRow: {
    flexDirection: 'row',
    backgroundColor: '#FDFCFB',
    paddingVertical: 6,
    paddingHorizontal: 12,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#8A7A71',
  },
  dialog: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    maxHeight: '80%',
  },
  dialogTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
    color: '#2A1C15',
  },
  dialogScroll: {
    marginVertical: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  detailLabel: {
    fontSize: 11.5,
    color: '#8A7A71',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 11.5,
    color: '#2A1C15',
    fontWeight: '700',
  },
  dialogDivider: {
    marginVertical: 10,
    backgroundColor: '#F4EAE1',
  },
  dialogSectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 6,
  },
  prodItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#FDFCFB',
  },
  prodName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2A1C15',
  },
  prodPrice: {
    fontSize: 10.5,
    color: '#8A7A71',
    marginTop: 2,
    fontWeight: '600',
  },
  prodTotal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2A1C15',
  },
  actionButtonOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  actionButtonOutlineText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A7A71',
  },
  actionButtonSolid: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    backgroundColor: BRAND,
    paddingVertical: 8,
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionButtonSolidText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  chipFilter: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FFFFFF',
  },
  chipFilterText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A7A71',
  },
  dateInputCompact: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 36,
    fontSize: 11,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center',
  },

  // Finance Card & Row Styles
  financeCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 12,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 6,
    elevation: 1,
    marginBottom: 20,
  },
  financeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FDFCFB',
  },
  financeLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2A1C15',
  },
  financeVal: {
    fontSize: 12,
    fontWeight: '900',
  },
  financeSubLabel: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '600',
    paddingLeft: 10,
  },
  financeSubVal: {
    fontSize: 11,
    color: '#2A1C15',
    fontWeight: '700',
  },
  financeNote: {
    fontSize: 9.5,
    color: '#A39081',
    lineHeight: 14,
    marginTop: 12,
    fontStyle: 'italic',
    fontWeight: '500',
  },
  receiptPaper: {
    backgroundColor: '#FFFDF6', // Warm receipt paper color
    borderWidth: 1.5,
    borderColor: '#E6E4DA',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  receiptHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  receiptStoreName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    textAlign: 'center',
  },
  receiptStoreBranch: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
    textAlign: 'center',
  },
  receiptTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: BRAND,
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    marginTop: 4,
    textAlign: 'center',
    letterSpacing: 1,
  },
  receiptDashDivider: {
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#D4D2C9',
    marginVertical: 10,
    borderRadius: 1,
  },
  receiptInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  receiptInfoText: {
    fontSize: 11,
    color: '#5C4A41',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  receiptInfoValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    marginBottom: 8,
  },
  receiptItemRow: {
    marginBottom: 8,
  },
  receiptItemMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  receiptItemName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    flex: 1,
  },
  receiptItemTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    marginLeft: 8,
  },
  receiptItemDetails: {
    fontSize: 11,
    color: '#8A7A71',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 1,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  receiptTotalLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptTotalValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptEarnedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptEarnedValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptRedeemedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptRedeemedValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
  },
  receiptFooter: {
    alignItems: 'center',
    marginTop: 12,
    gap: 4,
  },
  receiptFooterText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8A7A71',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
  receiptFooterSubtext: {
    fontSize: 9,
    color: '#A78B7A',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
  receiptBarcodeWrap: {
    alignItems: 'center',
    marginTop: 8,
  },
  receiptBarcodeText: {
    fontSize: 9,
    color: '#8A7A71',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
    letterSpacing: 2,
  },
});
