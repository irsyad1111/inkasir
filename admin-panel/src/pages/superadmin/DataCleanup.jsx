import React, { useState } from 'react';
import { Card, Button, Row, Col, Divider, Typography, Modal, Alert, Input, message } from 'antd';
import { WarningOutlined, DeleteOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Paragraph } = Typography;

export default function DataCleanup() {
  const [cleanupType, setCleanupType] = useState(null);
  const [cleanupVisible, setCleanupVisible] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [userCodeInput, setUserCodeInput] = useState('');
  const [cleaning, setCleaning] = useState(false);

  const triggerCleanup = (type) => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setCleanupType(type);
    setVerificationCode(code);
    setUserCodeInput('');
    setCleanupVisible(true);
  };

  const handleExecuteCleanup = async () => {
    if (userCodeInput !== verificationCode) {
      message.error('Kode verifikasi salah! Silakan coba lagi.');
      return;
    }

    setCleaning(true);
    try {
      const endpoint = cleanupType === 'tenants-users' 
        ? '/super-admin/system-settings/cleanup/tenants-users' 
        : '/super-admin/system-settings/cleanup/products-transactions';
      
      const { data } = await axios.post(endpoint);
      if (data.success) {
        message.success(data.message);
        setCleanupVisible(false);
      } else {
        message.error(data.message || 'Gagal membersihkan data.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Terjadi kesalahan sistem saat membersihkan data.');
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div style={{ padding: '24px', maxWidth: 1000, margin: '0 auto' }}>
      <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)', border: '1px solid #f0f0f0' }}>
        <div style={{ padding: '8px 0' }}>
          <Title level={3} style={{ marginBottom: 8, color: '#ff4d4f', display: 'flex', alignItems: 'center' }}>
            <WarningOutlined style={{ marginRight: 10 }} />
            Pusat Pembersihan & Reset Data Sistem
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 24, fontSize: 14 }}>
            Fitur ini digunakan oleh Superadmin untuk membersihkan data database secara massal. Tindakan ini bersifat <strong>IRREVERSIBLE</strong> (tidak dapat dibatalkan). Harap berhati-hati sebelum melakukan aksi.
          </Paragraph>
          <Divider />

          <Row gutter={[24, 24]}>
            <Col xs={24} md={12}>
              <Card 
                title={<span style={{ color: '#d9363e', fontWeight: 'bold' }}>🧹 Reset Semua Toko + User</span>}
                bordered={true}
                style={{ borderRadius: 12, borderColor: '#ffccc7', background: '#fff2f0' }}
              >
                <Paragraph style={{ fontSize: 13, color: '#434343', lineHeight: '22px', minHeight: 80, marginBottom: 16 }}>
                  Tindakan ini akan menghapus <strong>seluruh data penyewa (tenants/stores)</strong> beserta seluruh pengguna (users) cabang, karyawan, absensi, transaksi, dan produk mereka dari sistem. Akun Superadmin tetap aman.
                </Paragraph>
                <Button 
                  type="primary" 
                  danger 
                  size="large"
                  onClick={() => triggerCleanup('tenants-users')}
                  style={{ width: '100%', fontWeight: 700, borderRadius: 8 }}
                >
                  Hapus Semua Toko & User
                </Button>
              </Card>
            </Col>

            <Col xs={24} md={12}>
              <Card 
                title={<span style={{ color: '#d9363e', fontWeight: 'bold' }}>📦 Reset Katalog Produk & Transaksi</span>}
                bordered={true}
                style={{ borderRadius: 12, borderColor: '#ffd591', background: '#fffbe6' }}
              >
                <Paragraph style={{ fontSize: 13, color: '#434343', lineHeight: '22px', minHeight: 80, marginBottom: 16 }}>
                  Tindakan ini akan menghapus seluruh data <strong>katalog produk, stok produk, riwayat mutasi stok, serta seluruh log transaksi penjualan/kasir</strong> dari semua toko. Akun toko dan user tetap utuh.
                </Paragraph>
                <Button 
                  type="primary" 
                  danger
                  ghost
                  size="large"
                  onClick={() => triggerCleanup('products-transactions')}
                  style={{ width: '100%', fontWeight: 700, borderRadius: 8 }}
                >
                  Reset Produk & Transaksi
                </Button>
              </Card>
            </Col>
          </Row>
        </div>
      </Card>

      <Modal
        title={<span style={{ color: '#ff4d4f', fontWeight: 800 }}><WarningOutlined /> Verifikasi Penghapusan Data</span>}
        open={cleanupVisible}
        onOk={handleExecuteCleanup}
        onCancel={() => setCleanupVisible(false)}
        confirmLoading={cleaning}
        okText="Ya, Hapus Permanen"
        cancelText="Batal"
        okButtonProps={{ danger: true, size: 'large', style: { borderRadius: 8 } }}
        cancelButtonProps={{ size: 'large', style: { borderRadius: 8 } }}
      >
        <div style={{ padding: '8px 0' }}>
          <Alert
            message="⚠️ PERINGATAN KERAS"
            description="Tindakan ini tidak dapat dibatalkan (IRREVERSIBLE). Seluruh data yang dihapus akan hilang selamanya dari database."
            type="error"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />
          <p style={{ fontSize: 13, color: '#434343' }}>
            Untuk mengonfirmasi tindakan ini, masukkan kode verifikasi berikut:
          </p>
          <div style={{ background: '#f5f5f5', border: '1px solid #d9d9d9', borderRadius: 8, padding: '12px 0', textAlign: 'center', margin: '12px 0', letterSpacing: 4, fontSize: 24, fontWeight: 900, color: '#141414', fontFamily: 'monospace' }}>
            {verificationCode}
          </div>
          <Input
            placeholder="Masukkan kode verifikasi di atas"
            value={userCodeInput}
            onChange={(e) => setUserCodeInput(e.target.value.toUpperCase())}
            size="large"
            style={{ borderRadius: 8, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}
          />
        </div>
      </Modal>
    </div>
  );
}
