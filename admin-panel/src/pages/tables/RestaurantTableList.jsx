import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, message, Card, Tag, Row, Col, Select, Tooltip, Badge, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, QrcodeOutlined, PrinterOutlined, AppstoreOutlined, CheckCircleOutlined, StopOutlined, ReloadOutlined, ClockCircleOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function RestaurantTableList() {
  const [tables, setTables] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState({});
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
        name: record.name,
        status: record.status,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ status: 'available' });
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

  // Quick status change — no full edit needed
  const handleQuickStatus = async (id, newStatus) => {
    setStatusLoading(prev => ({ ...prev, [id]: true }));
    try {
      await axios.patch(`/admin/restaurant-tables/${id}/status`, { status: newStatus });
      const label = newStatus === 'available' ? 'Meja berhasil dikosongkan ✓' : newStatus === 'occupied' ? 'Meja ditandai terisi' : 'Meja ditandai dipesan';
      message.success(label);
      // Update locally for instant feedback without full reload
      setTables(prev => prev.map(t => t.id === id ? { ...t, status: newStatus } : t));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengubah status meja');
    } finally {
      setStatusLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  const showQrCode = (record) => {
    setActiveTableForQr(record);
    setIsQrModalOpen(true);
  };

  const printQrCode = () => {
    if (!activeTableForQr) return;
    
    const printWindow = window.open('', '_blank', 'width=600,height=600');
    const qrTargetUrl = `${window.location.origin}/order/${activeTableForQr.qrcode_token}`;
    const qrImgSrc = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrTargetUrl)}`;
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Cetak QR Code - Meja ${activeTableForQr.name}</title>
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
            <div class="header-title">MEJA ${activeTableForQr.name}</div>
            <div class="subtitle">Pindai QR Code untuk Memesan & Membayar</div>
            <div class="qr-wrapper">
              <img src="${qrImgSrc}" width="280" height="280" alt="QR Code" />
            </div>
            <div class="table-badge">MEJA ${activeTableForQr.name}</div>
            <div class="footer-notes">Sistem QR Order Didukung oleh InKasir</div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const statusConfig = {
    available: { color: 'success', label: 'KOSONG', bg: '#f0fdf4', border: '#86efac', text: '#166534' },
    occupied:  { color: 'warning', label: 'TERISI', bg: '#fff7ed', border: '#fdba74', text: '#9a3412' },
    reserved:  { color: 'processing', label: 'DIPESAN', bg: '#eff6ff', border: '#93c5fd', text: '#1e3a8a' },
  };

  const columns = [
    {
      title: 'Nomor / Nama Meja',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 42, height: 42, borderRadius: 10,
            background: statusConfig[record.status]?.bg || '#f9fafb',
            border: `2px solid ${statusConfig[record.status]?.border || '#e5e7eb'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 900,
            color: statusConfig[record.status]?.text || '#374151',
          }}>
            {text.length <= 3 ? text : text.charAt(0).toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>Meja {text}</div>
            <div style={{ fontSize: 11, color: '#9CA3AF' }}>ID #{record.id}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status) => {
        const cfg = statusConfig[status] || statusConfig.available;
        const icons = { available: <CheckCircleOutlined />, occupied: <StopOutlined />, reserved: <ClockCircleOutlined /> };
        return (
          <Tag
            icon={icons[status]}
            style={{
              fontSize: 12, padding: '4px 10px', borderRadius: 20, fontWeight: 700,
              background: cfg.bg, borderColor: cfg.border, color: cfg.text,
            }}
          >
            {cfg.label}
          </Tag>
        );
      },
    },
    {
      title: 'Ubah Status Cepat',
      key: 'quick_status',
      width: 230,
      render: (_, record) => {
        const isLoading = statusLoading[record.id];
        return (
          <Space size={4}>
            {record.status !== 'available' && (
              <Popconfirm
                title="Kosongkan meja ini?"
                description="Tamu sudah selesai & meninggalkan meja?"
                okText="Ya, Kosongkan"
                cancelText="Batal"
                okButtonProps={{ danger: false }}
                onConfirm={() => handleQuickStatus(record.id, 'available')}
              >
                <Button
                  size="small"
                  icon={<CheckCircleOutlined />}
                  loading={isLoading}
                  style={{ color: '#166534', borderColor: '#86efac', background: '#f0fdf4', fontWeight: 600 }}
                >
                  Kosongkan
                </Button>
              </Popconfirm>
            )}
            {record.status !== 'occupied' && (
              <Button
                size="small"
                icon={<StopOutlined />}
                loading={isLoading}
                onClick={() => handleQuickStatus(record.id, 'occupied')}
                style={{ color: '#9a3412', borderColor: '#fdba74', background: '#fff7ed', fontWeight: 600 }}
              >
                Isi Meja
              </Button>
            )}
            {record.status !== 'reserved' && (
              <Button
                size="small"
                icon={<ClockCircleOutlined />}
                loading={isLoading}
                onClick={() => handleQuickStatus(record.id, 'reserved')}
                style={{ color: '#1e3a8a', borderColor: '#93c5fd', background: '#eff6ff', fontWeight: 600 }}
              >
                Pesan
              </Button>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 160,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Lihat & Cetak QR Code">
            <Button 
              type="primary" 
              ghost
              size="small"
              icon={<QrcodeOutlined />} 
              onClick={() => showQrCode(record)}
            />
          </Tooltip>
          <Tooltip title="Edit Nama / Status">
            <Button 
              size="small"
              icon={<EditOutlined />} 
              onClick={() => handleOpenModal(record)}
            />
          </Tooltip>
          <Tooltip title="Hapus Meja">
            <Button 
              danger 
              size="small"
              icon={<DeleteOutlined />} 
              onClick={() => handleDelete(record.id)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const totalOccupied = tables.filter(t => t.status === 'occupied').length;
  const totalAvailable = tables.filter(t => t.status === 'available').length;
  const totalReserved = tables.filter(t => t.status === 'reserved').length;

  return (
    <div style={{ padding: '24px 0' }}>
      {/* Summary Stats Row */}
      <Row gutter={12} style={{ marginBottom: 16 }}>
        {[
          { label: 'Total Meja', value: tables.length, color: '#6366f1', bg: '#eef2ff', border: '#c7d2fe' },
          { label: 'Kosong', value: totalAvailable, color: '#166534', bg: '#f0fdf4', border: '#86efac', icon: <CheckCircleOutlined /> },
          { label: 'Terisi', value: totalOccupied, color: '#9a3412', bg: '#fff7ed', border: '#fdba74', icon: <StopOutlined /> },
          { label: 'Dipesan', value: totalReserved, color: '#1e3a8a', bg: '#eff6ff', border: '#93c5fd', icon: <ClockCircleOutlined /> },
        ].map((stat, i) => (
          <Col key={i} xs={12} sm={6}>
            <div style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: stat.bg,
              border: `1.5px solid ${stat.border}`,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ fontSize: 11, color: stat.color, fontWeight: 600, opacity: 0.8 }}>{stat.label}</div>
                <div style={{ fontSize: 28, fontWeight: 900, color: stat.color, lineHeight: 1.1 }}>{stat.value}</div>
              </div>
              {stat.icon && <div style={{ fontSize: 26, color: stat.color, opacity: 0.3 }}>{stat.icon}</div>}
            </div>
          </Col>
        ))}
      </Row>

      <Card 
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AppstoreOutlined style={{ fontSize: 20, color: '#10B981' }} />
            <span>Manajemen Meja & QR Self-Order</span>
          </div>
        }
        extra={
          <Space>
            <Tooltip title="Refresh data status meja">
              <Button
                icon={<ReloadOutlined />}
                onClick={() => fetchTables(currentPage, selectedBranch)}
                loading={loading}
              />
            </Tooltip>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={() => handleOpenModal(null)}
              disabled={!selectedBranch}
            >
              Tambah Meja Baru
            </Button>
          </Space>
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
          rowClassName={(record) => record.status === 'occupied' ? 'table-row-occupied' : ''}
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
            name="name"
            label="Nomor / Nama Meja"
            rules={[{ required: true, message: 'Masukkan nomor/nama meja' }]}
          >
            <Input placeholder="Contoh: 01, Meja VIP A, Terang Bulan 03" />
          </Form.Item>

          <Form.Item
            name="status"
            label="Status"
            rules={[{ required: true }]}
          >
            <Select options={[
              { label: '🟢 Kosong (Available)', value: 'available' },
              { label: '🟠 Terisi (Occupied)', value: 'occupied' },
              { label: '🔵 Dipesan (Reserved)', value: 'reserved' }
            ]} />
          </Form.Item>
        </Form>
      </Modal>

      {/* QR Code Presentation Modal */}
      <Modal
        title={`QR Order Meja ${activeTableForQr?.name || ''}`}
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
              Pelanggan dapat memindai QR ini menggunakan kamera ponsel untuk langsung diarahkan ke halaman menu dan memesan.
            </div>
            
            <div style={{ 
              border: '2px solid #E2E8F0', 
              borderRadius: 12, 
              padding: 20, 
              display: 'inline-block',
              backgroundColor: '#F8FAFC'
            }}>
              <img 
                src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`${window.location.origin}/order/${activeTableForQr.qrcode_token}`)}`} 
                alt="QR Code" 
                style={{ display: 'block', margin: '0 auto' }}
              />
              <div style={{ fontSize: 24, fontWeight: 'bold', marginTop: 15, color: '#10B981' }}>
                MEJA {activeTableForQr.name}
              </div>
            </div>

            <div style={{ marginTop: 15, wordBreak: 'break-all', fontSize: 11, color: '#9CA3AF' }}>
              Link: {window.location.origin}/order/{activeTableForQr.qrcode_token}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
