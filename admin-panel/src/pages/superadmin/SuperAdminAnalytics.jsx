import React, { useState, useEffect } from 'react';
import { 
  Row, Col, Card, Statistic, Table, Button, Space, Tag, Typography, Spin, message, DatePicker, Select 
} from 'antd';
import {
  ShopOutlined,
  CheckCircleOutlined,
  DollarCircleOutlined,
  LineChartOutlined,
  BarChartOutlined,
  PieChartOutlined,
  TrophyOutlined,
  ReloadOutlined,
  DownloadOutlined,
  ThunderboltOutlined,
  RiseOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  ArrowUpOutlined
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

export default function SuperAdminAnalytics() {
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    total_tenants: 0,
    active: 0,
    trial: 0,
    suspended: 0,
    expired: 0,
    mrr: 0,
    arr: 0,
    expiring_soon: 0,
    platform_gmv: 0,
    total_transactions_count: 0,
    registration_trend: [],
    revenue_trend: [],
    plan_distribution: [],
    top_merchants: [],
  });

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/stats');
      setStats(data);
    } catch (error) {
      message.error('Gagal memuat data analitik laporan Superadmin');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const formatRupiah = (val) => `Rp ${Number(val || 0).toLocaleString('id-ID')}`;

  // 1. Line Chart Data: Subscription Revenue Trend
  const revenueChartData = {
    labels: (stats.revenue_trend || []).map((item) => item.month),
    datasets: [
      {
        label: 'Pendapatan Langganan (Rp)',
        data: (stats.revenue_trend || []).map((item) => item.revenue),
        borderColor: '#FF4D4F',
        backgroundColor: 'rgba(255, 77, 79, 0.12)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#FF4D4F',
        pointRadius: 5,
      },
    ],
  };

  // 2. Bar Chart Data: New Merchant Registrations Trend
  const registrationChartData = {
    labels: (stats.registration_trend || []).map((item) => item.month),
    datasets: [
      {
        label: 'Merchant Baru Mendaftar',
        data: (stats.registration_trend || []).map((item) => item.count),
        backgroundColor: 'rgba(24, 144, 255, 0.85)',
        borderRadius: 8,
      },
    ],
  };

  // 3. Doughnut Chart Data: Plan Distribution
  const planChartData = {
    labels: (stats.plan_distribution || []).map((item) => item.name),
    datasets: [
      {
        data: (stats.plan_distribution || []).map((item) => item.count),
        backgroundColor: ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96', '#13c2c2'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const topMerchantsColumns = [
    {
      title: 'Merchant / Outlet',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <Space direction="vertical" size={0}>
          <strong style={{ color: '#1e293b', fontSize: 14 }}>{text}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>{record.email}</span>
        </Space>
      ),
    },
    {
      title: 'Total Transaksi Toko',
      dataIndex: 'total_sales',
      key: 'total_sales',
      render: (val) => <Tag color="blue" style={{ fontWeight: 700 }}>{val || 0} Transaksi</Tag>,
    },
    {
      title: 'Total Omset Toko (GMV)',
      dataIndex: 'total_gmv',
      key: 'total_gmv',
      render: (val) => <strong style={{ color: '#10B981', fontSize: 14 }}>{formatRupiah(val)}</strong>,
    },
  ];

  return (
    <div style={{ maxWidth: 1300, margin: '0 auto', padding: '4px' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#0f172a' }}>
            📊 Laporan & Analitik Platform SuperAdmin
          </Title>
          <Paragraph type="secondary" style={{ margin: 0, fontSize: 14 }}>
            Monitoring pertumbuhan merchant, omset transaksi (GMV), pendapatan langganan (MRR/ARR), dan distribusi paket.
          </Paragraph>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchAnalytics} loading={loading}>
            Refresh Data
          </Button>
        </Space>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '80px 0' }}>
          <Spin size="large" tip="Memuat laporan & analitik terbaru..." />
        </div>
      ) : (
        <>
          {/* Main Key Performance Indicator (KPI) Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} sm={12} md={6}>
              <Card
                bordered={false}
                style={{
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                  background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
                  borderLeft: '4px solid #10b981',
                }}
              >
                <Statistic
                  title={<span style={{ fontSize: 13, fontWeight: 600, color: '#047857' }}>PLATFORM TOTAL GMV</span>}
                  value={stats.platform_gmv}
                  formatter={formatRupiah}
                  prefix={<RiseOutlined style={{ color: '#10b981', marginRight: 8 }} />}
                  valueStyle={{ fontWeight: 800, color: '#064e3b', fontSize: 20 }}
                />
                <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                  Total omset transaksi penjualan seluruh toko
                </Text>
              </Card>
            </Col>

            <Col xs={24} sm={12} md={6}>
              <Card
                bordered={false}
                style={{
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                  background: 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 100%)',
                  borderLeft: '4px solid #0284c7',
                }}
              >
                <Statistic
                  title={<span style={{ fontSize: 13, fontWeight: 600, color: '#0369a1' }}>MRR (RECURRING BULANAN)</span>}
                  value={stats.mrr}
                  formatter={formatRupiah}
                  prefix={<DollarCircleOutlined style={{ color: '#0284c7', marginRight: 8 }} />}
                  valueStyle={{ fontWeight: 800, color: '#0c4a6e', fontSize: 20 }}
                />
                <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                  Estimasi pendapatan bulanan dari paket aktif
                </Text>
              </Card>
            </Col>

            <Col xs={24} sm={12} md={6}>
              <Card
                bordered={false}
                style={{
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                  background: 'linear-gradient(135deg, #ffffff 0%, #faf5ff 100%)',
                  borderLeft: '4px solid #7c3aed',
                }}
              >
                <Statistic
                  title={<span style={{ fontSize: 13, fontWeight: 600, color: '#6d28d9' }}>TOTAL MERCHANT TOKO</span>}
                  value={stats.total_tenants}
                  prefix={<ShopOutlined style={{ color: '#7c3aed', marginRight: 8 }} />}
                  valueStyle={{ fontWeight: 800, color: '#4c1d95', fontSize: 22 }}
                />
                <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                  {stats.active} Aktif | {stats.trial} Trial | {stats.suspended} Suspended
                </Text>
              </Card>
            </Col>

            <Col xs={24} sm={12} md={6}>
              <Card
                bordered={false}
                style={{
                  borderRadius: 16,
                  boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                  background: 'linear-gradient(135deg, #ffffff 0%, #fff7ed 100%)',
                  borderLeft: '4px solid #ea580c',
                }}
              >
                <Statistic
                  title={<span style={{ fontSize: 13, fontWeight: 600, color: '#c2410c' }}>TOTAL TRANSAKSI PLATFORM</span>}
                  value={stats.total_transactions_count}
                  prefix={<ThunderboltOutlined style={{ color: '#ea580c', marginRight: 8 }} />}
                  valueStyle={{ fontWeight: 800, color: '#7c2d12', fontSize: 22 }}
                />
                <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                  Jumlah transaksi terverifikasi di seluruh kasir
                </Text>
              </Card>
            </Col>
          </Row>

          {/* Charts Row 1: Subscription Revenue Trend & New Merchant Registrations */}
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} lg={14}>
              <Card
                title={
                  <Space>
                    <LineChartOutlined style={{ color: '#FF4D4F', fontSize: 18 }} />
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Tren Pendapatan Langganan SaaS (6 Bulan Terakhir)</span>
                  </Space>
                }
                bordered={false}
                style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', height: '100%' }}
              >
                <div style={{ height: 280 }}>
                  <Line
                    data={revenueChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          callbacks: {
                            label: (context) => ` Pendapatan: ${formatRupiah(context.raw)}`,
                          },
                        },
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          ticks: {
                            callback: (value) => `Rp ${(value / 1000).toLocaleString()}k`,
                          },
                        },
                      },
                    }}
                  />
                </div>
              </Card>
            </Col>

            <Col xs={24} lg={10}>
              <Card
                title={
                  <Space>
                    <BarChartOutlined style={{ color: '#1890ff', fontSize: 18 }} />
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Pendaftaran Merchant Baru</span>
                  </Space>
                }
                bordered={false}
                style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', height: '100%' }}
              >
                <div style={{ height: 280 }}>
                  <Bar
                    data={registrationChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                      },
                      scales: {
                        y: { beginAtZero: true, ticks: { precision: 0 } },
                      },
                    }}
                  />
                </div>
              </Card>
            </Col>
          </Row>

          {/* Charts Row 2: Plan Distribution & Top Performing Merchants */}
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={9}>
              <Card
                title={
                  <Space>
                    <PieChartOutlined style={{ color: '#722ed1', fontSize: 18 }} />
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Distribusi Paket Langganan Aktif</span>
                  </Space>
                }
                bordered={false}
                style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', height: '100%' }}
              >
                <div style={{ height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Doughnut
                    data={planChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
                      },
                    }}
                  />
                </div>
              </Card>
            </Col>

            <Col xs={24} lg={15}>
              <Card
                title={
                  <Space>
                    <TrophyOutlined style={{ color: '#faad14', fontSize: 18 }} />
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Top 5 Merchant dengan Omset GMV Tertinggi</span>
                  </Space>
                }
                bordered={false}
                style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', height: '100%' }}
              >
                <Table
                  columns={topMerchantsColumns}
                  dataSource={stats.top_merchants || []}
                  rowKey="id"
                  pagination={false}
                  size="middle"
                />
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
