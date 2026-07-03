import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Typography, Tabs, Select, Divider, Space } from 'antd';
import { UserOutlined, LockOutlined, NumberOutlined } from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { usePosStore } from '../../store/posStore';
import { useAntMessage } from '../../hooks/useAntMessage';

import { getApiBaseURL } from '../../store/authStore';

const { Title, Text } = Typography;

// axios khusus untuk POS — tidak bergantung pada token admin
const posApi = axios.create({
  baseURL: getApiBaseURL(),
  headers: { Accept: 'application/json' }
});

export default function PosLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginPos, loginPin, posAuthenticated } = usePosStore();
  const message = useAntMessage();
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [pin, setPin] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [emailForm] = Form.useForm();

  useEffect(() => {
    if (location.state?.error) {
      message.error(location.state.error);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, message, navigate]);

  useEffect(() => {
    // 1. Ambil data sesi Admin utama
    const adminAuth = (() => {
      try { return JSON.parse(localStorage.getItem('pos-auth-storage') || '{}')?.state; } catch { return null; }
    })();

    const adminUser = adminAuth?.user;
    const adminToken = adminAuth?.token;
    const adminIsAuthenticated = adminAuth?.isAuthenticated;
    const isManualLogout = sessionStorage.getItem('pos_manual_logout') === 'true';

    // Normalize roles to string array if they are object structures (backward compatibility / dirty storage fix)
    const rawRoles = adminUser?.roles || [];
    const normalizedRoles = rawRoles.map(r => typeof r === 'string' ? r : r?.name).filter(Boolean);
    const hasAdminRole = normalizedRoles.includes('admin') || normalizedRoles.includes('super_admin');

    // 2. Jika Admin utama (Owner/SuperAdmin) sedang login di browser ini, biarkan bebas langsung masuk tanpa hambatan manual logout
    if (adminIsAuthenticated && adminToken && hasAdminRole) {
      // Hapus flag logout manual karena owner resmi masuk ke kasir kembali
      try { sessionStorage.removeItem('pos_manual_logout'); } catch (err) {}

      // Auto-repair local storage if it holds relation objects instead of flat string array
      if (rawRoles.some(r => typeof r !== 'string')) {
        try {
          const rawStorage = JSON.parse(localStorage.getItem('pos-auth-storage') || '{}');
          if (rawStorage?.state?.user) {
            rawStorage.state.user.roles = normalizedRoles;
            localStorage.setItem('pos-auth-storage', JSON.stringify(rawStorage));
          }
        } catch (err) {
          console.error('Failed to auto-repair dirty localStorage roles', err);
        }
      }

      const currentPosUser = usePosStore.getState().posUser;
      const normalizedAdminUser = { ...adminUser, roles: normalizedRoles };

      // Sync posStore menggunakan data admin jika sesi POS belum disinkronkan ke owner ini
      if (!currentPosUser || currentPosUser.id !== adminUser.id) {
        usePosStore.setState({
          posUser: normalizedAdminUser,
          posToken: adminToken,
          posAuthenticated: true,
          register: null // Reset register agar owner memilih cabang baru yang sesuai
        });
        navigate('/pos/register', { replace: true });
        return;
      }
    }

    if (posAuthenticated) { navigate('/pos/register', { replace: true }); return; }

    // Fetch branches menggunakan token admin yang tersimpan (jika ada)
    const adminTokenForBranches = adminToken || (() => {
      try { return JSON.parse(localStorage.getItem('pos-auth-storage') || '{}')?.state?.token; } catch { return null; }
    })();
    if (adminTokenForBranches) {
      axios.get('/admin/branches/all', {
        headers: { Authorization: `Bearer ${adminTokenForBranches}`, Accept: 'application/json' }
      }).then(r => setBranches(Array.isArray(r.data) ? r.data : [])).catch(() => {});
    }
  }, [posAuthenticated, navigate]);

  const handleEmailLogin = async (values) => {
    setLoading(true);
    const result = await loginPos(values.email, values.password);
    setLoading(false);
    if (result.success) {
      const user = result.user;
      const isSuperOrAdmin = user?.roles?.includes('super_admin') || user?.roles?.includes('admin');
      const hasPosAccess = user?.permissions?.includes('pos_access');
      if (!isSuperOrAdmin && !hasPosAccess) {
        usePosStore.getState().logoutPos();
        message.error('Anda tidak memiliki izin Akses Kasir (POS).');
        return;
      }

      try { sessionStorage.removeItem('pos_manual_logout'); } catch {}
      message.success(`Selamat datang, ${result.user.name}!`);
      navigate('/pos/register');
    } else {
      message.error(result.message);
    }
  };

  const handlePinLogin = async () => {
    if (!selectedBranch) return message.warning('Pilih outlet terlebih dahulu.');
    if (pin.length !== 6) return message.warning('PIN harus 6 digit.');
    setLoading(true);
    const result = await loginPin(selectedBranch, pin);
    setLoading(false);
    if (result.success) {
      const user = result.user;
      const isSuperOrAdmin = user?.roles?.includes('super_admin') || user?.roles?.includes('admin');
      const hasPosAccess = user?.permissions?.includes('pos_access');
      if (!isSuperOrAdmin && !hasPosAccess) {
        usePosStore.getState().logoutPos();
        message.error('Anda tidak memiliki izin Akses Kasir (POS).');
        return;
      }

      try { sessionStorage.removeItem('pos_manual_logout'); } catch {}
      message.success(`Selamat datang, ${result.user.name}!`);
      navigate('/pos/register');
    } else {
      message.error(result.message);
      setPin('');
    }
  };

  const PinPad = () => (
    <div style={{ textAlign: 'center' }}>
      {branches.length > 0 && (
        <Select
          style={{ width: '100%', marginBottom: 16 }}
          placeholder="Pilih Outlet / Toko"
          onChange={setSelectedBranch}
          value={selectedBranch}
          size="large"
        >
          {branches.map(b => <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>)}
        </Select>
      )}

      {/* PIN Display */}
      <div style={{
        fontSize: 28, letterSpacing: 8, background: '#f5f5f5',
        padding: '12px 24px', borderRadius: 8, marginBottom: 20,
        border: '2px solid #d9d9d9', minHeight: 56, display: 'flex',
        alignItems: 'center', justifyContent: 'center'
      }}>
        {pin
          ? <span style={{ letterSpacing: 10 }}>{'●'.repeat(pin.length)}</span>
          : <Text type="secondary" style={{ fontSize: 13 }}>Masukkan PIN 6 digit</Text>
        }
      </div>

      {/* Numpad */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, maxWidth: 280, margin: '0 auto' }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map((k) => (
          <Button
            key={k}
            size="large"
            style={{
              height: 56, fontSize: 20, fontWeight: 600,
              background: k === 'C' ? '#ff4d4f' : k === '⌫' ? '#faad14' : '#fff',
              color: ['C', '⌫'].includes(k) ? '#fff' : '#333',
              border: '1px solid #d9d9d9',
              borderRadius: 8,
            }}
            onClick={() => {
              if (k === 'C') { setPin(''); return; }
              if (k === '⌫') { setPin(p => p.slice(0, -1)); return; }
              if (pin.length < 6) setPin(p => p + String(k));
            }}
          >
            {k}
          </Button>
        ))}
      </div>

      <Button
        type="primary" size="large" block
        style={{ marginTop: 16, height: 48, fontSize: 16 }}
        loading={loading}
        onClick={handlePinLogin}
        disabled={pin.length !== 6}
      >
        Masuk dengan PIN
      </Button>
    </div>
  );

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24
    }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 64, height: 64, borderRadius: 16,
            background: 'linear-gradient(135deg, #667eea, #764ba2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px', fontSize: 28
          }}>🏪</div>
          <Title level={3} style={{ color: '#fff', margin: 0 }}>POS Kasir</Title>
          <Text style={{ color: 'rgba(255,255,255,0.6)' }}>Login untuk memulai sesi kasir</Text>
        </div>

        <Card
          style={{ borderRadius: 16, boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: 'none' }}
          styles={{ body: { padding: 28 } }}
        >
          <Tabs
            centered
            items={[
              {
                key: 'email',
                label: <Space><UserOutlined />Email</Space>,
                children: (
                  <Form form={emailForm} layout="vertical" onFinish={handleEmailLogin}>
                    <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
                      <Input
                        prefix={<UserOutlined style={{ color: '#bbb' }} />}
                        placeholder="email@tokoanda.com"
                        size="large"
                        autoComplete="username"
                      />
                    </Form.Item>
                    <Form.Item name="password" label="Password" rules={[{ required: true }]}>
                      <Input.Password
                        prefix={<LockOutlined style={{ color: '#bbb' }} />}
                        placeholder="Password"
                        size="large"
                        autoComplete="current-password"
                      />
                    </Form.Item>
                    <Button
                      type="primary" htmlType="submit" block size="large"
                      loading={loading}
                      style={{ height: 48, fontSize: 16 }}
                    >
                      Masuk
                    </Button>
                  </Form>
                )
              },
              {
                key: 'pin',
                label: <Space><NumberOutlined />PIN Cepat</Space>,
                children: <PinPad />
              }
            ]}
          />

          <Divider />
          <div style={{ textAlign: 'center' }}>
            <Button type="link" onClick={() => window.close()}>
              ✕ Tutup
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
