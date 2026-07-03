import React, { useState, useEffect, useCallback } from 'react';
import {
  Table, Button, Input, Space, Tag, Modal, Form, InputNumber,
  Card, Typography, message, Switch, Row, Col, Statistic,
  Select, Divider, Spin, Badge, Tooltip, Alert,
} from 'antd';
import {
  SearchOutlined, EditOutlined, SyncOutlined, WalletOutlined,
  PlusCircleOutlined, HistoryOutlined, CreditCardOutlined,
  BankOutlined, ReloadOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import axios from 'axios';

const { Text, Title } = Typography;

const fmtRp = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;

// ─── QUICK PRESETS ───────────────────────────────────────────────────────────
const PRESETS = [50000, 100000, 200000, 500000, 1000000];

export default function PpobList() {
  // ── Product catalog ──────────────────────────────────────────────────────
  const [products, setProducts]     = useState([]);
  const [loading, setLoading]       = useState(false);
  const [total, setTotal]           = useState(0);
  const [page, setPage]             = useState(1);
  const [search, setSearch]         = useState('');
  const [editItem, setEditItem]     = useState(null);
  const [priceModal, setPriceModal] = useState(false);
  const [form]                      = Form.useForm();

  // ── Balance ───────────────────────────────────────────────────────────────
  const [balance, setBalance]           = useState(0);
  const [balanceLoading, setBalanceLoading] = useState(false);

  // ── Top-up modal ──────────────────────────────────────────────────────────
  const [topupOpen, setTopupOpen]       = useState(false);
  const [topupAmount, setTopupAmount]   = useState('');
  const [payMethod, setPayMethod]       = useState('duitku'); // 'duitku' | 'manual'
  const [channels, setChannels]         = useState([]);
  const [channelLoading, setChannelLoading] = useState(false);
  const [selChannel, setSelChannel]     = useState('');
  const [submitting, setSubmitting]     = useState(false);

  // ── Mutation history ──────────────────────────────────────────────────────
  const [mutOpen, setMutOpen]       = useState(false);
  const [mutations, setMutations]   = useState([]);
  const [mutLoading, setMutLoading] = useState(false);

  // ─── Fetch balance ────────────────────────────────────────────────────────
  const fetchBalance = useCallback(async () => {
    setBalanceLoading(true);
    try {
      const { data } = await axios.get('/admin/ppob/balance');
      setBalance(data.ppob_balance ?? 0);
    } catch { /* silent */ }
    finally { setBalanceLoading(false); }
  }, []);

  // ─── Fetch products ───────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (p = 1, s = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/ppob/products', { params: { page: p, search: s } });
      setProducts(data.data || []);
      setTotal(data.total || 0);
      setPage(data.current_page || 1);
    } catch { message.error('Gagal memuat produk PPOB'); }
    finally { setLoading(false); }
  }, []);

  // ─── Fetch Duitku payment channels ───────────────────────────────────────
  const fetchChannels = async (amount) => {
    setChannelLoading(true);
    try {
      const { data } = await axios.get('/admin/ppob/balance/payment-channels', {
        params: { amount: amount || 50000 },
      });
      const list = data?.data || [];
      setChannels([
        { code: '', name: 'Semua Metode Pembayaran', fee: 0 },
        ...list
      ]);
      setSelChannel('');
    } catch {
      const fallback = [
        { code: '', name: 'Semua Metode Pembayaran', fee: 0 },
        { code: 'BC', name: 'BCA Virtual Account', fee: 0 },
        { code: 'BR', name: 'BRI Virtual Account', fee: 0 },
        { code: 'M2', name: 'Mandiri Virtual Account', fee: 0 },
        { code: 'BT', name: 'Permata Virtual Account', fee: 0 },
        { code: 'NQ', name: 'QRIS', fee: 0 },
        { code: 'IR', name: 'Indomaret', fee: 0 },
      ];
      setChannels(fallback);
      setSelChannel('');
    } finally { setChannelLoading(false); }
  };

  // ─── Fetch mutations ──────────────────────────────────────────────────────
  const fetchMutations = async () => {
    setMutLoading(true);
    try {
      const { data } = await axios.get('/admin/ppob/balance/mutations');
      setMutations(data.data || data || []);
    } catch { message.error('Gagal memuat riwayat mutasi'); }
    finally { setMutLoading(false); }
  };

  useEffect(() => {
    fetchProducts();
    fetchBalance();
  }, []);

  // ─── Open top-up modal ────────────────────────────────────────────────────
  const openTopup = () => {
    setTopupOpen(true);
    setTopupAmount('');
    setPayMethod('duitku');
    setChannels([]);
    setSelChannel('');
  };

  // ─── Handle top-up submit ─────────────────────────────────────────────────
  const handleTopup = async () => {
    const amt = parseInt(String(topupAmount).replace(/\D/g, ''), 10);
    if (!amt || amt < 10000) {
      message.warning('Minimal top up adalah Rp 10.000');
      return;
    }
    if (payMethod === 'duitku' && (selChannel === null || selChannel === undefined)) {
      message.warning('Pilih channel pembayaran Duitku terlebih dahulu');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await axios.post('/admin/ppob/balance/topup', {
        amount: amt,
        payment_method: payMethod,
        duitku_channel: payMethod === 'duitku' ? selChannel : undefined,
      });

      if (payMethod === 'duitku' && data.payment_url) {
        Modal.confirm({
          title: 'Lanjutkan Pembayaran',
          icon: <CreditCardOutlined style={{ color: '#1677ff' }} />,
          content: (
            <div>
              <p>Invoice berhasil dibuat. Klik <b>Bayar Sekarang</b> untuk menyelesaikan pembayaran via Duitku.</p>
              <Text type="secondary" style={{ fontSize: 12 }}>Ref: {data.reference}</Text>
            </div>
          ),
          okText: 'Bayar Sekarang',
          cancelText: 'Nanti',
          onOk: () => window.open(data.payment_url, '_blank'),
        });
      } else {
        message.success(data.message || 'Permintaan top up manual berhasil dibuat.');
      }

      setTopupOpen(false);
      fetchBalance();
    } catch (err) {
      message.error(err.response?.data?.message || 'Top up gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Save product price ────────────────────────────────────────────────────
  const handleSave = async (values) => {
    try {
      await axios.post(`/admin/ppob/products/${editItem.id}/price`, values);
      message.success('Harga jual berhasil diatur');
      setPriceModal(false);
      fetchProducts(page, search);
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal mengatur harga');
    }
  };

  const openPriceModal = (record) => {
    setEditItem(record);
    const bp = Number(record.base_price || 0);
    const af = Number(record.admin_fee || 0);
    const fp = record.final_price ? Number(record.final_price) : bp + af;
    form.setFieldsValue({ sell_price: fp, is_active: record.priceSettings?.[0]?.is_active ?? true });
    setPriceModal(true);
  };

  // ─── Columns ──────────────────────────────────────────────────────────────
  const columns = [
    {
      title: 'Kategori',
      dataIndex: ['category', 'name'],
      key: 'cat',
      render: (v) => <Tag color="blue">{v}</Tag>,
    },
    {
      title: 'Produk',
      dataIndex: 'name',
      key: 'name',
      render: (text, r) => (
        <Space direction="vertical" size={0}>
          <Text strong>{text}</Text>
          <Text type="secondary" style={{ fontSize: 11 }}>{r.product_code}</Text>
        </Space>
      ),
    },
    {
      title: 'Modal (Base + Admin)',
      key: 'modal',
      render: (_, r) => fmtRp(Number(r.base_price || 0) + Number(r.admin_fee || 0)),
    },
    {
      title: 'Harga Jual Toko',
      key: 'sell',
      render: (_, r) => {
        const modal  = Number(r.base_price || 0) + Number(r.admin_fee || 0);
        const sell   = r.final_price ? Number(r.final_price) : modal;
        const profit = sell - modal;
        return (
          <Space direction="vertical" size={0}>
            <Text strong style={{ color: '#FF750F' }}>{fmtRp(sell)}</Text>
            <Text type="success" style={{ fontSize: 11 }}>+{fmtRp(profit)}</Text>
          </Space>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, r) => {
        const active = r.priceSettings?.[0]?.is_active ?? true;
        return <Tag color={active ? 'green' : 'default'}>{active ? 'Tersedia' : 'Nonaktif'}</Tag>;
      },
    },
    {
      title: 'Aksi',
      key: 'act',
      render: (_, r) => (
        <Button size="small" type="primary" ghost icon={<EditOutlined />} onClick={() => openPriceModal(r)}>
          Atur Harga
        </Button>
      ),
    },
  ];

  // ─── Mutation columns ──────────────────────────────────────────────────────
  const mutColumns = [
    {
      title: 'Tanggal',
      dataIndex: 'created_at',
      key: 'date',
      render: (v) => new Date(v).toLocaleString('id-ID'),
      width: 160,
    },
    {
      title: 'Tipe',
      dataIndex: 'type',
      key: 'type',
      render: (v) => {
        const color = v === 'topup' ? 'green' : v === 'refund' ? 'blue' : 'red';
        return <Tag color={color}>{v?.toUpperCase()}</Tag>;
      },
    },
    {
      title: 'Nominal',
      dataIndex: 'amount',
      key: 'amount',
      render: (v, r) => {
        const isPos = ['topup', 'refund'].includes(r.type);
        return <Text style={{ color: isPos ? '#16a34a' : '#dc2626', fontWeight: 700 }}>
          {isPos ? '+' : '-'}{fmtRp(Math.abs(v))}
        </Text>;
      },
    },
    { title: 'Keterangan', dataIndex: 'description', key: 'desc' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── BALANCE CARD ──────────────────────────────────────────────── */}
      <Card
        style={{
          background: 'linear-gradient(135deg, #7C5C43 0%, #5C3D2E 100%)',
          borderRadius: 16,
          border: 'none',
          boxShadow: '0 8px 32px rgba(124,92,67,0.25)',
        }}
        bodyStyle={{ padding: 24 }}
      >
        <Row align="middle" justify="space-between" gutter={[16, 16]}>
          <Col>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>
              SALDO PPOB AKTIF TOKO
            </Text>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
              {balanceLoading ? (
                <Spin size="small" style={{ filter: 'brightness(0) invert(1)' }} />
              ) : (
                <Title level={2} style={{ margin: 0, color: '#fff', fontWeight: 900 }}>
                  {fmtRp(balance)}
                </Title>
              )}
              <Tooltip title="Refresh saldo">
                <Button
                  type="text"
                  icon={<ReloadOutlined style={{ color: 'rgba(255,255,255,0.8)' }} />}
                  onClick={fetchBalance}
                  size="small"
                />
              </Tooltip>
            </div>
          </Col>
          <Col>
            <Space>
              <Button
                type="primary"
                size="large"
                icon={<PlusCircleOutlined />}
                onClick={openTopup}
                style={{
                  background: '#fff',
                  color: '#7C5C43',
                  fontWeight: 800,
                  border: 'none',
                  borderRadius: 10,
                }}
              >
                Top Up Saldo
              </Button>
              <Button
                size="large"
                icon={<HistoryOutlined style={{ color: '#fff' }} />}
                onClick={() => { setMutOpen(true); fetchMutations(); }}
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  color: '#fff',
                  fontWeight: 700,
                  borderRadius: 10,
                }}
              >
                Riwayat Mutasi
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* ── PRODUCT CATALOG ───────────────────────────────────────────── */}
      <Card
        bordered={false}
        title={
          <Space>
            <WalletOutlined style={{ color: '#FF750F' }} />
            <span style={{ fontWeight: 800 }}>Katalog Produk PPOB</span>
          </Space>
        }
        extra={
          <Button icon={<SyncOutlined />} onClick={() => fetchProducts(page, search)}>
            Refresh
          </Button>
        }
        style={{ borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
      >
        <div style={{ marginBottom: 16 }}>
          <Input.Search
            placeholder="Cari produk PPOB (Pulsa, Token, dll)..."
            allowClear
            onSearch={(v) => { setSearch(v); fetchProducts(1, v); }}
            style={{ width: 360 }}
            enterButton={<SearchOutlined />}
          />
        </div>
        <div className="table-scroll-x">
          <Table
            columns={columns}
            dataSource={products}
            rowKey="id"
            loading={loading}
            scroll={{ x: 700 }}
            pagination={{
              current: page,
              total,
              pageSize: 20,
              onChange: (p) => fetchProducts(p, search),
            }}
          />
        </div>
      </Card>

      {/* ── TOP UP MODAL ──────────────────────────────────────────────── */}
      <Modal
        title={
          <Space>
            <WalletOutlined style={{ color: '#7C5C43' }} />
            <span style={{ fontWeight: 800 }}>Top Up Saldo PPOB</span>
          </Space>
        }
        open={topupOpen}
        onCancel={() => setTopupOpen(false)}
        onOk={handleTopup}
        okText={submitting ? 'Memproses...' : 'Top Up Sekarang'}
        confirmLoading={submitting}
        okButtonProps={{ size: 'large', style: { background: '#7C5C43', borderColor: '#7C5C43', fontWeight: 700 } }}
        cancelButtonProps={{ size: 'large' }}
        width={520}
        destroyOnClose
      >
        {/* Quick presets */}
        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ display: 'block', marginBottom: 8 }}>Nominal Cepat</Text>
          <Space wrap>
            {PRESETS.map((p) => (
              <Button
                key={p}
                size="small"
                type={parseInt(String(topupAmount).replace(/\D/g, ''), 10) === p ? 'primary' : 'default'}
                onClick={() => {
                  setTopupAmount(p.toLocaleString('id-ID'));
                  if (payMethod === 'duitku' && channels.length === 0) fetchChannels(p);
                }}
                style={{ borderRadius: 8, fontWeight: 700 }}
              >
                {fmtRp(p)}
              </Button>
            ))}
          </Space>
        </div>

        {/* Custom amount */}
        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ display: 'block', marginBottom: 8 }}>Atau Masukkan Nominal</Text>
          <InputNumber
            style={{ width: '100%' }}
            size="large"
            min={10000}
            value={parseInt(String(topupAmount).replace(/\D/g, ''), 10) || undefined}
            onChange={(v) => setTopupAmount(String(v || ''))}
            formatter={(v) => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
            parser={(v) => v.replace(/Rp\s?|(\.*)/g, '')}
            placeholder="Contoh: 100.000"
          />
        </div>

        <Divider style={{ margin: '16px 0' }} />

        {/* Payment method tabs */}
        <Text strong style={{ display: 'block', marginBottom: 12 }}>Metode Pembayaran</Text>
        <Row gutter={10} style={{ marginBottom: 16 }}>
          <Col span={12}>
            <Card
              hoverable
              onClick={() => {
                setPayMethod('duitku');
                if (channels.length === 0) {
                  const amt = parseInt(String(topupAmount).replace(/\D/g, ''), 10) || 50000;
                  fetchChannels(amt);
                }
              }}
              style={{
                borderRadius: 10,
                borderColor: payMethod === 'duitku' ? '#7C5C43' : '#f0f0f0',
                borderWidth: 2,
                background: payMethod === 'duitku' ? '#FFF7ED' : '#fff',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
              }}
              bodyStyle={{ padding: '12px 8px' }}
            >
              <CreditCardOutlined style={{ fontSize: 24, color: payMethod === 'duitku' ? '#7C5C43' : '#8c8c8c' }} />
              <div style={{ fontWeight: 800, marginTop: 4, color: payMethod === 'duitku' ? '#7C5C43' : '#595959' }}>
                Duitku
              </div>
              <Text type="secondary" style={{ fontSize: 10 }}>VA / QRIS Otomatis</Text>
            </Card>
          </Col>
          <Col span={12}>
            <Card
              hoverable
              onClick={() => setPayMethod('manual')}
              style={{
                borderRadius: 10,
                borderColor: payMethod === 'manual' ? '#7C5C43' : '#f0f0f0',
                borderWidth: 2,
                background: payMethod === 'manual' ? '#FFF7ED' : '#fff',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
              }}
              bodyStyle={{ padding: '12px 8px' }}
            >
              <BankOutlined style={{ fontSize: 24, color: payMethod === 'manual' ? '#7C5C43' : '#8c8c8c' }} />
              <div style={{ fontWeight: 800, marginTop: 4, color: payMethod === 'manual' ? '#7C5C43' : '#595959' }}>
                Transfer Manual
              </div>
              <Text type="secondary" style={{ fontSize: 10 }}>Verifikasi Super Admin</Text>
            </Card>
          </Col>
        </Row>

        {/* Duitku channel picker */}
        {payMethod === 'duitku' && (
          <div>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              Pilih Channel Pembayaran
              {channelLoading && <Spin size="small" style={{ marginLeft: 8 }} />}
            </Text>
            {channels.length === 0 && !channelLoading ? (
              <Button
                block
                onClick={() => {
                  const amt = parseInt(String(topupAmount).replace(/\D/g, ''), 10) || 50000;
                  fetchChannels(amt);
                }}
                icon={<ReloadOutlined />}
              >
                Muat Channel Pembayaran
              </Button>
            ) : (
              <Select
                style={{ width: '100%' }}
                size="large"
                value={selChannel}
                onChange={setSelChannel}
                loading={channelLoading}
                placeholder="Pilih channel..."
                optionLabelProp="label"
              >
                {channels.map((ch) => (
                  <Select.Option key={ch.code} value={ch.code} label={ch.name}>
                    <Space>
                      <CheckCircleOutlined style={{ color: selChannel === ch.code ? '#7C5C43' : '#d9d9d9' }} />
                      <span style={{ fontWeight: 700 }}>{ch.name}</span>
                      {ch.fee > 0 && <Text type="secondary" style={{ fontSize: 11 }}>+{fmtRp(ch.fee)}</Text>}
                    </Space>
                  </Select.Option>
                ))}
              </Select>
            )}
          </div>
        )}

        {payMethod === 'manual' && (
          <Alert
            type="info"
            showIcon
            message="Setelah submit, hubungi Super Admin untuk konfirmasi pembayaran transfer manual."
            style={{ borderRadius: 8 }}
          />
        )}
      </Modal>

      {/* ── MUTATION HISTORY MODAL ─────────────────────────────────────── */}
      <Modal
        title={
          <Space>
            <HistoryOutlined style={{ color: '#7C5C43' }} />
            <span style={{ fontWeight: 800 }}>Riwayat Mutasi Saldo PPOB</span>
          </Space>
        }
        open={mutOpen}
        onCancel={() => setMutOpen(false)}
        footer={[
          <Button key="close" onClick={() => setMutOpen(false)}>Tutup</Button>,
          <Button key="refresh" icon={<SyncOutlined />} onClick={fetchMutations} loading={mutLoading}>
            Refresh
          </Button>,
        ]}
        width={700}
        destroyOnClose
      >
        <Table
          columns={mutColumns}
          dataSource={mutations}
          rowKey="id"
          loading={mutLoading}
          size="small"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 500 }}
          locale={{ emptyText: 'Belum ada riwayat mutasi saldo.' }}
        />
      </Modal>

      {/* ── PRICE EDIT MODAL ───────────────────────────────────────────── */}
      <Modal
        title={`Atur Harga: ${editItem?.name}`}
        open={priceModal}
        onCancel={() => setPriceModal(false)}
        onOk={() => form.submit()}
        okText="Simpan"
        destroyOnClose
      >
        <div style={{ marginBottom: 16, padding: 12, background: '#f5f7fa', borderRadius: 8 }}>
          <Text type="secondary" style={{ display: 'block' }}>Kode: <b>{editItem?.product_code}</b></Text>
          <Text type="secondary" style={{ display: 'block' }}>
            Modal: <b>Rp {(Number(editItem?.base_price || 0) + Number(editItem?.admin_fee || 0)).toLocaleString('id-ID')}</b>
          </Text>
        </div>
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="sell_price" label="Harga Jual ke Pelanggan" rules={[{ required: true }]}>
            <InputNumber
              style={{ width: '100%' }}
              formatter={(v) => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(v) => v.replace(/Rp\s?|(,*)/g, '')}
              size="large"
            />
          </Form.Item>
          <Form.Item name="is_active" valuePropName="checked">
            <Switch checkedChildren="Aktif & Dijual" unCheckedChildren="Disembunyikan" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
