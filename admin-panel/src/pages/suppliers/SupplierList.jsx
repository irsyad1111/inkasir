import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, message, Card, Drawer, Descriptions, Tag, Row, Col } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined, EyeOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function SupplierList() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();
  
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchSuppliers = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/suppliers', {
        params: { page, search }
      });
      setSuppliers(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data pemasok/UMKM');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchSuppliers(1, value);
  };

  const handleOpenModal = (record = null) => {
    setEditingItem(record);
    if (record) {
      form.setFieldsValue(record);
    } else {
      form.resetFields();
    }
    setIsModalOpen(true);
  };

  const handleViewDetail = async (id) => {
    setDetailLoading(true);
    setIsDetailOpen(true);
    try {
      const { data } = await axios.get(`/admin/suppliers/${id}`);
      setDetailData(data);
    } catch (error) {
      message.error('Gagal memuat detail pemasok');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSave = async (values) => {
    try {
      if (editingItem) {
        await axios.put(`/admin/suppliers/${editingItem.id}`, values);
        message.success('Data Pemasok berhasil diperbarui');
      } else {
        await axios.post('/admin/suppliers', values);
        message.success('Pemasok berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchSuppliers(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data');
    }
  };

  const handleDelete = (id) => {
    Modal.confirm({
      title: 'Hapus Pemasok / UMKM?',
      content: 'Data pemasok ini akan dihapus permanen. Produk yang terikat dengan pemasok ini mungkin terpengaruh.',
      okText: 'Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await axios.delete(`/admin/suppliers/${id}`);
          message.success('Pemasok berhasil dihapus');
          fetchSuppliers(currentPage, searchText);
        } catch (error) {
          message.error('Gagal menghapus data pemasok');
        }
      }
    });
  };

  const columns = [
    {
      title: 'Nama Pemasok / UMKM',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Nama Kontak',
      dataIndex: 'contact_name',
      key: 'contact_name',
    },
    {
      title: 'No. HP',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: 'Saldo Hutang Konsinyasi',
      dataIndex: 'balance',
      key: 'balance',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EyeOutlined />} onClick={() => handleViewDetail(record.id)} />
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
        </Space>
      ),
    },
  ];

  return (
    <Card bordered={false} title="Manajemen Pemasok & UMKM Titipan">
      <div className="page-toolbar">
        <Input.Search 
          placeholder="Cari nama atau no. hp..." 
          allowClear 
          onSearch={handleSearch} 
          style={{ width: 300 }} 
          enterButton={<SearchOutlined />}
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
          Tambah Pemasok
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table 
        columns={columns} 
        dataSource={suppliers} 
        rowKey="id" 
        loading={loading}
          scroll={{ x: 600 }}
        pagination={{
          current: currentPage,
          total: total,
          onChange: (page) => fetchSuppliers(page, searchText),
        }}
      />
      </div>

      <Modal
        title={editingItem ? "Edit Pemasok/UMKM" : "Tambah Pemasok/UMKM Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={500}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="name" label="Nama Pemasok / UMKM (Toko)" rules={[{ required: true }]}>
                <Input placeholder="Contoh: Kripik Bu Tejo" />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="contact_name" label="Nama Pemilik">
                <Input placeholder="Contoh: Siti" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="No. WhatsApp">
                <Input placeholder="0812..." />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label="Alamat">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer
        title="Detail Pemasok / UMKM"
        width={700}
        onClose={() => setIsDetailOpen(false)}
        open={isDetailOpen}
        loading={detailLoading}
      >
        {detailData && (
          <Space direction="vertical" style={{ width: '100%' }} size="large">
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Nama Pemasok" span={2}><strong>{detailData.name}</strong></Descriptions.Item>
              <Descriptions.Item label="Nama Kontak">{detailData.contact_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="No. WhatsApp">{detailData.phone || '-'}</Descriptions.Item>
              <Descriptions.Item label="Alamat" span={2}>{detailData.address || '-'}</Descriptions.Item>
              <Descriptions.Item label="Saldo Hutang">
                <strong style={{ color: 'red' }}>Rp {Number(detailData.balance).toLocaleString('id-ID')}</strong>
              </Descriptions.Item>
            </Descriptions>

            <Card type="inner" title={`Daftar Produk (${detailData.products?.length || 0})`}>
              <Table 
                size="small"
                pagination={false}
                dataSource={detailData.products || []}
                rowKey="id"
                columns={[
                  { title: 'SKU', dataIndex: 'sku', key: 'sku' },
                  { title: 'Nama Produk', dataIndex: 'name', key: 'name' },
                  { 
                    title: 'Harga Jual', 
                    dataIndex: 'sell_price', 
                    key: 'sell_price',
                    render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`
                  },
                  { 
                    title: 'Stok', 
                    key: 'stock',
                    render: (_, record) => {
                      if (!record.track_stock) return '-';
                      const qty = Number(record.stocks?.[0]?.quantity || 0);
                      return <Tag color={qty > 0 ? 'green' : 'red'}>{qty}</Tag>;
                    }
                  }
                ]}
              />
            </Card>
          </Space>
        )}
      </Drawer>
    </Card>
  );
}
