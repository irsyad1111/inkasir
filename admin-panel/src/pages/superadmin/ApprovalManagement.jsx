import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Select, Row, Col, Card, Statistic, message, Divider, Tabs, Badge } from 'antd';
import { 
  CheckCircleOutlined, 
  ClockCircleOutlined, 
  CloseCircleOutlined, 
  SearchOutlined, 
  SafetyCertificateOutlined, 
  DollarOutlined, 
  UserOutlined,
  ShoppingOutlined,
  AppstoreOutlined
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Option } = Select;

export default function ApprovalManagement() {
  const [activeTab, setActiveTab] = useState('packages');
  
  // Database pending counts for badges
  const [dbPendingCount, setDbPendingCount] = useState(0);
  const [dbModulesPendingCount, setDbModulesPendingCount] = useState(0);

  const fetchDbPendingCounts = async () => {
    try {
      const { data } = await axios.get('/super-admin/subscriptions/pending-count');
      setDbPendingCount(data.pending_subscriptions || 0);
      setDbModulesPendingCount(data.pending_modules || 0);
    } catch (e) {
      console.error('Error fetching db pending counts:', e);
    }
  };

  // Package Subscriptions state
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [totalPaidAmount, setTotalPaidAmount] = useState(0);

  // Module Subscriptions state
  const [modules, setModules] = useState([]);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [modulesTotal, setModulesTotal] = useState(0);
  const [modulesCurrentPage, setModulesCurrentPage] = useState(1);
  const [modulesSearchText, setModulesSearchText] = useState('');
  const [modulesStatusFilter, setModulesStatusFilter] = useState('');
  const [modulesPendingCount, setModulesPendingCount] = useState(0);
  const [modulesPaidAmount, setModulesPaidAmount] = useState(0);

  // Fetch package subscriptions
  const fetchSubscriptions = async (page = 1, search = '', status = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/subscriptions', {
        params: { page, search, status, per_page: 15 }
      });
      setSubscriptions(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);

      if (page === 1) {
        const pCount = (data.data || []).filter(s => s.status === 'pending').length;
        setPendingCount(pCount);
        const paidSum = (data.data || [])
          .filter(s => s.status === 'active' && s.payment_status === 'paid')
          .reduce((sum, curr) => sum + Number(curr.final_amount || 0), 0);
        setTotalPaidAmount(paidSum);
      }
    } catch (error) {
      message.error('Gagal mengambil daftar langganan / pembayaran');
    } finally {
      setLoading(false);
    }
  };

  // Fetch module activations
  const fetchModules = async (page = 1, search = '', status = '') => {
    setModulesLoading(true);
    try {
      const { data } = await axios.get('/super-admin/modules', {
        params: { page, search, status, per_page: 15 }
      });
      setModules(data.data || []);
      setModulesTotal(data.total || 0);
      setModulesCurrentPage(data.current_page || 1);

      if (page === 1) {
        const pCount = (data.data || []).filter(m => m.status === 'pending').length;
        setModulesPendingCount(pCount);
        const paidSum = (data.data || [])
          .filter(m => m.status === 'active' && m.payment_status === 'paid')
          .reduce((sum, curr) => sum + Number(curr.final_amount || 0), 0);
        setModulesPaidAmount(paidSum);
      }
    } catch (error) {
      message.error('Gagal mengambil daftar pembayaran modul');
    } finally {
      setModulesLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
    fetchModules();
    fetchDbPendingCounts();
  }, []);

  const handleSearch = (value) => {
    if (activeTab === 'packages') {
      setSearchText(value);
      fetchSubscriptions(1, value, statusFilter);
    } else {
      setModulesSearchText(value);
      fetchModules(1, value, modulesStatusFilter);
    }
  };

  const handleStatusFilterChange = (value) => {
    if (activeTab === 'packages') {
      setStatusFilter(value || '');
      fetchSubscriptions(1, searchText, value || '');
    } else {
      setModulesStatusFilter(value || '');
      fetchModules(1, modulesSearchText, value || '');
    }
  };

  const handleApprove = (record) => {
    Modal.confirm({
      title: 'Persetujuan Pembayaran Manual',
      content: (
        <div style={{ marginTop: 12 }}>
          <p>Apakah Anda yakin ingin menyetujui pembayaran manual ini?</p>
          <Card size="small" style={{ background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
            <p style={{ margin: '0 0 6px' }}><strong>Toko/Outlet:</strong> {record.tenant?.name}</p>
            <p style={{ margin: '0 0 6px' }}><strong>Owner Email:</strong> {record.tenant?.email}</p>
            <p style={{ margin: '0 0 6px' }}><strong>Paket:</strong> {record.plan?.name} ({record.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'})</p>
            <p style={{ margin: 0 }}><strong>Total Tagihan:</strong> <strong style={{ color: '#22c55e' }}>Rp {Number(record.final_amount).toLocaleString('id-ID')}</strong></p>
          </Card>
          <p style={{ marginTop: 12, color: '#64748b', fontSize: 12 }}>*Tindakan ini akan mengaktifkan lisensi toko seketika dan mengirimkan notifikasi WA sukses ke owner.</p>
        </div>
      ),
      okText: 'Setujui (ACC)',
      okButtonProps: { 
        style: { backgroundColor: '#22c55e', borderColor: '#22c55e', fontWeight: 600, borderRadius: 8 } 
      },
      cancelButtonProps: { style: { borderRadius: 8 } },
      cancelText: 'Batal',
      onOk: async () => {
        try {
          const { data } = await axios.post(`/super-admin/subscriptions/${record.id}/approve`);
          message.success(data.message || 'Pembayaran berhasil disetujui (ACC)');
          fetchSubscriptions(currentPage, searchText, statusFilter);
          fetchDbPendingCounts();
          window.dispatchEvent(new Event('pending-count-updated'));
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menyetujui pembayaran.');
        }
      }
    });
  };

  const handleApproveModule = (record) => {
    Modal.confirm({
      title: 'Persetujuan Pembayaran Modul Manual',
      content: (
        <div style={{ marginTop: 12 }}>
          <p>Apakah Anda yakin ingin menyetujui pembayaran manual untuk modul ini?</p>
          <Card size="small" style={{ background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
            <p style={{ margin: '0 0 6px' }}><strong>Toko/Outlet:</strong> {record.tenant?.name}</p>
            <p style={{ margin: '0 0 6px' }}><strong>Modul:</strong> {record.module_key === 'inwhatsapp' ? 'InWhatsApp Gateway' : record.module_key}</p>
            <p style={{ margin: '0 0 6px' }}><strong>Siklus:</strong> {record.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'}</p>
            <p style={{ margin: 0 }}><strong>Total Tagihan:</strong> <strong style={{ color: '#22c55e' }}>Rp {Number(record.final_amount).toLocaleString('id-ID')}</strong></p>
          </Card>
          <p style={{ marginTop: 12, color: '#64748b', fontSize: 12 }}>*Tindakan ini akan langsung mengaktifkan status modul untuk outlet bersangkutan.</p>
        </div>
      ),
      okText: 'Setujui (ACC)',
      okButtonProps: { 
        style: { backgroundColor: '#22c55e', borderColor: '#22c55e', fontWeight: 600, borderRadius: 8 } 
      },
      cancelButtonProps: { style: { borderRadius: 8 } },
      cancelText: 'Batal',
      onOk: async () => {
        try {
          const { data } = await axios.post(`/super-admin/modules/${record.id}/approve`);
          message.success(data.message || 'Pembayaran modul berhasil disetujui (ACC)');
          fetchModules(modulesCurrentPage, modulesSearchText, modulesStatusFilter);
          fetchDbPendingCounts();
          window.dispatchEvent(new Event('pending-count-updated'));
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menyetujui pembayaran modul.');
        }
      }
    });
  };

  const packageColumns = [
    {
      title: 'Outlet / Tenant',
      key: 'tenant',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <strong style={{ color: '#1e293b', fontSize: 14 }}>{r.tenant?.name || 'Toko Tidak Dikenal'}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>Owner: {r.tenant?.email}</span>
          <span style={{ fontSize: 11, color: '#94a3b8' }}>Telp: {r.tenant?.phone || '-'}</span>
        </Space>
      )
    },
    {
      title: 'Paket & Siklus',
      key: 'plan',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <Tag color="purple" style={{ fontWeight: 600, borderRadius: 6 }}>{r.plan?.name || 'Paket'}</Tag>
          <span style={{ fontSize: 12, color: '#475569', textTransform: 'capitalize' }}>
            Siklus: {r.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'}
          </span>
        </Space>
      )
    },
    {
      title: 'Merchant Ref / Kupon',
      key: 'payment_ref',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#334155', fontWeight: 600 }}>
            {r.payment_ref || '-'}
          </span>
          {r.coupon_code && (
            <Tag color="cyan" style={{ fontSize: 10, borderRadius: 4, marginTop: 2 }}>Kupon: {r.coupon_code}</Tag>
          )}
        </Space>
      )
    },
    {
      title: 'Total Pembayaran',
      key: 'amount',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <strong style={{ color: '#0f172a', fontSize: 14 }}>Rp {Number(r.final_amount).toLocaleString('id-ID')}</strong>
          {Number(r.discount_amount) > 0 && (
            <span style={{ fontSize: 11, color: '#ef4444', textDecoration: 'line-through' }}>
              Diskon: Rp {Number(r.discount_amount).toLocaleString('id-ID')}
            </span>
          )}
        </Space>
      )
    },
    {
      title: 'Masa Berlaku',
      key: 'dates',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontSize: 12, color: '#334155' }}>
            Mulai: {r.start_date ? dayjs(r.start_date).format('DD MMM YYYY') : '-'}
          </span>
          <span style={{ fontSize: 12, color: '#ef4444', fontWeight: 500 }}>
            Hingga: {r.end_date ? dayjs(r.end_date).format('DD MMM YYYY') : '-'}
          </span>
        </Space>
      )
    },
    {
      title: 'Status Langganan',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'default';
        let icon = null;
        if (status === 'active') { color = 'green'; icon = <CheckCircleOutlined />; }
        if (status === 'pending') { color = 'orange'; icon = <ClockCircleOutlined />; }
        if (status === 'cancelled') { color = 'red'; icon = <CloseCircleOutlined />; }
        return <Tag color={color} icon={icon} style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px' }}>{status.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Status Bayar',
      key: 'payment_status',
      render: (_, r) => {
        const paid = r.payment_status === 'paid';
        return (
          <Space direction="vertical" size={0}>
            <Tag color={paid ? 'blue' : 'volcano'} style={{ borderRadius: 6, fontWeight: 600 }}>
              {paid ? 'LUNAS (PAID)' : 'BELUM BAYAR'}
            </Tag>
            {r.paid_at && (
              <span style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>
                Lunas: {dayjs(r.paid_at).format('DD MMM YY, HH:mm')}
              </span>
            )}
          </Space>
        );
      }
    },
    {
      title: 'Aksi Approval',
      key: 'action',
      render: (_, record) => {
        if (record.status === 'pending') {
          return (
            <Button
              type="primary"
              size="small"
              icon={<SafetyCertificateOutlined />}
              onClick={() => handleApprove(record)}
              style={{ backgroundColor: '#22c55e', borderColor: '#22c55e', borderRadius: 8, fontWeight: 600 }}
            >
              Setujui (ACC)
            </Button>
          );
        }
        return <span style={{ color: '#94a3b8', fontSize: 12 }}>Selesai</span>;
      }
    }
  ];

  const moduleColumns = [
    {
      title: 'Outlet / Tenant',
      key: 'tenant',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <strong style={{ color: '#1e293b', fontSize: 14 }}>{r.tenant?.name || 'Toko Tidak Dikenal'}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>Owner: {r.tenant?.email}</span>
          <span style={{ fontSize: 11, color: '#94a3b8' }}>Telp: {r.tenant?.phone || '-'}</span>
        </Space>
      )
    },
    {
      title: 'Modul & Siklus',
      key: 'module',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <Tag color="cyan" style={{ fontWeight: 600, borderRadius: 6 }}>
            {r.module_key === 'inwhatsapp' ? 'InWhatsApp Gateway' : r.module_key}
          </Tag>
          <span style={{ fontSize: 12, color: '#475569', textTransform: 'capitalize' }}>
            Siklus: {r.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'}
          </span>
        </Space>
      )
    },
    {
      title: 'Merchant Ref',
      key: 'payment_ref',
      render: (_, r) => (
        <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#334155', fontWeight: 600 }}>
          {r.payment_ref || '-'}
        </span>
      )
    },
    {
      title: 'Total Tagihan',
      key: 'amount',
      render: (_, r) => (
        <strong style={{ color: '#0f172a', fontSize: 14 }}>Rp {Number(r.final_amount).toLocaleString('id-ID')}</strong>
      )
    },
    {
      title: 'Masa Berlaku',
      key: 'dates',
      render: (_, r) => (
        <span style={{ fontSize: 12, color: '#ef4444', fontWeight: 500 }}>
          Hingga: {r.expires_at ? dayjs(r.expires_at).format('DD MMM YYYY') : '-'}
        </span>
      )
    },
    {
      title: 'Status Modul',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'default';
        let icon = null;
        if (status === 'active') { color = 'green'; icon = <CheckCircleOutlined />; }
        if (status === 'pending') { color = 'orange'; icon = <ClockCircleOutlined />; }
        if (status === 'inactive') { color = 'red'; icon = <CloseCircleOutlined />; }
        return <Tag color={color} icon={icon} style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px' }}>{status.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Status Bayar',
      key: 'payment_status',
      render: (_, r) => {
        const paid = r.payment_status === 'paid';
        return (
          <Space direction="vertical" size={0}>
            <Tag color={paid ? 'blue' : 'volcano'} style={{ borderRadius: 6, fontWeight: 600 }}>
              {paid ? 'LUNAS (PAID)' : 'BELUM BAYAR'}
            </Tag>
            {r.paid_at && (
              <span style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>
                Lunas: {dayjs(r.paid_at).format('DD MMM YY, HH:mm')}
              </span>
            )}
          </Space>
        );
      }
    },
    {
      title: 'Aksi Approval',
      key: 'action',
      render: (_, record) => {
        if (record.status === 'pending') {
          return (
            <Button
              type="primary"
              size="small"
              icon={<SafetyCertificateOutlined />}
              onClick={() => handleApproveModule(record)}
              style={{ backgroundColor: '#22c55e', borderColor: '#22c55e', borderRadius: 8, fontWeight: 600 }}
            >
              Setujui (ACC)
            </Button>
          );
        }
        return <span style={{ color: '#94a3b8', fontSize: 12 }}>Selesai</span>;
      }
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      {/* Page Toolbar */}
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>Persetujuan Pembayaran Manual</h2>
          <p style={{ color: '#64748b', margin: 0 }}>Kelola riwayat langganan paket dan persetujuan billing manual modul add-on.</p>
        </div>
      </div>

      <Tabs 
        activeKey={activeTab} 
        onChange={(key) => setActiveTab(key)}
        type="line"
        size="large"
        items={[
          {
            key: 'packages',
            label: (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <ShoppingOutlined />
                <span>Pembayaran Paket Langganan</span>
                {dbPendingCount > 0 && (
                  <Badge 
                    count={dbPendingCount} 
                    size="small" 
                    style={{ backgroundColor: '#FF4D4F', color: '#fff', boxShadow: 'none' }} 
                  />
                )}
              </span>
            ),
            children: (
              <div>
                {/* Metrics Section */}
                <Row gutter={16} style={{ marginBottom: 20, marginTop: 12 }}>
                  <Col span={8}>
                    <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #FFF8F2)' }}>
                      <Statistic
                        title="Menunggu Persetujuan (Pending)"
                        value={pendingCount}
                        valueStyle={{ color: '#f59e0b', fontWeight: 800 }}
                        prefix={<ClockCircleOutlined />}
                      />
                    </Card>
                  </Col>
                  <Col span={8}>
                    <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #F0FDF4)' }}>
                      <Statistic
                        title="Total Nominal Lunas Halaman Ini"
                        value={totalPaidAmount}
                        precision={0}
                        valueStyle={{ color: '#22c55e', fontWeight: 800 }}
                        prefix="Rp"
                      />
                    </Card>
                  </Col>
                  <Col span={8}>
                    <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #EEF2FF)' }}>
                      <Statistic
                        title="Total Transaksi Masuk"
                        value={total}
                        valueStyle={{ color: '#4f46e5', fontWeight: 800 }}
                        prefix={<DollarOutlined />}
                      />
                    </Card>
                  </Col>
                </Row>

                {/* Filter Section */}
                <Card style={{ marginBottom: 16, borderRadius: 12 }}>
                  <Row gutter={16}>
                    <Col span={10}>
                      <Input.Search
                        placeholder="Cari nama toko, email, merchant ref..."
                        allowClear
                        onSearch={handleSearch}
                        style={{ width: '100%' }}
                      />
                    </Col>
                    <Col span={6}>
                      <Select
                        placeholder="Filter Status Langganan"
                        style={{ width: '100%' }}
                        allowClear
                        onChange={handleStatusFilterChange}
                        value={statusFilter || undefined}
                      >
                        <Option value="pending">Pending (Menunggu Persetujuan)</Option>
                        <Option value="active">Active (Aktif)</Option>
                        <Option value="cancelled">Cancelled (Batal / Expired)</Option>
                      </Select>
                    </Col>
                  </Row>
                </Card>

                {/* Table Section */}
                <div className="table-scroll-x" style={{ background: '#fff', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', padding: 12 }}>
                  <Table
                    columns={packageColumns}
                    dataSource={subscriptions}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 1000 }}
                    pagination={{
                      current: currentPage,
                      total: total,
                      pageSize: 15,
                      onChange: (page) => fetchSubscriptions(page, searchText, statusFilter),
                    }}
                  />
                </div>
              </div>
            )
          },
          {
            key: 'modules',
            label: (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <AppstoreOutlined />
                <span>Pembayaran Modul Add-on</span>
                {dbModulesPendingCount > 0 && (
                  <Badge 
                    count={dbModulesPendingCount} 
                    size="small" 
                    style={{ backgroundColor: '#FF4D4F', color: '#fff', boxShadow: 'none' }} 
                  />
                )}
              </span>
            ),
            children: (
              <div>
                {/* Metrics Section */}
                <Row gutter={16} style={{ marginBottom: 20, marginTop: 12 }}>
                  <Col span={8}>
                    <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #FFF8F2)' }}>
                      <Statistic
                        title="Modul Menunggu Persetujuan"
                        value={modulesPendingCount}
                        valueStyle={{ color: '#f59e0b', fontWeight: 800 }}
                        prefix={<ClockCircleOutlined />}
                      />
                    </Card>
                  </Col>
                  <Col span={8}>
                    <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #F0FDF4)' }}>
                      <Statistic
                        title="Nominal Modul Lunas Halaman Ini"
                        value={modulesPaidAmount}
                        precision={0}
                        valueStyle={{ color: '#22c55e', fontWeight: 800 }}
                        prefix="Rp"
                      />
                    </Card>
                  </Col>
                  <Col span={8}>
                    <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #EEF2FF)' }}>
                      <Statistic
                        title="Total Transaksi Modul"
                        value={modulesTotal}
                        valueStyle={{ color: '#4f46e5', fontWeight: 800 }}
                        prefix={<DollarOutlined />}
                      />
                    </Card>
                  </Col>
                </Row>

                {/* Filter Section */}
                <Card style={{ marginBottom: 16, borderRadius: 12 }}>
                  <Row gutter={16}>
                    <Col span={10}>
                      <Input.Search
                        placeholder="Cari nama toko, email, merchant ref..."
                        allowClear
                        onSearch={handleSearch}
                        style={{ width: '100%' }}
                      />
                    </Col>
                    <Col span={6}>
                      <Select
                        placeholder="Filter Status Modul"
                        style={{ width: '100%' }}
                        allowClear
                        onChange={handleStatusFilterChange}
                        value={modulesStatusFilter || undefined}
                      >
                        <Option value="pending">Pending (Menunggu Persetujuan)</Option>
                        <Option value="active">Active (Aktif)</Option>
                        <Option value="inactive">Inactive (Batal / Expired)</Option>
                      </Select>
                    </Col>
                  </Row>
                </Card>

                {/* Table Section */}
                <div className="table-scroll-x" style={{ background: '#fff', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', padding: 12 }}>
                  <Table
                    columns={moduleColumns}
                    dataSource={modules}
                    rowKey="id"
                    loading={modulesLoading}
                    scroll={{ x: 1000 }}
                    pagination={{
                      current: modulesCurrentPage,
                      total: modulesTotal,
                      pageSize: 15,
                      onChange: (page) => fetchModules(page, modulesSearchText, modulesStatusFilter),
                    }}
                  />
                </div>
              </div>
            )
          }
        ]}
      />
    </div>
  );
}
