import React, { useState, useEffect } from 'react';
import {
  Row, Col, Card, Statistic, Table, DatePicker, Select, Input, Button, Modal, Space, Tag, Typography, theme, Divider, Empty, Spin, message, Tabs, Radio
} from 'antd';
import PosPrintReceipt from '../pos/PosPrintReceipt';
import {
  DollarOutlined,
  ShoppingCartOutlined,
  GoldOutlined,
  TeamOutlined,
  ShopOutlined,
  SearchOutlined,
  FileTextOutlined,
  FileExcelOutlined,
  PrinterOutlined,
  LineChartOutlined,
  PieChartOutlined,
  ArrowUpOutlined,
  EyeOutlined,
  CalendarOutlined,
  UserOutlined,
  CreditCardOutlined,
  InboxOutlined,
  GiftOutlined,
  TransactionOutlined,
  NodeCollapseOutlined,
  CloudDownloadOutlined,
  BulbOutlined,
  CheckCircleOutlined,
  ThunderboltOutlined
} from '@ant-design/icons';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title as ChartTitle,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import axios from 'axios';
import dayjs from 'dayjs';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  ChartTitle,
  Tooltip,
  Legend,
  Filler
);

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

export default function TransactionReport() {
  const { token } = theme.useToken();
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [employees, setEmployees] = useState([]);
  
  // ─── Active Top Level Tab ───
  const [activeMasterTab, setActiveMasterTab] = useState('sales');

  // Filters
  const [branchId, setBranchId] = useState(undefined);
  const [cashierId, setCashierId] = useState(undefined);
  const [paymentMethod, setPaymentMethod] = useState(undefined);
  const [transactionType, setTransactionType] = useState(undefined);
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState([dayjs().subtract(30, 'day'), dayjs()]);

  // Data Penjualan States
  const [summary, setSummary] = useState({
    total_revenue: 0,
    total_transactions: 0,
    total_items_sold: 0,
    average_order_value: 0,
    total_profit: 0,
  });
  const [trendData, setTrendData] = useState([]);
  const [paymentBreakdown, setPaymentBreakdown] = useState([]);
  const [branchComparison, setBranchComparison] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // Data Purchase Order (PO) States
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [loadingPO, setLoadingPO] = useState(false);
  const [poSummary, setPoSummary] = useState({
    total_po_cost: 0,
    total_po_count: 0,
    po_received_count: 0,
    po_ordered_count: 0,
    po_draft_count: 0
  });

  // Data Loyalty & Member States
  const [membersList, setMembersList] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loyaltySummary, setLoyaltySummary] = useState({
    total_members: 0,
    total_points_circulating: 0,
    top_member_name: '-',
    top_member_points: 0
  });

  // Export Modal & Format State
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportTargetTab, setExportTargetTab] = useState('sales');

  // Detail Modal State
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedTx, setSelectedTx] = useState(null);
  const [printReceiptData, setPrintReceiptData] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);

  // Data AI States
  const [aiData, setAiData] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);

  // Fetch filters & initial settings on load
  const fetchFilterOptions = async () => {
    try {
      const branchRes = await axios.get('/admin/branches', { params: { per_page: 1000 } });
      setBranches(branchRes.data.data || []);
      
      const employeeRes = await axios.get('/admin/employees', { params: { per_page: 1000 } });
      setEmployees(employeeRes.data.data || []);

      try {
        const settingsRes = await axios.get('/pos/store-settings');
        setStoreSettings(settingsRes.data);
      } catch (err) {
        console.warn('Gagal memuat setting toko:', err);
      }
    } catch (e) {
      console.error('Gagal mengambil data opsi filter', e);
    }
  };

  // Main fetch function for POS Sales Reports
  const fetchReportData = async (page = 1) => {
    setLoading(true);
    try {
      const params = {
        branch_id: branchId,
        cashier_id: cashierId,
        payment_method: paymentMethod,
        transaction_type: transactionType,
        search: search || undefined,
        start_date: dateRange ? dateRange[0].format('YYYY-MM-DDT00:00:00') : undefined,
        end_date: dateRange ? dateRange[1].format('YYYY-MM-DDT23:59:59') : undefined,
        page,
        per_page: pagination.pageSize,
      };

      const summaryRes = await axios.get('/admin/reports/transactions/summary', { params });
      setSummary(summaryRes.data);

      const trendRes = await axios.get('/admin/reports/transactions/trend', { params });
      setTrendData(trendRes.data);

      const paymentRes = await axios.get('/admin/reports/transactions/payment-breakdown', { params });
      setPaymentBreakdown(paymentRes.data);

      const branchCompRes = await axios.get('/admin/reports/transactions/branch-comparison', { params });
      setBranchComparison(branchCompRes.data);

      const tableRes = await axios.get('/admin/reports/transactions', { params });
      setTransactions(tableRes.data.data || []);
      setPagination({
        current: tableRes.data.current_page,
        pageSize: tableRes.data.per_page,
        total: tableRes.data.total,
      });
    } catch (e) {
      console.error('Gagal memuat laporan transaksi', e);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Purchase Orders (PO) for tab 2
  const fetchPurchaseOrders = async () => {
    setLoadingPO(true);
    try {
      const { data } = await axios.get('/admin/purchase-orders', { params: { per_page: 500 } });
      const orders = data.data || [];
      setPurchaseOrders(orders);

      let totalCost = 0;
      let receivedCount = 0;
      let orderedCount = 0;
      let draftCount = 0;

      orders.forEach(o => {
        totalCost += parseFloat(o.total || 0);
        if (o.status === 'received') receivedCount++;
        else if (o.status === 'ordered') orderedCount++;
        else if (o.status === 'draft') draftCount++;
      });

      setPoSummary({
        total_po_cost: totalCost,
        total_po_count: orders.length,
        po_received_count: receivedCount,
        po_ordered_count: orderedCount,
        po_draft_count: draftCount
      });
    } catch (e) {
      console.error('Gagal memuat purchase order', e);
    } finally {
      setLoadingPO(false);
    }
  };

  // Fetch Loyalty & Members points for tab 3
  const fetchMembersLoyalty = async () => {
    setLoadingMembers(true);
    try {
      const { data } = await axios.get('/admin/members', { params: { per_page: 500 } });
      const members = data.data || [];
      setMembersList(members);

      let totalPoints = 0;
      let topName = '-';
      let maxPoints = -1;

      members.forEach(m => {
        const pts = parseInt(m.total_points || 0);
        totalPoints += pts;
        if (pts > maxPoints) {
          maxPoints = pts;
          topName = m.name;
        }
      });

      setLoyaltySummary({
        total_members: members.length,
        total_points_circulating: totalPoints,
        top_member_name: topName,
        top_member_points: maxPoints > 0 ? maxPoints : 0
      });
    } catch (e) {
      console.error('Gagal memuat loyalty poin member', e);
    } finally {
      setLoadingMembers(false);
    }
  };

  const fetchAiAnalysis = async () => {
    setLoadingAI(true);
    try {
      const params = {
        branch_id: branchId,
        start_date: dateRange ? dateRange[0].format('YYYY-MM-DDT00:00:00') : undefined,
        end_date: dateRange ? dateRange[1].format('YYYY-MM-DDT23:59:59') : undefined,
      };
      const { data } = await axios.get('/admin/reports/transactions/ai-analysis', { params });
      if (data && data.status === 'success') {
        setAiData(data.data);
      }
    } catch (e) {
      console.error('Gagal memuat analisis AI', e);
    } finally {
      setLoadingAI(false);
    }
  };

  useEffect(() => {
    fetchFilterOptions();
    fetchReportData(1);
    fetchPurchaseOrders();
    fetchMembersLoyalty();
  }, []);

  useEffect(() => {
    fetchReportData(1);
    if (activeMasterTab === 'ai') {
      fetchAiAnalysis();
    }
  }, [branchId, cashierId, paymentMethod, transactionType, dateRange, activeMasterTab]);

  const handleTableChange = (pagination) => {
    fetchReportData(pagination.current);
  };

  // Helper currency formatter
  const formatIDR = (val) => {
    const num = Number(val) || 0;
    try {
      return 'Rp ' + num.toLocaleString('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      });
    } catch {
      return 'Rp ' + num.toLocaleString();
    }
  };

  const formatIDRCompact = (val) => {
    const num = Number(val) || 0;
    if (num >= 1_000_000_000) return 'Rp ' + (num / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M';
    if (num >= 1_000_000)     return 'Rp ' + (num / 1_000_000).toLocaleString('id-ID',     { maximumFractionDigits: 1 }) + ' Jt';
    return formatIDR(num);
  };

  const safeSummary = summary || {
    total_revenue: 0,
    total_transactions: 0,
    total_items_sold: 0,
    average_order_value: 0,
    total_profit: 0,
    total_ppob_revenue: 0,
    total_ppob_transactions: 0,
    total_kasbon_outstanding: 0,
    total_kasbon_repayments: 0
  };

  // ─── CHARTS CONFIGURATIONS ───
  const lineChartData = {
    labels: (trendData || []).map(d => dayjs(d.date).format('DD MMM')),
    datasets: [
      {
        label: 'Pendapatan (Omset)',
        data: (trendData || []).map(d => d.revenue),
        borderColor: token.colorPrimary,
        backgroundColor: 'rgba(24, 144, 255, 0.1)',
        fill: true,
        tension: 0.4,
        borderWidth: 3,
        pointBackgroundColor: token.colorPrimary,
      },
      {
        label: 'Keuntungan Bersih',
        data: (trendData || []).map(d => d.profit),
        borderColor: '#52c41a',
        backgroundColor: 'rgba(82, 196, 26, 0.05)',
        fill: true,
        tension: 0.4,
        borderWidth: 2,
        pointBackgroundColor: '#52c41a',
      }
    ]
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, usePointStyle: true } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${formatIDR(context.raw)}`
        }
      }
    },
    scales: {
      y: {
        ticks: {
          callback: (value) => formatIDR(value).replace(',00', '')
        }
      }
    }
  };

  const doughnutChartData = {
    labels: (paymentBreakdown || []).map(p => p.method_label),
    datasets: [
      {
        data: (paymentBreakdown || []).map(p => p.total_amount),
        backgroundColor: [
          '#52c41a', 
          '#1890ff', 
          '#faad14', 
          '#722ed1', 
          '#eb2f96'
        ],
        borderWidth: 1,
      }
    ]
  };

  const doughnutChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right', labels: { boxWidth: 10, usePointStyle: true } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.label}: ${formatIDR(context.raw)}`
        }
      }
    }
  };

  const barChartData = {
    labels: (branchComparison || []).map(b => b.branch_name),
    datasets: [
      {
        label: 'Pendapatan Cabang',
        data: (branchComparison || []).map(b => b.revenue),
        backgroundColor: 'rgba(24, 144, 255, 0.85)',
        borderRadius: 6,
      },
      {
        label: 'Keuntungan Cabang',
        data: (branchComparison || []).map(b => b.profit),
        backgroundColor: 'rgba(82, 196, 26, 0.85)',
        borderRadius: 6,
      }
    ]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, usePointStyle: true } },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${formatIDR(context.raw)}`
        }
      }
    },
    scales: {
      y: {
        ticks: {
          callback: (value) => formatIDR(value).replace(',00', '')
        }
      }
    }
  };

  // ─── EXPORT HANDLING ───
  const handleExportExcel = () => {
    let headers = [];
    let rows = [];
    let filename = '';

    if (exportTargetTab === 'sales') {
      if (transactions.length === 0) {
        message.warning('Tidak ada data transaksi untuk diexport');
        return;
      }
      headers = ['Kode Invoice', 'Jenis Transaksi', 'Tanggal & Waktu', 'Cabang/Outlet', 'Petugas Kasir', 'Nama Member', 'Subtotal Belanja', 'Diskon Struk', 'Potongan Poin (Rp)', 'Poin Diperoleh', 'Pajak PPN', 'Total Pembayaran', 'Metode Bayar', 'Laba Bersih Transaksi'];
      rows = transactions.map(t => [
        t.transaction_code,
        t.type === 'ppob' ? 'PPOB' : 'Kasir',
        dayjs(t.created_at).format('YYYY-MM-DD HH:mm:ss'),
        t.branch?.name || 'Cabang Utama',
        t.cashier?.name || 'Kasir POS',
        t.member?.name || '-',
        t.subtotal,
        t.discount_amount,
        t.point_value || 0,
        t.point_earned || 0,
        t.tax_amount,
        t.total,
        t.payments?.map(p => p.method).join(', ') || 'Tunai',
        t.profit
      ]);
      filename = `Laporan_Penjualan_Master_${dayjs().format('YYYYMMDD')}.csv`;
    } 
    else if (exportTargetTab === 'po') {
      if (purchaseOrders.length === 0) {
        message.warning('Tidak ada data Purchase Order untuk diexport');
        return;
      }
      headers = ['Nomor PO', 'Tanggal Order', 'Cabang Penerima', 'Nama Supplier/Pemasok', 'Status PO', 'Total Belanja PO'];
      rows = purchaseOrders.map(p => [
        p.po_number,
        dayjs(p.order_date).format('YYYY-MM-DD'),
        p.branch?.name || 'Gudang Pusat',
        p.supplier?.name || '-',
        p.status.toUpperCase(),
        p.total
      ]);
      filename = `Laporan_PurchaseOrder_Master_${dayjs().format('YYYYMMDD')}.csv`;
    } 
    else if (exportTargetTab === 'loyalty') {
      if (membersList.length === 0) {
        message.warning('Tidak ada data member untuk diexport');
        return;
      }
      headers = ['Nama Pelanggan', 'Nomor Telepon/WA', 'Email Terdaftar', 'Total Poin Loyalty', 'Status Akun'];
      rows = membersList.map(m => [
        m.name,
        m.phone || '-',
        m.email || '-',
        m.total_points || 0,
        m.status === 'active' ? 'Aktif' : 'Nonaktif'
      ]);
      filename = `Laporan_LoyaltyMember_${dayjs().format('YYYYMMDD')}.csv`;
    }
    else if (exportTargetTab === 'finance') {
      headers = ['Kategori Keuangan', 'Sub-Kategori', 'Jumlah Nominal (Rupiah)', 'Keterangan'];
      const grossRevenue = safeSummary.total_revenue;
      const totalExpense = poSummary.total_po_cost;
      const grossProfit = safeSummary.total_profit;
      const netOperatingProfit = grossProfit - totalExpense;
      const kasbonOutstanding = safeSummary.total_kasbon_outstanding;
      const kasbonRepayments = safeSummary.total_kasbon_repayments;
      const realizedCashFlow = grossRevenue - kasbonOutstanding + kasbonRepayments;

      rows = [
        ['PENDAPATAN', 'Omset Kotor Penjualan POS', grossRevenue, 'Total penjualan kotor akrual'],
        ['PIUTANG KASBON', 'Piutang Kasbon Berjalan', kasbonOutstanding, 'Sisa kasbon yang belum dilunasi'],
        ['CICILAN KASBON', 'Cicilan Kasbon Diterima', kasbonRepayments, 'Total uang cicilan kasbon yang sudah masuk'],
        ['ARUS KAS MASUK', 'Estimasi Cash Inflow Riil', realizedCashFlow, 'Total uang tunai masuk (Omset - Sisa Kasbon + Cicilan)'],
        ['HPP', 'Harga Pokok Penjualan (Modal)', grossRevenue - grossProfit, 'Modal dasar barang keluar'],
        ['KEUNTUNGAN', 'Laba Kotor Produk (Gross Profit)', grossProfit, 'Selisih harga jual dan modal produk'],
        ['PENGELUARAN', 'Biaya Pengadaan Barang (Modal PO)', totalExpense, 'Total belanja barang masuk dari PO'],
        ['ESTIMASI LABA', 'Laba Bersih Operasional (Net Income)', netOperatingProfit, 'Keuntungan bersih bisnis terintegrasi']
      ];
      filename = `Laporan_LabaRugi_Master_${dayjs().format('YYYYMMDD')}.csv`;
    }

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExportModalVisible(false);
    message.success(`Laporan ${exportTargetTab.toUpperCase()} berhasil diexport ke Excel!`);
  };

  const salesColumns = [
    {
      title: 'Invoice / Kode',
      dataIndex: 'transaction_code',
      key: 'transaction_code',
      render: (text) => <Text strong style={{ color: token.colorPrimary }}>{text}</Text>
    },
    {
      title: 'Tanggal',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (text) => dayjs(text).format('DD MMM YYYY, HH:mm')
    },
    {
      title: 'Cabang / Outlet',
      dataIndex: ['branch', 'name'],
      key: 'branch_name',
      render: (text) => text || <Tag color="default">Utama / Pusat</Tag>
    },
    {
      title: 'Kasir',
      dataIndex: ['cashier', 'name'],
      key: 'cashier_name',
    },
    {
      title: 'Member / Loyalty',
      key: 'member',
      render: (_, record) => record.member ? (
        <div>
          <Text strong>{record.member.name}</Text>
          {Number(record.point_redeemed || 0) > 0 && (
            <div style={{ marginTop: 2 }}>
              <Tag color="red" style={{ fontSize: 10, margin: 0 }}>
                -{Number(record.point_redeemed)} Pts
              </Tag>
            </div>
          )}
        </div>
      ) : (
        <Text type="secondary">-</Text>
      )
    },
    {
      title: 'Metode Bayar',
      dataIndex: 'payments',
      key: 'payments',
      render: (payments) => (
        <Space>
          {payments && payments.length > 0 ? (
            payments.map(p => (
              <Tag color={p.method === 'cash' ? 'green' : p.method === 'qris_manual' ? 'blue' : 'orange'} key={p.id}>
                {p.method === 'cash' ? 'Tunai' : p.method === 'qris_manual' ? 'QRIS Manual' : p.method === 'qris_shared' ? 'QRIS Terpusat' : p.method === 'ipaymu' ? 'Duitku / Online' : p.method}
              </Tag>
            ))
          ) : (
            <Tag color="green">Tunai</Tag>
          )}
        </Space>
      )
    },
    {
      title: 'Total Pembelian',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      render: (val) => <Text strong>{formatIDR(val)}</Text>
    },
    {
      title: 'Keuntungan Bersih',
      dataIndex: 'profit',
      key: 'profit',
      align: 'right',
      render: (val) => <Text strong style={{ color: '#52c41a' }}>{formatIDR(val)}</Text>
    },
    {
      title: 'Aksi',
      key: 'action',
      align: 'center',
      className: 'no-print',
      render: (_, record) => (
        <Button
          type="primary"
          ghost
          icon={<EyeOutlined />}
          size="small"
          onClick={() => {
            setSelectedTx(record);
            setDetailModalVisible(true);
          }}
        >
          Detail Struk
        </Button>
      )
    }
  ];

  const poColumns = [
    {
      title: 'No. Purchase Order',
      dataIndex: 'po_number',
      key: 'po_number',
      render: (text) => <Text strong style={{ color: '#ea580c' }}>{text}</Text>
    },
    {
      title: 'Tanggal Order',
      dataIndex: 'order_date',
      key: 'order_date',
      render: (text) => dayjs(text).format('DD MMM YYYY')
    },
    {
      title: 'Cabang Penerima',
      dataIndex: ['branch', 'name'],
      key: 'po_branch',
      render: (text) => text || <Tag>Pusat</Tag>
    },
    {
      title: 'Pemasok / Supplier',
      dataIndex: ['supplier', 'name'],
      key: 'po_supplier',
      render: (text) => text ? <Text strong>{text}</Text> : <Text type="secondary">-</Text>
    },
    {
      title: 'Status PO',
      dataIndex: 'status',
      key: 'po_status',
      render: (status) => {
        let color = 'default';
        let label = status.toUpperCase();
        if (status === 'draft') { color = 'warning'; label = 'Draft'; }
        else if (status === 'ordered') { color = 'processing'; label = 'Dikirim'; }
        else if (status === 'received') { color = 'success'; label = 'Diterima (Selesai)'; }
        else if (status === 'partial') { color = 'cyan'; label = 'Diterima Sebagian'; }
        else if (status === 'cancelled') { color = 'error'; label = 'Dibatalkan'; }
        return <Tag color={color} style={{ fontWeight: 700 }}>{label}</Tag>;
      }
    },
    {
      title: 'Total Belanja PO',
      dataIndex: 'total',
      key: 'po_total',
      align: 'right',
      render: (val) => <Text strong>{formatIDR(val)}</Text>
    }
  ];

  const memberColumns = [
    {
      title: 'Nama Pelanggan',
      dataIndex: 'name',
      key: 'mem_name',
      render: (text) => <Text strong>{text}</Text>
    },
    {
      title: 'No. Telepon / WA',
      dataIndex: 'phone',
      key: 'mem_phone',
      render: (text) => text || '-'
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'mem_email',
      render: (text) => text || '-'
    },
    {
      title: 'Poin Loyalty Aktif',
      dataIndex: 'total_points',
      key: 'mem_points',
      align: 'right',
      render: (val) => (
        <Tag color="purple" style={{ fontSize: 13, padding: '2px 10px', borderRadius: 4, fontWeight: 700 }}>
          {Number(val || 0).toLocaleString('id-ID')} Pts
        </Tag>
      )
    },
    {
      title: 'Status Member',
      dataIndex: 'status',
      key: 'mem_status',
      render: (status) => (
        <Tag color={status === 'active' ? 'success' : 'default'}>
          {status === 'active' ? 'Aktif' : 'Nonaktif'}
        </Tag>
      )
    }
  ];

  return (
    <div style={{ padding: '0px' }}>
      
      {/* ─── ULTIMATE PDF PRINT VIEW STYLE SHEET ─── */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Hide siders, headers, and generic no-print classes completely */
          .ant-layout-sider,
          .ant-layout-header,
          .ant-layout-footer,
          .no-print,
          .ant-tabs-nav,
          .ant-page-header,
          #print-area {
            display: none !important;
            height: 0 !important;
            overflow: hidden !important;
            visibility: hidden !important;
          }
          
          /* Reset root and layouts to be completely clean container structures */
          body, html, #root, .ant-layout, .ant-layout-content {
            background: #ffffff !important;
            color: #000000 !important;
            font-size: 10pt !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            display: block !important;
            visibility: visible !important;
          }

          /* Force only the official print document wrapper to show at top left */
          #official-print-document {
            display: block !important;
            visibility: visible !important;
            width: 100% !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            padding: 10px !important;
            margin: 0 !important;
            background: #ffffff !important;
          }
          
          #official-print-document * {
            visibility: visible !important;
          }

          .ant-tag {
            border: 1px solid #000000 !important;
            color: #000000 !important;
            background: #ffffff !important;
            text-shadow: none !important;
          }
          
          tr {
            page-break-inside: avoid !important;
          }
          
          h1, h2, h3, h4, h5 {
            color: #000000 !important;
            page-break-after: avoid !important;
          }
        }
        @media screen {
          #official-print-document {
            display: none !important;
          }
        }
      `}} />

      {/* ─── WEB SCREEN VIEW (INTERACTIVE DASHBOARD) ─── */}
      <div id="print-area">
        {/* Header Title Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }} className="no-print">
          <div>
            <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Master Laporan & Analisis Bisnis</Title>
            <Paragraph type="secondary" style={{ margin: 0 }}>
              Satu portal analisis terintegrasi penuh untuk memantau omset kasir, belanja modal PO, poin loyalty member, dan laba-rugi bersih.
            </Paragraph>
          </div>
          <Space size="middle">
            <Button
              type="default"
              icon={<CloudDownloadOutlined />}
              onClick={() => {
                setExportTargetTab(activeMasterTab);
                setExportModalVisible(true);
              }}
              style={{ borderRadius: 8, height: 40, fontWeight: 600, borderColor: '#1890ff', color: '#1890ff' }}
            >
              Unduh Excel / Rekap
            </Button>
            <Button
              type="primary"
              icon={<PrinterOutlined />}
              onClick={() => window.print()}
              style={{ borderRadius: 8, height: 40, fontWeight: 600, background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)', border: 'none' }}
            >
              Cetak PDF Resmi
            </Button>
          </Space>
        </div>

        {/* ── MASTER TABS NAVIGATION ── */}
        <Tabs
          activeKey={activeMasterTab}
          onChange={setActiveMasterTab}
          size="large"
          className="no-print"
          style={{ marginBottom: 16 }}
          items={[
            {
              key: 'sales',
              label: <span><LineChartOutlined /> Penjualan & Transaksi</span>,
            },
            {
              key: 'po',
              label: <span><InboxOutlined /> Purchase Order & Stok</span>,
            },
            {
              key: 'loyalty',
              label: <span><GiftOutlined /> Loyalty & Member Poin</span>,
            },
            {
              key: 'finance',
              label: <span><DollarOutlined /> Keuangan & Arus Kas</span>,
            }
          ]}
        />

        {/* ── TAB CONTENT 1: PENJUALAN & TRANSAKSI ── */}
        {activeMasterTab === 'sales' && (
          <>
            {/* ADVANCED FILTERS PANEL */}
            <Card bordered={false} style={{ borderRadius: 12, marginBottom: 24, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)' }} className="no-print">
              <Row gutter={[16, 16]} align="middle">
                <Col xs={24} sm={12} md={4}>
                  <Space direction="vertical" style={{ width: '100%' }} size={4}>
                    <Text type="secondary" style={{ fontSize: 12 }}><CalendarOutlined /> Rentang Waktu</Text>
                    <RangePicker
                      value={dateRange}
                      onChange={(dates) => setDateRange(dates)}
                      style={{ width: '100%', height: 40 }}
                      allowClear={false}
                    />
                  </Space>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Space direction="vertical" style={{ width: '100%' }} size={4}>
                    <Text type="secondary" style={{ fontSize: 12 }}><ShopOutlined /> Cabang / Outlet</Text>
                    <Select
                      placeholder="Semua Cabang"
                      allowClear
                      value={branchId}
                      onChange={(val) => setBranchId(val)}
                      style={{ width: '100%', height: 40 }}
                    >
                      {branches.map(b => (
                        <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>
                      ))}
                    </Select>
                  </Space>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Space direction="vertical" style={{ width: '100%' }} size={4}>
                    <Text type="secondary" style={{ fontSize: 12 }}><UserOutlined /> Kasir Bertugas</Text>
                    <Select
                      placeholder="Semua Kasir"
                      allowClear
                      value={cashierId}
                      onChange={(val) => setCashierId(val)}
                      style={{ width: '100%', height: 40 }}
                    >
                      {employees.map(emp => (
                        <Select.Option key={emp.user_id} value={emp.user_id}>{emp.name}</Select.Option>
                      ))}
                    </Select>
                  </Space>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Space direction="vertical" style={{ width: '100%' }} size={4}>
                    <Text type="secondary" style={{ fontSize: 12 }}><CreditCardOutlined /> Metode Pembayaran</Text>
                    <Select
                      placeholder="Semua Metode"
                      allowClear
                      value={paymentMethod}
                      onChange={(val) => setPaymentMethod(val)}
                      style={{ width: '100%', height: 40 }}
                    >
                      <Select.Option value="cash">Tunai</Select.Option>
                      <Select.Option value="qris_manual">QRIS Manual</Select.Option>
                      <Select.Option value="bank_transfer">Transfer Bank</Select.Option>
                      <Select.Option value="ipaymu">Duitku / Online</Select.Option>
                      <Select.Option value="qris_shared">QRIS Terpusat</Select.Option>
                    </Select>
                  </Space>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Space direction="vertical" style={{ width: '100%' }} size={4}>
                    <Text type="secondary" style={{ fontSize: 12 }}><TransactionOutlined /> Jenis Transaksi</Text>
                    <Select
                      placeholder="Semua Jenis"
                      allowClear
                      value={transactionType}
                      onChange={(val) => setTransactionType(val)}
                      style={{ width: '100%', height: 40 }}
                    >
                      <Select.Option value="cashier">Transaksi Kasir</Select.Option>
                    </Select>
                  </Space>
                </Col>
                <Col xs={24} md={4} style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <Button
                    type="primary"
                    icon={<SearchOutlined />}
                    onClick={() => fetchReportData(1)}
                    style={{ width: '100%', height: 40, borderRadius: 8, fontWeight: 700 }}
                  >
                    Cari
                  </Button>
                </Col>
              </Row>
              <Row gutter={16} style={{ marginTop: 16 }}>
                <Col span={24}>
                  <Input
                    placeholder="Cari berdasarkan Kode Transaksi atau Nomor Struk..."
                    prefix={<SearchOutlined style={{ color: token.colorTextPlaceholder }} />}
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    onPressEnter={() => fetchReportData(1)}
                    size="large"
                    style={{ borderRadius: 8 }}
                    allowClear
                  />
                </Col>
              </Row>
            </Card>

            {/* KEY PERFORMANCE METRICS */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={5}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)', boxShadow: '0 4px 15px rgba(24, 144, 255, 0.2)' }}>
                  <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginBottom: 8 }}>OMSET KASIR (GROSS)</div>
                  <div style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}><DollarOutlined style={{ marginRight: 6 }} />{formatIDRCompact(safeSummary.total_revenue)}</div>
                  <div style={{ marginTop: 6, color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>Total pendapatan kotor POS</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={5}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: 'linear-gradient(135deg, #52c41a 0%, #389e0d 100%)', boxShadow: '0 4px 15px rgba(82, 196, 26, 0.2)' }}>
                  <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginBottom: 8 }}>LABA KOTOR PRODUK</div>
                  <div style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}><GoldOutlined style={{ marginRight: 6 }} />{formatIDRCompact(safeSummary.total_profit)}</div>
                  <div style={{ marginTop: 6, color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>Selisih jual - modal pokok</div>
                </Card>
              </Col>
              <Col xs={24} sm={8} lg={4}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>TOTAL TRANSAKSI</div>
                  <div style={{ color: token.colorTextHeading, fontSize: 26, fontWeight: 800 }}><ShoppingCartOutlined style={{ color: token.colorPrimary, marginRight: 6 }} />{safeSummary.total_transactions}</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Sesi struk belanja selesai</div>
                </Card>
              </Col>
              <Col xs={24} sm={8} lg={5}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>BELANJA RATA-RATA</div>
                  <div style={{ color: '#096dd9', fontSize: 20, fontWeight: 800 }}><LineChartOutlined style={{ marginRight: 6 }} />{formatIDRCompact(safeSummary.average_order_value)}</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Rata-rata per transaksi</div>
                </Card>
              </Col>
              <Col xs={24} sm={8} lg={5}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>UNIT TERJUAL</div>
                  <div style={{ color: '#faad14', fontSize: 26, fontWeight: 800 }}><TeamOutlined style={{ color: '#faad14', marginRight: 6 }} />{parseFloat(safeSummary.total_items_sold || 0)}</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Total barang keluar gudang</div>
                </Card>
              </Col>
            </Row>

            {/* KASBON & CASHFLOW METRICS */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={12}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: '#ea580c', fontSize: 11, fontWeight: 700, marginBottom: 8, textTransform: 'uppercase' }}>Piutang Kasbon Berjalan (Outstanding)</div>
                  <div style={{ color: '#ea580c', fontSize: 20, fontWeight: 800 }}>
                    <FileTextOutlined style={{ marginRight: 6 }} />
                    {formatIDRCompact(safeSummary.total_kasbon_outstanding)}
                  </div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Total tagihan customer berjalan yang belum dilunasi</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={12}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: '#059669', fontSize: 11, fontWeight: 700, marginBottom: 8, textTransform: 'uppercase' }}>Cicilan Kasbon Diterima (Repayments)</div>
                  <div style={{ color: '#059669', fontSize: 20, fontWeight: 800 }}>
                    <CheckCircleOutlined style={{ marginRight: 6 }} />
                    {formatIDRCompact(safeSummary.total_kasbon_repayments)}
                  </div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Total uang kas masuk dari pelunasan kasbon dalam periode filter</div>
                </Card>
              </Col>
            </Row>

            {/* CHARTS */}
            <Row gutter={[20, 20]} style={{ marginBottom: 24 }} className="no-print">
              <Col xs={24} lg={16}>
                <Card title={<span><LineChartOutlined style={{ color: token.colorPrimary, marginRight: 8 }} /> Tren Grafik Penjualan Harian</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
                  <div style={{ height: 280 }}>
                    <Line options={lineChartOptions} data={lineChartData} />
                  </div>
                </Card>
              </Col>
              <Col xs={24} lg={8}>
                <Card title={<span><PieChartOutlined style={{ color: '#722ed1', marginRight: 8 }} /> Pembagian Metode Bayar</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
                  <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Doughnut options={doughnutChartOptions} data={doughnutChartData} />
                  </div>
                </Card>
              </Col>
            </Row>

            <Row gutter={[20, 20]} style={{ marginBottom: 24 }} className="no-print">
              <Col span={24}>
                <Card title={<span><ShopOutlined style={{ color: '#faad14', marginRight: 8 }} /> Performa & Perbandingan Antar Cabang</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
                  <div style={{ height: 260 }}>
                    <Bar options={barChartOptions} data={barChartData} />
                  </div>
                </Card>
              </Col>
            </Row>

            {/* TABLE DETAILS */}
            <Card title={<span><ShoppingCartOutlined style={{ color: token.colorPrimary, marginRight: 8 }} /> Rincian Transaksi Kasir POS</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
              <div className="table-scroll-x">
                <Table
                  columns={salesColumns}
                  dataSource={transactions}
                  rowKey="id"
                  pagination={pagination}
                  loading={loading}
                  onChange={handleTableChange}
                  bordered
                  style={{ borderRadius: 8, overflow: 'hidden' }}
                  scroll={{ x: 800 }}
                />
              </div>
            </Card>
          </>
        )}

        {/* ── TAB CONTENT 2: PURCHASE ORDERS & STOK GUDANG ── */}
        {activeMasterTab === 'po' && (
          <>
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)', boxShadow: '0 4px 15px rgba(234, 88, 12, 0.2)' }}>
                  <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginBottom: 8 }}>BIAYA PENGADAAN (MODAL PO)</div>
                  <div style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}><NodeCollapseOutlined style={{ marginRight: 6 }} />{formatIDR(poSummary.total_po_cost)}</div>
                  <div style={{ marginTop: 6, color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>Total belanja stok modal PO</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>TOTAL DIAJUKAN</div>
                  <div style={{ color: '#ea580c', fontSize: 26, fontWeight: 800 }}><InboxOutlined style={{ marginRight: 6 }} />{poSummary.total_po_count} PO</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Jumlah surat pesanan PO terbit</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>DITERIMA & SELESAI</div>
                  <div style={{ color: '#52c41a', fontSize: 26, fontWeight: 800 }}><Tag color="success" style={{ fontSize: 16, fontWeight: 800 }}>{poSummary.po_received_count} Selesai</Tag></div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Stok berhasil masuk gudang</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>DIKIRIM & DRAFT</div>
                  <div style={{ color: '#faad14', fontSize: 20, fontWeight: 800 }}>
                    <Space size="small">
                      <Tag color="processing">{poSummary.po_ordered_count} Kirim</Tag>
                      <Tag color="warning">{poSummary.po_draft_count} Draft</Tag>
                    </Space>
                  </div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Pesanan sedang dalam proses</div>
                </Card>
              </Col>
            </Row>

            <Card title={<span><InboxOutlined style={{ color: '#ea580c', marginRight: 8 }} /> Log Pengadaan Barang & Purchase Order</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
              <div className="table-scroll-x">
                <Table
                  columns={poColumns}
                  dataSource={purchaseOrders}
                  rowKey="id"
                  loading={loadingPO}
                  bordered
                  style={{ borderRadius: 8, overflow: 'hidden' }}
                />
              </div>
            </Card>
          </>
        )}

        {/* ── TAB CONTENT 3: LOYALTY & MEMBER POIN ── */}
        {activeMasterTab === 'loyalty' && (
          <>
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: 'linear-gradient(135deg, #722ed1 0%, #531dab 100%)', boxShadow: '0 4px 15px rgba(114, 46, 209, 0.2)' }}>
                  <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginBottom: 8 }}>SIRKULASI POIN AKTIF</div>
                  <div style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}><GiftOutlined style={{ marginRight: 6 }} />{Number(loyaltySummary.total_points_circulating).toLocaleString('id-ID')} Pts</div>
                  <div style={{ marginTop: 6, color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>Poin member yang beredar saat ini</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>TOTAL MEMBER REGISTERED</div>
                  <div style={{ color: '#722ed1', fontSize: 26, fontWeight: 800 }}><TeamOutlined style={{ marginRight: 6 }} />{loyaltySummary.total_members} Pelanggan</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Member loyalitas terdaftar</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>MEMBER TERAKTIF (CONTRIBUTOR)</div>
                  <div style={{ color: '#2a1c15', fontSize: 16, fontWeight: 800 }}><UserOutlined style={{ marginRight: 4, color: '#722ed1' }} />{loyaltySummary.top_member_name}</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Loyalist teraktif di database</div>
                </Card>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                  <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>REKOR KELAS POIN</div>
                  <div style={{ color: '#52c41a', fontSize: 20, fontWeight: 800 }}><ArrowUpOutlined style={{ marginRight: 4 }} />{Number(loyaltySummary.top_member_points).toLocaleString('id-ID')} Pts</div>
                  <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Poin maksimal satu member</div>
                </Card>
              </Col>
            </Row>

            <Card title={<span><TeamOutlined style={{ color: '#722ed1', marginRight: 8 }} /> Database Kontribusi & Poin Loyalty Member</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
              <div className="table-scroll-x">
                <Table
                  columns={memberColumns}
                  dataSource={membersList}
                  rowKey="id"
                  loading={loadingMembers}
                  bordered
                  style={{ borderRadius: 8, overflow: 'hidden' }}
                />
              </div>
            </Card>
          </>
        )}

        {/* ── TAB CONTENT 4: KEUANGAN & ARUS KAS ── */}
        {activeMasterTab === 'finance' && (() => {
          let totalTax = 0;
          transactions.forEach(t => totalTax += parseFloat(t.tax_amount || 0));

          const grossRevenue = safeSummary.total_revenue;
          const totalExpense = poSummary.total_po_cost;
          const grossProfit = safeSummary.total_profit;
          const netOperatingProfit = grossProfit - totalExpense;

          return (
            <>
              <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                <Col xs={24} sm={12} lg={6}>
                  <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: 'linear-gradient(135deg, #111827 0%, #1f2937 100%)', boxShadow: '0 4px 15px rgba(17, 24, 39, 0.2)' }}>
                    <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginBottom: 8 }}>ALIRAN KAS MASUK (OMSET)</div>
                    <div style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}><DollarOutlined style={{ marginRight: 6, color: '#52c41a' }} />{formatIDR(grossRevenue)}</div>
                    <div style={{ marginTop: 6, color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>Total penerimaan tunai/non-tunai</div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} lg={6}>
                  <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', boxShadow: '0 4px 15px rgba(239, 68, 68, 0.2)' }}>
                    <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginBottom: 8 }}>ALIRAN KAS KELUAR (MODAL PO)</div>
                    <div style={{ color: '#fff', fontSize: 20, fontWeight: 800 }}><ArrowUpOutlined style={{ marginRight: 6, color: '#fca5a5' }} />{formatIDR(totalExpense)}</div>
                    <div style={{ marginTop: 6, color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>Belanja modal pengadaan barang PO</div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} lg={6}>
                  <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                    <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>LABA OPERASIONAL BERSIH (NET)</div>
                    <div style={{ color: netOperatingProfit >= 0 ? '#52c41a' : '#ef4444', fontSize: 20, fontWeight: 800 }}>
                      <GoldOutlined style={{ marginRight: 6 }} />{formatIDR(netOperatingProfit)}
                    </div>
                    <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Omset dikurangi modal PO & pokok</div>
                  </Card>
                </Col>
                <Col xs={24} sm={12} lg={6}>
                  <Card bordered={false} style={{ borderRadius: 14, height: '100%', background: '#fff', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                    <div style={{ color: token.colorTextSecondary, fontSize: 11, fontWeight: 700, marginBottom: 8 }}>TOTAL PAJAK PPN TERKUMPUL</div>
                    <div style={{ color: '#faad14', fontSize: 20, fontWeight: 800 }}><TransactionOutlined style={{ marginRight: 6 }} />{formatIDR(totalTax)}</div>
                    <div style={{ marginTop: 6, color: token.colorTextSecondary, fontSize: 11 }}>Pajak daerah / PPN terkumpul kasir</div>
                  </Card>
                </Col>
              </Row>

              <Card title={<span><GoldOutlined style={{ color: '#52c41a', marginRight: 8 }} /> Ringkasan Laporan Laba Rugi (P&L Statement)</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
                <div style={{ padding: '8px 16px' }}>
                  <Row justify="space-between" style={{ padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                    <Col><Text strong style={{ fontSize: 14 }}>1. Total Pendapatan Kotor (POS Sales)</Text></Col>
                    <Col><Text strong style={{ fontSize: 14, color: '#52c41a' }}>{formatIDR(grossRevenue)}</Text></Col>
                  </Row>
                  
                  <Row justify="space-between" style={{ padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                    <Col><Text style={{ fontSize: 14, paddingLeft: 12 }}>- Harga Pokok Penjualan (HPP Dasar Produk)</Text></Col>
                    <Col><Text style={{ fontSize: 14 }}>{formatIDR(grossRevenue - grossProfit)}</Text></Col>
                  </Row>

                  <Row justify="space-between" style={{ padding: '12px 0', borderBottom: '1px solid #f0f0f0', background: '#fafafa' }}>
                    <Col><Text strong style={{ fontSize: 14, paddingLeft: 12 }}>Laba Kotor Produk (Gross Profit)</Text></Col>
                    <Col><Text strong style={{ fontSize: 14, color: '#52c41a' }}>{formatIDR(grossProfit)}</Text></Col>
                  </Row>

                  <Row justify="space-between" style={{ padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                    <Col><Text style={{ fontSize: 14, paddingLeft: 12 }}>- Belanja Pengadaan Barang / Purchase Orders (Capital Expense)</Text></Col>
                    <Col><Text style={{ fontSize: 14, color: '#ef4444' }}>- {formatIDR(totalExpense)}</Text></Col>
                  </Row>

                  <Row justify="space-between" style={{ padding: '16px 0', marginTop: 12, borderTop: '2px solid #2a1c15', borderBottom: '2px double #2a1c15', background: '#f6ffed' }}>
                    <Col><Title level={5} style={{ margin: 0, fontWeight: 800 }}>ESTIMASI LABA OPERASIONAL BERSIH (NET INCOME)</Title></Col>
                    <Col><Title level={5} style={{ margin: 0, fontWeight: 800, color: netOperatingProfit >= 0 ? '#389e0d' : '#cf1322' }}>{formatIDR(netOperatingProfit)}</Title></Col>
                  </Row>

                  <div style={{ marginTop: 24 }}>
                    <Paragraph type="secondary" style={{ fontSize: 12, fontStyle: 'italic', margin: 0 }}>
                      * Laba Operasional Bersih di atas dihitung secara real-time berdasarkan total omset penjualan kasir dikurangi HPP dasar produk terjual, serta dikurangi belanja modal Purchase Order (PO) pengadaan stok barang yang beredar di sistem.
                    </Paragraph>
                  </div>
                </div>
              </Card>
            </>
          );
        })()}


      </div>

      {/* ─── OFFICIAL PRINT DOCUMENT (ONLY VISIBLE ON PRINT / PDF SAVE) ─── */}
      <div id="official-print-document">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <Title level={2} style={{ margin: 0, textTransform: 'uppercase', letterSpacing: 1 }}>
            {storeSettings?.name || 'INKASIR POS'}
          </Title>
          <Text block style={{ fontSize: 11, fontStyle: 'italic' }}>
            {storeSettings?.address || 'Alamat Cabang Utama'} | WhatsApp: {storeSettings?.phone || '-'}
          </Text>
          <Divider style={{ margin: '12px 0', borderTop: '2px double #000' }} />
          <Title level={3} style={{ margin: '8px 0', textTransform: 'uppercase', fontWeight: 800 }}>
            LAPORAN MASTER & AKTIVITAS BISNIS PERUSAHAAN
          </Title>
          <Text strong block style={{ fontSize: 12 }}>
            Periode: {dateRange ? `${dateRange[0].format('DD MMMM YYYY')} s/d ${dateRange[1].format('DD MMMM YYYY')}` : 'Seluruh Waktu'}
          </Text>
        </div>

        {/* Executive Summary Sheet */}
        <div style={{ border: '2px solid #000', borderRadius: 8, padding: 16, marginBottom: 24, background: '#fafafa' }}>
          <Title level={4} style={{ margin: '0 0 12px 0', borderBottom: '1px solid #000', paddingBottom: 6 }}>
            RINGKASAN EKSEKUTIF KINERJA (EXECUTIVE SUMMARY)
          </Title>
          <Row gutter={[16, 16]}>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Total Omset Kotor (POS)</Text>
              <Text strong style={{ fontSize: 14 }}>{formatIDR(safeSummary.total_revenue)}</Text>
            </Col>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Laba Kotor Produk (HPP)</Text>
              <Text strong style={{ fontSize: 14 }}>{formatIDR(safeSummary.total_profit)}</Text>
            </Col>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Belanja Pengadaan (PO)</Text>
              <Text strong style={{ fontSize: 14, color: '#ef4444' }}>{formatIDR(poSummary.total_po_cost)}</Text>
            </Col>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Laba Bersih Operasional (Net)</Text>
              <Text strong style={{ fontSize: 14, color: '#52c41a' }}>{formatIDR(safeSummary.total_profit - poSummary.total_po_cost)}</Text>
            </Col>
          </Row>
          <Row gutter={[16, 16]} style={{ marginTop: 14 }}>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Volume Nota / Transaksi</Text>
              <Text strong>{safeSummary.total_transactions} Sesi Pembayaran</Text>
            </Col>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Poin Loyalty Beredar</Text>
              <Text strong>{loyaltySummary.total_points_circulating.toLocaleString('id-ID')} Pts</Text>
            </Col>
            <Col span={12}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Rata-rata Transaksi Belanja (AOV)</Text>
              <Text strong>{formatIDR(safeSummary.average_order_value)}</Text>
            </Col>
          </Row>
          <Row gutter={[16, 16]} style={{ marginTop: 14, borderTop: '1px dashed #ccc', paddingTop: 10 }}>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Total Piutang Kasbon (Berjalan)</Text>
              <Text strong style={{ color: '#ea580c' }}>{formatIDR(safeSummary.total_kasbon_outstanding)}</Text>
            </Col>
            <Col span={6}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Cicilan Kasbon Diterima</Text>
              <Text strong style={{ color: '#059669' }}>{formatIDR(safeSummary.total_kasbon_repayments)}</Text>
            </Col>
            <Col span={12}>
              <Text type="secondary" block style={{ fontSize: 10 }}>Arus Kas Bersih Riil (Estimasi Cash Inflow)</Text>
              <Text strong style={{ color: '#2563eb' }}>
                {formatIDR(safeSummary.total_revenue - safeSummary.total_kasbon_outstanding + safeSummary.total_kasbon_repayments)}
              </Text>
            </Col>
          </Row>
        </div>

        {/* Detailed Section Title */}
        <Title level={4} style={{ borderBottom: '1.5px solid #000', paddingBottom: 6, marginBottom: 12, textTransform: 'uppercase' }}>
          RINCIAN DATA UTAMA: LAPORAN {activeMasterTab.toUpperCase()}
        </Title>

        {activeMasterTab === 'sales' && (
          <Table
            dataSource={transactions}
            rowKey="id"
            pagination={false}
            bordered
            size="small"
            columns={salesColumns.filter(c => c.key !== 'action')}
          />
        )}

        {activeMasterTab === 'po' && (
          <Table
            dataSource={purchaseOrders}
            rowKey="id"
            pagination={false}
            bordered
            size="small"
            columns={poColumns}
          />
        )}

        {activeMasterTab === 'loyalty' && (
          <Table
            dataSource={membersList}
            rowKey="id"
            pagination={false}
            bordered
            size="small"
            columns={memberColumns}
          />
        )}

        {activeMasterTab === 'finance' && (() => {
          const grossRevenue = safeSummary.total_revenue;
          const totalExpense = poSummary.total_po_cost;
          const grossProfit = safeSummary.total_profit;
          const netOperatingProfit = grossProfit - totalExpense;

          return (
            <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #000' }}>
              <thead>
                <tr style={{ background: '#f0f0f0', borderBottom: '2px solid #000' }}>
                  <th style={{ padding: 8, textAlign: 'left', border: '1px solid #000' }}>Uraian Kategori</th>
                  <th style={{ padding: 8, textAlign: 'right', border: '1px solid #000' }}>Nominal Rupiah</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: 8, border: '1px solid #000' }}><strong>1. Total Pendapatan Kotor (POS Sales)</strong></td>
                  <td style={{ padding: 8, textAlign: 'right', border: '1px solid #000' }}><strong>{formatIDR(grossRevenue)}</strong></td>
                </tr>
                <tr>
                  <td style={{ padding: 8, paddingLeft: 20, border: '1px solid #000' }}>- Harga Pokok Penjualan (HPP Dasar Produk)</td>
                  <td style={{ padding: 8, textAlign: 'right', border: '1px solid #000' }}>{formatIDR(grossRevenue - grossProfit)}</td>
                </tr>
                <tr style={{ background: '#fafafa' }}>
                  <td style={{ padding: 8, paddingLeft: 20, border: '1px solid #000' }}><strong>Laba Kotor Produk (Gross Profit)</strong></td>
                  <td style={{ padding: 8, textAlign: 'right', border: '1px solid #000' }}><strong>{formatIDR(grossProfit)}</strong></td>
                </tr>
                <tr>
                  <td style={{ padding: 8, paddingLeft: 20, border: '1px solid #000' }}>- Belanja Pengadaan Barang / Purchase Orders (PO)</td>
                  <td style={{ padding: 8, textAlign: 'right', border: '1px solid #000', color: '#ef4444' }}>- {formatIDR(totalExpense)}</td>
                </tr>
                <tr style={{ background: '#f6ffed', borderTop: '2px solid #000', borderBottom: '2px double #000' }}>
                  <td style={{ padding: 10, border: '1px solid #000' }}><strong>ESTIMASI LABA OPERASIONAL BERSIH (NET INCOME)</strong></td>
                  <td style={{ padding: 10, textAlign: 'right', border: '1px solid #000' }}><strong>{formatIDR(netOperatingProfit)}</strong></td>
                </tr>
              </tbody>
            </table>
          );
        })()}

        {/* Corporate Sign-Off Section */}
        <div style={{ marginTop: 50, display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ width: 250, textAlign: 'center' }}>
            <Text block style={{ fontSize: 11 }}>Bandung, {dayjs().format('DD MMMM YYYY')}</Text>
            <Text strong block style={{ marginTop: 6, fontSize: 12 }}>Owner / Direktur Utama</Text>
            <div style={{ height: 60 }} />
            <div style={{ borderBottom: '1px solid #000', margin: '0 20px' }} />
            <Text block style={{ fontSize: 10, marginTop: 4, color: '#8A7A71' }}>Tanda Tangan & Stempel Resmi</Text>
          </div>
        </div>
      </div>

      {/* ─── MODAL EXPORT MASTER DIALOG ─── */}
      <Modal
        title={
          <div style={{ paddingBottom: 10 }}>
            <Title level={4} style={{ margin: 0, fontWeight: 800, color: token.colorPrimary }}>
              Unduh Rekap Laporan & Excel (.csv)
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Format unduhan Excel super rapi, ramah di-import, dan presisi.
            </Text>
          </div>
        }
        open={exportModalVisible}
        onCancel={() => setExportModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setExportModalVisible(false)} style={{ borderRadius: 6 }}>
            Batal
          </Button>,
          <Button
            key="export"
            type="primary"
            icon={<FileExcelOutlined />}
            onClick={handleExportExcel}
            style={{ borderRadius: 6, background: '#10b981', border: 'none' }}
          >
            Ekspor ke Excel
          </Button>
        ]}
        width={500}
      >
        <div style={{ padding: '10px 0' }}>
          <Text strong block style={{ marginBottom: 10 }}>Pilih Laporan Latar Belakang:</Text>
          <Radio.Group
            value={exportTargetTab}
            onChange={(e) => setExportTargetTab(e.target.value)}
            style={{ width: '100%' }}
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <Radio value="sales">
                <Space>
                  <ShoppingCartOutlined />
                  <Text>Rekap Penjualan & Transaksi Kasir</Text>
                </Space>
              </Radio>
              <Radio value="po">
                <Space>
                  <InboxOutlined />
                  <Text>Log Belanja Purchase Orders & Supplier</Text>
                </Space>
              </Radio>
              <Radio value="loyalty">
                <Space>
                  <GiftOutlined />
                  <Text>Data Loyalty & Sebaran Poin Member</Text>
                </Space>
              </Radio>
              <Radio value="finance">
                <Space>
                  <DollarOutlined />
                  <Text>Ringkasan P&L Keuangan & Pajak</Text>
                </Space>
              </Radio>
            </Space>
          </Radio.Group>
        </div>
      </Modal>

      {/* ── DETAIL TRANSACTION RECEIPT MODAL ── */}
      <Modal
        title={
          <div style={{ paddingBottom: 10 }}>
            <Title level={4} style={{ margin: 0, fontWeight: 800, color: token.colorPrimary }}>Struk Detail Transaksi</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>Invoice Code: {selectedTx?.transaction_code}</Text>
          </div>
        }
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)} size="large" style={{ borderRadius: 8 }}>
            Tutup
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            size="large"
            style={{ borderRadius: 8, background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)', border: 'none' }}
            onClick={() => {
              setPrintReceiptData(selectedTx);
            }}
          >
            Cetak Struk
          </Button>
        ]}
        width={650}
        bodyStyle={{ padding: '8px 24px' }}
        style={{ borderRadius: 12 }}
      >
        {selectedTx && (
          <div>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Text type="secondary" block>Cabang Outlet</Text>
                <Text strong style={{ fontSize: 15 }}>{selectedTx.branch?.name || 'Utama / Pusat'}</Text>
              </Col>
              <Col span={12} style={{ textAlign: 'right' }}>
                <Text type="secondary" block>Waktu Transaksi</Text>
                <Text strong>{dayjs(selectedTx.created_at).format('DD MMM YYYY, HH:mm:ss')}</Text>
              </Col>
            </Row>
            
            <Row gutter={[16, 16]} style={{ marginTop: 12 }}>
              <Col span={12}>
                <Text type="secondary" block>Petugas Kasir</Text>
                <Text strong>{selectedTx.cashier?.name || 'Kasir POS'}</Text>
              </Col>
              <Col span={12} style={{ textAlign: 'right' }}>
                <Text type="secondary" block>Pelanggan / Member</Text>
                <Text strong>{selectedTx.member?.name || '-'}</Text>
              </Col>
            </Row>

            <Divider style={{ margin: '16px 0' }} />

            <Title level={5} style={{ marginBottom: 12, fontWeight: 700 }}>Daftar Produk Dibeli</Title>
            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              <Table
                dataSource={selectedTx.items}
                rowKey="id"
                pagination={false}
                size="small"
                bordered
                columns={[
                  {
                    title: 'Nama Produk / Varian',
                    dataIndex: 'product_name',
                    key: 'product_name',
                    render: (name, rec) => (
                      <div>
                        <Text strong block>{name}</Text>
                        <Text type="secondary" style={{ fontSize: 11 }}>SKU: {rec.sku || '-'}</Text>
                      </div>
                    )
                  },
                  {
                    title: 'Qty',
                    dataIndex: 'quantity',
                    key: 'quantity',
                    align: 'center',
                    render: (qty) => `${parseFloat(qty)}`
                  },
                  {
                    title: 'Harga Satuan',
                    dataIndex: 'unit_price',
                    key: 'unit_price',
                    align: 'right',
                    render: (val) => formatIDR(val)
                  },
                  {
                    title: 'Subtotal',
                    dataIndex: 'total',
                    key: 'total',
                    align: 'right',
                    render: (val) => <Text strong>{formatIDR(val)}</Text>
                  }
                ]}
              />
            </div>

            <Divider style={{ margin: '16px 0' }} />

            <Row justify="end" gutter={[16, 8]}>
              <Col span={10} style={{ textAlign: 'right' }}>
                <Text type="secondary">Subtotal:</Text>
              </Col>
              <Col span={8} style={{ textAlign: 'right' }}>
                <Text strong>{formatIDR(selectedTx.subtotal)}</Text>
              </Col>
              
              {parseFloat(selectedTx.discount_amount) > 0 && (
                <>
                  <Col span={10} style={{ textAlign: 'right' }}>
                    <Text type="secondary">Diskon:</Text>
                  </Col>
                  <Col span={8} style={{ textAlign: 'right' }}>
                    <Text type="danger" strong>- {formatIDR(selectedTx.discount_amount)}</Text>
                  </Col>
                </>
              )}

              {parseFloat(selectedTx.point_value) > 0 && (
                <>
                  <Col span={10} style={{ textAlign: 'right' }}>
                    <Text type="secondary">Potongan Poin (-{Number(selectedTx.point_redeemed || 0).toLocaleString('id-ID')} Pts):</Text>
                  </Col>
                  <Col span={8} style={{ textAlign: 'right' }}>
                    <Text type="danger" strong>- {formatIDR(selectedTx.point_value)}</Text>
                  </Col>
                </>
              )}

              {parseFloat(selectedTx.point_earned) > 0 && (
                <>
                  <Col span={10} style={{ textAlign: 'right' }}>
                    <Text type="secondary">Poin Diperoleh:</Text>
                  </Col>
                  <Col span={8} style={{ textAlign: 'right' }}>
                    <Text style={{ color: '#52c41a' }} strong>+{selectedTx.point_earned} Pts</Text>
                  </Col>
                </>
              )}
              
              {parseFloat(selectedTx.tax_amount) > 0 && (
                <>
                  <Col span={10} style={{ textAlign: 'right' }}>
                    <Text type="secondary">Pajak:</Text>
                  </Col>
                  <Col span={8} style={{ textAlign: 'right' }}>
                    <Text strong>{formatIDR(selectedTx.tax_amount)}</Text>
                  </Col>
                </>
              )}

              <Col span={10} style={{ textAlign: 'right' }}>
                <Title level={4} style={{ margin: 0, fontWeight: 800 }}>
                  {Number(selectedTx.payments?.[0]?.payment_data?.admin_fee || 0) > 0 ? 'Total Belanja:' : 'Total Akhir:'}
                </Title>
              </Col>
              <Col span={8} style={{ textAlign: 'right' }}>
                <Title level={4} style={{ margin: 0, fontWeight: 800, color: token.colorPrimary }}>
                  {formatIDR(selectedTx.total)}
                </Title>
              </Col>

              {Number(selectedTx.payments?.[0]?.payment_data?.admin_fee || 0) > 0 && (
                <>
                  <Col span={10} style={{ textAlign: 'right', marginTop: 4 }}>
                    <Text type="secondary">Biaya Admin QRIS:</Text>
                  </Col>
                  <Col span={8} style={{ textAlign: 'right', marginTop: 4 }}>
                    <Text strong>{formatIDR(selectedTx.payments[0].payment_data.admin_fee)}</Text>
                  </Col>
                  
                  <Col span={10} style={{ textAlign: 'right', marginTop: 4 }}>
                    <Title level={4} style={{ margin: 0, fontWeight: 800 }}>Total Bayar:</Title>
                  </Col>
                  <Col span={8} style={{ textAlign: 'right', marginTop: 4 }}>
                    <Title level={4} style={{ margin: 0, fontWeight: 800, color: '#059669' }}>
                      {formatIDR(parseFloat(selectedTx.total) + parseFloat(selectedTx.payments[0].payment_data.admin_fee))}
                    </Title>
                  </Col>
                </>
              )}

              <Col span={10} style={{ textAlign: 'right', marginTop: 8 }}>
                <Text type="secondary">Dibayar:</Text>
              </Col>
              <Col span={8} style={{ textAlign: 'right', marginTop: 8 }}>
                <Text strong>{formatIDR(selectedTx.paid_amount)}</Text>
              </Col>

              <Col span={10} style={{ textAlign: 'right' }}>
                <Text type="secondary">Kembalian:</Text>
              </Col>
              <Col span={8} style={{ textAlign: 'right' }}>
                <Text strong>{formatIDR(selectedTx.change_amount)}</Text>
              </Col>
            </Row>

            <Divider style={{ margin: '16px 0' }} />

            <div className="page-toolbar">
              <div>
                <Text type="secondary" block style={{ fontSize: 11 }}>Metode Pembayaran:</Text>
                {selectedTx.payments && selectedTx.payments.length > 0 ? (
                  selectedTx.payments.map(p => (
                    <Tag color="blue" key={p.id} style={{ fontWeight: 600 }}>
                      {p.method === 'cash' ? 'TUNAI' : p.method === 'qris_manual' ? 'QRIS MANUAL' : p.method === 'qris_shared' ? 'QRIS TERPUSAT' : p.method === 'ipaymu' ? 'DUITKU / ONLINE' : p.method.toUpperCase()}
                    </Tag>
                  ))
                ) : (
                  <Tag color="green" style={{ fontWeight: 600 }}>TUNAI</Tag>
                )}
                {selectedTx.payments?.some(p => p.reference) && (
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary" block style={{ fontSize: 11 }}>No. Referensi:</Text>
                    {selectedTx.payments.filter(p => p.reference).map(p => (
                      <Tag color="purple" key={p.id} style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                        {p.reference}
                      </Tag>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <Text type="secondary" block style={{ fontSize: 11 }}>Keuntungan Bersih Transaksi:</Text>
                <Tag color="green" style={{ fontSize: 13, padding: '4px 12px', borderRadius: 6, fontWeight: 800 }}>
                  {formatIDR(selectedTx.profit)}
                </Tag>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {printReceiptData && (
        <PosPrintReceipt
          data={printReceiptData}
          storeSettings={storeSettings}
          onClose={() => setPrintReceiptData(null)}
        />
      )}
    </div>
  );
}
