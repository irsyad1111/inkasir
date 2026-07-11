import React, { useState } from 'react';
import { Card, Button, Divider, Typography, Modal, Alert, Input, Checkbox, Row, Col, message } from 'antd';
import { WarningOutlined, DeleteOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Paragraph, Text } = Typography;

export default function DataCleanup() {
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [cleanupVisible, setCleanupVisible] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [userCodeInput, setUserCodeInput] = useState('');
  const [cleaning, setCleaning] = useState(false);

  const categoriesList = [
    {
      key: 'tenants-users',
      title: '🧹 Reset Semua Toko + User',
      description: 'Menghapus seluruh toko (tenants/stores), akun user (owner/kasir/staf), cabang, data karyawan, absensi, slip gaji, dan data member. Akun Superadmin Anda tetap aman.',
      color: '#fff2f0',
      borderColor: '#ffccc7'
    },
    {
      key: 'products',
      title: '📦 Reset Katalog Produk & Stok',
      description: 'Menghapus kategori produk, satuan unit, data produk, varian produk, stok produk di cabang, riwayat mutasi stok, serta data supplier.',
      color: '#fffbe6',
      borderColor: '#ffd591'
    },
    {
      key: 'transactions',
      title: '💰 Reset Log Transaksi & Kasir',
      description: 'Menghapus semua riwayat transaksi penjualan POS, struk pembayaran, log sesi laci kasir (cash register), catatan utang-piutang toko, serta purchase order supplier.',
      color: '#f9f0ff',
      borderColor: '#d3adf7'
    },
    {
      key: 'licenses',
      title: '💳 Reset Transaksi Lisensi & QRIS (Keuangan Superadmin)',
      description: 'Menghapus data tagihan/pembayaran lisensi toko, riwayat withdraw QRIS tenant, data bagi hasil sales komisi, serta membersihkan total laporan keuangan di Dashboard Superadmin.',
      color: '#e6f7ff',
      borderColor: '#91d5ff'
    },
    {
      key: 'ppob',
      title: '📱 Reset Transaksi & Mutasi PPOB',
      description: 'Menghapus log transaksi PPOB pulsa/tagihan, riwayat topup saldo PPOB tenant, serta log mutasi saldo PPOB toko.',
      color: '#f6ffed',
      borderColor: '#b7eb8f'
    }
  ];

  const handleToggleCategory = (key) => {
    setSelectedCategories(prev => 
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleSelectAll = () => {
    if (selectedCategories.length === categoriesList.length) {
      setSelectedCategories([]);
    } else {
      setSelectedCategories(categoriesList.map(c => c.key));
    }
  };

  const triggerCleanup = () => {
    if (selectedCategories.length === 0) {
      message.warning('Pilih minimal satu kategori data yang ingin dibersihkan!');
      return;
    }
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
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
      const { data } = await axios.post('/super-admin/system-settings/cleanup/execute', {
        categories: selectedCategories
      });
      if (data.success) {
        message.success(data.message);
        setCleanupVisible(false);
        setSelectedCategories([]);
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
    <div style={{ padding: '24px', maxWidth: 900, margin: '0 auto' }}>
      <Card style={{ borderRadius: 16, boxShadow: '0 4px 24px rgba(0,0,0,0.06)', border: '1px solid #f0f0f0' }}>
        <div style={{ padding: '8px 0' }}>
          <Title level={3} style={{ marginBottom: 8, color: '#ff4d4f', display: 'flex', alignItems: 'center' }}>
            <WarningOutlined style={{ marginRight: 10 }} />
            Pusat Pembersihan & Reset Data Sistem
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 24, fontSize: 14 }}>
            Pilih kategori data di bawah ini untuk dibersihkan dari basis data sistem secara permanen. Tindakan ini bersifat <strong>IRREVERSIBLE</strong> (tidak dapat dibatalkan).
          </Paragraph>
          <Divider />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <Button onClick={handleSelectAll} style={{ borderRadius: 8, fontWeight: 600 }}>
              {selectedCategories.length === categoriesList.length ? 'Batalkan Semua Pilihan' : 'Pilih Semua Kategori'}
            </Button>
            <Text type="secondary" style={{ fontWeight: 600 }}>
              Terpilih: <span style={{ color: '#ff4d4f', fontSize: 16 }}>{selectedCategories.length}</span> dari {categoriesList.length} kategori
            </Text>
          </div>

          <Row gutter={[0, 16]}>
            {categoriesList.map(cat => {
              const isChecked = selectedCategories.includes(cat.key);
              return (
                <Col span={24} key={cat.key}>
                  <div 
                    onClick={() => handleToggleCategory(cat.key)}
                    style={{
                      border: `1.5px solid ${isChecked ? '#ff4d4f' : '#f0f0f0'}`,
                      background: isChecked ? cat.color : '#fff',
                      borderRadius: 12,
                      padding: '16px 20px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16,
                      transition: 'all 0.2s',
                      boxShadow: isChecked ? '0 4px 12px rgba(255, 77, 79, 0.08)' : 'none'
                    }}
                  >
                    <Checkbox 
                      checked={isChecked} 
                      onClick={(e) => e.stopPropagation()} 
                      onChange={() => handleToggleCategory(cat.key)} 
                      style={{ transform: 'scale(1.2)' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: isChecked ? '#d9363e' : '#262626', marginBottom: 4 }}>
                        {cat.title}
                      </div>
                      <div style={{ fontSize: 12.5, color: isChecked ? '#595959' : '#8c8c8c', lineHeight: '20px' }}>
                        {cat.description}
                      </div>
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>

          <Divider style={{ margin: '24px 0' }} />

          <Button 
            type="primary" 
            danger 
            size="large"
            icon={<DeleteOutlined />}
            onClick={triggerCleanup}
            disabled={selectedCategories.length === 0}
            style={{ width: '100%', height: 48, fontWeight: 700, borderRadius: 8, fontSize: 15 }}
          >
            Bersihkan Data Terpilih ({selectedCategories.length})
          </Button>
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
            description={`Anda akan menghapus secara permanen data kategori: ${selectedCategories.map(k => categoriesList.find(c => c.key === k)?.title.split(' ').slice(2).join(' ') || k).join(', ')}. Tindakan ini tidak dapat dibatalkan.`}
            type="error"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />
          <p style={{ fontSize: 13, color: '#434343' }}>
            Untuk mengonfirmasi tindakan ini, silakan masukkan kode verifikasi berikut:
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
