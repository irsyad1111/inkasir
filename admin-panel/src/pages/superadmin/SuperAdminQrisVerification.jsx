import React, { useState, useEffect } from 'react';
import { Table, Button, Space, Tag, Modal, Form, Input, Card, Image, Row, Col, message, Tabs, Descriptions, Select, Alert, Collapse, Timeline, Upload } from 'antd';
import { EyeOutlined, CheckCircleOutlined, CloseCircleOutlined, DollarOutlined, BookOutlined, QuestionCircleOutlined, WarningOutlined, UploadOutlined } from '@ant-design/icons';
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

  // Withdrawal States
  const [withdrawals, setWithdrawals] = useState([]);
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawPagination, setWithdrawPagination] = useState({ current: 1, pageSize: 15, total: 0 });
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [isRejectWithdrawModalOpen, setIsRejectWithdrawModalOpen] = useState(false);
  const [payForm] = Form.useForm();
  const [rejectWithdrawForm] = Form.useForm();

  // Audit & Reconciliation states
  const [reconcileForm] = Form.useForm();
  const [adjustForm] = Form.useForm();
  const [tenantsList, setTenantsList] = useState([]);

  const fetchTenantsList = async () => {
    try {
      const { data } = await axios.get('/super-admin/tenants');
      setTenantsList(data.data || data || []);
    } catch (e) {
      console.error('Failed to fetch tenants:', e);
    }
  };

  const handleReconcileSubmit = async (values) => {
    setActionLoading(true);
    try {
      const { data } = await axios.post('/super-admin/qris-withdrawals/reconcile', {
        transaction_code: values.transaction_code
      });
      message.success(data.message || 'Transaksi berhasil direkonsiliasi.');
      reconcileForm.resetFields();
      fetchTenantsList();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal merekonsiliasi transaksi.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAdjustBalanceSubmit = async (values) => {
    setActionLoading(true);
    try {
      const { data } = await axios.post('/super-admin/qris-withdrawals/adjust-balance', {
        tenant_id: values.tenant_id,
        amount: Number(values.amount),
        notes: values.notes
      });
      message.success(data.message || 'Saldo berhasil disesuaikan.');
      adjustForm.resetFields();
      fetchTenantsList();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyesuaikan saldo.');
    } finally {
      setActionLoading(false);
    }
  };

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

  const fetchWithdrawals = async (page = 1) => {
    setWithdrawLoading(true);
    try {
      const { data } = await axios.get('/super-admin/qris-withdrawals', {
        params: {
          page,
          per_page: withdrawPagination.pageSize
        }
      });
      setWithdrawals(data.data || []);
      setWithdrawPagination({
        current: data.current_page,
        pageSize: data.per_page,
        total: data.total
      });
    } catch (error) {
      message.error('Gagal memuat daftar penarikan QRIS.');
    } finally {
      setWithdrawLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests(1);
    fetchWithdrawals(1);
    fetchTenantsList();
  }, [filterStatus]);

  const handleApproveWithdrawal = async (values) => {
    if (!selectedWithdrawal) return;
    setActionLoading(true);
    try {
      const formData = new FormData();
      if (values.payment_receipt) {
        formData.append('payment_receipt', values.payment_receipt);
      }
      if (values.payment_receipt_file && values.payment_receipt_file[0]) {
        formData.append('payment_receipt_file', values.payment_receipt_file[0].originFileObj);
      }

      await axios.post(`/super-admin/qris-withdrawals/${selectedWithdrawal.id}/approve`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      message.success('Penarikan dana QRIS disetujui & berhasil dicairkan.');
      setIsPayModalOpen(false);
      payForm.resetFields();
      fetchWithdrawals(withdrawPagination.current);
      window.dispatchEvent(new Event('pending-count-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyetujui penarikan.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectWithdrawal = async (values) => {
    if (!selectedWithdrawal) return;
    setActionLoading(true);
    try {
      await axios.post(`/super-admin/qris-withdrawals/${selectedWithdrawal.id}/reject`, {
        rejection_reason: values.rejection_reason
      });
      message.success('Penarikan dana QRIS ditolak & saldo telah dikembalikan.');
      setIsRejectWithdrawModalOpen(false);
      rejectWithdrawForm.resetFields();
      fetchWithdrawals(withdrawPagination.current);
      window.dispatchEvent(new Event('pending-count-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menolak penarikan.');
    } finally {
      setActionLoading(false);
    }
  };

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
      window.dispatchEvent(new Event('pending-count-updated'));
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
      window.dispatchEvent(new Event('pending-count-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menolak permohonan.');
    } finally {
      setActionLoading(false);
    }
  };

  const withdrawColumns = [
    {
      title: 'Toko (Tenant)',
      dataIndex: ['tenant', 'name'],
      key: 'tenant_name',
      render: (text) => <strong>{text || 'Toko POS'}</strong>,
    },
    {
      title: 'Nominal',
      key: 'amount_breakdown',
      render: (_, record) => (
        <div>
          <div style={{ fontSize: 13 }}>Kotor: <strong>Rp {Number(record.amount).toLocaleString('id-ID')}</strong></div>
          <div style={{ fontSize: 11, color: '#ff4d4f' }}>Admin: -Rp {Number(record.admin_fee || 0).toLocaleString('id-ID')}</div>
          <div style={{ fontSize: 13, color: '#52c41a', fontWeight: 'bold' }}>Bersih: Rp {Number(record.net_amount || record.amount).toLocaleString('id-ID')}</div>
        </div>
      )
    },
    {
      title: 'Tujuan Transfer',
      key: 'bank_details',
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 600 }}>{record.bank_name}</div>
          <div>No. Rek: <span style={{ fontFamily: 'monospace' }}>{record.bank_account_number}</span></div>
          <div style={{ fontSize: 11, color: '#555' }}>a.n. {record.bank_account_name}</div>
        </div>
      )
    },
    {
      title: 'Tanggal Request',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (val) => new Date(val).toLocaleString('id-ID'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => {
        let color = 'gold';
        let text = 'PENDING';
        if (status === 'approved') { color = 'green'; text = 'SELESAI'; }
        if (status === 'processing') { color = 'blue'; text = 'DIPROSES'; }
        if (status === 'rejected') { color = 'red'; text = 'DITOLAK'; }

        const isFile = record.payment_receipt && (
          record.payment_receipt.includes('qris_withdrawals/') ||
          record.payment_receipt.toLowerCase().endsWith('.jpg') ||
          record.payment_receipt.toLowerCase().endsWith('.jpeg') ||
          record.payment_receipt.toLowerCase().endsWith('.png')
        );

        let receiptNode = null;
        if (record.payment_receipt) {
          if (isFile) {
            const baseUrl = axios.defaults.baseURL || window.location.origin;
            const apiOrigin = baseUrl.startsWith('http') ? new URL(baseUrl).origin : window.location.origin;
            const fullUrl = record.payment_receipt.startsWith('http') ? record.payment_receipt : `${apiOrigin}/storage/${record.payment_receipt}`;
            receiptNode = <a href={fullUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 600, textDecoration: 'underline', color: '#1890ff' }}>Lihat Bukti Transfer</a>;
          } else {
            receiptNode = <span style={{ fontSize: 11, color: '#333' }}>Ref: {record.payment_receipt}</span>;
          }
        }

        return (
          <Space direction="vertical" size={2}>
            <Tag color={color}>{text}</Tag>
            {record.rejection_reason && <span style={{ fontSize: 11, color: 'red' }}>Ket: {record.rejection_reason}</span>}
            {receiptNode}
          </Space>
        );
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => {
        if (record.status === 'pending') {
          return (
            <Space>
              <Button
                type="primary"
                size="small"
                icon={<DollarOutlined />}
                onClick={() => {
                  setSelectedWithdrawal(record);
                  setIsPayModalOpen(true);
                }}
                style={{ borderRadius: 6, background: '#52c41a', borderColor: '#52c41a' }}
              >
                Cairkan
              </Button>
              <Button
                danger
                size="small"
                icon={<CloseCircleOutlined />}
                onClick={() => {
                  setSelectedWithdrawal(record);
                  setIsRejectWithdrawModalOpen(true);
                }}
                style={{ borderRadius: 6 }}
              >
                Tolak
              </Button>
            </Space>
          );
        }
        return '-';
      }
    }
  ];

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
    <div style={{ padding: '24px' }}>
      <Tabs defaultActiveKey="1" size="large" items={[
        {
          key: '1',
          label: <strong style={{ fontSize: 15 }}>Verifikasi Pendaftaran QRIS</strong>,
          children: (
            <Card style={{ borderRadius: 16, marginTop: 12 }}>
              <div className="page-toolbar" style={{ marginBottom: 16 }}>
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

              <div className="table-scroll-x">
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
            </Card>
          )
        },
        {
          key: '2',
          label: <strong style={{ fontSize: 15 }}>Permohonan Tarik Saldo QRIS</strong>,
          children: (
            <Card style={{ borderRadius: 16, marginTop: 12 }}>
              <div style={{ marginBottom: 16 }}>
                <h2 style={{ margin: 0, fontWeight: 800 }}>Permohonan Pencairan Saldo QRIS</h2>
                <p style={{ color: '#888', margin: 0 }}>Kelola dan cairkan dana hasil pembayaran QRIS terpusat milik toko (tenant).</p>
              </div>

              <div className="table-scroll-x">
                <Table
                  dataSource={withdrawals}
                  columns={withdrawColumns}
                  rowKey="id"
                  loading={withdrawLoading}
                  pagination={{
                    ...withdrawPagination,
                    onChange: (page) => fetchWithdrawals(page)
                  }}
                />
              </div>
            </Card>
          )
        },
        {
          key: '3',
          label: <strong style={{ fontSize: 15 }}>Alat Rekonsiliasi & Saldo</strong>,
          children: (
            <Row gutter={24} style={{ marginTop: 12 }}>
              <Col span={12}>
                <Card title="Rekonsiliasi Transaksi QRIS Terpusat" style={{ borderRadius: 16 }}>
                  <Alert
                    message="Panduan Rekonsiliasi"
                    description="Gunakan fitur ini apabila merchant melaporkan transaksi QRIS Terpusat sukses tapi berstatus pending di kasir. Sistem akan memvalidasi status awal dan menambahkan nominal pembayaran ke saldo QRIS toko secara otomatis."
                    type="info"
                    showIcon
                    style={{ marginBottom: 16, borderRadius: 8 }}
                  />
                  <Form layout="vertical" onFinish={handleReconcileSubmit} form={reconcileForm}>
                    <Form.Item
                      name="transaction_code"
                      label="Kode Transaksi"
                      rules={[{ required: true, message: 'Harap masukkan kode transaksi!' }]}
                    >
                      <Input placeholder="Contoh: TR-20260707-0001" style={{ borderRadius: 8 }} />
                    </Form.Item>
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={actionLoading}
                      block
                      style={{ height: 40, borderRadius: 8, background: '#FF750F', border: 'none', fontWeight: 700 }}
                    >
                      Proses Rekonsiliasi Transaksi
                    </Button>
                  </Form>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="Penyesuaian Saldo QRIS Merchant (Manual)" style={{ borderRadius: 16 }}>
                  <Alert
                    message="Perhatian"
                    description="Setiap penyesuaian saldo manual akan memodifikasi saldo QRIS merchant secara instan. Pastikan Anda telah melakukan audit/verifikasi mutasi bank Super Admin sebelum memproses."
                    type="warning"
                    showIcon
                    style={{ marginBottom: 16, borderRadius: 8 }}
                  />
                  <Form layout="vertical" onFinish={handleAdjustBalanceSubmit} form={adjustForm}>
                    <Form.Item
                      name="tenant_id"
                      label="Pilih Merchant / Toko"
                      rules={[{ required: true, message: 'Harap pilih toko!' }]}
                    >
                      <Select
                        showSearch
                        placeholder="Cari & pilih toko..."
                        optionFilterProp="children"
                        style={{ width: '100%' }}
                        filterOption={(input, option) =>
                          (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                        }
                        options={(tenantsList || []).map(t => ({
                          value: t.id,
                          label: `${t.name} (Saldo: Rp ${Number(t.qris_balance || 0).toLocaleString('id-ID')})`
                        }))}
                      />
                    </Form.Item>
                    <Form.Item
                      name="amount"
                      label="Nominal Penyesuaian (Rp)"
                      extra="Gunakan nilai negatif (-) untuk memotong saldo, atau positif untuk menambah."
                      rules={[{ required: true, message: 'Harap masukkan nominal!' }]}
                    >
                      <Input placeholder="Contoh: 50000 atau -25000" type="number" style={{ borderRadius: 8 }} />
                    </Form.Item>
                    <Form.Item
                      name="notes"
                      label="Catatan / Alasan Penyesuaian"
                      rules={[{ required: true, message: 'Harap isi alasan penyesuaian!' }]}
                    >
                      <Input.TextArea rows={2} placeholder="Keterangan audit penyesuaian..." style={{ borderRadius: 8 }} />
                    </Form.Item>
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={actionLoading}
                      block
                      style={{ height: 40, borderRadius: 8, background: '#52c41a', border: 'none', fontWeight: 700 }}
                    >
                      Sesuaikan Saldo QRIS Toko
                    </Button>
                  </Form>
                </Card>
              </Col>
            </Row>
          )
        },
        {
          key: '4',
          label: <strong style={{ fontSize: 15 }}><BookOutlined /> SOP Penanganan Komplain & Error</strong>,
          children: (
            <div style={{ marginTop: 12 }}>
              <Row gutter={24}>
                <Col span={24}>
                  <Card title={<span style={{ fontWeight: 800, fontSize: 16 }}><WarningOutlined style={{ color: '#faad14' }} /> Standard Operating Procedure (SOP) Penanganan Gangguan QRIS Terpusat</span>} style={{ borderRadius: 16, marginBottom: 24 }}>
                    <p style={{ color: '#64748b', margin: 0 }}>Halaman ini digunakan oleh tim Superadmin dan Support InKasir sebagai panduan resmi penanganan keluhan kasir toko / pelanggan mengenai transaksi QRIS Terpusat.</p>
                  </Card>
                </Col>
              </Row>

              <Row gutter={24}>
                <Col span={12}>
                  <Card title="1. Kasus: Pembeli Sudah Bayar tapi Kasir Tetap Pending" style={{ borderRadius: 16, height: '100%' }}>
                    <Timeline
                      items={[
                        {
                          color: 'blue',
                          children: (
                            <div>
                              <strong>Minta Bukti Pembayaran Resmi</strong>
                              <p style={{ fontSize: 13, color: '#64748b' }}>Minta struk sukses transfer dari m-Banking / dompet digital pembeli yang menunjukkan nominal dan nomor referensi transaksi.</p>
                            </div>
                          )
                        },
                        {
                          color: 'blue',
                          children: (
                            <div>
                              <strong>Verifikasi di Dashboard Gateway</strong>
                              <p style={{ fontSize: 13, color: '#64748b' }}>Cari nominal transaksi atau nomor referensi tersebut di dashboard Tripay / Duitku Superadmin untuk memastikan uang benar-benar masuk.</p>
                            </div>
                          )
                        },
                        {
                          color: 'green',
                          children: (
                            <div>
                              <strong>Gunakan Alat Rekonsiliasi (Tab 3)</strong>
                              <p style={{ fontSize: 13, color: '#64748b' }}>Jika uang valid masuk, input Kode Transaksi pada alat rekonsiliasi. Status otomatis berubah menjadi Lunas (Completed) dan saldo merchant akan bertambah.</p>
                            </div>
                          )
                        }
                      ]}
                    />
                  </Card>
                </Col>

                <Col span={12}>
                  <Card title="2. Kasus: Muncul Alert 'Gagal Cek Status Pembayaran QRIS'" style={{ borderRadius: 16, height: '100%' }}>
                    <Collapse
                      defaultActiveKey={['1', '2']}
                      ghost
                      items={[
                        {
                          key: '1',
                          label: <strong>Kenapa Error Ini Terjadi?</strong>,
                          children: (
                            <p style={{ fontSize: 13, color: '#64748b', lineHeight: '20px' }}>
                              Error ini muncul saat kasir menekan tombol "Cek Status Pembayaran", namun server API Tripay/Duitku sedang mengalami keterlambatan respon atau request timed-out. Hal ini di luar kendali server InKasir.
                            </p>
                          )
                        },
                        {
                          key: '2',
                          label: <strong>Solusi / Tindakan Kasir</strong>,
                          children: (
                            <ul style={{ fontSize: 13, color: '#64748b', paddingLeft: 16, lineHeight: '20px' }}>
                              <li>Minta kasir untuk menekan kembali tombol "Cek Status" setelah jeda 10-15 detik.</li>
                              <li>Jika pembeli terburu-buru, kasir dapat membiarkan pesanan berstatus pending dan menutup modal. Transaksi akan terupdate secara otomatis saat callback gateway masuk ke sistem.</li>
                              <li>Jika callback tidak kunjung masuk, Superadmin dapat melakukan rekonsiliasi manual (seperti pada poin 1).</li>
                            </ul>
                          )
                        }
                      ]}
                    />
                  </Card>
                </Col>
              </Row>

              <Row gutter={24} style={{ marginTop: 24 }}>
                <Col span={24}>
                  <Card title="3. Panduan Cepat Penanganan Masalah Teknis Lainnya" style={{ borderRadius: 16 }}>
                    <Collapse
                      accordion
                      items={[
                        {
                          key: '1',
                          label: <strong>Saldo Toko Bertambah Ganda (Double-Crediting)</strong>,
                          children: (
                            <p style={{ fontSize: 13, color: '#64748b', lineHeight: '20px' }}>
                              <strong>Penyebab:</strong> Terjadi balapan request (race-condition) atau pengulangan manual yang lolos validasi.<br />
                              <strong>Solusi:</strong> Masuk ke <strong>Alat Rekonsiliasi & Saldo &rarr; Penyesuaian Saldo Merchant (Manual)</strong>. Kurangi saldo merchant dengan nominal ganda tersebut menggunakan tanda minus (-) dan beri catatan audit yang jelas.
                            </p>
                          )
                        },
                        {
                          key: '2',
                          label: <strong>Pembeli Membayar Nominal yang Salah (Kurang / Lebih)</strong>,
                          children: (
                            <p style={{ fontSize: 13, color: '#64748b', lineHeight: '20px' }}>
                              <strong>Penyebab:</strong> Pembeli salah memasukkan nominal pada QRIS Open Payment atau ada potongan tidak terduga.<br />
                              <strong>Solusi:</strong> Selesaikan transaksi secara manual menggunakan Alat Rekonsiliasi, lalu gunakan fitur Penyesuaian Saldo Manual untuk menambah/mengurangi selisih dana yang terkirim agar pembukuan merchant tetap akurat.
                            </p>
                          )
                        }
                      ]}
                    />
                  </Card>
                </Col>
              </Row>
            </div>
          )
        },
        {
          key: '5',
          label: <strong style={{ fontSize: 15 }}><BookOutlined /> Alur & Keterangan QRIS Terpusat (TriPay)</strong>,
          children: (
            <div style={{ marginTop: 12 }}>
              <Card style={{ borderRadius: 16, marginBottom: 24, border: '1px solid #FFE7D9', background: '#FFFDFB' }}>
                <Row align="middle" justify="space-between">
                  <Col span={18}>
                    <Space size={12} align="start">
                      <div style={{ background: '#FFF0E6', padding: 12, borderRadius: 12 }}>
                        <DollarOutlined style={{ fontSize: 28, color: '#FF750F' }} />
                      </div>
                      <div>
                        <h2 style={{ margin: 0, fontWeight: 900, color: '#2A1C15' }}>Skema Alur Kerja QRIS Terpusat Full TriPay</h2>
                        <p style={{ color: '#8A7A71', margin: '4px 0 0 0', fontSize: 13, lineHeight: '20px' }}>
                          Sistem ini memungkinkan seluruh toko/tenant menerima pembayaran QRIS tanpa memerlukan akun gateway masing-masing. Seluruh dana ditampung pada akun TriPay SuperAdmin dan dicatat ke dalam Saldo Internal (<em>Ledger Wallet</em>) toko secara otomatis.
                        </p>
                      </div>
                    </Space>
                  </Col>
                  <Col span={6} style={{ textAlign: 'right' }}>
                    <Tag color="orange" style={{ padding: '6px 14px', fontSize: 13, fontWeight: 800, borderRadius: 8 }}>
                      POWERED BY TRIPAY
                    </Tag>
                  </Col>
                </Row>
              </Card>

              {/* Step-by-Step Flow Cards */}
              <Row gutter={[16, 16]}>
                <Col span={8}>
                  <Card 
                    title={<span style={{ fontWeight: 800, color: '#1890ff' }}>1. Pendaftaran & Verifikasi</span>}
                    style={{ borderRadius: 16, height: '100%', border: '1px solid #e6f7ff' }}
                  >
                    <Timeline
                      items={[
                        { color: 'blue', children: <span>Toko mengajukan pendaftaran QRIS Terpusat dengan upload KTP & Foto Toko.</span> },
                        { color: 'blue', children: <span>SuperAdmin meninjau berkas pada Tab 1 (Verifikasi).</span> },
                        { color: 'green', children: <span>Jika disetujui, fitur QRIS Terpusat aktif untuk toko tersebut.</span> },
                      ]}
                    />
                  </Card>
                </Col>

                <Col span={8}>
                  <Card 
                    title={<span style={{ fontWeight: 800, color: '#fa8c16' }}>2. Pembayaran Kasir / QR Order</span>}
                    style={{ borderRadius: 16, height: '100%', border: '1px solid #ffe7ba' }}
                  >
                    <Timeline
                      items={[
                        { color: 'orange', children: <span>Kasir/Pelanggan memilih metode pembayaran <strong>QRIS Terpusat</strong>.</span> },
                        { color: 'orange', children: <span>Backend menerbitkan Dynamic QR Code dari API TriPay SuperAdmin.</span> },
                        { color: 'green', children: <span>Pelanggan melakukan scan & bayar via e-Wallet atau M-Banking.</span> },
                      ]}
                    />
                  </Card>
                </Col>

                <Col span={8}>
                  <Card 
                    title={<span style={{ fontWeight: 800, color: '#52c41a' }}>3. Webhook & Auto Saldo</span>}
                    style={{ borderRadius: 16, height: '100%', border: '1px solid #d9f7be' }}
                  >
                    <Timeline
                      items={[
                        { color: 'green', children: <span>TriPay mengirim Webhook Callback <strong>PAID</strong> ke server.</span> },
                        { color: 'green', children: <span>Sistem memverifikasi HMAC Signature private key SuperAdmin.</span> },
                        { color: 'green', children: <span>Status transaksi jadi <strong>Completed</strong> & <strong>Saldo QRIS Toko bertambah</strong>.</span> },
                      ]}
                    />
                  </Card>
                </Col>
              </Row>

              <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
                <Col span={12}>
                  <Card 
                    title={<span style={{ fontWeight: 800, color: '#722ed1' }}>4. Pengajuan Penarikan Saldo (Withdrawal)</span>}
                    style={{ borderRadius: 16, height: '100%', border: '1px solid #efdbff' }}
                  >
                    <ul style={{ paddingLeft: 18, color: '#595959', fontSize: 13, lineHeight: '22px' }}>
                      <li>Owner toko dapat melihat akumulasi Saldo QRIS di Admin Panel / Mobile Owner.</li>
                      <li>Owner mengisi form penarikan dana ke rekening bank toko.</li>
                      <li>Memerlukan verifikasi <strong>OTP Email</strong> & validasi nomor rekening otomatis.</li>
                      <li>Pengajuan dana masuk ke Tab 2 (Permohonan Tarik Saldo QRIS) SuperAdmin.</li>
                    </ul>
                  </Card>
                </Col>

                <Col span={12}>
                  <Card 
                    title={<span style={{ fontWeight: 800, color: '#eb2f96' }}>5. Pencairan Dana oleh SuperAdmin</span>}
                    style={{ borderRadius: 16, height: '100%', border: '1px solid #ffd6e7' }}
                  >
                    <ul style={{ paddingLeft: 18, color: '#595959', fontSize: 13, lineHeight: '22px' }}>
                      <li>SuperAdmin me-transfer dana bersih ke rekening bank toko yang tertera.</li>
                      <li>SuperAdmin menekan tombol <strong>Cairkan</strong> dan melampirkan bukti transfer.</li>
                      <li>Sistem otomatis mengirim <strong>Pesan WA, Email (beserta lampiran bukti transfer), dan FCM Push Notification</strong> ke owner toko.</li>
                      <li>Jika ditolak, saldo otomatis dikembalikan utuh ke toko.</li>
                    </ul>
                  </Card>
                </Col>
              </Row>
            </div>
          )
        }
      ]} />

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

      {/* MODAL INPUT BUKTI TRANSFER UNTUK PENCAIRAN SALDO */}
      <Modal
        title="Konfirmasi Pencairan Saldo QRIS"
        open={isPayModalOpen}
        onCancel={() => setIsPayModalOpen(false)}
        footer={null}
        width={400}
      >
        <Form form={payForm} layout="vertical" onFinish={handleApproveWithdrawal}>
          <Alert
            message="Petunjuk Transfer"
            description="Silakan transfer dana sesuai nominal pengajuan penarikan ke rekening tujuan di bawah secara manual terlebih dahulu. Masukkan catatan atau referensi transfer untuk pembukuan merchant."
            type="warning"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />

          {selectedWithdrawal && (
            <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Nama Toko">{selectedWithdrawal.tenant?.name}</Descriptions.Item>
              <Descriptions.Item label="Nominal Tarik Kotor"><strong>Rp {Number(selectedWithdrawal.amount).toLocaleString('id-ID')}</strong></Descriptions.Item>
              <Descriptions.Item label="Biaya Admin"><span style={{ color: '#ef4444' }}>Rp {Number(selectedWithdrawal.admin_fee || 0).toLocaleString('id-ID')}</span></Descriptions.Item>
              <Descriptions.Item label="Uang Bersih Diterima"><strong style={{ color: '#52c41a' }}>Rp {Number(selectedWithdrawal.net_amount || selectedWithdrawal.amount).toLocaleString('id-ID')}</strong></Descriptions.Item>
              <Descriptions.Item label="Bank">{selectedWithdrawal.bank_name}</Descriptions.Item>
              <Descriptions.Item label="No. Rekening">{selectedWithdrawal.bank_account_number}</Descriptions.Item>
              <Descriptions.Item label="Nama Pemilik">{selectedWithdrawal.bank_account_name}</Descriptions.Item>
            </Descriptions>
          )}

          <Form.Item
            name="payment_receipt"
            label="Keterangan / Nomor Referensi Transfer"
            rules={[{ required: false }]}
          >
            <Input placeholder="Contoh: Ref BCA 123456 atau Lunas Transfer" style={{ borderRadius: 8 }} />
          </Form.Item>

          <Form.Item
            name="payment_receipt_file"
            label="Upload Foto Bukti Transfer (Opsional)"
            valuePropName="fileList"
            getValueFromEvent={(e) => {
              if (Array.isArray(e)) return e;
              return e && e.fileList;
            }}
          >
            <Upload beforeUpload={() => false} maxCount={1} listType="picture">
              <Button icon={<UploadOutlined />} style={{ borderRadius: 8 }}>Pilih File</Button>
            </Upload>
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setIsPayModalOpen(false)} style={{ borderRadius: 6 }}>Batal</Button>
              <Button type="primary" htmlType="submit" loading={actionLoading} style={{ borderRadius: 6, background: '#52c41a', borderColor: '#52c41a' }}>
                Konfirmasi Transfer Selesai
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* MODAL INPUT PENOLAKAN PENARIKAN DANA */}
      <Modal
        title="Tolak Penarikan Saldo QRIS"
        open={isRejectWithdrawModalOpen}
        onCancel={() => setIsRejectWithdrawModalOpen(false)}
        footer={null}
        width={400}
      >
        <Form form={rejectWithdrawForm} layout="vertical" onFinish={handleRejectWithdrawal}>
          <Form.Item
            name="rejection_reason"
            label="Alasan Penolakan Penarikan Dana"
            rules={[{ required: true, message: 'Harap masukkan alasan penolakan!' }]}
          >
            <Input.TextArea rows={3} placeholder="Contoh: Nomor rekening tidak valid atau salah nama pemilik..." style={{ borderRadius: 8 }} />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setIsRejectWithdrawModalOpen(false)} style={{ borderRadius: 6 }}>Batal</Button>
              <Button type="primary" danger htmlType="submit" loading={actionLoading} style={{ borderRadius: 6 }}>
                Tolak Penarikan
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
