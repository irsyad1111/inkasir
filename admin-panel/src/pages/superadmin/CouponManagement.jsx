import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, Select, Row, Col, DatePicker, message, Card, InputNumber } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, PercentageOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Option } = Select;

export default function CouponManagement() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [form] = Form.useForm();

  const fetchCoupons = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/coupons', {
        params: { page, search }
      });
      setCoupons(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal mengambil data kupon');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchCoupons(1, value);
  };

  const handleOpenModal = (coupon = null) => {
    setEditingCoupon(coupon);
    if (coupon) {
      form.setFieldsValue({
        ...coupon,
        valid_from: coupon.valid_from ? dayjs(coupon.valid_from) : null,
        valid_until: coupon.valid_until ? dayjs(coupon.valid_until) : null,
        is_active: !!coupon.is_active,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        type: 'percent',
        value: 10,
        is_active: true,
        valid_from: dayjs(),
        valid_until: dayjs().add(1, 'month'),
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      const payload = {
        ...values,
        valid_from: values.valid_from ? values.valid_from.format('YYYY-MM-DD HH:mm:ss') : null,
        valid_until: values.valid_until ? values.valid_until.format('YYYY-MM-DD HH:mm:ss') : null,
      };

      if (editingCoupon) {
        await axios.put(`/super-admin/coupons/${editingCoupon.id}`, payload);
        message.success('Kupon berhasil diperbarui');
      } else {
        await axios.post('/super-admin/coupons', payload);
        message.success('Kupon baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchCoupons(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data');
    }
  };

  const handleDelete = (coupon) => {
    Modal.confirm({
      title: `Hapus Kupon: ${coupon.code}?`,
      content: 'Kupon yang dihapus tidak bisa digunakan kembali oleh tenant.',
      okText: 'Hapus',
      okType: 'danger',
      onOk: async () => {
        try {
          await axios.delete(`/super-admin/coupons/${coupon.id}`);
          message.success('Kupon berhasil dihapus');
          fetchCoupons(currentPage, searchText);
        } catch (error) {
          message.error('Gagal menghapus kupon');
        }
      }
    });
  };

  const columns = [
    {
      title: 'Kode Kupon',
      dataIndex: 'code',
      key: 'code',
      render: (text) => <Tag color="magenta" style={{ fontSize: 13, fontWeight: 700, padding: '4px 8px' }}><PercentageOutlined /> {text}</Tag>,
    },
    {
      title: 'Nama Kupon',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Diskon',
      key: 'discount',
      render: (_, record) => {
        if (record.type === 'percent') {
          return `${record.value}% ${record.max_discount ? `(Max Rp ${Number(record.max_discount).toLocaleString('id-ID')})` : ''}`;
        }
        return `Rp ${Number(record.value).toLocaleString('id-ID')}`;
      }
    },
    {
      title: 'Syarat Minimal',
      dataIndex: 'min_purchase',
      key: 'min_purchase',
      render: (val) => val > 0 ? `Rp ${Number(val).toLocaleString('id-ID')}` : 'Tidak ada',
    },
    {
      title: 'Pemakaian',
      key: 'usage',
      render: (_, record) => (
        <span>{record.used_count || 0} / {record.max_usage || '∞'} kali</span>
      )
    },
    {
      title: 'Masa Berlaku',
      key: 'validity',
      render: (_, record) => (
        <span style={{ fontSize: 12 }}>
          {dayjs(record.valid_from).format('DD MMM YYYY')} - {dayjs(record.valid_until).format('DD MMM YYYY')}
        </span>
      )
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => <Tag color={active ? 'green' : 'default'}>{active ? 'Aktif' : 'Nonaktif'}</Tag>,
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record)} />
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div className="page-toolbar">
        <div>
          <h2 style={{ margin: 0 }}>Kupon Diskon Langganan</h2>
          <p style={{ color: '#888', margin: 0 }}>Kelola kode promo/diskon yang dapat digunakan tenant saat checkout pembayaran lisensi.</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal(null)}>
          Tambah Kupon Baru
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="Cari kode atau nama kupon..."
          allowClear
          onSearch={handleSearch}
          style={{ width: 300 }}
        />
      </Card>

      <div className="table-scroll-x">
        <Table
        columns={columns}
        dataSource={coupons}
        rowKey="id"
        loading={loading}
        pagination={{
          current: currentPage,
          total: total,
          onChange: (page) => fetchCoupons(page, searchText),
        }}
      />
    </div>

      <Modal
        title={editingCoupon ? "Edit Kupon Diskon" : "Tambah Kupon Diskon Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="code" label="Kode Kupon" rules={[{ required: true, message: 'Wajib diisi!' }]}>
                <Input placeholder="Contoh: MERDEKA50" disabled={!!editingCoupon} style={{ textTransform: 'uppercase' }} onChange={e => form.setFieldsValue({ code: e.target.value.toUpperCase() })} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="name" label="Nama Kupon / Promo" rules={[{ required: true, message: 'Wajib diisi!' }]}>
                <Input placeholder="Contoh: Diskon HUT RI Ke-80" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="type" label="Tipe Potongan" rules={[{ required: true }]}>
                <Select>
                  <Option value="percent">Persentase (%)</Option>
                  <Option value="fixed">Nominal Flat (Rp)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="value" label="Nilai Potongan" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={1} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="max_discount" label="Max Nominal Potongan (Rp)">
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="min_purchase" label="Min Nominal Pembelian (Rp)">
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} min={0} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="valid_from" label="Mulai Berlaku" rules={[{ required: true }]}>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="valid_until" label="Berakhir Pada" rules={[{ required: true }]}>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="max_usage" label="Maksimal Penggunaan (Kali)">
                <InputNumber style={{ width: '100%' }} min={1} placeholder="Kosongkan jika tidak terbatas" />
              </Form.Item>
            </Col>
            <Col span={12} style={{ display: 'flex', alignItems: 'center' }}>
              <Form.Item name="is_active" label="Status Aktif" valuePropName="checked" style={{ width: '100%', marginTop: 24 }}>
                <Select>
                  <Option value={true}>Aktif</Option>
                  <Option value={false}>Nonaktif</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
