import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Table, Card, Space, Tag, Row, Col, Button, Breadcrumb, Tabs, 
  Statistic, Descriptions, List, Image, message, Divider, Input 
} from 'antd';
import { 
  ArrowLeftOutlined, 
  ShopOutlined, 
  EnvironmentOutlined, 
  MailOutlined, 
  PhoneOutlined, 
  CreditCardOutlined, 
  SearchOutlined,
  CalendarOutlined,
  DollarOutlined,
  ShoppingOutlined,
  PercentageOutlined,
  HistoryOutlined,
  WalletOutlined,
  AuditOutlined
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { getStorageURL } from '../../store/authStore';

export default function TenantDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subscriptionHistory, setSubscriptionHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Tab 3: Tenant Products states
  const [tenantProducts, setTenantProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsPage, setProductsPage] = useState(1);
  const [productsSearch, setProductsSearch] = useState('');

  const fetchTenantDetails = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/super-admin/tenants/${id}`);
      setTenant(data);
    } catch (error) {
      message.error('Gagal mengambil data detail merchant');
      navigate('/superadmin/tenants');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscriptionHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await axios.get(`/super-admin/subscriptions/tenant/${id}`);
      setSubscriptionHistory(data || []);
    } catch (error) {
      message.error('Gagal mengambil riwayat langganan');
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchTenantProducts = async (page = 1, search = '') => {
    setProductsLoading(true);
    try {
      const { data } = await axios.get(`/super-admin/tenants/${id}/products`, {
        params: { page, search }
      });
      setTenantProducts(data.data || []);
      setProductsTotal(data.total || 0);
      setProductsPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal mengambil daftar produk toko');
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    fetchTenantDetails();
    fetchSubscriptionHistory();
    fetchTenantProducts(1, '');
  }, [id]);

  const handleProductSearch = (val) => {
    setProductsSearch(val);
    fetchTenantProducts(1, val);
  };

  if (loading || !tenant) {
    return (
      <Card loading={loading} style={{ margin: 24, borderRadius: 16 }}>
        Memuat detail outlet...
      </Card>
    );
  }

  // Formatting Currency (dibulatkan ke Rupiah terdekat)
  const formatRupiah = (val) => `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;

  const paymentMethodColumns = [
    {
      title: 'Metode Pembayaran',
      dataIndex: 'method',
      key: 'method',
      render: (m) => <Tag color="blue" style={{ fontWeight: 600, borderRadius: 4 }}>{m.toUpperCase()}</Tag>
    },
    {
      title: 'Jumlah Pembayaran',
      dataIndex: 'count',
      key: 'count',
      align: 'right',
      render: (v) => `${Number(v).toLocaleString('id-ID')} Kali`
    },
    {
      title: 'Total Akumulasi',
      dataIndex: 'total_amount',
      key: 'total_amount',
      align: 'right',
      render: (v) => <strong style={{ color: '#52c41a' }}>{formatRupiah(v)}</strong>
    }
  ];

  const recentTransactionsColumns = [
    {
      title: 'Kode Transaksi',
      dataIndex: 'transaction_code',
      key: 'transaction_code',
      render: (code) => <strong>{code}</strong>
    },
    {
      title: 'Kasir / Staff',
      key: 'cashier',
      render: (_, r) => r.cashier?.name || '-'
    },
    {
      title: 'Pelanggan / Member',
      key: 'member',
      render: (_, r) => r.member?.name ? <Tag color="cyan">{r.member.name}</Tag> : <span style={{ color: '#888' }}>Umum (Guest)</span>
    },
    {
      title: 'Total Pembayaran',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      render: (v) => <strong style={{ color: '#ff4d4f' }}>{formatRupiah(v)}</strong>
    },
    {
      title: 'Waktu Transaksi',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (d) => dayjs(d).format('DD MMM YYYY, HH:mm')
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s) => {
        let color = 'default';
        if (s === 'completed') color = 'green';
        if (s === 'pending') color = 'orange';
        if (s === 'cancelled') color = 'red';
        return <Tag color={color} style={{ fontWeight: 600, textTransform: 'uppercase' }}>{s}</Tag>;
      }
    }
  ];

  return (
    <div style={{ padding: '8px' }}>
      {/* Breadcrumbs */}
      <Breadcrumb style={{ marginBottom: 16 }}>
        <Breadcrumb.Item onClick={() => navigate('/superadmin/tenants')} style={{ cursor: 'pointer' }}>
          Manajemen Toko
        </Breadcrumb.Item>
        <Breadcrumb.Item>Detail Toko: {tenant.name}</Breadcrumb.Item>
      </Breadcrumb>

      {/* Header section */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <Space size={16}>
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={() => navigate('/superadmin/tenants')} 
            style={{ borderRadius: 8 }}
          />
          <div>
            <h2 style={{ margin: 0, fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
              {tenant.name}
              <Tag color={tenant.status === 'active' ? 'green' : tenant.status === 'trial' ? 'orange' : 'red'} style={{ fontSize: 13, borderRadius: 6, fontWeight: 600 }}>
                {tenant.status?.toUpperCase()}
              </Tag>
            </h2>
            <p style={{ color: '#64748b', margin: 0 }}>ID Outlet: {tenant.id} | Slug: {tenant.slug}</p>
          </div>
        </Space>
      </div>

      {/* Tabs Layout */}
      <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }} styles={{ body: { padding: '12px 24px 24px' } }}>
        <Tabs defaultActiveKey="stats" size="large">
          
          {/* Tab 1: Statistik Transaksi Lengkap */}
          <Tabs.TabPane tab={<span><DollarOutlined />Analisis Transaksi</span>} key="stats">
            <h3 style={{ fontWeight: 700, color: '#1e293b', marginBottom: 16 }}>Keuangan & Performa Penjualan</h3>
            
            {/* Overview stats cards grid */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f8fafc, #eff6ff)' }}>
                  <Statistic
                    title="Total Pendapatan (Omzet)"
                    value={tenant.total_transactions_revenue || 0}
                    formatter={(v) => formatRupiah(v)}
                    valueStyle={{ color: '#2563eb', fontWeight: 800 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f8fafc, #f0fdf4)' }}>
                  <Statistic
                    title="Jumlah Transaksi Selesai"
                    value={tenant.total_transactions_count || 0}
                    valueStyle={{ color: '#16a34a', fontWeight: 800 }}
                    suffix="Penjualan"
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f8fafc, #faf5ff)' }}>
                  <Statistic
                    title="Rata-Rata Transaksi (AOV)"
                    value={tenant.average_transaction_value || 0}
                    formatter={(v) => formatRupiah(v)}
                    valueStyle={{ color: '#7c3aed', fontWeight: 800 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f8fafc, #fffbeb)' }}>
                  <Statistic
                    title="Rata-Rata Omzet / Hari"
                    value={tenant.average_daily_revenue || 0}
                    formatter={(v) => formatRupiah(v)}
                    valueStyle={{ color: '#d97706', fontWeight: 800 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12, background: 'linear-gradient(135deg, #f8fafc, #fef2f2)' }}>
                  <Statistic
                    title="Rata-Rata Transaksi / Hari"
                    value={Number(tenant.average_daily_transactions || 0).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 1 })}
                    valueStyle={{ color: '#dc2626', fontWeight: 800 }}
                    suffix=" Trx / Hari"
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12 }}>
                  <Statistic
                    title="Diskon Yang Diberikan"
                    value={tenant.total_transactions_discount || 0}
                    formatter={(v) => formatRupiah(v)}
                    valueStyle={{ color: '#4b5563', fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12 }}>
                  <Statistic
                    title="Total Pajak Terkumpul"
                    value={tenant.total_transactions_tax || 0}
                    formatter={(v) => formatRupiah(v)}
                    valueStyle={{ color: '#4b5563', fontWeight: 700 }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card bordered style={{ borderRadius: 12 }}>
                  <Statistic
                    title="Total Service Charge"
                    value={tenant.total_transactions_service || 0}
                    formatter={(v) => formatRupiah(v)}
                    valueStyle={{ color: '#4b5563', fontWeight: 700 }}
                  />
                </Card>
              </Col>
            </Row>

            <Row gutter={16}>
              {/* Payment Methods breakdown */}
              <Col xs={24} lg={12}>
                <Card title={<span><WalletOutlined /> Distribusi Metode Pembayaran</span>} bordered style={{ borderRadius: 12, height: '100%' }}>
                  <Table
                    columns={paymentMethodColumns}
                    dataSource={tenant.payment_method_stats || []}
                    rowKey="method"
                    pagination={false}
                    size="small"
                  />
                </Card>
              </Col>
              <Col xs={24} lg={12}>
                <Card title={<span><ShopOutlined /> Data Profil Toko Singkat</span>} bordered style={{ borderRadius: 12, height: '100%' }}>
                  <Descriptions column={1} bordered size="small">
                    <Descriptions.Item label="Owner Email">{tenant.email}</Descriptions.Item>
                    <Descriptions.Item label="No. Telepon / WA">{tenant.phone || '-'}</Descriptions.Item>
                    <Descriptions.Item label="Alamat">{tenant.address || '-'}</Descriptions.Item>
                    <Descriptions.Item label="Jumlah Cabang">{tenant.branches?.length || 0} Outlet</Descriptions.Item>
                  </Descriptions>
                </Card>
              </Col>
            </Row>
          </Tabs.TabPane>

          {/* Tab 2: Profil & Riwayat Lisensi */}
          <Tabs.TabPane tab={<span><CalendarOutlined />Profil &amp; Lisensi</span>} key="license">
            <Row gutter={24}>
              <Col xs={24} md={10}>
                <Card title="Profil Toko Lengkap" bordered style={{ borderRadius: 12 }}>
                  <Descriptions column={1} size="middle" bordered>
                    <Descriptions.Item label="Nama Outlet">{tenant.name}</Descriptions.Item>
                    <Descriptions.Item label="Owner Email">{tenant.email}</Descriptions.Item>
                    <Descriptions.Item label="No. Telepon">{tenant.phone || '-'}</Descriptions.Item>
                    <Descriptions.Item label="Status Toko">
                      <Tag color={tenant.status === 'active' ? 'green' : 'red'}>
                        {tenant.status?.toUpperCase()}
                      </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="Alamat">{tenant.address || '-'}</Descriptions.Item>
                    <Descriptions.Item label="Tanggal Daftar">
                      {dayjs(tenant.created_at).format('DD MMMM YYYY, HH:mm')}
                    </Descriptions.Item>
                    <Descriptions.Item label="Lokasi GPS">
                      {tenant.latitude && tenant.longitude ? (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${tenant.latitude},${tenant.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#FF750F', fontWeight: 'bold', textDecoration: 'underline' }}
                        >
                          <EnvironmentOutlined style={{ marginRight: 4 }} /> Buka di Google Maps ({tenant.latitude}, {tenant.longitude})
                        </a>
                      ) : (
                        <span style={{ color: '#888' }}>Belum ada koordinat GPS</span>
                      )}
                    </Descriptions.Item>
                  </Descriptions>
                </Card>
              </Col>

              <Col xs={24} md={14}>
                <Card title="Riwayat &amp; Billing Langganan" bordered style={{ borderRadius: 12 }}>
                  <Table
                    dataSource={subscriptionHistory}
                    rowKey="id"
                    loading={historyLoading}
                    size="small"
                    pagination={{ pageSize: 8 }}
                    columns={[
                      {
                        title: 'Paket Langganan',
                        key: 'plan',
                        render: (_, r) => r.plan?.name || '-'
                      },
                      {
                        title: 'Jumlah Bayar',
                        dataIndex: 'final_amount',
                        key: 'final_amount',
                        render: (v) => formatRupiah(v)
                      },
                      {
                        title: 'Masa Berlaku',
                        key: 'period',
                        render: (_, r) => `${dayjs(r.start_date).format('DD MMM YYYY')} - ${dayjs(r.end_date).format('DD MMM YYYY')}`
                      },
                      {
                        title: 'Pembayaran',
                        dataIndex: 'payment_status',
                        key: 'payment_status',
                        render: (status) => <Tag color={status === 'paid' ? 'green' : 'orange'}>{status.toUpperCase()}</Tag>
                      },
                      {
                        title: 'Status Lisensi',
                        dataIndex: 'status',
                        key: 'status',
                        render: (status) => <Tag color={status === 'active' ? 'green' : 'default'}>{status.toUpperCase()}</Tag>
                      }
                    ]}
                  />
                </Card>
              </Col>
            </Row>
          </Tabs.TabPane>

          {/* Tab 3: Produk Toko */}
          <Tabs.TabPane tab={<span><ShoppingOutlined />Produk Toko ({productsTotal})</span>} key="products">
            <Card bordered style={{ borderRadius: 12 }}>
              <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
                <Input.Search
                  placeholder="Cari nama produk, SKU, barcode..."
                  allowClear
                  onSearch={handleProductSearch}
                  style={{ maxWidth: 350 }}
                  enterButton
                />
              </div>
              <Table
                dataSource={tenantProducts}
                rowKey="id"
                loading={productsLoading}
                size="middle"
                pagination={{
                  current: productsPage,
                  total: productsTotal,
                  pageSize: 15,
                  showSizeChanger: false,
                  onChange: (page) => fetchTenantProducts(page, productsSearch),
                }}
                columns={[
                  {
                    title: 'Gambar',
                    dataIndex: 'image',
                    key: 'image',
                    render: (img) => img ? (
                      <Image 
                        src={getStorageURL(img)} 
                        width={40} 
                        height={40} 
                        style={{ objectFit: 'cover', borderRadius: 4 }} 
                      />
                    ) : '-'
                  },
                  {
                    title: 'Info Produk',
                    key: 'info',
                    render: (_, r) => (
                      <Space direction="vertical" size={0}>
                        <strong>{r.name}</strong>
                        <span style={{ fontSize: 11, color: '#888' }}>
                          SKU: {r.sku || '-'} | Barcode: {r.barcode || '-'}
                        </span>
                      </Space>
                    )
                  },
                  {
                    title: 'Kategori',
                    key: 'category',
                    render: (_, r) => r.category?.name || '-'
                  },
                  {
                    title: 'Harga Modal',
                    dataIndex: 'base_price',
                    key: 'base_price',
                    render: (v) => formatRupiah(v)
                  },
                  {
                    title: 'Harga Jual',
                    dataIndex: 'sell_price',
                    key: 'sell_price',
                    render: (v) => <strong style={{ color: '#FF4D4F' }}>{formatRupiah(v)}</strong>
                  },
                  {
                    title: 'Tipe',
                    key: 'type',
                    render: (_, r) => (
                      <Tag color={r.is_service ? 'purple' : 'cyan'}>
                        {r.is_service ? 'Jasa' : 'Barang'}
                      </Tag>
                    )
                  },
                  {
                    title: 'Status',
                    dataIndex: 'is_active',
                    key: 'is_active',
                    render: (active) => <Tag color={active ? 'green' : 'default'}>{active ? 'Aktif' : 'Nonaktif'}</Tag>
                  }
                ]}
              />
            </Card>
          </Tabs.TabPane>

          {/* Tab 4: Log Transaksi Terbaru */}
          <Tabs.TabPane tab={<span><AuditOutlined /> Log Transaksi Terbaru</span>} key="transactions">
            <Card bordered style={{ borderRadius: 12 }}>
              <div style={{ marginBottom: 12 }}>
                <span style={{ color: '#64748b', fontSize: 13 }}>Menampilkan 10 transaksi penjualan teranyar yang berhasil tercatat di sistem toko ini.</span>
              </div>
              <Table
                columns={recentTransactionsColumns}
                dataSource={tenant.recent_transactions || []}
                rowKey="id"
                pagination={false}
                size="middle"
              />
            </Card>
          </Tabs.TabPane>

        </Tabs>
      </Card>
    </div>
  );
}
