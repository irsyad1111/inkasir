import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Upload, Alert, Space, Typography, Tag, Row, Col, Spin, message, Statistic, Divider } from 'antd';
import { SafetyCertificateOutlined, UploadOutlined, CreditCardOutlined, InboxOutlined, CheckCircleOutlined, InfoCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;

export default function QrisActivationPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [qrisData, setQrisData] = useState(null);
  
  const [ktpFileList, setKtpFileList] = useState([]);
  const [businessFileList, setBusinessFileList] = useState([]);

  const fetchQrisStatus = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/qris/status');
      setQrisData(data);
    } catch (error) {
      message.error('Gagal memuat status aktivasi QRIS.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQrisStatus();
  }, []);

  useEffect(() => {
    if (qrisData?.last_request) {
      form.setFieldsValue({
        owner_name: qrisData.last_request.owner_name,
        ktp_number: qrisData.last_request.ktp_number,
        business_location: qrisData.last_request.business_location
      });
    }
  }, [qrisData, form]);

  const handleSubmit = async (values) => {
    if (ktpFileList.length === 0) {
      message.error('Harap unggah foto KTP Anda!');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('owner_name', values.owner_name);
      formData.append('ktp_number', values.ktp_number);
      formData.append('business_location', values.business_location);
      formData.append('ktp_image', ktpFileList[0].originFileObj);
      
      if (businessFileList.length > 0) {
        formData.append('business_image', businessFileList[0].originFileObj);
      }

      await axios.post('/admin/qris/request', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      message.success('Pendaftaran aktivasi QRIS berhasil dikirim.');
      fetchQrisStatus();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengirim pendaftaran.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip="Memuat status QRIS..." />
      </div>
    );
  }

  // Skenario 1: Paket lisensi tidak mendukung QRIS Terpusat
  if (!qrisData?.features_shared_qris) {
    return (
      <div style={{ padding: '24px', maxWidth: 650, margin: '0 auto' }}>
        <Card style={{ borderRadius: 16, textAlign: 'center', padding: '24px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🔒</div>
          <Title level={3} style={{ fontWeight: 800 }}>Fitur QRIS Terpusat Terkunci</Title>
          <Paragraph style={{ color: '#64748b', fontSize: 14, lineHeight: 1.6, marginBottom: 24 }}>
            Maaf, paket lisensi aktif toko Anda saat ini tidak mendukung fitur **QRIS Otomatis Terpusat**. 
            Silakan upgrade paket Anda ke paket Premium yang mencakup hak akses fitur QRIS instan ini.
          </Paragraph>
          <Button 
            type="primary" 
            size="large" 
            onClick={() => navigate('/admin/settings/license')}
            style={{ background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)', border: 'none', height: 48, borderRadius: 8, fontWeight: 700 }}
          >
            Upgrade Paket Sekarang
          </Button>
        </Card>
      </div>
    );
  }

  const { qris_status, qris_balance, last_request } = qrisData;

  return (
    <div style={{ padding: '24px', maxWidth: 800, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontWeight: 800 }}>Aktivasi QRIS Terpusat (InKasir)</h2>
        <p style={{ color: '#64748b', margin: 0 }}>Terima pembayaran otomatis menggunakan scan QRIS dari pelanggan langsung masuk ke dompet toko Anda.</p>
      </div>

      {/* Skenario 2: Status QRIS Aktif (Approved) */}
      {qris_status === 'approved' && (
        <Space direction="vertical" size={24} style={{ width: '100%' }}>
          <Row gutter={16}>
            <Col span={12}>
              <Card style={{ borderRadius: 16, border: '1px solid #d9f7be', background: '#f6ffed' }}>
                <Statistic
                  title={<span style={{ color: '#52c41a', fontWeight: 600 }}>Status Layanan QRIS</span>}
                  value="AKTIF / TERVERIFIKASI"
                  formatter={(val) => (
                    <Space>
                      <CheckCircleOutlined style={{ color: '#52c41a' }} />
                      <span style={{ fontSize: 16, fontWeight: 800, color: '#3f8600' }}>{val}</span>
                    </Space>
                  )}
                />
              </Card>
            </Col>
            <Col span={12}>
              <Card style={{ borderRadius: 16, border: '1px solid #ffe7ba', background: '#fffbe6' }}>
                <Statistic
                  title={<span style={{ color: '#d46b08', fontWeight: 600 }}>Saldo QRIS Toko Anda</span>}
                  value={qris_balance}
                  precision={0}
                  prefix="Rp"
                  valueStyle={{ color: '#d46b08', fontWeight: 800 }}
                />
                <Button 
                  type="primary" 
                  size="small" 
                  style={{ marginTop: 12, borderRadius: 6, background: '#FF750F', border: 'none' }}
                  onClick={() => message.info('Fitur tarik saldo QRIS akan segera hadir secara otomatis! Silakan hubungi admin untuk pencairan manual.')}
                >
                  Tarik Dana
                </Button>
              </Card>
            </Col>
          </Row>

          <Card title="Informasi Identitas Merchant Terverifikasi" style={{ borderRadius: 16 }}>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Text type="secondary">Nama Pemilik Usaha</Text>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4 }}>{last_request?.owner_name}</div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Nomor NIK KTP</Text>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4 }}>{last_request?.ktp_number}</div>
              </Col>
              <Col span={24}>
                <Text type="secondary">Alamat / Lokasi Tempat Usaha</Text>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4, lineHeight: 1.5 }}>{last_request?.business_location}</div>
              </Col>
            </Row>
          </Card>
        </Space>
      )}

      {/* Skenario 3: Status QRIS Pending (Menunggu Review) */}
      {qris_status === 'pending' && (
        <Space direction="vertical" size={24} style={{ width: '100%' }}>
          <Card style={{ borderRadius: 16, textAlign: 'center', padding: '32px 16px' }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>⏳</div>
            <Title level={4} style={{ fontWeight: 800 }}>Pendaftaran QRIS Sedang Diverifikasi</Title>
            <Paragraph style={{ color: '#64748b', fontSize: 14, maxWidth: 500, margin: '0 auto 24px auto', lineHeight: 1.6 }}>
              Terima kasih! Berkas NIK KTP dan bukti lokasi usaha Anda telah kami terima dan saat ini sedang ditinjau oleh Super Admin. 
              Proses verifikasi ini biasanya memakan waktu maksimal **1 x 24 jam**.
            </Paragraph>
            <Alert 
              message="Status: Masih Dalam Proses Verifikasi"
              type="info"
              showIcon
              style={{ maxWidth: 400, margin: '0 auto', borderRadius: 8, textAlign: 'left' }}
            />
          </Card>

          <Card title="Informasi Identitas yang Diajukan (Dalam Tinjauan)" style={{ borderRadius: 16 }}>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Text type="secondary">Nama Pemilik Usaha</Text>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4 }}>{last_request?.owner_name}</div>
              </Col>
              <Col span={12}>
                <Text type="secondary">Nomor NIK KTP</Text>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4 }}>{last_request?.ktp_number}</div>
              </Col>
              <Col span={24}>
                <Text type="secondary">Alamat / Lokasi Tempat Usaha</Text>
                <div style={{ fontWeight: 600, fontSize: 15, marginTop: 4, lineHeight: 1.5 }}>{last_request?.business_location}</div>
              </Col>
              <Col span={24}>
                <Divider style={{ margin: '12px 0' }} />
                <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>Berkas Lampiran Foto yang Diajukan</Text>
                <Row gutter={16}>
                  <Col span={12}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Foto E-KTP</div>
                    <img 
                      src={last_request?.ktp_image} 
                      alt="KTP" 
                      style={{ maxHeight: 200, maxWidth: '100%', objectFit: 'contain', borderRadius: 8, border: '1px solid #f0f0f0' }} 
                    />
                  </Col>
                  {last_request?.business_image && (
                    <Col span={12}>
                      <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Foto Tempat Usaha</div>
                      <img 
                        src={last_request?.business_image} 
                        alt="Usaha" 
                        style={{ maxHeight: 200, maxWidth: '100%', objectFit: 'contain', borderRadius: 8, border: '1px solid #f0f0f0' }} 
                      />
                    </Col>
                  )}
                </Row>
              </Col>
            </Row>
          </Card>
        </Space>
      )}

      {/* Skenario 4: Status QRIS Unverified / Rejected */}
      {(qris_status === 'unverified' || qris_status === 'rejected') && (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {qris_status === 'rejected' && (
            <Alert
              message={<span style={{ fontWeight: 700 }}>Aktivasi QRIS Ditolak</span>}
              description={
                <div>
                  <p style={{ margin: '4px 0 0 0' }}>Alasan penolakan dari admin: <strong>"{last_request?.rejection_reason || 'Berkas tidak valid'}"</strong></p>
                  <p style={{ margin: '8px 0 0 0' }}>Silakan perbaiki data dan kirim ulang formulir verifikasi di bawah.</p>
                </div>
              }
              type="error"
              showIcon
              style={{ borderRadius: 10 }}
            />
          )}

          <Alert
            message={<span style={{ fontWeight: 700 }}>Syarat & Ketentuan Penggunaan QRIS Terpusat</span>}
            description={
              <ul style={{ paddingLeft: 20, margin: '8px 0 0 0', lineHeight: 1.6 }}>
                <li>Semua transaksi pembayaran QRIS kasir akan diproses melalui rekening gerbang pembayaran Super Admin.</li>
                <li>Uang pembayaran yang masuk dicatat secara real-time ke Saldo Toko Anda.</li>
                <li>Anda dapat mencairkan saldo tersebut dengan mengajukan penarikan dana ke rekening bank pribadi Anda.</li>
              </ul>
            }
            type="warning"
            showIcon
            style={{ borderRadius: 10 }}
          />

          <Card title="Formulir Pendaftaran Verifikasi QRIS" style={{ borderRadius: 16 }}>
            <Form form={form} layout="vertical" onFinish={handleSubmit} requiredMark>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item 
                    label="Nama Lengkap Sesuai KTP" 
                    name="owner_name" 
                    rules={[{ required: true, message: 'Harap masukkan nama lengkap Anda!' }]}
                  >
                    <Input placeholder="Contoh: Budi Santoso" style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item 
                    label="Nomor Induk Kependudukan (NIK)" 
                    name="ktp_number" 
                    rules={[
                      { required: true, message: 'Harap masukkan nomor KTP!' },
                      { len: 16, message: 'Nomor NIK KTP harus terdiri dari 16 digit!' }
                    ]}
                  >
                    <Input placeholder="Contoh: 3171012345678901" maxLength={16} style={{ borderRadius: 8 }} />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item 
                label="Alamat Lengkap & Lokasi Usaha" 
                name="business_location" 
                rules={[{ required: true, message: 'Harap masukkan alamat tempat usaha!' }]}
              >
                <Input.TextArea placeholder="Tuliskan alamat toko fisik atau koordinat usaha Anda secara detail..." rows={3} style={{ borderRadius: 8 }} />
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item label="Foto E-KTP Asli" required>
                    <Upload
                      listType="picture"
                      maxCount={1}
                      beforeUpload={() => false}
                      fileList={ktpFileList}
                      onChange={({ fileList }) => setKtpFileList(fileList)}
                    >
                      <Button icon={<UploadOutlined />} style={{ borderRadius: 8 }}>Pilih Gambar KTP</Button>
                    </Upload>
                    <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>Format gambar JPG/PNG, ukuran file maks 2MB.</Text>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Foto Tempat Usaha / Toko (Opsional)">
                    <Upload
                      listType="picture"
                      maxCount={1}
                      beforeUpload={() => false}
                      fileList={businessFileList}
                      onChange={({ fileList }) => setBusinessFileList(fileList)}
                    >
                      <Button icon={<UploadOutlined />} style={{ borderRadius: 8 }}>Pilih Gambar Toko</Button>
                    </Upload>
                    <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>Format gambar JPG/PNG, ukuran file maks 2MB.</Text>
                  </Form.Item>
                </Col>
              </Row>

              <Divider style={{ margin: '16px 0' }} />

              <Button
                type="primary"
                htmlType="submit"
                loading={submitting}
                block
                size="large"
                style={{
                  height: 48,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #FF750F 0%, #FF2B0F 100%)',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: 16,
                  boxShadow: '0 4px 12px rgba(255, 117, 15, 0.3)'
                }}
              >
                Kirim Berkas Verifikasi
              </Button>
            </Form>
          </Card>
        </Space>
      )}
    </div>
  );
}
