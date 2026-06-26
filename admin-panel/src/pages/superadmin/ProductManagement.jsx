import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Button, Input, Space, Tag, Row, Col, Card, Statistic, message, Image } from 'antd';
import { 
  ShoppingOutlined, 
  SearchOutlined, 
  ShopOutlined,
  TagsOutlined,
  EyeOutlined
} from '@ant-design/icons';
import axios from 'axios';
import { getStorageURL } from '../../store/authStore';

// Helper to get abbreviation from product name
const getProductAbbreviation = (name) => {
  if (!name) return '??';
  const cleanName = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleanName.split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
  return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
};

// Helper to get dynamic pastel background & text color based on hash of product name
const getProductPlaceholderColors = (name) => {
  if (!name) return { bg: '#f1f5f9', text: '#64748b' };
  const presets = [
    { bg: '#eff6ff', text: '#1e40af' },
    { bg: '#ecfdf5', text: '#065f46' },
    { bg: '#fef2f2', text: '#991b1b' },
    { bg: '#fffbeb', text: '#92400e' },
    { bg: '#faf5ff', text: '#6b21a8' },
    { bg: '#f5f3ff', text: '#5b21b6' },
    { bg: '#ecfeff', text: '#155e75' },
    { bg: '#f0fdf4', text: '#166534' },
    { bg: '#fdf2f8', text: '#9d174d' },
    { bg: '#fff1f2', text: '#9f1239' },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % presets.length;
  return presets[index];
};

export default function ProductManagement() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');

  const fetchProducts = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/products', {
        params: { page, search, per_page: 15 }
      });
      setProducts(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal mengambil data produk merchant');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchProducts(1, value);
  };

  const columns = [
    {
      title: 'Gambar',
      dataIndex: 'image',
      key: 'image',
      width: 70,
      render: (img, record) => img ? (
        <Image 
          src={getStorageURL(img)} 
          width={45} 
          height={45} 
          style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid #f0f0f0' }} 
        />
      ) : (() => {
        const colors = getProductPlaceholderColors(record.name);
        return (
          <div style={{
            width: 45,
            height: 45,
            borderRadius: 6,
            backgroundColor: colors.bg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: colors.text,
            fontSize: 13,
            fontWeight: 900,
            letterSpacing: 1,
            userSelect: 'none',
            border: `1px solid ${colors.bg}`,
          }}>
            {getProductAbbreviation(record.name)}
          </div>
        );
      })()
    },
    {
      title: 'Merchant / Toko',
      key: 'tenant',
      width: 180,
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <a
            onClick={() => {
              if (r.tenant?.id) {
                navigate(`/superadmin/tenants/${r.tenant.id}`);
              }
            }}
            style={{ 
              fontWeight: 700, 
              color: '#FF4D4F', 
              fontSize: 13,
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            {r.tenant?.name || 'Unknown Store'}
          </a>
          <span style={{ fontSize: 11, color: '#64748b' }}>Slug: {r.tenant?.slug || '-'}</span>
        </Space>
      )
    },
    {
      title: 'SKU / Barcode',
      key: 'identifiers',
      width: 150,
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>SKU: {r.sku || '-'}</span>
          <span style={{ fontSize: 11, color: '#64748b' }}>Barcode: {r.barcode || '-'}</span>
        </Space>
      )
    },
    {
      title: 'Nama Produk',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong style={{ color: '#0f172a' }}>{text}</strong>
    },
    {
      title: 'Kategori / Satuan',
      key: 'category_unit',
      width: 150,
      render: (_, r) => (
        <Space size={[0, 4]} wrap>
          {r.category ? (
            <Tag color="blue" style={{ borderRadius: 6, fontWeight: 500 }}>
              {r.category.name}
            </Tag>
          ) : (
            <span style={{ color: '#94a3b8', fontSize: 12 }}>Tanpa Kategori</span>
          )}
          <Tag color="geekblue" style={{ borderRadius: 6, fontWeight: 500 }}>
            {r.unit?.abbreviation || 'Pcs'}
          </Tag>
        </Space>
      )
    },
    {
      title: 'Harga Modal',
      dataIndex: 'base_price',
      key: 'base_price',
      width: 130,
      render: (val) => `Rp ${Number(val || 0).toLocaleString('id-ID')}`
    },
    {
      title: 'Harga Jual',
      dataIndex: 'sell_price',
      key: 'sell_price',
      width: 130,
      render: (val) => (
        <strong style={{ color: '#ff4d4f' }}>
          Rp {Number(val || 0).toLocaleString('id-ID')}
        </strong>
      )
    },
    {
      title: 'Tipe',
      key: 'type',
      width: 100,
      render: (_, r) => (
        <Tag color={r.is_service ? 'purple' : 'cyan'} style={{ borderRadius: 6, fontWeight: 600 }}>
          {r.is_service ? 'JASA' : 'BARANG'}
        </Tag>
      )
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 100,
      render: (active) => (
        <Tag color={active ? 'green' : 'red'} style={{ borderRadius: 6, fontWeight: 600 }}>
          {active ? 'AKTIF' : 'NONAKTIF'}
        </Tag>
      )
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      {/* Page Toolbar */}
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>Manajemen Seluruh Produk Merchant</h2>
          <p style={{ color: '#64748b', margin: 0 }}>Lihat dan cari semua produk yang didaftarkan oleh seluruh merchant/toko di platform.</p>
        </div>
      </div>

      {/* Metrics Section */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} md={8}>
          <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #EFF6FF)' }}>
            <Statistic
              title="Total Produk Platform"
              value={total}
              valueStyle={{ color: '#2563eb', fontWeight: 800 }}
              prefix={<ShoppingOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #F0FDF4)' }}>
            <Statistic
              title="UMKM / Toko Terdaftar"
              valueStyle={{ color: '#16a34a', fontWeight: 800 }}
              prefix={<ShopOutlined />}
              value="Multi Tenant"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #FAF5FF)' }}>
            <Statistic
              title="Aksesibilitas Data"
              valueStyle={{ color: '#7c3aed', fontWeight: 800 }}
              prefix={<TagsOutlined />}
              value="Superadmin View"
            />
          </Card>
        </Col>
      </Row>

      {/* Search Filter Card */}
      <Card style={{ marginBottom: 16, borderRadius: 12 }}>
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Input.Search
              placeholder="Cari nama produk, SKU, barcode, atau nama merchant..."
              allowClear
              onSearch={handleSearch}
              enterButton={<SearchOutlined />}
              style={{ width: '100%' }}
            />
          </Col>
        </Row>
      </Card>

      {/* Table Section */}
      <div className="table-scroll-x" style={{ background: '#fff', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', padding: 12 }}>
        <Table
          columns={columns}
          dataSource={products}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1100 }}
          pagination={{
            current: currentPage,
            total: total,
            pageSize: 15,
            showSizeChanger: false,
            onChange: (page) => fetchProducts(page, searchText),
          }}
        />
      </div>
    </div>
  );
}
