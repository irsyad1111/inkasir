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
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';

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
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>Dashboard SaaS Platform</Title>
        <Text type="secondary">Ikhtisar lisensi, pendapatan langganan, dan data toko aktif.</Text>
      </div>

      {/* Stats Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #1890ff', borderRadius: 8 }}>
            <Statistic
              title="Total Tenant Toko"
              value={stats.total_tenants}
              prefix={<ShopOutlined style={{ color: '#1890ff', marginRight: 8 }} />}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #52c41a', borderRadius: 8 }}>
            <Statistic
              title="Tenant Aktif"
              value={stats.active}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a', marginRight: 8 }} />}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #faad14', borderRadius: 8 }}>
            <Statistic
              title="Masa Ujicoba (Trial)"
              value={stats.trial}
              prefix={<ClockCircleOutlined style={{ color: '#faad14', marginRight: 8 }} />}
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderLeft: '4px solid #ff4d4f', borderRadius: 8 }}>
            <Statistic
              title="Ditangguhkan (Suspended)"
              value={stats.suspended}
              prefix={<StopOutlined style={{ color: '#ff4d4f', marginRight: 8 }} />}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      {/* Revenue and Alerts Stats */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={8}>
          <Card bordered={false} style={{ borderRadius: 8 }}>
            <Statistic
              title="Monthly Recurring Revenue (MRR)"
              value={stats.mrr}
              formatter={formatRupiah}
              prefix={<DollarCircleOutlined style={{ color: '#52c41a', marginRight: 8 }} />}
              loading={loading}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 8, display: 'block' }}>
              Estimasi omset bulanan dari paket aktif bulanan.
            </Text>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card bordered={false} style={{ borderRadius: 8 }}>
            <Statistic
              title="Annual Recurring Revenue (ARR)"
              value={stats.arr}
              formatter={formatRupiah}
              prefix={<DollarCircleOutlined style={{ color: '#13c2c2', marginRight: 8 }} />}
              loading={loading}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 8, display: 'block' }}>
              Estimasi omset tahunan dari paket aktif tahunan.
            </Text>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card bordered={false} style={{ borderRadius: 8 }}>
            <Statistic
              title="Lisensi Segera Habis (< 7 Hari)"
              value={stats.expiring_soon}
              valueStyle={{ color: stats.expiring_soon > 0 ? '#fa8c16' : 'inherit' }}
              prefix={<ExclamationCircleOutlined style={{ color: '#fa8c16', marginRight: 8 }} />}
              loading={loading}
            />
            <Text type="secondary" style={{ fontSize: 12, marginTop: 8, display: 'block' }}>
              Jumlah tenant yang masa aktifnya akan kedaluwarsa segera.
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Recent Tenant Table */}
      <Card
        title="Tenant Terbaru Mendaftar"
        bordered={false}
        style={{ borderRadius: 8 }}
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
