import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Button, Tag, Space, Alert, InputNumber, Radio, Modal, message, Spin, Statistic, Switch } from 'antd';
import { ArrowLeftOutlined, SafetyCertificateOutlined, SettingOutlined, QuestionCircleOutlined, CheckCircleOutlined, WarningOutlined, SyncOutlined, PoweroffOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function ModuleSettings() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [modules, setModules] = useState([]);
  const [storeSettings, setStoreSettings] = useState(null);
  const [tenantId, setTenantId] = useState(null);
  
  // Connection states
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [connectionInfo, setConnectionInfo] = useState(null); // { status, queue_length, qr_available }
  
  // Activation modal state
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);
  const [selectedCycle, setSelectedCycle] = useState('monthly');
  const [activating, setActivating] = useState(false);
  const [inwhatsappUrl, setInwhatsappUrl] = useState('https://inwhatsapp.inkasir.com');
  const [iframeKey, setIframeKey] = useState(Date.now());

  // Load modules and settings
  const fetchData = async () => {
    setLoading(true);
    try {
      // Get public settings for URL
      try {
        const publicSettingsRes = await axios.get('/public/system-settings');
        if (publicSettingsRes.data?.inwhatsapp_url) {
          setInwhatsappUrl(publicSettingsRes.data.inwhatsapp_url);
        }
      } catch (e) {}

      // 1. Get modules list
      const modRes = await axios.get('/admin/modules');
      setModules(modRes.data.modules || []);

      // 2. Get store settings
      const settingsRes = await axios.get('/admin/store-settings');
      setStoreSettings(settingsRes.data.settings || {});
      setTenantId(settingsRes.data.tenant_id);
      
      const inwhatsappActive = modRes.data.modules?.find(m => m.key === 'inwhatsapp')?.is_active;
      if (inwhatsappActive) {
        checkInWhatsAppStatus();
      }
    } catch (error) {
      message.error('Gagal mengambil data modul / pengaturan toko');
    } finally {
      setLoading(false);
    }
  };

  const checkInWhatsAppStatus = async () => {
    setCheckingConnection(true);
    setIframeKey(Date.now());
    try {
      // Use the updated status route
      const { data } = await axios.get('/admin/inwhatsapp/status');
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

  useEffect(() => {
    fetchData();
  }, []);

  const inwhatsappModule = modules.find(m => m.key === 'inwhatsapp') || {
    key: 'inwhatsapp',
    name: 'InWhatsApp Gateway',
    is_active: false,
    status: 'inactive',
  };

  const handleOpenActivateModal = () => {
    setIsActivateModalOpen(true);
  };

  const handleActivateModule = async () => {
    setActivating(true);
    try {
      const { data } = await axios.post(`/admin/modules/inwhatsapp/activate`, {
        billing_cycle: selectedCycle,
        frontend_url: window.location.origin
      });
      message.success(data.message || 'Modul InWhatsApp berhasil diaktifkan!');
      setIsActivateModalOpen(false);
      fetchData();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengaktifkan modul');
    } finally {
      setActivating(false);
    }
  };

  const handleDeactivateModule = () => {
    Modal.confirm({
      title: 'Nonaktifkan Modul InWhatsApp?',
      content: 'Layanan WhatsApp Gateway, pengiriman struk otomatis, dan notifikasi OTP via WA akan dinonaktifkan sepenuhnya dari toko Anda.',
      okText: 'Nonaktifkan',
      okType: 'danger',
      onOk: async () => {
        try {
          const { data } = await axios.post(`/admin/modules/inwhatsapp/deactivate`);
          message.success(data.message || 'Modul InWhatsApp berhasil dinonaktifkan.');
          setConnectionInfo(null);
          fetchData();
        } catch (error) {
          message.error('Gagal menonaktifkan modul.');
        }
      }
    });
  };

  const handleUpdateDelay = async (val) => {
    try {
      // Update blast_delay in store settings
      await axios.put('/admin/store-settings', {
        settings: {
          ...storeSettings,
          blast_delay: val
        }
      });
      setStoreSettings(prev => ({ ...prev, blast_delay: val }));
      message.success('Jeda pengiriman berhasil diperbarui.');
    } catch (error) {
      message.error('Gagal memperbarui jeda pengiriman.');
    }
  };

  const handleToggleSendReceiptWa = async (checked) => {
    try {
      await axios.put('/admin/store-settings', {
        settings: {
          ...storeSettings,
          send_receipt_wa: checked ? 1 : 0
        }
      });
      setStoreSettings(prev => ({ ...prev, send_receipt_wa: checked ? 1 : 0 }));
      message.success(`Pengiriman nota via WhatsApp ${checked ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (error) {
      message.error('Gagal memperbarui pengaturan pengiriman nota.');
    }
  };

  const handleLogoutSession = async () => {
    Modal.confirm({
      title: 'Putuskan Sesi WhatsApp?',
      content: 'Tindakan ini akan menghapus sesi login WhatsApp di gateway lokal. Anda harus memindai ulang QR Code untuk menghubungkannya kembali.',
      okText: 'Putuskan Sesi',
      okType: 'danger',
      onOk: async () => {
        try {
          const publicSettingsRes = await axios.get('/public/system-settings');
          const inwhatsappUrl = publicSettingsRes.data.inwhatsapp_url || 'https://inwhatsapp.inkasir.com';
          
          await axios.post(`${inwhatsappUrl}/api/logout?apiKey=inwhatsapp_secret&sessionId=tenant_${tenantId}`);
          message.success('Berhasil logout sesi WhatsApp.');
          setTimeout(() => checkInWhatsAppStatus(), 1500);
        } catch (error) {
          message.error('Gagal logout sesi WhatsApp. Pastikan gateway berjalan.');
        }
      }
    });
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '24px', gap: '12px' }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/admin/modules')} />
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '700' }}>Pengaturan Modul Add-on</h2>
          <p style={{ color: '#666', margin: 0 }}>Aktifkan modul tambahan untuk memperluas fungsionalitas sistem kasir InKasir.</p>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '80px 0' }}>
          <Spin size="large" tip="Memuat modul..." />
        </div>
      ) : (
        <Row gutter={[24, 24]}>
          {/* Module Card List */}
          <Col span={16}>
            <Card 
              hoverable
              title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Space>
                    <SafetyCertificateOutlined style={{ color: '#10B981', fontSize: '20px' }} />
                    <span style={{ fontSize: '16px', fontWeight: '700' }}>{inwhatsappModule.name}</span>
                  </Space>
                  <Tag color={inwhatsappModule.is_active ? 'green' : 'default'} style={{ borderRadius: '4px', padding: '2px 8px' }}>
                    {inwhatsappModule.is_active ? 'AKTIF' : 'NONAKTIF'}
                  </Tag>
                </div>
              }
              style={{ borderRadius: '12px', border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
            >
              <p style={{ fontSize: '14px', color: '#4B5563', lineHeight: '20px', marginBottom: '20px' }}>
                {inwhatsappModule.description}
              </p>

              <div style={{ background: '#F9FAFB', padding: '16px', borderRadius: '8px', border: '1px solid #E5E7EB', marginBottom: '24px' }}>
                <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: '700', color: '#374151' }}>🔥 Keunggulan InWhatsApp Gateway:</h4>
                <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '13px', color: '#4B5563', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <li><strong>Humanized Delays:</strong> Jeda waktu pengiriman pesan yang dirancang acak layaknya manusia mengetik manual.</li>
                  <li><strong>Typing Simulation:</strong> Menampilkan status "sedang mengetik..." sebelum pesan dikirim agar terlihat natural oleh server WhatsApp.</li>
                  <li><strong>Sequential Queue:</strong> Pesan antre satu per satu secara berurutan, menghindari ban akibat spamming massal secara simultan.</li>
                  <li><strong>Receipt image PNG:</strong> Mengirimkan struk nota digital langsung berupa gambar beresolusi tinggi ke chat pelanggan.</li>
                </ul>
              </div>

              <div style={{ background: '#FFFBEB', padding: '12px 16px', borderRadius: '8px', border: '1px solid #FDE68A', marginBottom: '24px', display: 'flex', gap: '10px' }}>
                <WarningOutlined style={{ color: '#D97706', fontSize: '16px', marginTop: '2px' }} />
                <div>
                  <h5 style={{ margin: '0 0 4px 0', fontSize: '12px', fontWeight: '700', color: '#92400E' }}>⚠️ Disclaimer Unofficial</h5>
                  <p style={{ margin: 0, fontSize: '11px', color: '#B45309', lineHeight: '16px' }}>
                    Layanan integrasi InWhatsApp POS ini adalah layanan <strong>unofficial (tidak resmi)</strong>. Layanan ini sama sekali tidak berafiliasi, dikelola, atau didukung secara resmi oleh WhatsApp Inc. atau Meta Platforms Inc. Risiko pemblokiran nomor akibat aktivitas spamming merupakan tanggung jawab penuh pengguna.
                  </p>
                </div>
              </div>

              {!inwhatsappModule.is_active ? (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '13px', color: '#9CA3AF' }}>Mulai dari</span>
                    <h3 style={{ margin: 0, color: '#C23A00', fontWeight: '800' }}>Rp 35.000 <span style={{ fontSize: '12px', fontWeight: '400', color: '#6B7280' }}>/ bulan</span></h3>
                  </div>
                  <Button type="primary" size="large" onClick={handleOpenActivateModal} style={{ backgroundColor: '#C23A00', borderColor: '#C23A00', borderRadius: '8px' }}>
                    Aktifkan Modul
                  </Button>
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #E5E7EB', paddingTop: '16px' }}>
                  <div>
                    <span style={{ fontSize: '12px', color: '#9CA3AF' }}>Berlaku hingga</span>
                    <p style={{ margin: 0, fontWeight: '700', color: '#374151' }}>
                      {inwhatsappModule.expires_at ? new Date(inwhatsappModule.expires_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Lifetime'}
                    </p>
                  </div>
                  <Button danger type="text" onClick={handleDeactivateModule}>
                    Nonaktifkan Modul
                  </Button>
                </div>
              )}
            </Card>

            {/* InWhatsApp Connection Manager (Only if Active) */}
            {inwhatsappModule.is_active && (
              <Card 
                title={<span style={{ fontWeight: '700' }}>Setup & Koneksi InWhatsApp</span>}
                style={{ marginTop: '24px', borderRadius: '12px', border: '1px solid #e5e7eb' }}
                extra={
                  <Button 
                    type="text" 
                    icon={<SyncOutlined spin={checkingConnection} />} 
                    onClick={checkInWhatsAppStatus}
                  >
                    Refresh Status
                  </Button>
                }
              >
                {connectionInfo ? (
                  <div>
                    {connectionInfo.status === 'connected' ? (
                      <Alert
                        message={connectionInfo.gateway_type === 'meta' ? "Terhubung Meta Cloud API" : "Terhubung Natively"}
                        description={connectionInfo.gateway_type === 'meta'
                          ? "Sistem terhubung menggunakan API resmi Meta Cloud. Notifikasi, OTP, dan struk kasir akan terkirim secara instan melalui nomor terverifikasi Meta."
                          : "InWhatsApp Gateway lokal Anda aktif dan terhubung dengan akun WhatsApp Anda. Antrean pesan siap mengirim struk kasir dan kode OTP secara real-time."
                        }
                        type="success"
                        showIcon
                        icon={<CheckCircleOutlined />}
                        style={{ borderRadius: '8px', marginBottom: '24px' }}
                      />
                    ) : (
                      <Alert
                        message="Belum Terhubung"
                        description={connectionInfo.message || "Sesi WhatsApp belum ditautkan. Pindai QR Code di panel kanan untuk menghubungkan WhatsApp toko Anda."}
                        type="warning"
                        showIcon
                        icon={<WarningOutlined />}
                        style={{ borderRadius: '8px', marginBottom: '24px' }}
                      />
                    )}

                    <Row gutter={24} style={{ marginBottom: '20px' }}>
                       <Col span={8}>
                        <Card size="small" style={{ borderRadius: '8px', textAlign: 'center', background: '#F9FAFB' }}>
                          <Statistic 
                            title="Status Koneksi" 
                            value={connectionInfo.status === 'connected' ? 'Aktif' : 'Terputus'} 
                            valueStyle={{ color: connectionInfo.status === 'connected' ? '#10B981' : '#EF4444', fontWeight: '800', fontSize: '18px' }}
                          />
                        </Card>
                      </Col>
                      <Col span={8}>
                        <Card size="small" style={{ borderRadius: '8px', textAlign: 'center', background: '#F9FAFB' }}>
                          <Statistic 
                            title="Antrean Pesan" 
                            value={connectionInfo.queue_length || 0} 
                            valueStyle={{ color: '#F59E0B', fontWeight: '800', fontSize: '18px' }}
                            suffix="pesan"
                          />
                        </Card>
                      </Col>
                      <Col span={8}>
                        <Card size="small" style={{ borderRadius: '8px', textAlign: 'center', background: '#F9FAFB' }}>
                          <Statistic 
                            title="Tipe Gateway" 
                            value={connectionInfo.gateway_type === 'meta' ? 'Meta Cloud API' : 'InWhatsApp'} 
                            valueStyle={{ color: '#C23A00', fontWeight: '800', fontSize: '18px' }}
                          />
                        </Card>
                      </Col>
                    </Row>

                    <div style={{ borderTop: '1px solid #F0F0F0', paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <h4 style={{ margin: 0, fontWeight: '700' }}>Jeda Pengiriman Antrean (Detik)</h4>
                          <p style={{ margin: 0, color: '#888', fontSize: '12px' }}>Jeda dasar pengiriman per pesan. Disarankan 5-15 detik untuk keamanan optimal.</p>
                        </div>
                        <InputNumber
                          min={2}
                          max={300}
                          value={storeSettings?.blast_delay || 5}
                          onChange={handleUpdateDelay}
                          addonAfter="detik"
                          style={{ width: '150px' }}
                        />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F0F0F0', paddingTop: '16px' }}>
                        <div>
                          <h4 style={{ margin: 0, fontWeight: '700' }}>Kirim Nota via WhatsApp</h4>
                          <p style={{ margin: 0, color: '#888', fontSize: '12px' }}>Kirim struk digital otomatis ke nomor WhatsApp pelanggan setelah checkout.</p>
                        </div>
                        <Switch
                          checkedChildren="Aktif"
                          unCheckedChildren="Nonaktif"
                          checked={!!storeSettings?.send_receipt_wa}
                          onChange={handleToggleSendReceiptWa}
                        />
                      </div>

                      {connectionInfo.status === 'connected' && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                          <Button danger icon={<PoweroffOutlined />} onClick={handleLogoutSession}>
                            Keluar dari Sesi WA
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px 0' }}>
                    <Spin tip="Memeriksa status koneksi..." />
                  </div>
                )}
              </Card>
            )}
          </Col>

          {/* Setup / QR Scan Panel */}
          <Col span={8}>
            <Card 
              title={<span style={{ fontWeight: '700' }}>Scan QR Code Tautan</span>}
              style={{ borderRadius: '12px', border: '1px solid #e5e7eb', height: '100%' }}
            >
              {inwhatsappModule.is_active ? (
                !connectionInfo ? (
                  <div style={{ textAlign: 'center', padding: '40px 0' }}>
                    <Spin tip="Memeriksa status..." />
                  </div>
                ) : connectionInfo.status === 'connected' ? (
                  <div style={{ textAlign: 'center', padding: '40px 0' }}>
                    <CheckCircleOutlined style={{ fontSize: '64px', color: '#10B981', marginBottom: '16px' }} />
                    <h3 style={{ margin: 0, fontWeight: '700' }}>Sudah Terhubung!</h3>
                    <p style={{ color: '#6B7280', fontSize: '13px', marginTop: '8px' }}>
                      Ponsel Anda telah ditautkan dengan sukses. Anda tidak perlu memindai QR Code lagi kecuali Anda memutus sesi ini.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div 
                      style={{ 
                        width: '100%', 
                        height: '280px', 
                        border: '2px dashed #E5E7EB', 
                        borderRadius: '8px', 
                        overflow: 'hidden',
                        position: 'relative',
                        background: '#F9FAFB'
                      }}
                    >
                      {connectionInfo?.server_active === false ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '20px', textAlign: 'center' }}>
                          <WarningOutlined style={{ fontSize: '48px', color: '#EF4444', marginBottom: '12px' }} />
                          <h4 style={{ margin: 0, fontWeight: '700', color: '#EF4444' }}>Server InWhatsApp Offline</h4>
                          <p style={{ color: '#6B7280', fontSize: '12px', marginTop: '8px', lineHeight: '16px' }}>
                            Gagal terhubung ke service InWhatsApp lokal di port 5001. Silakan jalankan service terlebih dahulu untuk memuat QR Code.
                          </p>
                        </div>
                      ) : (
                        <iframe 
                          key={iframeKey}
                          src={`${inwhatsappUrl}/qr?embed=true&sessionId=tenant_${tenantId}&t=${iframeKey}`} 
                          style={{ 
                            width: '100%', 
                            height: '100%', 
                            border: 'none', 
                            overflow: 'hidden'
                          }} 
                          scrolling="no"
                          title="QR Code Scanner"
                        />
                      )}
                    </div>
                    <Button 
                      type="primary" 
                      icon={<SyncOutlined />} 
                      onClick={checkInWhatsAppStatus}
                      style={{ marginTop: '16px', width: '100%', borderRadius: '6px' }}
                    >
                      Perbarui Koneksi
                    </Button>
                    <p style={{ fontSize: '11px', color: '#9CA3AF', textAlign: 'center', marginTop: '10px', lineHeight: '14px' }}>
                      Catatan: QR code di atas ter-refresh secara otomatis. Pastikan aplikasi InWhatsApp service di server Anda telah aktif dan berjalan di port 5001.
                    </p>
                  </div>
                )
              ) : (
                <div style={{ textAlign: 'center', padding: '60px 0', color: '#9CA3AF' }}>
                  <QuestionCircleOutlined style={{ fontSize: '48px', marginBottom: '16px' }} />
                  <p style={{ fontSize: '13px' }}>Aktifkan modul InWhatsApp terlebih dahulu untuk memunculkan QR Code scan tautan.</p>
                </div>
              )}
            </Card>
          </Col>
        </Row>
      )}

      {/* Activation Modal */}
      <Modal
        title="Aktifkan Modul InWhatsApp Gateway"
        open={isActivateModalOpen}
        onCancel={() => setIsActivateModalOpen(false)}
        onOk={handleActivateModule}
        confirmLoading={activating}
        okText="Konfirmasi & Bayar"
        cancelText="Batal"
        width={480}
      >
        <div style={{ padding: '8px 0' }}>
          <p style={{ color: '#4B5563', fontSize: '14px', marginBottom: '20px' }}>
            Silakan pilih siklus penagihan untuk modul WhatsApp Gateway (InWhatsApp) toko Anda. Biaya akan ditambahkan ke tagihan langganan InKasir Anda.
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
                  <span style={{ fontWeight: '800', color: '#C23A00', fontSize: '15px' }}>
                    Rp {inwhatsappModule.price_monthly ? inwhatsappModule.price_monthly.toLocaleString('id-ID') : '35.000'} / bln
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
                  <span style={{ fontWeight: '800', color: '#C23A00', fontSize: '15px' }}>
                    Rp {inwhatsappModule.price_yearly ? inwhatsappModule.price_yearly.toLocaleString('id-ID') : '350.000'} / thn
                  </span>
                </div>
              </div>
            </Radio.Group>
          </div>


        </div>
      </Modal>
    </div>
  );
}
