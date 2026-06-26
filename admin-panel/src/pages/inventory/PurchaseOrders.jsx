import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Select, DatePicker,
  Input, InputNumber, Row, Col, message, Tooltip, Divider,
  Typography, Badge
} from 'antd';
import {
  PlusOutlined, ShoppingCartOutlined, CheckCircleOutlined,
  EyeOutlined, DeleteOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Text } = Typography;
const { Option } = Select;

const STATUS_COLOR = {
  draft: 'default', ordered: 'blue', partial: 'orange',
  received: 'green', cancelled: 'red',
};
const STATUS_LABEL = {
  draft: 'Draft', ordered: 'Dipesan', partial: 'Sebagian Diterima',
  received: 'Diterima Semua', cancelled: 'Dibatalkan',
};

const fmt = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;

export default function PurchaseOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [suppliers, setSuppliers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [filterStatus, setFilterStatus] = useState(undefined);

  // Create PO Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm();
  const [poItems, setPoItems] = useState([
    { product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 }
  ]);
  const [products, setProducts] = useState([]);

  // Detail / Receive Modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiveForm] = Form.useForm();

  const fetchOrders = async (page = 1, status = filterStatus) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/purchase-orders', { params: { page, status } });
      setOrders(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch { message.error('Gagal memuat Purchase Order'); }
    finally { setLoading(false); }
  };

  const fetchOptions = async () => {
    try {
      const [suppRes, branchRes, prodRes] = await Promise.all([
        axios.get('/admin/suppliers/all'),
        axios.get('/admin/branches/all'),
        axios.get('/admin/products', { params: { per_page: 500, with_variants: 1 } }),
      ]);
      setSuppliers(suppRes.data);
      setBranches(branchRes.data);
      setProducts(prodRes.data.data || []);
    } catch {
      message.error('Gagal memuat data referensi');
    }
  };

  useEffect(() => { fetchOrders(); fetchOptions(); }, []);

  // ── Handle create PO ──
  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      const validItems = poItems.filter(i => i.product_id && i.quantity > 0);
      if (validItems.length === 0) {
        message.warning('Tambahkan minimal 1 barang');
        return;
      }
      const payload = {
        ...values,
        order_date: values.order_date.format('YYYY-MM-DD'),
        expected_date: values.expected_date?.format('YYYY-MM-DD'),
        items: validItems.map(i => ({
          product_id: i.product_id,
          variant_id:  i.variant_id  || null,
          quantity:    parseInt(i.quantity, 10),
          unit_price:  i.unit_price  || 0,
          discount:    i.discount    || 0,
        })),
      };
      await axios.post('/admin/purchase-orders', payload);
      message.success('Purchase Order berhasil dibuat!');
      setCreateOpen(false);
      createForm.resetFields();
      setPoItems([{ product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 }]);
      fetchOrders();
    } catch (e) {
      if (e?.errorFields) return; // Ant Design form validation error
      message.error(e.response?.data?.message || 'Gagal membuat PO');
    }
  };

  const handleViewDetail = async (record) => {
    try {
      const { data } = await axios.get(`/admin/purchase-orders/${record.id}`);
      setDetailData(data);
      setDetailOpen(true);
    } catch { message.error('Gagal memuat detail PO'); }
  };

  const openReceive = async (record) => {
    try {
      const { data } = await axios.get(`/admin/purchase-orders/${record.id}`);
      setDetailData(data);
      receiveForm.resetFields();
      const fields = {};
      (data.items || []).forEach((item, i) => {
        fields[`items_${i}_received_qty`] = Math.max(0, item.quantity - (item.received_quantity || 0));
      });
      receiveForm.setFieldsValue(fields);
      setReceiveOpen(true);
    } catch { message.error('Gagal memuat data barang PO'); }
  };

  const handleReceive = async () => {
    try {
      const values = receiveForm.getFieldsValue();
      const items = (detailData.items || []).map((item, i) => ({
        id: item.id,
        received_qty: Number(values[`items_${i}_received_qty`]) || 0,
        expired_at:   values[`items_${i}_expired_at`]?.format('YYYY-MM-DD'),
      }));
      await axios.post(`/admin/purchase-orders/${detailData.id}/receive`, { items });
      message.success('Barang berhasil diterima & stok diperbarui!');
      setReceiveOpen(false);
      setDetailOpen(false);
      fetchOrders();
    } catch (e) {
      message.error(e.response?.data?.message || 'Gagal menerima barang');
    }
  };

  // ── Item row helpers ──
  const updateItem = (idx, key, val) => {
    const updated = [...poItems];
    updated[idx] = { ...updated[idx], [key]: val };
    // Reset variant jika produk berubah
    if (key === 'product_id') {
      updated[idx].variant_id  = null;
      const prod = products.find(p => p.id === val);
      updated[idx].unit_price  = prod?.base_price || 0;
    } else if (key === 'variant_id') {
      const prod = products.find(p => p.id === updated[idx].product_id);
      if (prod && prod.variants) {
        const variant = prod.variants.find(v => v.id === val);
        updated[idx].unit_price = (variant && Number(variant.base_price) > 0)
          ? Number(variant.base_price)
          : (prod?.base_price || 0);
      }
    }
    setPoItems(updated);
  };

  const addItem = () =>
    setPoItems([...poItems, { product_id: null, variant_id: null, quantity: 1, unit_price: 0, discount: 0 }]);

  const removeItem = (idx) => setPoItems(poItems.filter((_, i) => i !== idx));

  const calcTotal = () =>
    poItems.reduce((sum, item) =>
      sum + ((Number(item.unit_price) - Number(item.discount || 0)) * Number(item.quantity || 0)), 0);

  // ── Kolom tabel utama ──
  const columns = [
    {
      title: 'No. PO', dataIndex: 'po_number', key: 'po_number',
      render: (t) => <Text code>{t}</Text>
    },
    {
      title: 'Pemasok', dataIndex: ['supplier', 'name'], key: 'supplier',
      render: (v) => v || <Text type="secondary">Tanpa Pemasok</Text>
    },
    { title: 'Outlet', dataIndex: ['branch', 'name'], key: 'branch' },
    {
      title: 'Tgl Pesan', dataIndex: 'order_date', key: 'order_date',
      render: (d) => dayjs(d).format('DD MMM YYYY')
    },
    {
      title: 'Total', dataIndex: 'total', key: 'total',
      render: (v) => fmt(v)
    },
    {
      title: 'Status', dataIndex: 'status', key: 'status',
      render: (s) => <Tag color={STATUS_COLOR[s]}>{STATUS_LABEL[s]}</Tag>
    },
    {
      title: 'Aksi', key: 'action',
      render: (_, record) => (
        <Space>
          <Tooltip title="Lihat Detail">
            <Button size="small" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)} />
          </Tooltip>
          {['ordered', 'partial', 'draft'].includes(record.status) && (
            <Tooltip title="Catat Penerimaan Barang">
              <Button size="small" type="primary" ghost icon={<CheckCircleOutlined />} onClick={() => openReceive(record)}>
                Terima
              </Button>
            </Tooltip>
          )}
        </Space>
      )
    },
  ];

  return (
    <Card bordered={false} title={<Space><ShoppingCartOutlined /> Purchase Order (Supply Stok)</Space>}>
      <div className="page-toolbar">
        <Select
          placeholder="Filter Status"
          allowClear
          style={{ width: 200 }}
          value={filterStatus}
          onChange={(v) => { setFilterStatus(v); fetchOrders(1, v); }}
        >
          {Object.entries(STATUS_LABEL).map(([k, v]) => <Option key={k} value={k}>{v}</Option>)}
        </Select>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          Buat Purchase Order
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table
          columns={columns}
          dataSource={orders}
          rowKey="id"
          loading={loading}
          scroll={{ x: 700 }}
          pagination={{ current: currentPage, total, onChange: (p) => fetchOrders(p) }}
        />
      </div>

      {/* ── Create PO Modal ── */}
      <Modal
        title="Buat Purchase Order Baru"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        width={window.innerWidth < 768 ? '98vw' : 1000}
        okText="Buat PO"
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto' } }}
      >
        <Form form={createForm} layout="vertical">
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="branch_id" label="Outlet / Toko Penerima" rules={[{ required: true }]}>
                <Select placeholder="Pilih Outlet">
                  {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="supplier_id" label="Pemasok / Distributor">
                <Select placeholder="Pilih Pemasok" allowClear>
                  {suppliers.map(s => <Option key={s.id} value={s.id}>{s.name}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="order_date" label="Tgl Pesan" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="expected_date" label="Tgl Estimasi Tiba">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="notes" label="Catatan">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Divider>Daftar Barang yang Dipesan</Divider>

          {/* Header kolom */}
          <Row gutter={8} style={{ marginBottom: 6, fontWeight: 600, fontSize: 12, color: '#64748b' }}>
            <Col span={7}>Produk</Col>
            <Col span={5}>Varian</Col>
            <Col span={3}>Qty</Col>
            <Col span={5}>Harga Satuan</Col>
            <Col span={3}>Diskon/unit</Col>
            <Col span={1} />
          </Row>

          {poItems.map((item, idx) => {
            const selectedProduct = products.find(p => p.id === item.product_id);
            const variants = selectedProduct?.variants || [];
            const lineTotal = (Number(item.unit_price) - Number(item.discount || 0)) * Number(item.quantity || 0);

            return (
              <Row gutter={8} key={idx} align="middle" style={{ marginBottom: 8 }}>
                {/* Produk */}
                <Col span={7}>
                  <Select
                    placeholder="Pilih Produk"
                    style={{ width: '100%' }}
                    showSearch
                    optionFilterProp="label"
                    options={products.map(p => ({ value: p.id, label: p.name }))}
                    value={item.product_id}
                    onChange={(v) => updateItem(idx, 'product_id', v)}
                  />
                </Col>

                {/* Varian — tampil jika produk punya varian */}
                <Col span={5}>
                  {variants.length > 0 ? (
                    <Select
                      placeholder="Pilih Varian"
                      style={{ width: '100%' }}
                      allowClear
                      options={variants.map(v => ({
                        value: v.id,
                        label: `${v.name} ${v.value}`.trim(),
                      }))}
                      value={item.variant_id}
                      onChange={(v) => updateItem(idx, 'variant_id', v ?? null)}
                    />
                  ) : (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {item.product_id ? 'Tanpa varian' : '—'}
                    </Text>
                  )}
                </Col>

                {/* Qty — integer only */}
                <Col span={3}>
                  <InputNumber
                    min={1}
                    precision={0}
                    style={{ width: '100%' }}
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(v) => updateItem(idx, 'quantity', v ? parseInt(v, 10) : 1)}
                  />
                </Col>

                {/* Harga Satuan */}
                <Col span={5}>
                  <InputNumber
                    min={0}
                    precision={0}
                    style={{ width: '100%' }}
                    placeholder="Harga Satuan"
                    formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                    parser={v => v.replace(/Rp\s?|(\.*)/g, '')}
                    value={item.unit_price}
                    onChange={(v) => updateItem(idx, 'unit_price', v || 0)}
                  />
                </Col>

                {/* Diskon */}
                <Col span={3}>
                  <InputNumber
                    min={0}
                    precision={0}
                    style={{ width: '100%' }}
                    placeholder="Diskon"
                    formatter={v => v ? `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '0'}
                    parser={v => v.replace(/(\.*)/g, '')}
                    value={item.discount}
                    onChange={(v) => updateItem(idx, 'discount', v || 0)}
                  />
                </Col>

                {/* Subtotal + Hapus */}
                <Col span={1} style={{ textAlign: 'right' }}>
                  {poItems.length > 1 && (
                    <Button danger size="small" icon={<DeleteOutlined />} onClick={() => removeItem(idx)} />
                  )}
                </Col>

                {/* Subtotal row */}
                <Col span={24} style={{ paddingLeft: 4, marginBottom: 2 }}>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    Subtotal: <strong>{fmt(lineTotal)}</strong>
                  </Text>
                </Col>
              </Row>
            );
          })}

          <Button onClick={addItem} block style={{ marginBottom: 12, borderStyle: 'dashed' }}>
            + Tambah Barang
          </Button>
          <div style={{ textAlign: 'right', padding: '8px 0', borderTop: '1px solid #f0f0f0' }}>
            <Text strong style={{ fontSize: 16 }}>
              Total PO: {fmt(calcTotal())}
            </Text>
          </div>
        </Form>
      </Modal>

      {/* ── Detail Modal ── */}
      <Modal
        title={`Detail PO: ${detailData?.po_number}`}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        width={800}
        footer={[
          <Button key="close" onClick={() => setDetailOpen(false)}>Tutup</Button>,
          ['ordered', 'partial', 'draft'].includes(detailData?.status) && (
            <Button key="receive" type="primary" icon={<CheckCircleOutlined />}
              onClick={() => { setDetailOpen(false); openReceive(detailData); }}>
              Catat Penerimaan Barang
            </Button>
          ),
        ]}
      >
        {detailData && (
          <>
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={8}><Text type="secondary">Pemasok</Text><br /><Text strong>{detailData.supplier?.name || '-'}</Text></Col>
              <Col span={8}><Text type="secondary">Outlet</Text><br /><Text strong>{detailData.branch?.name}</Text></Col>
              <Col span={8}><Text type="secondary">Status</Text><br /><Tag color={STATUS_COLOR[detailData.status]}>{STATUS_LABEL[detailData.status]}</Tag></Col>
            </Row>
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={8}><Text type="secondary">Tgl Pesan</Text><br /><Text>{dayjs(detailData.order_date).format('DD MMM YYYY')}</Text></Col>
              <Col span={8}><Text type="secondary">Tgl Estimasi</Text><br /><Text>{detailData.expected_date ? dayjs(detailData.expected_date).format('DD MMM YYYY') : '-'}</Text></Col>
              <Col span={8}><Text type="secondary">Total</Text><br /><Text strong style={{ color: '#1890ff' }}>{fmt(detailData.total)}</Text></Col>
            </Row>
            {detailData.notes && <p><Text type="secondary">Catatan: {detailData.notes}</Text></p>}
            <Table
              size="small"
              dataSource={detailData.items || []}
              rowKey="id"
              pagination={false}
              columns={[
                {
                  title: 'Produk', key: 'name',
                  render: (_, r) => (
                    <span>
                      {r.product_name}
                      {r.variant_label && <Tag style={{ marginLeft: 4 }} color="purple">{r.variant_label}</Tag>}
                    </span>
                  )
                },
                { title: 'Dipesan', dataIndex: 'quantity', key: 'qty' },
                {
                  title: 'Sudah Diterima', dataIndex: 'received_quantity', key: 'recv',
                  render: (v, r) => <Tag color={v >= r.quantity ? 'green' : v > 0 ? 'orange' : 'default'}>{v}</Tag>
                },
                { title: 'Harga Satuan', dataIndex: 'unit_price', key: 'price', render: (v) => fmt(v) },
                { title: 'Diskon/unit', dataIndex: 'discount', key: 'disc', render: (v) => fmt(v) },
                { title: 'Subtotal', dataIndex: 'subtotal', key: 'sub', render: (v) => fmt(v) },
              ]}
            />
          </>
        )}
      </Modal>

      {/* ── Receive Modal ── */}
      <Modal
        title={`Terima Barang - PO #${detailData?.po_number}`}
        open={receiveOpen}
        onCancel={() => setReceiveOpen(false)}
        onOk={handleReceive}
        okText="Konfirmasi Penerimaan"
        width={800}
      >
        <Text type="secondary" style={{ marginBottom: 12, display: 'block' }}>
          Masukkan jumlah barang yang benar-benar diterima. Stok akan langsung diperbarui dan batch FIFO akan dicatat.
        </Text>
        <Form form={receiveForm} layout="vertical">
          {detailData?.items?.map((item, idx) => (
            <Card key={item.id} size="small" style={{ marginBottom: 8 }}>
              <Row gutter={16} align="middle">
                <Col span={7}>
                  <Text strong>{item.product_name}</Text>
                  {item.variant_label && <Tag color="purple" style={{ marginLeft: 6 }}>{item.variant_label}</Tag>}
                </Col>
                <Col span={4}><Text type="secondary">Dipesan: {item.quantity}</Text></Col>
                <Col span={4}><Text type="secondary">Diterima: {item.received_quantity || 0}</Text></Col>
                <Col span={5}>
                  <Form.Item name={`items_${idx}_received_qty`} label="Terima Sekarang" style={{ marginBottom: 0 }}>
                    <InputNumber min={0} precision={0} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={4}>
                  <Form.Item name={`items_${idx}_expired_at`} label="Tgl Kadaluwarsa" style={{ marginBottom: 0 }}>
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          ))}
        </Form>
      </Modal>
    </Card>
  );
}
