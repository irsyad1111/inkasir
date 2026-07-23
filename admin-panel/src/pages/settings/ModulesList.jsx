import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Button, Tag, Space, Modal, Radio, message, Spin, Typography } from 'antd';
import { 
  AppstoreOutlined, 
  CheckCircleOutlined, 
  ArrowRightOutlined, 
  WhatsAppOutlined, 
  ShoppingCartOutlined, 
  LineChartOutlined, 
  RobotOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  CalendarOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuthStore } from '../../store/authStore';

const { Title, Paragraph, Text } = Typography;

export default function ModulesList() {
  const navigate = useNavigate();
  const { token: authToken } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [modules, setModules] = useState([]);
  
  // Activation modal state
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);
  const [selectedCycle, setSelectedCycle] = useState('monthly');
  const [activating, setActivating] = useState(false);
  const [selectedModule, setSelectedModule] = useState(null);
  const [inmarketplaceUrl, setInmarketplaceUrl] = useState('http://localhost:5002');
  const [tenantSlug, setTenantSlug] = useState('');

  // Payment channels state
  const [channels, setChannels] = useState([]);
  const [channelLoading, setChannelLoading] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(null);

  // Fetch Duitku payment channels
  const fetchChannels = async () => {
    setChannelLoading(true);
    try {
      const { data } = await axios.get('/admin/license/payment-channels');
      const ch = data?.data ?? data ?? [];
      const formattedChannels = Array.isArray(ch) ? ch : [];
      setChannels([
        { code: '', name: 'Semua Metode Pembayaran' },
        ...formattedChannels
      ]);
    } catch {
      setChannels([
        { code: '', name: 'Semua Metode Pembayaran' },
        { code: 'BC', name: 'BCA Virtual Account' },
        { code: 'BR', name: 'BRI Virtual Account' },
        { code: 'M2', name: 'Mandiri Virtual Account' },
        { code: 'BT', name: 'Permata Virtual Account' },
        { code: 'B1', name: 'CIMB Niaga Virtual Account' },
        { code: 'NQ', name: 'QRIS (Duitku)' },
        { code: 'IR', name: 'Indomaret' },
      ]);
    } finally {
      setChannelLoading(false);
    }
  };

  // Fetch modules from backend
  const fetchModules = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/modules');
      setModules(data.modules || []);
    } catch (error) {
      message.error('Gagal mengambil data modul add-on.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModules();

    const fetchExtra = async () => {
      try {
        const publicSettingsRes = await axios.get('/public/system-settings');
        if (publicSettingsRes.data?.inmarketplace_url) {
          setInmarketplaceUrl(publicSettingsRes.data.inmarketplace_url);
        }
      } catch (e) {}

      try {
        const { data } = await axios.get('/admin/store-settings');
        if (data?.slug) {
          setTenantSlug(data.slug);
        }
      } catch (e) {}
    };

    fetchExtra();
  }, []);

  const handleOpenActivateModal = (module) => {
    setSelectedModule(module);
    setSelectedCycle('monthly');
    setSelectedChannel('');
    setIsActivateModalOpen(true);
    
    const amt = module.price_monthly;
    if (amt > 0) {
      fetchChannels();
    }
  };

  const handleActivateModule = async () => {
    if (!selectedModule) return;
    
    const amt = selectedCycle === 'yearly' ? selectedModule.price_yearly : selectedModule.price_monthly;
    if (amt > 0 && (selectedChannel === null || selectedChannel === undefined)) {
      message.warning('Pilih metode pembayaran terlebih dahulu.');
      return;
    }

    setActivating(true);
    try {
      const { data } = await axios.post(`/admin/modules/${selectedModule.key}/activate`, {
        billing_cycle: selectedCycle,
        payment_method: selectedChannel,
        frontend_url: window.location.origin
      });
      setIsActivateModalOpen(false);
      if (data.free) {
        message.success(data.message || `Modul ${selectedModule.name} berhasil diaktifkan!`);
        fetchModules();
      } else if (data.checkout_url) {
        message.loading('Mengarahkan ke halaman pembayaran...', 2);
        setTimeout(() => {
          window.location.href = data.checkout_url;
        }, 1500);
      } else {
        message.success(data.message || `Modul ${selectedModule.name} berhasil didaftarkan.`);
        fetchModules();
      }
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengaktifkan modul');
    } finally {
      setActivating(false);
    }
  };

  const getModuleIcon = (key) => {
    switch (key) {
      case 'inwhatsapp':
        return <WhatsAppOutlined style={{ fontSize: '30px' }} />;
      case 'inabsen':
        return <CalendarOutlined style={{ fontSize: '30px' }} />;
      case 'inmarketplace':
        return <ShoppingCartOutlined style={{ fontSize: '30px' }} />;
      default:
        return <AppstoreOutlined style={{ fontSize: '30px' }} />;
    }
  };

  // Static list for placeholder modules (upcoming premium features)
  const upcomingModules = [
    {
      key: 'accounting',
      name: 'Keuangan & Akuntansi',
      icon: <LineChartOutlined style={{ fontSize: '32px', color: '#8B5CF6' }} />,
      description: 'Analisis laba-rugi mendalam, buku besar, neraca keuangan otomatis, dan integrasi pajak usaha dalam satu klik.',
      tag: 'Segera Hadir',
      color: '#8B5CF6',
      bgGradient: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)'
    },
    {
      key: 'ai_marketing',
      name: 'Smart AI Marketing',
      icon: <RobotOutlined style={{ fontSize: '32px', color: '#EC4899' }} />,
      description: 'Asisten AI untuk blasting promo cerdas terpersonalisasi, pembuatan kupon diskon dinamis, dan segmentasi loyalitas pelanggan.',
      tag: 'Segera Hadir',
      color: '#EC4899',
      bgGradient: 'linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%)'
    }
  ];

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Top Banner Section with glassmorphic elements and premium gradient */}
      <div style={{
        background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
        borderRadius: '16px',
        padding: '32px',
        color: '#fff',
        marginBottom: '32px',
        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Background glow decoration */}
        <div style={{
          position: 'absolute',
          top: '-50%',
          right: '-20%',
          width: '400px',
          height: '400px',
          background: 'radial-gradient(circle, rgba(194,58,0,0.15) 0%, rgba(0,0,0,0) 70%)',
          borderRadius: '50%',
          pointerEvents: 'none'
        }} />
        
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Space align="center" style={{ marginBottom: '8px' }}>
            <AppstoreOutlined style={{ fontSize: '24px', color: '#ff7a45' }} />
            <Text style={{ color: '#ff7a45', fontWeight: '700', letterSpacing: '1px', textTransform: 'uppercase', fontSize: '12px' }}>
              Add-ons & Integrasi
            </Text>
          </Space>
          <Title level={2} style={{ color: '#fff', margin: '0 0 8px 0', fontWeight: '800' }}>
            Modul Kasir InKasir
          </Title>
          <Paragraph style={{ color: '#94a3b8', fontSize: '15px', maxWidth: '700px', margin: 0, lineHeight: '1.6' }}>
            Perluas fungsionalitas dan skalabilitas sistem kasir Anda. Aktifkan modul add-on premium secara mandiri untuk meningkatkan efisiensi operasional dan loyalitas pelanggan.
          </Paragraph>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '100px 0' }}>
          <Spin size="large" tip="Memuat daftar modul..." />
        </div>
      ) : (
        <div>
          <Row gutter={[24, 24]}>
            {/* DYNAMIC ACTIVE/AVAILABLE MODULES */}
            {modules.map((module) => (
              <Col xs={24} md={12} lg={8} key={module.key}>
                <Card
                  hoverable
                  style={{
                    borderRadius: '16px',
                    border: module.is_active ? '2px solid #10B981' : (module.status === 'pending' ? '2px solid #ff9900' : '1px solid #e2e8f0'),
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                  }}
                  styles={{
                    body: { padding: '24px', display: 'flex', flexDirection: 'column', flex: 1 }
                  }}
                >
                  {/* Card Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                    <div style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '12px',
                      background: module.is_active ? 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)' : (module.status === 'pending' ? 'linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%)' : 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)'),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: module.is_active ? '#10B981' : (module.status === 'pending' ? '#ff9900' : '#64748b'),
                      boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                    }}>
                      {getModuleIcon(module.key)}
                    </div>
                    <Tag 
                      color={module.is_active ? 'green' : (module.status === 'pending' ? 'orange' : 'default')} 
                      style={{ 
                        borderRadius: '6px', 
                        padding: '4px 10px', 
                        fontWeight: '700',
                        border: 'none',
                        fontSize: '11px'
                      }}
                    >
                      {module.is_active ? 'AKTIF' : (module.status === 'pending' ? 'PENDING' : 'TERSEDIA')}
                    </Tag>
                  </div>

                  {/* Module Details */}
                  <Title level={4} style={{ margin: '0 0 10px 0', fontWeight: '700', color: '#0f172a' }}>
                    {module.name}
                  </Title>
                  <Paragraph style={{ color: '#475569', fontSize: '13px', lineHeight: '20px', flex: 1, marginBottom: '20px' }}>
                    {module.description}
                  </Paragraph>

                  {/* Integration key details */}
                  <div style={{ 
                    background: '#f8fafc', 
                    padding: '12px 16px', 
                    borderRadius: '10px', 
                    marginBottom: '24px',
                    border: '1px solid #f1f5f9',
                    fontSize: '12px',
                    color: '#64748b'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span>Siklus</span>
                      <strong style={{ color: '#334155' }}>Bulanan / Tahunan</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Biaya</span>
                      <strong style={{ color: module.price_monthly <= 0 ? '#10B981' : '#c23a00' }}>
                        {module.price_monthly <= 0 ? 'GRATIS' : `Rp ${module.price_monthly.toLocaleString('id-ID')} / bln`}
                      </strong>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div style={{ marginTop: 'auto' }}>
                    {module.is_active ? (
                      <Button 
                        type="primary" 
                        icon={<SettingOutlined />} 
                        onClick={() => {
                          if (module.key === 'inwhatsapp') {
                            navigate('/admin/settings/modules');
                          } else if (module.key === 'inabsen') {
                            navigate('/admin/attendance-payroll');
                          } else if (module.key === 'inmarketplace') {
                            let url = inmarketplaceUrl;
                            if (url.endsWith('/')) {
                              url = url.slice(0, -1);
                            }
                            if (url.includes('localhost') || url.includes('127.0.0.1')) {
                              url = `${url}/#/dashboard?tenant=${tenantSlug}&token=${authToken}`;
                            } else {
                              try {
                                const urlObj = new URL(url);
                                urlObj.hostname = `${tenantSlug}.${urlObj.hostname}`;
                                const base = urlObj.origin;
                                url = `${base}/#/dashboard?token=${authToken}`;
                              } catch (e) {
                                url = `${url}/#/dashboard?tenant=${tenantSlug}&token=${authToken}`;
                              }
                            }
                            window.open(url, '_blank');
                          }
                        }}
                        style={{ 
                          width: '100%', 
                          height: '42px', 
                          borderRadius: '10px',
                          fontWeight: '600',
                          backgroundColor: '#10B981',
                          borderColor: '#10B981',
                          boxShadow: '0 4px 12px rgba(16,185,129,0.2)'
                        }}
                      >
                        Kelola Modul
                      </Button>
                    ) : module.status === 'pending' && module.checkout_url ? (
                      <Button 
                        type="primary" 
                        onClick={() => window.location.href = module.checkout_url}
                        style={{ 
                          width: '100%', 
                          height: '42px', 
                          borderRadius: '10px',
                          fontWeight: '600',
                          backgroundColor: '#ff9900',
                          borderColor: '#ff9900',
                          boxShadow: '0 4px 12px rgba(255,153,0,0.2)'
                        }}
                      >
                        Bayar Sekarang
                      </Button>
                    ) : (
                      <Button 
                        type="primary" 
                        onClick={() => handleOpenActivateModal(module)}
                        style={{ 
                          width: '100%', 
                          height: '42px', 
                          borderRadius: '10px',
                          fontWeight: '600',
                          backgroundColor: '#c23a00',
                          borderColor: '#c23a00',
                          boxShadow: '0 4px 12px rgba(194,58,0,0.15)'
                        }}
                      >
                        {module.status === 'cancelled' || module.status === 'expired' ? 'Aktifkan Kembali' : 'Aktifkan Modul'}
                      </Button>
                    )}
                  </div>
                </Card>
              </Col>
            ))}

            {/* UPCOMING / PLACEHOLDER MODULES */}
            {upcomingModules.map((item) => (
              <Col xs={24} md={12} lg={8} key={item.key}>
                <Card
                  style={{
                    borderRadius: '16px',
                    border: '1px dashed #cbd5e1',
                    background: '#fafafa',
                    boxShadow: 'none',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    opacity: 0.85
                  }}
                  styles={{
                    body: { padding: '24px', display: 'flex', flexDirection: 'column', flex: 1 }
                  }}
                >
                  {/* Card Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                    <div style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '12px',
                      background: item.bgGradient,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.01)'
                    }}>
                      {item.icon}
                    </div>
                    <Tag 
                      color="orange"
                      style={{ 
                        borderRadius: '6px', 
                        padding: '4px 10px', 
                        fontWeight: '700',
                        border: 'none',
                        fontSize: '11px'
                      }}
                    >
                      {item.tag}
                    </Tag>
                  </div>

                  {/* Module Details */}
                  <Title level={4} style={{ margin: '0 0 10px 0', fontWeight: '700', color: '#64748b' }}>
                    {item.name}
                  </Title>
                  <Paragraph style={{ color: '#94a3b8', fontSize: '13px', lineHeight: '20px', flex: 1, marginBottom: '20px' }}>
                    {item.description}
                  </Paragraph>

                  {/* Action Button - Disabled */}
                  <div style={{ marginTop: 'auto' }}>
                    <Button 
                      disabled
                      style={{ 
                        width: '100%', 
                        height: '42px', 
                        borderRadius: '10px',
                        fontWeight: '600'
                      }}
                    >
                      Segera Hadir
                    </Button>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
      )}

      {/* Activation Modal */}
      <Modal
        title={`Aktifkan Modul ${selectedModule?.name || ''}`}
        open={isActivateModalOpen}
        onCancel={() => setIsActivateModalOpen(false)}
        onOk={handleActivateModule}
        confirmLoading={activating}
        okText={(selectedCycle === 'yearly' ? selectedModule?.price_yearly : selectedModule?.price_monthly) <= 0 ? "Konfirmasi & Aktifkan Gratis" : "Konfirmasi & Bayar"}
        cancelText="Batal"
        width={480}
      >
        <div style={{ padding: '8px 0' }}>
          <p style={{ color: '#4B5563', fontSize: '14px', marginBottom: '20px' }}>
            Silakan pilih siklus penagihan untuk modul {selectedModule?.name || ''} toko Anda.
          </p>

          <div style={{ marginBottom: '20px' }}>
            <span style={{ fontWeight: '700', display: 'block', marginBottom: '8px' }}>Pilih Paket Siklus:</span>
            <Radio.Group 
              value={selectedCycle} 
              onChange={e => setSelectedCycle(e.target.value)}
              style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div 
                onClick={() => setSelectedCycle('monthly')}
                style={{ 
                  padding: '14px 16px', 
                  borderRadius: '8px', 
                  border: `1.5px solid ${selectedCycle === 'monthly' ? '#c23a00' : '#E5E7EB'}`,
                  backgroundColor: selectedCycle === 'monthly' ? '#fffaf8' : '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'all 0.2s'
                }}
              >
                <Radio value="monthly" checked={selectedCycle === 'monthly'} />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontWeight: '700', fontSize: '14px', display: 'block', color: '#111827' }}>Siklus Bulanan (Monthly)</span>
                    <span style={{ color: '#6B7280', fontSize: '12px' }}>Ditagih setiap 30 hari</span>
                  </div>
                  <span style={{ fontWeight: '800', color: (selectedModule?.price_monthly || 0) <= 0 ? '#10B981' : '#C23A00', fontSize: '15px' }}>
                    {(selectedModule?.price_monthly || 0) <= 0 ? 'GRATIS' : `Rp ${selectedModule.price_monthly.toLocaleString('id-ID')} / bln`}
                  </span>
                </div>
              </div>

              <div 
                onClick={() => setSelectedCycle('yearly')}
                style={{ 
                  padding: '14px 16px', 
                  borderRadius: '8px', 
                  border: `1.5px solid ${selectedCycle === 'yearly' ? '#c23a00' : '#E5E7EB'}`,
                  backgroundColor: selectedCycle === 'yearly' ? '#fffaf8' : '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'all 0.2s'
                }}
              >
                <Radio value="yearly" checked={selectedCycle === 'yearly'} />
                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontWeight: '700', fontSize: '14px', display: 'block', color: '#111827' }}>Siklus Tahunan (Yearly)</span>
                    <span style={{ color: '#10B981', fontSize: '11px', fontWeight: '700' }}>DISKON 15% - Lebih hemat</span>
                  </div>
                  <span style={{ fontWeight: '800', color: (selectedModule?.price_yearly || 0) <= 0 ? '#10B981' : '#C23A00', fontSize: '15px' }}>
                    {(selectedModule?.price_yearly || 0) <= 0 ? 'GRATIS' : `Rp ${selectedModule.price_yearly.toLocaleString('id-ID')} / thn`}
                  </span>
                </div>
              </div>
            </Radio.Group>
          </div>

          {selectedModule && (selectedCycle === 'yearly' ? selectedModule.price_yearly : selectedModule.price_monthly) > 0 && (
            <div style={{ marginTop: '20px', borderTop: '1px solid #f0f0f0', paddingTop: '20px' }}>
              <span style={{ fontWeight: '700', display: 'block', marginBottom: '12px' }}>Pilih Metode Pembayaran:</span>
              {channelLoading ? (
                <div style={{ textAlign: 'center', padding: '10px 0' }}>
                  <Spin size="small" tip="Memuat metode pembayaran..." />
                </div>
              ) : (
                <Radio.Group
                  value={selectedChannel}
                  onChange={(e) => setSelectedChannel(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <Row gutter={[8, 8]}>
                    {channels.map((ch) => (
                      <Col key={ch.code} span={12}>
                        <Radio.Button
                          value={ch.code}
                          style={{
                            width: '100%',
                            height: 'auto',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            textAlign: 'center',
                            lineHeight: '1.2',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            fontSize: '11px',
                            whiteSpace: 'normal',
                          }}
                        >
                          {(ch.image || ch.icon_url) && (
                            <img src={ch.image || ch.icon_url} alt={ch.name} style={{ height: 16, objectFit: 'contain' }} />
                          )}
                          <span style={{ fontWeight: '600' }}>{ch.name}</span>
                        </Radio.Button>
                      </Col>
                    ))}
                  </Row>
                </Radio.Group>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
