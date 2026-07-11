import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, message, Card, Tag, Row, Col, Select, InputNumber } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, QrcodeOutlined, PrinterOutlined, AppstoreOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function RestaurantTableList() {
  const [tables, setTables] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedBranch, setSelectedBranch] = useState(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  // QR Modal States
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [activeTableForQr, setActiveTableForQr] = useState(null);

  const fetchBranches = async () => {
    try {
      const { data } = await axios.get('/admin/branches', { params: { per_page: 100 } });
      setBranches(data.data || []);
      if (data.data && data.data.length > 0) {
        // Default to first branch if none selected
        setSelectedBranch(data.data[0].id);
      }
    } catch (error) {
      console.error('Gagal memuat data cabang:', error);
    }
  };

  const fetchTables = async (page = 1, branchId = selectedBranch) => {
    if (!branchId) return;
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/restaurant-tables', {
        params: { page, branch_id: branchId }
      });
      setTables(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal memuat data meja makan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  useEffect(() => {
    if (selectedBranch) {
      fetchTables(1, selectedBranch);
    }
  }, [selectedBranch]);

  const handleOpenModal = (record = null) => {
    setEditingItem(record);
    if (record) {
      form.setFieldsValue({
        table_number: record.table_number,
        capacity: record.capacity,
        status: record.status,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ capacity: 4, status: 'empty' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      const payload = {
        ...values,
        branch_id: selectedBranch
      };

      if (editingItem) {
        await axios.put(`/admin/restaurant-tables/${editingItem.id}`, payload);
        message.success('Meja berhasil diperbarui');
      } else {
        await axios.post('/admin/restaurant-tables', payload);
        message.success('Meja berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchTables(currentPage, selectedBranch);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data');
    }
  };

  const handleDelete = (id) => {
    Modal.confirm({
      title: 'Hapus Meja Makan?',
      content: 'Meja ini beserta token pemesanan QR-nya akan dihapus permanen dari sistem.',
      okText: 'Hapus',
      okType: 'danger',
      cancelText: 'Batal',
      onOk: async () => {
        try {
          await axios.delete(`/admin/restaurant-tables/${id}`);
          message.success('Meja berhasil dihapus');
          fetchTables(currentPage, selectedBranch);
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menghapus meja');
        }
      }
    });
  };

  const showQrCode = (record) => {
    setActiveTableForQr(record);
    setIsQrModalOpen(true);
  };

  const printQrCode = () => {
    if (!activeTableForQr) return;
    
    const printWindow = window.open('', '_blank', 'width=600,height=600');
    const qrTargetUrl = `https://backend.inkasir.com/order/${activeTableForQr.qr_token}`;
    const qrImgSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrTargetUrl)}`;
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Cetak QR Code - Meja ${activeTableForQr.table_number}</title>
          <style>
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              text-align: center;
              margin: 0;
              padding: 40px;
            }
            .card {
              border: 3px solid #10B981;
              border-radius: 20px;
              padding: 30px;
              display: inline-block;
              background: #fff;
              box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
            }
            .header-title {
              font-size: 28px;
              font-weight: 800;
              color: #111827;
              margin: 0 0 10px 0;
            }
            .subtitle {
              font-size: 16px;
              color: #4B5563;
              margin-bottom: 25px;
            }
            .qr-wrapper {
              margin: 20px 0;
            }
            .table-badge {
              font-size: 48px;
              font-weight: 900;
              color: #10B981;
              margin: 15px 0;
            }
            .footer-notes {
              font-size: 12px;
              color: #9CA3AF;
              margin-top: 25px;
            }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="card">
            <div class="header-title">MIE GACOAN</div>
            <div class="subtitle">Pindai QR Code untuk Memesan & Membayar</div>
            <div class="qr-wrapper">
              <img src="${qrImgSrc}" width="280" height="280" alt="QR Code" />
            </div>
            <div class="table-badge">MEJA ${activeTableForQr.table_number}</div>
            <div class="footer-notes">Sistem QR Order Didukung oleh InKasir</div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const columns = [
    {
      title: 'Nomor Meja',
      dataIndex: 'table_number',
      key: 'table_number',
      render: (text) => <strong style={{ fontSize: 16 }}>{text}</strong>,
    },
    {
      title: 'Kapasitas Kursi',
      dataIndex: 'capacity',
      key: 'capacity',
      render: (capacity) => `${capacity} Orang`,
    },
    {
      title: 'Status Meja',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'green';
        let label = 'Kosong';
        if (status === 'occupied') {
          color = 'orange';
          label = 'Terisi';
        } else if (status === 'ordered') {
          color = 'blue';
          label = 'Memesan';
        }
        return <Tag color={color} style={{ fontSize: 13, padding: '3px 8px' }}>{label.toUpperCase()}</Tag>;
      },
    },
    {
      title: 'Tindakan & QR Code',
      key: 'actions',
      render: (_, record) => (
        <Space size="middle">
          <Button 
            type="primary" 
            ghost
            icon={<QrcodeOutlined />} 
            onClick={() => showQrCode(record)}
          >
            QR Code
          </Button>
          <Button 
            icon={<EditOutlined />} 
            onClick={() => handleOpenModal(record)}
          />
          <Button 
            danger 
            icon={<DeleteOutlined />} 
            onClick={() => handleDelete(record.id)}
          />
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px 0' }}>
      <Card 
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AppstoreOutlined style={{ fontSize: 20, color: '#10B981' }} />
            <span>Manajemen Meja & QR Self-Order</span>
          </div>
        }
        extra={
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={() => handleOpenModal(null)}
            disabled={!selectedBranch}
          >
            Tambah Meja Baru
          </Button>
        }
      >
        <div style={{ marginBottom: 20 }}>
          <Space align="center" size="middle">
            <span>Pilih Cabang/Outlet:</span>
            <Select
              style={{ width: 250 }}
              placeholder="Pilih Cabang"
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val)}
              options={branches.map(b => ({ label: `${b.name} (${b.code})`, value: b.id }))}
            />
          </Space>
        </div>

        <Table 
          columns={columns} 
          dataSource={tables} 
          rowKey="id"
          loading={loading}
          pagination={{
            current: currentPage,
            total: total,
            pageSize: 15,
            onChange: (page) => fetchTables(page, selectedBranch)
          }}
        />
      </Card>

      {/* Add / Edit Table Modal */}
      <Modal
        title={editingItem ? "Edit Detail Meja Makan" : "Tambah Meja Makan Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        okText="Simpan"
        cancelText="Batal"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          style={{ marginTop: 15 }}
        >
          <Form.Item
            name="table_number"
            label="Nomor / Nama Meja"
            rules={[{ required: true, message: 'Masukkan nomor meja' }]}
          >
            <Input placeholder="Contoh: 01, Meja VIP A, Terang Bulan 03" />
          </Form.Item>

          <Form.Item
            name="capacity"
            label="Kapasitas Kursi"
            rules={[{ required: true, message: 'Tentukan kapasitas kursi' }]}
          >
            <InputNumber min={1} max={50} style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="status"
            label="Status Awal"
            rules={[{ required: true }]}
          >
            <Select options={[
              { label: 'Kosong (Empty)', value: 'empty' },
              { label: 'Terisi (Occupied)', value: 'occupied' },
              { label: 'Sedang Memesan (Ordered)', value: 'ordered' }
            ]} />
          </Form.Item>
        </Form>
      </Modal>

      {/* QR Code Presentation Modal */}
      <Modal
        title={`QR Order Meja ${activeTableForQr?.table_number || ''}`}
        open={isQrModalOpen}
        onCancel={() => setIsQrModalOpen(false)}
        footer={[
          <Button key="back" onClick={() => setIsQrModalOpen(false)}>
            Tutup
          </Button>,
          <Button 
            key="print" 
            type="primary" 
            icon={<PrinterOutlined />} 
            onClick={printQrCode}
          >
            Cetak QR Sticker
          </Button>,
        ]}
        width={400}
        centered
      >
        {activeTableForQr && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ marginBottom: 15, fontSize: 14, color: '#6B7280' }}>
              Pelanggan dapat memindai QR ini menggunakan kamera ponsel untuk langsung diarahkan to halaman menu dan memesan.
            </div>
            
            <div style={{ 
              border: '2px solid #E2E8F0', 
              borderRadius: 12, 
              padding: 20, 
              display: 'inline-block',
              backgroundColor: '#F8FAFC'
            }}>
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`https://backend.inkasir.com/order/${activeTableForQr.qr_token}`)}`} 
                alt="QR Code" 
                style={{ display: 'block', margin: '0 auto' }}
              />
              <div style={{ fontSize: 24, fontWeight: 'bold', marginTop: 15, color: '#10B981' }}>
                MEJA {activeTableForQr.table_number}
              </div>
            </div>

            <div style={{ marginTop: 15, wordBreak: 'break-all', fontSize: 11, color: '#9CA3AF' }}>
              Link: https://backend.inkasir.com/order/{activeTableForQr.qr_token}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
