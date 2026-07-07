import React from 'react';
import { Card, Button, Typography, Space } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

const { Title, Text, Paragraph } = Typography;

export default function PaymentSuccessPage() {
  const navigate = useNavigate();

  return (
    <div style={{ 
      background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)', 
      minHeight: '100vh', 
      padding: '40px 20px', 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center',
      fontFamily: 'Outfit, sans-serif'
    }}>
      <Card
        style={{
          maxWidth: 550,
          width: '100%',
          borderRadius: 24,
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 10px 10px -5px rgba(0, 0, 0, 0.02)',
          border: '1px solid #bbf7d0',
          textAlign: 'center',
          overflow: 'hidden'
        }}
      >
        <div style={{ padding: '20px 10px' }}>
          <CheckCircleFilled style={{ fontSize: 72, color: '#10b981', marginBottom: 20 }} />
          
          <Title level={2} style={{ margin: '0 0 8px 0', fontWeight: 800, color: '#0f172a' }}>
            Pembayaran Berhasil!
          </Title>
          
          <Text style={{ fontSize: 16, color: '#475569', display: 'block', marginBottom: 24 }}>
            Selamat! Pembayaran Anda telah terkonfirmasi secara instan oleh sistem. Akun dan lisensi toko Anda kini sudah aktif sepenuhnya.
          </Text>

          <div style={{ 
            background: '#f8fafc', 
            borderRadius: 16, 
            padding: 20, 
            marginBottom: 28, 
            textAlign: 'left',
            border: '1px solid #e2e8f0' 
          }}>
            <Paragraph style={{ margin: 0, fontSize: 14, color: '#0f172a', lineHeight: '24px' }}>
              • **Status Lisensi**: <span style={{ color: '#10b981', fontWeight: 700 }}>AKTIF (Premium)</span><br />
              • **Masa Aktif**: Langsung diperbarui secara otomatis<br />
              • **Detail Akun**: Silakan login menggunakan email & password yang telah didaftarkan.
            </Paragraph>
          </div>

          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Button
              type="primary"
              size="large"
              block
              onClick={() => navigate('/login')}
              style={{
                height: 48,
                borderRadius: 12,
                background: '#ff4f18',
                borderColor: '#ff4f18',
                fontWeight: 700,
                fontSize: 15,
                boxShadow: '0 10px 15px -3px rgba(255, 79, 24, 0.25)'
              }}
            >
              Masuk ke Dashboard Toko
            </Button>
            
            <Button
              type="link"
              onClick={() => navigate('/')}
              style={{ color: '#64748b', fontWeight: 600 }}
            >
              Kembali ke Beranda
            </Button>
          </Space>
        </div>
      </Card>
    </div>
  );
}
