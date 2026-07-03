import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TextInput as RNTextInput, TouchableOpacity, Platform,
  StatusBar as RNStatusBar, Alert, Dimensions
} from 'react-native';
import {
  Text, Card, Title, Paragraph, Button, ActivityIndicator,
  Portal, Dialog, Divider
} from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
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
  
  // Native DatePicker States
  const [startDate, setStartDate] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d;
  });
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  // Export Action States
  const [downloadModalVisible, setDownloadModalVisible] = useState(false);
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');
  const [downloading, setDownloading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Data States
  const [transactions, setTransactions] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);

  // Chart States
  const [trendData, setTrendData] = useState<any[]>([]);
  const [paymentBreakdown, setPaymentBreakdown] = useState<any[]>([]);
  const [branchComparison, setBranchComparison] = useState<any[]>([]);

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
      let startDateStr = '';
      let endDateStr = '';
      const today = new Date();
      
      if (customDateEnabled) {
        startDateStr = startDate.toISOString().split('T')[0];
        endDateStr = endDate.toISOString().split('T')[0];
      } else {
        if (period === 'today') {
          startDateStr = today.toISOString().split('T')[0];
        } else if (period === 'week') {
          const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
          startDateStr = lastWeek.toISOString().split('T')[0];
        } else if (period === 'month') {
          const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
          startDateStr = lastMonth.toISOString().split('T')[0];
        }
      }

      // Fetch summary stats
      const summaryRes = await api.get('/admin/reports/transactions/summary', {
        params: { 
          start_date: startDateStr, 
          end_date: endDateStr || undefined,
          transaction_type: selectedTxType !== 'all' ? selectedTxType : undefined,
          branch_id: selectedBranch !== 'all' ? selectedBranch : undefined,
          payment_method: selectedPaymentMethod !== 'all' ? selectedPaymentMethod : undefined
        }
      });
      setSummary(summaryRes.data);

      // Fetch transactions
      const txRes = await api.get('/admin/reports/transactions', {
        params: { 
          start_date: startDateStr, 
          end_date: endDateStr || undefined, 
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

      // Fetch charts data in parallel
      const params = {
        start_date: startDateStr,
        end_date: endDateStr || undefined,
        branch_id: selectedBranch !== 'all' ? selectedBranch : undefined,
      };
      
      const [trendRes, paymentRes, branchComparisonRes] = await Promise.allSettled([
        api.get('/admin/reports/transactions/trend', { params }),
        api.get('/admin/reports/transactions/payment-breakdown', { params }),
        api.get('/admin/reports/transactions/branch-comparison', { params }),
      ]);

      if (trendRes.status === 'fulfilled') {
        setTrendData(trendRes.value.data || []);
      } else {
        setTrendData([]);
      }

      if (paymentRes.status === 'fulfilled') {
        setPaymentBreakdown(paymentRes.value.data || []);
      } else {
        setPaymentBreakdown([]);
      }

      if (branchComparisonRes.status === 'fulfilled') {
        setBranchComparison(branchComparisonRes.value.data || []);
      } else {
        setBranchComparison([]);
      }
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
      const fmtDate = (d: Date) => d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const periodLabel = customDateEnabled 
        ? `${fmtDate(startDate)} s/d ${fmtDate(endDate)}` 
        : period.toUpperCase();
      
      const fileExt = exportFormat === 'excel' ? 'csv' : 'pdf';
      const mimeType = exportFormat === 'excel' ? 'text/csv' : 'application/pdf';

      if (exportFormat === 'excel') {
        let fileContent = '';
        // ─── 1. TAB PENJUALAN (EXCEL/CSV) ───
        if (activeTab === 'sales') {
          if (transactions.length === 0) {
            showAlert('Data Kosong', 'Tidak ada data transaksi untuk diexport');
            setDownloading(false);
            setDownloadModalVisible(false);
            return;
          }
          fileContent = 'LAPORAN REKAP PENJUALAN POS INKASIR\n';
          fileContent += `Periode: ${periodLabel}\n`;
          fileContent += `Total Pendapatan (Omset): Rp ${formatNumber(summary?.total_revenue || 0)}\n`;
          fileContent += `Total Laba Bersih Produk: Rp ${formatNumber(summary?.total_profit || (summary?.total_revenue * 0.45))}\n`;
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
        }
        // ─── 2. TAB PURCHASE ORDER (EXCEL/CSV) ───
        else if (activeTab === 'po') {
          if (purchaseOrders.length === 0) {
            showAlert('Data Kosong', 'Tidak ada data Purchase Order untuk diexport');
            setDownloading(false);
            setDownloadModalVisible(false);
            return;
          }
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
        }
        // ─── 3. TAB LOYALTY (EXCEL/CSV) ───
        else if (activeTab === 'loyalty') {
          if (members.length === 0) {
            showAlert('Data Kosong', 'Tidak ada data member untuk diexport');
            setDownloading(false);
            setDownloadModalVisible(false);
            return;
          }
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
        }
        // ─── 4. TAB KEUANGAN (EXCEL/CSV) ───
        else if (activeTab === 'finance') {
          const grossRevenue = summary?.total_revenue || 0;
          const totalExpense = poSummary.total_po_cost || 0;
          const grossProfit = summary?.total_profit || (grossRevenue * 0.45);
          const netProfit = grossProfit - totalExpense;

          fileContent = 'LAPORAN LABA RUGI PERUSAHAAN (P&L STATEMENT)\n';
          fileContent += `Tanggal Cetak: ${new Date().toLocaleString('id-ID')}\n\n`;
          fileContent += 'Deskripsi Keuangan,Jumlah Nominal (Rupiah)\n';
          fileContent += `1. Omset Kotor Penjualan (Sales),${grossRevenue}\n`;
          fileContent += `- Harga Pokok Penjualan (HPP Dasar Produk),${grossRevenue - grossProfit}\n`;
          fileContent += `Laba Kotor Produk (Gross Profit),${grossProfit}\n`;
          fileContent += `- Biaya Pengadaan Stok (Purchase Order),-${totalExpense}\n`;
          fileContent += `ESTIMASI LABA OPERASIONAL BERSIH (NET INCOME),${netProfit}\n`;
        }

        const cleanFileName = `Laporan_${activeTab.toUpperCase()}_Master_${periodLabel.replace(/[\/\s]/g, '_')}.${fileExt}`;
        const fileUri = `${FileSystem.documentDirectory}${cleanFileName}`;
        await FileSystem.writeAsStringAsync(fileUri, fileContent, { encoding: 'utf8' });

        const isShareAvailable = await Sharing.isAvailableAsync();
        if (isShareAvailable) {
          await Sharing.shareAsync(fileUri, {
            mimeType: mimeType,
            dialogTitle: `Ekspor Laporan ${activeTab.toUpperCase()} (CSV/Excel)`
          });
          
          showAlert(
            'Ekspor Berhasil',
            `Laporan "${cleanFileName}" berhasil diekspor dan siap dibuka di Microsoft Excel.`
          );
        } else {
          showAlert('Gagal', 'Fitur berbagi berkas tidak didukung perangkat.');
        }
      } else {
        // ─── GENERATE HIGH-QUALITY PDF ───
        if (activeTab === 'sales' && transactions.length === 0) {
          showAlert('Data Kosong', 'Tidak ada data transaksi untuk diexport');
          setDownloading(false);
          setDownloadModalVisible(false);
          return;
        }
        if (activeTab === 'po' && purchaseOrders.length === 0) {
          showAlert('Data Kosong', 'Tidak ada data Purchase Order untuk diexport');
          setDownloading(false);
          setDownloadModalVisible(false);
          return;
        }
        if (activeTab === 'loyalty' && members.length === 0) {
          showAlert('Data Kosong', 'Tidak ada data member untuk diexport');
          setDownloading(false);
          setDownloadModalVisible(false);
          return;
        }

        let htmlContent = `
<html>
<head>
<meta charset="utf-8">
<title>Laporan POS Inkasir</title>
<style>
  body {
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
    color: #2A1C15;
    margin: 0;
    padding: 30px;
    background-color: #FFFFFF;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 3px solid #f06209;
    padding-bottom: 20px;
    margin-bottom: 30px;
  }
  .header-logo {
    font-size: 24px;
    font-weight: 800;
    color: #f06209;
  }
  .header-title {
    text-align: right;
  }
  .header-title h1 {
    font-size: 20px;
    margin: 0;
    color: #2A1C15;
    font-weight: 800;
  }
  .header-title p {
    font-size: 11px;
    color: #8A7A71;
    margin: 4px 0 0 0;
  }
  .metrics-grid {
    display: flex;
    gap: 15px;
    margin-bottom: 30px;
  }
  .metric-card {
    flex: 1;
    background: #FFFDFC;
    border-radius: 8px;
    padding: 14px;
    border: 1.2px solid #F4EAE1;
  }
  .metric-label {
    font-size: 9px;
    font-weight: 800;
    color: #8A7A71;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 6px;
  }
  .metric-value {
    font-size: 16px;
    font-weight: 850;
    color: #f06209;
  }
  .metric-sub {
    font-size: 9px;
    color: #A39081;
    margin-top: 4px;
  }
  .card-revenue { border-left: 4px solid #f06209; }
  .card-profit { border-left: 4px solid #10B981; }
  .card-transactions { border-left: 4px solid #3B82F6; }
  .card-aov { border-left: 4px solid #722ED1; }
  .card-po { border-left: 4px solid #EA580C; }
  .card-members { border-left: 4px solid #8B5CF6; }
  
  .table-section h2 {
    font-size: 14px;
    font-weight: 800;
    margin-bottom: 12px;
    color: #2A1C15;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background: #FFFFFF;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid #F4EAE1;
  }
  th {
    background-color: #2A1C15;
    color: #FFFFFF;
    text-align: left;
    padding: 10px 14px;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
  }
  td {
    padding: 10px 14px;
    border-bottom: 1px solid #F4EAE1;
    font-size: 10px;
    color: #5C4A41;
  }
  tr:last-child td {
    border-bottom: none;
  }
  tr:nth-child(even) {
    background-color: #FDFCFB;
  }
  .badge {
    padding: 3px 6px;
    border-radius: 4px;
    font-size: 8px;
    font-weight: 800;
    text-transform: uppercase;
    display: inline-block;
  }
  .badge-sales { background-color: #FFEAE6; color: #f06209; }
  .badge-ppob { background-color: #F3E8FF; color: #722ED1; }
  .badge-received { background-color: #D1FAE5; color: #065F46; }
  .badge-ordered { background-color: #DBEAFE; color: #1E40AF; }
  .badge-draft { background-color: #FEF3C7; color: #92400E; }
  .badge-active { background-color: #D1FAE5; color: #065F46; }
  .badge-inactive { background-color: #F3F4F6; color: #374151; }

  /* Financial Statement Styling */
  .statement-box {
    border: 1px solid #F4EAE1;
    border-radius: 8px;
    background: #FFFFFF;
    overflow: hidden;
  }
  .statement-row {
    display: flex;
    justify-content: space-between;
    padding: 12px 16px;
    font-size: 12px;
    border-bottom: 1px solid #F4EAE1;
  }
  .statement-row.header-row {
    font-weight: 800;
    color: #f06209;
    background-color: #FFF5F3;
    border-bottom: 2px solid #FCDAD0;
  }
  .statement-row.total-row {
    font-weight: 900;
    font-size: 14px;
    color: #10B981;
    background-color: #ECFDF5;
    border-top: 2px solid #A7F3D0;
    border-bottom: none;
  }
  .footer {
    margin-top: 50px;
    text-align: center;
    font-size: 9px;
    color: #A39081;
    border-top: 1px solid #F4EAE1;
    padding-top: 15px;
  }
</style>
</head>
<body>
  <div class="header">
    <div class="header-logo">InKasir</div>
    <div class="header-title">
      <h1>Laporan Resmi ${activeTab === 'sales' ? 'Penjualan POS' : activeTab === 'po' ? 'Purchase Order (PO)' : activeTab === 'loyalty' ? 'Loyalty Member' : 'Laba Rugi (P&L)'}</h1>
      <p>Periode: ${periodLabel} | Dicetak: ${new Date().toLocaleString('id-ID')}</p>
    </div>
  </div>
`;

        if (activeTab === 'sales') {
          htmlContent += `
  <div class="metrics-grid">
    <div class="metric-card card-revenue">
      <div class="metric-label">Total Omset</div>
      <div class="metric-value">${formatCurrency(summary?.total_revenue || 0)}</div>
      <div class="metric-sub">Kasir + PPOB</div>
    </div>
    <div class="metric-card card-profit">
      <div class="metric-label">Laba Bersih</div>
      <div class="metric-value">${formatCurrency(summary?.total_profit || (summary?.total_revenue * 0.45))}</div>
      <div class="metric-sub">Keuntungan Bersih</div>
    </div>
    <div class="metric-card card-transactions">
      <div class="metric-label">Transaksi</div>
      <div class="metric-value">${transactions.length} Nota</div>
      <div class="metric-sub">Total Berhasil</div>
    </div>
    <div class="metric-card card-aov">
      <div class="metric-label">Rata-Rata/Nota</div>
      <div class="metric-value">${formatCurrency((summary?.average_order_value) || ((summary?.total_revenue || 0) / Math.max(transactions.length, 1)))}</div>
      <div class="metric-sub">Average Order Value</div>
    </div>
  </div>

  <div class="table-section">
    <h2>Daftar Riwayat Transaksi</h2>
    <table>
      <thead>
        <tr>
          <th>Kode Nota</th>
          <th>Jenis</th>
          <th>Tanggal</th>
          <th>Outlet</th>
          <th>Kasir</th>
          <th>Member</th>
          <th>Metode</th>
          <th style="text-align: right;">Total</th>
          <th style="text-align: right;">Laba</th>
        </tr>
      </thead>
      <tbody>
`;
          transactions.forEach(tx => {
            const isPpob = tx.type === 'ppob';
            htmlContent += `
        <tr>
          <td style="font-weight: 700; color: #f06209;">${tx.transaction_code}</td>
          <td><span class="badge ${isPpob ? 'badge-ppob' : 'badge-sales'}">${isPpob ? 'PPOB' : 'KASIR'}</span></td>
          <td>${formatDate(tx.created_at)}</td>
          <td>${tx.branch?.name || 'Cabang Utama'}</td>
          <td>${tx.cashier?.name || '-'}</td>
          <td>${tx.member?.name || '-'}</td>
          <td>${getPaymentLabel(tx.payments?.[0]?.method || 'cash')}</td>
          <td style="text-align: right; font-weight: 700;">${formatCurrency(tx.total)}</td>
          <td style="text-align: right; color: #10B981; font-weight: 700;">${formatCurrency(tx.profit || (tx.total * 0.45))}</td>
        </tr>
`;
          });
          htmlContent += `
      </tbody>
    </table>
  </div>
`;
        } else if (activeTab === 'po') {
          htmlContent += `
  <div class="metrics-grid">
    <div class="metric-card card-po">
      <div class="metric-label">Total Belanja PO</div>
      <div class="metric-value">${formatCurrency(poSummary.total_po_cost)}</div>
      <div class="metric-sub">Pengadaan Barang (Modal)</div>
    </div>
    <div class="metric-card card-transactions">
      <div class="metric-label">Total Pengajuan</div>
      <div class="metric-value">${poSummary.total_po_count} Surat PO</div>
      <div class="metric-sub">Total PO Diajukan</div>
    </div>
    <div class="metric-card card-profit">
      <div class="metric-label">PO Diterima</div>
      <div class="metric-value">${poSummary.po_received_count} PO</div>
      <div class="metric-sub">Selesai/Masuk Gudang</div>
    </div>
  </div>

  <div class="table-section">
    <h2>Daftar Purchase Orders</h2>
    <table>
      <thead>
        <tr>
          <th>Nomor PO</th>
          <th>Tanggal Order</th>
          <th>Cabang Penerima</th>
          <th>Supplier</th>
          <th>Status</th>
          <th style="text-align: right;">Total Belanja</th>
        </tr>
      </thead>
      <tbody>
`;
          purchaseOrders.forEach(po => {
            const status = po.status || 'draft';
            const statusClass = status === 'received' ? 'badge-received' : status === 'ordered' ? 'badge-ordered' : 'badge-draft';
            htmlContent += `
        <tr>
          <td style="font-weight: 700; color: #EA580C;">${po.po_number}</td>
          <td>${formatDate(po.order_date).split(',')[0]}</td>
          <td>${po.branch?.name || 'Gudang Pusat'}</td>
          <td>${po.supplier?.name || '-'}</td>
          <td><span class="badge ${statusClass}">${status.toUpperCase()}</span></td>
          <td style="text-align: right; font-weight: 700;">${formatCurrency(po.total)}</td>
        </tr>
`;
          });
          htmlContent += `
      </tbody>
    </table>
  </div>
`;
        } else if (activeTab === 'loyalty') {
          htmlContent += `
  <div class="metrics-grid">
    <div class="metric-card card-members">
      <div class="metric-label">Total Member</div>
      <div class="metric-value">${loyaltySummary.total_members} Pelanggan</div>
      <div class="metric-sub">Database Terdaftar</div>
    </div>
    <div class="metric-card card-aov">
      <div class="metric-label">Poin Beredar</div>
      <div class="metric-value">${formatNumber(loyaltySummary.total_points_circulating)} Pts</div>
      <div class="metric-sub">Total Akumulasi</div>
    </div>
    <div class="metric-card card-profit">
      <div class="metric-label">Top Member</div>
      <div class="metric-value">${loyaltySummary.top_member_name}</div>
      <div class="metric-sub">Skor: ${formatNumber(loyaltySummary.top_member_points)} Pts</div>
    </div>
  </div>

  <div class="table-section">
    <h2>Database Loyalty Member</h2>
    <table>
      <thead>
        <tr>
          <th>Nama Pelanggan</th>
          <th>No WhatsApp</th>
          <th>Email</th>
          <th>Loyalty Poin</th>
          <th>Status Akun</th>
        </tr>
      </thead>
      <tbody>
`;
          members.forEach(m => {
            const status = m.status || 'active';
            const statusClass = status === 'active' ? 'badge-active' : 'badge-inactive';
            htmlContent += `
        <tr>
          <td style="font-weight: 700;">${m.name}</td>
          <td>${m.phone || '-'}</td>
          <td>${m.email || '-'}</td>
          <td style="font-weight: 800; color: #722ED1;">${formatNumber(m.total_points || 0)} Pts</td>
          <td><span class="badge ${statusClass}">${status === 'active' ? 'Aktif' : 'Nonaktif'}</span></td>
        </tr>
`;
          });
          htmlContent += `
      </tbody>
    </table>
  </div>
`;
        } else if (activeTab === 'finance') {
          const grossRevenue = summary?.total_revenue || 0;
          const totalExpense = poSummary.total_po_cost || 0;
          const grossProfit = summary?.total_profit || (grossRevenue * 0.45);
          const netProfit = grossProfit - totalExpense;
          htmlContent += `
  <div class="table-section">
    <h2>Laporan Laba Rugi Perusahaan</h2>
    <div class="statement-box">
      <div class="statement-row header-row">
        <span>Kategori Akuntansi</span>
        <span>Jumlah Nominal (IDR)</span>
      </div>
      <div class="statement-row">
        <span>Omset Kotor Penjualan (Sales Revenue)</span>
        <span style="font-weight: 700;">${formatCurrency(grossRevenue)}</span>
      </div>
      <div class="statement-row">
        <span>Harga Pokok Penjualan (HPP Modal Produk)</span>
        <span style="color: #EF4444;">-${formatCurrency(grossRevenue - grossProfit)}</span>
      </div>
      <div class="statement-row" style="font-weight: 700; border-top: 1.5px solid #F4EAE1;">
        <span>LABA KOTOR PRODUK (Gross Profit)</span>
        <span style="color: #10B981;">${formatCurrency(grossProfit)}</span>
      </div>
      <div class="statement-row">
        <span>Biaya Pengadaan Barang & Logistik (Purchase Orders)</span>
        <span style="color: #EF4444;">-${formatCurrency(totalExpense)}</span>
      </div>
      <div class="statement-row total-row">
        <span>ESTIMASI OPERASIONAL BERSIH (Net Operating Income)</span>
        <span>${formatCurrency(netProfit)}</span>
      </div>
    </div>
  </div>
`;
        }

        htmlContent += `
  <div class="footer">
    Dokumen ini digenerate secara otomatis oleh POS InKasir. Segala bentuk kecurangan atau manipulasi data adalah pelanggaran hukum.
  </div>
</body>
</html>
`;

        // Generate PDF using expo-print
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        
        // Share PDF
        const isShareAvailable = await Sharing.isAvailableAsync();
        if (isShareAvailable) {
          const cleanFileName = `Laporan_${activeTab.toUpperCase()}_Master_${periodLabel.replace(/[\/\s]/g, '_')}.pdf`;
          const fileUri = `${FileSystem.documentDirectory}${cleanFileName}`;
          
          // Copy printed file to doc directory with proper name
          await FileSystem.copyAsync({ from: uri, to: fileUri });

          await Sharing.shareAsync(fileUri, {
            mimeType: mimeType,
            dialogTitle: `Ekspor Laporan ${activeTab.toUpperCase()} (PDF)`
          });
          
          showAlert(
            'Ekspor Berhasil',
            `Dokumen PDF laporan "${cleanFileName}" berhasil digenerate dan siap diunduh.`
          );
        } else {
          showAlert('Gagal', 'Fitur berbagi berkas tidak didukung perangkat.');
        }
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
                  {/* Row 1: Revenue & Profit */}
                  <View style={styles.summaryGrid}>
                    <View style={[styles.summaryCard, { backgroundColor: '#FEF0ED', borderColor: '#FCDAD0', borderWidth: 1 }]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(240,98,9,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="wallet" size={20} color={BRAND} />
                      </View>
                      <Text style={[styles.summaryLabel, { color: '#8A7A71' }]}>TOTAL OMSET</Text>
                      <Text style={[styles.summaryValue, { color: BRAND, fontSize: 12 }]}>{formatCurrency(summary.total_revenue)}</Text>
                      <Text style={{ fontSize: 9, color: '#A39081', marginTop: 2, fontWeight: '600' }}>Kasir + PPOB</Text>
                    </View>

                    <View style={[styles.summaryCard, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', borderWidth: 1 }]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(16,185,129,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="trending-up" size={20} color="#10B981" />
                      </View>
                      <Text style={[styles.summaryLabel, { color: '#065F46' }]}>NET PROFIT</Text>
                      <Text style={[styles.summaryValue, { color: '#10B981', fontSize: 12 }]}>{formatCurrency(summary.total_profit || (summary.total_revenue * 0.45))}</Text>
                      <Text style={{ fontSize: 9, color: '#6EE7B7', marginTop: 2, fontWeight: '600' }}>Laba Bersih Produk</Text>
                    </View>
                  </View>

                  {/* Row 2: Transaksi & AOV */}
                  <View style={styles.summaryGrid}>
                    <View style={[styles.summaryCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1 }]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(59,130,246,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="clipboard-text-clock" size={20} color="#3B82F6" />
                      </View>
                      <Text style={[styles.summaryLabel, { color: '#1E3A8A' }]}>TRANSAKSI</Text>
                      <Text style={[styles.summaryValue, { color: '#3B82F6', fontSize: 12 }]}>{summary.total_transactions || transactions.length} Nota</Text>
                      <Text style={{ fontSize: 9, color: '#93C5FD', marginTop: 2, fontWeight: '600' }}>Total dalam Periode</Text>
                    </View>

                    <View style={[styles.summaryCard, { backgroundColor: '#F3E8FF', borderColor: '#E9D5FF', borderWidth: 1 }]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(114,46,209,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="chart-bar" size={20} color="#722ED1" />
                      </View>
                      <Text style={[styles.summaryLabel, { color: '#6B21A8' }]}>RATA-RATA/NOTA</Text>
                      <Text style={[styles.summaryValue, { color: '#722ED1', fontSize: 12 }]}>
                        {formatCurrency(
                          (summary.average_order_value) || 
                          ((summary.total_revenue || 0) / Math.max(summary.total_transactions || transactions.length, 1))
                        )}
                      </Text>
                      <Text style={{ fontSize: 9, color: '#C4B5FD', marginTop: 2, fontWeight: '600' }}>Avg Order Value</Text>
                    </View>
                  </View>

                  {/* Row 3: PPOB & Items Sold */}
                  <View style={styles.summaryGrid}>
                    <View style={[styles.summaryCard, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA', borderWidth: 1 }]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(234,88,12,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="cellphone" size={20} color="#EA580C" />
                      </View>
                      <Text style={[styles.summaryLabel, { color: '#C2410C' }]}>OMSET PPOB</Text>
                      <Text style={[styles.summaryValue, { color: '#EA580C', fontSize: 12 }]}>{formatCurrency(summary.total_ppob_revenue || 0)}</Text>
                      <Text style={{ fontSize: 9, color: '#FDB579', marginTop: 2, fontWeight: '600' }}>{summary.total_ppob_transactions || 0} Transaksi</Text>
                    </View>

                    <View style={[styles.summaryCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0', borderWidth: 1 }]}>
                      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(22,163,74,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                        <MaterialCommunityIcons name="package-variant-closed" size={20} color="#16A34A" />
                      </View>
                      <Text style={[styles.summaryLabel, { color: '#14532D' }]}>ITEM TERJUAL</Text>
                      <Text style={[styles.summaryValue, { color: '#16A34A', fontSize: 12 }]}>{formatNumber(summary.total_items_sold || 0)}</Text>
                      <Text style={{ fontSize: 9, color: '#86EFAC', marginTop: 2, fontWeight: '600' }}>Total Produk</Text>
                    </View>
                  </View>
                </>
              )}

              {/* ─── GRAPHICAL CHARTS DASHBOARD ─── */}
              {trendData.length > 0 && (
                <Card style={{ marginBottom: 16, backgroundColor: '#FFF', borderRadius: 12, padding: 12, elevation: 1, borderWidth: 1, borderColor: '#F4EAE1' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    <MaterialCommunityIcons name="chart-bell-curve-cumulative" size={18} color={BRAND} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>Tren Penjualan & Laba</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <LineChart
                      data={{
                        labels: trendData.map((d: any) => {
                          const dateObj = new Date(d.date);
                          return dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                        }),
                        datasets: [
                          {
                            data: trendData.map((d: any) => Number(d.revenue || 0)),
                            color: (opacity = 1) => `rgba(240, 98, 9, ${opacity})`,
                            strokeWidth: 2
                          },
                          {
                            data: trendData.map((d: any) => Number(d.profit || 0)),
                            color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
                            strokeWidth: 2
                          }
                        ],
                        legend: ['Omset', 'Laba Bersih']
                      }}
                      width={Math.max(Dimensions.get('window').width - 56, trendData.length * 60)}
                      height={180}
                      chartConfig={{
                        backgroundGradientFrom: '#FFF',
                        backgroundGradientTo: '#FFF',
                        decimalPlaces: 0,
                        color: (opacity = 1) => `rgba(240, 98, 9, ${opacity})`,
                        labelColor: (opacity = 1) => `rgba(138, 122, 113, ${opacity})`,
                        style: {
                          borderRadius: 8
                        },
                        propsForDots: {
                          r: '3.5',
                          strokeWidth: '1.5',
                          stroke: '#f06209'
                        }
                      }}
                      bezier
                      style={{
                        marginVertical: 4,
                        borderRadius: 8
                      }}
                    />
                  </ScrollView>
                </Card>
              )}

              {paymentBreakdown.length > 0 && (
                <Card style={{ marginBottom: 16, backgroundColor: '#FFF', borderRadius: 12, padding: 12, elevation: 1, borderWidth: 1, borderColor: '#F4EAE1' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    <MaterialCommunityIcons name="chart-pie" size={18} color={BRAND} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>Metode Pembayaran</Text>
                  </View>
                  <PieChart
                    data={paymentBreakdown.map((item: any, idx: number) => {
                      const colors = ['#f06209', '#10B981', '#3B82F6', '#722ED1', '#EC4899'];
                      return {
                        name: getPaymentLabel(item.payment_method || item.method || 'Lainnya'),
                        population: Number(item.total_amount || 0),
                        color: colors[idx % colors.length],
                        legendFontColor: '#5C4A41',
                        legendFontSize: 10
                      };
                    })}
                    width={Dimensions.get('window').width - 56}
                    height={120}
                    chartConfig={{
                      color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`
                    }}
                    accessor="population"
                    backgroundColor="transparent"
                    paddingLeft="10"
                    absolute
                  />
                </Card>
              )}

              {branchComparison.length > 1 && (
                <Card style={{ marginBottom: 16, backgroundColor: '#FFF', borderRadius: 12, padding: 12, elevation: 1, borderWidth: 1, borderColor: '#F4EAE1' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    <MaterialCommunityIcons name="store-outline" size={18} color={BRAND} />
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>Performa Omset Cabang</Text>
                  </View>
                  <BarChart
                    data={{
                      labels: branchComparison.map((b: any) => b.branch_name ? b.branch_name.substring(0, 6) : 'Outlet'),
                      datasets: [
                        {
                          data: branchComparison.map((b: any) => Number(b.revenue || 0) / 1000)
                        }
                      ]
                    }}
                    width={Dimensions.get('window').width - 56}
                    height={180}
                    yAxisLabel="Rp "
                    yAxisSuffix="k"
                    chartConfig={{
                      backgroundGradientFrom: '#FFF',
                      backgroundGradientTo: '#FFF',
                      decimalPlaces: 0,
                      color: (opacity = 1) => `rgba(240, 98, 9, ${opacity})`,
                      labelColor: (opacity = 1) => `rgba(138, 122, 113, ${opacity})`,
                      style: {
                        borderRadius: 8
                      }
                    }}
                    style={{
                      marginVertical: 4,
                      borderRadius: 8
                    }}
                  />
                </Card>
              )}

              <Text style={styles.sectionTitle}>Riwayat Transaksi</Text>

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
                transactions.map((item) => {
                  const isPpob = item.type === 'ppob';
                  const payMethod = item.payments?.[0]?.method || 'cash';
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.mockupCard, { borderLeftWidth: 3, borderLeftColor: isPpob ? '#722ED1' : BRAND }]}
                      onPress={() => setSelectedTx(item)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.mockupCardPressable}>
                        <View style={[styles.iconCircle, { backgroundColor: isPpob ? '#F3E8FF' : '#FEF0ED' }]}>
                          <MaterialCommunityIcons
                            name={isPpob ? 'cellphone' : 'receipt-text-outline'}
                            size={20}
                            color={isPpob ? '#722ED1' : BRAND}
                          />
                        </View>
                        <View style={styles.mockupDetails}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={styles.mockupName}>{item.transaction_code}</Text>
                            <View style={{ backgroundColor: isPpob ? '#F3E8FF' : '#FEF0ED', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              <Text style={{ fontSize: 8, fontWeight: '900', color: isPpob ? '#722ED1' : BRAND, textTransform: 'uppercase' }}>
                                {isPpob ? 'PPOB' : 'KASIR'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.mockupSku}>{formatDate(item.created_at)}</Text>
                          {item.cashier?.name && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 }}>
                              <MaterialCommunityIcons name="account-outline" size={10} color="#A39081" />
                              <Text style={{ fontSize: 9, color: '#A39081', fontWeight: '600' }}>{item.cashier.name}</Text>
                            </View>
                          )}
                        </View>

                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={[styles.mockupPrice, { color: BRAND }]}>{formatCurrency(item.total)}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4, backgroundColor: '#F0E5DE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                            <MaterialCommunityIcons name="credit-card-outline" size={10} color={BRAND} />
                            <Text style={{ fontSize: 8, fontWeight: '800', color: BRAND }}>{getPaymentLabel(payMethod)}</Text>
                          </View>
                          {item.profit != null && (
                            <Text style={{ fontSize: 9, color: '#10B981', fontWeight: '700', marginTop: 3 }}>
                              Laba: {formatCurrency(item.profit)}
                            </Text>
                          )}
                        </View>
                      </View>

                      <View style={[styles.cardFooterDivider, { backgroundColor: '#FAF5F1' }]} />

                      <View style={[styles.cardFooterRow, { paddingVertical: 5 }]}>
                        <View style={styles.footerBadge}>
                          <MaterialCommunityIcons name="storefront-outline" size={11} color="#8A7A71" />
                          <Text style={styles.footerBadgeText}> {item.branch?.name || 'Cabang Utama'}</Text>
                        </View>
                        {item.member?.name && (
                          <View style={styles.footerBadge}>
                            <MaterialCommunityIcons name="account-heart-outline" size={11} color="#D97706" />
                            <Text style={[styles.footerBadgeText, { color: '#D97706' }]}> {item.member.name}</Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })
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
          {activeTab === 'loyalty' && (() => {
            const activeMembers = members.filter((m: any) => m.status === 'active' || !m.status).length;
            const highValueMembers = members.filter((m: any) => parseInt(m.total_points || 0) >= 500).length;
            const avgPoints = members.length > 0 
              ? Math.round(loyaltySummary.total_points_circulating / members.length) 
              : 0;

            return (
              <>
                {/* Loyalty summary */}
                <View style={styles.summaryGrid}>
                  <View style={[styles.summaryCard, { backgroundColor: '#F3E8FF', borderColor: '#E9D5FF', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(114,46,209,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="gift-outline" size={18} color="#722ED1" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#6B21A8' }]}>POIN BEREDAR</Text>
                    <Text style={[styles.summaryValue, { color: '#722ED1', fontSize: 12 }]}>{formatNumber(loyaltySummary.total_points_circulating)}</Text>
                    <Text style={{ fontSize: 9, color: '#C4B5FD', marginTop: 2, fontWeight: '600' }}>Total Poin Aktif</Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(59,130,246,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="account-group-outline" size={18} color="#3B82F6" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#1E3A8A' }]}>TOTAL MEMBER</Text>
                    <Text style={[styles.summaryValue, { color: '#3B82F6', fontSize: 12 }]}>{loyaltySummary.total_members} Orang</Text>
                    <Text style={{ fontSize: 9, color: '#93C5FD', marginTop: 2, fontWeight: '600' }}>{activeMembers} Aktif</Text>
                  </View>
                </View>

                <View style={styles.summaryGrid}>
                  <View style={[styles.summaryCard, { backgroundColor: '#FDF2F8', borderColor: '#FBCFE8', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(219,39,119,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="star-face" size={18} color="#DB2777" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#9D174D' }]}>LOYALIS TERATAS</Text>
                    <Text style={[styles.summaryValue, { color: '#DB2777', fontSize: 9 }]} numberOfLines={1}>
                      {loyaltySummary.top_member_name}
                    </Text>
                    <Text style={{ fontSize: 9, color: '#F9A8D4', marginTop: 2, fontWeight: '600' }}>{formatNumber(loyaltySummary.top_member_points)} Pts</Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: '#FEFCE8', borderColor: '#FEF08A', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(202,138,4,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="trophy-outline" size={18} color="#CA8A04" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#854D0E' }]}>MEMBER VIP</Text>
                    <Text style={[styles.summaryValue, { color: '#CA8A04', fontSize: 12 }]}>{highValueMembers} Orang</Text>
                    <Text style={{ fontSize: 9, color: '#FDE047', marginTop: 2, fontWeight: '600' }}>Poin lebih 500</Text>
                  </View>
                </View>

                {/* Rata-rata Poin Info */}
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.2, borderColor: '#F4EAE1', padding: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3E8FF', justifyContent: 'center', alignItems: 'center' }}>
                    <MaterialCommunityIcons name="chart-donut" size={22} color="#722ED1" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: '900', color: '#2A1C15' }}>Rata-rata Poin per Member</Text>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#722ED1', marginTop: 2 }}>{formatNumber(avgPoints)} Pts</Text>
                    <Text style={{ fontSize: 9, color: '#A39081', marginTop: 1, fontWeight: '600' }}>Berdasarkan {loyaltySummary.total_members} member terdaftar</Text>
                  </View>
                  <MaterialCommunityIcons name="information-outline" size={18} color="#E9D5FF" />
                </View>

                <Text style={styles.sectionTitle}>Daftar Member & Poin Loyalty</Text>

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
                  members.map((mem: any) => {
                    const pts = parseInt(mem.total_points || 0);
                    const tier = pts >= 1000 ? 'PLATINUM' : pts >= 500 ? 'GOLD' : pts >= 100 ? 'SILVER' : 'BRONZE';
                    const tierColor = tier === 'PLATINUM' ? '#6366F1' : tier === 'GOLD' ? '#CA8A04' : tier === 'SILVER' ? '#64748B' : '#CD7C2E';
                    const tierBg = tier === 'PLATINUM' ? '#EEF2FF' : tier === 'GOLD' ? '#FEFCE8' : tier === 'SILVER' ? '#F8FAFC' : '#FFF7ED';
                    return (
                      <View key={mem.id} style={[styles.mockupCard, { borderLeftWidth: 3, borderLeftColor: tierColor }]}>
                        <View style={styles.mockupCardPressable}>
                          <View style={[styles.iconCircle, { backgroundColor: '#F3E8FF' }]}>
                            <MaterialCommunityIcons name="account-heart-outline" size={20} color="#722ED1" />
                          </View>
                          <View style={styles.mockupDetails}>
                            <Text style={styles.mockupName}>{mem.name}</Text>
                            <Text style={styles.mockupSku}>{mem.phone || 'Tanpa WhatsApp'}</Text>
                            {mem.email && (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 }}>
                                <MaterialCommunityIcons name="email-outline" size={10} color="#A39081" />
                                <Text style={{ fontSize: 9, color: '#A39081', fontWeight: '600' }}>{mem.email}</Text>
                              </View>
                            )}
                          </View>

                          <View style={{ alignItems: 'flex-end', gap: 4 }}>
                            <Text style={{ fontSize: 14, fontWeight: '900', color: '#722ED1' }}>
                              {formatNumber(pts)} Pts
                            </Text>
                            <View style={{ backgroundColor: tierBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: tierColor + '44' }}>
                              <Text style={{ fontSize: 8, fontWeight: '900', color: tierColor }}>{tier}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </>
            );
          })()}


          {/* ─── TAB 4: KEUANGAN & LABA RUGI (P&L) ─── */}
          {activeTab === 'finance' && (() => {
            const grossRevenue = summary?.total_revenue || 0;
            const totalExpense = poSummary.total_po_cost || 0;
            const grossProfit = summary?.total_profit || (grossRevenue * 0.45);
            const netProfit = grossProfit - totalExpense;
            const marginPct = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 100) : 0;
            const profitProgress = grossRevenue > 0 ? Math.min(grossProfit / grossRevenue, 1) : 0;
            const hpp = grossRevenue - grossProfit;

            return (
              <>
                {/* Summary Cards */}
                <View style={styles.summaryGrid}>
                  <View style={[styles.summaryCard, { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="cash-register" size={18} color="#1E293B" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#64748B' }]}>KAS MASUK</Text>
                    <Text style={[styles.summaryValue, { color: '#1E293B', fontSize: 11 }]}>{formatCurrency(grossRevenue)}</Text>
                    <Text style={{ fontSize: 9, color: '#94A3B8', marginTop: 2, fontWeight: '600' }}>Total Omset</Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#FEE2E2', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="cash-refund" size={18} color="#EF4444" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#991B1B' }]}>KAS KELUAR</Text>
                    <Text style={[styles.summaryValue, { color: '#EF4444', fontSize: 11 }]}>{formatCurrency(totalExpense)}</Text>
                    <Text style={{ fontSize: 9, color: '#FCA5A5', marginTop: 2, fontWeight: '600' }}>Biaya PO Stok</Text>
                  </View>
                </View>

                <View style={styles.summaryGrid}>
                  <View style={[styles.summaryCard, { backgroundColor: netProfit >= 0 ? '#ECFDF5' : '#FEF2F2', borderColor: netProfit >= 0 ? '#A7F3D0' : '#FEE2E2', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: netProfit >= 0 ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="finance" size={18} color={netProfit >= 0 ? '#10B981' : '#EF4444'} />
                    </View>
                    <Text style={[styles.summaryLabel, { color: netProfit >= 0 ? '#065F46' : '#991B1B' }]}>LABA BERSIH</Text>
                    <Text style={[styles.summaryValue, { color: netProfit >= 0 ? '#10B981' : '#EF4444', fontSize: 11 }]}>{formatCurrency(netProfit)}</Text>
                    <Text style={{ fontSize: 9, color: netProfit >= 0 ? '#6EE7B7' : '#FCA5A5', marginTop: 2, fontWeight: '600' }}>Net Operasional</Text>
                  </View>

                  <View style={[styles.summaryCard, { backgroundColor: marginPct >= 20 ? '#F0FDF4' : marginPct >= 0 ? '#FFF7ED' : '#FEF2F2', borderColor: marginPct >= 20 ? '#BBF7D0' : marginPct >= 0 ? '#FED7AA' : '#FEE2E2', borderWidth: 1 }]}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(99,102,241,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: 6 }}>
                      <MaterialCommunityIcons name="percent" size={18} color="#6366F1" />
                    </View>
                    <Text style={[styles.summaryLabel, { color: '#3730A3' }]}>MARGIN</Text>
                    <Text style={[styles.summaryValue, { color: marginPct >= 20 ? '#16A34A' : marginPct >= 0 ? '#EA580C' : '#EF4444', fontSize: 11 }]}>{marginPct}%</Text>
                    <Text style={{ fontSize: 9, color: '#A5B4FC', marginTop: 2, fontWeight: '600' }}>Dari Total Omset</Text>
                  </View>
                </View>

                {/* Visual Profit Progress */}
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1.2, borderColor: '#F4EAE1', padding: 16, marginBottom: 14 }}>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#2A1C15', marginBottom: 10 }}>Perbandingan Laba vs Pendapatan</Text>
                  
                  {/* Gross Profit Bar */}
                  <View style={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#10B981' }}>Laba Kotor</Text>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#10B981' }}>{formatCurrency(grossProfit)}</Text>
                    </View>
                    <View style={{ height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                      <View style={{ height: 8, width: `${Math.round(profitProgress * 100)}%`, backgroundColor: '#10B981', borderRadius: 4 }} />
                    </View>
                    <Text style={{ fontSize: 9, color: '#94A3B8', marginTop: 3, fontWeight: '600' }}>{Math.round(profitProgress * 100)}% dari total omset</Text>
                  </View>

                  {/* HPP Bar */}
                  <View style={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748B' }}>Harga Pokok (HPP)</Text>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#64748B' }}>{formatCurrency(hpp)}</Text>
                    </View>
                    <View style={{ height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                      <View style={{ height: 8, width: `${grossRevenue > 0 ? Math.round((hpp / grossRevenue) * 100) : 0}%`, backgroundColor: '#94A3B8', borderRadius: 4 }} />
                    </View>
                  </View>

                  {/* PO Expense Bar */}
                  {totalExpense > 0 && (
                    <View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#EF4444' }}>Biaya PO Stok</Text>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#EF4444' }}>{formatCurrency(totalExpense)}</Text>
                      </View>
                      <View style={{ height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' }}>
                        <View style={{ height: 8, width: `${grossRevenue > 0 ? Math.min(Math.round((totalExpense / grossRevenue) * 100), 100) : 0}%`, backgroundColor: '#EF4444', borderRadius: 4 }} />
                      </View>
                    </View>
                  )}
                </View>

                <Text style={styles.sectionTitle}>Laporan Laba Rugi (P&L Statement)</Text>
                
                <Card style={styles.financeCard}>
                  <Card.Content>
                    {/* Pendapatan */}
                    <View style={{ backgroundColor: '#F8FAFC', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>Pendapatan</Text>
                      <View style={styles.financeRow}>
                        <Text style={styles.financeLabel}>Omset Kotor Penjualan</Text>
                        <Text style={[styles.financeVal, { color: '#10B981' }]}>{formatCurrency(grossRevenue)}</Text>
                      </View>
                      <View style={styles.financeRow}>
                        <Text style={styles.financeSubLabel}>- Harga Pokok Penjualan (HPP)</Text>
                        <Text style={styles.financeSubVal}>- {formatCurrency(hpp)}</Text>
                      </View>
                    </View>

                    <Divider style={{ marginVertical: 4, backgroundColor: '#F4EAE1' }} />

                    {/* Laba Kotor */}
                    <View style={[styles.financeRow, { backgroundColor: '#ECFDF5', padding: 10, borderRadius: 8, marginVertical: 4 }]}>
                      <View>
                        <Text style={[styles.financeLabel, { color: '#065F46' }]}>Laba Kotor (Gross Profit)</Text>
                        <Text style={{ fontSize: 9, color: '#6EE7B7', fontWeight: '600' }}>{Math.round(profitProgress * 100)}% dari omset</Text>
                      </View>
                      <Text style={[styles.financeVal, { color: '#10B981', fontSize: 14 }]}>{formatCurrency(grossProfit)}</Text>
                    </View>

                    {/* Pengeluaran */}
                    <View style={{ backgroundColor: '#FEF2F2', borderRadius: 8, padding: 10, marginTop: 4, marginBottom: 8 }}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: '#991B1B', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>Pengeluaran Operasional</Text>
                      <View style={styles.financeRow}>
                        <Text style={styles.financeSubLabel}>- Biaya Pengadaan Stok (PO)</Text>
                        <Text style={[styles.financeSubVal, { color: '#EF4444' }]}>- {formatCurrency(totalExpense)}</Text>
                      </View>
                    </View>

                    <Divider style={{ marginVertical: 6, backgroundColor: '#E6D8CE', height: 1.5 }} />

                    {/* Net Profit */}
                    <View style={[styles.financeRow, { backgroundColor: netProfit >= 0 ? '#ECFDF5' : '#FEF2F2', padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: netProfit >= 0 ? '#A7F3D0' : '#FEE2E2' }]}>
                      <View>
                        <Text style={[styles.financeLabel, { fontSize: 13, color: netProfit >= 0 ? '#065F46' : '#991B1B' }]}>ESTIMASI LABA BERSIH</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <MaterialCommunityIcons name="percent" size={10} color={netProfit >= 0 ? '#10B981' : '#EF4444'} />
                          <Text style={{ fontSize: 10, color: netProfit >= 0 ? '#10B981' : '#EF4444', fontWeight: '700' }}>Margin: {marginPct}%</Text>
                        </View>
                      </View>
                      <Text style={[styles.financeVal, { fontSize: 15, color: netProfit >= 0 ? '#10B981' : '#EF4444' }]}>
                        {formatCurrency(netProfit)}
                      </Text>
                    </View>

                    <Text style={styles.financeNote}>
                      * Laporan ini adalah estimasi. Laba bersih dihitung dari omset dikurangi HPP produk dan biaya pengadaan stok (Purchase Order). Konsultasikan dengan akuntan untuk laporan keuangan resmi.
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
            {/* Header */}
            <View style={{ paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.dialogTitle}>Filter Lengkap Laporan</Text>
              <TouchableOpacity
                onPress={() => {
                  setCustomDateEnabled(false);
                  setSelectedPaymentMethod('all');
                  setSelectedBranch('all');
                  setSelectedTxType('all');
                  const d = new Date();
                  d.setDate(d.getDate() - 7);
                  setStartDate(d);
                  setEndDate(new Date());
                }}
                style={{ backgroundColor: '#FEF0ED', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}
              >
                <Text style={{ fontSize: 10, fontWeight: '900', color: BRAND }}>Reset Semua</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420, paddingHorizontal: 20 }} showsVerticalScrollIndicator={false}>
              {/* Section: Rentang Tanggal */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                <MaterialCommunityIcons name="calendar-range" size={14} color={BRAND} />
                <Text style={styles.dialogSectionTitle}>Rentang Tanggal</Text>
              </View>
              
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                <TouchableOpacity
                  style={[styles.chipFilter, !customDateEnabled && { backgroundColor: BRAND, borderColor: BRAND }]}
                  onPress={() => setCustomDateEnabled(false)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.chipFilterText, !customDateEnabled && { color: '#FFF' }]}>Periode Cepat</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chipFilter, customDateEnabled && { backgroundColor: BRAND, borderColor: BRAND }]}
                  onPress={() => setCustomDateEnabled(true)}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="calendar-edit" size={13} color={customDateEnabled ? '#FFF' : '#8A7A71'} />
                  <Text style={[styles.chipFilterText, customDateEnabled && { color: '#FFF' }, { marginLeft: 4 }]}>Pilih Tanggal</Text>
                </TouchableOpacity>
              </View>

              {customDateEnabled ? (
                <View style={{ backgroundColor: '#FAF5F1', borderRadius: 12, padding: 14, borderWidth: 1.2, borderColor: '#E6D8CE', marginBottom: 16 }}>
                  {/* Start Date Picker */}
                  <Text style={{ fontSize: 10, fontWeight: '900', color: '#8A7A71', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Tanggal Mulai</Text>
                  <TouchableOpacity
                    onPress={() => setShowStartPicker(true)}
                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1.5, borderColor: BRAND, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12, gap: 10 }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="calendar-start" size={20} color={BRAND} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                        {startDate.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
                      </Text>
                      <Text style={{ fontSize: 9, color: '#A39081', marginTop: 1, fontWeight: '600' }}>Ketuk untuk ganti tanggal mulai</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={16} color={BRAND} />
                  </TouchableOpacity>

                  {/* End Date Picker */}
                  <Text style={{ fontSize: 10, fontWeight: '900', color: '#8A7A71', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Tanggal Akhir</Text>
                  <TouchableOpacity
                    onPress={() => setShowEndPicker(true)}
                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1.5, borderColor: '#8A7A71', paddingHorizontal: 14, paddingVertical: 12, gap: 10 }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="calendar-end" size={20} color="#64748B" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>
                        {endDate.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
                      </Text>
                      <Text style={{ fontSize: 9, color: '#A39081', marginTop: 1, fontWeight: '600' }}>Ketuk untuk ganti tanggal akhir</Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={16} color="#64748B" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                  {['today', 'week', 'month'].map((p) => {
                    const label = p === 'today' ? 'Hari Ini' : p === 'week' ? '7 Hari Terakhir' : '30 Hari Terakhir';
                    const active = period === p;
                    return (
                      <TouchableOpacity
                        key={p}
                        style={[styles.chipFilter, active && { backgroundColor: BRAND, borderColor: BRAND }]}
                        onPress={() => setPeriod(p as any)}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.chipFilterText, active && { color: '#FFF' }]}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Divider style={styles.dialogDivider} />

              {/* Section: Metode Pembayaran */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <MaterialCommunityIcons name="credit-card-outline" size={14} color={BRAND} />
                <Text style={styles.dialogSectionTitle}>Metode Pembayaran</Text>
              </View>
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

              {/* Section: Jenis Transaksi */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <MaterialCommunityIcons name="swap-horizontal" size={14} color={BRAND} />
                <Text style={styles.dialogSectionTitle}>Jenis Transaksi</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { id: 'all', label: 'Semua Transaksi' },
                    { id: 'cashier', label: 'Kasir' },
                    { id: 'ppob', label: 'PPOB' }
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

              {/* Section: Cabang / Outlet */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <MaterialCommunityIcons name="storefront-outline" size={14} color={BRAND} />
                <Text style={styles.dialogSectionTitle}>Cabang / Outlet</Text>
              </View>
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

        {/* Native DateTimePicker — rendered outside dialog so it can appear on top */}
        {showStartPicker && (
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            maximumDate={endDate}
            onChange={(_: any, date?: Date) => {
              setShowStartPicker(false);
              if (date) setStartDate(date);
            }}
          />
        )}
        {showEndPicker && (
          <DateTimePicker
            value={endDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            minimumDate={startDate}
            maximumDate={new Date()}
            onChange={(_: any, date?: Date) => {
              setShowEndPicker(false);
              if (date) setEndDate(date);
            }}
          />
        )}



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
