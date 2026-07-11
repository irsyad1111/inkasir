import { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Tabs, Upload, message, Row, Col, Divider, Typography, Switch, Select, InputNumber, Modal, Alert } from 'antd';
import { LoadingOutlined, PlusOutlined, SettingOutlined, ApiOutlined, CreditCardOutlined, AppstoreOutlined, UserOutlined, FileTextOutlined, NotificationOutlined, MobileOutlined, PoweroffOutlined, SyncOutlined, CheckCircleOutlined, WarningOutlined, QuestionCircleOutlined, HistoryOutlined, DeleteOutlined } from '@ant-design/icons';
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
  const [testingMidtrans, setTestingMidtrans] = useState(false);
  const [midtransTestResult, setMidtransTestResult] = useState(null); // { success, message, hint }
  const [testingTripay, setTestingTripay] = useState(false);
  const [tripayTestResult, setTripayTestResult] = useState(null); // { success, message, hint }
  
  // Realtime Markdown Preview States
  const [helpVal, setHelpVal] = useState('');
  const [privacyVal, setPrivacyVal] = useState('');
  const [aboutUsVal, setAboutUsVal] = useState('');
  const [contactUsVal, setContactUsVal] = useState('');

  // Data Cleanup States & Actions
  const [cleanupType, setCleanupType] = useState(null);
  const [cleanupVisible, setCleanupVisible] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [userCodeInput, setUserCodeInput] = useState('');
  const [cleaning, setCleaning] = useState(false);

  const triggerCleanup = (type) => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setCleanupType(type);
    setVerificationCode(code);
    setUserCodeInput('');
    setCleanupVisible(true);
  };

  const handleExecuteCleanup = async () => {
    if (userCodeInput !== verificationCode) {
      message.error('Kode verifikasi salah! Silakan coba lagi.');
      return;
    }

    setCleaning(true);
    try {
      const endpoint = cleanupType === 'tenants-users' 
        ? '/super-admin/system-settings/cleanup/tenants-users' 
        : '/super-admin/system-settings/cleanup/products-transactions';
      
      const { data } = await axios.post(endpoint);
      if (data.success) {
        message.success(data.message);
        setCleanupVisible(false);
      } else {
        message.error(data.message || 'Gagal membersihkan data.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Terjadi kesalahan sistem saat membersihkan data.');
    } finally {
      setCleaning(false);
    }
  };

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

  // Test Midtrans connection
  const handleTestMidtrans = async () => {
    setTestingMidtrans(true);
    setMidtransTestResult(null);
    try {
      const { data } = await axios.post('/super-admin/system-settings/test-midtrans');
      setMidtransTestResult({ success: true, message: data.message });
    } catch (err) {
      const data = err.response?.data;
      setMidtransTestResult({
        success: false,
        message: data?.message || 'Gagal terhubung ke Midtrans.',
        hint: data?.hint || null,
      });
    } finally {
      setTestingMidtrans(false);
    }
  };

  // Test Tripay connection
  const handleTestTripay = async () => {
    setTestingTripay(true);
    setTripayTestResult(null);
    try {
      const { data } = await axios.post('/super-admin/system-settings/test-tripay');
      setTripayTestResult({ success: true, message: data.message });
    } catch (err) {
      const data = err.response?.data;
      setTripayTestResult({
        success: false,
        message: data?.message || 'Gagal terhubung ke Tripay.',
        hint: data?.hint || null,
      });
    } finally {
      setTestingTripay(false);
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
            destroyInactiveTabPane={false}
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
              /* {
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
                    <Divider style={{ margin: '24px 0' }} />
                    <Title level={5} style={{ marginBottom: 8 }}>RapidAPI Game ID Validator (check-id-game1)</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 20 }}>
                      Digunakan untuk memvalidasi Game ID dan mengambil Nickname player secara realtime sebelum transaksi PPOB Game diproses di Kasir.
                    </Paragraph>
                    <Row gutter={16}>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="rapidapi_key"
                          label="RapidAPI Key (X-RapidAPI-Key)"
                        >
                          <Input.Password placeholder="Masukkan X-RapidAPI-Key Anda" size="large" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="rapidapi_host"
                          label="RapidAPI Host"
                        >
                          <Input placeholder="Contoh: check-id-game1.p.rapidapi.com" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ),
              }, */
              
              {
                key: 'payment',
                label: (
                  <span>
                    <CreditCardOutlined />
                    Payment Gateway
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Pilihan Payment Gateway SaaS & Modul</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Pilih payment gateway aktif yang digunakan oleh pelanggan untuk membayar tagihan langganan bulanan/tahunan (SaaS) dan modul.
                    </Paragraph>
                    <Divider />

                    <Title level={5} style={{ marginBottom: 12, color: '#475569' }}>Status Gateway</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                      Aktifkan atau matikan masing-masing payment gateway secara mandiri. Pelanggan dapat memilih salah satu dari gateway yang diaktifkan saat checkout.
                    </Paragraph>
                    <Row gutter={16} style={{ marginBottom: 24 }}>
                      <Col xs={12} sm={6}>
                        <Form.Item
                          name="payment_gateway_duitku_enabled"
                          label="Duitku Gateway"
                          valuePropName="checked"
                          normalize={(value) => value ? '1' : '0'}
                          getValueProps={(value) => ({ checked: value === '1' })}
                        >
                          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Form.Item
                          name="payment_gateway_midtrans_enabled"
                          label="Midtrans Gateway"
                          valuePropName="checked"
                          normalize={(value) => value ? '1' : '0'}
                          getValueProps={(value) => ({ checked: value === '1' })}
                        >
                          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Form.Item
                          name="payment_gateway_tripay_enabled"
                          label="Tripay Gateway"
                          valuePropName="checked"
                          normalize={(value) => value ? '1' : '0'}
                          getValueProps={(value) => ({ checked: value === '1' })}
                        >
                          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Form.Item
                          name="payment_gateway_manual_enabled"
                          label="Manual Transfer"
                          valuePropName="checked"
                          normalize={(value) => value ? '1' : '0'}
                          getValueProps={(value) => ({ checked: value === '1' })}
                        >
                          <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" size="large" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Divider />
                    
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item
                          name="active_payment_gateway"
                          label="Payment Gateway Default"
                          extra="Digunakan sebagai gateway default jika gateway yang dipilih pelanggan sedang tidak aktif."
                          rules={[{ required: true, message: 'Harap pilih payment gateway!' }]}
                        >
                          <Select size="large" style={{ width: '100%' }}>
                            <Select.Option value="duitku">Duitku (Otomatis)</Select.Option>
                            <Select.Option value="midtrans">Midtrans (Otomatis)</Select.Option>
                            <Select.Option value="tripay">Tripay (Otomatis)</Select.Option>
                            <Select.Option value="manual">Manual Transfer Bank (Manual)</Select.Option>
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          name="qris_withdrawal_fee"
                          label="Biaya Penarikan Saldo QRIS Toko (Rp)"
                          extra="Biaya admin flat (Rupiah) yang dipotong setiap kali merchant melakukan penarikan saldo QRIS."
                          rules={[{ required: true, message: 'Harap isi biaya penarikan saldo!' }]}
                        >
                          <Input size="large" type="number" placeholder="Contoh: 5000" style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Divider style={{ margin: '16px 0' }} />

                    <Form.Item noStyle dependencies={['payment_gateway_duitku_enabled']}>
                      {({ getFieldValue }) => {
                        const enabled = getFieldValue('payment_gateway_duitku_enabled');
                        if (enabled !== '1') return null;

                        return (
                          <div style={{ background: '#f8fafc', padding: '24px', borderRadius: 12, border: '1px solid #e2e8f0', marginBottom: 24 }}>
                            <Title level={5} style={{ marginBottom: 16, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }}></span>
                              Konfigurasi Duitku Gateway
                            </Title>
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
                        );
                      }}
                    </Form.Item>

                    <Form.Item noStyle dependencies={['payment_gateway_midtrans_enabled']}>
                      {({ getFieldValue }) => {
                        const enabled = getFieldValue('payment_gateway_midtrans_enabled');
                        if (enabled !== '1') return null;

                        return (
                          <div style={{ background: '#f8fafc', padding: '24px', borderRadius: 12, border: '1px solid #e2e8f0', marginBottom: 24 }}>
                            <Title level={5} style={{ marginBottom: 16, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }}></span>
                              Konfigurasi Midtrans Gateway
                            </Title>
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  name="midtrans_merchant_id"
                                  label="Midtrans Merchant ID"
                                  rules={[{ required: false }]}
                                >
                                  <Input placeholder="Contoh: G123456789" size="large" />
                                </Form.Item>
                              </Col>
                            </Row>
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  name="midtrans_client_key"
                                  label="Midtrans Client Key"
                                  rules={[{ required: false }]}
                                >
                                  <Input placeholder="Client Key dari dashboard Midtrans" size="large" />
                                </Form.Item>
                              </Col>
                            </Row>
                            <Row gutter={16}>
                              <Col xs={24} md={16}>
                                <Form.Item
                                  name="midtrans_server_key"
                                  label="Midtrans Server Key"
                                  rules={[{ required: false }]}
                                >
                                  <Input.Password placeholder="Server Key dari dashboard Midtrans" size="large" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={8}>
                                <Form.Item
                                  name="midtrans_sandbox"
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

                            <div style={{ marginTop: 8 }}>
                              <Button
                                icon={<ApiOutlined />}
                                loading={testingMidtrans}
                                onClick={handleTestMidtrans}
                                size="large"
                                style={{ borderRadius: 8, fontWeight: 700, background: '#1677ff', color: '#fff', border: 'none' }}
                              >
                                {testingMidtrans ? 'Menguji Koneksi...' : '⚡ Test Koneksi Midtrans'}
                              </Button>
                              {midtransTestResult && (
                                <div style={{
                                  marginTop: 12, padding: '10px 16px', borderRadius: 8,
                                  background: midtransTestResult.success ? '#f6ffed' : '#fff2f0',
                                  border: `1px solid ${midtransTestResult.success ? '#b7eb8f' : '#ffa39e'}`,
                                  color: midtransTestResult.success ? '#389e0d' : '#cf1322',
                                  fontSize: 13, fontWeight: 600,
                                }}>
                                  {midtransTestResult.success ? '✅ ' : '❌ '}{midtransTestResult.message}
                                  {midtransTestResult.hint && (
                                    <div style={{ marginTop: 4, fontWeight: 400, color: '#8c8c8c', fontSize: 12 }}>
                                      💡 {midtransTestResult.hint}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      }}
                    </Form.Item>

                    <Form.Item noStyle dependencies={['payment_gateway_tripay_enabled']}>
                      {({ getFieldValue }) => {
                        const enabled = getFieldValue('payment_gateway_tripay_enabled');
                        if (enabled !== '1') return null;

                        return (
                          <div style={{ background: '#f8fafc', padding: '24px', borderRadius: 12, border: '1px solid #e2e8f0', marginBottom: 24 }}>
                            <Title level={5} style={{ marginBottom: 16, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }}></span>
                              Konfigurasi Tripay Gateway
                            </Title>
                            <Row gutter={16}>
                              <Col xs={24} md={12}>
                                <Form.Item
                                  name="tripay_merchant_code"
                                  label="Tripay Merchant Code"
                                  rules={[{ required: false }]}
                                >
                                  <Input placeholder="Contoh: T12345" size="large" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={12}>
                                <Form.Item
                                  name="tripay_sandbox"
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
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  name="tripay_api_key"
                                  label="Tripay API Key"
                                  rules={[{ required: false }]}
                                >
                                  <Input.Password placeholder="API Key dari dashboard Tripay" size="large" />
                                </Form.Item>
                              </Col>
                            </Row>
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  name="tripay_private_key"
                                  label="Tripay Private Key"
                                  rules={[{ required: false }]}
                                >
                                  <Input.Password placeholder="Private Key dari dashboard Tripay" size="large" />
                                </Form.Item>
                              </Col>
                            </Row>

                            <div style={{ marginTop: 8 }}>
                              <Button
                                icon={<ApiOutlined />}
                                loading={testingTripay}
                                onClick={handleTestTripay}
                                size="large"
                                style={{ borderRadius: 8, fontWeight: 700, background: '#1677ff', color: '#fff', border: 'none' }}
                              >
                                {testingTripay ? 'Menguji Koneksi...' : '⚡ Test Koneksi Tripay'}
                              </Button>
                              {tripayTestResult && (
                                <div style={{
                                  marginTop: 12, padding: '10px 16px', borderRadius: 8,
                                  background: tripayTestResult.success ? '#f6ffed' : '#fff2f0',
                                  border: `1px solid ${tripayTestResult.success ? '#b7eb8f' : '#ffa39e'}`,
                                  color: tripayTestResult.success ? '#389e0d' : '#cf1322',
                                  fontSize: 13, fontWeight: 600,
                                }}>
                                  {tripayTestResult.success ? '✅ ' : '❌ '}{tripayTestResult.message}
                                  {tripayTestResult.hint && (
                                    <div style={{ marginTop: 4, fontWeight: 400, color: '#8c8c8c', fontSize: 12 }}>
                                      💡 {tripayTestResult.hint}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      }}
                    </Form.Item>

                    <Form.Item noStyle dependencies={['payment_gateway_manual_enabled']}>
                      {({ getFieldValue }) => {
                        const enabled = getFieldValue('payment_gateway_manual_enabled');
                        if (enabled !== '1') return null;

                        return (
                          <div style={{ background: '#f8fafc', padding: '24px', borderRadius: 12, border: '1px solid #e2e8f0', marginBottom: 24 }}>
                            <Title level={5} style={{ marginBottom: 16, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e' }}></span>
                              Konfigurasi Transfer Manual
                            </Title>
                            <Row gutter={16}>
                              <Col span={24}>
                                <Form.Item
                                  name="manual_payment_instructions"
                                  label="Petunjuk Pembayaran Manual & Rekening Bank"
                                  extra="Tuliskan petunjuk transfer bank, nomor rekening, atas nama, dan instruksi konfirmasi secara jelas. Mendukung format teks baris baru."
                                  rules={[{ required: true, message: 'Petunjuk pembayaran manual tidak boleh kosong!' }]}
                                >
                                  <TextArea placeholder="Contoh: transfer ke Rekening BCA 1234..." autoSize={{ minRows: 6, maxRows: 12 }} size="large" />
                                </Form.Item>
                              </Col>
                            </Row>
                          </div>
                        );
                      }}
                    </Form.Item>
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
              {
                key: 'cleanup',
                label: (
                  <span>
                    <DeleteOutlined style={{ color: '#ff4d4f' }} />
                    <span style={{ color: '#ff4d4f', fontWeight: 600 }}>Bersih-bersih Data</span>
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8, color: '#ff4d4f' }}>
                      <WarningOutlined style={{ marginRight: 8 }} />
                      Pusat Pembersihan & Reset Data Sistem
                    </Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Fitur ini digunakan oleh Superadmin untuk membersihkan data database secara massal. Tindakan ini bersifat <strong>IRREVERSIBLE</strong> (tidak dapat dibatalkan). Harap berhati-hati sebelum melakukan aksi.
                    </Paragraph>
                    <Divider />

                    <Row gutter={[24, 24]}>
                      <Col xs={24} md={12}>
                        <Card 
                          title={<span style={{ color: '#d9363e' }}>🧹 Reset Semua Toko + User</span>}
                          bordered={true}
                          style={{ borderRadius: 12, borderColor: '#ffccc7', background: '#fff2f0' }}
                        >
                          <p style={{ fontSize: 13, color: '#434343', lineHeight: '20px', minHeight: 60 }}>
                            Tindakan ini akan menghapus <strong>seluruh data penyewa (tenants/stores)</strong> beserta seluruh pengguna (users) cabang, karyawan, absensi, transaksi, dan produk mereka dari sistem. Akun Superadmin tetap aman.
                          </p>
                          <Button 
                            type="primary" 
                            danger 
                            size="large"
                            onClick={() => triggerCleanup('tenants-users')}
                            style={{ width: '100%', fontWeight: 700, borderRadius: 8, marginTop: 16 }}
                          >
                            Hapus Semua Toko & User
                          </Button>
                        </Card>
                      </Col>

                      <Col xs={24} md={12}>
                        <Card 
                          title={<span style={{ color: '#d9363e' }}>📦 Reset Katalog Produk & Transaksi</span>}
                          bordered={true}
                          style={{ borderRadius: 12, borderColor: '#ffd591', background: '#fffbe6' }}
                        >
                          <p style={{ fontSize: 13, color: '#434343', lineHeight: '20px', minHeight: 60 }}>
                            Tindakan ini akan menghapus seluruh data <strong>katalog produk, stok produk, riwayat mutasi stok, serta seluruh log transaksi penjualan/kasir</strong> dari semua toko. Akun toko dan user tetap utuh.
                          </p>
                          <Button 
                            type="primary" 
                            danger
                            ghost
                            size="large"
                            onClick={() => triggerCleanup('products-transactions')}
                            style={{ width: '100%', fontWeight: 700, borderRadius: 8, marginTop: 16 }}
                          >
                            Reset Produk & Transaksi
                          </Button>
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

      <Modal
        title={<span style={{ color: '#ff4d4f', fontWeight: 800 }}><WarningOutlined /> Verifikasi Penghapusan Data</span>}
        open={cleanupVisible}
        onOk={handleExecuteCleanup}
        onCancel={() => setCleanupVisible(false)}
        confirmLoading={cleaning}
        okText="Ya, Hapus Permanen"
        cancelText="Batal"
        okButtonProps={{ danger: true, size: 'large', style: { borderRadius: 8 } }}
        cancelButtonProps={{ size: 'large', style: { borderRadius: 8 } }}
      >
        <div style={{ padding: '8px 0' }}>
          <Alert
            message="⚠️ PERINGATAN KERAS"
            description="Tindakan ini tidak dapat dibatalkan (IRREVERSIBLE). Seluruh data yang dihapus akan hilang selamanya dari database."
            type="error"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />
          <p style={{ fontSize: 13, color: '#434343' }}>
            Untuk mengonfirmasi tindakan ini, masukkan kode verifikasi berikut:
          </p>
          <div style={{ background: '#f5f5f5', border: '1px solid #d9d9d9', borderRadius: 8, padding: '12px 0', textAlign: 'center', margin: '12px 0', letterSpacing: 4, fontSize: 24, fontWeight: 900, color: '#141414', fontFamily: 'monospace' }}>
            {verificationCode}
          </div>
          <Input
            placeholder="Masukkan kode verifikasi di atas"
            value={userCodeInput}
            onChange={(e) => setUserCodeInput(e.target.value.toUpperCase())}
            size="large"
            style={{ borderRadius: 8, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}
          />
        </div>
      </Modal>
    </div>
  );
}
