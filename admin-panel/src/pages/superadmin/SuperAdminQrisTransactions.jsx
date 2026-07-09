import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Input, Select, Button, Space, Row, Col, Drawer, Descriptions, Divider, message, Typography, Statistic } from 'antd';
import { ReloadOutlined, SearchOutlined, EyeOutlined, QrcodeOutlined, ShopOutlined, UserOutlined, ClockCircleOutlined, CheckCircleOutlined, DollarCircleOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';

const { Text, Title } = Typography;

export default function SuperAdminQrisTransactions() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState({
    total_count: 0,
    total_volume: 0,
    completed_count: 0,
    completed_volume: 0,
    pending_count: 0,
    pending_volume: 0
  });
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  
  // Filters
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [tenantFilter, setTenantFilter] = useState('');
  const [tenantsList, setTenantsList] = useState([]);

  // Detail Drawer
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  const fetchTenants = async () => {
    try {
      const { data } = await axios.get('/super-admin/tenants');
      setTenantsList(data.data || data || []);
    } catch (e) {
      console.error('Failed to fetch tenants:', e);
    }
  };

  const fetchData = async (page = 1, search = '', status = '', tenant = '') => {
    setLoading(true);
    try {
      const params = {
        page,
        per_page: pageSize,
        search,
        status,
        tenant_id: tenant
      };

      const response = await axios.get('/super-admin/qris-withdrawals/qris-transactions', { params });
      
      const payload = response.data;
      if (payload && payload.transactions) {
        setData(payload.transactions.data || []);
        setTotal(payload.transactions.total || 0);
        setCurrentPage(payload.transactions.current_page || 1);
        if (payload.summary) {
          setSummary(payload.summary);
        }
      } else {
        setData(payload.data || []);
        setTotal(payload.total || 0);
        setCurrentPage(payload.current_page || 1);
      }
    } catch (error) {
      console.error(error);
      message.error('Gagal memuat data transaksi QRIS terpusat');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
    fetchData(1, searchText, statusFilter, tenantFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, tenantFilter]);

  const handleSearch = () => {
    fetchData(1, searchText, statusFilter, tenantFilter);
  };

  const handleReset = () => {
    setSearchText('');
    setStatusFilter('');
    setTenantFilter('');
    fetchData(1, '', '', '');
  };

  const handleRefresh = () => {
    fetchData(currentPage, searchText, statusFilter, tenantFilter);
  };

  const openDetail = (record) => {
    setSelectedRecord(record);
    setDrawerVisible(true);
  };

  const formatRupiah = (val) => {
    return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
  };

  const columns = [
    {
      title: 'Tenant / Toko',
      key: 'tenant',
      render: (_, r) => {
        if (!r.tenant) return <span style={{ color: '#8A7A71' }}>Unknown Merchant</span>;
        return (
          <Link to={`/superadmin/tenants/${r.tenant?.id}`} style={{ display: 'block' }}>
            <Space direction="vertical" size={0}>
              <span style={{ fontWeight: 700, color: '#f06209', textDecoration: 'underline' }}>{r.tenant?.name}</span>
              <span style={{ fontSize: 11, color: '#8A7A71' }}>Subdomain: {r.tenant?.subdomain || '-'}</span>
            </Space>
          </Link>
        );
      }
    },
    {
      title: 'Transaksi & Struk',
      key: 'code',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <Text strong style={{ color: '#1E293B' }}>{r.transaction_code}</Text>
          <Text type="secondary" style={{ fontSize: 11 }}>Struk: {r.receipt_number || '-'}</Text>
        </Space>
      )
    },
    {
      title: 'Pelanggan / Member',
      key: 'member',
      render: (_, r) => {
        if (!r.member) return <Text type="secondary">Pelanggan Umum</Text>;
        return (
          <Space direction="vertical" size={0}>
            <Text strong style={{ color: '#475569' }}>{r.member.name}</Text>
            <Text type="secondary" style={{ fontSize: 11 }}>{r.member.phone || '-'}</Text>
          </Space>
        );
      }
    },
    {
      title: 'Total Pembayaran',
      dataIndex: 'total',
      key: 'total',
      render: (v) => <Text strong style={{ color: '#0F172A' }}>{formatRupiah(v)}</Text>
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (v) => {
        if (v === 'completed') return <Tag color="success" style={{ fontWeight: 700 }}>SELESAI</Tag>;
        if (v === 'pending') return <Tag color="warning" style={{ fontWeight: 700 }}>PENDING</Tag>;
        return <Tag color="error" style={{ fontWeight: 700 }}>{v.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Tanggal & Waktu',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (v) => dayjs(v).format('DD MMM YYYY, HH:mm')
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, r) => (
        <Button 
          type="primary" 
          ghost 
          icon={<EyeOutlined />} 
          size="small" 
          onClick={() => openDetail(r)}
        >
          Detail
        </Button>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ marginBottom: '24px' }}>
        <Title level={3} style={{ margin: 0, color: '#1E293B', fontWeight: 900 }}>
          <QrcodeOutlined style={{ marginRight: 8, color: '#f06209' }} />
          Transaksi QRIS Terpusat
        </Title>
        <Text type="secondary">
          Laporan real-time tracking seluruh transaksi kasir POS merchant yang menggunakan metode QRIS Terpusat (InKasir).
        </Text>
      </div>

      {/* ─── SUMMARY CARDS ─── */}
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} md={8}>
          <Card 
            bordered={false} 
            style={{ 
              background: 'linear-gradient(135deg, #FFEDD5 0%, #FED7AA 100%)', 
              borderRadius: '16px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
            }}
          >
            <Statistic
              title={<span style={{ color: '#C2410C', fontWeight: 800 }}>TOTAL VOLUME QRIS</span>}
              value={summary.total_volume}
              precision={0}
              formatter={(val) => formatRupiah(val)}
              valueStyle={{ color: '#9A3412', fontWeight: 900, fontSize: '24px' }}
              prefix={<DollarCircleOutlined />}
            />
            <div style={{ marginTop: '8px', color: '#9A3412', fontSize: '12px', fontWeight: 700 }}>
              Dari total {summary.total_count} transaksi kasir
            </div>
          </Card>
        </Col>
        
        <Col xs={24} md={8}>
          <Card 
            bordered={false} 
            style={{ 
              background: 'linear-gradient(135deg, #DCFCE7 0%, #BBF7D0 100%)', 
              borderRadius: '16px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
            }}
          >
            <Statistic
              title={<span style={{ color: '#15803D', fontWeight: 800 }}>TRANSAKSI BERHASIL</span>}
              value={summary.completed_volume}
              precision={0}
              formatter={(val) => formatRupiah(val)}
              valueStyle={{ color: '#166534', fontWeight: 900, fontSize: '24px' }}
              prefix={<CheckCircleOutlined />}
            />
            <div style={{ marginTop: '8px', color: '#166534', fontSize: '12px', fontWeight: 700 }}>
              Total {summary.completed_count} transaksi selesai
            </div>
          </Card>
        </Col>

        <Col xs={24} md={8}>
          <Card 
            bordered={false} 
            style={{ 
              background: 'linear-gradient(135deg, #FEF9C3 0%, #FEF08A 100%)', 
              borderRadius: '16px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
            }}
          >
            <Statistic
              title={<span style={{ color: '#A16207', fontWeight: 800 }}>PENDING / BELUM DIBAYAR</span>}
              value={summary.pending_volume}
              precision={0}
              formatter={(val) => formatRupiah(val)}
              valueStyle={{ color: '#854D0E', fontWeight: 900, fontSize: '24px' }}
              prefix={<ClockCircleOutlined />}
            />
            <div style={{ marginTop: '8px', color: '#854D0E', fontSize: '12px', fontWeight: 700 }}>
              Total {summary.pending_count} transaksi pending
            </div>
          </Card>
        </Col>
      </Row>

      {/* ─── FILTERS ─── */}
      <Card style={{ marginBottom: '20px', borderRadius: '12px' }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={8} lg={6}>
            <Input
              placeholder="Cari Kode Transaksi, Pelanggan..."
              prefix={<SearchOutlined style={{ color: '#f06209' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>
          <Col xs={24} sm={8} lg={5}>
            <Select
              style={{ width: '100%' }}
              placeholder="Filter Status"
              value={statusFilter || undefined}
              onChange={(val) => setStatusFilter(val || '')}
              allowClear
            >
              <Select.Option value="completed">Selesai (Completed)</Select.Option>
              <Select.Option value="pending">Pending</Select.Option>
              <Select.Option value="failed">Gagal / Dibatalkan</Select.Option>
            </Select>
          </Col>
          <Col xs={24} sm={8} lg={5}>
            <Select
              showSearch
              style={{ width: '100%' }}
              placeholder="Filter Merchant"
              value={tenantFilter || undefined}
              onChange={(val) => setTenantFilter(val || '')}
              filterOption={(input, option) =>
                (option?.children ?? '').toLowerCase().includes(input.toLowerCase())
              }
              allowClear
            >
              {tenantsList.map((t) => (
                <Select.Option key={t.id} value={t.id}>{t.name}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={24} lg={8}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button type="primary" onClick={handleSearch} icon={<SearchOutlined />}>
                Cari
              </Button>
              <Button onClick={handleReset}>
                Reset
              </Button>
              <Button onClick={handleRefresh} icon={<ReloadOutlined />}>
                Refresh
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* ─── TABLE ─── */}
      <Card style={{ borderRadius: '12px' }}>
        <Table
          columns={columns}
          dataSource={data}
          loading={loading}
          rowKey="id"
          pagination={{
            current: currentPage,
            pageSize: pageSize,
            total: total,
            showSizeChanger: true,
            pageSizeOptions: ['15', '30', '50'],
            onChange: (page, size) => {
              setPageSize(size);
              fetchData(page, searchText, statusFilter, tenantFilter);
            }
          }}
        />
      </Card>

      {/* ─── DETAIL DRAWER ─── */}
      <Drawer
        title={
          <span style={{ fontWeight: 800 }}>
            <QrcodeOutlined style={{ marginRight: 8, color: '#f06209' }} />
            Detail Transaksi QRIS Terpusat
          </span>
        }
        placement="right"
        width={650}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        destroyOnClose
      >
        {selectedRecord && (
          <div>
            <Descriptions title="Informasi Utama" bordered column={1} size="small">
              <Descriptions.Item label="Kode Transaksi">
                <Text strong style={{ color: '#f06209' }}>{selectedRecord.transaction_code}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Nomor Struk">
                {selectedRecord.receipt_number || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Status Pembayaran">
                {selectedRecord.status === 'completed' ? (
                  <Tag color="success" style={{ fontWeight: 700 }}>SELESAI (COMPLETED)</Tag>
                ) : selectedRecord.status === 'pending' ? (
                  <Tag color="warning" style={{ fontWeight: 700 }}>PENDING</Tag>
                ) : (
                  <Tag color="error" style={{ fontWeight: 700 }}>{selectedRecord.status.toUpperCase()}</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Tanggal Transaksi">
                {dayjs(selectedRecord.created_at).format('DD MMMM YYYY, HH:mm:ss')}
              </Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '16px 0' }} />

            <Descriptions title="Detail Merchant & Kasir" bordered column={1} size="small">
              <Descriptions.Item label="Merchant / Toko">
                <Space>
                  <ShopOutlined style={{ color: '#f06209' }} />
                  <Text strong>{selectedRecord.tenant?.name || '-'}</Text>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Cabang / Outlet">
                {selectedRecord.branch?.name || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Operator / Kasir">
                <Space>
                  <UserOutlined />
                  {selectedRecord.cashier?.name || '-'}
                </Space>
              </Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '16px 0' }} />

            <Descriptions title="Informasi Pelanggan" bordered column={1} size="small">
              <Descriptions.Item label="Nama Pelanggan">
                {selectedRecord.member?.name || 'Pelanggan Umum'}
              </Descriptions.Item>
              <Descriptions.Item label="Nomor Telepon">
                {selectedRecord.member?.phone || '-'}
              </Descriptions.Item>
            </Descriptions>

            <Divider style={{ margin: '16px 0' }} />

            <Descriptions title="Rincian Pembayaran" bordered column={1} size="small">
              <Descriptions.Item label="Subtotal">
                {formatRupiah(selectedRecord.subtotal)}
              </Descriptions.Item>
              <Descriptions.Item label="Diskon">
                {formatRupiah(selectedRecord.discount_amount)}
              </Descriptions.Item>
              <Descriptions.Item label="Pajak">
                {formatRupiah(selectedRecord.tax_amount)}
              </Descriptions.Item>
              <Descriptions.Item label="Biaya Layanan">
                {formatRupiah(selectedRecord.service_charge)}
              </Descriptions.Item>
              <Descriptions.Item label="Total Bayar">
                <Text strong style={{ color: '#16A34A', fontSize: 16 }}>{formatRupiah(selectedRecord.total)}</Text>
              </Descriptions.Item>
            </Descriptions>

            {selectedRecord.payments && selectedRecord.payments.length > 0 && (
              <>
                <Divider style={{ margin: '16px 0' }} />
                <Descriptions title="Log Gateway QRIS Terpusat" bordered column={1} size="small">
                  <Descriptions.Item label="Metode Pembayaran">
                    <Tag color="orange" style={{ fontWeight: 700 }}>QRIS TERPUSAT (INKASIR)</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="Nomor Referensi">
                    <Text copyable style={{ fontFamily: 'monospace' }}>
                      {selectedRecord.payments[0].reference || '-'}
                    </Text>
                  </Descriptions.Item>
                  {selectedRecord.payments[0].payment_data && (
                    <Descriptions.Item label="Detail Payload Callback">
                      <pre style={{ 
                        margin: 0, 
                        padding: '12px', 
                        background: '#FAF7F5', 
                        border: '1px solid #E8DED7', 
                        borderRadius: '6px', 
                        fontSize: '11px',
                        maxHeight: '200px',
                        overflow: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all'
                      }}>
                        {JSON.stringify(selectedRecord.payments[0].payment_data, null, 2)}
                      </pre>
                    </Descriptions.Item>
                  )}
                </Descriptions>
              </>
            )}

            <Divider style={{ margin: '16px 0' }} />
            <Text strong style={{ fontSize: '14px', display: 'block', marginBottom: '8px' }}>Daftar Item Belanja</Text>
            <Table
              dataSource={selectedRecord.items || []}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                {
                  title: 'Produk',
                  dataIndex: 'product_name',
                  key: 'product_name',
                  render: (v, item) => (
                    <Space direction="vertical" size={0}>
                      <Text strong style={{ fontSize: 12 }}>{v}</Text>
                      {item.sku ? <Text type="secondary" style={{ fontSize: 10 }}>SKU: {item.sku}</Text> : null}
                    </Space>
                  )
                },
                {
                  title: 'Qty',
                  dataIndex: 'quantity',
                  key: 'quantity',
                  align: 'center',
                  render: (v) => <Text style={{ fontSize: 12 }}>{Number(v)}</Text>
                },
                {
                  title: 'Harga',
                  dataIndex: 'price',
                  key: 'price',
                  align: 'right',
                  render: (v) => <span style={{ fontSize: 12 }}>{formatRupiah(v)}</span>
                },
                {
                  title: 'Total',
                  key: 'total',
                  align: 'right',
                  render: (_, item) => <Text strong style={{ fontSize: 12 }}>{formatRupiah(item.price * item.quantity)}</Text>
                }
              ]}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}
