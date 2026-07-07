import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, Button, Typography, Space, Spin, Result, Divider, message, notification } from 'antd';
import { CopyOutlined, CheckCircleOutlined, WhatsAppOutlined, WalletOutlined, ShoppingOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;

export default function ManualPaymentPage() {
  const [searchParams] = useSearchParams();
  const ref = searchParams.get('ref');

  const [loading, setLoading] = useState(true);
  const [paymentData, setPaymentData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchPaymentInfo = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/public/payment/info?ref=${ref}`);
      setPaymentData(data);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Nomor referensi tagihan tidak valid atau tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (ref) {
      fetchPaymentInfo();
    } else {
      setErrorMsg('Parameter referensi (ref) diperlukan.');
      setLoading(false);
    }
  }, [ref]);

  const handleCopy = (text, type = 'rekening') => {
    navigator.clipboard.writeText(text);
    message.success(`Nomor ${type} berhasil disalin!`);
  };

  const handleWhatsAppConfirm = () => {
    if (!paymentData) return;
    const phone = paymentData.support_whatsapp || '6285706396393';
    const amountFmt = Number(paymentData.amount).toLocaleString('id-ID');
    const typeLabel = paymentData.type === 'module' ? `aktivasi modul *${paymentData.module_name}*` : `langganan paket *${paymentData.plan_name}* (${paymentData.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'})`;
    
    const text = `Halo Admin, saya ingin mengonfirmasi pembayaran manual untuk:\n\n` +
      `• Toko/Outlet: *${paymentData.store_name}*\n` +
      `• Keperluan: ${typeLabel}\n` +
      `• Nominal Transfer: *Rp ${amountFmt}*\n` +
      `• Ref Tagihan: *${paymentData.ref}*\n\n` +
      `Saya telah melakukan transfer ke rekening tujuan. Mohon bantuannya untuk melakukan aktivasi manual. Terima kasih!`;
      
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#f8fafc' }}>
        <Spin size="large" />
        <Text style={{ marginTop: 16, color: '#64748b' }}>Memuat instruksi pembayaran...</Text>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#f8fafc', padding: 20 }}>
        <Card style={{ maxWidth: 500, width: '100%', borderRadius: 16, boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05)' }}>
          <Result
            status="warning"
            title="Tagihan Tidak Ditemukan"
            subTitle={errorMsg}
            extra={
              <Button type="primary" onClick={() => window.location.href = '/login'} style={{ borderRadius: 8, background: '#FF4F18', borderColor: '#FF4F18' }}>
                Kembali ke Login
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const isPaid = paymentData.status === 'active' || paymentData.status === 'paid';
  const amountFormatted = Number(paymentData.amount).toLocaleString('id-ID');

  // Regex/Parser to split bank transfer account lines from super admin manual instructions
  const instructions = paymentData.payment_instructions || 'Silakan hubungi admin untuk info rekening transfer.';

  return (
    <div style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 100%)', minHeight: '100vh', padding: '40px 20px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
      <Card
        style={{
          maxWidth: 600,
          width: '100%',
          borderRadius: 24,
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          border: 'none',
          overflow: 'hidden'
        }}
        bodyStyle={{ padding: 0 }}
      >
        {/* Card Header styling */}
        <div style={{ background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)', padding: '32px 24px', textAlign: 'center', color: '#fff' }}>
          <WalletOutlined style={{ fontSize: 40, marginBottom: 12, opacity: 0.9 }} />
          <Title level={3} style={{ color: '#fff', margin: 0, fontWeight: 800 }}>Instruksi Transfer Manual</Title>
          <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 13, fontFamily: 'monospace' }}>REF: {paymentData.ref}</Text>
        </div>

        <div style={{ padding: '24px 32px' }}>
          {isPaid ? (
            <Result
              status="success"
              title="Tagihan Telah Lunas!"
              subTitle="Pembayaran untuk tagihan ini sudah dikonfirmasi dan status langganan/modul Anda telah aktif."
              extra={
                <Button type="primary" onClick={() => window.location.href = '/login'} style={{ borderRadius: 8, background: '#10B981', borderColor: '#10B981' }}>
                  Masuk ke Dashboard
                </Button>
              }
            />
          ) : (
            <>
              {/* Rincian Invoice */}
              <div style={{ background: '#f8fafc', borderRadius: 16, padding: '16px 20px', border: '1px solid #e2e8f0', marginBottom: 24 }}>
                <Title level={5} style={{ margin: '0 0 12px 0', color: '#475569' }}>Rincian Tagihan</Title>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text type="secondary">Nama Toko:</Text>
                  <Text strong>{paymentData.store_name}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text type="secondary">Produk/Layanan:</Text>
                  <Text strong>
                    {paymentData.type === 'module' ? (
                      <span style={{ color: '#FF4F18' }}><ShoppingOutlined /> Modul {paymentData.module_name}</span>
                    ) : (
                      <span>Paket {paymentData.plan_name} ({paymentData.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'})</span>
                    )}
                  </Text>
                </div>
                <Divider style={{ margin: '8px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                  <Text strong style={{ fontSize: 15 }}>Jumlah Transfer:</Text>
                  <Text strong style={{ fontSize: 24, color: '#FF2B0F' }}>
                    Rp {amountFormatted}
                  </Text>
                </div>
              </div>

              {/* Rekening Tujuan */}
              <div style={{ marginBottom: 24 }}>
                <Title level={5} style={{ color: '#475569', marginBottom: 12 }}>Informasi Rekening Tujuan</Title>
                <div style={{ 
                  whiteSpace: 'pre-line', 
                  fontSize: 14, 
                  lineHeight: 1.6, 
                  background: '#fff7ed', 
                  border: '1px solid #ffedd5', 
                  borderRadius: 16, 
                  padding: '16px 20px',
                  color: '#c2410c',
                  marginBottom: 16
                }}>
                  {instructions}
                </div>
                
                {/* Visual Copy Bank Info Help */}
                <div style={{ textAlign: 'center', marginTop: 8 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    ⚠️ *Harap transfer tepat sesuai nominal di atas untuk mempermudah verifikasi.*
                  </Text>
                </div>
              </div>

              <Divider style={{ margin: '20px 0' }} />

              {/* WhatsApp Confirmation CTA */}
              <div style={{ textAlign: 'center' }}>
                <Paragraph style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>
                  Sudah melakukan transfer? Klik tombol di bawah ini untuk mengirimkan bukti transfer via WhatsApp ke Customer Support kami agar status langganan Anda segera diaktifkan.
                </Paragraph>
                <Button
                  type="primary"
                  icon={<WhatsAppOutlined />}
                  onClick={handleWhatsAppConfirm}
                  size="large"
                  style={{
                    backgroundColor: '#25D366',
                    borderColor: '#25D366',
                    height: 48,
                    borderRadius: 12,
                    fontSize: 16,
                    fontWeight: 700,
                    width: '100%',
                    boxShadow: '0 4px 12px rgba(37, 211, 102, 0.2)'
                  }}
                >
                  Konfirmasi via WhatsApp
                </Button>

                <Button
                  type="link"
                  icon={<ArrowLeftOutlined />}
                  onClick={() => window.location.href = '/login'}
                  style={{ marginTop: 16, color: '#64748b' }}
                >
                  Kembali ke Dashboard / Login
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
