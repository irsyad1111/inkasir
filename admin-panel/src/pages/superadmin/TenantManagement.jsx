import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, Select, Row, Col, Drawer, Divider, message, Card, Radio } from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined, EyeOutlined, CreditCardOutlined, StopOutlined, CheckCircleOutlined, KeyOutlined, LoginOutlined, ShopOutlined, TeamOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { useAuthStore } from '../../store/authStore';
import { useSearchParams, useNavigate } from 'react-router-dom';

const { Option } = Select;

export default function TenantManagement() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const openTenantId = searchParams.get('open_tenant_id');
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals / Drawer states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [plans, setPlans] = useState([]);
  const [subscriptionHistory, setSubscriptionHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Tab & Product states inside Drawer
  const [drawerTab, setDrawerTab] = useState('license'); // 'license' or 'products'
  const [tenantProducts, setTenantProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsPage, setProductsPage] = useState(1);
  const [productsSearch, setProductsSearch] = useState('');

  const [form] = Form.useForm();
  const [billForm] = Form.useForm();
  const [resetForm] = Form.useForm();

  const fetchTenants = async (page = 1, search = '', status = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/tenants', {
        params: { page, search, status, per_page: 15 }
      });
      setTenants(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal mengambil data toko');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const { data } = await axios.get('/super-admin/plans');
        setPlans(data);
      } catch (e) {}
    };
    fetchPlans();

    const searchParam = searchParams.get('search') || '';
    if (searchParam) {
      setSearchText(searchParam);
      fetchTenants(1, searchParam);
    } else {
      fetchTenants();
    }
  }, []);

  useEffect(() => {
    if (openTenantId && tenants.length > 0) {
      const t = tenants.find(item => item.id == openTenantId);
      if (t) {
        handleOpenDrawer(t);
      }
    }
  }, [openTenantId, tenants]);

  useEffect(() => {
    if (selectedTenant && drawerTab === 'products') {
      fetchTenantProducts(selectedTenant.id, productsPage, productsSearch);
    }
  }, [selectedTenant, drawerTab, productsPage]);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchTenants(1, value, statusFilter);
  };

  const handleStatusFilterChange = (value) => {
    setStatusFilter(value);
    fetchTenants(1, searchText, value);
  };

  // Add / Edit Tenant
  const handleOpenModal = (tenant = null) => {
    setSelectedTenant(tenant);
    if (tenant) {
      form.setFieldsValue({
        name: tenant.name,
        slug: tenant.slug,
        email: tenant.email,
        phone: tenant.phone,
        status: tenant.status,
      });
    } else {
      form.resetFields();
    }
    setIsModalOpen(true);
  };

  const handleSaveTenant = async (values) => {
    try {
      if (selectedTenant) {
        // Edit Tenant
        await axios.put(`/super-admin/tenants/${selectedTenant.id}`, values);
        message.success('Data toko berhasil diperbarui');
      } else {
        // Register Tenant Baru
        await axios.post('/super-admin/tenants', values);
        message.success('Toko baru berhasil dibuat');
      }
      setIsModalOpen(false);
      fetchTenants(currentPage, searchText, statusFilter);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data toko');
    }
  };

  // Suspend / Activate directly
  const handleToggleStatus = async (tenant) => {
    try {
      const { data } = await axios.post(`/super-admin/tenants/${tenant.id}/toggle-status`);
      message.success(data.message);
      fetchTenants(currentPage, searchText, statusFilter);
    } catch (error) {
      message.error('Gagal mengubah status toko');
    }
  };

  // Create Bill
  const handleOpenBillModal = (tenant) => {
    setSelectedTenant(tenant);
    const sub = tenant.active_subscription;
    billForm.setFieldsValue({
      subscription_plan_id: sub?.subscription_plan_id,
      billing_cycle: sub?.billing_cycle || 'monthly',
    });
    setIsBillModalOpen(true);
  };

  const handleSaveBilling = async (values) => {
    try {
      await axios.post(`/super-admin/tenants/${selectedTenant.id}/update-subscription`, values);
      message.success('Paket berlangganan toko berhasil diperbarui');
      setIsBillModalOpen(false);
      fetchTenants(currentPage, searchText, statusFilter);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal memperbarui paket.');
    }
  };

  const handleOpenDrawer = async (tenant) => {
    setSelectedTenant(tenant);
    setIsDrawerOpen(true);
    setDrawerTab('license');
    setHistoryLoading(true);
    setProductsPage(1);
    setProductsSearch('');

    try {
      const { data } = await axios.get(`/super-admin/tenants/${tenant.id}/subscription-history`);
      setSubscriptionHistory(data);
    } catch (e) {
      setSubscriptionHistory([]);
    } finally {
      setHistoryLoading(false);
    }

    fetchTenantProducts(tenant.id, 1, '');
  };

  const fetchTenantProducts = async (tenantId, page = 1, search = '') => {
    setProductsLoading(true);
    try {
      const { data } = await axios.get(`/super-admin/tenants/${tenantId}/products`, {
        params: { page, search, per_page: 10 }
      });
      setTenantProducts(data.data || []);
      setProductsTotal(data.total || 0);
      setProductsPage(data.current_page || 1);
    } catch (e) {
      setTenantProducts([]);
    } finally {
      setProductsLoading(false);
    }
  };

  const handleOpenResetModal = (tenant) => {
    setSelectedTenant(tenant);
    resetForm.resetFields();
    setIsResetModalOpen(true);
  };

  const handleResetPassword = async (values) => {
    try {
      await axios.post(`/super-admin/tenants/${selectedTenant.id}/reset-password`, values);
      message.success('Password admin toko berhasil direset.');
      setIsResetModalOpen(false);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal meriset password.');
    }
  };

  const handleImpersonate = (tenant) => {
    Modal.confirm({
      title: `Masuk Sebagai Admin Toko: ${tenant.name}?`,
      content: 'Sesi Anda saat ini akan dialihkan menjadi admin untuk toko ini. Anda dapat masuk kembali sebagai superadmin dengan melakukan logout lalu login ulang.',
      okText: 'Masuk',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          const { data } = await axios.post(`/super-admin/tenants/${tenant.id}/impersonate`);
          const { token, user } = data;
          
          // Simpan token ke defaults & state store
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          useAuthStore.setState({ user, token, isAuthenticated: true });
          
          message.success(`Berhasil masuk sebagai ${user.name}`);
          
          // Redirect ke admin dashboard
          window.location.href = '/admin/dashboard';
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal masuk sebagai admin toko.');
        }
      }
    });
  };

  const columns = [
    {
      title: 'Nama Outlet / Toko',
      key: 'name',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <strong>{record.name}</strong>
          <span style={{ fontSize: 12, color: '#888' }}>Slug: {record.slug}</span>
        </Space>
      )
    },
    {
      title: 'Owner Email',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: 'Telepon',
      dataIndex: 'phone',
      key: 'phone',
      render: (t) => t || '-',
    },
    {
      title: 'Paket Langganan',
      key: 'subscription',
      render: (_, record) => {
        const sub = record.active_subscription;
        if (!sub) return <Tag color="default">Tidak Ada Paket</Tag>;
        return (
          <Space direction="vertical" size={0}>
            <Tag color="blue" style={{ fontWeight: 600 }}>{sub.plan?.name}</Tag>
            <span style={{ fontSize: 11, color: '#666' }}>
              Hingga: {dayjs(sub.end_date).format('DD MMM YYYY')}
            </span>
          </Space>
        );
      }
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'green';
        if (status === 'suspended') color = 'red';
        if (status === 'trial') color = 'orange';
        if (status === 'expired') color = 'default';
        return <Tag color={color} style={{ textTransform: 'uppercase', fontWeight: 600 }}>{status}</Tag>;
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button type="text" icon={<EyeOutlined />} onClick={() => handleOpenDrawer(record)} title="Lihat Detail & Produk" />
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} title="Edit Profil" />
          <Button type="text" icon={<CreditCardOutlined style={{ color: '#1890ff' }} />} onClick={() => handleOpenBillModal(record)} title="Kelola Paket Langganan" />
          <Button type="text" icon={<KeyOutlined style={{ color: '#faad14' }} />} onClick={() => handleOpenResetModal(record)} title="Reset Password Admin" />
          <Button type="text" icon={<LoginOutlined style={{ color: '#52c41a' }} />} onClick={() => handleImpersonate(record)} title="Masuk ke Akun Toko" />
          <Button 
            type="text" 
            danger={record.status !== 'suspended'} 
            icon={record.status === 'suspended' ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : <StopOutlined />} 
            onClick={() => handleToggleStatus(record)} 
            title={record.status === 'suspended' ? 'Aktifkan' : 'Tangguhkan'}
          />
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div style={{ marginBottom: 16 }}>
        <Radio.Group
          value="/superadmin/tenants"
          onChange={(e) => navigate(e.target.value)}
          optionType="button"
          buttonStyle="solid"
          size="large"
        >
          <Radio.Button value="/superadmin/tenants">
            <ShopOutlined /> Manajemen Toko
          </Radio.Button>
          <Radio.Button value="/superadmin/users">
            <TeamOutlined /> Manajemen Users
          </Radio.Button>
        </Radio.Group>
      </div>

      <div className="page-toolbar">
        <div>
          <h2 style={{ margin: 0 }}>Daftar Toko / Outlet SaaS</h2>
          <p style={{ color: '#888', margin: 0 }}>Kelola toko/klien terdaftar, masa aktif lisensi, dan billing tagihan.</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal(null)}>
          Registrasi Toko Baru
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={10}>
            <Input.Search
              placeholder="Cari nama toko, email..."
              allowClear
              onSearch={handleSearch}
              style={{ width: '100%' }}
            />
          </Col>
          <Col span={6}>
            <Select
              placeholder="Filter Status"
              style={{ width: '100%' }}
              allowClear
              onChange={handleStatusFilterChange}
            >
              <Option value="trial">Trial</Option>
              <Option value="active">Active</Option>
              <Option value="suspended">Suspended</Option>
              <Option value="expired">Expired</Option>
            </Select>
          </Col>
        </Row>
      </Card>

      <div className="table-scroll-x">
        <Table
        columns={columns}
        dataSource={tenants}
        rowKey="id"
        loading={loading}
        scroll={{ x: 800 }}
        pagination={{
          current: currentPage,
          total: total,
          pageSize: 15,
          onChange: (page) => fetchTenants(page, searchText, statusFilter),
        }}
      />
    </div>

      {/* Modal Add / Edit Toko */}
      <Modal
        title={selectedTenant ? "Edit Profil Toko" : "Registrasi Toko Baru (Trial 14 Hari)"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={650}
      >
        <Form form={form} layout="vertical" onFinish={handleSaveTenant}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label="Nama Outlet / Bisnis" rules={[{ required: true, message: 'Wajib diisi!' }]}>
                <Input placeholder="Contoh: Toko Kopi Harum" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="email" label="Email Owner (Wajib)" rules={[{ required: true, type: 'email', message: 'Wajib diisi email valid!' }]}>
                <Input placeholder="owner@toko.com" disabled={!!selectedTenant} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="phone" label="No. Telepon / WhatsApp">
                <Input placeholder="0812xxxx" />
              </Form.Item>
            </Col>
            {selectedTenant && (
              <Col span={12}>
                <Form.Item name="status" label="Status" rules={[{ required: true }]}>
                  <Select>
                    <Option value="trial">Trial</Option>
                    <Option value="active">Active</Option>
                    <Option value="suspended">Suspended</Option>
                    <Option value="expired">Expired</Option>
                  </Select>
                </Form.Item>
              </Col>
            )}
          </Row>

          {!selectedTenant && (
            <div style={{ background: '#f5f5f5', padding: 16, borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 12, color: '#333' }}>Pilih Paket Berlangganan & Siklus Tagihan</div>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="plan_id" label="Paket Awal" rules={[{ required: true, message: 'Pilih paket!' }]}>
                    <Select placeholder="Pilih paket langganan">
                      {plans.map(p => <Option key={p.id} value={p.id}>{p.name} - Rp {Number(p.price_monthly).toLocaleString('id-ID')}/bln</Option>)}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="billing_cycle" label="Siklus Tagihan" initialValue="monthly" rules={[{ required: true }]}>
                    <Select>
                      <Option value="monthly">Bulanan</Option>
                      <Option value="yearly">Tahunan</Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </div>
          )}

          <Form.Item name="address" label="Alamat Bisnis">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Generate Bill */}
      <Modal
        title={`Buat Tagihan Langganan: ${selectedTenant?.name}`}
        open={isBillModalOpen}
        onCancel={() => setIsBillModalOpen(false)}
        onOk={() => billForm.submit()}
        width={500}
      >
        <Form form={billForm} layout="vertical" onFinish={handleSaveBilling}>
          <Form.Item name="plan_id" label="Pilih Paket Langganan" rules={[{ required: true }]}>
            <Select placeholder="Pilih paket">
              {plans.map(p => <Option key={p.id} value={p.id}>{p.name} (Max {p.max_branches} cabang)</Option>)}
            </Select>
          </Form.Item>

          <Form.Item name="billing_cycle" label="Siklus Pembayaran" initialValue="monthly" rules={[{ required: true }]}>
            <Select>
              <Option value="monthly">Bulanan</Option>
              <Option value="yearly">Tahunan</Option>
            </Select>
          </Form.Item>

          <Form.Item name="coupon_code" label="Kode Kupon Diskon (Opsional)">
            <Input placeholder="Contoh: PROMOAWAL" />
          </Form.Item>

          <Form.Item name="payment_method" label="Metode Pembayaran (Duitku)" initialValue="NQ" rules={[{ required: true }]}>
            <Select>
              <Option value="NQ">QRIS (Nobu QRIS)</Option>
              <Option value="BC">BCA Virtual Account</Option>
              <Option value="M2">Mandiri Virtual Account</Option>
              <Option value="BR">BRI Virtual Account</Option>
              <Option value="BT">Permata Virtual Account</Option>
              <Option value="IR">Indomaret</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Reset Password */}
      <Modal
        title={`Reset Password Admin Toko: ${selectedTenant?.name}`}
        open={isResetModalOpen}
        onCancel={() => setIsResetModalOpen(false)}
        onOk={() => resetForm.submit()}
        width={400}
      >
        <Form form={resetForm} layout="vertical" onFinish={handleResetPassword}>
          <Form.Item
            name="password"
            label="Password Baru"
            rules={[
              { required: true, message: 'Password baru wajib diisi!' },
              { min: 6, message: 'Password minimal 6 karakter!' }
            ]}
          >
            <Input.Password placeholder="Masukkan password baru" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Drawer Detail Toko & Produk */}
      <Drawer
        title={
          <Space>
            <ShopOutlined />
            <span>Detail Toko: {selectedTenant?.name}</span>
          </Space>
        }
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        width={650}
        extra={
          selectedTenant && (
            <Button
              type="primary"
              size="small"
              onClick={() => {
                setIsDrawerOpen(false);
                navigate(`/superadmin/tenants/${selectedTenant.id}`);
              }}
            >
              Halaman Detail Penuh
            </Button>
          )
        }
      >
        {selectedTenant && (
          <div>
            <Radio.Group
              value={drawerTab}
              onChange={(e) => setDrawerTab(e.target.value)}
              style={{ marginBottom: 16 }}
              buttonStyle="solid"
            >
              <Radio.Button value="license">Lisensi & Riwayat</Radio.Button>
              <Radio.Button value="products">Daftar Produk ({productsTotal})</Radio.Button>
            </Radio.Group>

            {drawerTab === 'license' ? (
              <div>
                <Card size="small" style={{ marginBottom: 16 }}>
                  <p><strong>Nama:</strong> {selectedTenant.name}</p>
                  <p><strong>Slug:</strong> {selectedTenant.slug}</p>
                  <p><strong>Email Owner:</strong> {selectedTenant.email}</p>
                  <p><strong>Telepon:</strong> {selectedTenant.phone || '-'}</p>
                  <p>
                    <strong>Status:</strong>{' '}
                    <Tag color={selectedTenant.status === 'active' ? 'green' : 'orange'}>
                      {selectedTenant.status?.toUpperCase()}
                    </Tag>
                  </p>
                </Card>

                <h4>Riwayat Langganan</h4>
                <Table
                  dataSource={subscriptionHistory}
                  rowKey="id"
                  loading={historyLoading}
                  pagination={false}
                  size="small"
                  columns={[
                    { title: 'Paket', dataIndex: ['plan', 'name'], key: 'plan', render: (val, r) => val || r.plan_name || 'Paket SaaS' },
                    { title: 'Siklus', dataIndex: 'billing_cycle', key: 'billing_cycle' },
                    { title: 'Status', dataIndex: 'status', key: 'status', render: (s) => <Tag color={s === 'active' ? 'green' : 'default'}>{s}</Tag> },
                    { title: 'Berakhir', dataIndex: 'end_date', key: 'end_date', render: (d) => d ? dayjs(d).format('DD MMM YYYY') : '-' },
                  ]}
                />
              </div>
            ) : (
              <div>
                <Input.Search
                  placeholder="Cari produk toko ini..."
                  allowClear
                  onSearch={(val) => {
                    setProductsSearch(val);
                    fetchTenantProducts(selectedTenant.id, 1, val);
                  }}
                  style={{ marginBottom: 16 }}
                />
                <Table
                  dataSource={tenantProducts}
                  rowKey="id"
                  loading={productsLoading}
                  size="small"
                  pagination={{
                    current: productsPage,
                    total: productsTotal,
                    pageSize: 10,
                    onChange: (page) => fetchTenantProducts(selectedTenant.id, page, productsSearch),
                  }}
                  columns={[
                    { title: 'Nama Produk', dataIndex: 'name', key: 'name' },
                    { title: 'SKU', dataIndex: 'sku', key: 'sku', render: (s) => s || '-' },
                    { title: 'Harga (Rp)', dataIndex: 'price', key: 'price', render: (p) => Number(p || 0).toLocaleString('id-ID') },
                    { title: 'Stok', dataIndex: 'stock', key: 'stock', render: (s) => s ?? '-' },
                  ]}
                />
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
