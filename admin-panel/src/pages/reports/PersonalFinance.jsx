import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Button, Table, Modal, Form, Input, InputNumber, Radio, Select, DatePicker, Space, message, Tag, Progress, Empty, Alert, Typography } from 'antd';
import { WalletOutlined, PlusOutlined, DeleteOutlined, ArrowUpOutlined, ArrowDownOutlined, InfoCircleOutlined, BulbOutlined, CalendarOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Text, Title } = Typography;

const CATEGORIES = {
  expense: [
    { name: 'Makanan & Minuman', icon: '🍔', color: '#EF4444' },
    { name: 'Belanja & Kebutuhan', icon: '🛍️', color: '#F59E0B' },
    { name: 'Transportasi', icon: '🚗', color: '#3B82F6' },
    { name: 'Tagihan & Utilitas', icon: '⚡', color: '#10B981' },
    { name: 'Hiburan & Hobi', icon: '🎮', color: '#EC4899' },
    { name: 'Lainnya', icon: '⚙️', color: '#6B7280' },
  ],
  income: [
    { name: 'Gaji', icon: '💼', color: '#10B981' },
    { name: 'Penjualan / Bisnis', icon: '🏪', color: '#3B82F6' },
    { name: 'Investasi', icon: '📈', color: '#8B5CF6' },
    { name: 'Pemberian / Hadiah', icon: '🎁', color: '#EC4899' },
    { name: 'Lainnya', icon: '⚙️', color: '#6B7280' },
  ]
};

