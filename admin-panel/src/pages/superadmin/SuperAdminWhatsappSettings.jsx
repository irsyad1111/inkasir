import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, message, Typography, Row, Col, Divider, Switch, Tabs, Select } from 'antd';
const { Title, Paragraph } = Typography;
import { NotificationOutlined, MessageOutlined, MailOutlined, CheckCircleOutlined, SettingOutlined } from '@ant-design/icons';
import axios from 'axios';

const { TextArea } = Input;

export default function SuperAdminWhatsappSettings() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({});
  const [whatsappGateway, setWhatsappGateway] = useState('inwhatsapp');
  const [inwhatsappUrl, setInwhatsappUrl] = useState('https://inwhatsapp.inkasir.com');
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [connectionInfo, setConnectionInfo] = useState(null);
  const [iframeKey, setIframeKey] = useState(Date.now());
  const [testingWhatsapp, setTestingWhatsapp] = useState(false);
  const [testWhatsappPhone, setTestWhatsappPhone] = useState('');
  const [testWhatsappMode, setTestWhatsappMode] = useState('template');
  const [testWhatsappResult, setTestWhatsappResult] = useState(null);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/system-settings');
      setSettings(data);
      form.setFieldsValue(data);
      if (data.inwhatsapp_url) {
        setInwhatsappUrl(data.inwhatsapp_url);
      }
      if (data.whatsapp_gateway) {
        setWhatsappGateway(data.whatsapp_gateway);
      }
    } catch (error) {
      message.error('Gagal mengambil pengaturan');
    } finally {
      setLoading(false);
    }
  };

  const checkInWhatsAppStatus = async () => {
    setCheckingConnection(true);
    setIframeKey(Date.now());
    try {
      const { data } = await axios.get('/super-admin/inwhatsapp/status');
      setConnectionInfo(data);
    } catch (error) {
      console.error('Failed to check InWhatsApp status:', error);
    } finally {
      setCheckingConnection(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    if (whatsappGateway === 'inwhatsapp' && inwhatsappUrl) {
      checkInWhatsAppStatus();
    }
  }, [whatsappGateway, inwhatsappUrl]);

  const handleSave = async (values) => {
    setSaving(true);
    try {
      const payload = { ...settings, ...values };
      await axios.put('/super-admin/system-settings', payload);
      message.success('Pengaturan notifikasi berhasil disimpan');
      setSettings(payload);
      if (values.inwhatsapp_url) {
        setInwhatsappUrl(values.inwhatsapp_url);
      }
      setTimeout(() => checkInWhatsAppStatus(), 1000);
      window.dispatchEvent(new Event('app-settings-updated'));
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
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

  const handleLogoutInWhatsApp = async () => {
    try {
      const { data } = await axios.post('/super-admin/system-settings/logout-whatsapp');
      message.success(data.message || 'Berhasil logout sesi WhatsApp');
      checkInWhatsAppStatus();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal melakukan logout sesi WhatsApp');
    }
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#1F2937' }}>
          <MessageOutlined style={{ marginRight: 8, color: '#FF4D4F' }} /> WhatsApp & Notifikasi
        </Title>
        <Paragraph type="secondary" style={{ fontSize: 14 }}>
          Konfigurasi WhatsApp Gateway, API resmi Meta, dan templat pengiriman pesan/email sistem.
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
          onValuesChange={(changed) => {
            if (changed.whatsapp_gateway !== undefined) setWhatsappGateway(changed.whatsapp_gateway);
          }}
        >
          <Tabs
            defaultActiveKey="gateway"
            type="line"
            items={[
              {
                key: 'gateway',
                label: (
                  <span>
                    <MessageOutlined />
                    WhatsApp Gateway
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Card style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                      <Form.Item
                        name="whatsapp_gateway"
                        label="WhatsApp Gateway yang Aktif"
                        tooltip="Pilih jenis WhatsApp gateway yang digunakan sistem untuk mengirimkan pesan billing/OTP/tagihan."
                        rules={[{ required: true, message: 'Pilihan gateway wajib diisi!' }]}
                      >
                        <Select size="large">
                          <Select.Option value="inwhatsapp">InWhatsApp (Non-Official / Web-Based QR Scan)</Select.Option>
                          <Select.Option value="meta">WhatsApp Cloud API (Resmi Meta / Token-Based)</Select.Option>
                        </Select>
                      </Form.Item>
                    </Card>

                    {whatsappGateway === 'inwhatsapp' ? (
                      <>
                        <Card title="Pengaturan InWhatsApp Gateway (Sistem)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                            InWhatsApp Gateway digunakan oleh sistem (Super Admin) untuk mengirimkan pesan WhatsApp ke pemilik toko (billing, aktivasi paket, pengingat, dll).
                          </Paragraph>
                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="inwhatsapp_url"
                                label="URL Server Gateway InWhatsApp"
                                rules={[
                                  { required: whatsappGateway === 'inwhatsapp', message: 'URL Server Gateway wajib diisi!' },
                                  { type: 'url', message: 'Format URL tidak valid!' }
                                ]}
                              >
                                <Input placeholder="Contoh: https://inwhatsapp.inkasir.com" size="large" />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="inwhatsapp_api_key"
                                label="API Key / Secret Token InWhatsApp"
                                rules={[{ required: whatsappGateway === 'inwhatsapp', message: 'API Key wajib diisi!' }]}
                              >
                                <Input.Password placeholder="Masukkan API Key / token rahasia..." size="large" />
                              </Form.Item>
                            </Col>
                          </Row>
                        </Card>

                        <Card title="Koneksi WhatsApp Sistem (QR Scan)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                            Pindai QR code di bawah ini menggunakan aplikasi WhatsApp di ponsel admin/sistem untuk mengaktifkan fitur pengiriman pesan WhatsApp otomatis dari platform (Sesi: <code>superadmin</code>).
                          </Paragraph>
                          <Row gutter={24} align="middle">
                            <Col xs={24} md={12} style={{ textAlign: 'center', marginBottom: 20 }}>
                              <div style={{ background: '#F9FAFB', border: '1px dashed #D1D5DB', borderRadius: 12, padding: 16, minHeight: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {connectionInfo?.qrCode ? (
                                  <iframe 
                                    key={iframeKey}
                                    src={`${inwhatsappUrl}/qr-iframe?sessionId=superadmin`} 
                                    style={{ border: 'none', width: '220px', height: '220px', overflow: 'hidden' }}
                                    title="Scan QR Code InWhatsApp"
                                  />
                                ) : connectionInfo?.status === 'connected' ? (
                                  <div style={{ padding: '24px 0' }}>
                                    <CheckCircleOutlined style={{ fontSize: '48px', color: '#10B981', marginBottom: '16px' }} />
                                    <h4 style={{ margin: 0, fontWeight: '700' }}>WhatsApp Terkoneksi</h4>
                                    <p style={{ color: '#4B5563', fontSize: '13px', marginTop: '8px' }}>
                                      Sistem siap mengirimkan notifikasi.
                                    </p>
                                    <Button 
                                      danger 
                                      onClick={handleLogoutInWhatsApp} 
                                      style={{ marginTop: '16px', borderRadius: '6px' }}
                                    >
                                      Putuskan Koneksi (Logout)
                                    </Button>
                                  </div>
                                ) : (
                                  <div>
                                    <p style={{ color: '#9CA3AF' }}>Mengambil status koneksi...</p>
                                    <Button 
                                      type="dashed" 
                                      onClick={checkInWhatsAppStatus} 
                                      loading={checkingConnection}
                                    >
                                      Muat Ulang
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </Col>
                            <Col xs={24} md={12}>
                              <div style={{ background: '#FFFBEB', border: '1px solid #FEF3C7', borderRadius: 10, padding: 16 }}>
                                <h5 style={{ color: '#B45309', fontWeight: '700', margin: '0 0 8px 0', fontSize: '14px' }}>Petunjuk Pindai QR:</h5>
                                <ol style={{ paddingLeft: '20px', margin: 0, fontSize: '13px', color: '#78350F', lineHeight: '1.6' }}>
                                  <li>Buka aplikasi WhatsApp di HP Anda.</li>
                                  <li>Pilih Menu (titik tiga) lalu pilih <strong>Perangkat Tertaut</strong>.</li>
                                  <li>Klik <strong>Tautkan Perangkat</strong>.</li>
                                  <li>Arahkan kamera HP ke QR Code di sebelah kiri hingga sukses terhubung.</li>
                                  <li>Koneksi selesai! Sistem kini dapat mengirim WhatsApp otomatis.</li>
                                </ol>
                              </div>
                            </Col>
                          </Row>
                        </Card>
                      </>
                    ) : (
                      <>
                        <Card title="Pengaturan WhatsApp Cloud API (Resmi Meta)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                            Gunakan layanan resmi Meta WhatsApp Business Platform untuk mengirimkan pesan WhatsApp otomatis. Anda harus mendaftarkan aplikasi di Meta for Developers dan mendapatkan credentials di bawah ini.
                          </Paragraph>
                          <Row gutter={16}>
                            <Col span={24}>
                              <Form.Item
                                name="meta_whatsapp_token"
                                label="Meta Permanent Access Token (System User Token)"
                                rules={[{ required: whatsappGateway === 'meta', message: 'Meta Access Token wajib diisi!' }]}
                              >
                                <Input.Password placeholder="EAAG..." size="large" />
                              </Form.Item>
                            </Col>
                          </Row>
                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="meta_whatsapp_phone_number_id"
                                label="Phone Number ID"
                                rules={[{ required: whatsappGateway === 'meta', message: 'Phone Number ID wajib diisi!' }]}
                              >
                                <Input placeholder="Contoh: 103948576829103" size="large" />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="meta_whatsapp_waba_id"
                                label="WhatsApp Business Account (WABA) ID"
                              >
                                <Input placeholder="Contoh: 284930283726192" size="large" />
                              </Form.Item>
                            </Col>
                          </Row>
                        </Card>

                        <Card title="Konfigurasi Webhook Meta (WABA)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                            Meta membutuhkan verifikasi Webhook agar sistem dapat menerima notifikasi status pengiriman pesan (delivery reports) dan pesan masuk. Salin data berikut ke panel aplikasi Meta Developer Anda.
                          </Paragraph>
                          
                          <Row gutter={16}>
                            <Col span={24}>
                              <Form.Item
                                name="meta_whatsapp_verify_token"
                                label="Verification Token Webhook (Bebas / Buat Sendiri)"
                                extra="Gunakan token ini untuk verifikasi saat mendaftarkan Webhook di Meta Developer Dashboard."
                                rules={[{ required: whatsappGateway === 'meta', message: 'Verification Token wajib diisi!' }]}
                              >
                                <Input placeholder="Contoh: inkasir_waba_secret" size="large" />
                              </Form.Item>
                            </Col>
                          </Row>

                          <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: 16, marginTop: 12 }}>
                            <h5 style={{ fontWeight: '700', margin: '0 0 12px 0', fontSize: '13px', color: '#1E293B' }}>
                              Langkah Pengaturan di Meta Developer Console:
                            </h5>
                            <ol style={{ paddingLeft: '20px', margin: '0 0 16px 0', fontSize: '12px', color: '#475569', lineHeight: '1.8' }}>
                              <li>Buka Meta Developer App Dashboard Anda.</li>
                              <li>Pilih produk <strong>WhatsApp</strong> &gt; <strong>Configuration</strong> di menu samping kiri.</li>
                              <li>Cari bagian <strong>Webhook</strong>, klik tombol <strong>Edit</strong> atau <strong>Configure a webhook</strong>.</li>
                              <li>Salin dan tempel data di bawah ini pada form Meta:</li>
                            </ol>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                              <div>
                                <span style={{ fontSize: 11, color: '#64748B', display: 'block', fontWeight: 600 }}>URL CALLBACK</span>
                                <Typography.Text copyable style={{ fontSize: 13, background: '#FFF', padding: '6px 12px', border: '1px solid #CBD5E1', borderRadius: 4, display: 'inline-block', width: '100%', fontFamily: 'monospace' }}>
                                  {window.location.origin + '/api/webhook/whatsapp'}
                                </Typography.Text>
                              </div>
                              
                              <div>
                                <span style={{ fontSize: 11, color: '#64748B', display: 'block', fontWeight: 600 }}>VERIFIKASI TOKEN (VERIFY TOKEN)</span>
                                <Form.Item shouldUpdate={(prev, curr) => prev.meta_whatsapp_verify_token !== curr.meta_whatsapp_verify_token} noStyle>
                                  {({ getFieldValue }) => (
                                    <Typography.Text copyable style={{ fontSize: 13, background: '#FFF', padding: '6px 12px', border: '1px solid #CBD5E1', borderRadius: 4, display: 'inline-block', width: '100%', fontFamily: 'monospace' }}>
                                      {getFieldValue('meta_whatsapp_verify_token') || 'inkasir_waba_secret'}
                                    </Typography.Text>
                                  )}
                                </Form.Item>
                              </div>
                            </div>
                            
                            <div style={{ marginTop: 16, fontSize: '12px', color: '#0F766E', background: '#F0FDFA', border: '1px solid #CCFBF1', padding: '10px 14px', borderRadius: 6 }}>
                              <strong>Tips Langganan:</strong> Setelah verifikasi sukses, klik <strong>Manage</strong> di samping webhook fields dan pilih <strong>subscribe</strong> pada field <code>messages</code> agar sistem dapat menangkap callback pesan masuk.
                            </div>
                          </div>
                        </Card>

                        <Card title="Status WhatsApp Cloud API" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                          <div style={{ textAlign: 'center', padding: '24px' }}>
                            <CheckCircleOutlined style={{ fontSize: '48px', color: '#10B981', marginBottom: '16px' }} />
                            <h4 style={{ margin: 0, fontWeight: '700' }}>WhatsApp Cloud API Aktif</h4>
                            <p style={{ color: '#6B7280', fontSize: '13px', marginTop: '8px' }}>
                              Platform disetel menggunakan API Resmi Meta. Tidak diperlukan pemindaian QR code untuk sistem.
                            </p>
                          </div>
                        </Card>
                      </>
                    )}

                    <Card title="Uji Coba Kirim Pesan WhatsApp (Sistem)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                      <Paragraph type="secondary" style={{ marginBottom: 16 }}>
                        Masukkan nomor tujuan untuk menguji pengiriman pesan WhatsApp menggunakan gateway yang aktif saat ini. Simpan pengaturan terlebih dahulu sebelum melakukan pengujian agar kredensial terbaru dapat digunakan.
                      </Paragraph>

                      {whatsappGateway === 'meta' && (
                        <div style={{ marginBottom: 16 }}>
                          <Form.Item label="Metode Pengujian (Akun Sandbox Meta)" required>
                            <Select
                              size="large"
                              value={testWhatsappMode}
                              onChange={(val) => setTestWhatsappMode(val)}
                            >
                              <Select.Option value="template">Template Resmi Meta ("hello_world") - Pasti Masuk</Select.Option>
                              <Select.Option value="text">Pesan Teks Bebas - Membutuhkan Chat Masuk 24 Jam Pertama</Select.Option>
                            </Select>
                            <div style={{ marginTop: 6, fontSize: 12, color: '#8c8c8c' }}>
                              {testWhatsappMode === 'template' ? (
                                <span>Metode ini mengirim template <b>hello_world</b> bawaan Meta. Sangat direkomendasikan untuk uji coba pertama karena pesan langsung masuk tanpa syarat jendela chat 24 jam.</span>
                              ) : (
                                <span>Pengiriman teks bebas ke nomor tujuan hanya akan masuk jika nomor tersebut <b>sudah pernah mengirimkan chat/pesan</b> ke nomor sandbox Anda dalam 24 jam terakhir. Jika belum, Meta akan memblokirnya dengan error <b>131047 (Re-engagement message)</b>.</span>
                              )}
                            </div>
                          </Form.Item>
                        </div>
                      )}
                      <Row gutter={16} align="bottom">
                        <Col xs={24} md={16}>
                          <Form.Item
                            label="Nomor WhatsApp Tujuan (Contoh: 6281234567890)"
                            required
                            style={{ marginBottom: 0 }}
                          >
                            <Input
                              placeholder="Masukkan nomor handphone dengan kode negara (misal: 628...)"
                              size="large"
                              value={testWhatsappPhone}
                              onChange={(e) => setTestWhatsappPhone(e.target.value)}
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Button
                            type="primary"
                            onClick={handleTestWhatsapp}
                            loading={testingWhatsapp}
                            size="large"
                            style={{ width: '100%', borderRadius: 8, fontWeight: 700 }}
                          >
                            Kirim Pesan Uji Coba
                          </Button>
                        </Col>
                      </Row>

                      {testWhatsappResult && (
                        <div style={{
                          marginTop: 16, padding: '10px 16px', borderRadius: 8,
                          background: testWhatsappResult.success ? '#f6ffed' : '#fff2f0',
                          border: `1px solid ${testWhatsappResult.success ? '#b7eb8f' : '#ffa39e'}`,
                          color: testWhatsappResult.success ? '#389e0d' : '#cf1322',
                          fontSize: 13, fontWeight: 600,
                        }}>
                          {testWhatsappResult.message}
                        </div>
                      )}
                    </Card>
                  </div>
                )
              },
              {
                key: 'templates',
                label: (
                  <span>
                    <NotificationOutlined />
                    Templat Notifikasi
                  </span>
                ),
                children: (
                  <div style={{ padding: '16px 0' }}>
                    <Title level={4} style={{ marginBottom: 8 }}>Manajemen Templat Notifikasi</Title>
                    <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                      Kelola templat pesan WhatsApp dan Email yang dikirim otomatis oleh sistem untuk verifikasi OTP, tagihan baru, dan konfirmasi pembayaran.
                    </Paragraph>
                    <Divider />

                    <Card title="Konfigurasi Pengingat Masa Aktif Langganan" style={{ borderRadius: 10, borderColor: '#E6D8CE', backgroundColor: '#FAF8F5', marginBottom: 24 }}>
                      <Form.Item
                        name="subscription_reminder_days"
                        label="Hari Sebelum Jatuh Tempo (Pisahkan dengan koma jika lebih dari satu)"
                        extra="Contoh: 7,3,1 (Artinya pengingat otomatis dikirim pada H-7, H-3, dan H-1 sebelum masa aktif habis)"
                        rules={[{ required: true, message: 'Periode hari pengingat wajib diisi!' }]}
                      >
                        <Input size="large" placeholder="Contoh: 7,3,1" style={{ maxWidth: 300 }} />
                      </Form.Item>
                    </Card>

                    <Tabs
                      defaultActiveKey="wa_templates"
                      type="card"
                      items={[
                        {
                          key: 'wa_templates',
                          label: 'Pesan WhatsApp',
                          children: (
                            <div style={{ padding: '16px 0' }}>
                              <Card title="Pesan OTP WhatsApp" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="wa_template_otp"
                                  label="Templat OTP WhatsApp"
                                  extra="Variabel yang didukung: {app_name}, {otp_code}, {expiry_minutes}"
                                >
                                  <TextArea rows={5} placeholder="Masukkan templat pesan OTP WhatsApp..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>

                              <Card title="Pesan Tagihan Baru (Billing)" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="wa_template_billing"
                                  label="Pesan Tagihan dengan Link Pembayaran"
                                  extra="Variabel yang didukung: {app_name}, {owner_name}, {store_name}, {plan_name}, {billing_cycle}, {plan_price}, {checkout_url}"
                                  style={{ marginBottom: 24 }}
                                >
                                  <TextArea rows={8} placeholder="Masukkan templat pesan tagihan..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                                
                                <Form.Item
                                  name="wa_template_billing_fallback"
                                  label="Pesan Tagihan Gangguan (Tanpa Link Pembayaran)"
                                  extra="Variabel yang didukung: {app_name}, {owner_name}, {store_name}, {plan_name}, {billing_cycle}, {plan_price}"
                                >
                                  <TextArea rows={8} placeholder="Masukkan templat pesan tagihan fallback..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>

                              <Card title="Pesan Pembayaran Sukses & Lisensi Aktif" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="wa_template_payment_success"
                                  label="Templat WhatsApp Pembayaran Sukses"
                                  extra="Variabel yang didukung: {app_name}, {owner_name}, {store_name}, {plan_name}, {billing_cycle}, {app_url}"
                                >
                                  <TextArea rows={8} placeholder="Masukkan templat pesan sukses..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>

                              <Card title="Pesan Pengingat Masa Aktif Langganan" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="wa_template_subscription_reminder"
                                  label="Templat WhatsApp Pengingat"
                                  extra="Variabel yang didukung: {app_name}, {owner_name}, {store_name}, {plan_name}, {days_remaining}, {expiry_date}, {app_url}"
                                >
                                  <TextArea rows={8} placeholder="Masukkan templat pengingat..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>
                            </div>
                          )
                        },
                        {
                          key: 'email_templates',
                          label: 'Email Sistem',
                          children: (
                            <div style={{ padding: '16px 0' }}>
                              <Card title="Email OTP Verifikasi" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="email_subject_otp"
                                  label="Subjek Email OTP"
                                  extra="Variabel yang didukung: {app_name}, {otp_code}"
                                  style={{ marginBottom: 20 }}
                                >
                                  <Input size="large" placeholder="Subjek email..." />
                                </Form.Item>
                                <Form.Item
                                  name="email_template_otp"
                                  label="Isi Konten Email OTP (Mendukung HTML)"
                                  extra="Variabel yang didukung: {app_name}, {otp_code}, {expiry_minutes}"
                                >
                                  <TextArea rows={12} placeholder="Konten HTML email..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>

                              <Card title="Email Pembayaran Sukses" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="email_subject_payment_success"
                                  label="Subjek Email Pembayaran Sukses"
                                  extra="Variabel yang didukung: {store_name}"
                                  style={{ marginBottom: 20 }}
                                >
                                  <Input size="large" placeholder="Subjek email..." />
                                </Form.Item>
                                <Form.Item
                                  name="email_template_payment_success"
                                  label="Isi Konten Email Pembayaran Sukses (Mendukung HTML)"
                                  extra="Variabel yang didukung: {app_name}, {store_name}, {plan_name}, {billing_cycle}, {amount}, {end_date}, {app_url}"
                                >
                                  <TextArea rows={15} placeholder="Konten HTML email..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>

                              <Card title="Email Pengingat Masa Aktif Langganan" style={{ borderRadius: 10, borderColor: '#F4EAE1', marginBottom: 24 }}>
                                <Form.Item
                                  name="email_subject_subscription_reminder"
                                  label="Subjek Email Pengingat"
                                  extra="Variabel yang didukung: {store_name}, {days_remaining}"
                                  style={{ marginBottom: 20 }}
                                >
                                  <Input size="large" placeholder="Subjek email..." />
                                </Form.Item>
                                <Form.Item
                                  name="email_template_subscription_reminder"
                                  label="Isi Konten Email Pengingat (Mendukung HTML)"
                                  extra="Variabel yang didukung: {app_name}, {owner_name}, {store_name}, {plan_name}, {days_remaining}, {expiry_date}, {app_url}"
                                >
                                  <TextArea rows={15} placeholder="Konten HTML email..." style={{ fontSize: 13, fontFamily: 'monospace' }} />
                                </Form.Item>
                              </Card>
                            </div>
                          )
                        }
                      ]}
                    />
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
