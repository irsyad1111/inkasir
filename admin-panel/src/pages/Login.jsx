import React, { useState, useEffect } from 'react';
import { Form, Input, Button, message, Typography, Modal } from 'antd';
import { UserOutlined, LockOutlined, InfoCircleOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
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
      const hasAdminPermissions = loggedUser?.permissions?.some(p => p !== 'pos_access');

      if (loggedUser?.roles?.includes('super_admin')) {
        navigate('/superadmin/dashboard');
      } else if (loggedUser?.roles?.includes('sales')) {
        navigate('/sales/dashboard');
      } else if (loggedUser?.roles?.includes('cashier')) {
        navigate('/pos/login');
      } else if (loggedUser?.roles?.includes('admin') || hasAdminPermissions) {
        navigate('/admin/dashboard');
      } else {
        navigate('/pos/login');
      }
    } else {
      messageApi.error(res.message);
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
