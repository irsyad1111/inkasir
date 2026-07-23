import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, message, Typography, Row, Col, Divider, InputNumber } from 'antd';
const { Title, Paragraph } = Typography;
import { AppstoreOutlined, SettingOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function SuperAdminModules() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({});

  const fetchSettings = async () => {
    setLoading(false);
    try {
      const { data } = await axios.get('/super-admin/system-settings');
      setSettings(data);
      form.setFieldsValue(data);
    } catch (error) {
      message.error('Gagal mengambil pengaturan modul');
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (values) => {
    setSaving(true);
    try {
      const payload = { ...settings, ...values };
      await axios.put('/super-admin/system-settings', payload);
      message.success('Pengaturan modul berhasil disimpan');
      // Update local state
      setSettings(payload);
      window.dispatchEvent(new Event('app-settings-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#1F2937' }}>
          <AppstoreOutlined style={{ marginRight: 8, color: '#FF4D4F' }} /> Modul Add-on
        </Title>
        <Paragraph type="secondary" style={{ fontSize: 14 }}>
          Kelola harga dan server untuk modul tambahan (Add-on) sistem.
        </Paragraph>
      </div>

      <Card 
        bordered={false} 
        style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)' }}
        loading={loading}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Title level={4} style={{ marginBottom: 8 }}>Pengaturan Harga Modul Add-on</Title>
          <Paragraph type="secondary" style={{ marginBottom: 24 }}>
            Atur harga berlangganan bulanan dan tahunan untuk modul tambahan toko. <strong>Isi angka 0 jika modul ingin diberikan secara GRATIS (Rp 0).</strong>
          </Paragraph>
          
          <Divider orientation="left">InWhatsApp Gateway</Divider>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="inwhatsapp_price_monthly"
                label="Harga Bulanan InWhatsApp (Rp)"
                extra="Isi 0 untuk modul Gratis"
                rules={[{ required: true, message: 'Harga bulanan wajib diisi!' }]}
              >
                <InputNumber
                  formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/Rp\s?|(,*)/g, '')}
                  style={{ width: '100%' }}
                  min={0}
                  size="large"
                  placeholder="Contoh: 35000 (Isi 0 untuk GRATIS)"
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="inwhatsapp_price_yearly"
                label="Harga Tahunan InWhatsApp (Rp)"
                extra="Isi 0 untuk modul Gratis"
                rules={[{ required: true, message: 'Harga tahunan wajib diisi!' }]}
              >
                <InputNumber
                  formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/Rp\s?|(,*)/g, '')}
                  style={{ width: '100%' }}
                  min={0}
                  size="large"
                  placeholder="Contoh: 350000 (Isi 0 untuk GRATIS)"
                />
              </Form.Item>
            </Col>
          </Row>
          
          <Divider orientation="left">InAbsen (Modul Absensi)</Divider>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="inabsen_price_monthly"
                label="Harga Bulanan InAbsen (Rp)"
                extra="Isi 0 untuk modul Gratis"
                rules={[{ required: true, message: 'Harga bulanan wajib diisi!' }]}
              >
                <InputNumber
                  formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/Rp\s?|(,*)/g, '')}
                  style={{ width: '100%' }}
                  min={0}
                  size="large"
                  placeholder="Contoh: 20000 (Isi 0 untuk GRATIS)"
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="inabsen_price_yearly"
                label="Harga Tahunan InAbsen (Rp)"
                extra="Isi 0 untuk modul Gratis"
                rules={[{ required: true, message: 'Harga tahunan wajib diisi!' }]}
              >
                <InputNumber
                  formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/Rp\s?|(,*)/g, '')}
                  style={{ width: '100%' }}
                  min={0}
                  size="large"
                  placeholder="Contoh: 200000 (Isi 0 untuk GRATIS)"
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">InMarketplace (E-Commerce & Toko Online)</Divider>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="inmarketplace_price_monthly"
                label="Harga Bulanan InMarketplace (Rp)"
                extra="Isi 0 untuk modul Gratis"
                rules={[{ required: true, message: 'Harga bulanan wajib diisi!' }]}
              >
                <InputNumber
                  formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/Rp\s?|(,*)/g, '')}
                  style={{ width: '100%' }}
                  min={0}
                  size="large"
                  placeholder="Contoh: 50000 (Isi 0 untuk GRATIS)"
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="inmarketplace_price_yearly"
                label="Harga Tahunan InMarketplace (Rp)"
                extra="Isi 0 untuk modul Gratis"
                rules={[{ required: true, message: 'Harga tahunan wajib diisi!' }]}
              >
                <InputNumber
                  formatter={value => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/Rp\s?|(,*)/g, '')}
                  style={{ width: '100%' }}
                  min={0}
                  size="large"
                  placeholder="Contoh: 500000 (Isi 0 untuk GRATIS)"
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">InMarketplace URL & Server</Divider>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="inmarketplace_url"
                label="URL Server InMarketplace"
                rules={[
                  { required: true, message: 'URL Server InMarketplace wajib diisi!' },
                  { type: 'url', message: 'Format URL tidak valid!' }
                ]}
              >
                <Input placeholder="Contoh: http://localhost:5002" size="large" />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '24px 0' }} />

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SettingOutlined />}
              loading={saving}
              size="large"
              style={{
                borderRadius: 8,
                padding: '0 32px',
                height: 48,
                fontWeight: 700,
                fontSize: 15,
                background: 'linear-gradient(135deg, #FF4D4F 0%, #FF7875 100%)',
                border: 'none',
                boxShadow: '0 4px 12px rgba(255, 77, 79, 0.3)',
              }}
            >
              Simpan Pengaturan
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
}
