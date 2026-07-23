import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Table, Tag, message, Typography, Button, Space } from 'antd';
import {
  ShopOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  StopOutlined,
  DollarCircleOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined,
  LineChartOutlined,
  BarChartOutlined,
  ThunderboltOutlined,
  RiseOutlined
} from '@ant-design/icons';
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
  Filler,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import axios from 'axios';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ChartTitle,
  Tooltip,
  Legend,
  Filler
);

const { Title, Text } = Typography;

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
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
  });
  const [recentTenants, setRecentTenants] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const [statsRes, tenantsRes] = await Promise.all([
        axios.get('/super-admin/stats'),
        axios.get('/super-admin/tenants', { params: { per_page: 5 } }),
      ]);
      setStats(statsRes.data);
      setRecentTenants(tenantsRes.data.data || []);
    } catch (error) {
      message.error('Gagal mengambil data statistik');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const formatRupiah = (val) => {
    return `Rp ${Number(val || 0).toLocaleString('id-ID')}`;
  };

  const revenueChartData = {
    labels: (stats.revenue_trend || []).map((item) => item.month),
    datasets: [
      {
        label: 'Pendapatan Langganan (Rp)',
        data: (stats.revenue_trend || []).map((item) => item.revenue),
        borderColor: '#FF4D4F',
        backgroundColor: 'rgba(255, 77, 79, 0.15)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const registrationChartData = {
    labels: (stats.registration_trend || []).map((item) => item.month),
    datasets: [
      {
        label: 'Pendaftaran Merchant',
        data: (stats.registration_trend || []).map((item) => item.count),
        backgroundColor: '#1890ff',
        borderRadius: 6,
      },
    ],
  };

  const columns = [
    {
      title: 'Nama Outlet / Toko',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Email Owner',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Paket Aktif',
      key: 'plan',
      render: (_, record) => {
        const plan = record.active_subscription?.plan;
        return plan ? <Tag color="blue">{plan.name}</Tag> : <Tag color="default">No Plan</Tag>;
      },
    },
    {
      title: 'Tgl Daftar',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => dayjs(date).format('DD MMM YYYY'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'default';
        if (status === 'active') color = 'green';
        if (status === 'trial') color = 'orange';
        if (status === 'suspended') color = 'red';
        if (status === 'expired') color = 'volcano';
        return <Tag color={color}>{status.toUpperCase()}</Tag>;
      },
    },
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Dashboard SaaS Platform</Title>
          <Text type="secondary">Ikhtisar lisensi, pendapatan langganan, dan data toko aktif.</Text>
        </div>
        <Button type="primary" size="large" icon={<LineChartOutlined />} onClick={() => navigate('/superadmin/analytics')} style={{ borderRadius: 10, fontWeight: 700, background: '#FF4D4F', borderColor: '#FF4D4F' }}>
          Laporan & Analitik Lengkap
        </Button>
      </div>

      {/* Stats Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #1890ff', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Total Tenant Toko"
              value={stats.total_tenants}
              prefix={<ShopOutlined style={{ color: '#1890ff', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #52c41a', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Tenant Aktif"
              value={stats.active}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #faad14', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Masa Ujicoba (Trial)"
              value={stats.trial}
              prefix={<ClockCircleOutlined style={{ color: '#faad14', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #ff4d4f', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Ditangguhkan (Suspended)"
              value={stats.suspended}
              prefix={<StopOutlined style={{ color: '#ff4d4f', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Revenue and Alerts Stats */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={6}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Monthly Recurring Revenue (MRR)"
              value={stats.mrr}
              formatter={formatRupiah}
              prefix={<DollarCircleOutlined style={{ color: '#52c41a', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800, fontSize: 18 }}
            />
            <Text type="secondary" style={{ fontSize: 11, marginTop: 4, display: 'block' }}>
              Estimasi omset bulanan dari paket aktif.
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={6}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Annual Recurring Revenue (ARR)"
              value={stats.arr}
              formatter={formatRupiah}
              prefix={<DollarCircleOutlined style={{ color: '#13c2c2', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800, fontSize: 18 }}
            />
            <Text type="secondary" style={{ fontSize: 11, marginTop: 4, display: 'block' }}>
              Estimasi omset tahunan dari paket aktif.
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={6}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Total GMV Omset Penjualan"
              value={stats.platform_gmv}
              formatter={formatRupiah}
              prefix={<RiseOutlined style={{ color: '#fa8c16', marginRight: 8 }} />}
              loading={loading}
              valueStyle={{ fontWeight: 800, fontSize: 18, color: '#fa8c16' }}
            />
            <Text type="secondary" style={{ fontSize: 11, marginTop: 4, display: 'block' }}>
              Total transaksi penjualan seluruh merchant.
            </Text>
          </Card>
        </Col>

        <Col xs={24} md={6}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
            <Statistic
              title="Lisensi Segera Habis (< 7 Hari)"
              value={stats.expiring_soon}
              valueStyle={{ color: stats.expiring_soon > 0 ? '#fa8c16' : 'inherit', fontWeight: 800 }}
              prefix={<ExclamationCircleOutlined style={{ color: '#fa8c16', marginRight: 8 }} />}
              loading={loading}
            />
            <Text type="secondary" style={{ fontSize: 11, marginTop: 4, display: 'block' }}>
              Merchant yang akan kedaluwarsa segera.
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Modern Interactive Charts Section */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <LineChartOutlined style={{ color: '#FF4D4F' }} />
                <span>Grafik Pendapatan Langganan SaaS</span>
              </Space>
            }
            bordered={false}
            style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
          >
            <div style={{ height: 250 }}>
              <Line
                data={revenueChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                }}
              />
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <BarChartOutlined style={{ color: '#1890ff' }} />
                <span>Pendaftaran Merchant Baru</span>
              </Space>
            }
            bordered={false}
            style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
          >
            <div style={{ height: 250 }}>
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

      {/* Recent Tenant Table */}
      <Card
        title="Tenant Terbaru Mendaftar"
        bordered={false}
        style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
        extra={
          <Button type="link" onClick={() => navigate('/superadmin/tenants')}>
            Lihat Semua Tenant <ArrowRightOutlined />
          </Button>
        }
      >
        <div className="table-scroll-x">
          <Table
            dataSource={recentTenants}
            columns={columns}
            rowKey="id"
            pagination={false}
            loading={loading}
            scroll={{ x: 600 }}
          />
        </div>
      </Card>
    </div>
  );
}
