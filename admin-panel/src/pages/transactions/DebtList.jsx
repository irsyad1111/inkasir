import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, message, Card, Row, Col, Statistic, Radio, Tag, Descriptions, Divider, InputNumber, Select } from 'antd';
import { SearchOutlined, EyeOutlined, HistoryOutlined, DollarOutlined, WhatsAppOutlined, CheckCircleOutlined, UserOutlined, WarningOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function DebtList() {
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal states
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState(null);
  const [payForm] = Form.useForm();
  const [payingLoading, setPayingLoading] = useState(false);

  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  const fetchDebts = async (status = statusFilter, search = searchText) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/pos/debts', {
        params: { status, search }
      });
      if (data && data.success) {
        setDebts(data.data || []);
      }
    } catch (error) {
      message.error('Gagal memuat data kasbon');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDebts();
  }, [statusFilter]);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchDebts(statusFilter, value);
  };

  const handleOpenPayModal = (record) => {
    setSelectedDebt(record);
    const remaining = Number(record.amount) - Number(record.paid_amount);
    payForm.setFieldsValue({
      amount: remaining,
      payment_method: 'cash',
      notes: ''
    });
    setIsPayModalOpen(true);
  };

  const handleOpenHistoryModal = (record) => {
    setSelectedDebt(record);
    setIsHistoryModalOpen(true);
  };

  const handleWhatsAppReminder = (record) => {
    const phone = record.member?.phone;
    if (!phone) {
      message.warning('Pelanggan tidak memiliki nomor WhatsApp/telepon terdaftar.');
      return;
    }

    // Format phone number to international standard (remove leading 0 or +)
    let formattedPhone = phone.replace(/[^0-9]/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '62' + formattedPhone.slice(1);
    }

    const remaining = Number(record.amount) - Number(record.paid_amount);
    const text = `Halo Kak ${record.member?.name || 'Pelanggan'},\n\nKami dari Toko ingin mengingatkan mengenai tagihan Kasbon Kakak dengan detail berikut:\n\n*Kode Tagihan*: ${record.debt_code}\n*Total Tagihan*: Rp ${Number(record.amount).toLocaleString('id-ID')}\n*Sisa Belum Dibayar*: *Rp ${Number(remaining).toLocaleString('id-ID')}*\n\nMohon untuk segera melakukan pelunasan ya Kak. Terima kasih banyak atas kerjasamanya. 🙏✨`;

    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const handleProcessPayment = async (values) => {
    if (!selectedDebt) return;
    setPayingLoading(true);
    try {
      const { data } = await axios.post(`/pos/debts/${selectedDebt.id}/pay`, values);
      if (data && data.success) {
        message.success('Pembayaran cicilan kasbon berhasil dicatat');
        setIsPayModalOpen(false);
        fetchDebts();
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mencatat pembayaran');
    } finally {
      setPayingLoading(false);
    }
  };

  // Calculations
  const totalDebt = debts.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalPaid = debts.reduce((sum, item) => sum + Number(item.paid_amount || 0), 0);
  const totalRemaining = totalDebt - totalPaid;

  const columns = [
    {
      title: 'Kode Kasbon',
      dataIndex: 'debt_code',
      key: 'debt_code',
      render: (val) => <span style={{ fontWeight: 'bold' }}>{val}</span>
    },
    {
      title: 'Tanggal',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (val) => new Date(val).toLocaleDateString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      })
    },
    {
      title: 'Pelanggan',
      key: 'member',
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.member?.name || 'Guest Member'}</div>
          <div style={{ fontSize: 11, color: '#8A7A71' }}>{record.member?.phone || '-'}</div>
        </div>
      )
    },
    {
      title: 'Total Kasbon',
      dataIndex: 'amount',
      key: 'amount',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`
    },
    {
      title: 'Terbayar',
      dataIndex: 'paid_amount',
      key: 'paid_amount',
      render: (val) => <span style={{ color: '#10B981', fontWeight: 600 }}>Rp {Number(val).toLocaleString('id-ID')}</span>
    },
    {
      title: 'Sisa Tagihan',
      key: 'remaining',
      render: (_, record) => {
        const remaining = Number(record.amount) - Number(record.paid_amount);
        return <span style={{ color: '#EF4444', fontWeight: 'bold' }}>Rp {remaining.toLocaleString('id-ID')}</span>;
      }
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (val) => {
        if (val === 'paid') return <Tag color="success">LUNAS</Tag>;
        if (val === 'partially_paid') return <Tag color="warning">DICICIL</Tag>;
        return <Tag color="error">BELUM LUNAS</Tag>;
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button 
            type="text" 
            icon={<HistoryOutlined />} 
            onClick={() => handleOpenHistoryModal(record)} 
            title="Riwayat Pembayaran"
          />
          {record.status !== 'paid' && record.member?.phone && (
            <Button
              type="primary"
              style={{ backgroundColor: '#25D366', borderColor: '#25D366' }}
              icon={<WhatsAppOutlined />}
              onClick={() => handleWhatsAppReminder(record)}
              title="Tagih Lewat WA"
            >
              Tagih
            </Button>
          )}
          {record.status !== 'paid' && (
            <Button
              type="primary"
              icon={<DollarOutlined />}
              onClick={() => handleOpenPayModal(record)}
            >
              Bayar Cicilan
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card bordered={false} title="Manajemen Kasbon & Piutang Pelanggan">
      {/* Summary Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card style={{ backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }}>
            <Statistic
              title="Total Kasbon"
              value={totalDebt}
              prefix="Rp"
              valueStyle={{ color: '#EA580C', fontWeight: 800 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }}>
            <Statistic
              title="Total Terbayar"
              value={totalPaid}
              prefix="Rp"
              valueStyle={{ color: '#10B981', fontWeight: 800 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card style={{ backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }}>
            <Statistic
              title="Sisa Piutang Berjalan"
              value={totalRemaining}
              prefix="Rp"
              valueStyle={{ color: '#EF4444', fontWeight: 800 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Toolbar & Filter */}
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Input.Search 
          placeholder="Cari member, nomor telepon, kode..." 
          allowClear 
          onSearch={handleSearch} 
          style={{ width: 320 }} 
          enterButton={<SearchOutlined />}
        />
        <Radio.Group value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <Radio.Button value="all">Semua Aktif</Radio.Button>
          <Radio.Button value="unpaid">Belum Lunas</Radio.Button>
          <Radio.Button value="partially_paid">Dicicil</Radio.Button>
          <Radio.Button value="paid">Lunas</Radio.Button>
        </Radio.Group>
      </div>

      <Table
        dataSource={debts}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

      {/* Modal Bayar Cicilan */}
      <Modal
        title="Catat Pembayaran Cicilan Kasbon"
        open={isPayModalOpen}
        onCancel={() => setIsPayModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        {selectedDebt && (
          <Form
            form={payForm}
            layout="vertical"
            onFinish={handleProcessPayment}
            style={{ marginTop: 16 }}
          >
            <Descriptions bordered size="small" column={1} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Kode Kasbon">{selectedDebt.debt_code}</Descriptions.Item>
              <Descriptions.Item label="Pelanggan">{selectedDebt.member?.name || 'Guest'}</Descriptions.Item>
              <Descriptions.Item label="Total Kasbon">Rp {Number(selectedDebt.amount).toLocaleString('id-ID')}</Descriptions.Item>
              <Descriptions.Item label="Sisa Kasbon">
                <span style={{ color: '#EF4444', fontWeight: 'bold' }}>
                  Rp {(Number(selectedDebt.amount) - Number(selectedDebt.paid_amount)).toLocaleString('id-ID')}
                </span>
              </Descriptions.Item>
            </Descriptions>

            <Form.Item
              name="amount"
              label="Jumlah Nominal Bayar (Rp)"
              rules={[
                { required: true, message: 'Silakan masukkan jumlah pembayaran' },
                { type: 'number', min: 1, message: 'Jumlah bayar minimal Rp 1' }
              ]}
            >
              <InputNumber
                style={{ width: '100%' }}
                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                parser={(value) => value.replace(/\$\s?|(\.*)/g, '')}
              />
            </Form.Item>

            <Form.Item
              name="payment_method"
              label="Metode Pembayaran"
              rules={[{ required: true, message: 'Silakan pilih metode pembayaran' }]}
            >
              <Select>
                <Select.Option value="cash">💵 Tunai (Cash)</Select.Option>
                <Select.Option value="transfer">🏦 Transfer Bank</Select.Option>
                <Select.Option value="qris">⚡ QRIS</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item name="notes" label="Catatan Tambahan">
              <Input.TextArea rows={3} placeholder="e.g. Pembayaran cicilan pertama" />
            </Form.Item>

            <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
              <Space>
                <Button onClick={() => setIsPayModalOpen(false)}>Batal</Button>
                <Button type="primary" htmlType="submit" loading={payingLoading}>Simpan Pembayaran</Button>
              </Space>
            </Form.Item>
          </Form>
        )}
      </Modal>

      {/* Modal Riwayat Pembayaran */}
      <Modal
        title="Riwayat Cicilan & Pelunasan"
        open={isHistoryModalOpen}
        onCancel={() => setIsHistoryModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setIsHistoryModalOpen(false)}>Tutup</Button>
        ]}
        width={600}
        destroyOnClose
      >
        {selectedDebt && (
          <div style={{ marginTop: 16 }}>
            <Descriptions size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Kode Kasbon">{selectedDebt.debt_code}</Descriptions.Item>
              <Descriptions.Item label="Pelanggan">{selectedDebt.member?.name || 'Guest'}</Descriptions.Item>
            </Descriptions>
            
            <Divider style={{ margin: '12px 0' }} />
            
            <h4>Log Repayments</h4>
            <Table
              dataSource={selectedDebt.payments || []}
              rowKey="id"
              pagination={false}
              size="small"
              columns={[
                {
                  title: 'Tanggal Bayar',
                  dataIndex: 'payment_date',
                  key: 'payment_date',
                  render: (val) => new Date(val).toLocaleDateString('id-ID', {
                    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                  })
                },
                {
                  title: 'Nominal',
                  dataIndex: 'amount',
                  key: 'amount',
                  render: (val) => <span style={{ fontWeight: 'bold', color: '#10B981' }}>Rp {Number(val).toLocaleString('id-ID')}</span>
                },
                {
                  title: 'Metode',
                  dataIndex: 'payment_method',
                  key: 'payment_method',
                  render: (val) => val === 'cash' ? '💵 Tunai' : val === 'transfer' ? '🏦 Transfer' : '⚡ QRIS'
                },
                {
                  title: 'Catatan',
                  dataIndex: 'notes',
                  key: 'notes',
                  render: (val) => val || '-'
                }
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
