import React, { useState, useEffect } from 'react';
import { Button, Card, InputNumber, Typography, Select, Spin, Alert } from 'antd';
import { ClockCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { usePosStore } from '../../store/posStore';
import { useAntMessage } from '../../hooks/useAntMessage';
import { getApiBaseURL } from '../../store/authStore';

const { Title, Text } = Typography;

export default function PosRegister() {
  const navigate = useNavigate();
  const { posUser, posToken, setRegister, logoutPos } = usePosStore();
  const message = useAntMessage();
  const [openingCash, setOpeningCash] = useState(0);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branchesError, setBranchesError] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState(
    posUser?.branch?.id ?? posUser?.branch_id ?? null
  );

  // User punya branch sendiri jika branch_id terisi
  const userHasBranch = !!(posUser?.branch_id);

  const posAxios = () => {
    const inst = axios.create({
      baseURL: getApiBaseURL(),
      headers: { Accept: 'application/json' },
      timeout: 10000,
    });
    inst.defaults.headers.common['Authorization'] = `Bearer ${posToken}`;
    return inst;
  };

  const fetchBranches = async () => {
    setBranchesLoading(true);
    setBranchesError(false);
    try {
      const { data } = await posAxios().get('/pos/branches');
      setBranches(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Gagal ambil data outlet:', e);
      setBranchesError(true);
      setBranches([]);
    } finally {
      setBranchesLoading(false);
    }
  };

  useEffect(() => {
    if (!posToken) { navigate('/pos/login', { replace: true }); return; }
    checkRegister();
    if (!userHasBranch) {
      fetchBranches();
    }
  }, []);

  const checkRegister = async () => {
    setChecking(true);
    try {
      const params = selectedBranch && !userHasBranch ? { branch_id: selectedBranch } : {};
      const { data } = await posAxios().get('/pos/register/status', { params });
      if (data.register?.status === 'open') {
        setRegister(data.register);
        navigate('/pos/cashier', { replace: true });
      }
    } catch { }
    finally { setChecking(false); }
  };

  const handleOpen = async () => {
    if (!userHasBranch && !selectedBranch) {
      return message.warning('Pilih outlet terlebih dahulu.');
    }
    setLoading(true);
    try {
      const payload = { opening_cash: openingCash };
      if (!userHasBranch && selectedBranch) payload.branch_id = selectedBranch;

      const { data } = await posAxios().post('/pos/register/open', payload);
      setRegister(data.register);
      message.success('Kasir berhasil dibuka!');
      navigate('/pos/cashier');
    } catch (e) {
      message.error(e.response?.data?.message || 'Gagal membuka kasir.');
    } finally { setLoading(false); }
  };

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#0f172a', gap: 16 }}>
        <Spin size="large" />
        <Text style={{ color: '#94a3b8', fontSize: 16 }}>Memeriksa status kasir...</Text>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh', background: 'linear-gradient(135deg, #0f0c29, #302b63)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24
    }}>
      <Card
        style={{ width: 460, borderRadius: 20, boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: 'none' }}
        styles={{ body: { padding: 36 } }}
      >
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            width: 72, height: 72, borderRadius: 20, background: 'linear-gradient(135deg, #11998e, #38ef7d)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: 32
          }}>💰</div>
          <Title level={3} style={{ margin: 0 }}>Buka Kasir</Title>
          <Text type="secondary">Selamat datang, <strong>{posUser?.name}</strong></Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            <ClockCircleOutlined /> {new Date().toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })}
          </Text>
        </div>

        {/* Pilih Outlet — hanya muncul jika user tidak punya branch_id */}
        {!userHasBranch && (
          <div style={{ marginBottom: 20 }}>
            <div className="page-toolbar">
              <Text strong>Outlet / Toko <span style={{ color: '#ff4d4f' }}>*</span></Text>
              {branchesError && (
                <Button
                  size="small" type="link" icon={<ReloadOutlined />}
                  onClick={fetchBranches} loading={branchesLoading}
                  style={{ padding: 0 }}
                >
                  Coba lagi
                </Button>
              )}
            </div>

            {branchesError ? (
              <Alert
                type="error"
                message="Gagal memuat daftar outlet."
                description="Periksa koneksi ke server lalu klik 'Coba lagi'."
                action={
                  <Button size="small" danger onClick={fetchBranches} loading={branchesLoading}>
                    Coba Lagi
                  </Button>
                }
                showIcon
              />
            ) : (
              <Select
                style={{ width: '100%' }}
                size="large"
                placeholder={branchesLoading ? 'Memuat outlet...' : 'Pilih outlet untuk membuka kasir'}
                value={selectedBranch}
                onChange={(v) => setSelectedBranch(v)}
                options={branches.map(b => ({ value: b.id, label: b.name }))}
                showSearch
                loading={branchesLoading}
                disabled={branchesLoading}
                filterOption={(input, opt) => opt.label.toLowerCase().includes(input.toLowerCase())}
                notFoundContent={
                  branchesLoading
                    ? <span><Spin size="small" style={{ marginRight: 8 }} />Memuat...</span>
                    : 'Tidak ada outlet ditemukan'
                }
              />
            )}
          </div>
        )}

        {/* Tampilkan outlet terpilih jika user punya branch sendiri */}
        {userHasBranch && posUser?.branch?.name && (
          <div style={{ marginBottom: 20, padding: '10px 16px', background: '#f0f9ff', borderRadius: 8, border: '1px solid #bae6fd' }}>
            <Text type="secondary" style={{ fontSize: 12 }}>Outlet</Text>
            <div style={{ fontWeight: 600, color: '#0369a1' }}>🏪 {posUser.branch.name}</div>
          </div>
        )}

        <div style={{ marginBottom: 24 }}>
          <Text strong>Uang Awal Kasir (Modal)</Text>
          <InputNumber
            style={{ width: '100%', marginTop: 8, fontSize: 20 }}
            size="large"
            min={0}
            value={openingCash}
            onChange={setOpeningCash}
            formatter={v => `Rp ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={v => v.replace(/Rp\s?|(,*)/g, '')}
          />
        </div>

        <Button
          type="primary" block size="large" loading={loading} onClick={handleOpen}
          disabled={(!userHasBranch && !selectedBranch) || branchesLoading}
          style={{ height: 52, fontSize: 18, background: '#22c55e', border: 'none', borderRadius: 10 }}
        >
          🏪 Buka Kasir Sekarang
        </Button>

        <Button
          type="text" block style={{ marginTop: 12, color: '#94a3b8' }}
          onClick={() => { logoutPos(); navigate('/pos/login'); }}
        >
          Ganti Pengguna / Logout
        </Button>
      </Card>
    </div>
  );
}
