import React, { useState, useEffect } from 'react';
import { Card, Button, Divider, Typography, Modal, Alert, Input, Checkbox, Row, Col, Table, Tabs, Tag, message } from 'antd';
import { WarningOutlined, DeleteOutlined, SearchOutlined, DatabaseOutlined, ApartmentOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Paragraph, Text } = Typography;

export default function DataCleanup() {
  const [activeTab, setActiveTab] = useState('mass'); // 'mass' or 'selective'
  const [selectiveTab, setSelectiveTab] = useState('tenants'); // 'tenants', 'products', 'licenses'

  // Mass Cleanup States
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [massCleanupVisible, setMassCleanupVisible] = useState(false);

  // Selective Cleanup States
  const [loading, setLoading] = useState(false);
  const [dataList, setDataList] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [selectiveCleanupVisible, setSelectiveCleanupVisible] = useState(false);

  // General Security States
  const [verificationCode, setVerificationCode] = useState('');
  const [userCodeInput, setUserCodeInput] = useState('');
  const [cleaning, setCleaning] = useState(false);

  const categoriesList = [
    {
      key: 'tenants-users',
      title: '🧹 Reset Semua Toko + User',
      description: 'Menghapus seluruh toko (tenants/stores), akun user (owner/kasir/staf), cabang, data karyawan, absensi, slip gaji, dan data member. Akun Superadmin Anda tetap aman.',
      color: '#fff2f0',
      borderColor: '#ffccc7'
    },
    {
      key: 'products',
      title: '📦 Reset Katalog Produk & Stok',
      description: 'Menghapus kategori produk, satuan unit, data produk, varian produk, stok produk di cabang, riwayat mutasi stok, serta data supplier.',
      color: '#fffbe6',
      borderColor: '#ffd591'
    },
    {
      key: 'transactions',
      title: '💰 Reset Log Transaksi & Kasir',
      description: 'Menghapus semua riwayat transaksi penjualan POS, struk pembayaran, log sesi laci kasir (cash register), catatan utang-piutang toko, serta purchase order supplier.',
      color: '#f9f0ff',
      borderColor: '#d3adf7'
    },
    {
      key: 'licenses',
      title: '💳 Reset Transaksi Lisensi & QRIS (Keuangan Superadmin)',
      description: 'Menghapus data tagihan/pembayaran lisensi toko, riwayat withdraw QRIS tenant, data bagi hasil sales komisi, serta membersihkan total laporan keuangan di Dashboard Superadmin.',
      color: '#e6f7ff',
      borderColor: '#91d5ff'
    },
    {
      key: 'ppob',
      title: '📱 Reset Transaksi & Mutasi PPOB',
      description: 'Menghapus log transaksi PPOB pulsa/tagihan, riwayat topup saldo PPOB tenant, serta log mutasi saldo PPOB toko.',
      color: '#f6ffed',
      borderColor: '#b7eb8f'
    }
  ];

  // Fetch data for selective tab
  const fetchSelectiveData = async (targetTab = selectiveTab, currentPage = page, currentSearch = search) => {
    setLoading(true);
    try {
      let endpoint = '';
      let params = { page: currentPage, search: currentSearch, per_page: 10 };
      
      if (targetTab === 'tenants') {
        endpoint = '/super-admin/tenants';
      } else if (targetTab === 'products') {
        endpoint = '/super-admin/products';
      } else if (targetTab === 'licenses') {
        endpoint = '/super-admin/subscriptions';
      }

      const { data } = await axios.get(endpoint, { params });
      setDataList(data.data || []);
      setTotal(data.total || 0);
    } catch (err) {
      message.error('Gagal mengambil data untuk tabel pilihan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'selective') {
      setSelectedRowKeys([]);
      setPage(1);
      setSearch('');
      fetchSelectiveData(selectiveTab, 1, '');
    }
  }, [activeTab, selectiveTab]);

  const handleSearch = (val) => {
    setSearch(val);
    setPage(1);
    fetchSelectiveData(selectiveTab, 1, val);
  };

  // Mass Trigger
  const triggerMassCleanup = () => {
    if (selectedCategories.length === 0) {
      message.warning('Pilih minimal satu kategori data yang ingin dibersihkan!');
      return;
    }
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setVerificationCode(code);
    setUserCodeInput('');
    setMassCleanupVisible(true);
  };

  // Selective Trigger
  const triggerSelectiveCleanup = () => {
    if (selectedRowKeys.length === 0) {
      message.warning('Pilih minimal satu item yang ingin dihapus!');
      return;
    }
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setVerificationCode(code);
    setUserCodeInput('');
    setSelectiveCleanupVisible(true);
  };

  // Execute Mass Cleanup
  const handleExecuteMassCleanup = async () => {
    if (userCodeInput !== verificationCode) {
      message.error('Kode verifikasi salah! Silakan coba lagi.');
      return;
    }

    setCleaning(true);
    try {
      const { data } = await axios.post('/super-admin/system-settings/cleanup/execute', {
        categories: selectedCategories
      });
      if (data.success) {
        message.success(data.message);
        setMassCleanupVisible(false);
        setSelectedCategories([]);
      } else {
        message.error(data.message || 'Gagal membersihkan data.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Terjadi kesalahan sistem saat membersihkan data.');
    } finally {
      setCleaning(false);
    }
  };

  // Execute Selective Delete
  const handleExecuteSelectiveCleanup = async () => {
    if (userCodeInput !== verificationCode) {
      message.error('Kode verifikasi salah! Silakan coba lagi.');
      return;
    }

    setCleaning(true);
    try {
      let endpoint = '';
      if (selectiveTab === 'tenants') {
        endpoint = '/super-admin/system-settings/cleanup/delete-selected-tenants';
      } else if (selectiveTab === 'products') {
        endpoint = '/super-admin/system-settings/cleanup/delete-selected-products';
      } else if (selectiveTab === 'licenses') {
        endpoint = '/super-admin/system-settings/cleanup/delete-selected-licenses';
      }

      const { data } = await axios.post(endpoint, { ids: selectedRowKeys });
      if (data.success) {
        message.success(data.message);
        setSelectiveCleanupVisible(false);
        setSelectedRowKeys([]);
        fetchSelectiveData(selectiveTab, page, search);
      } else {
        message.error(data.message || 'Gagal menghapus item terpilih.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Terjadi kesalahan sistem saat menghapus data.');
    } finally {
      setCleaning(false);
    }
  };

  // Columns for Tenants
  const tenantColumns = [
    { title: 'Nama Toko', dataIndex: 'name', key: 'name', render: (text) => <Text strong>{text}</Text> },
    { title: 'Email Owner', dataIndex: 'email', key: 'email' },
    { title: 'Telepon', dataIndex: 'phone', key: 'phone' },
    { 
      title: 'Status', 
      dataIndex: 'status', 
      key: 'status',
      render: (st) => {
        const colors = { trial: 'orange', active: 'green', suspended: 'red', expired: 'default' };
        return <Tag color={colors[st] || 'blue'}>{st?.toUpperCase()}</Tag>;
      }
    },
    { title: 'Tgl Registrasi', dataIndex: 'created_at', key: 'created_at', render: (d) => d ? new Date(d).toLocaleDateString('id-ID') : '-' }
  ];

  // Columns for Products
  const productColumns = [
    { title: 'Nama Produk', dataIndex: 'name', key: 'name', render: (text) => <Text strong>{text}</Text> },
    { title: 'Toko', dataIndex: 'tenant', key: 'tenant', render: (t) => t?.name || '-' },
    { title: 'Harga Jual', dataIndex: 'sell_price', key: 'sell_price', render: (p) => 'Rp ' + Number(p || 0).toLocaleString('id-ID') },
    { title: 'Kategori', dataIndex: 'category', key: 'category', render: (c) => c?.name || '-' }
  ];

  // Columns for Licenses
  const licenseColumns = [
    { title: 'Tenant / Toko', dataIndex: 'tenant', key: 'tenant', render: (t) => <Text strong>{t?.name || '-'}</Text> },
    { title: 'Paket Langganan', dataIndex: 'plan', key: 'plan', render: (p) => p?.name || '-' },
    { title: 'Siklus', dataIndex: 'billing_cycle', key: 'billing_cycle', render: (bc) => bc === 'yearly' ? 'Tahunan' : 'Bulanan' },
    { title: 'Total Tagihan', dataIndex: 'final_amount', key: 'final_amount', render: (a) => 'Rp ' + Number(a || 0).toLocaleString('id-ID') },
    { 
      title: 'Status', 
      dataIndex: 'status', 
      key: 'status',
      render: (st) => <Tag color={st === 'active' ? 'green' : 'orange'}>{st?.toUpperCase()}</Tag>
    },
    { title: 'Tgl Transaksi', dataIndex: 'created_at', key: 'created_at', render: (d) => d ? new Date(d).toLocaleDateString('id-ID') : '-' }
  ];

  const handleToggleCategory = (key) => {
    setSelectedCategories(prev => 
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSelectAllCategories = () => {
    if (selectedCategories.length === categoriesList.length) {
      setSelectedCategories([]);
    } else {
      setSelectedCategories(categoriesList.map(c => c.key));
    }
  };

  return (
    <div style={{ padding: '24px', maxWidth: 1000, margin: '0 auto' }}>
      <Card style={{ borderRadius: 16, boxShadow: '0 4px 24px rgba(0,0,0,0.06)', border: '1px solid #f0f0f0' }}>
        <div style={{ padding: '8px 0' }}>
          <Title level={3} style={{ marginBottom: 8, color: '#ff4d4f', display: 'flex', alignItems: 'center' }}>
            <WarningOutlined style={{ marginRight: 10 }} />
            Pusat Pembersihan & Reset Data Sistem
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 24, fontSize: 14 }}>
            Gunakan alat ini untuk membersihkan database. Anda dapat menghapus data secara massal per kategori, atau memilih satu per satu item tertentu untuk dihapus.
          </Paragraph>
          
          <Tabs 
            activeKey={activeTab} 
            onChange={setActiveTab}
            type="card"
            items={[
              {
                key: 'mass',
                label: (
                  <span>
                    <DatabaseOutlined /> Reset Massal (Kategori)
                  </span>
                ),
                children: (
                  <div style={{ paddingTop: 16 }}>
                    <Alert
                      message="Metode Reset Massal"
                      description="Metode ini akan mengosongkan seluruh data dari kategori tabel yang dipilih di database."
                      type="info"
                      showIcon
                      style={{ marginBottom: 20, borderRadius: 8 }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                      <Button onClick={handleSelectAllCategories} style={{ borderRadius: 8, fontWeight: 600 }}>
                        {selectedCategories.length === categoriesList.length ? 'Batalkan Semua Pilihan' : 'Pilih Semua Kategori'}
                      </Button>
                      <Text type="secondary" style={{ fontWeight: 600 }}>
                        Terpilih: <span style={{ color: '#ff4d4f', fontSize: 16 }}>{selectedCategories.length}</span> dari {categoriesList.length} kategori
                      </Text>
                    </div>

                    <Row gutter={[0, 16]}>
                      {categoriesList.map(cat => {
                        const isChecked = selectedCategories.includes(cat.key);
                        return (
                          <Col span={24} key={cat.key}>
                            <div 
                              onClick={() => handleToggleCategory(cat.key)}
                              style={{
                                border: `1.5px solid ${isChecked ? '#ff4d4f' : '#f0f0f0'}`,
                                background: isChecked ? cat.color : '#fff',
                                borderRadius: 12,
                                padding: '16px 20px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 16,
                                transition: 'all 0.2s',
                                boxShadow: isChecked ? '0 4px 12px rgba(255, 77, 79, 0.08)' : 'none'
                              }}
                            >
                              <Checkbox 
                                checked={isChecked} 
                                onClick={(e) => e.stopPropagation()} 
                                onChange={() => handleToggleCategory(cat.key)} 
                                style={{ transform: 'scale(1.2)' }}
                              />
                              <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 15, fontWeight: 700, color: isChecked ? '#d9363e' : '#262626', marginBottom: 4 }}>
                                  {cat.title}
                                </div>
                                <div style={{ fontSize: 12.5, color: isChecked ? '#595959' : '#8c8c8c', lineHeight: '20px' }}>
                                  {cat.description}
                                </div>
                              </div>
                            </div>
                          </Col>
                        );
                      })}
                    </Row>

                    <Divider style={{ margin: '24px 0' }} />

                    <Button 
                      type="primary" 
                      danger 
                      size="large"
                      icon={<DeleteOutlined />}
                      onClick={triggerMassCleanup}
                      disabled={selectedCategories.length === 0}
                      style={{ width: '100%', height: 48, fontWeight: 700, borderRadius: 8, fontSize: 15 }}
                    >
                      Bersihkan Kategori Terpilih ({selectedCategories.length})
                    </Button>
                  </div>
                )
              },
              {
                key: 'selective',
                label: (
                  <span>
                    <ApartmentOutlined /> Pilih Manual (Satu Per Satu)
                  </span>
                ),
                children: (
                  <div style={{ paddingTop: 16 }}>
                    <Tabs
                      activeKey={selectiveTab}
                      onChange={setSelectiveTab}
                      items={[
                        { key: 'tenants', label: 'Daftar Toko / Tenant' },
                        { key: 'products', label: 'Daftar Produk' },
                        { key: 'licenses', label: 'Transaksi Lisensi' }
                      ]}
                    />

                    <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
                      <Input
                        placeholder={`Cari berdasarkan nama...`}
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                        style={{ maxWidth: 320, borderRadius: 8 }}
                      />
                      <Button
                        type="primary"
                        danger
                        icon={<DeleteOutlined />}
                        disabled={selectedRowKeys.length === 0}
                        onClick={triggerSelectiveCleanup}
                        style={{ borderRadius: 8, fontWeight: 600 }}
                      >
                        Hapus Terpilih ({selectedRowKeys.length})
                      </Button>
                    </div>

                    <Table
                      rowSelection={{
                        selectedRowKeys,
                        onChange: setSelectedRowKeys
                      }}
                      columns={
                        selectiveTab === 'tenants' 
                          ? tenantColumns 
                          : selectiveTab === 'products' 
                            ? productColumns 
                            : licenseColumns
                      }
                      dataSource={dataList}
                      rowKey="id"
                      loading={loading}
                      pagination={{
                        current: page,
                        total: total,
                        pageSize: 10,
                        onChange: (p) => {
                          setPage(p);
                          fetchSelectiveData(selectiveTab, p, search);
                        }
                      }}
                      style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #f0f0f0' }}
                    />
                  </div>
                )
              }
            ]}
          />
        </div>
      </Card>

      {/* Modal Confirm Mass Reset */}
      <Modal
        title={<span style={{ color: '#ff4d4f', fontWeight: 800 }}><WarningOutlined /> Verifikasi Penghapusan Massal</span>}
        open={massCleanupVisible}
        onOk={handleExecuteMassCleanup}
        onCancel={() => setMassCleanupVisible(false)}
        confirmLoading={cleaning}
        okText="Ya, Hapus Massal"
        cancelText="Batal"
        okButtonProps={{ danger: true, size: 'large', style: { borderRadius: 8 } }}
        cancelButtonProps={{ size: 'large', style: { borderRadius: 8 } }}
      >
        <div style={{ padding: '8px 0' }}>
          <Alert
            message="⚠️ PERINGATAN KERAS"
            description={`Anda akan mengosongkan seluruh tabel kategori: ${selectedCategories.map(k => categoriesList.find(c => c.key === k)?.title.split(' ').slice(2).join(' ') || k).join(', ')}. Tindakan ini tidak dapat dibatalkan.`}
            type="error"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />
          <p style={{ fontSize: 13, color: '#434343' }}>
            Masukkan kode verifikasi berikut untuk mengonfirmasi tindakan:
          </p>
          <div style={{ background: '#f5f5f5', border: '1px solid #d9d9d9', borderRadius: 8, padding: '12px 0', textAlign: 'center', margin: '12px 0', letterSpacing: 4, fontSize: 24, fontWeight: 900, color: '#141414', fontFamily: 'monospace' }}>
            {verificationCode}
          </div>
          <Input
            placeholder="Masukkan kode verifikasi di atas"
            value={userCodeInput}
            onChange={(e) => setUserCodeInput(e.target.value.toUpperCase())}
            size="large"
            style={{ borderRadius: 8, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}
          />
        </div>
      </Modal>

      {/* Modal Confirm Selective Delete */}
      <Modal
        title={<span style={{ color: '#ff4d4f', fontWeight: 800 }}><WarningOutlined /> Verifikasi Penghapusan Item Terpilih</span>}
        open={selectiveCleanupVisible}
        onOk={handleExecuteSelectiveCleanup}
        onCancel={() => setSelectiveCleanupVisible(false)}
        confirmLoading={cleaning}
        okText="Ya, Hapus Permanen"
        cancelText="Batal"
        okButtonProps={{ danger: true, size: 'large', style: { borderRadius: 8 } }}
        cancelButtonProps={{ size: 'large', style: { borderRadius: 8 } }}
      >
        <div style={{ padding: '8px 0' }}>
          <Alert
            message="⚠️ PERINGATAN PENGHAPUSAN"
            description={`Anda memilih untuk menghapus secara permanen ${selectedRowKeys.length} item dari tabel "${selectiveTab === 'tenants' ? 'Toko/Tenant' : selectiveTab === 'products' ? 'Produk' : 'Lisensi/Tagihan'}". Tindakan ini bersifat irreversible.`}
            type="error"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />
          <p style={{ fontSize: 13, color: '#434343' }}>
            Masukkan kode verifikasi berikut untuk mengonfirmasi penghapusan:
          </p>
          <div style={{ background: '#f5f5f5', border: '1px solid #d9d9d9', borderRadius: 8, padding: '12px 0', textAlign: 'center', margin: '12px 0', letterSpacing: 4, fontSize: 24, fontWeight: 900, color: '#141414', fontFamily: 'monospace' }}>
            {verificationCode}
          </div>
          <Input
            placeholder="Masukkan kode verifikasi di atas"
            value={userCodeInput}
            onChange={(e) => setUserCodeInput(e.target.value.toUpperCase())}
            size="large"
            style={{ borderRadius: 8, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}
          />
        </div>
      </Modal>
    </div>
  );
}
