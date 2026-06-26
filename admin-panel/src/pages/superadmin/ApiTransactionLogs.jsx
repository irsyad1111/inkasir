import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Input, Select, Button, Space, Modal, Tabs, Row, Col, Divider, Tooltip, message } from 'antd';
import { EyeOutlined, SearchOutlined, ReloadOutlined, CreditCardOutlined, ApiOutlined, CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

export default function ApiTransactionLogs() {
  const [activeTab, setActiveTab] = useState('subscriptions');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // JSON viewer modal
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonTitle, setJsonTitle] = useState('');
  const [jsonContent, setJsonContent] = useState(null);

  const fetchData = async (tab = activeTab, page = 1, search = '', status = '') => {
    setLoading(true);
    try {
      let endpoint = '';
      let params = { page, search, per_page: 15 };

      if (tab === 'subscriptions') {
        endpoint = '/super-admin/subscriptions';
        if (status) params.status = status;
      } else if (tab === 'topups') {
        endpoint = '/super-admin/ppob/topups';
        if (status) params.status = status;
      } else if (tab === 'transactions') {
        endpoint = '/super-admin/ppob/transactions';
        if (status) params.status = status;
      }

      const response = await axios.get(endpoint, { params });
      setData(response.data.data || []);
      setTotal(response.data.total || 0);
      setCurrentPage(response.data.current_page || 1);
    } catch (error) {
      console.error(error);
      message.error('Gagal memuat log transaksi API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(activeTab, 1, '', '');
    setSearchText('');
    setStatusFilter('');
  }, [activeTab]);

  const handleSearch = (val) => {
    setSearchText(val);
    fetchData(activeTab, 1, val, statusFilter);
  };

  const handleStatusChange = (val) => {
    setStatusFilter(val || '');
    fetchData(activeTab, 1, searchText, val || '');
  };

  const handleRefresh = () => {
    fetchData(activeTab, currentPage, searchText, statusFilter);
  };

  const showJsonModal = (title, content) => {
    setJsonTitle(title);
    setJsonContent(content);
    setJsonModalOpen(true);
  };

  // ─── TAB 1: SUBSCRIPTION COLUMNS (DUITKU) ───
  const subscriptionColumns = [
    {
      title: 'Tenant / Outlet',
      key: 'tenant',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 700 }}>{r.tenant?.name || '-'}</span>
          <span style={{ fontSize: 11, color: '#888' }}>{r.tenant?.email}</span>
        </Space>
      )
    },
    {
      title: 'Paket / Siklus',
      key: 'plan',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <Tag color="purple" style={{ fontWeight: 600 }}>{r.plan?.name || 'Default'}</Tag>
          <span style={{ fontSize: 11, textTransform: 'capitalize' }}>
            {r.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'}
          </span>
        </Space>
      )
    },
    {
      title: 'Duitku Ref',
      dataIndex: 'payment_ref',
      key: 'payment_ref',
      render: (v) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{v || '-'}</span>
    },
    {
      title: 'Total Bayar',
      key: 'amount',
      render: (_, r) => (
        <strong style={{ color: '#FF5500' }}>Rp {Number(r.final_amount).toLocaleString('id-ID')}</strong>
      )
    },
    {
      title: 'Channel',
      dataIndex: 'payment_channel',
      key: 'payment_channel',
      render: (v) => <Tag color="blue">{v?.toUpperCase() || 'MANUAL'}</Tag>
    },
    {
      title: 'Status Langganan',
      dataIndex: 'status',
      key: 'status',
      render: (v) => {
        let color = 'default';
        if (v === 'active') color = 'green';
        if (v === 'pending') color = 'orange';
        if (v === 'cancelled') color = 'red';
        return <Tag color={color}>{v?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Status Bayar',
      dataIndex: 'payment_status',
      key: 'payment_status',
      render: (v, r) => (
        <Space direction="vertical" size={0}>
          <Tag color={v === 'paid' ? 'success' : 'warning'}>{v?.toUpperCase()}</Tag>
          {r.paid_at && <span style={{ fontSize: 10, color: '#888' }}>{dayjs(r.paid_at).format('DD MMM YY, HH:mm')}</span>}
        </Space>
      )
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, r) => (
        <Tooltip title="Lihat Payload Duitku">
          <Button 
            type="text" 
            icon={<EyeOutlined />} 
            onClick={() => showJsonModal(`Payload Duitku - Ref: ${r.payment_ref}`, r.payment_data)} 
            disabled={!r.payment_data}
          />
        </Tooltip>
      )
    }
  ];

  // ─── TAB 2: PPOB TOPUPS (DUITKU & MANUAL) ───
  const topupColumns = [
    {
      title: 'Tenant / Outlet',
      key: 'tenant',
      render: (_, r) => <strong style={{ color: '#2A1C15' }}>{r.tenant?.name || '-'}</strong>
    },
    {
      title: 'Jumlah Top Up',
      dataIndex: 'amount',
      key: 'amount',
      render: (v) => <strong style={{ color: '#22C55E' }}>Rp {Number(v).toLocaleString('id-ID')}</strong>
    },
    {
      title: 'Reference / Invoice',
      dataIndex: 'reference',
      key: 'reference',
      render: (v) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{v}</span>
    },
    {
      title: 'Metode Bayar',
      dataIndex: 'payment_method',
      key: 'payment_method',
      render: (v) => <Tag color="blue">{v?.toUpperCase() || '-'}</Tag>
    },
    {
      title: 'Tanggal',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (v) => dayjs(v).format('DD MMM YYYY, HH:mm')
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (v) => {
        let color = 'default';
        if (v === 'success') color = 'green';
        if (v === 'pending') color = 'orange';
        if (v === 'failed') color = 'red';
        return <Tag color={color}>{v?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, r) => (
        <Tooltip title="Lihat Callback Payload">
          <Button 
            type="text" 
            icon={<EyeOutlined />} 
            onClick={() => showJsonModal(`Payload Topup - Ref: ${r.reference}`, r.payment_data)}
            disabled={!r.payment_data}
          />
        </Tooltip>
      )
    }
  ];

  // ─── TAB 3: PPOB TRANSACTIONS (DIGIFLAZZ) ───
  const ppobColumns = [
    {
      title: 'Tenant / Outlet',
      key: 'tenant',
      render: (_, r) => <span style={{ fontWeight: 600 }}>{r.tenant?.name || '-'}</span>
    },
    {
      title: 'Produk PPOB',
      key: 'product',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <strong>{r.ppob_product?.name || '-'}</strong>
          <span style={{ fontSize: 11, color: '#888' }}>
            Kode: {r.ppob_product?.product_code || '-'} | Kategori: {r.ppob_product?.category?.name || '-'}
          </span>
        </Space>
      )
    },
    {
      title: 'No. Pelanggan',
      dataIndex: 'customer_no',
      key: 'customer_no',
      render: (v) => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span>
    },
    {
      title: 'Harga Beli (Base)',
      dataIndex: 'base_price',
      key: 'base_price',
      render: (v) => `Rp ${Number(v).toLocaleString('id-ID')}`
    },
    {
      title: 'Harga Jual (Sell)',
      dataIndex: 'sell_price',
      key: 'sell_price',
      render: (v) => <strong>Rp ${Number(v).toLocaleString('id-ID')}</strong>
    },
    {
      title: 'Profit Platform',
      dataIndex: 'profit',
      key: 'profit',
      render: (v) => <span style={{ color: '#22C55E', fontWeight: 700 }}>+Rp {Number(v).toLocaleString('id-ID')}</span>
    },
    {
      title: 'Status API',
      dataIndex: 'status',
      key: 'status',
      render: (v) => {
        let color = 'default';
        if (v === 'success') color = 'green';
        if (v === 'pending') color = 'orange';
        if (v === 'failed') color = 'red';
        return <Tag color={color}>{v?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Keterangan API',
      dataIndex: 'message',
      key: 'message',
      render: (v) => <span style={{ fontSize: 12, color: '#666' }}>{v || '-'}</span>
    },
    {
      title: 'SN / Token',
      dataIndex: 'serial_number',
      key: 'serial_number',
      render: (v) => <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#444' }}>{v || '-'}</span>
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, r) => (
        <Tooltip title="Lihat Response Digiflazz">
          <Button 
            type="text" 
            icon={<EyeOutlined />} 
            onClick={() => showJsonModal(`Response Digiflazz - Ref: ${r.ref_id}`, r.response_data)}
            disabled={!r.response_data}
          />
        </Tooltip>
      )
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800 }}>Log Transaksi API Gateway</h2>
          <p style={{ color: '#888', margin: 0 }}>Pantau callback Duitku (langganan &amp; top up) dan respon transaksi Digiflazz secara real-time.</p>
        </div>
        <Button icon={<ReloadOutlined />} onClick={handleRefresh} loading={loading}>
          Segarkan Data
        </Button>
      </div>

      <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key)}
          size="large"
          type="line"
          items={[
            {
              key: 'subscriptions',
              label: (
                <span>
                  <CreditCardOutlined />
                  Duitku: Langganan &amp; Lisensi
                </span>
              ),
            },
            {
              key: 'topups',
              label: (
                <span>
                  <CreditCardOutlined style={{ color: '#10B981' }} />
                  Duitku: Top Up Saldo PPOB
                </span>
              ),
            },
            {
              key: 'transactions',
              label: (
                <span>
                  <ApiOutlined style={{ color: '#722ED1' }} />
                  Digiflazz: Transaksi PPOB
                </span>
              ),
            },
          ]}
        />

        {/* Filter Section */}
        <div style={{ margin: '16px 0', display: 'flex', gap: 12 }}>
          <Input.Search
            placeholder={
              activeTab === 'subscriptions' 
                ? 'Cari nama toko, email, ref...' 
                : activeTab === 'topups' 
                ? 'Cari nama toko, reference...'
                : 'Cari nama toko, no pelanggan, ref_id...'
            }
            allowClear
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onSearch={handleSearch}
            style={{ width: 340 }}
            enterButton
          />

          <Select
            placeholder="Filter Status"
            value={statusFilter || undefined}
            onChange={handleStatusChange}
            allowClear
            style={{ width: 200 }}
          >
            {activeTab === 'subscriptions' ? (
              <>
                <Select.Option value="active">Active (Aktif)</Select.Option>
                <Select.Option value="pending">Pending (Menunggu Pembayaran)</Select.Option>
                <Select.Option value="cancelled">Cancelled (Batal / Gagal)</Select.Option>
              </>
            ) : (
              <>
                <Select.Option value="success">Success</Select.Option>
                <Select.Option value="pending">Pending</Select.Option>
                <Select.Option value="failed">Failed</Select.Option>
              </>
            )}
          </Select>
        </div>

        {/* Table representation based on Active Tab */}
        <div className="table-scroll-x">
          <Table
            dataSource={data}
            loading={loading}
            rowKey="id"
            columns={
              activeTab === 'subscriptions' 
                ? subscriptionColumns 
                : activeTab === 'topups' 
                ? topupColumns 
                : ppobColumns
            }
            scroll={{ x: 1000 }}
            pagination={{
              current: currentPage,
              total: total,
              pageSize: 15,
              onChange: (page) => fetchData(activeTab, page, searchText, statusFilter),
            }}
          />
        </div>
      </Card>

      {/* JSON Payload viewer modal */}
      <Modal
        title={jsonTitle}
        open={jsonModalOpen}
        onCancel={() => setJsonModalOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setJsonModalOpen(false)}>
            Tutup
          </Button>
        ]}
        width={650}
      >
        <div style={{ background: '#1E1E1E', padding: 16, borderRadius: 8, marginTop: 12, overflow: 'auto', maxHeight: 400 }}>
          <pre style={{ margin: 0, color: '#9CDCFE', fontFamily: 'monospace', fontSize: 12 }}>
            {jsonContent ? JSON.stringify(jsonContent, null, 2) : '{}'}
          </pre>
        </div>
      </Modal>
    </div>
  );
}
