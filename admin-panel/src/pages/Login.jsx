import React, { useState, useEffect } from 'react';
import { Form, Input, Button, message, Typography, Modal, Radio, Spin } from 'antd';
import { UserOutlined, LockOutlined, InfoCircleOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, getDefaultRoute } from '../store/authStore';
import axios from 'axios';

const { Title, Text } = Typography;

export default function Login() {
  const [form]                          = Form.useForm();
  const navigate                        = useNavigate();
  const { login, isLoading }            = useAuthStore();
  const [messageApi, contextHolder]     = message.useMessage();
  const [appName, setAppName]           = useState('InKasir');
  const [appTagline, setAppTagline]     = useState('Sistem Kasir & Manajemen Toko Berbasis Cloud Terlengkap.');
  const [appLogo, setAppLogo]           = useState(null);
  const [isMobile, setIsMobile]         = useState(window.innerWidth <= 768);

  // Help & Privacy Modal States
  const [helpContent, setHelpContent] = useState('');
  const [privacyContent, setPrivacyContent] = useState('');
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);

  // Forgot Password States
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [forgotStep, setForgotStep] = useState(1);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotChannel, setForgotChannel] = useState('email');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotForm] = Form.useForm();

  // Payment Modal States for Unpaid Tenant Subscription
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [paymentChannels, setPaymentChannels] = useState([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [regeneratingPayment, setRegeneratingPayment] = useState(false);
  const [pendingSubData, setPendingSubData] = useState(null);

  const handleSendForgotOtp = async () => {
    try {
      setForgotLoading(true);
      const values = await forgotForm.validateFields(['identifier', 'channel']);
      const response = await axios.post('/public/otp/send', {
        identifier: values.identifier,
        channel: values.channel,
        purpose: 'reset_password'
      });
      messageApi.success(response.data.message || 'Kode OTP berhasil dikirim!');
      setForgotIdentifier(values.identifier);
      setForgotChannel(values.channel);
      setForgotStep(2);
    } catch (err) {
      if (err.response?.data?.message) {
        messageApi.error(err.response.data.message);
      } else {
        messageApi.error('Gagal mengirim OTP. Pastikan email atau nomor WhatsApp terdaftar.');
      }
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResendForgotOtp = async () => {
    try {
      setForgotLoading(true);
      const response = await axios.post('/public/otp/send', {
        identifier: forgotIdentifier,
        channel: forgotChannel,
        purpose: 'reset_password'
      });
      messageApi.success(response.data.message || 'Kode OTP berhasil dikirim ulang!');
    } catch (err) {
      messageApi.error(err.response?.data?.message || 'Gagal mengirim ulang OTP.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async () => {
    try {
      setForgotLoading(true);
      const values = await forgotForm.validateFields(['code', 'password', 'password_confirmation']);
      const response = await axios.post('/public/reset-password', {
        identifier: forgotIdentifier,
        channel: forgotChannel,
        code: values.code,
        password: values.password,
        password_confirmation: values.password_confirmation
      });
      messageApi.success(response.data.message || 'Password berhasil diperbarui. Silakan login dengan password baru.');
      setForgotModalVisible(false);
      forgotForm.resetFields();
      setForgotStep(1);
    } catch (err) {
      if (err.response?.data?.message) {
        messageApi.error(err.response.data.message);
      } else {
        messageApi.error('Gagal memperbarui password. Periksa kembali kode OTP Anda.');
      }
    } finally {
      setForgotLoading(false);
    }
  };

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    axios.get('/public/system-settings')
      .then(res => {
        if (res.data?.app_name)    setAppName(res.data.app_name);
        if (res.data?.app_tagline) setAppTagline(res.data.app_tagline);
        if (res.data?.app_logo)    setAppLogo(res.data.app_logo);
        if (res.data?.help_content) setHelpContent(res.data.help_content);
        if (res.data?.privacy_policy_content) setPrivacyContent(res.data.privacy_policy_content);
      })
      .catch(() => {});
  }, []);

  const onFinish = async (values) => {
    const res = await login(values.email, values.password);
    if (res.success) {
      messageApi.success('Login berhasil!');
      const loggedUser = useAuthStore.getState().user;
      navigate(getDefaultRoute(loggedUser));
    } else {
      if (res.code === 'SUBSCRIPTION_INACTIVE') {
        setPendingSubData({
          ...res,
          email: values.email
        });
        setPaymentModalVisible(true);
        setLoadingChannels(true);
        axios.get('/public/payment-channels')
          .then(r => {
            setPaymentChannels(r.data);
            if (r.data.length > 0) {
              setSelectedChannel(r.data[0].code);
            }
          })
          .catch(err => {
            messageApi.error('Gagal memuat metode pembayaran.');
          })
          .finally(() => {
            setLoadingChannels(false);
          });
      } else {
        messageApi.error(res.message);
      }
    }
  };

  return (
    <div style={styles.container}>
      {contextHolder}

      {/* ── Left branding panel (hidden on mobile) ── */}
      {!isMobile && (
        <div style={styles.leftPanel}>
          <div style={styles.overlay} />
          <div style={styles.brandingContent}>
            {appLogo && (
              <img
                src={appLogo}
                alt="logo"
                style={{ height: 72, objectFit: 'contain', marginBottom: 24, borderRadius: 12 }}
              />
            )}
            <Title level={1} style={{ color: '#fff', fontSize: 42, marginBottom: 12, lineHeight: 1.2 }}>
              {appName}
            </Title>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 16, lineHeight: 1.6 }}>
              {appTagline}
            </Text>

            {/* Feature bullet points */}
            <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'left' }}>
              {[
                '•  Kasir POS Multi-Outlet & Multi-Cabang',
                '•  Kirim Nota via WhatsApp & Email Otomatis',
                '•  Sistem Loyalty Poin & Tiering Member',
                '•  Peringatan Stok & Analisis Inventori',
                '•  QRIS, Duitku & Metode Bayar Fleksibel',
              ].map((feat, i) => (
                <div key={i} style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {feat}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Right login form panel ── */}
      <div style={styles.rightPanel(isMobile)}>
        {/* Mobile: show compact logo/name at top */}
        {isMobile && (
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            {appLogo ? (
              <img src={appLogo} alt="logo" style={{ height: 56, objectFit: 'contain', borderRadius: 8, marginBottom: 12 }} />
            ) : (
              <div style={{
                width: 56, height: 56, borderRadius: 14,
                background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: 12,
              }}>
                <span style={{ color: '#fff', fontSize: 24, fontWeight: 900 }}>
                  {appName[0]}
                </span>
              </div>
            )}
            <Title level={4} style={{ margin: 0, color: '#FF750F', fontWeight: 800 }}>
              {appName}
            </Title>
          </div>
        )}

        <div style={styles.loginBox}>
          <Title level={2} style={{ marginBottom: 8, fontWeight: 700 }}>Selamat Datang</Title>
          <Text type="secondary" style={{ display: 'block', marginBottom: 36 }}>
            Silakan masuk ke akun Anda untuk melanjutkan.
          </Text>

          <Form
            form={form}
            name="login_form"
            layout="vertical"
            onFinish={onFinish}
            size="large"
          >
            <Form.Item
              name="email"
              rules={[
                { required: true, message: 'Masukkan email Anda!' },
                { type: 'email', message: 'Format email tidak valid!' },
              ]}
            >
              <Input
                prefix={<UserOutlined style={{ color: '#bfbfbf' }} />}
                placeholder="Email Address"
                style={{ padding: '12px 16px', borderRadius: 10 }}
                autoComplete="email"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: 'Masukkan password Anda!' }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#bfbfbf' }} />}
                placeholder="Password"
                style={{ padding: '12px 16px', borderRadius: 10 }}
                autoComplete="current-password"
              />
            </Form.Item>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 24, marginTop: -8 }}>
              <a 
                onClick={() => {
                  forgotForm.resetFields();
                  setForgotStep(1);
                  setForgotModalVisible(true);
                }} 
                style={{ color: '#FF750F', fontWeight: 600, cursor: 'pointer' }}
              >
                Lupa Password?
              </a>
            </div>

            <Form.Item style={{ marginTop: 8 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={isLoading}
                style={{
                  width: '100%',
                  height: 52,
                  fontSize: 16,
                  borderRadius: 10,
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
                  border: 'none',
                }}
              >
                Masuk ke Sistem
              </Button>
            </Form.Item>
          </Form>

          {/* Legal Footer Links */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 24, fontSize: 13 }}>
            <a onClick={() => setHelpModalVisible(true)} style={{ color: '#FF750F', fontWeight: 600, cursor: 'pointer' }}>Butuh Bantuan?</a>
            <span style={{ color: '#d9d9d9' }}>|</span>
            <a onClick={() => setPrivacyModalVisible(true)} style={{ color: '#FF750F', fontWeight: 600, cursor: 'pointer' }}>Kebijakan Privasi</a>
          </div>
        </div>
      </div>

      {/* ── HELP MODAL ── */}
      <Modal
        title={
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 800 }}>
            <InfoCircleOutlined style={{ color: '#FF750F' }} />
            Pusat Bantuan & FAQ
          </span>
        }
        open={helpModalVisible}
        onCancel={() => setHelpModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setHelpModalVisible(false)} style={{ background: '#FF750F', border: 'none', borderRadius: 8 }}>
            Tutup Bantuan
          </Button>
        ]}
        bodyStyle={{ maxHeight: '60vh', overflowY: 'auto' }}
        style={{ borderRadius: 12, overflow: 'hidden' }}
      >
        <div style={{ whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 14, color: '#434343', padding: '8px 0' }}>
          {helpContent || 'Memuat panduan bantuan...'}
        </div>
      </Modal>
 
      {/* ── PRIVACY MODAL ── */}
      <Modal
        title={
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 800 }}>
            <SafetyCertificateOutlined style={{ color: '#10B981' }} />
            Kebijakan Privasi Global
          </span>
        }
        open={privacyModalVisible}
        onCancel={() => setPrivacyModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setPrivacyModalVisible(false)} style={{ background: '#10B981', border: 'none', borderRadius: 8 }}>
            Saya Mengerti
          </Button>
        ]}
        bodyStyle={{ maxHeight: '60vh', overflowY: 'auto' }}
        style={{ borderRadius: 12, overflow: 'hidden' }}
      >
        <div style={{ whiteSpace: 'pre-wrap', lineHeight: '22px', fontSize: 14, color: '#434343', padding: '8px 0' }}>
          {privacyContent || 'Memuat kebijakan privasi...'}
        </div>
      </Modal>

      {/* ── LUPA PASSWORD MODAL ── */}
      <Modal
        title={
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 800 }}>
            <LockOutlined style={{ color: '#FF750F' }} />
            Lupa Password Akun
          </span>
        }
        open={forgotModalVisible}
        onCancel={() => setForgotModalVisible(false)}
        footer={null}
        style={{ borderRadius: 12, overflow: 'hidden' }}
      >
        <Form
          form={forgotForm}
          layout="vertical"
          size="large"
          initialValues={{ channel: 'email' }}
        >
          {forgotStep === 1 ? (
            <>
              <Text type="secondary" style={{ display: 'block', marginBottom: 20 }}>
                Masukkan Email atau nomor WhatsApp terdaftar Anda untuk menerima kode verifikasi OTP.
              </Text>
              
              <Form.Item
                name="identifier"
                label="Email / Nomor WhatsApp"
                rules={[
                  { required: true, message: 'Masukkan email atau nomor WhatsApp!' },
                ]}
              >
                <Input placeholder="contoh: email@anda.com atau 081234567890" style={{ borderRadius: 8 }} />
              </Form.Item>

              <Form.Item
                name="channel"
                label="Metode Pengiriman OTP"
                rules={[{ required: true }]}
              >
                <Radio.Group style={{ width: '100%' }}>
                  <Radio value="email">Email</Radio>
                  <Radio value="whatsapp">WhatsApp</Radio>
                </Radio.Group>
              </Form.Item>

              <Button
                type="primary"
                onClick={handleSendForgotOtp}
                loading={forgotLoading}
                style={{
                  width: '100%',
                  height: 48,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
                  border: 'none',
                  fontWeight: 600,
                  marginTop: 12,
                }}
              >
                Kirim Kode OTP
              </Button>
            </>
          ) : (
            <>
              <Text type="secondary" style={{ display: 'block', marginBottom: 20 }}>
                Masukkan kode verifikasi OTP yang kami kirim ke <strong>{forgotIdentifier}</strong> dan buat password baru Anda.
              </Text>

              <Form.Item
                name="code"
                label="Kode OTP (6 Digit)"
                rules={[
                  { required: true, message: 'Masukkan kode OTP!' },
                  { len: 6, message: 'Kode OTP harus berupa 6 digit angka!' },
                ]}
              >
                <Input placeholder="Masukkan 6 digit angka" maxLength={6} style={{ borderRadius: 8, textAlign: 'center', letterSpacing: 4, fontWeight: 700 }} />
              </Form.Item>

              <Form.Item
                name="password"
                label="Password Baru"
                rules={[
                  { required: true, message: 'Masukkan password baru!' },
                  { min: 8, message: 'Password minimal terdiri dari 8 karakter!' },
                ]}
              >
                <Input.Password placeholder="Password minimal 8 karakter" style={{ borderRadius: 8 }} />
              </Form.Item>

              <Form.Item
                name="password_confirmation"
                label="Konfirmasi Password Baru"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Masukkan konfirmasi password baru!' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Konfirmasi password tidak cocok!'));
                    },
                  }),
                ]}
              >
                <Input.Password placeholder="Ulangi password baru Anda" style={{ borderRadius: 8 }} />
              </Form.Item>

              <Button
                type="primary"
                onClick={handleResetPassword}
                loading={forgotLoading}
                style={{
                  width: '100%',
                  height: 48,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
                  border: 'none',
                  fontWeight: 600,
                  marginTop: 12,
                }}
              >
                Reset Password
              </Button>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
                <a onClick={() => setForgotStep(1)} style={{ color: '#8c8c8c', fontSize: 13, cursor: 'pointer' }}>
                  Kembali
                </a>
                <a onClick={handleResendForgotOtp} disabled={forgotLoading} style={{ color: '#FF750F', fontSize: 13, cursor: forgotLoading ? 'not-allowed' : 'pointer' }}>
                  Kirim Ulang OTP
                </a>
              </div>
            </>
          )}
        </Form>
      </Modal>

      {/* ── PAYMENT GATEWAY SELECTOR MODAL ── */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 700, paddingBottom: 12, borderBottom: '1px solid #f1f5f9' }}>
            <span>⚠️ Langganan Toko Belum Aktif</span>
          </div>
        }
        open={paymentModalVisible}
        onCancel={() => setPaymentModalVisible(false)}
        footer={null}
        width={500}
        destroyOnClose
        centered
        styles={{ body: { padding: '20px 24px 24px 24px' } }}
      >
        {pendingSubData && (
          <div>
            <p style={{ color: '#475569', fontSize: 14, marginBottom: 16 }}>
              Selesaikan pembayaran untuk mengaktifkan paket langganan <strong>{pendingSubData.plan_name}</strong> ({pendingSubData.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'}).
            </p>
            
            <div style={{ background: '#fff7f0', padding: '16px', borderRadius: 12, border: '1px solid #ffe7d3', marginBottom: 20, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#8f4f1d', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}>Total Tagihan</div>
              <div style={{ fontSize: 32, color: '#FF750F', fontWeight: '800', marginTop: 4 }}>
                Rp {Number(pendingSubData.plan_price).toLocaleString('id-ID')}
              </div>
            </div>

            <div style={{ fontWeight: 600, marginBottom: 12, color: '#1e293b', fontSize: 14 }}>
              Pilih Metode Pembayaran:
            </div>

            {loadingChannels ? (
              <div style={{ textAlign: 'center', padding: '36px 0' }}>
                <Spin tip="Memuat metode pembayaran..." size="large" />
              </div>
            ) : (
              <Radio.Group
                value={selectedChannel}
                onChange={e => setSelectedChannel(e.target.value)}
                style={{ width: '100%' }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto', padding: '2px', marginBottom: 24 }}>
                  {paymentChannels.length === 0 ? (
                    <div style={{ padding: '16px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0', color: '#64748b', textAlign: 'center' }}>
                      Tidak ada metode pembayaran otomatis yang aktif saat ini.
                    </div>
                  ) : (
                    paymentChannels.map(ch => (
                      <Radio.Button
                        key={ch.code}
                        value={ch.code}
                        style={{
                          height: 'auto',
                          padding: '14px 16px',
                          borderRadius: 10,
                          border: selectedChannel === ch.code ? '2.5px solid #FF750F' : '1px solid #e2e8f0',
                          background: selectedChannel === ch.code ? '#fffaf5' : '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          boxShadow: 'none',
                          transition: 'all 0.15s ease',
                          textAlign: 'left',
                          cursor: 'pointer',
                          marginBottom: 4
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
                          <div style={{ width: 60, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {ch.image ? (
                              <img src={ch.image} alt={ch.name} style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                            ) : (
                              <span style={{ fontSize: 18 }}>🏦</span>
                            )}
                          </div>
                          <span style={{ fontWeight: 600, color: selectedChannel === ch.code ? '#1e293b' : '#475569', fontSize: 14 }}>
                            {ch.name}
                          </span>
                        </div>
                      </Radio.Button>
                    ))
                  )}
                </div>
              </Radio.Group>
            )}

            <Button
              type="primary"
              size="large"
              block
              loading={regeneratingPayment}
              onClick={async () => {
                if (!selectedChannel) {
                  message.error('Harap pilih metode pembayaran!');
                  return;
                }
                setRegeneratingPayment(true);
                try {
                  const payRes = await axios.post('/public/payment/regenerate', {
                    email: pendingSubData.email,
                    payment_method: selectedChannel
                  });
                  if (payRes.data?.checkout_url) {
                    window.location.href = payRes.data.checkout_url;
                  } else {
                    message.error('Gagal mendapatkan link pembayaran.');
                  }
                } catch (err) {
                  message.error(err.response?.data?.message || 'Gagal memproses pembayaran.');
                } finally {
                  setRegeneratingPayment(false);
                }
              }}
              style={{
                height: 50,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
                border: 'none',
                fontWeight: 700,
                fontSize: 16,
                boxShadow: '0 4px 12px rgba(255, 117, 15, 0.3)'
              }}
            >
              Bayar Sekarang
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    minHeight: '100vh',
    width: '100%',
    backgroundColor: '#fff',
  },
  leftPanel: {
    flex: 1.2,
    background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 40px',
    overflow: 'hidden',
  },
  brandingContent: {
    position: 'relative',
    zIndex: 2,
    textAlign: 'center',
    maxWidth: 480,
  },
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    background: 'url("https://www.transparenttextures.com/patterns/cubes.png")',
    opacity: 0.08,
    zIndex: 1,
  },
  rightPanel: (isMobile) => ({
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    padding: isMobile ? '32px 20px' : '48px 40px',
    backgroundColor: '#ffffff',
    width: isMobile ? '100%' : undefined,
  }),
  loginBox: {
    width: '100%',
    maxWidth: 420,
  },
};
