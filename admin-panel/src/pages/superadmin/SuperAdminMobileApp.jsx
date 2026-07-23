import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, message, Typography, Row, Col, Divider, Switch, Upload, Tabs } from 'antd';
const { Title, Paragraph } = Typography;
import { MobileOutlined, HistoryOutlined, LoadingOutlined, PlusOutlined, SettingOutlined } from '@ant-design/icons';
import axios from 'axios';

const { TextArea } = Input;

export default function SuperAdminMobileApp() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({});
  const [popupImage, setPopupImage] = useState(null);
  const [popupLoading, setPopupLoading] = useState(false);

  const fetchSettings = async () => {
    setLoading(false);
    try {
      const { data } = await axios.get('/super-admin/system-settings');
      setSettings(data);
      form.setFieldsValue(data);
      if (data.home_popup_image) {
        setPopupImage(data.home_popup_image);
      }
    } catch (error) {
      message.error('Gagal mengambil pengaturan');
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
      message.success('Pengaturan mobile app berhasil disimpan');
      setSettings(payload);
      window.dispatchEvent(new Event('app-settings-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  // Popup image upload handling
  const handlePopupImageUpload = async (options) => {
    const { file, onSuccess, onError } = options;
    const formData = new FormData();
    formData.append('image', file);

    setPopupLoading(true);
    try {
      const { data } = await axios.post('/super-admin/system-settings/popup-image', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      message.success('Gambar popup iklan/promo berhasil diperbarui');
      setPopupImage(data.home_popup_image);
      onSuccess("OK");
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengunggah gambar popup');
      onError(error);
    } finally {
      setPopupLoading(false);
    }
  };

  const popupUploadButton = (
    <div>
      {popupLoading ? <LoadingOutlined /> : <PlusOutlined />}
      <div style={{ marginTop: 8 }}>Upload Gambar</div>
    </div>
  );

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#1F2937' }}>
          <MobileOutlined style={{ marginRight: 8, color: '#FF4D4F' }} /> Manajemen Mobile App
        </Title>
        <Paragraph type="secondary" style={{ fontSize: 14 }}>
          Kelola konten dinamis, popup iklan, dan versi rilis aplikasi mobile Kasir & Owner.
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
          <Tabs
            defaultActiveKey="content"
            type="line"
            items={[
              {
                key: 'content',
                label: (
                  <span>
                    <MobileOutlined />
                    Konten Layar Utama
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Pengaturan Konten Aplikasi Mobile</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Kelola konten dinamis di layar utama aplikasi mobile pemilik toko, seperti Tips Harian dan Popup Promosi/Iklan.
                    </Paragraph>
                    <Divider />
                    
                    <Row gutter={24}>
                      <Col xs={24} lg={24}>
                        <Card title="Popup Iklan / Promo" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="home_popup_enabled"
                            label="Aktifkan Popup Gambar"
                            valuePropName="checked"
                            normalize={(value) => value ? '1' : '0'}
                            getValueProps={(value) => ({ checked: value === '1' })}
                          >
                            <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                          </Form.Item>
                          <Form.Item label="Gambar Popup" tooltip="Gambar promosi berukuran maksimal 2MB (PNG/JPG/WEBP)">
                            <Upload
                              name="image"
                              listType="picture-card"
                              showUploadList={false}
                              customRequest={handlePopupImageUpload}
                              beforeUpload={(file) => {
                                const isLt2M = file.size / 1024 / 1024 < 2;
                                if (!isLt2M) {
                                  message.error('Gambar harus berukuran lebih kecil dari 2MB!');
                                }
                                return isLt2M;
                              }}
                            >
                              {popupImage ? (
                                <img src={popupImage} alt="Popup Gambar" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 8 }} />
                              ) : (
                                popupUploadButton
                              )}
                            </Upload>
                          </Form.Item>
                        </Card>
                      </Col>
                    </Row>
                  </div>
                )
              },
              {
                key: 'versioning',
                label: (
                  <span>
                    <HistoryOutlined />
                    Versi & Rilis Aplikasi
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Manajemen Versi & Pembaruan Sistem</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Kelola versi rilis dan catatan pembaruan (release notes) untuk Web Panel dan Aplikasi Mobile Pemilik Toko.
                    </Paragraph>
                    <Divider />
                    
                    <Row gutter={24}>
                      <Col xs={24} lg={12}>
                        <Card title="Pembaruan Web Panel (Aplikasi Kasir & Owner Web)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="web_version"
                            label="Versi Web Panel"
                            rules={[{ required: true, message: 'Versi Web Panel wajib diisi!' }]}
                          >
                            <Input placeholder="v1.2.0" size="large" />
                          </Form.Item>
                          <Form.Item
                            name="web_release_notes"
                            label="Catatan Pembaruan Web (Mendukung Teks / Markdown)"
                          >
                            <TextArea rows={10} placeholder="Tulis rincian pembaruan di sini..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                          </Form.Item>
                        </Card>
                      </Col>
                      
                      <Col xs={24} lg={12}>
                        <Card title="Pembaruan Aplikasi Mobile (React Native)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="app_version"
                            label="Versi Tampilan Rilis"
                            rules={[{ required: true, message: 'Versi Rilis wajib diisi!' }]}
                          >
                            <Input placeholder="v1.0.0" size="large" />
                          </Form.Item>
                          <Form.Item
                            name="mobile_app_version"
                            label="Versi Minimum Aplikasi (Target Wajib Update)"
                            rules={[{ required: true, message: 'Versi minimum wajib diisi!' }]}
                            tooltip="Format versi angka standar, contoh: 1.0.0 atau 1.0.1. Jika versi HP pengguna lebih rendah dari ini dan fitur Wajib Update aktif, mereka tidak bisa masuk aplikasi."
                          >
                            <Input placeholder="1.0.0" size="large" />
                          </Form.Item>
                          <Form.Item
                            name="mobile_force_update"
                            label="Wajibkan Update (Force Update)"
                            valuePropName="checked"
                            normalize={(value) => value ? '1' : '0'}
                            getValueProps={(value) => ({ checked: value === '1' })}
                          >
                            <Switch checkedChildren="WAJIB UPDATE" unCheckedChildren="BISA DILEWATI" size="large" />
                          </Form.Item>
                          <Form.Item
                            name="qris_activation_enabled"
                            label="Pendaftaran Aktivasi QRIS Terpusat"
                            valuePropName="checked"
                            normalize={(value) => value ? '1' : '0'}
                            getValueProps={(value) => ({ checked: value === '1' })}
                            tooltip="Nonaktifkan jika pendaftaran QRIS Terpusat sedang penuh atau ditutup, sehingga tombol pendaftaran di profil mobile owner tidak bisa diklik."
                          >
                            <Switch checkedChildren="BUKA / AKTIF" unCheckedChildren="TUTUP / NONAKTIF" size="large" />
                          </Form.Item>
                          <Form.Item
                            name="mobile_playstore_url"
                            label="Link Google Play Store"
                            rules={[{ required: true, message: 'Link Play Store wajib diisi!' }]}
                          >
                            <Input placeholder="https://play.google.com/store/apps/details?id=com.inkasir" size="large" />
                          </Form.Item>
                          <Form.Item
                            name="app_release_notes"
                            label="Catatan Pembaruan Mobile (Mendukung Teks / Markdown)"
                          >
                            <TextArea rows={5} placeholder="Tulis rincian pembaruan di sini..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                          </Form.Item>
                        </Card>
                      </Col>
                    </Row>
                  </div>
                )
              }
            ]}
          />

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
