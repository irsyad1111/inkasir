import { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Tabs, Upload, message, Row, Col, Divider, Typography, Switch, Select, InputNumber, Modal } from 'antd';
import { LoadingOutlined, PlusOutlined, SettingOutlined, ApiOutlined, CreditCardOutlined, AppstoreOutlined, UserOutlined, FileTextOutlined, NotificationOutlined, MobileOutlined, PoweroffOutlined, SyncOutlined, CheckCircleOutlined, WarningOutlined, QuestionCircleOutlined, HistoryOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export default function SuperAdminSettings() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoLoading, setLogoLoading] = useState(false);
  const [appLogo, setAppLogo] = useState(null);
  const [popupLoading, setPopupLoading] = useState(false);
  const [popupImage, setPopupImage] = useState(null);
  const [testingDuitku, setTestingDuitku] = useState(false);
  const [duitkuTestResult, setDuitkuTestResult] = useState(null); // { success, message, hint }
  
  // Realtime Markdown Preview States
  const [helpVal, setHelpVal] = useState('');
  const [privacyVal, setPrivacyVal] = useState('');
  const [aboutUsVal, setAboutUsVal] = useState('');
  const [contactUsVal, setContactUsVal] = useState('');

  // WhatsApp Gateway connection states
  const [inwhatsappUrl, setInwhatsappUrl] = useState('https://inwhatsapp.inkasir.com');
  const [whatsappGateway, setWhatsappGateway] = useState('inwhatsapp');
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [connectionInfo, setConnectionInfo] = useState(null);
  const [iframeKey, setIframeKey] = useState(Date.now());
  const [testingWhatsapp, setTestingWhatsapp] = useState(false);
  const [testWhatsappPhone, setTestWhatsappPhone] = useState('');
  const [testWhatsappMode, setTestWhatsappMode] = useState('template');
  const [testWhatsappResult, setTestWhatsappResult] = useState(null);

  // Fetch system settings
  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/system-settings');
      form.setFieldsValue(data);
      if (data.app_logo) {
        setAppLogo(data.app_logo);
      }
      if (data.home_popup_image) {
        setPopupImage(data.home_popup_image);
      }
      setHelpVal(data.help_content || '');
      setPrivacyVal(data.privacy_policy_content || '');
      setAboutUsVal(data.about_us_content || '');
      setContactUsVal(data.contact_us_content || '');
      if (data.inwhatsapp_url) {
        setInwhatsappUrl(data.inwhatsapp_url);
      }
      if (data.whatsapp_gateway) {
        setWhatsappGateway(data.whatsapp_gateway);
      }
    } catch (error) {
      console.error(error);
      message.error('Gagal memuat pengaturan sistem');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(async () => {
      await fetchSettings();
      checkInWhatsAppStatus();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkInWhatsAppStatus = async () => {
    setCheckingConnection(true);
    setIframeKey(Date.now());
    try {
      const { data } = await axios.get('/super-admin/inwhatsapp/status');
      setConnectionInfo(data);
    } catch (error) {
      console.warn('Status check failed:', error);
      setConnectionInfo({ 
        status: 'disconnected', 
        server_active: false, 
        message: 'Gagal terhubung ke gateway InWhatsApp lokal.' 
      });
    } finally {
      setCheckingConnection(false);
    }
  };

  const handleLogoutSession = async () => {
    Modal.confirm({
      title: 'Putuskan Sesi WhatsApp Sistem?',
      content: 'Tindakan ini akan menghapus sesi login WhatsApp sistem di gateway. Anda harus memindai ulang QR Code untuk menghubungkannya kembali.',
      okText: 'Putuskan Sesi',
      okType: 'danger',
      onOk: async () => {
        try {
          await axios.post('/super-admin/inwhatsapp/logout');
          message.success('Berhasil logout sesi WhatsApp Sistem.');
          setTimeout(() => checkInWhatsAppStatus(), 1500);
        } catch (error) {
          message.error('Gagal logout sesi WhatsApp Sistem. Pastikan gateway berjalan.');
        }
      }
    });
  };

  // Save settings
  const handleSave = async (values) => {
    setSaving(true);
    try {
      await axios.put('/super-admin/system-settings', values);
      message.success('Pengaturan sistem berhasil disimpan');
      if (values.inwhatsapp_url) {
        setInwhatsappUrl(values.inwhatsapp_url);
      }
      setTimeout(() => checkInWhatsAppStatus(), 1000);
      // Trigger a global custom event or reload if needed to update parent components
      window.dispatchEvent(new Event('app-settings-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  // Test Duitku connection
  const handleTestDuitku = async () => {
    setTestingDuitku(true);
    setDuitkuTestResult(null);
    try {
      const { data } = await axios.post('/super-admin/system-settings/test-duitku');
      setDuitkuTestResult({ success: true, message: data.message });
    } catch (err) {
      const data = err.response?.data;
      setDuitkuTestResult({
        success: false,
        message: data?.message || 'Gagal terhubung ke Duitku.',
        hint: data?.hint || null,
      });
    } finally {
      setTestingDuitku(false);
    }
  };

  const handleTestWhatsapp = async () => {
    if (!testWhatsappPhone) {
      message.warning('Masukkan nomor WhatsApp tujuan terlebih dahulu!');
      return;
    }
    setTestingWhatsapp(true);
    setTestWhatsappResult(null);
    try {
      const { data } = await axios.post('/super-admin/system-settings/test-whatsapp', {
        phone: testWhatsappPhone,
        mode: testWhatsappMode
      });
      setTestWhatsappResult({ success: true, message: data.message });
      message.success('Pesan uji coba berhasil dikirim!');
    } catch (err) {
      setTestWhatsappResult({
        success: false,
        message: err.response?.data?.message || 'Gagal mengirim pesan WhatsApp uji coba.'
      });
      message.error('Gagal mengirim pesan uji coba.');
    } finally {
      setTestingWhatsapp(false);
    }
  };

  // Logo upload handling
  const handleLogoUpload = async (options) => {
    const { file, onSuccess, onError } = options;
    const formData = new FormData();
    formData.append('logo', file);

    setLogoLoading(true);
    try {
      const { data } = await axios.post('/super-admin/system-settings/logo', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      message.success('Logo aplikasi berhasil diperbarui');
      setAppLogo(data.app_logo);
      window.dispatchEvent(new Event('app-settings-updated'));
      onSuccess("OK");
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengunggah logo');
      onError(error);
    } finally {
      setLogoLoading(false);
    }
  };

  const uploadButton = (
    <div>
      {logoLoading ? <LoadingOutlined /> : <PlusOutlined />}
      <div style={{ marginTop: 8 }}>Upload Logo</div>
    </div>
  );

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
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Pengaturan Global Platform</Title>
        <Paragraph type="secondary">
          Atur identitas aplikasi, gateway pembayaran, integrasi PPOB Digiflazz, dan konfigurasi platform SaaS lainnya di sini.
        </Paragraph>
      </div>

      <Card bordered={false} loading={loading} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)' }}>
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          onFinishFailed={(errorInfo) => {
            console.error('Validate Failed:', errorInfo);
            message.error('Ada input Form yang tidak valid/kosong! Silakan periksa kembali.');
          }}
          initialValues={{
            currency_symbol: 'Rp',
          }}
          onValuesChange={(changed) => {
            if (changed.help_content !== undefined) setHelpVal(changed.help_content);
            if (changed.privacy_policy_content !== undefined) setPrivacyVal(changed.privacy_policy_content);
            if (changed.about_us_content !== undefined) setAboutUsVal(changed.about_us_content);
            if (changed.contact_us_content !== undefined) setContactUsVal(changed.contact_us_content);
            if (changed.whatsapp_gateway !== undefined) setWhatsappGateway(changed.whatsapp_gateway);
          }}
        >
          <Tabs
            defaultActiveKey="general"
            type="line"
            size="large"
            items={[
              {
                key: 'general',
                label: (
                  <span>
                    <AppstoreOutlined />
                    Branding & Aplikasi
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 20 }}>Identitas Aplikasi</Title>
                    <Row gutter={24}>
                      <Col xs={24} md={8} style={{ textAlign: 'center', marginBottom: 24 }}>
                        <Form.Item label="Logo Aplikasi" tooltip="Logo berukuran maksimal 2MB dengan rasio persegi (PNG/JPG/WEBP)">
                          <Upload
                            name="logo"
                            listType="picture-card"
                            showUploadList={false}
                            customRequest={handleLogoUpload}
                            beforeUpload={(file) => {
                              const isLt2M = file.size / 1024 / 1024 < 2;
                              if (!isLt2M) {
                                message.error('Logo harus berukuran lebih kecil dari 2MB!');
                              }
                              return isLt2M;
                            }}
                          >
                            {appLogo ? (
                              <img src={appLogo} alt="Logo Aplikasi" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 8 }} />
                            ) : (
                              uploadButton
                            )}
                          </Upload>
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={16}>
                        <Row gutter={16}>
                          <Col xs={24} sm={16}>
                            <Form.Item
                              name="app_name"
                              label="Nama Aplikasi / Platform"
                              rules={[{ required: true, message: 'Nama aplikasi wajib diisi!' }]}
                            >
                              <Input placeholder="Contoh: Smart POS" size="large" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={8}>
                            <Form.Item
                              name="app_version"
                              label="Versi Aplikasi"
                              rules={[{ required: true, message: 'Versi aplikasi wajib diisi!' }]}
                            >
                              <Input placeholder="Contoh: v1.0.0" size="large" />
                            </Form.Item>
                          </Col>
                        </Row>
                        <Row gutter={16}>
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="currency_symbol"
                              label="Simbol Mata Uang"
                              rules={[{ required: true }]}
                            >
                              <Input placeholder="Contoh: Rp" size="large" />
                            </Form.Item>
                          </Col>
                          <Col xs={24} sm={12}>
                            <Form.Item
                              name="superadmin_email"
                              label="Email Superadmin"
                              rules={[{ type: 'email' }]}
                            >
                              <Input placeholder="Contoh: admin@smartpos.com" size="large" />
                            </Form.Item>
                          </Col>
                        </Row>
                      </Col>
                    </Row>
                  </div>
                ),
              },
              {
                key: 'ppob',
                label: (
                  <span>
                    <ApiOutlined />
                    Integrasi Digiflazz
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Koneksi PPOB Digiflazz</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Konfigurasi akun Digiflazz untuk menyalurkan pulsa, paket data, dan tagihan PPOB ke seluruh outlet kasir.
                    </Paragraph>
                    <Row gutter={16} style={{ marginBottom: 16 }}>
                      <Col span={24}>
                        <Form.Item
                          name="ppob_enabled"
                          label="Status Transaksi PPOB Kasir"
                          valuePropName="checked"
                          normalize={(value) => value ? '1' : '0'}
                          getValueProps={(value) => ({ checked: value === '1' })}
                        >
                          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif (Hidden di Kasir)" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={16}>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="digiflazz_username"
                          label="Username Digiflazz"
                        >
                          <Input placeholder="Username akun Digiflazz Anda" size="large" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="digiflazz_api_key"
                          label="API Key Digiflazz (Production / Dev)"
                        >
                          <Input.Password placeholder="Digiflazz API Key" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ),
              },
              
              {
                key: 'payment',
                label: (
                  <span>
                    <CreditCardOutlined />
                    Duitku Gateway
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Konfigurasi Payment Gateway Duitku</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Duitku digunakan untuk mengotomatisasi pembayaran biaya langganan (subscription) dari tenant/toko ke platform, serta top up saldo PPOB.
                    </Paragraph>
                    <Divider />
                    <Row gutter={16}>
                      <Col span={24}>
                        <Form.Item
                          name="duitku_merchant_code"
                          label="Duitku Merchant Code"
                          rules={[{ required: false }]}
                        >
                          <Input placeholder="Contoh: D12345" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={16}>
                      <Col span={24}>
                        <Form.Item
                          name="tutorial_duitku_url"
                          label="Link Tutorial Duitku"
                          rules={[{ type: 'url', message: 'Format URL tidak valid!' }]}
                        >
                          <Input placeholder="Contoh: https://www.duitku.com/docs/" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={16}>
                      <Col xs={24} md={16}>
                        <Form.Item
                          name="duitku_api_key"
                          label="Duitku API Key"
                          rules={[{ required: false }]}
                        >
                          <Input.Password placeholder="Duitku API Key / Merchant Key" size="large" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item
                          name="duitku_sandbox"
                          label="Mode Sandbox"
                          rules={[{ required: false }]}
                        >
                          <Select size="large">
                            <Select.Option value="1">Sandbox (Testing)</Select.Option>
                            <Select.Option value="0">Production (Live)</Select.Option>
                          </Select>
                        </Form.Item>
                      </Col>
                    </Row>
                    {/* Test Connection Button */}
                    <div style={{ marginTop: 8 }}>
                      <Button
                        icon={<ApiOutlined />}
                        loading={testingDuitku}
                        onClick={handleTestDuitku}
                        size="large"
                        style={{ borderRadius: 8, fontWeight: 700, background: '#1677ff', color: '#fff', border: 'none' }}
                      >
                        {testingDuitku ? 'Menguji Koneksi...' : '⚡ Test Koneksi Duitku'}
                      </Button>
                      {duitkuTestResult && (
                        <div style={{
                          marginTop: 12, padding: '10px 16px', borderRadius: 8,
                          background: duitkuTestResult.success ? '#f6ffed' : '#fff2f0',
                          border: `1px solid ${duitkuTestResult.success ? '#b7eb8f' : '#ffa39e'}`,
                          color: duitkuTestResult.success ? '#389e0d' : '#cf1322',
                          fontSize: 13, fontWeight: 600,
                        }}>
                          {duitkuTestResult.success ? '✅ ' : '❌ '}{duitkuTestResult.message}
                          {duitkuTestResult.hint && (
                            <div style={{ marginTop: 4, fontWeight: 400, color: '#8c8c8c', fontSize: 12 }}>
                              💡 {duitkuTestResult.hint}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              },
              {
                key: 'sales',
                label: (
                  <span>
                    <UserOutlined />
                    Program Sales & Referral
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8, fontWeight: 700 }}>Program Kemitraan Sales & Referral</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Aktifkan fitur program sales untuk memperluas jangkauan merchant. Atur tipe komisi dan nilai komisi default di bawah ini.
                    </Paragraph>
                    <Divider />
                    <Row gutter={16}>
                      <Col span={24}>
                        <Form.Item
                          name="sales_system_enabled"
                          label="Status Sistem Sales"
                          valuePropName="checked"
                          normalize={(value) => value ? '1' : '0'}
                          getValueProps={(value) => ({ checked: value === '1' })}
                        >
                          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={16}>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="sales_default_commission_type"
                          label="Tipe Komisi Default"
                        >
                          <Select size="large">
                            <Select.Option value="percentage">Persentase (%)</Select.Option>
                            <Select.Option value="fixed">Nominal Tetap (Berdasarkan Paket)</Select.Option>
                            <Select.Option value="flat">Bonus Flat (Per Akun Pendaftar)</Select.Option>
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="sales_default_commission_value"
                          label="Nilai Komisi Default"
                        >
                          <InputNumber style={{ width: '100%' }} min={0} size="large" placeholder="Contoh: 10 atau 50000" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ),
              },
              {
                key: 'firebase',
                label: (
                  <span>
                    <NotificationOutlined />
                    Firebase FCM
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Kredensial Firebase Cloud Messaging (FCM)</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Masukkan konten JSON Service Account Firebase Admin SDK untuk mengirim notifikasi push. Anda bisa mendapatkan file ini dari Firebase Console &gt; Project Settings &gt; Service Accounts &gt; Generate New Private Key.
                    </Paragraph>
                    <Divider />
                    <Form.Item
                      name="firebase_credentials"
                      label="JSON Service Account Credentials"
                      rules={[{ required: false }]}
                    >
                      <TextArea rows={10} placeholder='{ "type": "service_account", "project_id": "...", "private_key": "...", ... }' style={{ fontSize: 13, fontFamily: 'monospace' }} />
                    </Form.Item>
                  </div>
                ),
              },
              {
                key: 'legal',
                label: (
                  <span>
                    <FileTextOutlined />
                    Bantuan & Kebijakan Privasi
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Manajemen Halaman Bantuan & Privasi</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Tulis instruksi bantuan/FAQ serta kebijakan privasi global platform. Konten ini langsung terintegrasi ke halaman login, register, dan menu pengaturan di Web Panel & Mobile App.
                    </Paragraph>
                    <Divider />
                    
                    <Row gutter={24}>
                      <Col xs={24} lg={12}>
                        <Card title="Halaman Bantuan & FAQ" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="help_content"
                            label="Konten Bantuan (Mendukung Teks / Markdown)"
                          >
                            <TextArea rows={12} placeholder="Tulis panduan bantuan di sini..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                          </Form.Item>
                        </Card>
                      </Col>
                      
                      <Col xs={24} lg={12}>
                        <Card title="Kebijakan Privasi (Privacy Policy)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="privacy_policy_content"
                            label="Konten Kebijakan Privasi"
                          >
                            <TextArea rows={12} placeholder="Tulis kebijakan privasi platform di sini..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                          </Form.Item>
                        </Card>
                      </Col>
                    </Row>

                    <Row gutter={24}>
                      <Col xs={24} lg={12}>
                        <Card title="Tentang Kami (About Us)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="about_us_content"
                            label="Konten Tentang Kami (Mendukung Teks / Markdown)"
                          >
                            <TextArea rows={12} placeholder="Tulis deskripsi Tentang Kami..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                          </Form.Item>
                        </Card>
                      </Col>
                      
                      <Col xs={24} lg={12}>
                        <Card title="Hubungi Kami (Contact Us)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Form.Item
                            name="contact_us_content"
                            label="Konten Hubungi Kami (Mendukung Teks / Markdown)"
                          >
                            <TextArea rows={12} placeholder="Tulis info Hubungi Kami..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                          </Form.Item>
                        </Card>
                      </Col>
                    </Row>

                    <Card title="Dukungan Customer Support (Kontak CS Aplikasi)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                      <Row gutter={16}>
                        <Col xs={24} md={12}>
                          <Form.Item
                            name="support_whatsapp"
                            label="WhatsApp Support (Format: 6281234567890)"
                          >
                            <Input placeholder="6281234567890" style={{ fontSize: 13 }} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item
                            name="support_email"
                            label="Email Support"
                          >
                            <Input placeholder="support@inkasir.com" style={{ fontSize: 13 }} />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Card>

                    {/* Previews */}
                    <Row gutter={24} style={{ marginTop: 8 }}>
                      <Col xs={24} lg={12}>
                        <Card title="📱 Live Preview Bantuan (Tampilan Aplikasi)" style={{ borderRadius: 10, backgroundColor: '#FAF8F5', borderColor: '#E6D8CE', marginBottom: 24 }}>
                          <div style={{ maxHeight: 200, overflowY: 'auto', padding: 8, whiteSpace: 'pre-wrap', fontSize: 12, color: '#5C4A41', lineHeight: '20px' }}>
                            {helpVal || <Text type="secondary">Belum ada konten...</Text>}
                          </div>
                        </Card>
                      </Col>
                      <Col xs={24} lg={12}>
                        <Card title="📱 Live Preview Privasi (Tampilan Aplikasi)" style={{ borderRadius: 10, backgroundColor: '#FAF8F5', borderColor: '#E6D8CE', marginBottom: 24 }}>
                          <div style={{ maxHeight: 200, overflowY: 'auto', padding: 8, whiteSpace: 'pre-wrap', fontSize: 12, color: '#5C4A41', lineHeight: '20px' }}>
                            {privacyVal || <Text type="secondary">Belum ada konten...</Text>}
                          </div>
                        </Card>
                      </Col>
                    </Row>

                    <Row gutter={24}>
                      <Col xs={24} lg={12}>
                        <Card title="💻 Live Preview Tentang Kami" style={{ borderRadius: 10, backgroundColor: '#FAF8F5', borderColor: '#E6D8CE', marginBottom: 24 }}>
                          <div style={{ maxHeight: 200, overflowY: 'auto', padding: 8, whiteSpace: 'pre-wrap', fontSize: 12, color: '#5C4A41', lineHeight: '20px' }}>
                            {aboutUsVal || <Text type="secondary">Belum ada konten...</Text>}
                          </div>
                        </Card>
                      </Col>
                      <Col xs={24} lg={12}>
                        <Card title="💻 Live Preview Hubungi Kami" style={{ borderRadius: 10, backgroundColor: '#FAF8F5', borderColor: '#E6D8CE', marginBottom: 24 }}>
                          <div style={{ maxHeight: 200, overflowY: 'auto', padding: 8, whiteSpace: 'pre-wrap', fontSize: 12, color: '#5C4A41', lineHeight: '20px' }}>
                            {contactUsVal || <Text type="secondary">Belum ada konten...</Text>}
                          </div>
                        </Card>
                      </Col>
                    </Row>
                  </div>
                )
              },
              
              
              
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
