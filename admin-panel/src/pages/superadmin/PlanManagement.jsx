import React, { useState, useEffect } from 'react';
import { Table, Button, Space, Tag, Modal, Form, Input, InputNumber, Switch, Card, Row, Col, message } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function PlanManagement() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [form] = Form.useForm();

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/subscriptions/plans');
      setPlans(data);
    } catch (error) {
      message.error('Gagal mengambil data paket');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleOpenModal = (plan = null) => {
    setEditingPlan(plan);
    if (plan) {
      form.setFieldsValue({
        ...plan,
        has_ppob: !!plan.has_ppob,
        has_member: !!plan.has_member,
        has_employee: !!plan.has_employee,
        has_attendance: !!plan.has_attendance,
        has_multi_branch: !!plan.has_multi_branch,
        has_custom_layout: !!plan.has_custom_layout,
        has_wa_notification: !!plan.has_wa_notification,
        has_fnb_features: !!plan.has_fnb_features,
        has_ai_analyst: !!plan.has_ai_analyst,
        has_ai_product_scan: !!plan.has_ai_product_scan,
        max_ai_scan_monthly: plan.max_ai_scan_monthly ?? 0,
        has_shared_qris: !!plan.has_shared_qris,
        has_cash_reconciliation: !!plan.has_cash_reconciliation,
        has_report_sales: !!plan.has_report_sales,
        has_report_po: !!plan.has_report_po,
        has_report_loyalty: !!plan.has_report_loyalty,
        has_report_finance: !!plan.has_report_finance,
        has_manual_transaction: !!plan.has_manual_transaction,
        has_kasbon: !!plan.has_kasbon,
        has_personal_finance: !!plan.has_personal_finance,
        has_product_bundling: !!plan.has_product_bundling,
        has_wa_watermark: !!plan.has_wa_watermark,
        is_active: !!plan.is_active,
        has_trial: !!plan.has_trial,
        trial_days: plan.trial_days || 14,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        price_monthly: 0,
        price_yearly: 0,
        max_branches: 1,
        max_users: 5,
        max_products: 100,
        max_transactions_monthly: 0,
        max_report_history_days: 0,
        max_wa_daily_limit: 0,
        has_wa_watermark: false,
        has_ppob: true,
        has_member: true,
        has_employee: true,
        has_attendance: true,
        has_multi_branch: false,
        has_custom_layout: false,
        has_wa_notification: false,
        has_fnb_features: false,
        has_ai_analyst: false,
        has_ai_product_scan: false,
        max_ai_scan_monthly: 0,
        has_shared_qris: false,
        has_cash_reconciliation: true,
        has_report_sales: true,
        has_report_po: true,
        has_report_loyalty: true,
        has_report_finance: true,
        has_manual_transaction: true,
        has_kasbon: true,
        has_personal_finance: false,
        has_product_bundling: false,
        is_active: true,
        sort_order: 1,
        has_trial: false,
        trial_days: 14,
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      const payload = { ...values };
      if (editingPlan) {
        await axios.put(`/super-admin/subscriptions/plans/${editingPlan.id}`, payload);
        message.success('Paket berhasil diperbarui');
      } else {
        await axios.post('/super-admin/subscriptions/plans', payload);
        message.success('Paket baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchPlans();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan paket');
    }
  };

  const handleDelete = (plan) => {
    Modal.confirm({
      title: `Hapus Paket: ${plan.name}?`,
      content: 'Paket yang sudah dihapus tidak dapat dipulihkan. Aksi ini akan gagal jika paket masih digunakan oleh tenant aktif.',
      okText: 'Hapus',
      okType: 'danger',
      onOk: async () => {
        try {
          await axios.delete(`/super-admin/subscriptions/plans/${plan.id}`);
          message.success('Paket berhasil dihapus');
          fetchPlans();
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menghapus paket');
        }
      }
    });
  };

  const columns = [
    {
      title: 'Nama Paket',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Harga Bulanan',
      dataIndex: 'price_monthly',
      key: 'price_monthly',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`,
    },
    {
      title: 'Harga Tahunan',
      dataIndex: 'price_yearly',
      key: 'price_yearly',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`,
    },
    {
      title: 'Limitasi',
      key: 'limits',
      render: (_, record) => (
        <Space direction="vertical" size={0} style={{ fontSize: 12 }}>
          <span>🏢 Max Cabang: {record.max_branches}</span>
          <span>👥 Max Staff: {record.max_users}</span>
          <span>📦 Max Produk: {record.max_products}</span>
        </Space>
      ),
    },
    {
      title: 'Fitur Tambahan',
      key: 'features',
      render: (_, record) => (
        <Space wrap>
          {record.has_ppob && <Tag color="blue">PPOB (Pulsa/PLN)</Tag>}
          {record.has_member && <Tag color="cyan">Member & Loyalty</Tag>}
          {record.has_employee && <Tag color="purple">Karyawan</Tag>}
          {record.has_attendance && <Tag color="pink">Absensi</Tag>}
          {record.has_multi_branch && <Tag color="orange">Multi Branch</Tag>}
          {record.has_custom_layout && <Tag color="magenta">Tampilan Kasir</Tag>}
          {record.has_fnb_features && <Tag color="volcano">FnB Resto</Tag>}
          {record.has_ai_analyst && <Tag color="geekblue">Analisis AI (Laporan)</Tag>}
          {record.has_ai_product_scan && (
            <Tag color="purple">
              AI Deteksi Produk {record.max_ai_scan_monthly === -1 ? '(∞)' : record.max_ai_scan_monthly > 0 ? `(${record.max_ai_scan_monthly}/bln)` : '(0)'}
            </Tag>
          )}
          {record.has_shared_qris && <Tag color="green">QRIS Terpusat</Tag>}
          {record.has_cash_reconciliation && <Tag color="gold">Kas/Rekonsiliasi</Tag>}
          {record.has_manual_transaction && <Tag color="red">Transaksi Manual</Tag>}
          {record.has_kasbon && <Tag color="purple">Kasbon</Tag>}
          {record.has_personal_finance && <Tag color="cyan">Keuangan Pribadi</Tag>}
          {record.has_product_bundling && <Tag color="purple">Bundling Produk</Tag>}
        </Space>
      ),
    },
    {
      title: 'Masa Trial',
      key: 'trial',
      render: (_, record) => (
        record.has_trial ? (
          <Tag color="cyan">🎁 Aktif ({record.trial_days} Hari)</Tag>
        ) : (
          <Tag color="default">Tidak Ada</Tag>
        )
      )
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => <Tag color={active ? 'green' : 'default'}>{active ? 'Aktif' : 'Nonaktif'}</Tag>,
    },
    {
      title: 'Urutan',
      dataIndex: 'sort_order',
      key: 'sort_order',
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
          <h2 style={{ margin: 0 }}>Daftar Paket Langganan</h2>
          <p style={{ color: '#888', margin: 0 }}>Atur opsi harga langganan bulanan/tahunan dan limitasi kuota per paket.</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal(null)}>
          Tambah Paket Baru
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table
        columns={columns}
        dataSource={plans}
        rowKey="id"
        loading={loading}
        scroll={{ x: 600 }}
        pagination={false}
      />
    </div>

      <Modal
        title={editingPlan ? "Edit Paket Langganan" : "Tambah Paket Langganan Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={750}
        style={{ top: 30 }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label="Nama Paket" rules={[{ required: true, message: 'Wajib diisi!' }]}>
                <Input placeholder="Contoh: Paket Premium Enterprise" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="sort_order" label="Urutan Tampilan" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={1} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="price_monthly" label="Harga Bulanan (Rp)" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} min={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="price_yearly" label="Harga Tahunan (Rp)" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} min={0} />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ background: '#fafafa', padding: '16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #f0f0f0' }}>
            <div style={{ fontWeight: 600, marginBottom: 12, color: '#1890ff' }}>⚙️ Limitasi Kuota Fitur</div>
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="max_branches" label="Max Cabang/Outlet" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} min={1} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="max_users" label="Max Akun Staff" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} min={1} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="max_products" label="Max Master Produk" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} min={1} />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16} style={{ marginTop: 12 }}>
              <Col span={8}>
                <Form.Item name="max_transactions_monthly" label="Limit Transaksi/Bulan" tooltip="Masukkan 0 untuk tanpa batasan (unlimited)">
                  <InputNumber style={{ width: '100%' }} min={0} placeholder="Contoh: 100" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="max_report_history_days" label="Limit Riwayat Laporan (Hari)" tooltip="Masukkan 0 untuk tanpa batasan (unlimited)">
                  <InputNumber style={{ width: '100%' }} min={0} placeholder="Contoh: 14" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="max_wa_daily_limit" label="Limit WA Nota/Hari" tooltip="Masukkan 0 untuk tanpa batasan (unlimited)">
                  <InputNumber style={{ width: '100%' }} min={0} placeholder="Contoh: 10" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16} style={{ marginTop: 12 }}>
              <Col span={24}>
                <Form.Item name="has_wa_watermark" label="Watermark Promo pada Nota WhatsApp" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div style={{ background: '#f6ffed', padding: '16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #d9f7be' }}>
            <div style={{ fontWeight: 600, marginBottom: 12, color: '#52c41a' }}>🔌 Modul & Integrasi Aktif</div>
            <Row gutter={16}>
              <Col span={6}>
                <Form.Item name="has_member" label="Member & Loyalty" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_employee" label="Karyawan" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_attendance" label="Absensi" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16} style={{ marginTop: 8 }}>
              <Col span={6}>
                <Form.Item name="has_custom_layout" label="Tampilan Kasir" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_ai_analyst" label="Analisis AI (Laporan)" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_ai_product_scan" label="AI Deteksi Produk" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item
                  name="max_ai_scan_monthly"
                  label="Kuota Deteksi AI/Bulan"
                  tooltip="Khusus fitur AI Deteksi Produk. 0 = tidak ada, -1 = unlimited"
                >
                  <InputNumber min={-1} style={{ width: '100%' }} placeholder="0" addonAfter="scan" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_cash_reconciliation" label="Kas/Rekonsiliasi" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16} style={{ marginTop: 8 }}>
              <Col span={6}>
                <Form.Item name="has_ppob" label="PPOB (Pulsa/PLN)" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_fnb_features" label="F&B QR Order" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_multi_branch" label="Mutasi Stok Cabang" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16} style={{ marginTop: 8 }}>
              <Col span={6}>
                <Form.Item name="has_wa_notification" label="Notifikasi WhatsApp" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_shared_qris" label="Fitur QRIS Terpusat" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_manual_transaction" label="Transaksi Manual" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_kasbon" label="Fitur Kasbon" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_personal_finance" label="Keuangan Pribadi" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_product_bundling" label="Bundling Produk" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div style={{ background: '#e6f7ff', padding: '16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #91d5ff' }}>
            <div style={{ fontWeight: 600, marginBottom: 12, color: '#1890ff' }}>📊 Hak Akses Laporan</div>
            <Row gutter={16}>
              <Col span={6}>
                <Form.Item name="has_report_sales" label="Laporan Penjualan" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_report_po" label="Laporan Stok & PO" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_report_loyalty" label="Laporan Loyalty" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="has_report_finance" label="Laporan Keuangan" valuePropName="checked">
                  <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <div style={{ background: '#fffbe6', padding: '16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #ffe58f' }}>
            <div style={{ fontWeight: 600, marginBottom: 12, color: '#d46b08' }}>🎁 Konfigurasi Masa Trial (Khusus Pengguna Baru)</div>
            <Row gutter={16} align="middle">
              <Col span={12}>
                <Form.Item name="has_trial" label="Berikan Masa Trial Gratis untuk Pendaftaran Baru?" valuePropName="checked" style={{ marginBottom: 0 }}>
                  <Switch checkedChildren="YA" unCheckedChildren="TIDAK" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.has_trial !== currentValues.has_trial}>
                  {({ getFieldValue }) => 
                    getFieldValue('has_trial') ? (
                      <Form.Item name="trial_days" label="Durasi Trial (Hari)" rules={[{ required: true, message: 'Harap masukkan durasi trial!' }]} style={{ marginBottom: 0 }}>
                        <InputNumber min={1} max={365} style={{ width: '100%' }} placeholder="Contoh: 14 atau 30" />
                      </Form.Item>
                    ) : null
                  }
                </Form.Item>
              </Col>
            </Row>
          </div>

          <Form.Item name="description" label="Deskripsi Paket">
            <Input.TextArea placeholder="Deskripsi singkat mengenai paket..." rows={2} />
          </Form.Item>

          <Form.Item name="is_active" label="Status Aktif" valuePropName="checked">
            <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
