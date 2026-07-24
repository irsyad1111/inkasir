import React, { useState, useEffect } from 'react';
import {
  Card,
  Form,
  Input,
  Select,
  Button,
  Tabs,
  Table,
  Tag,
  Space,
  Modal,
  message,
  Typography,
  Row,
  Col,
  Tooltip,
  Drawer,
  Badge,
  Popconfirm,
} from 'antd';
import {
  MailOutlined,
  SendOutlined,
  HistoryOutlined,
  EyeOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export default function BlastEmail() {
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState('send');
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sendingBlast, setSendingBlast] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  // Live preview values
  const [previewSubject, setPreviewSubject] = useState('Pemberitahuan Penting Platform');
  const [previewTitle, setPreviewTitle] = useState('Informasi Terbaru');
  const [previewBody, setPreviewBody] = useState(
    '<p>Halo <strong>Mitra InKasir</strong>,</p><br><p>Kami ingin mengumumkan bahwa sistem akan melakukan pemeliharaan rutin pada hari Minggu pukul 01.00 - 03.00 WIB. Selama pemeliharaan berlangsung, akses kasir tetap aktif secara offline.</p><br><p>Terima kasih atas kerja sama Anda.</p>'
  );
  const [previewTarget, setPreviewTarget] = useState('all');

  // Drawer for history detail
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedBlast, setSelectedBlast] = useState(null);

  // System settings for logo & app name
  const [appName, setAppName] = useState('InKasir');

  const fetchSystemSettings = async () => {
    try {
      const { data } = await axios.get('/public/system-settings');
      if (data.app_name) setAppName(data.app_name);
    } catch (e) {
      // silent fallback
    }
  };

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data } = await axios.get('/super-admin/email-blast');
      setHistory(data || []);
    } catch (e) {
      message.error('Gagal memuat riwayat blast email.');
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchSystemSettings();
    fetchHistory();
  }, []);

  const handleTabChange = (key) => {
    setActiveTab(key);
    if (key === 'history') {
      fetchHistory();
    }
  };

  const handleValuesChange = (changed, allValues) => {
    if (allValues.subject !== undefined) setPreviewSubject(allValues.subject || '');
    if (allValues.title !== undefined) setPreviewTitle(allValues.title || '');
    if (allValues.body !== undefined) setPreviewBody(allValues.body || '');
    if (allValues.target !== undefined) setPreviewTarget(allValues.target || 'all');
  };

  const handleSendBlast = async (values) => {
    setSendingBlast(true);
    try {
      const { data } = await axios.post('/super-admin/email-blast/send', values);
      message.success(data.message || 'Email blast berhasil dikirim!');
      form.resetFields(['subject', 'title', 'body', 'specific_emails']);
      // Reset previews to default placeholder values
      setPreviewSubject('Pemberitahuan Penting Platform');
      setPreviewTitle('Informasi Terbaru');
      setPreviewBody('<p>Halo <strong>Mitra InKasir</strong>,</p><br><p>Isi email blast Anda di sini...</p>');
      fetchHistory();
    } catch (e) {
      const errMsg = e.response?.data?.message || 'Gagal mengirim email blast.';
      message.error(errMsg);
    } finally {
      setSendingBlast(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmail) {
      message.warning('Silakan masukkan email pengetesan.');
      return;
    }
    setSendingTest(true);
    try {
      const values = form.getFieldsValue();
      await axios.post('/super-admin/email-blast/test-send', {
        email: testEmail,
        subject: values.subject || 'Test Email Preview',
        title: values.title || 'Test Email',
        body: values.body || '<p>Test email content</p>',
      });
      message.success(`Test email berhasil dikirim ke ${testEmail}!`);
      setTestModalVisible(false);
      setTestEmail('');
    } catch (e) {
      const errMsg = e.response?.data?.message || 'Gagal mengirim test email.';
      message.error(errMsg);
    } finally {
      setSendingTest(false);
    }
  };

  const openDetail = (record) => {
    setSelectedBlast(record);
    setDetailVisible(true);
  };

  const getTargetLabel = (tgt) => {
    switch (tgt) {
      case 'all': return 'Semua Pengguna';
      case 'owners': return 'Hanya Owner Toko';
      case 'sales': return 'Hanya Sales Kemitraan';
      case 'specific': return 'Target Email Spesifik';
      default: return tgt;
    }
  };

  const columns = [
    {
      title: 'Tanggal Pengiriman',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (text) => new Date(text).toLocaleString('id-ID'),
    },
    {
      title: 'Subjek',
      dataIndex: 'subject',
      key: 'subject',
      ellipsis: true,
    },
    {
      title: 'Target Penerima',
      dataIndex: 'target',
      key: 'target',
      render: (text) => <Tag color="blue">{getTargetLabel(text)}</Tag>,
    },
    {
      title: 'Sukses',
      dataIndex: 'sent_count',
      key: 'sent_count',
      align: 'center',
      render: (val) => <Badge count={val} showZero color="#52c41a" />,
    },
    {
      title: 'Gagal',
      dataIndex: 'failed_count',
      key: 'failed_count',
      align: 'center',
      render: (val) => <Badge count={val} showZero color={val > 0 ? '#ff4d4f' : '#d9d9d9'} />,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        let color = 'green';
        if (status === 'failed') color = 'red';
        if (status === 'sending') color = 'orange';
        return <Tag color={color} style={{ textTransform: 'uppercase', fontWeight: 'bold' }}>{status}</Tag>;
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      render: (_, record) => (
        <Button
          type="primary"
          ghost
          size="small"
          icon={<EyeOutlined />}
          onClick={() => openDetail(record)}
        >
          Detail
        </Button>
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '10px 0' }}>
      {/* ── HEADER ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
        <div style={{
          width: 50, height: 50, borderRadius: 14,
          backgroundColor: '#FFF1F0', display: 'flex',
          justifyContent: 'center', alignItems: 'center',
          border: '1.5px solid #FFCCC7'
        }}>
          <MailOutlined style={{ fontSize: 24, color: '#FF4D4F' }} />
        </div>
        <div>
          <Title level={3} style={{ margin: 0 }}>Blast Email Kampanye</Title>
          <Text type="secondary">Kirim email pengumuman, promosi, dan pemeliharaan sistem ke seluruh merchant secara instan</Text>
        </div>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        type="card"
        items={[
          {
            key: 'send',
            label: (
              <span>
                <SendOutlined /> Kirim Email Blast
              </span>
            ),
            children: (
              <Row gutter={[20, 20]} style={{ marginTop: 10 }}>
                {/* ── FORM CARD (LEFT) ── */}
                <Col xs={24} lg={13}>
                  <Card
                    title="Buat Kampanye Email Baru"
                    bordered={false}
                    style={{
                      borderRadius: 16,
                      boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
                      border: '1.2px solid #F0F0F0',
                    }}
                  >
                    <Form
                      form={form}
                      layout="vertical"
                      onFinish={handleSendBlast}
                      onValuesChange={handleValuesChange}
                      initialValues={{
                        target: 'all',
                        subject: '',
                        title: '',
                        body: '',
                      }}
                    >
                      <Form.Item
                        label="Target Grup Penerima"
                        name="target"
                        rules={[{ required: true }]}
                      >
                        <Select placeholder="Pilih target email...">
                          <Select.Option value="all">Semua Pengguna Terdaftar (Aktif)</Select.Option>
                          <Select.Option value="owners">Hanya Owner / Merchant Admin</Select.Option>
                          <Select.Option value="sales">Hanya Sales Kemitraan</Select.Option>
                          <Select.Option value="specific">Spesifik Email (Input Manual)</Select.Option>
                        </Select>
                      </Form.Item>

                      <Form.Item noStyle shouldUpdate={(prev, curr) => prev.target !== curr.target}>
                        {({ getFieldValue }) =>
                          getFieldValue('target') === 'specific' ? (
                            <Form.Item
                              label="Email Penerima (Pisahkan dengan koma atau baris baru)"
                              name="specific_emails"
                              rules={[{ required: true, message: 'Masukkan setidaknya satu email penerima.' }]}
                            >
                              <TextArea
                                rows={3}
                                placeholder="Contoh: user1@mail.com, user2@mail.com"
                                style={{ borderRadius: 8 }}
                              />
                            </Form.Item>
                          ) : null
                        }
                      </Form.Item>

                      <Form.Item
                        label="Subjek Email"
                        name="subject"
                        rules={[{ required: true, message: 'Subjek email wajib diisi.' }]}
                      >
                        <Input placeholder="Contoh: Pemeliharaan Server Rutin InKasir" style={{ borderRadius: 8 }} />
                      </Form.Item>

                      <Form.Item
                        label="Judul Header Email (Opsional)"
                        name="title"
                        help="Akan ditampilkan sebagai judul utama di dalam amplop email."
                      >
                        <Input placeholder="Contoh: Server Maintenance Alert" style={{ borderRadius: 8 }} />
                      </Form.Item>

                      <Form.Item
                        label="Konten / Body Email (Dukung tag HTML)"
                        name="body"
                        rules={[{ required: true, message: 'Isi body email wajib diisi.' }]}
                      >
                        <TextArea
                          rows={8}
                          placeholder="Tulis pesan Anda di sini. Anda dapat menggunakan tag HTML dasar seperti <b>, <strong>, <i>, <br>, atau <p> untuk styling..."
                          style={{ borderRadius: 8, fontFamily: 'monospace', fontSize: 13 }}
                        />
                      </Form.Item>

                      <Space style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                        <Button
                          icon={<EyeOutlined />}
                          onClick={() => setTestModalVisible(true)}
                          disabled={sendingBlast}
                        >
                          Kirim Test Email
                        </Button>
                        <Popconfirm
                          title="Kirim Email Blast?"
                          description={`Pemberitahuan email akan dikirimkan ke target terpilih. Proses ini tidak dapat dibatalkan.`}
                          onConfirm={() => form.submit()}
                          okText="Kirim"
                          cancelText="Batal"
                          okButtonProps={{ danger: true, loading: sendingBlast }}
                        >
                          <Button
                            type="primary"
                            danger
                            icon={<SendOutlined />}
                            loading={sendingBlast}
                          >
                            Kirim Email Blast Sekarang
                          </Button>
                        </Popconfirm>
                      </Space>
                    </Form>
                  </Card>
                </Col>

                {/* ── LIVE PREVIEW FRAME (RIGHT) ── */}
                <Col xs={24} lg={11}>
                  <Card
                    title={
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <span>Pratinjau Tampilan Email</span>
                        <Tooltip title="Tampilan ini menyimulasikan layout email responsif yang akan dikirimkan ke kotak masuk pengguna.">
                          <InfoCircleOutlined style={{ color: '#8A7A71', cursor: 'help' }} />
                        </Tooltip>
                      </div>
                    }
                    bordered={false}
                    style={{
                      borderRadius: 16,
                      boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
                      border: '1.2px solid #F0F0F0',
                      backgroundColor: '#FAFAFA',
                    }}
                  >
                    <div style={{
                      maxWidth: 600,
                      margin: '10px auto',
                      backgroundColor: '#FFFFFF',
                      borderRadius: 12,
                      overflow: 'hidden',
                      boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
                      border: '1px solid #E8E8E8',
                    }}>
                      {/* Header Band */}
                      <div style={{
                        background: 'linear-gradient(135deg, #FF4D4F 0%, #FF8587 100%)',
                        padding: '24px 30px',
                        textAlign: 'center',
                      }}>
                        <Title level={4} style={{ color: '#FFFFFF', margin: 0, fontWeight: 800, letterSpacing: -0.5 }}>
                          {appName}
                        </Title>
                        <Paragraph style={{ color: 'rgba(255,255,255,0.85)', margin: '4px 0 0 0', fontSize: 13 }}>
                          {previewTitle || previewSubject || 'Informasi Platform'}
                        </Paragraph>
                      </div>

                      {/* Mail Body */}
                      <div style={{ padding: '30px 30px 40px 30px' }}>
                        <div
                          style={{
                            fontSize: 14,
                            lineHeight: 1.6,
                            color: '#475569',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                          }}
                          dangerouslySetInnerHTML={{
                            __html: previewBody || '<p style="color:#A39081; font-style:italic;">Belum ada konten email ditulis...</p>'
                          }}
                        />
                      </div>

                      {/* Footer Band */}
                      <div style={{
                        backgroundColor: '#F8FAFC',
                        padding: '16px 30px',
                        textAlign: 'center',
                        fontSize: 11,
                        color: '#94A3B8',
                        borderTop: '1px solid #F0F0F0',
                      }}>
                        © {new Date().getFullYear()} {appName} · Email ini dikirim otomatis, jangan balas email ini.
                      </div>
                    </div>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: 'history',
            label: (
              <span>
                <HistoryOutlined /> Riwayat Blast
              </span>
            ),
            children: (
              <Card
                bordered={false}
                style={{
                  borderRadius: 16,
                  boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
                  border: '1.2px solid #F0F0F0',
                  marginTop: 10,
                }}
              >
                <Table
                  dataSource={history}
                  columns={columns}
                  loading={loadingHistory}
                  rowKey="id"
                  pagination={{ pageSize: 10 }}
                />
              </Card>
            ),
          },
        ]}
      />

      {/* ── MODAL: SEND TEST EMAIL ── */}
      <Modal
        title="Kirim Test Email Preview"
        open={testModalVisible}
        onOk={handleSendTest}
        onCancel={() => setTestModalVisible(false)}
        okText="Kirim Test"
        cancelText="Batal"
        confirmLoading={sendingTest}
      >
        <div style={{ padding: '10px 0' }}>
          <Paragraph>
            Masukkan email Anda untuk menerima pratinjau layout email ini sebelum dikirim ke seluruh merchant.
          </Paragraph>
          <Form.Item label="Email Penerima Test" required>
            <Input
              prefix={<MailOutlined />}
              placeholder="nama@email.com"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
            />
          </Form.Item>
        </div>
      </Modal>

      {/* ── DRAWER: CAMPAIGN DETAIL ── */}
      <Drawer
        title="Detail Kampanye Email Blast"
        placement="right"
        width={600}
        onClose={() => setDetailVisible(false)}
        open={detailVisible}
      >
        {selectedBlast && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 'bold' }}>TANGGAL PENGIRIMAN</Text>
              <Paragraph style={{ fontWeight: '600', fontSize: 14, margin: '2px 0 0 0' }}>
                {new Date(selectedBlast.created_at).toLocaleString('id-ID')}
              </Paragraph>
            </div>

            <Row gutter={16}>
              <Col span={12}>
                <Card size="small" style={{ backgroundColor: '#F6FFED', borderColor: '#B7EB8F' }}>
                  <Text type="secondary" style={{ fontSize: 10 }}>SUKSES DIKIRIM</Text>
                  <Title level={4} style={{ color: '#52c41a', margin: '2px 0 0 0' }}>
                    <CheckCircleOutlined /> {selectedBlast.sent_count} Email
                  </Title>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" style={{ backgroundColor: selectedBlast.failed_count > 0 ? '#FFF1F0' : '#F5F5F5', borderColor: selectedBlast.failed_count > 0 ? '#FFA39E' : '#D9D9D9' }}>
                  <Text type="secondary" style={{ fontSize: 10 }}>GAGAL DIKIRIM</Text>
                  <Title level={4} style={{ color: selectedBlast.failed_count > 0 ? '#F5222D' : '#8C8C8C', margin: '2px 0 0 0' }}>
                    <CloseCircleOutlined /> {selectedBlast.failed_count} Email
                  </Title>
                </Card>
              </Col>
            </Row>

            <div>
              <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 'bold' }}>TARGET GRUP</Text>
              <Paragraph style={{ margin: '2px 0 0 0' }}>
                <Tag color="blue">{getTargetLabel(selectedBlast.target)}</Tag>
              </Paragraph>
            </div>

            {selectedBlast.specific_emails && (
              <div>
                <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 'bold' }}>DAFTAR EMAIL PENERIMA</Text>
                <div style={{
                  maxHeight: 120, overflowY: 'auto',
                  border: '1.2px solid #E8E8E8', borderRadius: 8,
                  padding: 10, marginTop: 4, backgroundColor: '#FAFAFA'
                }}>
                  {Array.isArray(selectedBlast.specific_emails) ? (
                    selectedBlast.specific_emails.map(email => <Paragraph key={email} style={{ margin: '2px 0', fontSize: 12 }}>{email}</Paragraph>)
                  ) : (
                    <Paragraph style={{ margin: 0, fontSize: 12 }}>{selectedBlast.specific_emails}</Paragraph>
                  )}
                </div>
              </div>
            )}

            <div>
              <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 'bold' }}>SUBJEK EMAIL</Text>
              <Paragraph style={{ fontWeight: 'bold', fontSize: 15, margin: '2px 0 0 0', color: '#1A1A1A' }}>
                {selectedBlast.subject}
              </Paragraph>
            </div>

            <div>
              <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 'bold' }}>JUDUL HEADER EMAIL</Text>
              <Paragraph style={{ margin: '2px 0 0 0' }}>
                {selectedBlast.title || '-'}
              </Paragraph>
            </div>

            <div>
              <Text type="secondary" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 'bold' }}>KONTEN EMAIL YANG DIKIRIM (HTML PREVIEW)</Text>
              <div style={{
                border: '1px solid #E8E8E8', borderRadius: 10,
                padding: 16, marginTop: 6, backgroundColor: '#FAFAFA'
              }}>
                <div dangerouslySetInnerHTML={{ __html: selectedBlast.body }} style={{ fontSize: 13, color: '#475569', lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} />
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
