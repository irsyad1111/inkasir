import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Table, Button, Tag, Space, Typography, Card as AntCard, message, Divider, Tooltip, Modal, Form, Input, Tabs } from 'antd';
import { ShareAltOutlined, CopyOutlined, CheckCircleOutlined, UsergroupAddOutlined, DollarOutlined, HistoryOutlined, PayCircleOutlined, LogoutOutlined, BankOutlined, PlusOutlined, CreditCardOutlined } from '@ant-design/icons';
import { useAuthStore } from '../../store/authStore';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;

export default function SalesDashboard() {
  const { logout, user } = useAuthStore();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  
  const [bankForm] = Form.useForm();

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/sales/dashboard');
      setData(res.data);
    } catch (e) {
      message.error('Gagal mengambil data dasbor sales.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleCopyLink = () => {
    if (!data?.profile?.referral_code) return;
    const refLink = `${window.location.origin}/daftar?ref=${data.profile.referral_code}`;
    navigator.clipboard.writeText(refLink);
    setCopied(true);
    message.success('Link referral berhasil disalin!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogout = async () => {
    try {
      await logout();
      window.location.href = '/login';
    } catch (e) {
      message.error('Gagal keluar.');
    }
  };

  // Open Bank Details Modal
  const openBankModal = () => {
    bankForm.setFieldsValue({
      bank_name: data?.profile?.bank_name || '',
      bank_account_number: data?.profile?.bank_account_number || '',
      bank_account_name: data?.profile?.bank_account_name || '',
    });
    setBankModalOpen(true);
  };

  // Handle Save Bank Account
  const handleSaveBank = async (values) => {
    try {
      const res = await axios.post('/sales/bank-account', values);
      message.success(res.data.message || 'Rekening bank berhasil disimpan.');
      setBankModalOpen(false);
      fetchDashboardData();
    } catch (e) {
      message.error(e.response?.data?.message || 'Gagal menyimpan rekening bank.');
    }
  };

  // Handle Payout Withdrawal Request
  const handleWithdrawRequest = async () => {
    try {
      const res = await axios.post('/sales/withdraw');
      message.success(res.data.message || 'Pengajuan penarikan berhasil dikirim.');
      setWithdrawModalOpen(false);
      fetchDashboardData();
    } catch (e) {
      message.error(e.response?.data?.message || 'Gagal mengajukan penarikan dana.');
    }
  };

  const customerColumns = [
    {
      title: 'Nama Outlet Toko',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <Text strong style={{ fontSize: 14 }}>{text}</Text>,
    },
    {
      title: 'Telepon Toko',
      dataIndex: 'phone',
      key: 'phone',
      render: (text) => text || '-',
    },
    {
      title: 'Paket Langganan',
      key: 'active_plan',
      render: (_, r) => (
        <Tag color="blue" style={{ fontWeight: 600 }}>
          {r.active_plan} ({r.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'})
        </Tag>
      ),
    },
    {
      title: 'Status Akun',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'gold';
        let label = status.toUpperCase();
        if (status === 'active') { color = 'green'; label = 'AKTIF'; }
        else if (status === 'trial') { color = 'cyan'; label = 'MASA TRIAL'; }
        else if (status === 'expired') { color = 'red'; label = 'EXPIRED'; }
        return <Tag color={color} style={{ fontWeight: 600 }}>{label}</Tag>;
      },
    },
    {
      title: 'Tanggal Daftar',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
    },
  ];

  const commissionColumns = [
    {
      title: 'Merchant Terdaftar',
      key: 'tenant',
      render: (_, r) => <Text strong>{r.tenant?.name || 'Deleted Merchant'}</Text>,
    },
    {
      title: 'Paket Pembayaran',
      key: 'package',
      render: (_, r) => (
        <Text style={{ fontSize: 13 }}>
          {r.subscription?.plan?.name || 'Starter'} (Rp {Number(r.subscription?.final_amount || 0).toLocaleString('id-ID')})
        </Text>
      ),
    },
    {
      title: 'Nilai Komisi',
      dataIndex: 'amount',
      key: 'amount',
      render: (amt) => (
        <Text strong style={{ color: '#16A34A', fontSize: 15 }}>
          Rp {Number(amt).toLocaleString('id-ID')}
        </Text>
      ),
    },
    {
      title: 'Status Pencairan',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'paid' ? 'green' : 'gold'} style={{ fontWeight: 600 }}>
          {status === 'paid' ? 'SUDAH CAIR' : 'PENDING'}
        </Tag>
      ),
    },
    {
      title: 'Tanggal Cair',
      key: 'paid_at',
      render: (_, r) => {
        if (r.status === 'paid') {
          return (
            <div>
              <div style={{ fontSize: 12 }}>{new Date(r.paid_at).toLocaleDateString('id-ID')}</div>
              {r.payment_receipt && (
                <Text type="secondary" style={{ fontSize: 11 }}>Bukti: {r.payment_receipt}</Text>
              )}
            </div>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
  ];

  const withdrawalColumns = [
    {
      title: 'Nominal Penarikan',
      dataIndex: 'amount',
      key: 'amount',
      render: (amt) => (
        <Text strong style={{ color: '#10B981', fontSize: 15 }}>
          Rp {Number(amt).toLocaleString('id-ID')}
        </Text>
      ),
    },
    {
      title: 'Tujuan Transfer',
      key: 'bank',
      render: (_, r) => (
        <div>
          <Text strong>{r.bank_name}</Text>
          <div style={{ fontSize: 12 }}>Rek: <Text code>{r.bank_account_number}</Text></div>
          <div style={{ fontSize: 11, color: '#64748B' }}>A.n: {r.bank_account_name}</div>
        </div>
      ),
    },
    {
      title: 'Status Payout',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'gold';
        let text = 'PENDING';
        if (status === 'completed') { color = 'green'; text = 'CAIR'; }
        else if (status === 'rejected') { color = 'red'; text = 'DITOLAK'; }
        return <Tag color={color} style={{ fontWeight: 700 }}>{text}</Tag>;
      },
    },
    {
      title: 'Tanggal Pengajuan',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    },
    {
      title: 'Bukti Pencairan',
      key: 'paid_at',
      render: (_, r) => {
        if (r.status === 'completed') {
          return (
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>
                {new Date(r.paid_at).toLocaleDateString('id-ID')}
              </div>
              <Tooltip title={r.payment_receipt}>
                <Text type="secondary" style={{ fontSize: 11 }}>Ref: {r.payment_receipt?.substring(0, 15)}...</Text>
              </Tooltip>
            </div>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
  ];

  const referralCode = data?.profile?.referral_code || 'SLS-NONE';
  const referralLink = `${window.location.origin}/daftar?ref=${referralCode}`;
  const pendingEarned = data?.metrics?.pending_earned || 0;
  const isBankSaved = data?.profile?.bank_name && data?.profile?.bank_account_number && data?.profile?.bank_account_name;

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', padding: '24px' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        
        {/* Header Section */}
        <div className="page-toolbar">
          <div>
            <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Dasbor Mitra Sales</Title>
            <Paragraph type="secondary" style={{ margin: 0 }}>
              Selamat datang kembali, <Text strong>{data?.profile?.name || user?.name}</Text>. Kelola program rujukan Anda di sini.
            </Paragraph>
          </div>
          <Space>
            <Button
              type="default"
              icon={<BankOutlined />}
              onClick={openBankModal}
              size="large"
              style={{ borderRadius: 8, height: 44, fontWeight: 700 }}
            >
              Pengaturan Rekening
            </Button>
            <Button
              type="default"
              danger
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              size="large"
              style={{ borderRadius: 8, height: 44, fontWeight: 700 }}
            >
              Logout
            </Button>
          </Space>
        </div>

        {/* Link Referral Generator */}
        <Card
          bordered={false}
          style={{
            borderRadius: 16,
            background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.15)',
            marginBottom: 32,
            padding: '8px',
          }}
        >
          <Row gutter={24} align="middle">
            <Col xs={24} md={16}>
              <Title level={3} style={{ color: '#FFFFFF', margin: 0, fontWeight: 800 }}>Mulai Cari Pelanggan Baru!</Title>
              <Paragraph style={{ color: '#94A3B8', marginTop: 8, marginBottom: 0, fontSize: 15 }}>
                Bagikan link referral unik Anda atau minta calon pelanggan memasukkan kode referral <Text style={{ color: '#FF4D4F', fontWeight: 800 }}>{referralCode}</Text> saat mendaftar untuk mengklaim komisi rujukan.
              </Paragraph>
            </Col>
            <Col xs={24} md={8} style={{ display: 'flex', justifyContent: 'md-end', marginTop: 16, smStyle: { marginTop: 0 } }}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div style={{ background: 'rgba(255, 255, 255, 0.08)', padding: '12px 16px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                  <Text style={{ color: '#F1F5F9', fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
                    {referralLink}
                  </Text>
                  <Tooltip title={copied ? "Tersalin!" : "Salin Link"}>
                    <Button
                      type="primary"
                      icon={copied ? <CheckCircleOutlined /> : <CopyOutlined />}
                      onClick={handleCopyLink}
                      style={{
                        background: copied ? '#16A34A' : '#FF4D4F',
                        border: 'none',
                        borderRadius: 8,
                        boxShadow: copied ? '0 4px 10px rgba(22, 163, 74, 0.2)' : '0 4px 10px rgba(255, 77, 79, 0.2)',
                      }}
                    />
                  </Tooltip>
                </div>
              </Space>
            </Col>
          </Row>
        </Card>

        {/* Statistics Widgets */}
        <Row gutter={24} style={{ marginBottom: 32 }}>
          <Col xs={24} sm={6}>
            <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)' }} loading={loading}>
              <Statistic
                title="Toko Terdaftar"
                value={data?.metrics?.total_customers || 0}
                prefix={<UsergroupAddOutlined style={{ color: '#FF4D4F' }} />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={6}>
            <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)' }} loading={loading}>
              <Statistic
                title="Total Komisi"
                value={data?.metrics?.total_earned || 0}
                prefix={<DollarOutlined style={{ color: '#3B82F6' }} />}
                formatter={(value) => `Rp ${Number(value).toLocaleString('id-ID')}`}
              />
            </Card>
          </Col>
          <Col xs={24} sm={6}>
            <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)' }} loading={loading}>
              <div className="page-toolbar">
                <Statistic
                  title="Komisi Pending"
                  value={pendingEarned}
                  prefix={<HistoryOutlined style={{ color: '#EAB308' }} />}
                  formatter={(value) => `Rp ${Number(value).toLocaleString('id-ID')}`}
                />
                {pendingEarned > 0 && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<CreditCardOutlined />}
                    onClick={() => setWithdrawModalOpen(true)}
                    style={{
                      background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                      border: 'none',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      boxShadow: '0 4px 10px rgba(16, 185, 129, 0.25)'
                    }}
                  >
                    Tarik Dana
                  </Button>
                )}
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={6}>
            <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)' }} loading={loading}>
              <Statistic
                title="Komisi Cair"
                value={data?.metrics?.paid_earned || 0}
                prefix={<PayCircleOutlined style={{ color: '#16A34A' }} />}
                formatter={(value) => `Rp ${Number(value).toLocaleString('id-ID')}`}
              />
            </Card>
          </Col>
        </Row>

        {/* Dynamic Tabs Section */}
        <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)', padding: '8px' }}>
          <Tabs
            defaultActiveKey="customers"
            size="large"
            items={[
              {
                key: 'customers',
                label: <span><UsergroupAddOutlined /> Rujukan Toko</span>,
                children: (
                  <div className="table-scroll-x">
                    <Table
                      dataSource={data?.customers || []}
                      columns={customerColumns}
                      rowKey="id"
                      scroll={{ x: 600 }}
                      pagination={{ pageSize: 10 }}
                      loading={loading}
                      style={{ marginTop: 12 }}
                    />
                  </div>
                )
              },
              {
                key: 'commissions',
                label: <span><DollarOutlined /> Log Detail Komisi</span>,
                children: (
                  <div className="table-scroll-x">
                    <Table
                      dataSource={data?.commissions || []}
                      columns={commissionColumns}
                      rowKey="id"
                      scroll={{ x: 600 }}
                      pagination={{ pageSize: 10 }}
                      loading={loading}
                      style={{ marginTop: 12 }}
                    />
                  </div>
                )
              },
              {
                key: 'withdrawals',
                label: <span><CreditCardOutlined /> Riwayat Penarikan Dana</span>,
                children: (
                  <div className="table-scroll-x">
                    <Table
                      dataSource={data?.withdrawals || []}
                      columns={withdrawalColumns}
                      rowKey="id"
                      scroll={{ x: 600 }}
                      pagination={{ pageSize: 10 }}
                      loading={loading}
                      style={{ marginTop: 12 }}
                    />
                  </div>
                )
              }
            ]}
          />
        </Card>

      </div>

      {/* Modal Pengaturan Rekening */}
      <Modal
        title="Pengaturan Rekening Bank"
        open={bankModalOpen}
        onCancel={() => setBankModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={bankForm} layout="vertical" onFinish={handleSaveBank} style={{ marginTop: 16 }}>
          <Form.Item
            name="bank_name"
            label="Nama Bank"
            rules={[{ required: true, message: 'Nama Bank wajib diisi!' }]}
          >
            <Input size="large" placeholder="Contoh: Bank Central Asia (BCA), Mandiri, BRI" />
          </Form.Item>
          <Form.Item
            name="bank_account_number"
            label="Nomor Rekening"
            rules={[{ required: true, message: 'Nomor Rekening wajib diisi!' }]}
          >
            <Input size="large" placeholder="Contoh: 1234567890" />
          </Form.Item>
          <Form.Item
            name="bank_account_name"
            label="Atas Nama"
            rules={[{ required: true, message: 'Nama pemilik rekening wajib diisi!' }]}
          >
            <Input size="large" placeholder="Contoh: Khoirul Anam" />
          </Form.Item>
          
          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setBankModalOpen(false)} size="large">Batal</Button>
              <Button type="primary" htmlType="submit" size="large" style={{ background: '#FF4D4F', border: 'none' }}>
                Simpan Rekening
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Pengajuan Tarik Dana */}
      <Modal
        title="Pengajuan Tarik Saldo Komisi"
        open={withdrawModalOpen}
        onCancel={() => setWithdrawModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <div style={{ background: '#F8FAFC', padding: 16, borderRadius: 10, border: '1px solid #E2E8F0', marginBottom: 20 }}>
            <Paragraph style={{ margin: 0 }}>Jumlah Dana yang Akan Ditarik:</Paragraph>
            <Title level={3} style={{ margin: '4px 0 0 0', color: '#10B981', fontWeight: 800 }}>
              Rp {Number(pendingEarned).toLocaleString('id-ID')}
            </Title>
          </div>
          
          {isBankSaved ? (
            <div style={{ marginBottom: 24 }}>
              <Paragraph strong style={{ marginBottom: 8 }}>Rekening Tujuan Transfer:</Paragraph>
              <Card size="small" style={{ background: '#F0FDFA', border: '1px solid #CCFBF1', borderRadius: 8 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <BankOutlined style={{ fontSize: 20, color: '#0D9488' }} />
                  <div>
                    <Text strong style={{ display: 'block' }}>{data?.profile?.bank_name}</Text>
                    <Text code style={{ fontSize: 13 }}>{data?.profile?.bank_account_number}</Text>
                    <div style={{ fontSize: 12, color: '#475569' }}>Atas Nama: {data?.profile?.bank_account_name}</div>
                  </div>
                </div>
              </Card>
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 10 }}>
                *Pastikan nomor rekening di atas sudah benar. Pengajuan akan segera diproses oleh Superadmin.
              </Text>
            </div>
          ) : (
            <div style={{ marginBottom: 24, textAlign: 'center', padding: '16px 0' }}>
              <Text type="danger" style={{ display: 'block', marginBottom: 12, fontWeight: 600 }}>
                ⚠️ Anda belum mengisi informasi rekening bank untuk tujuan transfer!
              </Text>
              <Button type="primary" onClick={() => { setWithdrawModalOpen(false); openBankModal(); }} style={{ background: '#FF4D4F', border: 'none', borderRadius: 6 }}>
                Isi Data Rekening Sekarang
              </Button>
            </div>
          )}

          <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 24, marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setWithdrawModalOpen(false)} size="large">Batal</Button>
              <Button
                type="primary"
                onClick={handleWithdrawRequest}
                disabled={!isBankSaved || pendingEarned <= 0}
                size="large"
                style={{
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 700,
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)'
                }}
              >
                Ajukan Penarikan Dana
              </Button>
            </Space>
          </Form.Item>
        </div>
      </Modal>

    </div>
  );
}
