import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Select, DatePicker,
  Input, InputNumber, Row, Col, message, Typography, Radio, Divider
} from 'antd';
import {
  PlusOutlined, HistoryOutlined, ArrowUpOutlined, ArrowDownOutlined,
  WarningOutlined, FieldTimeOutlined, InfoCircleOutlined
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Text, Title } = Typography;
const { Option } = Select;

const REASON_COLORS = {
  'Barang Rusak': 'red',
  'Kadaluarsa': 'orange',
  'Hilang/Susut': 'volcano',
  'Retur ke Supplier': 'magenta',
  'Koreksi': 'blue',
  'Lainnya': 'purple',
};

export default function StockAdjustmentPage() {
  const [adjustments, setAdjustments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  
  // Filter States
  const [filterBranch, setFilterBranch] = useState(undefined);
  const [filterProduct, setFilterProduct] = useState(undefined);
  const [filterDateRange, setFilterDateRange] = useState([]);

  // Create Adjustment Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createForm] = Form.useForm();
  
  // Live Preview States
  const [formBranchId, setFormBranchId] = useState(null);
  const [formProductId, setFormProductId] = useState(null);
  const [formVariantId, setFormVariantId] = useState(null);
  const [formType, setFormType] = useState('subtract'); // add / subtract
  const [formQty, setFormQty] = useState(0);

  const fetchAdjustments = async (page = 1) => {
    setLoading(true);
    try {
      const params = {
        page,
        branch_id: filterBranch,
        product_id: filterProduct,
      };
      if (filterDateRange && filterDateRange.length === 2) {
        params.start_date = filterDateRange[0].format('YYYY-MM-DD');
        params.end_date = filterDateRange[1].format('YYYY-MM-DD');
      }
      const { data } = await axios.get('/admin/stock-adjustments', { params });
      setAdjustments(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch {
      message.error('Gagal memuat riwayat penyesuaian stok');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [branchRes, prodRes] = await Promise.all([
        axios.get('/admin/branches/all'),
        axios.get('/admin/products', { params: { per_page: 1000, with_stock: 1 } }),
      ]);
      setBranches(branchRes.data);
      setProducts(prodRes.data.data || []);
    } catch {
      message.error('Gagal memuat data referensi');
    }
  };

  useEffect(() => {
    fetchAdjustments();
    fetchOptions();
  }, []);

  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      setCreateLoading(true);
      
      await axios.post('/admin/stock-adjustments', values);
      message.success('Penyesuaian stok berhasil disimpan!');
      
      setCreateOpen(false);
      createForm.resetFields();
      resetPreview();
      
      // Refresh options to get updated stocks
      fetchOptions();
      fetchAdjustments(1);
    } catch (e) {
      if (e?.errorFields) return;
      message.error(e.response?.data?.message || 'Gagal menyimpan penyesuaian stok');
    } finally {
      setCreateLoading(false);
    }
  };

  const resetPreview = () => {
    setFormBranchId(null);
    setFormProductId(null);
    setFormVariantId(null);
    setFormType('subtract');
    setFormQty(0);
  };

  // Live preview stock calculator
  const getSelectedProductObj = () => products.find(p => p.id === formProductId);
  const getSelectedVariantObj = () => {
    const prod = getSelectedProductObj();
    return prod?.variants?.find(v => v.id === formVariantId);
  };

  const getCurrentStock = () => {
    if (!formProductId || !formBranchId) return 0;
    const prod = getSelectedProductObj();
    if (!prod) return 0;
    
    // Find stock matching product, branch and variant
    const stockObj = prod.stocks?.find(s => 
      s.branch_id === formBranchId && 
      (formVariantId ? s.variant_id === formVariantId : !s.variant_id)
    );
    return stockObj ? Number(stockObj.quantity) : 0;
  };

  const currentStock = getCurrentStock();
  const previewStockAfter = formType === 'add' 
    ? currentStock + Number(formQty || 0)
    : currentStock - Number(formQty || 0);

  const columns = [
    {
      title: 'Tanggal & Waktu',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (d) => (
        <span>
          <FieldTimeOutlined style={{ marginRight: 6, color: '#8c8c8c' }} />
          {dayjs(d).format('DD MMM YYYY, HH:mm')}
        </span>
      ),
    },
    {
      title: 'Outlet',
      dataIndex: ['branch', 'name'],
      key: 'branch',
    },
    {
      title: 'Produk',
      key: 'product',
      render: (_, record) => {
        const prodName = record.product?.name || '-';
        // Parse variant label and reason from notes if encoded
        const notesStr = record.notes || '';
        const varMatch = notesStr.match(/\[Varian:\s*([^\]]+)\]/);
        const variantLabel = varMatch ? varMatch[1] : null;

        return (
          <div>
            <span style={{ fontWeight: variantLabel ? 500 : 'normal' }}>{prodName}</span>
            {variantLabel && (
              <Tag color="purple" style={{ marginLeft: 6, fontSize: 11 }}>
                {variantLabel}
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Tipe',
      key: 'type',
      render: (_, record) => {
        const isSubtract = Number(record.quantity) < 0;
        return isSubtract ? (
          <Tag color="orange" icon={<ArrowDownOutlined />}>Kurang</Tag>
        ) : (
          <Tag color="green" icon={<ArrowUpOutlined />}>Tambah</Tag>
        );
      },
    },
    {
      title: 'Jumlah',
      dataIndex: 'quantity',
      key: 'quantity',
      render: (q) => {
        const val = Number(q);
        const style = val < 0 ? { color: '#cf1322', fontWeight: 600 } : { color: '#3f8600', fontWeight: 600 };
        return <span style={style}>{val > 0 ? `+${val}` : val}</span>;
      },
    },
    {
      title: 'Sebelum',
      dataIndex: 'quantity_before',
      key: 'quantity_before',
      render: (q) => Number(q).toLocaleString('id-ID'),
    },
    {
      title: 'Sesudah',
      dataIndex: 'quantity_after',
      key: 'quantity_after',
      render: (q) => Number(q).toLocaleString('id-ID'),
    },
    {
      title: 'Alasan',
      key: 'reason',
      render: (_, record) => {
        const notesStr = record.notes || '';
        const reasonMatch = notesStr.match(/\[Alasan:\s*([^\]]+)\]/);
        const reason = reasonMatch ? reasonMatch[1] : (record.type === 'damage' ? 'Barang Rusak' : 'Koreksi');
        return <Tag color={REASON_COLORS[reason] || 'default'}>{reason}</Tag>;
      },
    },
    {
      title: 'Oleh',
      dataIndex: ['user', 'name'],
      key: 'user',
    },
    {
      title: 'Keterangan',
      key: 'notes',
      render: (_, record) => {
        const notesStr = record.notes || '';
        // Clear metadata tags for display
        const displayNotes = notesStr
          .replace(/\[Varian:[^\]]+\]\s*/g, '')
          .replace(/\[Alasan:[^\]]+\]\s*/g, '');
        return displayNotes || <Text type="secondary">—</Text>;
      },
    },
  ];

  return (
    <Card
      bordered={false}
      title={
        <Space>
          <HistoryOutlined />
          <span>Penyesuaian Stok Manual (Adjustment)</span>
        </Space>
      }
    >
      {/* Premium Finance Safety Alert */}
      <div style={{
        background: 'linear-gradient(135deg, #e6f7ff 0%, #bae7ff 100%)',
        padding: '16px',
        borderRadius: '8px',
        marginBottom: '20px',
        display: 'flex',
        alignItems: 'center',
        border: '1px solid #91d5ff'
      }}>
        <InfoCircleOutlined style={{ fontSize: '24px', color: '#1890ff', marginRight: '16px' }} />
        <div>
          <Title level={5} style={{ margin: 0, color: '#0050b3' }}>🛡️ Keamanan Laporan Keuangan Terjamin</Title>
          <Text style={{ color: '#003a8c', fontSize: '13px' }}>
            Fitur ini hanya mengubah stok fisik di outlet dan mencatat mutasi stok internal. **Laporan laba rugi, data penjualan, serta data pembelian tidak akan terpengaruh sedikit pun.**
          </Text>
        </div>
      </div>

      <div className="page-toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', marginBottom: '16px' }}>
        <Space wrap>
          <Select
            placeholder="Pilih Outlet"
            allowClear
            style={{ width: 180 }}
            value={filterBranch}
            onChange={(v) => { setFilterBranch(v); }}
          >
            {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
          </Select>

          <Select
            placeholder="Cari Produk"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ width: 220 }}
            value={filterProduct}
            onChange={(v) => { setFilterProduct(v); }}
            options={products.map(p => ({ value: p.id, label: p.name }))}
          />

          <DatePicker.RangePicker
            value={filterDateRange}
            onChange={(dates) => setFilterDateRange(dates || [])}
            style={{ width: 260 }}
          />

          <Button type="default" onClick={() => { setFilterBranch(undefined); setFilterProduct(undefined); setFilterDateRange([]); setTimeout(() => fetchAdjustments(1), 50); }}>
            Reset Filter
          </Button>
          
          <Button type="primary" onClick={() => fetchAdjustments(1)}>
            Cari
          </Button>
        </Space>

        <Button type="primary" icon={<PlusOutlined />} onClick={() => { resetPreview(); setCreateOpen(true); }}>
          Sesuaikan Stok Baru
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table
          columns={columns}
          dataSource={adjustments}
          rowKey="id"
          loading={loading}
          scroll={{ x: 800 }}
          pagination={{ current: currentPage, total, onChange: (p) => fetchAdjustments(p) }}
        />
      </div>

      {/* Adjust Stock Modal */}
      <Modal
        title="Form Penyesuaian Stok Manual"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        confirmLoading={createLoading}
        width={600}
        okText="Simpan Penyesuaian"
      >
        <Form form={createForm} layout="vertical" initialValues={{ type: 'subtract', reason: 'Barang Rusak' }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="branch_id"
                label="Pilih Outlet / Cabang"
                rules={[{ required: true, message: 'Harap pilih outlet' }]}
              >
                <Select placeholder="Pilih Outlet" onChange={(v) => setFormBranchId(v)}>
                  {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            
            <Col span={12}>
              <Form.Item
                name="type"
                label="Jenis Penyesuaian"
                rules={[{ required: true }]}
              >
                <Radio.Group buttonStyle="solid" style={{ width: '100%' }} onChange={(e) => setFormType(e.target.value)}>
                  <Radio.Button value="subtract" style={{ width: '50%', textAlign: 'center' }}>Kurangi Stok</Radio.Button>
                  <Radio.Button value="add" style={{ width: '50%', textAlign: 'center' }}>Tambah Stok</Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="product_id"
                label="Pilih Produk"
                rules={[{ required: true, message: 'Harap pilih produk' }]}
              >
                <Select
                  placeholder="Cari Produk..."
                  showSearch
                  optionFilterProp="label"
                  onChange={(v) => {
                    setFormProductId(v);
                    setFormVariantId(null);
                    createForm.setFieldsValue({ variant_id: undefined });
                  }}
                  options={products.map(p => ({ value: p.id, label: p.name }))}
                />
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item
                name="variant_id"
                label="Varian Produk"
              >
                <Select
                  placeholder="Pilih Varian (jika ada)"
                  allowClear
                  disabled={!formProductId || (products.find(p => p.id === formProductId)?.variants?.length || 0) === 0}
                  onChange={(v) => setFormVariantId(v)}
                >
                  {(products.find(p => p.id === formProductId)?.variants || []).map(v => (
                    <Option key={v.id} value={v.id}>{`${v.name} ${v.value}`.trim()}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="quantity"
                label="Jumlah Penyesuaian"
                rules={[
                  { required: true, message: 'Harap masukkan jumlah' },
                  { type: 'number', min: 0.001, message: 'Jumlah harus lebih besar dari 0' }
                ]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="Masukkan jumlah..."
                  onChange={(v) => setFormQty(v || 0)}
                />
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item
                name="reason"
                label="Alasan Penyesuaian"
                rules={[{ required: true }]}
              >
                <Select>
                  <Option value="Barang Rusak">Barang Rusak</Option>
                  <Option value="Kadaluarsa">Kadaluarsa</Option>
                  <Option value="Hilang/Susut">Hilang / Susut</Option>
                  <Option value="Retur ke Supplier">Retur ke Supplier</Option>
                  <Option value="Koreksi">Koreksi Stok</Option>
                  <Option value="Lainnya">Lainnya</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="Catatan Tambahan (Opsional)">
            <Input.TextArea rows={2} placeholder="Tulis catatan jika diperlukan..." />
          </Form.Item>

          {/* Premium Preview Banner */}
          {formProductId && formBranchId && (
            <div style={{
              background: '#f5f5f5',
              padding: '12px 16px',
              borderRadius: '6px',
              marginTop: '16px',
              border: '1px dashed #d9d9d9'
            }}>
              <Title level={5} style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#595959' }}>Pratinjau Perubahan Stok:</Title>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <Text type="secondary">Stok Saat Ini:</Text>
                  <br />
                  <Text strong style={{ fontSize: '16px' }}>{currentStock.toLocaleString('id-ID')}</Text>
                </div>
                <div style={{ fontSize: '20px', color: '#bfbfbf' }}>➔</div>
                <div>
                  <Text type="secondary">Penyesuaian:</Text>
                  <br />
                  <Text strong style={{ fontSize: '16px', color: formType === 'add' ? '#3f8600' : '#cf1322' }}>
                    {formType === 'add' ? `+${formQty}` : `-${formQty}`}
                  </Text>
                </div>
                <div style={{ fontSize: '20px', color: '#bfbfbf' }}>➔</div>
                <div>
                  <Text type="secondary">Stok Akhir:</Text>
                  <br />
                  <Text strong style={{ fontSize: '18px', color: previewStockAfter < 0 ? '#ff4d4f' : '#1890ff' }}>
                    {previewStockAfter.toLocaleString('id-ID')}
                  </Text>
                </div>
              </div>
              {previewStockAfter < 0 && (
                <div style={{ marginTop: '8px', color: '#ff4d4f', fontSize: '12px', display: 'flex', alignItems: 'center' }}>
                  <WarningOutlined style={{ marginRight: '6px' }} />
                  <span>Stok setelah penyesuaian akan bernilai negatif! Harap periksa kembali.</span>
                </div>
              )}
            </div>
          )}
        </Form>
      </Modal>
    </Card>
  );
}
