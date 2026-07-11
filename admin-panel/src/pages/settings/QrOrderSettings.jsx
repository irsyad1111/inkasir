import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card, Form, Input, InputNumber, Button, Switch,
  message, Row, Col, Divider, Typography, Alert, Spin, Space, Upload
} from 'antd';
import {
  SaveOutlined, CoffeeOutlined, TableOutlined, UploadOutlined, LoadingOutlined, DeleteOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Title, Text } = Typography;

export default function QrOrderSettings() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [promoImagePreview, setPromoImagePreview] = useState('');
  const [uploadingPromo, setUploadingPromo] = useState(false);

  // Fetch settings from API
  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/store-settings');
      form.setFieldsValue({
        fnb_order_type_enabled:   data.settings?.fnb_order_type_enabled  ?? true,
        fnb_table_enabled:        data.settings?.fnb_table_enabled        ?? true,
        fnb_table_count:          data.settings?.fnb_table_count          ?? 10,
        fnb_service_charge:       data.settings?.fnb_service_charge       ?? 0,
        self_order_primary_color: data.settings?.self_order_primary_color || '#f06209',
        self_order_header_color:  data.settings?.self_order_header_color  || '#0f172a',
        self_order_promo_enabled: data.settings?.self_order_promo_enabled ?? false,
        self_order_promo_text:    data.settings?.self_order_promo_text    || '',
        self_order_promo_image:   data.settings?.self_order_promo_image   || '',
      });
      if (data.settings?.self_order_promo_image) {
        setPromoImagePreview(`https://backend.inkasir.com/storage/${data.settings.self_order_promo_image}`);
      } else {
        setPromoImagePreview('');
      }
    } catch (err) {
      message.error('Gagal memuat pengaturan QR Order');
    } finally {
      setLoading(false);
    }
  };

  const handlePromoUpload = async ({ file }) => {
    const rawFile = file.originFileObj || file;
    if (!rawFile) return false;
    setUploadingPromo(true);
    const formData = new FormData();
    formData.append('image', rawFile);
    try {
      const { data } = await axios.post('/admin/store-settings/promo-banner', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      message.success('Banner promo berhasil diupload!');
      setPromoImagePreview(data.image_url);
      form.setFieldsValue({ self_order_promo_image: data.image_path });
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal upload banner promo');
    } finally {
      setUploadingPromo(false);
    }
    return false; // prevent antd auto upload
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
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <Spin size="large" tip="Memuat pengaturan..." />
      </div>
    );
  }

  return (
    <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0 }}><CoffeeOutlined /> Pengaturan QR Order & Layanan Mandiri</h2>
          <p style={{ color: '#888', margin: 0 }}>Kelola konfigurasi operasional F&B dan kustomisasi halaman pemesanan mandiri pelanggan.</p>
        </div>
      </div>

      <Card
        size="small"
        style={{ borderRadius: 12, marginBottom: 24, border: '1px solid #fed7aa', background: '#fff7ed' }}
      >
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <span style={{ fontSize: 20 }}>💡</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#c2410c' }}>Petunjuk Singkat Layanan QR Order:</div>
            
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                  Langkah 1: Atur Warna Tema Halaman Pelanggan
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Sesuaikan warna tema dan warna header di bawah agar cocok dengan brand restoran Anda. Halaman order pelanggan otomatis menyesuaikan warna ini.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                  Langkah 2: Unduh QR Code Meja
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Daftarkan jumlah meja dan unduh/cetak stiker QR Code meja di menu <a href="/admin/tables" onClick={(e) => { e.preventDefault(); navigate('/admin/tables'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Meja & QR Code</a>.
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

          {/* ─── Promo Banner ─── */}
          <Divider orientation="left" style={{ margin: '12px 0 20px 0' }}>🔥 Banner Promo</Divider>

          <Row gutter={[24, 0]}>
            <Col xs={24} md={8}>
              <Card size="small" style={{ borderRadius: 10, marginBottom: 16, border: '1px solid #fed7aa', background: '#fff7ed' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>🔥 Tampilkan Banner Promo</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Tampilkan strip promo di halaman order pelanggan</div>
                  </div>
                  <Form.Item name="self_order_promo_enabled" valuePropName="checked" style={{ margin: 0 }}>
                    <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                  </Form.Item>
                </div>
              </Card>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="self_order_promo_text" label="Teks Promo" tooltip="Teks yang tampil di strip banner promo. Contoh: Diskon 20% untuk semua minuman hari ini!">
                <Input placeholder="Contoh: Happy hour! Semua minuman diskon 20%" maxLength={120} showCount />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="Gambar Banner Promo" tooltip="Upload gambar custom untuk promo banner. Ukuran maksimal 3MB.">
                <Form.Item name="self_order_promo_image" noStyle>
                  <Input type="hidden" />
                </Form.Item>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  {promoImagePreview ? (
                    <div style={{ position: 'relative', width: 64, height: 64, borderRadius: 8, overflow: 'hidden', border: '1px solid #d9d9d9', flexShrink: 0 }}>
                      <img src={promoImagePreview} alt="Promo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div onClick={() => { setPromoImagePreview(''); form.setFieldValue('self_order_promo_image', ''); }}
                           className="delete-overlay"
                           style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', transition: 'all 0.2s' }}
                      >
                        <DeleteOutlined style={{ fontSize: 16 }} />
                      </div>
                    </div>
                  ) : (
                    <div style={{ width: 64, height: 64, borderRadius: 8, border: '1px dashed #d9d9d9', background: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: '#bfbfbf', flexShrink: 0 }}>
                      🖼️
                    </div>
                  )}
                  <Upload
                    showUploadList={false}
                    beforeUpload={() => false}
                    onChange={({ file }) => handlePromoUpload({ file })}
                  >
                    <Button icon={uploadingPromo ? <LoadingOutlined /> : <UploadOutlined />} loading={uploadingPromo}>
                      {uploadingPromo ? 'Mengupload...' : 'Upload Gambar'}
                    </Button>
                  </Upload>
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
