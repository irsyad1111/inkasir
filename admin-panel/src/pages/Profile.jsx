import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Upload, Row, Col, Typography, message, Tag, Avatar, Space } from 'antd';
import { UserOutlined, PhoneOutlined, LockOutlined, UploadOutlined, SafetyOutlined, ShopOutlined, MailOutlined, KeyOutlined, DeleteOutlined, WarningOutlined } from '@ant-design/icons';
import { useAuthStore, getStorageURL } from '../store/authStore';
import { Link } from 'react-router-dom';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;

export default function Profile() {
  const { user } = useAuthStore();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [fileList, setFileList] = useState([]);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Initialize fields on load
  useEffect(() => {
    if (user) {
      form.setFieldsValue({
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        pin: user.pin || '',
      });
      if (user.photo) {
        setPreviewUrl(getStorageURL(user.photo));
      }
    }
  }, [user, form]);

  const handleUploadChange = ({ fileList: newFileList }) => {
    // Keep only the latest selected image file
    const latestFile = newFileList.slice(-1);
    setFileList(latestFile);

    // Create a local object URL for instant visual preview
    if (latestFile.length > 0 && latestFile[0].originFileObj) {
      const url = URL.createObjectURL(latestFile[0].originFileObj);
      setPreviewUrl(url);
    }
  };

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const formData = new FormData();
      if (values.name) formData.append('name', values.name);
      if (values.phone) formData.append('phone', values.phone);
      if (values.pin) formData.append('pin', values.pin);
      
      if (values.password) {
        if (values.password !== values.password_confirmation) {
          message.error('Konfirmasi kata sandi tidak cocok!');
          setLoading(false);
          return;
        }
        formData.append('password', values.password);
        formData.append('password_confirmation', values.password_confirmation);
      }

      // Add profile photo file if selected
      if (fileList.length > 0 && fileList[0].originFileObj) {
        formData.append('photo', fileList[0].originFileObj);
      }

      // We append spoofed PUT method in FormData since Laravel handles multipart/form-data via POST best
      formData.append('_method', 'PUT');

      const res = await axios.post('/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data?.user) {
        // Sync local authStore user state instantly
        useAuthStore.setState({ user: res.data.user });
        message.success('Profil dan foto berhasil diperbarui!');
        // Clear password fields
        form.setFieldsValue({ password: '', password_confirmation: '' });
        setFileList([]);
      }
    } catch (e) {
      console.error(e);
      message.error(e.response?.data?.message || 'Gagal memperbarui profil.');
    } finally {
      setLoading(false);
    }
  };

  const getRoleTag = () => {
    const role = user?.roles?.[0];
    if (role === 'super_admin') return <Tag color="gold" style={{ padding: '4px 12px', borderRadius: 4, fontWeight: 700 }}>SUPERADMIN</Tag>;
    if (role === 'admin') return <Tag color="orange" style={{ padding: '4px 12px', borderRadius: 4, fontWeight: 700 }}>STORE OWNER / ADMIN</Tag>;
    return <Tag color="blue" style={{ padding: '4px 12px', borderRadius: 4, fontWeight: 700 }}>STAFF KASIR</Tag>;
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '10px 0' }}>
      <Row gutter={[24, 24]}>
        
        {/* Left Side: Exquisite Profile Card Form */}
        <Col xs={24} md={16}>
          <Card 
            title={
              <Space>
                <UserOutlined style={{ color: '#F97316' }} />
                <span>Pengaturan Akun & Profil</span>
              </Space>
            }
            bordered={false}
            style={{ 
              borderRadius: 16, 
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
              overflow: 'hidden'
            }}
          >
            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              requiredMark={false}
            >
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label={<span style={{ fontWeight: 600, color: '#334155' }}>Nama Lengkap</span>}
                    name="name"
                    rules={[{ required: true, message: 'Nama tidak boleh kosong!' }]}
                  >
                    <Input prefix={<UserOutlined style={{ color: '#94A3B8' }} />} size="large" placeholder="Nama Anda" style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12}>
                  <Form.Item
                    label={<span style={{ fontWeight: 600, color: '#334155' }}>Alamat Email (Akun)</span>}
                    name="email"
                  >
                    <Input prefix={<MailOutlined style={{ color: '#94A3B8' }} />} size="large" disabled style={{ borderRadius: 8, backgroundColor: '#F8FAFC' }} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label={<span style={{ fontWeight: 600, color: '#334155' }}>Nomor WhatsApp</span>}
                    name="phone"
                  >
                    <Input prefix={<PhoneOutlined style={{ color: '#94A3B8' }} />} size="large" placeholder="Contoh: 08123456789" style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12}>
                  <Form.Item
                    label={<span style={{ fontWeight: 600, color: '#334155' }}>PIN Transaksi Kasir (6 Digit)</span>}
                    name="pin"
                    rules={[
                      { len: 6, message: 'PIN harus tepat 6 digit angka!' },
                      { pattern: /^[0-9]+$/, message: 'PIN hanya boleh berisi angka!' }
                    ]}
                  >
                    <Input.Password prefix={<KeyOutlined style={{ color: '#94A3B8' }} />} maxLength={6} keyboardType="numeric" size="large" placeholder="PIN Keamanan Kasir" style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>
              </Row>

              <div style={{ margin: '15px 0', height: 1, backgroundColor: '#E2E8F0' }} />

              <Title level={5} style={{ color: '#1E293B', marginBottom: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
                <LockOutlined style={{ color: '#F97316' }} /> Ubah Kata Sandi Akun
              </Title>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label={<span style={{ fontWeight: 600, color: '#334155' }}>Sandi Baru (Kosongkan jika tidak ingin diubah)</span>}
                    name="password"
                    rules={[{ min: 8, message: 'Kata sandi minimal 8 karakter!' }]}
                  >
                    <Input.Password prefix={<LockOutlined style={{ color: '#94A3B8' }} />} size="large" placeholder="Kata sandi baru" style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12}>
                  <Form.Item
                    label={<span style={{ fontWeight: 600, color: '#334155' }}>Konfirmasi Sandi Baru</span>}
                    name="password_confirmation"
                  >
                    <Input.Password prefix={<LockOutlined style={{ color: '#94A3B8' }} />} size="large" placeholder="Ulangi kata sandi baru" style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>
              </Row>

              <div style={{ marginTop: 20 }}>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  size="large" 
                  loading={loading}
                  style={{ 
                    borderRadius: 8, 
                    fontWeight: 700, 
                    height: 46,
                    padding: '0 24px',
                    boxShadow: '0 4px 12px rgba(249, 115, 22, 0.25)',
                    backgroundColor: '#F97316',
                    borderColor: '#F97316'
                  }}
                >
                  Simpan Perubahan Profil
                </Button>
              </div>
            </Form>
          </Card>
        </Col>

        {/* Right Side: Exquisite Avatar Upload & License Details */}
        <Col xs={24} md={8}>
          <Card 
            bordered={false} 
            style={{ 
              borderRadius: 16, 
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
              textAlign: 'center',
              padding: '20px 0'
            }}
          >
            {/* Avatar Display Container */}
            <div style={{ position: 'relative', display: 'inline-block', marginBottom: 20 }}>
              <Avatar 
                size={140} 
                src={previewUrl}
                icon={!previewUrl ? <UserOutlined /> : undefined}
                style={{ 
                  backgroundColor: '#FFF7ED', 
                  color: '#F97316', 
                  fontSize: 60,
                  border: '4px solid #FFF',
                  boxShadow: '0 8px 24px rgba(249, 115, 22, 0.15)',
                  objectFit: 'cover'
                }} 
              />
              
              <div style={{ marginTop: 15 }}>
                <Upload
                  accept="image/*"
                  showUploadList={false}
                  beforeUpload={() => false} // Do not auto-upload to server immediately
                  onChange={handleUploadChange}
                  fileList={fileList}
                >
                  <Button icon={<UploadOutlined />} style={{ borderRadius: 6, fontSize: 13 }}>
                    Pilih Foto Profil
                  </Button>
                </Upload>
              </div>
            </div>

            <Title level={4} style={{ margin: '10px 0 2px 0', color: '#1E293B' }}>{user?.name}</Title>
            <Text type="secondary" style={{ display: 'block', marginBottom: 15 }}>{user?.email}</Text>
            
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
              {getRoleTag()}
            </div>

            <div style={{ margin: '20px 0', height: 1, backgroundColor: '#F1F5F9' }} />

            {/* Account Details Box */}
            <div style={{ textAlign: 'left', padding: '0 10px' }}>
              <Title level={5} style={{ fontSize: 14, color: '#475569', marginBottom: 12 }}>Informasi Keanggotaan</Title>
              
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                {user?.tenant && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyBetween: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#64748B', fontSize: 13 }}>
                      <ShopOutlined /> <span>Nama Bisnis:</span>
                    </div>
                    <Text strong style={{ fontSize: 13, color: '#1E293B', marginLeft: 'auto' }}>{user.tenant.name}</Text>
                  </div>
                )}

                {user?.branch && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyBetween: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#64748B', fontSize: 13 }}>
                      <SafetyOutlined /> <span>Cabang Utama:</span>
                    </div>
                    <Text strong style={{ fontSize: 13, color: '#1E293B', marginLeft: 'auto' }}>{user.branch.name}</Text>
                  </div>
                )}
                
                <div style={{ display: 'flex', alignItems: 'center', justifyBetween: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#64748B', fontSize: 13 }}>
                    <SafetyOutlined /> <span>Status Akun:</span>
                  </div>
                  <Tag color="green" style={{ marginLeft: 'auto', marginRight: 0, fontWeight: 700 }}>AKTIF</Tag>
                </div>
              </Space>
            </div>
          </Card>
        </Col>

      </Row>

      {/* Danger Zone */}
      <div style={{ marginTop: 24 }}>
        <Card
          bordered={false}
          style={{
            borderRadius: 16,
            border: '1px solid #FEE2E2',
            background: '#FFF5F5',
            boxShadow: '0 2px 12px rgba(239,68,68,0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <WarningOutlined style={{ color: '#DC2626', fontSize: 16 }} />
                <span style={{ fontWeight: 700, fontSize: 15, color: '#DC2626' }}>Zona Berbahaya</span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: '#64748B', lineHeight: 1.6 }}>
                Hapus akun dan semua data toko Anda secara permanen. Tindakan ini <b style={{ color: '#DC2626' }}>tidak dapat dibatalkan</b>.
              </p>
            </div>
            <Link to="/delete-account">
              <Button
                danger
                icon={<DeleteOutlined />}
                size="large"
                style={{
                  borderRadius: 8,
                  fontWeight: 700,
                  height: 44,
                  borderColor: '#DC2626',
                  color: '#DC2626',
                  background: 'white',
                  flexShrink: 0,
                }}
              >
                Hapus Akun Permanen
              </Button>
            </Link>
          </div>
        </Card>
      </div>

    </div>
  );
}
