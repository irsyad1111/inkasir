import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Upload, Alert, Space, Typography, Tag, Row, Col, Spin, message, Statistic, Divider, Modal, Table, Select } from 'antd';
import { SafetyCertificateOutlined, UploadOutlined, CreditCardOutlined, InboxOutlined, CheckCircleOutlined, InfoCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { getBankMeta } from '../../utils/bankMeta';

const { Title, Text, Paragraph } = Typography;

export default function QrisActivationPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [qrisData, setQrisData] = useState(null);
  
  const [ktpFileList, setKtpFileList] = useState([]);
  const [businessFileList, setBusinessFileList] = useState([]);

  // Withdrawal States
  const [withdrawals, setWithdrawals] = useState([]);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawForm] = Form.useForm();

  const [balanceHistoryCash, setBalanceHistoryCash] = useState([]);
  const [balanceHistoryCashLoading, setBalanceHistoryCashLoading] = useState(false);
  const [balanceHistoryCashError, setBalanceHistoryCashError] = useState(null);

  const [balanceHistoryHolding, setBalanceHistoryHolding] = useState([]);
  const [balanceHistoryHoldingLoading, setBalanceHistoryHoldingLoading] = useState(false);
  const [balanceHistoryHoldingError, setBalanceHistoryHoldingError] = useState(null);

  const [activeTabKey, setActiveTabKey] = useState('mutations_cash');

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

  const fetchWithdrawals = async () => {
    try {
      const { data } = await axios.get('/admin/qris/withdrawals');
      setWithdrawals(data || []);
    } catch (error) {
      console.error('Failed to fetch withdrawals:', error);
    }
  };

  const fetchBalanceHistoryCash = async () => {
    setBalanceHistoryCashLoading(true);
    setBalanceHistoryCashError(null);
    try {
      const { data } = await axios.get('/admin/qris/balance-history?account_type=CASH');
      setBalanceHistoryCash(data || []);
    } catch (error) {
      console.error('Failed to fetch cash balance history:', error);
      setBalanceHistoryCashError(error.response?.data?.message || 'Gagal memuat riwayat mutasi saldo utama.');
    } finally {
      setBalanceHistoryCashLoading(false);
    }
  };

  const fetchBalanceHistoryHolding = async () => {
    setBalanceHistoryHoldingLoading(true);
    setBalanceHistoryHoldingError(null);
    try {
      const { data } = await axios.get('/admin/qris/balance-history?account_type=HOLDING');
      setBalanceHistoryHolding(data || []);
    } catch (error) {
      console.error('Failed to fetch holding balance history:', error);
      setBalanceHistoryHoldingError(error.response?.data?.message || 'Gagal memuat riwayat mutasi saldo tertunda.');
    } finally {
      setBalanceHistoryHoldingLoading(false);
    }
  };

  const [availableBanks, setAvailableBanks] = useState([]);

  const fetchAvailableBanks = async () => {
    try {
      const { data } = await axios.get('/admin/qris/withdraw/available-banks');
      setAvailableBanks(data || []);
    } catch (e) {
      console.error('Failed to fetch available banks:', e);
    }
  };

  useEffect(() => {
    fetchQrisStatus();
    fetchWithdrawals();
    fetchBalanceHistoryCash();
    fetchBalanceHistoryHolding();
    fetchAvailableBanks();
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

  const [changeBankModalOpen, setChangeBankModalOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [changeBankForm] = Form.useForm();

  const handleRequestChangeBankOtp = async (values) => {
    setOtpLoading(true);
    try {
      await axios.post('/admin/qris/withdraw/change-bank-otp');
      message.success(`Kode OTP berhasil dikirim ke email terdaftar Anda.`);
      setOtpSent(true);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengirim OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyChangeBankOtp = async (values) => {
    setOtpLoading(true);
    try {
      await axios.post('/admin/qris/withdraw/change-bank-verify', {
        otp_code: values.otp_code,
        bank_name: values.bank_name,
        bank_account_number: values.bank_account_number,
        bank_account_name: values.bank_account_name,
      });
      message.success('Rekening penarikan berhasil diperbarui.');
      setChangeBankModalOpen(false);
      changeBankForm.resetFields();
      setOtpSent(false);
      fetchQrisStatus();
    } catch (error) {
      message.error(error.response?.data?.message || 'Kode OTP tidak valid atau gagal memperbarui rekening.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleWithdrawSubmit = async (values) => {
    const totalBalance = Number(qrisData?.qris_balance || 0);
    if (totalBalance < 10000) {
      message.error('Minimal penarikan adalah Rp 10.000!');
      return;
    }
    setWithdrawLoading(true);
    try {
      const payload = { amount: totalBalance };
      if (!qrisData?.withdraw_bank_name) {
        payload.bank_name = values.bank_name;
        payload.bank_account_number = values.bank_account_number;
        payload.bank_account_name = values.bank_account_name;
      }
      const { data } = await axios.post('/admin/qris/withdraw', payload);
      message.success(data.message || 'Permohonan penarikan berhasil diajukan.');
      setWithdrawModalOpen(false);
      withdrawForm.resetFields();
      fetchQrisStatus();
      fetchWithdrawals();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengajukan penarikan dana.');
    } finally {
      setWithdrawLoading(false);
    }
  };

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

  const mutationColumns = [
    {
      title: 'Tanggal',
      dataIndex: 'created',
      key: 'created',
      render: (val) => new Date(val).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    },
    {
      title: 'Tipe',
      dataIndex: 'type',
      key: 'type',
      render: (val) => {
        let color = 'blue';
        if (val === 'PAYMENT') color = 'green';
        if (val === 'DISBURSEMENT') color = 'orange';
        if (val === 'TRANSFER') color = 'purple';
        return <Tag color={color}>{val}</Tag>;
      }
    },
    {
      title: 'Nominal',
      key: 'amount_details',
      render: (_, record) => {
        const isCredit = record.type === 'PAYMENT' || (record.type === 'TRANSFER' && record.amount > 0);
        const sign = isCredit ? '+' : '';
        const color = isCredit ? '#52c41a' : '#ff4d4f';
        return (
          <span style={{ color, fontWeight: 'bold' }}>
            {sign}Rp {Number(record.amount).toLocaleString('id-ID')}
          </span>
        );
      }
    },
    {
      title: 'Biaya Admin',
      dataIndex: 'fee',
      key: 'fee',
      render: (val) => {
        const num = Number(val);
        return (!isNaN(num) && num > 0) ? `Rp ${num.toLocaleString('id-ID')}` : '-';
      }
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (val) => {
        let color = 'gold';
        if (val === 'SUCCESS' || val === 'SUCCESSFUL') color = 'green';
        if (val === 'FAILED') color = 'red';
        return <Tag color={color}>{val}</Tag>;
      }
    },
    {
      title: 'Saluran / Referensi',
      key: 'channel',
      render: (_, record) => (
        <div>
          <div style={{ fontSize: 12, fontWeight: 500 }}>{record.channel_category || '-'}</div>
          <div style={{ fontSize: 10, color: '#8c8c8c' }}>Ref: {record.reference_id || record.id}</div>
        </div>
      )
    }
  ];

  return (
    <div style={{ padding: '24px', maxWidth: 800, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontWeight: 800 }}>Aktivasi QRIS Terpusat (InKasir)</h2>
        <p style={{ color: '#64748b', margin: 0 }}>Terima pembayaran otomatis menggunakan scan QRIS dari pelanggan langsung masuk ke dompet toko Anda.</p>
      </div>

      {/* Skenario 2: Status QRIS Aktif (Approved) */}
      {qris_status === 'approved' && (
        <Space direction="vertical" size={24} style={{ width: '100%' }}>
          {qrisData?.balance_sync_failed && (
            <Alert
              message="Sinkronisasi Saldo Terbatas"
              description="Sistem gagal sinkronisasi saldo real-time dari Xendit (kemungkinan karena API Key Xendit Anda kekurangan izin 'Read' untuk Balance). Menampilkan saldo terakhir yang tercatat di basis data lokal."
              type="warning"
              showIcon
              style={{ borderRadius: 10 }}
            />
          )}
          <Row gutter={16}>
            <Col span={8}>
              <Card style={{ borderRadius: 16, border: '1px solid #d9f7be', background: '#f6ffed', height: '100%' }}>
                <Statistic
                  title={<span style={{ color: '#52c41a', fontWeight: 600 }}>Status Layanan QRIS</span>}
                  value="AKTIF / TERVERIFIKASI"
                  formatter={(val) => (
                    <Space>
                      <CheckCircleOutlined style={{ color: '#52c41a' }} />
                      <span style={{ fontSize: 13, fontWeight: 800, color: '#3f8600' }}>{val}</span>
                    </Space>
                  )}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card style={{ borderRadius: 16, border: '1px solid #ffe7ba', background: '#fffbe6', height: '100%' }}>
                <Statistic
                  title={
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#d46b08', fontWeight: 600 }}>Saldo QRIS Utama</span>
                      <span style={{ 
                        fontSize: 9, 
                        fontWeight: 'bold', 
                        color: '#d46b08', 
                        background: '#fff2e8', 
                        padding: '1px 8px', 
                        borderRadius: 10,
                        textTransform: 'lowercase',
                        letterSpacing: '0.3px'
                      }}>
                        powered by tripay
                      </span>
                    </div>
                  }
                  value={qris_balance}
                  precision={0}
                  prefix="Rp"
                  valueStyle={{ color: '#d46b08', fontWeight: 800, fontSize: 20 }}
                />
                <Button 
                  type="primary" 
                  size="small" 
                  style={{ marginTop: 8, borderRadius: 6, background: '#FF750F', border: 'none' }}
                  onClick={() => setWithdrawModalOpen(true)}
                >
                  Tarik Dana
                </Button>
              </Card>
            </Col>
            <Col span={8}>
              <Card style={{ borderRadius: 16, border: '1px solid #adc6ff', background: '#f0f5ff', height: '100%' }}>
                <Statistic
                  title={<span style={{ color: '#1d39c4', fontWeight: 600 }}>Saldo Tertunda (Holding)</span>}
                  value={qrisData?.pending_balance || 0}
                  precision={0}
                  prefix="Rp"
                  valueStyle={{ color: '#1d39c4', fontWeight: 800, fontSize: 20 }}
                />
                <div style={{ marginTop: 8, fontSize: 10, color: '#595959', lineHeight: '14px' }}>
                  Kliring otomatis ke saldo utama oleh TriPay Gateway.
                </div>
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

          <Card 
            title="Aktivitas Keuangan QRIS" 
            style={{ borderRadius: 16 }}
            tabList={[
              { key: 'mutations_cash', tab: 'Mutasi Saldo Utama (CASH)' },
              { key: 'mutations_holding', tab: 'Mutasi Saldo Tertunda (HOLDING)' },
              { key: 'withdrawals', tab: 'Riwayat Penarikan Dana' }
            ]}
            activeTabKey={activeTabKey}
            onTabChange={(key) => setActiveTabKey(key)}
          >
            {activeTabKey === 'mutations_cash' && (
              <>
                {balanceHistoryCashError && (
                  <Alert 
                    message="Gagal Sinkronisasi Mutasi Saldo Utama"
                    description={balanceHistoryCashError}
                    type="warning"
                    showIcon
                    style={{ marginBottom: 16, borderRadius: 8 }}
                  />
                )}
                <Table
                  size="small"
                  loading={balanceHistoryCashLoading}
                  dataSource={balanceHistoryCash}
                  rowKey="id"
                  columns={mutationColumns}
                  locale={{ emptyText: 'Belum ada riwayat transaksi saldo utama.' }}
                />
              </>
            )}

            {activeTabKey === 'mutations_holding' && (
              <>
                {balanceHistoryHoldingError && (
                  <Alert 
                    message="Gagal Sinkronisasi Mutasi Saldo Tertunda"
                    description={balanceHistoryHoldingError}
                    type="warning"
                    showIcon
                    style={{ marginBottom: 16, borderRadius: 8 }}
                  />
                )}
                <Table
                  size="small"
                  loading={balanceHistoryHoldingLoading}
                  dataSource={balanceHistoryHolding}
                  rowKey="id"
                  columns={mutationColumns}
                  locale={{ emptyText: 'Belum ada riwayat transaksi saldo tertunda.' }}
                />
              </>
            )}

            {activeTabKey === 'withdrawals' && (
              <Table
                size="small"
                dataSource={withdrawals}
                rowKey="id"
                columns={[
                  {
                    title: 'Tanggal',
                    dataIndex: 'created_at',
                    key: 'created_at',
                    render: (val) => new Date(val).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                  },
                  {
                    title: 'Nominal',
                    key: 'amount_breakdown',
                    render: (_, record) => (
                      <div>
                        <div style={{ fontSize: 12 }}>Kotor: <strong>Rp {Number(record.amount).toLocaleString('id-ID')}</strong></div>
                        <div style={{ fontSize: 11, color: '#ff4d4f' }}>Admin: -Rp {Number(record.admin_fee || 0).toLocaleString('id-ID')}</div>
                        <div style={{ fontSize: 12, color: '#52c41a', fontWeight: 'bold' }}>Bersih: Rp {Number(record.net_amount || record.amount).toLocaleString('id-ID')}</div>
                      </div>
                    )
                  },
                  {
                    title: 'Tujuan Transfer',
                    key: 'bank',
                    render: (_, record) => (
                      <div>
                        <div style={{ fontWeight: 600 }}>{record.bank_name}</div>
                        <div style={{ fontSize: 12, color: '#555' }}>No. Rek: {record.bank_account_number}</div>
                        <div style={{ fontSize: 11, color: '#666', fontStyle: 'italic' }}>a.n. {record.bank_account_name}</div>
                      </div>
                    )
                  },
                  {
                    title: 'Status',
                    dataIndex: 'status',
                    key: 'status',
                    render: (status, record) => {
                      let color = 'gold';
                      let label = 'PENDING';
                      if (status === 'approved') { color = 'green'; label = 'SELESAI'; }
                      if (status === 'processing') { color = 'blue'; label = 'DIPROSES'; }
                      if (status === 'rejected') { color = 'red'; label = 'DITOLAK'; }

                      const isFile = record.payment_receipt && (
                        record.payment_receipt.includes('qris_withdrawals/') ||
                        record.payment_receipt.toLowerCase().endsWith('.jpg') ||
                        record.payment_receipt.toLowerCase().endsWith('.jpeg') ||
                        record.payment_receipt.toLowerCase().endsWith('.png')
                      );

                      let receiptNode = null;
                      if (record.payment_receipt) {
                        if (isFile) {
                          const baseUrl = axios.defaults.baseURL || window.location.origin;
                          const apiOrigin = baseUrl.startsWith('http') ? new URL(baseUrl).origin : window.location.origin;
                          const fullUrl = record.payment_receipt.startsWith('http') ? record.payment_receipt : `${apiOrigin}/storage/${record.payment_receipt}`;
                          receiptNode = (
                            <Button 
                              type="link" 
                              onClick={() => setPreviewImage(fullUrl)}
                              style={{ padding: 0, height: 'auto', fontWeight: 600, color: '#1890ff', textDecoration: 'underline' }}
                            >
                              Lihat Bukti Transfer
                            </Button>
                          );
                        } else {
                          receiptNode = <span style={{ fontSize: 11, color: '#333' }}>Ref: {record.payment_receipt}</span>;
                        }
                      }

                      return (
                        <Space direction="vertical" size={2}>
                          <Tag color={color}>{label}</Tag>
                          {record.rejection_reason && <span style={{ fontSize: 11, color: 'red' }}>Ket: {record.rejection_reason}</span>}
                          {receiptNode}
                        </Space>
                      );
                    }
                  }
                ]}
                locale={{ emptyText: 'Belum ada riwayat penarikan dana.' }}
              />
            )}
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

      <Modal
        title="Tarik Dana Saldo QRIS"
        open={withdrawModalOpen}
        onCancel={() => setWithdrawModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={withdrawForm} layout="vertical" onFinish={handleWithdrawSubmit} requiredMark>
          <Alert
            message="Syarat & Ketentuan Penarikan"
            description={`Setiap penarikan dikenakan biaya administrasi sebesar Rp ${Number(qrisData?.qris_withdrawal_fee ?? 5000).toLocaleString('id-ID')}. Minimal penarikan dana adalah Rp 10.000. Dana akan ditransfer oleh pihak InKasir ke rekening tujuan dalam waktu maksimal 1x24 jam kerja setelah disetujui.`}
            type="info"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />
          <div style={{ background: '#fff7ed', border: '1px solid #ffedd5', padding: 16, borderRadius: 8, marginBottom: 16 }}>
            <Text type="secondary" style={{ color: '#c2410c' }}>Jumlah Penarikan (Seluruh Saldo):</Text>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#FF750F', marginTop: 4 }}>
              Rp {Number(qris_balance || 0).toLocaleString('id-ID')}
            </div>
          </div>

          {qrisData?.withdraw_bank_name ? (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: 16, borderRadius: 8, marginBottom: 16 }}>
              <div style={{ fontWeight: 700, color: '#166534', marginBottom: 8 }}>Rekening Penerima (Paten)</div>
              <div style={{ fontSize: 13, color: '#14532d', lineHeight: '20px' }}>
                • Bank: <strong>{qrisData.withdraw_bank_name}</strong><br />
                • No. Rekening: <strong>{qrisData.withdraw_bank_account_number}</strong><br />
                • Atas Nama: <strong>{qrisData.withdraw_bank_account_name}</strong>
              </div>
              <Button 
                type="link" 
                size="small" 
                onClick={() => {
                  setChangeBankModalOpen(true);
                  setOtpSent(false);
                  changeBankForm.resetFields();
                }}
                style={{ padding: 0, marginTop: 8, color: '#166534', fontWeight: 600, textDecoration: 'underline' }}
              >
                Ubah Rekening Penarikan (Perlu OTP)
              </Button>
            </div>
          ) : (
            <>
              <Form.Item
                label="Nama Bank Penerima"
                name="bank_name"
                rules={[{ required: true, message: 'Harap pilih nama bank!' }]}
              >
                <Select
                  showSearch
                  placeholder="Pilih bank penerima..."
                  filterOption={(input, option) =>
                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                  }
                  options={availableBanks.map(b => ({
                    value: b.bank_name,
                    label: `${b.short_name || b.bank_name} ${b.bank_name}`,
                    bank: b
                  }))}
                  optionRender={(opt) => {
                    const b = opt.data.bank;
                    const meta = getBankMeta(b.bank_code);
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 8, background: meta.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ color: meta.textColor, fontWeight: 800, fontSize: 10, lineHeight: 1, textAlign: 'center' }}>{b.short_name || b.bank_name.split(' ')[0]}</span>
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{b.short_name || b.bank_name.split(' ')[0]}</div>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>{b.bank_name}</div>
                        </div>
                      </div>
                    );
                  }}
                  labelRender={(opt) => {
                    const b = availableBanks.find(x => x.bank_name === opt.value);
                    if (!b) return opt.label;
                    const meta = getBankMeta(b.bank_code);
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 24, height: 24, borderRadius: 6, background: meta.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ color: meta.textColor, fontWeight: 800, fontSize: 8 }}>{b.short_name || b.bank_name.split(' ')[0]}</span>
                        </div>
                        <span style={{ fontWeight: 600 }}>{b.short_name || b.bank_name.split(' ')[0]}</span>
                      </div>
                    );
                  }}
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>

              <Form.Item
                label="Nomor Rekening Bank"
                name="bank_account_number"
                rules={[{ required: true, message: 'Harap isi nomor rekening!' }]}
              >
                <Input placeholder="Contoh: 7140123456" style={{ borderRadius: 8 }} />
              </Form.Item>

              <Form.Item
                label="Nama Pemilik Rekening"
                name="bank_account_name"
                rules={[{ required: true, message: 'Harap isi nama pemilik rekening!' }]}
              >
                <Input placeholder="Contoh: Budi Santoso" style={{ borderRadius: 8 }} />
              </Form.Item>
            </>
          )}

          <Button
            type="primary"
            htmlType="submit"
            loading={withdrawLoading}
            block
            style={{ height: 40, borderRadius: 8, background: '#FF750F', border: 'none', fontWeight: 700 }}
          >
            Kirim Permohonan Tarik Dana
          </Button>
        </Form>
      </Modal>

      {/* MODAL UBAH REKENING BANK PENARIKAN (PERLU OTP EMAIL) */}
      <Modal
        title="Ubah Rekening Bank Penarikan"
        open={changeBankModalOpen}
        onCancel={() => setChangeBankModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={changeBankForm} layout="vertical" onFinish={otpSent ? handleVerifyChangeBankOtp : handleRequestChangeBankOtp}>
          <Alert
            message="Verifikasi Keamanan"
            description="Perubahan rekening penarikan adalah tindakan berisiko tinggi. Anda wajib melakukan verifikasi kode OTP yang dikirimkan ke email terdaftar Anda."
            type="warning"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />

          {!otpSent ? (
            <>
              <Form.Item
                label="Nama Bank Baru"
                name="bank_name"
                rules={[{ required: true, message: 'Harap pilih nama bank baru!' }]}
              >
                <Select
                  showSearch
                  placeholder="Pilih bank baru..."
                  filterOption={(input, option) =>
                    (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                  }
                  options={availableBanks.map(b => ({
                    value: b.bank_name,
                    label: `${b.short_name || b.bank_name} ${b.bank_name}`,
                    bank: b
                  }))}
                  optionRender={(opt) => {
                    const b = opt.data.bank;
                    const meta = getBankMeta(b.bank_code);
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 8, background: meta.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ color: meta.textColor, fontWeight: 800, fontSize: 10, lineHeight: 1, textAlign: 'center' }}>{b.short_name || b.bank_name.split(' ')[0]}</span>
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>{b.short_name || b.bank_name.split(' ')[0]}</div>
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>{b.bank_name}</div>
                        </div>
                      </div>
                    );
                  }}
                  labelRender={(opt) => {
                    const b = availableBanks.find(x => x.bank_name === opt.value);
                    if (!b) return opt.label;
                    const meta = getBankMeta(b.bank_code);
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 24, height: 24, borderRadius: 6, background: meta.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ color: meta.textColor, fontWeight: 800, fontSize: 8 }}>{b.short_name || b.bank_name.split(' ')[0]}</span>
                        </div>
                        <span style={{ fontWeight: 600 }}>{b.short_name || b.bank_name.split(' ')[0]}</span>
                      </div>
                    );
                  }}
                  style={{ borderRadius: 8 }}
                />
              </Form.Item>

              <Form.Item
                label="Nomor Rekening Baru"
                name="bank_account_number"
                rules={[{ required: true, message: 'Harap isi nomor rekening!' }]}
              >
                <Input placeholder="Contoh: 7140123456" style={{ borderRadius: 8 }} />
              </Form.Item>

              <Form.Item
                label="Nama Pemilik Rekening Baru"
                name="bank_account_name"
                rules={[{ required: true, message: 'Harap isi nama pemilik rekening!' }]}
              >
                <Input placeholder="Contoh: Budi Santoso" style={{ borderRadius: 8 }} />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                loading={otpLoading}
                block
                style={{ height: 40, borderRadius: 8, background: '#FF750F', border: 'none', fontWeight: 700 }}
              >
                Kirim Kode OTP ke Email
              </Button>
            </>
          ) : (
            <>
              <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, marginBottom: 16 }}>
                <Text type="secondary">Rekening Baru yang Diajukan:</Text>
                <div style={{ fontSize: 13, color: '#0f172a', fontWeight: 600, marginTop: 4 }}>
                  • Bank: {changeBankForm.getFieldValue('bank_name')}<br />
                  • Rekening: {changeBankForm.getFieldValue('bank_account_number')}<br />
                  • Atas Nama: {changeBankForm.getFieldValue('bank_account_name')}
                </div>
              </div>

              <Form.Item
                label="Kode OTP (Cek Email Anda)"
                name="otp_code"
                rules={[{ required: true, message: 'Harap masukkan 6 digit kode OTP!' }, { len: 6, message: 'Kode OTP harus 6 digit!' }]}
              >
                <Input placeholder="Contoh: 123456" maxLength={6} style={{ borderRadius: 8, textAlign: 'center', fontSize: 18, letterSpacing: 6 }} />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                loading={otpLoading}
                block
                style={{ height: 40, borderRadius: 8, background: '#52c41a', border: 'none', fontWeight: 700 }}
              >
                Verifikasi & Perbarui Rekening
              </Button>

              <Button
                type="link"
                block
                onClick={() => setOtpSent(false)}
                style={{ marginTop: 8 }}
              >
                Kembali & Koreksi Data Bank
              </Button>
            </>
          )}
        </Form>
      </Modal>

      {/* SECURE PREVIEW BUKTI TRANSFER MODAL */}
      <Modal 
        open={!!previewImage} 
        footer={null} 
        onCancel={() => setPreviewImage(null)} 
        title="Bukti Transfer"
        destroyOnClose
      >
        <div style={{ textAlign: 'center', padding: 8 }}>
          <img 
            src={previewImage} 
            alt="Bukti Transfer" 
            style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 8, objectFit: 'contain' }} 
          />
        </div>
      </Modal>
    </div>
  );
}
