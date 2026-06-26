import React, { useState, useEffect, useCallback } from 'react';
import { Row, Col, Card, Statistic, Typography, Select, DatePicker, Space, Spin, message } from 'antd';
import { DollarOutlined, ShoppingCartOutlined, UsergroupAddOutlined, AppstoreOutlined } from '@ant-design/icons';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title as ChartTitle,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import axios from 'axios';
import dayjs from 'dayjs';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ChartTitle,
  Tooltip,
  Legend
);

const { Title } = Typography;

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(undefined);
  // Default range: 30 hari terakhir
  const [dateRange, setDateRange] = useState([dayjs().subtract(29, 'day'), dayjs()]);
  const [summary, setSummary] = useState({
    total_revenue: 0,
    total_transactions: 0,
    total_items_sold: 0,
    average_order_value: 0,
    total_profit: 0,
    total_ppob_revenue: 0,
    total_ppob_transactions: 0,
  });
  const [trend, setTrend] = useState([]);
  const [totalMembers, setTotalMembers] = useState(0);

  // Fetch daftar cabang
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const res = await axios.get('/admin/branches/all');
        setBranches(res.data || []);
      } catch (err) {
        console.error('Gagal mengambil data cabang:', err);
      }
    };
    fetchBranches();
  }, []);

  // Fetch data dashboard
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [start, end] = dateRange;
      const params = {
        start_date: start.format('YYYY-MM-DD'),
        end_date: end.format('YYYY-MM-DD'),
        branch_id: selectedBranch,
      };

      const [summaryRes, trendRes, membersRes] = await Promise.all([
        axios.get('/admin/reports/transactions/summary', { params }),
        axios.get('/admin/reports/transactions/trend', { params }),
        axios.get('/admin/members', { params: { per_page: 1 } }),
      ]);

      setSummary(summaryRes.data || {
        total_revenue: 0,
        total_transactions: 0,
        total_items_sold: 0,
        average_order_value: 0,
        total_profit: 0,
        total_ppob_revenue: 0,
        total_ppob_transactions: 0,
      });

      setTrend(trendRes.data || []);
      setTotalMembers(membersRes.data?.total || 0);
    } catch (err) {
      console.error('Gagal mengambil data dashboard:', err);
      message.error('Gagal memuat data statistik terbaru');
    } finally {
      setLoading(false);
    }
  }, [selectedBranch, dateRange]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Format Mata Uang
  const formatIDR = (val) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  // Konfigurasi Chart Line (Pendapatan & Profit)
  const lineData = {
    labels: trend.map(t => dayjs(t.date).format('DD MMM')),
    datasets: [
      {
        label: 'Pendapatan',
        data: trend.map(t => t.revenue),
        borderColor: '#C23A00', // Warna merah bata utama
        backgroundColor: 'rgba(194, 58, 0, 0.1)',
        fill: true,
        tension: 0.4,
      },
      {
        label: 'Keuntungan Bersih',
        data: trend.map(t => t.profit),
        borderColor: '#10B981', // Hijau sukses
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const lineOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: false },
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  // Konfigurasi Chart Bar (Volume Transaksi)
  const barData = {
    labels: trend.map(t => dayjs(t.date).format('DD MMM')),
    datasets: [
      {
        label: 'Jumlah Transaksi',
        data: trend.map(t => t.transactions),
        backgroundColor: '#1890ff',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div>
      {/* Header & Filter */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <Title level={3} style={{ margin: 0 }}>Ringkasan Bisnis</Title>
        <Space wrap>
          <Select
            placeholder="Semua Outlet"
            style={{ width: 200 }}
            allowClear
            value={selectedBranch}
            onChange={(value) => setSelectedBranch(value)}
            options={[
              { value: undefined, label: 'Semua Outlet' },
              ...branches.map(b => ({ value: b.id, label: b.name }))
            ]}
          />
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(dates) => setDateRange(dates)}
            format="DD MMM YYYY"
            allowClear={false}
          />
        </Space>
      </div>

      <Spin spinning={loading} size="large">
        {/* Card Statistik */}
        <Row gutter={[24, 24]}>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Total Pendapatan"
                value={summary.total_revenue}
                formatter={(value) => formatIDR(value)}
                valueStyle={{ color: '#3f8600', fontWeight: 700 }}
                prefix={<DollarOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Transaksi POS"
                value={summary.total_transactions}
                valueStyle={{ color: '#1890ff', fontWeight: 700 }}
                prefix={<ShoppingCartOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Total Member"
                value={totalMembers}
                valueStyle={{ color: '#FF750F', fontWeight: 700 }}
                prefix={<UsergroupAddOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Trx PPOB Berhasil"
                value={summary.total_ppob_transactions}
                valueStyle={{ color: '#722ed1', fontWeight: 700 }}
                prefix={<AppstoreOutlined />}
              />
            </Card>
          </Col>
        </Row>

        {/* Grafik & Tren */}
        <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
          <Col xs={24} lg={16}>
            <Card title="Grafik Pendapatan & Keuntungan Harian" bordered={false} style={{ height: '100%' }}>
              {trend.length > 0 ? (
                <Line options={lineOptions} data={lineData} height={100} />
              ) : (
                <div style={{ padding: '40px 0', textAlign: 'center', color: '#999' }}>Tidak ada data pada periode ini</div>
              )}
            </Card>
          </Col>
          <Col xs={24} lg={8}>
            <Card title="Volume Transaksi Harian" bordered={false} style={{ height: '100%' }}>
              {trend.length > 0 ? (
                <Bar data={barData} options={{ responsive: true }} height={220} />
              ) : (
                <div style={{ padding: '40px 0', textAlign: 'center', color: '#999' }}>Tidak ada data pada periode ini</div>
              )}
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
}
