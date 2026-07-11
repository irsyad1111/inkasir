import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card, Form, Input, InputNumber, Button, Switch,
  message, Row, Col, Divider, Typography, Alert, Spin, Space
} from 'antd';
import {
  SaveOutlined, CoffeeOutlined, TableOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;

export default function QrOrderSettings() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Fetch settings from API
  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/store-settings');
      form.setFieldsValue({
        fnb_order_type_enabled:  data.settings?.fnb_order_type_enabled ?? true,
        fnb_table_enabled:       data.settings?.fnb_table_enabled      ?? true,
        fnb_table_count:         data.settings?.fnb_table_count        ?? 10,
        fnb_service_charge:      data.settings?.fnb_service_charge     ?? 0,
        self_order_primary_color: data.settings?.self_order_primary_color || '#f06209',
        self_order_header_color:  data.settings?.self_order_header_color  || '#0f172a',
      });
    } catch (err) {
      message.error('Gagal memuat pengaturan QR Order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // Save settings
  const handleSave = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan QR Order berhasil disimpan!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Spin size="large" tip="Memuat Pengaturan..." />
      </div>
    );
  }

  return (
    <Card
      bordered={false}
      title={
        <Space>
          <CoffeeOutlined style={{ fontSize: 20, color: '#FF4F18' }} />
          <span style={{ fontWeight: 800, fontFamily: 'Poppins' }}>Pengaturan F&B QR Order</span>
        </Space>
      }
    >
      <div style={{ marginBottom: 24 }}>
        <Text type="secondary">
          Kelola fitur pemesanan digital mandiri pelanggan lewat scan QR Code meja makan.
        </Text>
      </div>

      {/* Guide Checklist Card */}
      <Card
        size="small"
        style={{
          borderRadius: 12,
          marginBottom: 24,
          border: '1px solid #fed7aa',
          background: 'linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
        }}
      >
        <div style={{ padding: '8px 12px' }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#c2410c', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span>🍽️ Panduan Setup Cepat QR Order</span>
          </div>
          <p style={{ fontSize: 12, color: '#7c2d12', margin: '0 0 16px 0' }}>
            Ikuti langkah mudah berikut untuk mulai menerima pesanan digital menggunakan QR Order langsung dari meja makan pelanggan Anda:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ color: '#10b981', fontSize: 16 }}><i className="fa-solid fa-circle-check"></i></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                  Langkah 1: Aktifkan Fitur QR Order
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Atur tipe pesanan, jumlah meja, biaya layanan, dan kustomisasi warna di halaman ini lalu klik Simpan.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                  Langkah 2: Setup Nomor Meja & Unduh QR Code
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Daftarkan jumlah meja dan unduh/cetak stiker QR Code meja di menu <a href="/admin/tables" onClick={(e) => { e.preventDefault(); navigate('/admin/tables'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Meja & QR Code</a>.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                  Langkah 3: Kelola Daftar Menu Makanan & Minuman
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Kelola menu makanan/minuman, kategori menu, dan varian rasa/porsi di menu <a href="/admin/products" onClick={(e) => { e.preventDefault(); navigate('/admin/products'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Kelola Produk & Menu</a>.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                  Langkah 4: Buka Aplikasi Kasir & Terima Orderan
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Buka <a href="/pos/cashier" onClick={(e) => { e.preventDefault(); navigate('/pos/cashier'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Aplikasi Kasir (POS)</a>. Pelanggan bisa memesan langsung lewat scan meja, dan pesanannya otomatis masuk ke daftar antrean order kasir.
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSave}
      >
        <Card style={{ borderRadius: 12, marginBottom: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
          <Divider orientation="left" style={{ margin: '0 0 20px 0' }}><CoffeeOutlined /> Konfigurasi Operasional Resto</Divider>

          <Row gutter={[24, 0]}>
            <Col xs={24} md={12}>
              <Card
                size="small"
                style={{ borderRadius: 10, marginBottom: 16, border: '1px solid #fed7aa', background: '#fff7ed' }}
              >
                <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>🏠 Dine In / Takeaway</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Kasir wajib memilih jenis pesanan sebelum checkout</div>
                  </div>
                  <Form.Item name="fnb_order_type_enabled" valuePropName="checked" style={{ margin: 0 }}>
                    <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                  </Form.Item>
                </div>
              </Card>
            </Col>

            <Col xs={24} md={12}>
              <Card
                size="small"
                style={{ borderRadius: 10, marginBottom: 16, border: '1px solid #bfdbfe', background: '#eff6ff' }}
              >
                <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>🪑 Nomor Meja</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Kasir bisa memilih atau memasukkan nomor meja</div>
                  </div>
                  <Form.Item name="fnb_table_enabled" valuePropName="checked" style={{ margin: 0 }}>
                    <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                  </Form.Item>
                </div>
              </Card>
            </Col>
          </Row>

          <Divider orientation="left" style={{ margin: '12px 0 20px 0' }}><TableOutlined /> Kustomisasi QR & Layanan</Divider>

          <Row gutter={[24, 0]}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item
                name="fnb_table_count"
                label="Jumlah Meja"
                tooltip="Tentukan jumlah meja tersedia. Kasir akan melihat grid tombol meja saat checkout."
              >
                <InputNumber min={1} max={500} style={{ width: '100%' }} addonAfter="meja" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Form.Item
                name="fnb_service_charge"
                label="Service Charge (%)"
                tooltip="Biaya layanan otomatis (0 = nonaktif). Contoh: 5 untuk service charge 5%."
              >
                <InputNumber min={0} max={50} step={0.5} style={{ width: '100%' }} addonAfter="%" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="Warna Tema QR Order"
                tooltip="Kustomisasi warna tema utama pada halaman pemesanan meja mandiri pelanggan Anda."
              >
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Form.Item name="self_order_primary_color" noStyle>
                    <Input type="color" style={{ width: 60, height: 36, padding: 2, cursor: 'pointer', borderRadius: 6, border: '1px solid #d9d9d9' }} />
                  </Form.Item>
                  <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Klik untuk pilih warna</span>
                </div>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="Warna Header QR Order"
                tooltip="Kustomisasi warna latar belakang bagian atas (header) pada menu pemesanan meja mandiri."
              >
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Form.Item name="self_order_header_color" noStyle>
                    <Input type="color" style={{ width: 60, height: 36, padding: 2, cursor: 'pointer', borderRadius: 6, border: '1px solid #d9d9d9' }} />
                  </Form.Item>
                  <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Klik untuk pilih warna</span>
                </div>
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={saving}
            size="large"
            style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', border: 'none', fontWeight: 700 }}
          >
            Simpan Pengaturan QR Order
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
