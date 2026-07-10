import React, { useState, useEffect } from 'react';
import { Card, Button, message, Typography, Radio, Spin, Space, Divider } from 'antd';
import { SafetyCertificateOutlined, LoadingOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';

const { Title, Text } = Typography;

export default function ChoosePaymentPage() {
  const [searchParams] = useSearchParams();
  const ref = searchParams.get('ref');
  const email = searchParams.get('email');

  const [loadingInfo, setLoadingInfo] = useState(true);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [paymentChannels, setPaymentChannels] = useState([]);
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (!ref) {
      setErrorMsg('Nomor referensi pembayaran tidak ditemukan.');
      setLoadingInfo(false);
      return;
    }

    // 1. Fetch Payment Info
    axios.get(`/public/payment/info?ref=${ref}`)
      .then(res => {
        setPaymentInfo(res.data);
        setLoadingInfo(false);

        // 2. Fetch Active Payment Channels
        setLoadingChannels(true);
        return axios.get('/public/payment-channels');
      })
      .then(res => {
        setPaymentChannels(res.data);
        if (res.data.length > 0) {
          setSelectedChannel(res.data[0].code);
        }
      })
      .catch(err => {
        console.error(err);
        setErrorMsg(err.response?.data?.message || 'Gagal memuat informasi tagihan.');
      })
      .finally(() => {
        setLoadingChannels(false);
      });
  }, [ref]);

  const handlePay = async () => {
    if (!selectedChannel) {
      message.error('Harap pilih metode pembayaran!');
      return;
    }
    if (!email && !paymentInfo?.email) {
      message.error('Data email pelanggan tidak ditemukan.');
      return;
    }

    setProcessing(true);
    try {
      const targetEmail = email || paymentInfo.email;
      const res = await axios.post('/public/payment/regenerate', {
        email: targetEmail,
        payment_method: selectedChannel,
        ref: ref
      });

      if (res.data?.checkout_url) {
        window.location.href = res.data.checkout_url;
      } else {
        message.error('Gagal memproses pembayaran. Tautan kosong.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal membuat transaksi pembayaran.');
    } finally {
      setProcessing(false);
    }
  };

  if (loadingInfo) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', flexDirection: 'column', gap: 16 }}>
        <Spin indicator={<LoadingOutlined style={{ fontSize: 40, color: '#FF750F' }} spin />} />
        <Text style={{ color: '#64748b', fontWeight: 500 }}>Memuat informasi tagihan pembayaran...</Text>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 24 }}>
        <Card style={{ maxWidth: 450, width: '100%', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)', textAlign: 'center', padding: '12px' }}>
          <span style={{ fontSize: 48 }}>⚠️</span>
          <Title level={4} style={{ marginTop: 16, color: '#1e293b' }}>Terjadi Kesalahan</Title>
          <Text type="danger" style={{ display: 'block', marginBottom: 24, fontSize: 14 }}>{errorMsg}</Text>
          <Button type="primary" size="large" onClick={() => window.location.reload()} style={{ background: '#FF750F', border: 'none', borderRadius: 8, height: 44 }}>
            Coba Lagi
          </Button>
        </Card>
      </div>
    );
  }

  const isSub = paymentInfo.type === 'subscription';
  const itemName = isSub 
    ? `Langganan Paket ${paymentInfo.plan_name}` 
    : `Aktivasi Modul ${paymentInfo.module_name}`;
  const billingText = paymentInfo.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan';

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc', padding: '24px 16px', alignItems: 'center', justifyContent: 'center' }}>
      <Card
        style={{
          maxWidth: 500,
          width: '100%',
          borderRadius: 20,
          boxShadow: '0 10px 30px rgba(0,0,0,0.04)',
          border: '1px solid #e2e8f0',
          overflow: 'hidden'
        }}
        styles={{ body: { padding: '32px 24px' } }}
      >
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Title level={3} style={{ margin: 0, fontWeight: 800, color: '#0f172a' }}>
            Pilih Metode Pembayaran
          </Title>
          <Text style={{ color: '#64748b', fontSize: 14, marginTop: 4, display: 'block' }}>
            Selesaikan tagihan Anda dengan aman dan cepat
          </Text>
        </div>

        {/* Invoice Summary */}
        <div style={{ background: 'linear-gradient(135deg, #FFF7F0 0%, #FFF1E6 100%)', border: '1px solid #ffe3cd', borderRadius: 16, padding: '20px 24px', marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 13, color: '#8f4f1d', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>Item Transaksi</div>
              <Text style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', display: 'block', marginTop: 4 }}>
                {itemName}
              </Text>
              <Text style={{ fontSize: 13, color: '#64748b' }}>
                Siklus: {billingText}
              </Text>
            </div>
            <span style={{ background: '#FF750F', color: '#fff', fontSize: 11, fontWeight: 700, padding: '4px 8px', borderRadius: 6, textTransform: 'uppercase' }}>
              Pending
            </span>
          </div>

          <Divider style={{ margin: '12px 0', borderColor: '#ffd8bc' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: '#475569', fontWeight: 500 }}>Total Tagihan:</span>
            <span style={{ fontSize: 24, fontWeight: 800, color: '#FF750F' }}>
              Rp {Number(paymentInfo.amount).toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Payment Channel Options */}
        <div style={{ fontWeight: 700, marginBottom: 16, color: '#1e293b', fontSize: 15 }}>
          Metode Pembayaran Tersedia:
        </div>

        {loadingChannels ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Spin tip="Memuat opsi pembayaran..." />
          </div>
        ) : (
          <Radio.Group
            value={selectedChannel}
            onChange={e => setSelectedChannel(e.target.value)}
            style={{ width: '100%' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto', padding: '2px', marginBottom: 32 }}>
              {paymentChannels.length === 0 ? (
                <div style={{ padding: '24px', borderRadius: 12, background: '#f8fafc', border: '1px solid #e2e8f0', color: '#64748b', textAlign: 'center' }}>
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
                      borderRadius: 12,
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
          loading={processing}
          onClick={handlePay}
          style={{
            height: 52,
            borderRadius: 12,
            background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
            border: 'none',
            fontWeight: 700,
            fontSize: 16,
            boxShadow: '0 4px 14px rgba(255, 117, 15, 0.3)'
          }}
        >
          Konfirmasi & Bayar Sekarang
        </Button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16, color: '#64748b', fontSize: 12 }}>
          <SafetyCertificateOutlined style={{ color: '#10b981', fontSize: 14 }} />
          <span>Didukung oleh Gerbang Pembayaran Aman.</span>
        </div>
      </Card>
    </div>
  );
}
