import React, { useState, useEffect } from 'react';
import { Table, Button, Space, Tag, Modal, Form, Input, Card, Image, Row, Col, message } from 'antd';
import { EyeOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function SuperAdminQrisVerification() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });
  const [filterStatus, setFilterStatus] = useState('');
  
  const [selectedReq, setSelectedReq] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectForm] = Form.useForm();
  const [actionLoading, setActionLoading] = useState(false);

  const fetchRequests = async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/qris-verification', {
        params: {
          page,
          per_page: pagination.pageSize,
          status: filterStatus || undefined
        }
      });
      setRequests(data.data || []);
      setPagination({
        current: data.current_page,
        pageSize: data.per_page,
        total: data.total
      });
    } catch (error) {
      message.error('Gagal memuat daftar verifikasi QRIS.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(1);
  }, [filterStatus]);

  const handleOpenDetail = (record) => {
    setSelectedReq(record);
    setIsModalOpen(true);
  };

  const handleApprove = async () => {
    if (!selectedReq) return;
    setActionLoading(true);
    try {
      const { data } = await axios.post(`/super-admin/qris-verification/${selectedReq.id}/approve`);
      message.success(data.message || 'Permohonan QRIS disetujui.');
      setIsModalOpen(false);
      fetchRequests(pagination.current);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyetujui permohonan.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectSubmit = async (values) => {
    if (!selectedReq) return;
    setActionLoading(true);
    try {
      const { data } = await axios.post(`/super-admin/qris-verification/${selectedReq.id}/reject`, {
        rejection_reason: values.rejection_reason
      });
      message.success(data.message || 'Permohonan QRIS ditolak.');
      setIsRejectModalOpen(false);
      setIsModalOpen(false);
      rejectForm.resetFields();
      fetchRequests(pagination.current);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menolak permohonan.');
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      title: 'Toko (Tenant)',
      dataIndex: ['tenant', 'name'],
      key: 'tenant_name',
      render: (text) => <strong>{text || 'Toko POS'}</strong>,
    },
    {
      title: 'Nama Pemilik',
      dataIndex: 'owner_name',
      key: 'owner_name',
    },
    {
      title: 'NIK KTP',
      dataIndex: 'ktp_number',
      key: 'ktp_number',
    },
    {
      title: 'Tanggal Kirim',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (val) => new Date(val).toLocaleString('id-ID'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'gold';
        let text = 'Menunggu';
        if (status === 'approved') {
          color = 'green';
          text = 'Disetujui';
        } else if (status === 'rejected') {
          color = 'red';
          text = 'Ditolak';
        }
        return <Tag color={color}>{text.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Button 
          type="primary" 
          size="small" 
          icon={<EyeOutlined />} 
          onClick={() => handleOpenDetail(record)}
          style={{ borderRadius: 6 }}
        >
          Tinjau Berkas
        </Button>
      )
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div className="page-toolbar">
        <div>
          <h2 style={{ margin: 0, fontWeight: 800 }}>Daftar Antrean Verifikasi QRIS</h2>
          <p style={{ color: '#888', margin: 0 }}>Tinjau dan verifikasi dokumen pengajuan QRIS Terpusat merchant (tenant).</p>
        </div>
        <Space>
          <Tag 
            color={filterStatus === '' ? 'blue' : 'default'} 
            style={{ cursor: 'pointer', padding: '4px 12px', fontSize: 13 }}
            onClick={() => setFilterStatus('')}
          >
            SEMUA
          </Tag>
          <Tag 
            color={filterStatus === 'pending' ? 'blue' : 'default'} 
            style={{ cursor: 'pointer', padding: '4px 12px', fontSize: 13 }}
            onClick={() => setFilterStatus('pending')}
          >
            PENDING
          </Tag>
          <Tag 
            color={filterStatus === 'approved' ? 'blue' : 'default'} 
            style={{ cursor: 'pointer', padding: '4px 12px', fontSize: 13 }}
            onClick={() => setFilterStatus('approved')}
          >
            DISETUJUI
          </Tag>
          <Tag 
            color={filterStatus === 'rejected' ? 'blue' : 'default'} 
            style={{ cursor: 'pointer', padding: '4px 12px', fontSize: 13 }}
            onClick={() => setFilterStatus('rejected')}
          >
            DITOLAK
          </Tag>
        </Space>
      </div>

      <div className="table-scroll-x" style={{ marginTop: 16 }}>
        <Table
          dataSource={requests}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            onChange: (page) => fetchRequests(page)
          }}
        />
      </div>

      {/* MODAL TINJAU BERKAS */}
      <Modal
        title={<strong>Tinjau Dokumen Registrasi QRIS</strong>}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        width={700}
        footer={
          selectedReq?.status === 'pending' ? [
            <Button 
              key="reject" 
              danger 
              icon={<CloseCircleOutlined />} 
              onClick={() => setIsRejectModalOpen(true)}
              style={{ borderRadius: 6 }}
            >
              Tolak Berkas
            </Button>,
            <Button 
              key="approve" 
              type="primary" 
              icon={<CheckCircleOutlined />} 
              loading={actionLoading}
              onClick={handleApprove}
              style={{ borderRadius: 6, background: '#52c41a', borderColor: '#52c41a' }}
            >
              Setujui & Aktifkan
            </Button>
          ] : [
            <Button key="close" onClick={() => setIsModalOpen(false)} style={{ borderRadius: 6 }}>Tutup</Button>
          ]
        }
      >
        {selectedReq && (
          <div style={{ padding: '12px 0' }}>
            <Card type="inner" title="Informasi Identitas Pemilik & Usaha" style={{ marginBottom: 16, borderRadius: 10 }}>
              <Row gutter={[16, 16]}>
                <Col span={12}>
                  <div style={{ color: '#8c8c8c', fontSize: 12 }}>Nama Lengkap Sesuai KTP</div>
                  <strong style={{ fontSize: 14 }}>{selectedReq.owner_name}</strong>
                </Col>
                <Col span={12}>
                  <div style={{ color: '#8c8c8c', fontSize: 12 }}>Nomor NIK KTP</div>
                  <strong style={{ fontSize: 14 }}>{selectedReq.ktp_number}</strong>
                </Col>
                <Col span={24}>
                  <div style={{ color: '#8c8c8c', fontSize: 12 }}>Lokasi / Alamat Usaha</div>
                  <div style={{ fontSize: 13, marginTop: 4, lineHeight: 1.5 }}>{selectedReq.business_location}</div>
                </Col>
                {selectedReq.status === 'rejected' && (
                  <Col span={24}>
                    <div style={{ color: '#ff4d4f', fontSize: 12 }}>Alasan Penolakan</div>
                    <Alert message={selectedReq.rejection_reason} type="error" showIcon style={{ marginTop: 4, borderRadius: 6 }} />
                  </Col>
                )}
              </Row>
            </Card>

            <Card type="inner" title="Bukti Berkas Lampiran Gambar" style={{ borderRadius: 10 }}>
              <Row gutter={16}>
                <Col span={12} style={{ textAlign: 'center' }}>
                  <div style={{ marginBottom: 8, fontWeight: 600 }}>Foto E-KTP</div>
                  <Image
                    src={selectedReq.ktp_image_url}
                    alt="KTP"
                    style={{ maxHeight: 200, maxWidth: '100%', objectFit: 'contain', borderRadius: 8, border: '1px solid #f0f0f0' }}
                    fallback="https://placehold.co/400x300?text=Gambar+KTP"
                  />
                </Col>
                <Col span={12} style={{ textAlign: 'center' }}>
                  <div style={{ marginBottom: 8, fontWeight: 600 }}>Foto Lokasi Usaha</div>
                  {selectedReq.business_image_url ? (
                    <Image
                      src={selectedReq.business_image_url}
                      alt="Usaha"
                      style={{ maxHeight: 200, maxWidth: '100%', objectFit: 'contain', borderRadius: 8, border: '1px solid #f0f0f0' }}
                      fallback="https://placehold.co/400x300?text=Gambar+Toko"
                    />
                  ) : (
                    <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5', borderRadius: 8, color: '#8c8c8c' }}>
                      Tidak ada foto usaha
                    </div>
                  )}
                </Col>
              </Row>
            </Card>
          </div>
        )}
      </Modal>

      {/* MODAL INPUT ALASAN PENOLAKAN */}
      <Modal
        title="Alasan Penolakan Berkas"
        open={isRejectModalOpen}
        onCancel={() => setIsRejectModalOpen(false)}
        footer={null}
        width={400}
      >
        <Form form={rejectForm} layout="vertical" onFinish={handleRejectSubmit}>
          <Form.Item
            name="rejection_reason"
            label="Alasan Penolakan Pengajuan"
            rules={[{ required: true, message: 'Harap masukkan alasan penolakan!' }]}
          >
            <Input.TextArea rows={3} placeholder="Contoh: Foto KTP buram atau tidak terbaca..." style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setIsRejectModalOpen(false)} style={{ borderRadius: 6 }}>Batal</Button>
              <Button type="primary" danger htmlType="submit" loading={actionLoading} style={{ borderRadius: 6 }}>
                Kirim Penolakan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
