import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, InputNumber, Switch, message, Card, Row, Col, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function CategoryList() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  const fetchCategories = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/categories', {
        params: { page, search }
      });
      setCategories(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data kategori');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchCategories(1, value);
  };

  const handleOpenModal = (record = null) => {
    setEditingItem(record);
    if (record) {
      form.setFieldsValue({
        ...record,
        is_active: record.is_active ? true : false,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ is_active: true, sort_order: 0 });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      const payload = {
        ...values,
        is_active: values.is_active ? 1 : 0,
      };

      if (editingItem) {
        await axios.put(`/admin/categories/${editingItem.id}`, payload);
        message.success('Kategori berhasil diperbarui');
      } else {
        await axios.post('/admin/categories', payload);
        message.success('Kategori berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchCategories(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan kategori');
    }
  };

  const handleDelete = (id) => {
    Modal.confirm({
      title: 'Hapus Kategori Produk?',
      content: 'Kategori akan dihapus secara permanen. Pastikan tidak ada produk yang menggunakan kategori ini.',
      okText: 'Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await axios.delete(`/admin/categories/${id}`);
          message.success('Kategori berhasil dihapus');
          fetchCategories(currentPage, searchText);
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menghapus kategori');
        }
      }
    });
  };

  const columns = [
    {
      title: 'Nama Kategori',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <span style={{ fontWeight: 600 }}>
          {text}
        </span>
      ),
    },
    {
      title: 'Slug',
      dataIndex: 'slug',
      key: 'slug',
      render: (text) => <code style={{ color: '#0369a1', fontSize: 12 }}>{text}</code>,
    },
    {
      title: 'Warna Label',
      dataIndex: 'color',
      key: 'color',
      render: (color) => color ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ display: 'inline-block', width: 14, height: 14, background: color, borderRadius: '50%', border: '1px solid #ccc' }} />
          <span>{color}</span>
        </div>
      ) : '-'
    },
    {
      title: 'Urutan',
      dataIndex: 'sort_order',
      key: 'sort_order',
      sorter: (a, b) => a.sort_order - b.sort_order,
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) => isActive ? <Tag color="success">Aktif</Tag> : <Tag color="error">Non-Aktif</Tag>,
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
        </Space>
      ),
    },
  ];

  return (
    <Card bordered={false} title="Kategori Produk">
      <div className="page-toolbar">
        <Input.Search 
          placeholder="Cari kategori..." 
          allowClear 
          onSearch={handleSearch} 
          style={{ width: 300 }} 
          enterButton={<SearchOutlined />}
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
          Tambah Kategori
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table 
          dataSource={categories} 
          columns={columns} 
          rowKey="id"
          loading={loading}
          scroll={{ x: 500 }}
          pagination={{
            current: currentPage,
            total: total,
            pageSize: 20,
            onChange: (page) => fetchCategories(page, searchText)
          }}
        />
      </div>

      <Modal
        title={editingItem ? 'Edit Kategori' : 'Tambah Kategori'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Form.Item
            name="name"
            label="Nama Kategori"
            rules={[{ required: true, message: 'Masukkan nama kategori' }]}
          >
            <Input placeholder="Contoh: Makanan, Minuman, Pakaian" />
          </Form.Item>

          <Form.Item
            name="slug"
            label="Slug (Opsional)"
            tooltip="Slug digunakan untuk URL. Jika kosong, akan digenerate otomatis."
          >
            <Input placeholder="Contoh: makanan-ringan" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="color"
                label="Warna Label (Hex)"
              >
                <Input placeholder="Contoh: #3b82f6" type="color" style={{ height: 40, padding: 2 }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="sort_order"
                label="Urutan Tampilan"
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="is_active"
            label="Kategori Aktif"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
