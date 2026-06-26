import React, { useState, useEffect } from 'react';
import { Table, Card, Button, Modal, Form, Input, Select, InputNumber, Switch, Tag, Space, Tabs, Row, Col, Statistic, Tooltip, message, Divider, Typography, Popconfirm } from 'antd';
import { UserAddOutlined, DollarOutlined, SolutionOutlined, CheckCircleOutlined, DeleteOutlined, EditOutlined, TransactionOutlined, CreditCardOutlined, BankOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;

export default function SalesManagement() {
  const [activeTab, setActiveTab] = useState('sales');
  const [salesList, setSalesList] = useState([]);
  const [commissionsList, setCommissionsList] = useState([]);
  const [withdrawalsList, setWithdrawalsList] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Modal states
  const [salesModalOpen, setSalesModalOpen] = useState(false);
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [editingSales, setEditingSales] = useState(null);
  const [settlingCommission, setSettlingCommission] = useState(null);
  const [settlingWithdrawal, setSettlingWithdrawal] = useState(null);
  
  const [salesForm] = Form.useForm();
  const [payoutForm] = Form.useForm();
  const [withdrawPayoutForm] = Form.useForm();

  // Load Sales List
  const fetchSales = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/sales-management');
      setSalesList(data);
    } catch (e) {
      message.error('Gagal mengambil data sales.');
    } finally {
      setLoading(false);
    }
  };

  // Load Commissions
  const fetchCommissions = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/sales-management/commissions');
      setCommissionsList(data);
    } catch (e) {
      message.error('Gagal mengambil data komisi.');
    } finally {
      setLoading(false);
    }
  };

  // Load Payout Requests
  const fetchWithdrawals = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/sales-management/withdrawals');
      setWithdrawalsList(data);
    } catch (e) {
      message.error('Gagal mengambil data pengajuan penarikan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'sales') {
      fetchSales();
    } else if (activeTab === 'commissions') {
      fetchCommissions();
    } else {
      fetchWithdrawals();
    }
  }, [activeTab]);

  // Handle Save Sales
  const handleSaveSales = async (values) => {
    const payload = { ...values };
    if (payload.commission_type === 'fixed') {
      payload.commission_value = 0;
    }
    
    try {
      if (editingSales) {
        // Update
        const { data } = await axios.put(`/super-admin/sales-management/${editingSales.id}`, payload);
        message.success(data.message || 'Data sales berhasil diperbarui.');
      } else {
        // Create
        const { data } = await axios.post('/super-admin/sales-management', payload);
        message.success(data.message || 'Sales baru berhasil didaftarkan.');
      }
      setSalesModalOpen(false);
      fetchSales();
    } catch (e) {
      message.error(e.response?.data?.message || 'Gagal menyimpan data sales.');
    }
  };

  // Handle Delete Sales
  const handleDeleteSales = async (id) => {
    try {
      const { data } = await axios.delete(`/super-admin/sales-management/${id}`);
      message.success(data.message || 'Sales berhasil dihapus.');
      fetchSales();
    } catch (e) {
      message.error('Gagal menghapus sales.');
    }
  };

  // Handle Payout Commission (manual individual merchant)
  const handlePayoutCommission = async (values) => {
    try {
      const { data } = await axios.post(`/super-admin/sales-management/commissions/${settlingCommission.id}/pay`, values);
      message.success(data.message || 'Komisi berhasil dicairkan.');
      setPayoutModalOpen(false);
      fetchCommissions();
    } catch (e) {
      message.error('Gagal memproses pencairan komisi.');
    }
  };

  // Open Withdraw Payout Modal
  const openWithdrawModal = (record) => {
    setSettlingWithdrawal(record);
    withdrawPayoutForm.resetFields();
    setWithdrawModalOpen(true);
  };

  // Handle Pay Withdrawal Request
  const handlePayWithdrawal = async (values) => {
    try {
      const { data } = await axios.post(`/super-admin/sales-management/withdrawals/${settlingWithdrawal.id}/pay`, values);
      message.success(data.message || 'Dana berhasil dicairkan.');
      setWithdrawModalOpen(false);
      fetchWithdrawals();
    } catch (e) {
      message.error('Gagal memproses pencairan penarikan dana.');
    }
  };

  // Open Create Sales Modal
  const openCreateModal = () => {
    setEditingSales(null);
    salesForm.resetFields();
    salesForm.setFieldsValue({
      commission_type: 'percentage',
      commission_value: 10,
    });
    setSalesModalOpen(true);
  };

  // Open Edit Sales Modal
  const openEditModal = (record) => {
    setEditingSales(record);
    salesForm.resetFields();
    salesForm.setFieldsValue({
      name: record.name,
      email: record.email,
      phone: record.phone,
      referral_code: record.sales_profile?.referral_code,
      commission_type: record.sales_profile?.commission_type || 'percentage',
      commission_value: record.sales_profile?.commission_value || 10,
      is_active: record.sales_profile?.is_active ?? true,
    });
    setSalesModalOpen(true);
  };

  // Open Payout Modal
  const openPayoutModal = (record) => {
    setSettlingCommission(record);
    payoutForm.resetFields();
    setPayoutModalOpen(true);
  };

  // Calculations for Statistics Cards
  const totalReferred = commissionsList.length;
  const pendingAmount = commissionsList
    .filter(c => c.status === 'pending')
    .reduce((sum, c) => sum + Number(c.amount), 0);
  const paidAmount = commissionsList
    .filter(c => c.status === 'paid')
    .reduce((sum, c) => sum + Number(c.amount), 0);

  const salesColumns = [
    {
      title: 'Nama Sales',
      dataIndex: 'name',
      key: 'name',
      render: (text, r) => (
        <div>
          <Text strong style={{ fontSize: 15 }}>{text}</Text>
          <div style={{ fontSize: 12, color: '#64748B' }}>{r.email}</div>
        </div>
      ),
    },
    {
      title: 'Telepon',
      dataIndex: 'phone',
      key: 'phone',
      render: (text) => text || '-',
    },
    {
      title: 'Kode Referral',
      key: 'referral_code',
      render: (_, r) => (
        <Tag color="volcano" style={{ fontWeight: 700, padding: '4px 10px', fontSize: 13, borderRadius: 6 }}>
          {r.sales_profile?.referral_code || '-'}
        </Tag>
      ),
    },
    {
      title: 'Konfigurasi Komisi',
      key: 'commission',
      render: (_, r) => {
        const type = r.sales_profile?.commission_type;
        const val = r.sales_profile?.commission_value || 0;
        if (type === 'percentage') {
          return <Tag color="blue">{val}% dari Paket</Tag>;
        } else if (type === 'fixed') {
          return <Tag color="cyan">100% Harga Paket</Tag>;
        } else {
          return <Tag color="purple">Rp {Number(val).toLocaleString('id-ID')} Flat</Tag>;
        }
      },
    },
    {
      title: 'Saldo Komisi',
      key: 'balances',
      render: (_, r) => (
        <div>
          <div style={{ marginBottom: 2 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>Pending: </Text>
            <Text strong style={{ color: '#EAB308', fontSize: 13 }}>
              Rp {Number(r.pending_balance || 0).toLocaleString('id-ID')}
            </Text>
          </div>
          <div>
            <Text type="secondary" style={{ fontSize: 11 }}>Cair: </Text>
            <Text strong style={{ color: '#16A34A', fontSize: 13 }}>
              Rp {Number(r.paid_balance || 0).toLocaleString('id-ID')}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Rekening Bank',
      key: 'bank',
      render: (_, r) => {
        const p = r.sales_profile;
        if (p?.bank_name) {
          return (
            <div>
              <Text strong>{p.bank_name}</Text>
              <div style={{ fontSize: 11 }}>No: {p.bank_account_number}</div>
              <div style={{ fontSize: 11, color: '#64748B' }}>A.n: {p.bank_account_name}</div>
            </div>
          );
        }
        return <Text type="secondary" style={{ fontSize: 12 }}>Belum Diisi</Text>;
      }
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, r) => (
        <Tag color={r.sales_profile?.is_active ? 'green' : 'red'}>
          {r.sales_profile?.is_active ? 'AKTIF' : 'NONAKTIF'}
        </Tag>
      ),
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, r) => (
        <Space size="middle">
          <Button type="text" icon={<EditOutlined />} onClick={() => openEditModal(r)} style={{ color: '#0284C7' }} />
          <Popconfirm
            title="Hapus akun sales?"
            description="Tindakan ini permanen dan tidak bisa dibatalkan."
            okText="Ya, Hapus"
            cancelText="Batal"
            onConfirm={() => handleDeleteSales(r.id)}
          >
            <Button type="text" icon={<DeleteOutlined />} style={{ color: '#EF4444' }} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const commissionColumns = [
    {
      title: 'Sales Referral',
      key: 'sales',
      render: (_, r) => (
        <div>
          <Text strong>{r.sales?.name || 'N/A'}</Text>
          <div style={{ fontSize: 11, color: '#64748B' }}>Ref: {r.sales?.sales_profile?.referral_code}</div>
        </div>
      ),
    },
    {
      title: 'Customer Toko',
      key: 'tenant',
      render: (_, r) => (
        <div>
          <Text strong>{r.tenant?.name || 'Deleted'}</Text>
          <div style={{ fontSize: 11, color: '#64748B' }}>
            Paket: {r.subscription?.plan?.name || 'Trial/Starter'} ({r.subscription?.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'})
          </div>
        </div>
      ),
    },
    {
      title: 'Nominal Bayar',
      key: 'price',
      render: (_, r) => {
        const amt = r.subscription?.final_amount || 0;
        return <Text>Rp {Number(amt).toLocaleString('id-ID')}</Text>;
      },
    },
    {
      title: 'Nominal Komisi',
      dataIndex: 'amount',
      key: 'amount',
      render: (amt) => (
        <Text strong style={{ color: '#16A34A', fontSize: 15 }}>
          Rp {Number(amt).toLocaleString('id-ID')}
        </Text>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'paid' ? 'green' : 'gold'} style={{ fontWeight: 600 }}>
          {status === 'paid' ? 'SUDAH CAIR' : 'PENDING'}
        </Tag>
      ),
    },
    {
      title: 'Tanggal Pembayaran',
      key: 'payout_date',
      render: (_, r) => {
        if (r.status === 'paid') {
          return (
            <div>
              <div style={{ fontSize: 12 }}>{new Date(r.paid_at).toLocaleDateString('id-ID')}</div>
              <Tooltip title={r.payment_receipt}>
                <Text type="secondary" style={{ fontSize: 11 }}>Resi: {r.payment_receipt?.substring(0, 15)}...</Text>
              </Tooltip>
            </div>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, r) => (
        r.status === 'pending' ? (
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => openPayoutModal(r)}
            style={{ borderRadius: 6, background: '#16A34A', border: 'none' }}
          >
            Selesaikan Transfer
          </Button>
        ) : (
          <Tag color="blue" icon={<CheckCircleOutlined />}>Selesai</Tag>
        )
      ),
    },
  ];

  const withdrawalColumns = [
    {
      title: 'Sales Agent',
      key: 'sales',
      render: (_, r) => (
        <div>
          <Text strong>{r.sales?.name || 'N/A'}</Text>
          <div style={{ fontSize: 11, color: '#64748B' }}>Email: {r.sales?.email}</div>
        </div>
      ),
    },
    {
      title: 'Nominal Penarikan',
      dataIndex: 'amount',
      key: 'amount',
      render: (amt) => (
        <Text strong style={{ color: '#10B981', fontSize: 16 }}>
          Rp {Number(amt).toLocaleString('id-ID')}
        </Text>
      ),
    },
    {
      title: 'Tujuan Rekening Transfer',
      key: 'bank',
      render: (_, r) => (
        <div>
          <Text strong>{r.bank_name}</Text>
          <div style={{ fontSize: 12 }}>No. Rek: <Text code>{r.bank_account_number}</Text></div>
          <div style={{ fontSize: 11, color: '#64748B' }}>A.n: {r.bank_account_name}</div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'completed' ? 'green' : 'gold'} style={{ fontWeight: 700 }}>
          {status === 'completed' ? 'SUDAH TRANSFER' : 'PENDING'}
        </Tag>
      ),
    },
    {
      title: 'Tanggal Pengajuan',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    },
    {
      title: 'Aksi / Settlement',
      key: 'action',
      render: (_, r) => (
        r.status === 'pending' ? (
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => openWithdrawModal(r)}
            style={{ borderRadius: 6, background: '#10B981', border: 'none' }}
          >
            Proses Transfer
          </Button>
        ) : (
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Transfer Sukses</div>
            <Text type="secondary" style={{ fontSize: 10 }}>Ref: {r.payment_receipt}</Text>
          </div>
        )
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '12px 0' }}>
      <div className="page-toolbar">
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Kemitraan Sales & Referral</Title>
          <Paragraph type="secondary" style={{ margin: 0 }}>
            Kelola data akun sales, konfigurasi komisi referal merchant, dan proses settlement pembayaran komisi secara instan.
          </Paragraph>
        </div>
        {activeTab === 'sales' && (
          <Button
            type="primary"
            icon={<UserAddOutlined />}
            onClick={openCreateModal}
            size="large"
            style={{
              borderRadius: 8,
              height: 44,
              fontWeight: 700,
              background: 'linear-gradient(135deg, #FF4D4F 0%, #FF7875 100%)',
              border: 'none',
              boxShadow: '0 4px 12px rgba(255, 77, 79, 0.3)',
            }}
          >
            Tambah Akun Sales
          </Button>
        )}
      </div>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)' }}>
            <Statistic
              title="Total Toko Referral"
              value={totalReferred}
              prefix={<SolutionOutlined style={{ color: '#FF4D4F' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)' }}>
            <Statistic
              title="Komisi Belum Dibayar"
              value={pendingAmount}
              precision={0}
              prefix={<DollarOutlined style={{ color: '#EAB308' }} />}
              formatter={(value) => `Rp ${Number(value).toLocaleString('id-ID')}`}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)' }}>
            <Statistic
              title="Komisi Sudah Dibayar"
              value={paidAmount}
              precision={0}
              prefix={<TransactionOutlined style={{ color: '#16A34A' }} />}
              formatter={(value) => `Rp ${Number(value).toLocaleString('id-ID')}`}
            />
          </Card>
        </Col>
      </Row>

      <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          size="large"
          items={[
            {
              key: 'sales',
              label: (
                <span>
                  <SolutionOutlined />
                  Kredensial Sales Kemitraan
                </span>
              ),
              children: (
                <div className="table-scroll-x">
                  <Table
                    dataSource={salesList}
                    columns={salesColumns}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 600 }}
                    pagination={{ pageSize: 10 }}
                    style={{ marginTop: 12 }}
                  />
                </div>
              ),
            },
            {
              key: 'withdrawals',
              label: (
                <span>
                  <CreditCardOutlined />
                  Pengajuan Tarik Saldo
                </span>
              ),
              children: (
                <div className="table-scroll-x">
                  <Table
                    dataSource={withdrawalsList}
                    columns={withdrawalColumns}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 600 }}
                    pagination={{ pageSize: 10 }}
                    style={{ marginTop: 12 }}
                  />
                </div>
              ),
            },
            {
              key: 'commissions',
              label: (
                <span>
                  <DollarOutlined />
                  Log Detail Komisi
                </span>
              ),
              children: (
                <div className="table-scroll-x">
                  <Table
                    dataSource={commissionsList}
                    columns={commissionColumns}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 600 }}
                    pagination={{ pageSize: 10 }}
                    style={{ marginTop: 12 }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* modal create/edit sales */}
      <Modal
        title={editingSales ? 'Edit Akun Sales' : 'Tambah Akun Sales Baru'}
        open={salesModalOpen}
        onCancel={() => setSalesModalOpen(false)}
        footer={null}
        destroyOnClose
        style={{ borderRadius: 12 }}
      >
        <Form form={salesForm} layout="vertical" onFinish={handleSaveSales} style={{ marginTop: 16 }}>
          <Form.Item name="name" label="Nama Lengkap Sales" rules={[{ required: true, message: 'Nama lengkap wajib diisi!' }]}>
            <Input size="large" placeholder="Contoh: Khoirul Anam" />
          </Form.Item>
          <Form.Item name="email" label="Alamat Email (Digunakan untuk Login)" rules={[{ required: true, type: 'email', message: 'Email tidak valid!' }]}>
            <Input size="large" placeholder="Contoh: sales@pos.id" />
          </Form.Item>
          <Form.Item name="phone" label="Nomor Telepon WhatsApp">
            <Input size="large" placeholder="Contoh: 081234567890" />
          </Form.Item>
          <Form.Item
            name="password"
            label={editingSales ? 'Ganti Password (Kosongkan jika tidak diubah)' : 'Password Akun'}
            rules={editingSales ? [] : [{ required: true, message: 'Password wajib diisi!' }]}
          >
            <Input.Password size="large" placeholder="Password minimal 8 karakter" />
          </Form.Item>
          <Divider style={{ margin: '16px 0' }} />
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="referral_code" label="Kode Referral Unik" rules={[{ required: true, message: 'Kode referral wajib diisi!' }]}>
                <Input size="large" placeholder="Contoh: KHOIRUL" style={{ textTransform: 'uppercase' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="commission_type" label="Tipe Komisi Kustom" rules={[{ required: true }]}>
                <Select size="large">
                  <Select.Option value="percentage">Persentase (%)</Select.Option>
                  <Select.Option value="fixed">Nominal (Berdasarkan Paket)</Select.Option>
                  <Select.Option value="flat">Bonus Flat</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.commission_type !== currentValues.commission_type}>
            {({ getFieldValue }) => {
              const type = getFieldValue('commission_type');
              const showVal = type !== 'fixed';
              
              if (!showVal && !editingSales) return null;
              
              return (
                <Row gutter={16}>
                  {showVal && (
                    <Col span={12}>
                      <Form.Item
                        name="commission_value"
                        label="Nilai Komisi"
                        rules={[{ required: true, message: 'Nilai wajib diisi!' }]}
                      >
                        <InputNumber size="large" style={{ width: '100%' }} min={0} placeholder="10 atau 50000" />
                      </Form.Item>
                    </Col>
                  )}
                  {editingSales && (
                    <Col span={12}>
                      <Form.Item name="is_active" label="Status Kemitraan" valuePropName="checked">
                        <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                      </Form.Item>
                    </Col>
                  )}
                </Row>
              );
            }}
          </Form.Item>
          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setSalesModalOpen(false)} size="large">Batal</Button>
              <Button type="primary" htmlType="submit" size="large" style={{ background: '#FF4D4F', border: 'none' }}>
                Simpan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* modal settle commission */}
      <Modal
        title="Konfirmasi Settlement / Pencairan Komisi"
        open={payoutModalOpen}
        onCancel={() => setPayoutModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {settlingCommission && (
          <div style={{ marginTop: 16 }}>
            <Paragraph>
              Anda akan menandai komisi untuk sales <Text strong>{settlingCommission.sales?.name}</Text> sejumlah{' '}
              <Text strong style={{ color: '#16A34A', fontSize: 16 }}>
                Rp {Number(settlingCommission.amount).toLocaleString('id-ID')}
              </Text>{' '}
              telah dibayarkan.
            </Paragraph>
            <Form form={payoutForm} layout="vertical" onFinish={handlePayoutCommission} style={{ marginTop: 16 }}>
              <Form.Item
                name="payment_receipt"
                label="Nomor Referensi Transaksi / Bukti Transfer (Opsional)"
                rules={[{ max: 255 }]}
              >
                <Input size="large" placeholder="Masukkan nomor referensi bank atau deskripsi" />
              </Form.Item>
              <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, marginBottom: 0 }}>
                <Space>
                  <Button onClick={() => setPayoutModalOpen(false)} size="large">Batal</Button>
                  <Button type="primary" htmlType="submit" size="large" style={{ background: '#16A34A', border: 'none' }}>
                    Tandai Telah Ditransfer
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>

      {/* modal settle withdrawal request */}
      <Modal
        title="Konfirmasi Pencairan Pengajuan Tarik Saldo"
        open={withdrawModalOpen}
        onCancel={() => setWithdrawModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {settlingWithdrawal && (
          <div style={{ marginTop: 16 }}>
            <Paragraph>
              Anda akan memproses pencairan dana untuk sales <Text strong>{settlingWithdrawal.sales?.name}</Text> sejumlah{' '}
              <Text strong style={{ color: '#10B981', fontSize: 18, display: 'block', margin: '4px 0' }}>
                Rp {Number(settlingWithdrawal.amount).toLocaleString('id-ID')}
              </Text>
            </Paragraph>
            
            <div style={{ background: '#F8FAFC', padding: 12, borderRadius: 8, border: '1px solid #E2E8F0', marginBottom: 20 }}>
              <Text strong style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Rekening Tujuan:</Text>
              <div>Bank: <Text strong>{settlingWithdrawal.bank_name}</Text></div>
              <div>No Rek: <Text code>{settlingWithdrawal.bank_account_number}</Text></div>
              <div>Atas Nama: <Text strong>{settlingWithdrawal.bank_account_name}</Text></div>
            </div>

            <Form form={withdrawPayoutForm} layout="vertical" onFinish={handlePayWithdrawal} style={{ marginTop: 16 }}>
              <Form.Item
                name="payment_receipt"
                label="Bukti Transfer / Nomor Referensi Bank"
                rules={[{ required: true, message: 'Harap isi bukti transfer atau nomor referensi bank!' }, { max: 255 }]}
              >
                <Input size="large" placeholder="Contoh: Transfer M-Banking Ref #99281" />
              </Form.Item>
              <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, marginBottom: 0 }}>
                <Space>
                  <Button onClick={() => setWithdrawModalOpen(false)} size="large">Batal</Button>
                  <Button type="primary" htmlType="submit" size="large" style={{ background: '#10B981', border: 'none', fontWeight: 700 }}>
                    Konfirmasi Telah Ditransfer
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}
