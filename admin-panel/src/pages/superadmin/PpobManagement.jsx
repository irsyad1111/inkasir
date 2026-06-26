import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Table, Tag, Button, Input, Select, Modal, Form, InputNumber, Switch, Space, message, Divider, Typography, Tabs } from 'antd';
import { SyncOutlined, WalletOutlined, PercentageOutlined, SearchOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Option } = Select;
const { Text } = Typography;

export default function PpobManagement() {
  const [balance, setBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(undefined);
  const [activeFilter, setActiveFilter] = useState(undefined);

  // Edit Single Price modal state
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  
  // PPOB Top Up states
  const [topups, setTopups] = useState([]);
  const [topupsLoading, setTopupsLoading] = useState(false);
  const [topupsTotal, setTopupsTotal] = useState(0);
  const [topupsPage, setTopupsPage] = useState(1);
  const [topupsStatusFilter, setTopupsStatusFilter] = useState(undefined);
  const [topupsSearchText, setTopupsSearchText] = useState('');

  const [tenants, setTenants] = useState([]);
  const [tenantsLoading, setTenantsLoading] = useState(false);

  const [isManualTopupModalOpen, setIsManualTopupModalOpen] = useState(false);
  const [submittingManualTopup, setSubmittingManualTopup] = useState(false);

  const [form] = Form.useForm();
  const [bulkForm] = Form.useForm();
  const [manualTopupForm] = Form.useForm();

  const fetchBalance = async () => {
    setBalanceLoading(true);
    try {
      const { data } = await axios.get('/super-admin/ppob/balance');
      // Digiflazz returns: { data: { deposit: 5000000 } } or similar
      setBalance(data.data?.deposit ?? data.deposit ?? 0);
    } catch (error) {
      console.error('Failed to fetch balance', error);
      message.error('Gagal mengambil saldo Digiflazz');
    } finally {
      setBalanceLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data } = await axios.get('/super-admin/ppob/categories');
      setCategories(data);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchProducts = async (page = 1, search = '', categoryId = undefined, isActive = undefined) => {
    setProductsLoading(true);
    try {
      const { data } = await axios.get('/super-admin/ppob/products', {
        params: {
          page,
          search,
          category_id: categoryId,
          is_active: isActive !== undefined ? isActive : undefined,
          per_page: 15
        }
      });
      setProducts(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal memuat produk PPOB');
    } finally {
      setProductsLoading(false);
    }
  };

  const fetchTopups = async (page = 1, search = '', status = undefined) => {
    setTopupsLoading(true);
    try {
      const { data } = await axios.get('/super-admin/ppob/topups', {
        params: {
          page,
          search,
          status,
          per_page: 15
        }
      });
      setTopups(data.data || []);
      setTopupsTotal(data.total || 0);
      setTopupsPage(data.current_page || 1);
    } catch (error) {
      console.error('Failed to fetch topups', error);
      message.error('Gagal memuat data permintaan top up');
    } finally {
      setTopupsLoading(false);
    }
  };

  const fetchTenantsList = async () => {
    setTenantsLoading(true);
    try {
      const { data } = await axios.get('/super-admin/tenants', {
        params: { per_page: 100 }
      });
      setTenants(data.data || []);
    } catch (error) {
      console.error('Failed to fetch tenants', error);
    } finally {
      setTenantsLoading(false);
    }
  };

  const handleApproveTopup = async (topup) => {
    Modal.confirm({
      title: 'Setujui Permintaan Top Up?',
      content: `Apakah Anda yakin ingin menyetujui top up saldo sebesar Rp ${Number(topup.amount).toLocaleString('id-ID')} untuk toko ${topup.tenant?.name || 'Tenant ID: ' + topup.tenant_id}?`,
      okText: 'Setujui',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await axios.post(`/super-admin/ppob/topups/${topup.id}/approve`);
          message.success('Permintaan top up saldo berhasil disetujui');
          fetchTopups(topupsPage, topupsSearchText, topupsStatusFilter);
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menyetujui top up');
        }
      }
    });
  };

  const handleManualTopup = async (values) => {
    setSubmittingManualTopup(true);
    try {
      await axios.post('/super-admin/ppob/balance/topup-manual', values);
      message.success('Saldo berhasil disuntikkan secara manual');
      setIsManualTopupModalOpen(false);
      manualTopupForm.resetFields();
      fetchTopups(1, topupsSearchText, topupsStatusFilter);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyuntikkan saldo manual');
    } finally {
      setSubmittingManualTopup(false);
    }
  };

  useEffect(() => {
    fetchBalance();
    fetchCategories();
    fetchProducts();
    fetchTopups();
    fetchTenantsList();
  }, []);

  const handleSync = async () => {
    setSyncLoading(true);
    try {
      await axios.post('/super-admin/ppob/products/sync');
      message.success('Sinkronisasi produk PPOB selesai');
      fetchCategories();
      fetchProducts(1, searchText, selectedCategory, activeFilter);
    } catch (error) {
      message.error('Gagal sinkronisasi produk');
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSearch = (value) => {
    setSearchText(value);
    fetchProducts(1, value, selectedCategory, activeFilter);
  };

  const handleCategoryChange = (val) => {
    setSelectedCategory(val);
    fetchProducts(1, searchText, val, activeFilter);
  };

  const handleActiveChange = (val) => {
    setActiveFilter(val);
    fetchProducts(1, searchText, selectedCategory, val);
  };

  const handleToggleProduct = async (product) => {
    try {
      await axios.put(`/super-admin/ppob/products/${product.id}/toggle`);
      message.success(`Status ${product.name} diperbarui`);
      // Update local state instead of reloading completely
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, is_active: !p.is_active } : p));
    } catch (error) {
      message.error('Gagal mengubah status produk');
    }
  };

  const handleOpenPriceModal = (product) => {
    setSelectedProduct(product);
    // Find current global price setting
    const globalSetting = product.price_settings?.find(s => s.tenant_id === null);
    form.setFieldsValue({
      sell_price: globalSetting ? globalSetting.sell_price : (Number(product.base_price) + Number(product.admin_fee)),
      is_active: globalSetting ? !!globalSetting.is_active : true,
    });
    setIsPriceModalOpen(true);
  };

  const handleSavePrice = async (values) => {
    try {
      await axios.post(`/super-admin/ppob/products/${selectedProduct.id}/price`, {
        sell_price: values.sell_price,
        is_active: values.is_active,
      });
      message.success('Harga jual produk berhasil diperbarui');
      setIsPriceModalOpen(false);
      fetchProducts(currentPage, searchText, selectedCategory, activeFilter);
    } catch (error) {
      message.error('Gagal menyimpan harga jual');
    }
  };

  const handleBulkMarkup = async (values) => {
    setBulkLoading(true);
    try {
      await axios.post('/super-admin/ppob/products/bulk-price', {
        category_id: values.category_id || null,
        margin_percent: values.margin_percent,
      });
      message.success('Markup margin harga massal berhasil diterapkan');
      bulkForm.resetFields();
      fetchProducts(currentPage, searchText, selectedCategory, activeFilter);
    } catch (error) {
      message.error('Gagal menerapkan markup massal');
    } finally {
      setBulkLoading(false);
    }
  };

  const columns = [
    {
      title: 'Kode / SKU',
      dataIndex: 'product_code',
      key: 'product_code',
      render: (code) => <code>{code}</code>,
    },
    {
      title: 'Nama Produk',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <div>
          <strong>{name}</strong>
          <div style={{ fontSize: 11, color: '#888' }}>Kategori: {record.category?.name || '-'}</div>
        </div>
      )
    },
    {
      title: 'Harga Agen (Base)',
      key: 'base_price',
      render: (_, record) => `Rp ${(Number(record.base_price) + Number(record.admin_fee)).toLocaleString('id-ID')}`,
    },
    {
      title: 'Harga Jual Global',
      key: 'sell_price',
      render: (_, record) => {
        const globalSetting = record.price_settings?.find(s => s.tenant_id === null);
        if (!globalSetting) return <span style={{ color: '#888' }}>Belum Diatur</span>;
        return <strong style={{ color: '#52c41a' }}>Rp {Number(globalSetting.sell_price).toLocaleString('id-ID')}</strong>;
      }
    },
    {
      title: 'Profit Markup',
      key: 'profit',
      render: (_, record) => {
        const globalSetting = record.price_settings?.find(s => s.tenant_id === null);
        if (!globalSetting) return '-';
        return <span style={{ color: '#1890ff', fontWeight: 600 }}>+ Rp {Number(globalSetting.profit).toLocaleString('id-ID')}</span>;
      }
    },
    {
      title: 'Provider',
      dataIndex: 'provider',
      key: 'provider',
      render: (prov) => <Tag color="orange">{prov || 'Digiflazz'}</Tag>,
    },
    {
      title: 'Status Aktif',
      key: 'status',
      render: (_, record) => (
        <Switch
          checked={!!record.is_active}
          onChange={() => handleToggleProduct(record)}
          checkedChildren="Aktif"
          unCheckedChildren="Nonaktif"
        />
      ),
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenPriceModal(record)} title="Ubah Harga" />
      ),
    },
  ];

  const topupColumns = [
    {
      title: 'Reference',
      dataIndex: 'reference',
      key: 'reference',
      render: (ref) => <code>{ref}</code>,
    },
    {
      title: 'Toko / Tenant',
      key: 'tenant',
      render: (_, record) => record.tenant?.name || `Tenant ID: ${record.tenant_id}`,
    },
    {
      title: 'Jumlah Top Up',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount) => <strong>Rp {Number(amount).toLocaleString('id-ID')}</strong>,
    },
    {
      title: 'Metode Pembayaran',
      dataIndex: 'payment_method',
      key: 'payment_method',
      render: (method) => (
        <Tag color={method === 'ipaymu' ? 'blue' : 'purple'}>
          {method === 'ipaymu' ? 'Duitku (Otomatis)' : 'Manual Transfer'}
        </Tag>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'default';
        if (status === 'success') color = 'green';
        if (status === 'pending') color = 'orange';
        if (status === 'failed') color = 'red';
        return <Tag color={color}>{status.toUpperCase()}</Tag>;
      },
    },
    {
      title: 'Tanggal Request',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => new Date(date).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    },
    {
      title: 'Aksi / Detail',
      key: 'action',
      render: (_, record) => {
        if (record.status === 'pending' && record.payment_method === 'manual') {
          return (
            <Button type="primary" size="small" onClick={() => handleApproveTopup(record)}>
              Setujui (ACC)
            </Button>
          );
        }
        if (record.status === 'success' && record.approved_at) {
          return (
            <span style={{ fontSize: 11, color: '#888' }}>
              Disetujui
            </span>
          );
        }
        return '-';
      },
    },
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div className="page-toolbar">
        <div>
          <h2 style={{ margin: 0 }}>Pengaturan Master PPOB</h2>
          <p style={{ color: '#888', margin: 0 }}>Sinkronkan produk tagihan & pulsa dengan Digiflazz, atur margin markup, dan kelola top up saldo tenant.</p>
        </div>
        <Button type="primary" icon={<SyncOutlined spin={syncLoading} />} loading={syncLoading} onClick={handleSync}>
          Sinkronisasi Produk Digiflazz
        </Button>
      </div>

      <Tabs defaultActiveKey="products" style={{ marginTop: 16 }}>
        <Tabs.TabPane tab="Master Produk PPOB" key="products">
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            {/* Digiflazz Balance Card */}
            <Col xs={24} md={8}>
              <Card bordered={false} style={{ height: '100%', borderRadius: 8 }}>
                <Statistic
                  title="Saldo Deposit Supplier (Digiflazz)"
                  value={balance !== null ? balance : 0}
                  precision={0}
                  valueStyle={{ color: '#52c41a', fontWeight: 700 }}
                  prefix={<WalletOutlined />}
                  suffix={<Button type="text" shape="circle" icon={<SyncOutlined spin={balanceLoading} />} onClick={fetchBalance} style={{ marginLeft: 8 }} />}
                  loading={balanceLoading}
                />
                <Text type="secondary" style={{ fontSize: 11 }}>
                  Pastikan deposit saldo selalu mencukupi untuk kelancaran transaksi PPOB tenant.
                </Text>
              </Card>
            </Col>

            {/* Bulk Pricing Card */}
            <Col xs={24} md={16}>
              <Card title="Atur Markup Margin Massal (Global)" bordered={false} style={{ borderRadius: 8 }}>
                <Form form={bulkForm} layout="inline" onFinish={handleBulkMarkup} style={{ display: 'flex', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
                  <Form.Item name="category_id" label="Kategori" style={{ minWidth: 200, margin: 0 }}>
                    <Select placeholder="Semua Kategori" allowClear>
                      {categories.map(c => <Option key={c.id} value={c.id}>{c.name}</Option>)}
                    </Select>
                  </Form.Item>
                  <Form.Item name="margin_percent" label="Margin Persen (%)" rules={[{ required: true, message: 'Persentase margin wajib!' }]} style={{ minWidth: 150, margin: 0 }}>
                    <InputNumber min={0} max={100} style={{ width: '100%' }} placeholder="Contoh: 5" addonAfter="%" />
                  </Form.Item>
                  <Form.Item style={{ margin: 0 }}>
                    <Button type="primary" htmlType="submit" icon={<PercentageOutlined />} loading={bulkLoading}>
                      Terapkan Markup
                    </Button>
                  </Form.Item>
                </Form>
                <div style={{ fontSize: 11, color: '#ff4d4f', marginTop: 12 }}>
                  * Perhatian: Aksi ini akan me-markup harga jual global seluruh produk dari kategori yang dipilih sebesar persentase margin di atas harga dasar (Base Price + Admin Fee).
                </div>
              </Card>
            </Col>
          </Row>

          <Card title="Daftar Produk PPOB" bordered={false} style={{ borderRadius: 8 }}>
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={10}>
                <Input.Search
                  placeholder="Cari kode produk atau nama..."
                  allowClear
                  onSearch={handleSearch}
                  style={{ width: '100%' }}
                />
              </Col>
              <Col span={6}>
                <Select
                  placeholder="Filter Kategori"
                  style={{ width: '100%' }}
                  allowClear
                  value={selectedCategory}
                  onChange={handleCategoryChange}
                >
                  {categories.map(c => <Option key={c.id} value={c.id}>{c.name} ({c.products_count} prod)</Option>)}
                </Select>
              </Col>
              <Col span={6}>
                <Select
                  placeholder="Status Aktif"
                  style={{ width: '100%' }}
                  allowClear
                  value={activeFilter}
                  onChange={handleActiveChange}
                >
                  <Option value="1">Aktif saja</Option>
                  <Option value="0">Nonaktif saja</Option>
                </Select>
              </Col>
            </Row>

            <div className="table-scroll-x">
              <Table
                columns={columns}
                dataSource={products}
                rowKey="id"
                loading={productsLoading}
                scroll={{ x: 600 }}
                pagination={{
                  current: currentPage,
                  total: total,
                  pageSize: 15,
                  onChange: (page) => fetchProducts(page, searchText, selectedCategory, activeFilter),
                }}
              />
            </div>
          </Card>
        </Tabs.TabPane>

        <Tabs.TabPane tab="Permintaan & Saldo Topup" key="topups">
          <Card 
            title="Daftar Permintaan Top Up PPOB" 
            bordered={false} 
            style={{ borderRadius: 8 }}
            extra={
              <Button 
                type="primary" 
                icon={<PlusOutlined />} 
                onClick={() => {
                  manualTopupForm.resetFields();
                  setIsManualTopupModalOpen(true);
                }}
              >
                Suntik Saldo Manual (Injeksi)
              </Button>
            }
          >
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={12}>
                <Input.Search
                  placeholder="Cari referensi atau nama toko..."
                  allowClear
                  onSearch={(val) => {
                    setTopupsSearchText(val);
                    fetchTopups(1, val, topupsStatusFilter);
                  }}
                  style={{ width: '100%' }}
                />
              </Col>
              <Col span={6}>
                <Select
                  placeholder="Filter Status"
                  style={{ width: '100%' }}
                  allowClear
                  value={topupsStatusFilter}
                  onChange={(val) => {
                    setTopupsStatusFilter(val);
                    fetchTopups(1, topupsSearchText, val);
                  }}
                >
                  <Option value="pending">Pending</Option>
                  <Option value="success">Success</Option>
                  <Option value="failed">Failed</Option>
                </Select>
              </Col>
            </Row>

            <div className="table-scroll-x">
              <Table
                columns={topupColumns}
                dataSource={topups}
                rowKey="id"
                loading={topupsLoading}
                scroll={{ x: 800 }}
                pagination={{
                  current: topupsPage,
                  total: topupsTotal,
                  pageSize: 15,
                  onChange: (page) => fetchTopups(page, topupsSearchText, topupsStatusFilter),
                }}
              />
            </div>
          </Card>
        </Tabs.TabPane>
      </Tabs>

      {/* Edit Single Price Modal */}
      <Modal
        title={`Ubah Harga Jual Global: ${selectedProduct?.name}`}
        open={isPriceModalOpen}
        onCancel={() => setIsPriceModalOpen(false)}
        onOk={() => form.submit()}
        width={400}
      >
        {selectedProduct && (
          <div style={{ marginBottom: 16 }}>
            <p><strong>SKU:</strong> {selectedProduct.product_code}</p>
            <p><strong>Harga Modal (Base + Admin):</strong> Rp {(Number(selectedProduct.base_price) + Number(selectedProduct.admin_fee)).toLocaleString('id-ID')}</p>
            <Divider style={{ margin: '12px 0' }} />
            
            <Form form={form} layout="vertical" onFinish={handleSavePrice}>
              <Form.Item name="sell_price" label="Harga Jual Baru (Rp)" rules={[{ required: true, message: 'Harga jual wajib!' }]}>
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} min={0} />
              </Form.Item>
              <Form.Item name="is_active" label="Status Penjualan" valuePropName="checked">
                <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>

      {/* Manual Top Up Injection Modal */}
      <Modal
        title="Penyesuaian Saldo PPOB Toko (Direct Adjustment)"
        open={isManualTopupModalOpen}
        onCancel={() => setIsManualTopupModalOpen(false)}
        onOk={() => manualTopupForm.submit()}
        confirmLoading={submittingManualTopup}
        width={450}
      >
        <Form form={manualTopupForm} layout="vertical" onFinish={handleManualTopup} initialValues={{ action: 'add' }}>
          <Form.Item name="tenant_id" label="Pilih Toko / Outlet" rules={[{ required: true, message: 'Silakan pilih toko!' }]}>
            <Select placeholder="Cari atau pilih toko" showSearch optionFilterProp="children" loading={tenantsLoading}>
              {tenants.map(t => <Option key={t.id} value={t.id}>{t.name} ({t.email})</Option>)}
            </Select>
          </Form.Item>

          <Form.Item name="action" label="Tindakan Penyesuaian" rules={[{ required: true }]}>
            <Select>
              <Option value="add">Tambah Saldo (+)</Option>
              <Option value="subtract">Kurangi Saldo (-)</Option>
              <Option value="set">Setel Saldo Baru (=)</Option>
            </Select>
          </Form.Item>

          <Form.Item name="amount" label="Nominal / Nilai Baru (Rp)" rules={[{ required: true, message: 'Nominal wajib diisi!' }]}>
            <InputNumber 
              style={{ width: '100%' }} 
              formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} 
              parser={val => val.replace(/Rp\s?|(,*)/g, '')} 
              min={0} 
              placeholder="Contoh: 100000"
            />
          </Form.Item>

          <Form.Item name="description" label="Keterangan / Alasan Penyesuaian" rules={[{ required: true, message: 'Alasan penyesuaian wajib diisi untuk audit!' }]}>
            <Input.TextArea placeholder="Contoh: Penyelarasan saldo karena indikasi penyalahgunaan / koreksi salah input" rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
