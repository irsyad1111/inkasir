import React, { useState, useEffect, useCallback } from 'react';
import {
  Table, Input, Select, DatePicker, Button, Tag, Modal,
  Descriptions, Divider, Space, Row, Col, Statistic, Card,
  Typography, message, Tooltip, Popconfirm
} from 'antd';
import PosPrintReceipt from '../pos/PosPrintReceipt';
import {
  SearchOutlined, EyeOutlined, PrinterOutlined,
  FileTextOutlined, ReloadOutlined, ShoppingCartOutlined, DeleteOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import axios from 'axios';

const { RangePicker } = DatePicker;
const { Text, Title } = Typography;

const fmt = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

const statusColor = { completed: 'green', voided: 'red', returned: 'orange', pending: 'gold' };
const statusLabel = { completed: 'Selesai', voided: 'Dibatalkan', returned: 'Diretur', pending: 'Menunggu' };
const typeLabel   = { sale: 'Penjualan', return: 'Retur', void: 'Void' };

export default function TransactionList() {
  const [transactions, setTransactions]   = useState([]);
  const [loading, setLoading]             = useState(false);
  const [pagination, setPagination]       = useState({ current: 1, pageSize: 20, total: 0 });
  const [summary, setSummary]             = useState(null);

  // Filters
  const [search, setSearch]       = useState('');
  const [status, setStatus]       = useState('');
  const [dateRange, setDateRange] = useState([]);

  // Detail modal
  const [detail, setDetail]       = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [printReceiptData, setPrintReceiptData] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);

  const fetchTransactions = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = {
        page,
        per_page: pagination.pageSize,
        search:    search   || undefined,
        status:    status   || undefined,
        date_from: dateRange[0] ? dateRange[0].format('YYYY-MM-DD') : undefined,
        date_to:   dateRange[1] ? dateRange[1].format('YYYY-MM-DD') : undefined,
      };
      const { data } = await axios.get('/admin/transactions', { params });
      setTransactions(data.data || []);
      setPagination(p => ({ ...p, current: data.current_page, total: data.total }));
    } catch {
      message.error('Gagal memuat data transaksi');
    } finally {
      setLoading(false);
    }
  }, [search, status, dateRange, pagination.pageSize]);

  const fetchSummary = useCallback(async () => {
    try {
      const params = {
        date_from: dateRange[0] ? dateRange[0].format('YYYY-MM-DD') : undefined,
        date_to:   dateRange[1] ? dateRange[1].format('YYYY-MM-DD') : undefined,
      };
      const { data } = await axios.get('/admin/transactions/summary', { params });
      setSummary(data);
    } catch {/* silent */}
  }, [dateRange]);

  useEffect(() => {
    fetchTransactions(1);
    fetchSummary();
    axios.get('/pos/store-settings')
      .then(res => setStoreSettings(res.data))
      .catch(err => console.warn('Gagal memuat setting toko:', err));
  }, []);

  const handleSearch = () => { fetchTransactions(1); fetchSummary(); };

  const openDetail = async (id) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const { data } = await axios.get(`/admin/transactions/${id}`);
      setDetail(data);
    } catch {
      message.error('Gagal memuat detail transaksi');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDeleteTransaction = async (id) => {
    try {
      await axios.delete(`/admin/transactions/${id}`);
      message.success('Transaksi berhasil dihapus');
      fetchTransactions(pagination.current);
      fetchSummary();
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menghapus transaksi');
    }
  };

  const methodLabel = (payments = []) => {
    const methods = [...new Set(payments.map(p => p.method.toUpperCase()))];
    return methods.join(' + ') || '-';
  };

  const columns = [
    {
      title: 'No. Invoice',
      dataIndex: 'transaction_code',
      key: 'transaction_code',
      width: 160,
      render: (code, row) => (
        <Space direction="vertical" size={0}>
          <Text strong style={{ color: '#1e40af', fontSize: 13 }}>{code}</Text>
          <Text type="secondary" style={{ fontSize: 11 }}>
            {dayjs(row.created_at).format('DD/MM/YYYY HH:mm')}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Kasir',
      dataIndex: 'cashier',
      key: 'cashier',
      width: 120,
      render: (c) => c?.name || '-',
    },
    {
      title: 'Member',
      dataIndex: 'member',
      key: 'member',
      width: 120,
      render: (m, row) => m ? (
        <Space direction="vertical" size={2}>
          <Tag color="blue">{m.name}</Tag>
          {Number(row.point_redeemed || 0) > 0 && (
            <Tag color="red" style={{ fontSize: 10, margin: 0 }}>-{Number(row.point_redeemed)} Pts</Tag>
          )}
        </Space>
      ) : <Text type="secondary">-</Text>,
    },
    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      width: 130,
      align: 'right',
      render: (total, row) => (
        <Space direction="vertical" size={0} style={{ textAlign: 'right' }}>
          <Text strong style={{ fontSize: 14, color: '#059669' }}>{fmt(total)}</Text>
          {Number(row.tax_amount) > 0 && (
            <Text type="secondary" style={{ fontSize: 11 }}>Pajak: {fmt(row.tax_amount)}</Text>
          )}
          {Number(row.discount_amount) > 0 && (
            <Text style={{ fontSize: 11, color: '#dc2626' }}>Diskon: -{fmt(row.discount_amount)}</Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Metode',
      dataIndex: 'payments',
      key: 'payments',
      width: 110,
      render: (payments) => (
        <Tag color="purple">{methodLabel(payments)}</Tag>
      ),
    },
    {
      title: 'Tipe',
      dataIndex: 'type',
      key: 'type',
      width: 90,
      render: (t) => <Tag>{typeLabel[t] || t}</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s) => <Tag color={statusColor[s]}>{statusLabel[s] || s}</Tag>,
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 110,
      fixed: 'right',
      render: (_, row) => (
        <Space size={4}>
          <Tooltip title="Lihat Detail">
            <Button
              type="text"
              icon={<EyeOutlined />}
              onClick={() => openDetail(row.id)}
              style={{ color: '#6366f1' }}
            />
          </Tooltip>
          <Popconfirm
            title="Hapus transaksi ini?"
            description="Tindakan ini permanen dan tidak dapat dibatalkan!"
            onConfirm={() => handleDeleteTransaction(row.id)}
            okText="Ya, Hapus"
            cancelText="Batal"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Hapus Transaksi">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24, background: '#f8fafc', minHeight: '100vh' }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0, color: '#0f172a' }}>
          <FileTextOutlined style={{ marginRight: 10, color: '#6366f1' }} />
          Riwayat Transaksi
        </Title>
        <Text type="secondary">Lihat dan kelola semua transaksi penjualan</Text>
      </div>

      {/* Summary Cards */}
      {summary && (
        <Row gutter={16} style={{ marginBottom: 20 }}>
          {[
            { title: 'Total Transaksi', value: summary.total_transactions, prefix: <ShoppingCartOutlined />, color: '#6366f1', suffix: 'transaksi' },
            { title: 'Total Penjualan', value: fmt(summary.total_revenue), color: '#059669' },
            { title: 'Total Pajak', value: fmt(summary.total_tax), color: '#b45309' },
            { title: 'Total Diskon', value: fmt(summary.total_discount), color: '#dc2626' },
          ].map((item, i) => (
            <Col xs={24} sm={12} lg={6} key={i}>
              <Card
                style={{
                  borderRadius: 12,
                  border: 'none',
                  boxShadow: '0 1px 8px rgba(0,0,0,0.08)',
                  background: '#fff'
                }}
              >
                <Statistic
                  title={<span style={{ color: '#64748b', fontSize: 13 }}>{item.title}</span>}
                  value={item.value}
                  valueStyle={{ color: item.color, fontSize: 20, fontWeight: 700 }}
                  suffix={item.suffix}
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Filters */}
      <Card
        style={{ borderRadius: 12, border: 'none', boxShadow: '0 1px 8px rgba(0,0,0,0.06)', marginBottom: 16 }}
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={8}>
            <Input
              allowClear
              placeholder="Cari no. invoice, kasir, member..."
              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
              value={search}
              onChange={e => setSearch(e.target.value)}
              onPressEnter={handleSearch}
            />
          </Col>
          <Col xs={24} md={6}>
            <RangePicker
              style={{ width: '100%' }}
              value={dateRange}
              onChange={setDateRange}
              format="DD/MM/YYYY"
              placeholder={['Dari Tanggal', 'Sampai Tanggal']}
            />
          </Col>
          <Col xs={24} md={4}>
            <Select
              style={{ width: '100%' }}
              placeholder="Semua Status"
              allowClear
              value={status || undefined}
              onChange={setStatus}
              options={[
                { label: 'Selesai',     value: 'completed' },
                { label: 'Diretur',     value: 'returned'  },
                { label: 'Dibatalkan',  value: 'voided'    },
              ]}
            />
          </Col>
          <Col xs={24} md={6}>
            <Space>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                Cari
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  setSearch(''); setStatus(''); setDateRange([]);
                  setTimeout(() => { fetchTransactions(1); fetchSummary(); }, 100);
                }}
              >
                Reset
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Table */}
      <Card
        style={{ borderRadius: 12, border: 'none', boxShadow: '0 1px 8px rgba(0,0,0,0.06)' }}
      >
        <Table
          columns={columns}
          dataSource={transactions}
          rowKey="id"
          loading={loading}
          scroll={{ x: 900 }}
          pagination={{
            current:   pagination.current,
            pageSize:  pagination.pageSize,
            total:     pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} transaksi`,
            onChange:  (page) => fetchTransactions(page),
          }}
        />
      </Card>

      {/* Detail Modal */}
      <Modal
        open={detailOpen}
        onCancel={() => { setDetailOpen(false); setDetail(null); }}
        width={680}
        footer={[
          <Button key="close" onClick={() => { setDetailOpen(false); setDetail(null); }} style={{ borderRadius: 8 }}>
            Tutup
          </Button>,
          <Button
            key="print"
            type="primary"
            icon={<PrinterOutlined />}
            style={{ borderRadius: 8, background: 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)', border: 'none' }}
            onClick={() => {
              setPrintReceiptData(detail);
            }}
          >
            Cetak Struk
          </Button>
        ]}
        title={
          <Space>
            <FileTextOutlined style={{ color: '#6366f1' }} />
            <span>Detail Transaksi — {detail?.transaction_code}</span>
          </Space>
        }
      >
        {detailLoading && <div style={{ textAlign: 'center', padding: 40 }}>Memuat...</div>}
        {!detailLoading && detail && (
          <>
            <Descriptions column={2} size="small" bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="No. Invoice">{detail.transaction_code}</Descriptions.Item>
              <Descriptions.Item label="Tanggal">
                {dayjs(detail.created_at).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="Kasir">{detail.cashier?.name || '-'}</Descriptions.Item>
              <Descriptions.Item label="Member">{detail.member?.name || '-'}</Descriptions.Item>
              <Descriptions.Item label="Tipe">{typeLabel[detail.type]}</Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={statusColor[detail.status]}>{statusLabel[detail.status]}</Tag>
              </Descriptions.Item>
              {detail.payments?.some(p => p.reference) && (
                <Descriptions.Item label="No. Referensi" span={2}>
                  <Text copyable style={{ fontFamily: 'monospace' }}>
                    {detail.payments.filter(p => p.reference).map(p => p.reference).join(', ')}
                  </Text>
                </Descriptions.Item>
              )}
            </Descriptions>

            <Divider orientation="left" style={{ fontSize: 13 }}>Item Produk</Divider>
            <Table
              size="small"
              dataSource={detail.items || []}
              rowKey="id"
              pagination={false}
              columns={[
                { title: 'Produk',   dataIndex: 'product_name', key: 'name' },
                { title: 'Qty',      dataIndex: 'quantity',     key: 'qty',  width: 60, align: 'center' },
                { title: 'Harga',    dataIndex: 'unit_price',   key: 'price', width: 110, render: fmt },
                { title: 'Subtotal', dataIndex: 'subtotal',     key: 'sub',   width: 120, render: fmt },
              ]}
            />

            <Divider />
            <Row justify="end">
              <Col xs={24} sm={12}>
                {[
                  ['Subtotal',   detail.subtotal],
                  ['Diskon',     detail.discount_amount > 0 ? `-${fmt(detail.discount_amount)}` : null],
                  [detail.point_value > 0 ? `Potongan Poin (-${Number(detail.point_redeemed || 0)} Pts)` : null, detail.point_value > 0 ? `-${fmt(detail.point_value)}` : null],
                  ['Pajak',      detail.tax_amount > 0 ? fmt(detail.tax_amount) : null],
                  ['Service',    detail.service_charge > 0 ? fmt(detail.service_charge) : null],
                ].filter(([k, v]) => k && v).map(([label, val]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                    <Text type="secondary">{label}</Text>
                    <Text>{val}</Text>
                  </div>
                ))}
                <Divider style={{ margin: '8px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text strong style={{ fontSize: 16 }}>
                    {Number(detail.payments?.[0]?.payment_data?.admin_fee || 0) > 0 ? 'TOTAL BELANJA' : 'TOTAL'}
                  </Text>
                  <Text strong style={{ fontSize: 18, color: Number(detail.payments?.[0]?.payment_data?.admin_fee || 0) > 0 ? undefined : '#059669' }}>
                    {fmt(detail.total)}
                  </Text>
                </div>
                {Number(detail.payments?.[0]?.payment_data?.admin_fee || 0) > 0 && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 4 }}>
                      <Text type="secondary">Biaya Admin QRIS</Text>
                      <Text>{fmt(detail.payments[0].payment_data.admin_fee)}</Text>
                    </div>
                    <Divider style={{ margin: '4px 0' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Text strong style={{ fontSize: 16 }}>TOTAL BAYAR</Text>
                      <Text strong style={{ fontSize: 18, color: '#059669' }}>
                        {fmt(Number(detail.total) + Number(detail.payments[0].payment_data.admin_fee))}
                      </Text>
                    </div>
                  </>
                )}
                <div className="page-toolbar">
                  <Text type="secondary">Bayar ({detail.payments?.map(p => p.method).join(', ')})</Text>
                  <Text>{fmt(detail.paid_amount)}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Kembalian</Text>
                  <Text strong>{fmt(detail.change_amount)}</Text>
                </div>
                {Number(detail.point_earned || 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text type="secondary">Poin Diperoleh</Text>
                    <Text style={{ color: '#059669', fontWeight: 'bold' }}>+{Number(detail.point_earned)} Pts</Text>
                  </div>
                )}
              </Col>
            </Row>
          </>
        )}
      </Modal>

      {printReceiptData && (
        <PosPrintReceipt
          data={printReceiptData}
          storeSettings={storeSettings}
          onClose={() => setPrintReceiptData(null)}
        />
      )}
    </div>
  );
}
