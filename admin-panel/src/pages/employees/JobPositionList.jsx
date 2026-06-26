import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, message } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function JobPositionList() {
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  const fetchPositions = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/job-positions', {
        params: { page, search }
      });
      setPositions(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data jabatan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPositions();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchPositions(1, value);
  };

  const handleOpenModal = (record = null) => {
    setEditingItem(record);
    if (record) form.setFieldsValue(record);
    else form.resetFields();
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      if (editingItem) {
        await axios.put(`/admin/job-positions/${editingItem.id}`, values);
        message.success('Jabatan diperbarui');
      } else {
        await axios.post('/admin/job-positions', values);
        message.success('Jabatan ditambahkan');
      }
      setIsModalOpen(false);
      fetchPositions(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data');
    }
  };

  const handleDelete = (id) => {
    Modal.confirm({
      title: 'Hapus Jabatan?',
      content: 'Data jabatan ini akan dihapus permanen.',
      okText: 'Hapus',
      okType: 'danger',
      onOk: async () => {
        try {
          await axios.delete(`/admin/job-positions/${id}`);
          message.success('Jabatan dihapus');
          fetchPositions(currentPage, searchText);
        } catch (error) {
          message.error('Gagal menghapus jabatan');
        }
      }
    });
  };

  const columns = [
    { title: 'Nama Jabatan', dataIndex: 'name', key: 'name' },
    { title: 'Deskripsi', dataIndex: 'description', key: 'description' },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-toolbar">
        <Input.Search placeholder="Cari jabatan..." allowClear onSearch={handleSearch} style={{ width: 300 }} />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>Tambah Jabatan</Button>
      </div>

      <div className="table-scroll-x">
        <Table 
        columns={columns} 
        dataSource={positions} 
        rowKey="id" 
        loading={loading}
          scroll={{ x: 600 }}
          pagination={{ current: currentPage, total: total, onChange: (page) => fetchPositions(page, searchText) }}
        />
      </div>

      <Modal
        title={editingItem ? "Edit Jabatan" : "Tambah Jabatan Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="name" label="Nama Jabatan" rules={[{ required: true }]}>
            <Input placeholder="Contoh: Kasir, Supervisor" />
          </Form.Item>
          <Form.Item name="description" label="Deskripsi (Opsional)">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
