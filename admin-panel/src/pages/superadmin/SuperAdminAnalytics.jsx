import React, { useState, useEffect } from 'react';
import { 
  Row, Col, Card, Statistic, Table, Button, Space, Tag, Typography, Spin, message, Input, Select, Tabs, Radio 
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
  ThunderboltOutlined,
  RiseOutlined,
  RobotOutlined,
  UserOutlined,
  SearchOutlined,
  AuditOutlined,
  FireOutlined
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

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;

export default function SuperAdminAnalytics() {
  const [activeTab, setActiveTab] = useState('business');
  const [loading, setLoading] = useState(false);

  // Business stats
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

  // AI Analytics state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStats, setAiStats] = useState({
    total_usage: 0,
    unique_merchants_count: 0,
    most_popular_ai: 'Belum Ada',
    success_rate: 100,
    feature_breakdown: [],
    usage_trend: [],
    top_ai_users: [],
    logs: { data: [], total: 0, current_page: 1 }
  });

  // AI Table Filters
  const [aiSearchText, setAiSearchText] = useState('');
  const [aiFeatureFilter, setAiFeatureFilter] = useState('');

  const fetchBusinessStats = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/stats');
      setStats(data);
    } catch (error) {
      message.error('Gagal memuat data statistik bisnis');
    } finally {
      setLoading(false);
    }
  };

  const fetchAiAnalytics = async (page = 1, search = '', feature = '') => {
    setAiLoading(true);
    try {
      const { data } = await axios.get('/super-admin/ai-analytics', {
        params: { page, search, feature_key: feature, per_page: 15 }
      });
      setAiStats(data);
    } catch (error) {
      message.error('Gagal memuat analitik penggunaan AI');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    fetchBusinessStats();
    fetchAiAnalytics();
  }, []);

  const formatRupiah = (val) => `Rp ${Number(val || 0).toLocaleString('id-ID')}`;

  // 1. Business Charts Data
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

  // 2. AI Charts Data
  const aiFeatureChartData = {
    labels: (aiStats.feature_breakdown || []).map((item) => item.feature_name),
    datasets: [
      {
        label: 'Jumlah Penggunaan Fitur AI',
        data: (aiStats.feature_breakdown || []).map((item) => item.count),
        backgroundColor: [
          'rgba(147, 51, 234, 0.85)',
          'rgba(16, 185, 129, 0.85)',
          'rgba(245, 158, 11, 0.85)',
          'rgba(59, 130, 246, 0.85)',
          'rgba(236, 72, 153, 0.85)',
        ],
        borderRadius: 8,
      },
    ],
  };

  const aiTrendChartData = {
    labels: (aiStats.usage_trend || []).map((item) => item.month),
    datasets: [
      {
        label: 'Total Penggunaan AI (Per Bulan)',
        data: (aiStats.usage_trend || []).map((item) => item.count),
        borderColor: '#8B5CF6',
        backgroundColor: 'rgba(139, 92, 246, 0.15)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#8B5CF6',
        pointRadius: 5,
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

  const aiLogsColumns = [
    {
      title: 'Waktu Perintah',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => dayjs(date).format('DD MMM YYYY, HH:mm:ss'),
    },
    {
      title: 'Pengguna / User',
      key: 'user',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <strong style={{ color: '#1e293b' }}>{r.user?.name || 'Sistem / Anonim'}</strong>
          <span style={{ fontSize: 11, color: '#64748b' }}>{r.user?.email || '-'}</span>
        </Space>
      ),
    },
    {
      title: 'Toko / Merchant',
      key: 'tenant',
      render: (_, r) => (
        <Tag color="purple" style={{ fontWeight: 600 }}>
          {r.tenant?.name || 'Superadmin Platform'}
        </Tag>
      ),
    },
    {
      title: 'Fitur AI',
      dataIndex: 'feature_name',
      key: 'feature_name',
      render: (text, r) => {
        let color = 'purple';
        if (r.feature_key === 'ai_scan') color = 'green';
        if (r.feature_key === 'cashier_voice') color = 'blue';
        if (r.feature_key === 'ai_analyst') color = 'orange';
        if (r.feature_key === 'ai_marketing') color = 'magenta';
        return (
          <Tag color={color} style={{ fontWeight: 700, borderRadius: 6 }}>
            <RobotOutlined style={{ marginRight: 4 }} />
            {text}
          </Tag>
        );
      },
    },
    {
      title: 'Ringkasan Aksi / Prompt',
      dataIndex: 'action_summary',
      key: 'action_summary',
      render: (text) => (
        <span style={{ fontSize: 12, color: '#334155', fontWeight: 500 }}>
          {text || 'Menjalankan proses kecerdasan buatan AI'}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'success' ? 'green' : 'red'} style={{ fontWeight: 700, borderRadius: 6 }}>
          {status === 'success' ? 'SUKSES' : 'GAGAL'}
        </Tag>
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1300, margin: '0 auto', padding: '4px' }}>
      {/* Top Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#0f172a' }}>
            📊 Laporan & Analitik Platform SuperAdmin
          </Title>
          <Paragraph type="secondary" style={{ margin: 0, fontSize: 14 }}>
            Monitoring omset bisnis, pendapatan langganan, dan laporan penggunaan fitur AI seluruh pengguna.
          </Paragraph>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => { fetchBusinessStats(); fetchAiAnalytics(); }} loading={loading || aiLoading}>
            Refresh Data
          </Button>
        </Space>
      </div>

      {/* Main Mode Tab Switcher */}
      <div style={{ marginBottom: 24 }}>
        <Radio.Group
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value)}
          optionType="button"
          buttonStyle="solid"
          size="large"
        >
          <Radio.Button value="business">
            <RiseOutlined /> 📈 Ikhtisar Bisnis & Finansial
          </Radio.Button>
          <Radio.Button value="ai_analytics">
            <RobotOutlined /> 🤖 Laporan Penggunaan AI
          </Radio.Button>
        </Radio.Group>
      </div>

      {/* TAB 1: BUSINESS & FINANCIAL OVERVIEW */}
      {activeTab === 'business' && (
        <>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '80px 0' }}>
              <Spin size="large" tip="Memuat analitik bisnis..." />
            </div>
          ) : (
            <>
              {/* KPI Cards */}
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

              {/* Charts Row 1 */}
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
                          plugins: { legend: { display: false } },
                          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                        }}
                      />
                    </div>
                  </Card>
                </Col>
              </Row>

              {/* Charts Row 2 */}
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
        </>
      )}

      {/* TAB 2: AI FEATURES USAGE ANALYTICS */}
      {activeTab === 'ai_analytics' && (
        <>
          {aiLoading && (aiStats.total_usage === 0) ? (
            <div style={{ textAlign: 'center', padding: '80px 0' }}>
              <Spin size="large" tip="Memuat data laporan penggunaan AI..." />
            </div>
          ) : (
            <>
              {/* AI KPI Cards */}
              <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                <Col xs={24} sm={12} md={6}>
                  <Card
                    bordered={false}
                    style={{
                      borderRadius: 16,
                      boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                      background: 'linear-gradient(135deg, #ffffff 0%, #faf5ff 100%)',
                      borderLeft: '4px solid #8b5cf6',
                    }}
                  >
                    <Statistic
                      title={<span style={{ fontSize: 13, fontWeight: 600, color: '#6d28d9' }}>TOTAL PEMAKAIAN AI</span>}
                      value={aiStats.total_usage}
                      prefix={<RobotOutlined style={{ color: '#8b5cf6', marginRight: 8 }} />}
                      valueStyle={{ fontWeight: 800, color: '#4c1d95', fontSize: 24 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                      Jumlah eksekusi perintah fitur AI oleh user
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
                      borderLeft: '4px solid #f59e0b',
                    }}
                  >
                    <Statistic
                      title={<span style={{ fontSize: 13, fontWeight: 600, color: '#b45309' }}>FITUR AI PALING FAVORIT</span>}
                      value={aiStats.most_popular_ai}
                      prefix={<FireOutlined style={{ color: '#f59e0b', marginRight: 8 }} />}
                      valueStyle={{ fontWeight: 800, color: '#78350f', fontSize: 16 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                      Fitur kecerdasan buatan paling sering dipakai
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
                      title={<span style={{ fontSize: 13, fontWeight: 600, color: '#0369a1' }}>MERCHANT AKTIF GUNA AI</span>}
                      value={aiStats.unique_merchants_count}
                      prefix={<ShopOutlined style={{ color: '#0284c7', marginRight: 8 }} />}
                      valueStyle={{ fontWeight: 800, color: '#0c4a6e', fontSize: 24 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                      Jumlah outlet/toko aktif memanfaatkan AI
                    </Text>
                  </Card>
                </Col>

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
                      title={<span style={{ fontSize: 13, fontWeight: 600, color: '#047857' }}>TINGKAT KEBERHASILAN (SUCCESS RATE)</span>}
                      value={aiStats.success_rate}
                      suffix="%"
                      prefix={<CheckCircleOutlined style={{ color: '#10b981', marginRight: 8 }} />}
                      valueStyle={{ fontWeight: 800, color: '#064e3b', fontSize: 24 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11, marginTop: 6, display: 'block' }}>
                      Respon pemrosesan AI terverifikasi sukses
                    </Text>
                  </Card>
                </Col>
              </Row>

              {/* AI Charts Section */}
              <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                <Col xs={24} lg={12}>
                  <Card
                    title={
                      <Space>
                        <BarChartOutlined style={{ color: '#8B5CF6', fontSize: 18 }} />
                        <span style={{ fontWeight: 700, fontSize: 15 }}>Frekuensi Pemakaian Berdasarkan Jenis Fitur AI</span>
                      </Space>
                    }
                    bordered={false}
                    style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', height: '100%' }}
                  >
                    <div style={{ height: 260 }}>
                      <Bar
                        data={aiFeatureChartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: { legend: { display: false } },
                          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                        }}
                      />
                    </div>
                  </Card>
                </Col>

                <Col xs={24} lg={12}>
                  <Card
                    title={
                      <Space>
                        <LineChartOutlined style={{ color: '#8B5CF6', fontSize: 18 }} />
                        <span style={{ fontWeight: 700, fontSize: 15 }}>Tren Penggunaan Fitur AI (6 Bulan Terakhir)</span>
                      </Space>
                    }
                    bordered={false}
                    style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', height: '100%' }}
                  >
                    <div style={{ height: 260 }}>
                      <Line
                        data={aiTrendChartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: { legend: { display: false } },
                          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                        }}
                      />
                    </div>
                  </Card>
                </Col>
              </Row>

              {/* AI Leaderboard & Audit Log */}
              <Card
                title={
                  <Space>
                    <AuditOutlined style={{ color: '#8B5CF6', fontSize: 18 }} />
                    <span style={{ fontWeight: 700, fontSize: 15 }}>Log Audit Penggunaan AI Lengkap Per User / Merchant</span>
                  </Space>
                }
                bordered={false}
                style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}
              >
                {/* Search & Filter Bar */}
                <Row gutter={16} style={{ marginBottom: 16 }}>
                  <Col xs={24} sm={12} md={10}>
                    <Input.Search
                      placeholder="Cari nama user, email, toko, atau ringkasan AI..."
                      allowClear
                      value={aiSearchText}
                      onChange={(e) => setAiSearchText(e.target.value)}
                      onSearch={(val) => fetchAiAnalytics(1, val, aiFeatureFilter)}
                      style={{ width: '100%' }}
                    />
                  </Col>
                  <Col xs={24} sm={12} md={8}>
                    <Select
                      placeholder="Filter Jenis Fitur AI"
                      allowClear
                      style={{ width: '100%' }}
                      onChange={(val) => {
                        setAiFeatureFilter(val || '');
                        fetchAiAnalytics(1, aiSearchText, val || '');
                      }}
                    >
                      <Option value="ai_scan">📸 Pemindai Produk AI (AI Scan)</Option>
                      <Option value="cashier_voice">🎙️ Perintah Suara Kasir AI (Voice)</Option>
                      <Option value="ai_analyst">📊 Smart Business AI Analyst</Option>
                      <Option value="ai_marketing">📧 Smart AI Marketing Blaster</Option>
                      <Option value="ai_poster">🖼️ Pembuat Poster Promo AI</Option>
                    </Select>
                  </Col>
                </Row>

                <div className="table-scroll-x">
                  <Table
                    columns={aiLogsColumns}
                    dataSource={aiStats.logs?.data || []}
                    rowKey="id"
                    loading={aiLoading}
                    pagination={{
                      current: aiStats.logs?.current_page || 1,
                      total: aiStats.logs?.total || 0,
                      pageSize: 15,
                      onChange: (page) => fetchAiAnalytics(page, aiSearchText, aiFeatureFilter),
                    }}
                  />
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