export default function PersonalFinance() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    total_balance: 0,
    monthly_income: 0,
    monthly_expense: 0,
    accounts: [],
    recent_transactions: [],
    category_expenses: [],
  });

  // Modal States
  const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
  const [walletForm] = Form.useForm();

  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txForm] = Form.useForm();
  const [txType, setTxType] = useState('expense');
  const [savingTx, setSavingTx] = useState(false);

  const fetchSummary = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/personal-finance/summary');
      if (data && data.success) {
        setSummary(data.data);
      }
    } catch (error) {
      message.error('Gagal memuat data keuangan pribadi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const handleCreateWallet = async (values) => {
    try {
      const { data } = await axios.post('/personal-finance/accounts', values);
      if (data && data.success) {
        message.success('Dompet/rekening baru berhasil ditambahkan');
        setIsWalletModalOpen(false);
        walletForm.resetFields();
        fetchSummary();
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menambahkan dompet baru');
    }
  };

  const handleCreateTransaction = async (values) => {
    setSavingTx(true);
    try {
      const payload = {
        ...values,
        type: txType,
        transaction_date: values.transaction_date.format('YYYY-MM-DD')
      };
      const { data } = await axios.post('/personal-finance/transactions', payload);
      if (data && data.success) {
        message.success('Transaksi keuangan pribadi berhasil dicatat');
        setIsTxModalOpen(false);
        txForm.resetFields();
        fetchSummary();
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan transaksi');
    } finally {
      setSavingTx(false);
    }
  };

  const handleDeleteTransaction = (id) => {
    Modal.confirm({
      title: 'Hapus Transaksi?',
      content: 'Saldo dompet yang terikat akan disesuaikan kembali.',
      okText: 'Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await axios.delete(`/personal-finance/transactions/${id}`);
          message.success('Transaksi berhasil dihapus');
          fetchSummary();
        } catch (error) {
          message.error('Gagal menghapus transaksi');
        }
      }
    });
  };

  // Financial advice calculator (50-30-20 rule)
  const getFinancialAdvice = () => {
    const income = Number(summary.monthly_income || 0);
    const expense = Number(summary.monthly_expense || 0);

    if (income === 0 && expense === 0) {
      return {
        text: 'Mulai catat pemasukan dan pengeluaran pribadi untuk mendapatkan tips & analisis kesehatan anggaran secara real-time.',
        type: 'info'
      };
    }
    if (income === 0 && expense > 0) {
      return {
        text: 'Anda mencatat pengeluaran bulan ini tanpa adanya pemasukan. Segera catat pemasukan untuk menghindari defisit kas.',
        type: 'warning'
      };
    }

    const ratio = (expense / income) * 100;
    if (ratio > 80) {
      return {
        text: `Kritis! Pengeluaran Anda sudah mencapai ${Math.round(ratio)}% dari pemasukan bulan ini. Segera hentikan pengeluaran non-primer!`,
        type: 'error'
      };
    }
    if (ratio > 50) {
      return {
        text: `Hati-hati! Pengeluaran Anda berada di angka ${Math.round(ratio)}% dari pemasukan. Sesuaikan dengan formula 50% Kebutuhan, 30% Keinginan, 20% Tabungan.`,
        type: 'warning'
      };
    }
    return {
      text: `Sehat! Rasio pengeluaran baru ${Math.round(ratio)}% dari pemasukan bulan ini. Anda memiliki ruang yang baik untuk menabung & berinvestasi.`,
      type: 'success'
    };
  };

  const advice = getFinancialAdvice();

  const columns = [
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      render: (val, record) => {
        const cat = CATEGORIES[record.type]?.find(c => c.name === val);
        return (
          <Space>
            <span>{cat?.icon || '⚙️'}</span>
            <span style={{ fontWeight: 600 }}>{val}</span>
          </Space>
        );
      }
    },
    {
      title: 'Dompet / Rekening',
      key: 'account',
      render: (_, record) => record.account?.name || 'Dompet'
    },
    {
      title: 'Deskripsi',
      dataIndex: 'description',
      key: 'description',
      render: (val) => val || '-'
    },
    {
      title: 'Tanggal',
      dataIndex: 'transaction_date',
      key: 'transaction_date',
      render: (val) => dayjs(val).format('DD MMM YYYY')
    },
    {
      title: 'Nominal',
      dataIndex: 'amount',
      key: 'amount',
      render: (val, record) => {
        const color = record.type === 'income' ? '#10B981' : '#EF4444';
        const sign = record.type === 'income' ? '+' : '-';
        return (
          <span style={{ color, fontWeight: 'bold' }}>
            {sign} Rp {Number(val).toLocaleString('id-ID')}
          </span>
        );
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => handleDeleteTransaction(record.id)}
        />
      )
    }
  ];

  return (
    <Card bordered={false} title={<span style={{ color: '#7C3AED', fontWeight: 800 }}>🔮 Kelola Keuangan Pribadi (Personal Finance)</span>}>
      {/* Financial Health Advice Alert */}
      <Alert
        message={<span style={{ fontWeight: 700 }}>Tips Keuangan Pribadi (Budget Rule 50-30-20)</span>}
        description={advice.text}
        type={advice.type}
        showIcon
        icon={<BulbOutlined />}
        style={{ marginBottom: 24 }}
      />

      {/* Rangkuman Saldo */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={8}>
          <Card bordered style={{ backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' }}>
            <Statistic
              title="Estimasi Total Saldo Bersih"
              value={summary.total_balance}
              prefix="Rp"
              valueStyle={{ color: '#7C3AED', fontWeight: 900 }}
            />
            {summary.monthly_income > 0 && (
              <Progress
                percent={Math.round((summary.monthly_expense / summary.monthly_income) * 100)}
                status={summary.monthly_expense > summary.monthly_income ? 'exception' : 'active'}
                strokeColor="#7C3AED"
                style={{ marginTop: 8 }}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card bordered style={{ backgroundColor: '#ECFDF4', borderColor: '#A7F3D0' }}>
            <Statistic
              title="Pemasukan Bulan Ini"
              value={summary.monthly_income}
              prefix="Rp"
              valueStyle={{ color: '#10B981', fontWeight: 800 }}
              suffix={<ArrowUpOutlined style={{ fontSize: 16 }} />}
            />
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card bordered style={{ backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }}>
            <Statistic
              title="Pengeluaran Bulan Ini"
              value={summary.monthly_expense}
              prefix="Rp"
              valueStyle={{ color: '#EF4444', fontWeight: 800 }}
              suffix={<ArrowDownOutlined style={{ fontSize: 16 }} />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[24, 24]}>
        {/* Kolom Kiri: Dompet */}
        <Col xs={24} lg={8}>
          <Card 
            title="Daftar Dompet / Rekening" 
            extra={
              <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => setIsWalletModalOpen(true)}>
                Tambah
              </Button>
            }
          >
            {summary.accounts.length === 0 ? (
              <Empty description="Belum ada dompet terdaftar" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Row gutter={[12, 12]}>
                {summary.accounts.map(acc => (
                  <Col span={24} key={acc.id}>
                    <Card size="small" style={{ backgroundColor: '#FDFBF7', borderColor: '#F4EAE1' }}>
                      <Row justify="space-between" align="middle">
                        <Space>
                          <WalletOutlined style={{ color: '#7C3AED', fontSize: 18 }} />
                          <span style={{ fontWeight: 600 }}>{acc.name}</span>
                        </Space>
                        <span style={{ fontWeight: 'bold' }}>Rp {Number(acc.balance).toLocaleString('id-ID')}</span>
                      </Row>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </Card>
        </Col>

        {/* Kolom Kanan: Daftar Transaksi */}
        <Col xs={24} lg={16}>
          <Card 
            title="Riwayat Mutasi & Transaksi Pribadi" 
            extra={
              <Button 
                type="primary" 
                style={{ backgroundColor: '#7C3AED', borderColor: '#7C3AED' }} 
                icon={<PlusOutlined />} 
                onClick={() => {
                  if (summary.accounts.length === 0) {
                    message.warning('Tambahkan rekening/dompet terlebih dahulu!');
                    return;
                  }
                  setIsTxModalOpen(true);
                }}
              >
                Catat Transaksi
              </Button>
            }
          >
            <Table
              dataSource={summary.recent_transactions}
              columns={columns}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 5 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Modal Tambah Dompet */}
      <Modal
        title="Tambah Rekening / Dompet Baru"
        open={isWalletModalOpen}
        onCancel={() => setIsWalletModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={walletForm}
          layout="vertical"
          onFinish={handleCreateWallet}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="name"
            label="Nama Dompet / Rekening"
            rules={[{ required: true, message: 'Silakan masukkan nama dompet' }]}
          >
            <Input placeholder="e.g. Kas Tunai, Bank BCA, E-Wallet" />
          </Form.Item>

          <Form.Item
            name="balance"
            label="Saldo Awal (Rp)"
            initialValue={0}
          >
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setIsWalletModalOpen(false)}>Batal</Button>
              <Button type="primary" htmlType="submit">Simpan</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Catat Transaksi */}
      <Modal
        title="Catat Transaksi Pemasukan / Pengeluaran"
        open={isTxModalOpen}
        onCancel={() => setIsTxModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={txForm}
          layout="vertical"
          onFinish={handleCreateTransaction}
          style={{ marginTop: 16 }}
          initialValues={{
            transaction_date: dayjs()
          }}
        >
          <Form.Item label="Jenis Transaksi">
            <Radio.Group value={txType} onChange={(e) => { setTxType(e.target.value); txForm.setFieldsValue({ category: undefined }); }}>
              <Radio.Button value="expense">📉 Pengeluaran</Radio.Button>
              <Radio.Group />
              <Radio.Button value="income">📈 Pemasukan</Radio.Button>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            name="amount"
            label="Nominal Transaksi (Rp)"
            rules={[
              { required: true, message: 'Masukkan nominal transaksi' },
              { type: 'number', min: 0.01, message: 'Nominal minimal Rp 0.01' }
            ]}
          >
            <InputNumber
              style={{ width: '100%' }}
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              parser={(value) => value.replace(/\$\s?|(\.*)/g, '')}
            />
          </Form.Item>

          <Form.Item
            name="account_id"
            label="Pilih Rekening / Dompet"
            rules={[{ required: true, message: 'Pilih rekening/dompet asal' }]}
          >
            <Select placeholder="Pilih rekening">
              {summary.accounts.map(acc => (
                <Select.Option key={acc.id} value={acc.id}>{acc.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="category"
            label="Kategori"
            rules={[{ required: true, message: 'Pilih kategori transaksi' }]}
          >
            <Select placeholder="Pilih kategori">
              {CATEGORIES[txType].map(cat => (
                <Select.Option key={cat.name} value={cat.name}>
                  {cat.icon} {cat.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="transaction_date"
            label="Tanggal Transaksi"
            rules={[{ required: true, message: 'Pilih tanggal transaksi' }]}
          >
            <DatePicker style={{ width: '100%' }} format="DD MMMM YYYY" />
          </Form.Item>

          <Form.Item name="description" label="Deskripsi / Catatan">
            <Input.TextArea rows={2} placeholder="e.g. Beli kopi, pembayaran bonus" />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setIsTxModalOpen(false)}>Batal</Button>
              <Button 
                type="primary" 
                style={{ backgroundColor: '#7C3AED', borderColor: '#7C3AED' }} 
                htmlType="submit" 
                loading={savingTx}
              >
                Catat
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
