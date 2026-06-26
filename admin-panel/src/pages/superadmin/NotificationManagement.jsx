import { useState, useEffect } from 'react';
import { Table, Button, Input, Tag, Form, Select, Row, Col, Card, Statistic, App, Popconfirm } from 'antd';
import { 
  SendOutlined, 
  NotificationOutlined, 
  CheckCircleOutlined, 
  CloseCircleOutlined,
  MobileOutlined,
  TeamOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Option } = Select;
const { TextArea } = Input;

export default function NotificationManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [form] = Form.useForm();
  const { message } = App.useApp();

  // Metrics
  const [totalDevices, setTotalDevices] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);

  // History state
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/notifications/users');
      setUsers(data || []);
      setTotalUsers(data.length || 0);
      const devices = data.filter(u => u.fcm_token).length;
      setTotalDevices(devices);
    } catch (error) {
      console.error(error);
      message.error('Gagal mengambil data users platform');
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await axios.get('/super-admin/notifications');
      setHistory(data || []);
    } catch (error) {
      console.error(error);
      message.error('Gagal mengambil riwayat notifikasi');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      await Promise.resolve();
      if (!active) return;
      fetchUsers();
      fetchHistory();
    };
    init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSendNotification = async (values) => {
    setSending(true);
    try {
      const payload = {
        user_id: values.user_id === 'all' ? null : values.user_id,
        title: values.title,
        body: values.body,
      };

      const { data } = await axios.post('/super-admin/notifications/send', payload);
      message.success(data.message || 'Notifikasi push berhasil dikirim!');
      form.resetFields(['title', 'body']);
      fetchHistory(); // Refresh history
    } catch (error) {
      console.error(error);
      message.error(error.response?.data?.message || 'Gagal mengirim notifikasi.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    try {
      await axios.delete(`/super-admin/notifications/${id}`);
      message.success('Riwayat notifikasi berhasil dihapus');
      fetchHistory(); // Refresh history
    } catch (error) {
      console.error(error);
      message.error('Gagal menghapus riwayat notifikasi');
    }
  };

  const columns = [
    {
      title: 'Nama / Username',
      key: 'name',
      render: (_, r) => (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <strong style={{ color: '#1e293b', fontSize: 14 }}>{r.name}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>{r.email}</span>
        </div>
      )
    },
    {
      title: 'Toko / Outlet (Tenant)',
      key: 'tenant',
      render: (_, r) => {
        if (!r.tenant) return <Tag color="red">PLATFORM SUPERADMIN</Tag>;
        return (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontWeight: 600, color: '#334155' }}>{r.tenant.name}</span>
            <span style={{ fontSize: 11, color: '#64748b' }}>Cabang: {r.branch?.name || 'Utama'}</span>
          </div>
        );
      }
    },
    {
      title: 'Status Token FCM',
      dataIndex: 'fcm_token',
      key: 'fcm_token',
      render: (token) => {
        if (token) {
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag color="green" style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px', margin: 0 }}>
                <CheckCircleOutlined /> TERDAFTAR
              </Tag>
              <span style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'monospace' }}>
                {token.substring(0, 10)}...{token.substring(token.length - 8)}
              </span>
            </div>
          );
        }
        return (
          <Tag color="default" style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px', margin: 0 }}>
            <CloseCircleOutlined /> BELUM ADA
          </Tag>
        );
      }
    },
    {
      title: 'Status Akun',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const active = status === 'active';
        return (
          <Tag color={active ? 'blue' : 'red'} style={{ borderRadius: 6, fontWeight: 600 }}>
            {active ? 'AKTIF' : 'NONAKTIF'}
          </Tag>
        );
      }
    }
  ];

  const historyColumns = [
    {
      title: 'Notifikasi',
      key: 'notif',
      render: (_, r) => (
        <div>
          <strong style={{ color: '#1e293b', fontSize: 14 }}>{r.title}</strong>
          <div style={{ color: '#475569', fontSize: 13, marginTop: 4, whiteSpace: 'pre-wrap' }}>{r.body}</div>
        </div>
      )
    },
    {
      title: 'Penerima',
      key: 'user',
      width: 220,
      render: (_, r) => {
        if (!r.user) return <Tag color="blue" style={{ fontWeight: 600, borderRadius: 6 }}>Broadcast (Semua)</Tag>;
        return (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <strong style={{ color: '#334155' }}>{r.user.name}</strong>
            <span style={{ fontSize: 11, color: '#64748b' }}>{r.user.email}</span>
          </div>
        );
      }
    },
    {
      title: 'Tanggal Kirim',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (date) => (
        <span style={{ color: '#64748b', fontSize: 13 }}>
          {new Date(date).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })}
        </span>
      )
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 80,
      align: 'center',
      render: (_, r) => (
        <Popconfirm
          title="Hapus riwayat notifikasi ini?"
          onConfirm={() => handleDeleteHistory(r.id)}
          okText="Ya"
          cancelText="Tidak"
          placement="left"
        >
          <Button 
            type="text" 
            danger 
            icon={<DeleteOutlined />} 
            size="middle"
            style={{ borderRadius: 6 }}
          />
        </Popconfirm>
      )
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      {/* Page Toolbar */}
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>Kirim Notifikasi Push Mobile</h2>
          <p style={{ color: '#64748b', margin: 0 }}>Kirim notifikasi FCM ke aplikasi mobile InKasir milik owner, manajer, atau kasir.</p>
        </div>
      </div>

      {/* Metrics Section */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={12}>
          <Card variant="borderless" style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #F0FDF4)' }}>
            <Statistic
              title="Perangkat Terdaftar FCM"
              value={totalDevices}
              styles={{ content: { color: '#22c55e', fontWeight: 800 } }}
              prefix={<MobileOutlined />}
            />
          </Card>
        </Col>
        <Col span={12}>
          <Card variant="borderless" style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #EFF6FF)' }}>
            <Statistic
              title="Total Pengguna Terdaftar"
              value={totalUsers}
              styles={{ content: { color: '#3b82f6', fontWeight: 800 } }}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={24}>
        {/* Send Form */}
        <Col xs={24} lg={10}>
          <Card 
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <NotificationOutlined style={{ color: '#FF750F' }} />
                <span>Form Notifikasi</span>
              </div>
            } 
            variant="borderless" 
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', marginBottom: 20 }}
          >
            <Form 
              form={form} 
              layout="vertical" 
              onFinish={handleSendNotification}
              initialValues={{ user_id: 'all' }}
            >
              <Form.Item
                name="user_id"
                label="Target Penerima Notifikasi"
                rules={[{ required: true, message: 'Harap pilih target penerima!' }]}
              >
                <Select showSearch placeholder="Pilih target" optionFilterProp="children" style={{ width: '100%' }}>
                  <Option value="all">Semua Perangkat (Broadcast)</Option>
                  {users.map(u => (
                    <Option key={u.id} value={u.id} disabled={!u.fcm_token}>
                      {u.name} ({u.fcm_token ? 'Ready' : 'No DeviceToken'})
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="title"
                label="Judul Notifikasi"
                rules={[{ required: true, message: 'Harap isi judul notifikasi!' }, { max: 150, message: 'Judul terlalu panjang!' }]}
              >
                <Input placeholder="Contoh: Pemeliharaan Server Sistem" />
              </Form.Item>

              <Form.Item
                name="body"
                label="Isi Notifikasi / Pesan"
                rules={[{ required: true, message: 'Harap isi pesan notifikasi!' }, { max: 500, message: 'Pesan terlalu panjang!' }]}
              >
                <TextArea rows={4} placeholder="Tulis deskripsi atau pesan notifikasi Anda di sini..." />
              </Form.Item>

              <Form.Item style={{ marginBottom: 0 }}>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  icon={<SendOutlined />} 
                  loading={sending} 
                  style={{ width: '100%', height: 40, borderRadius: 8, backgroundColor: '#FF750F', borderColor: '#FF750F', fontWeight: 600 }}
                >
                  Kirim Notifikasi FCM
                </Button>
              </Form.Item>
            </Form>
          </Card>
        </Col>

        {/* User Devices Table */}
        <Col xs={24} lg={14}>
          <Card 
            title="Daftar Perangkat Terdaftar" 
            variant="borderless" 
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}
          >
            <div className="table-scroll-x">
              <Table
                columns={columns}
                dataSource={users}
                rowKey="id"
                loading={loading}
                pagination={{ pageSize: 8 }}
                size="small"
              />
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={24} style={{ marginTop: 8 }}>
        {/* Sent History Table */}
        <Col span={24}>
          <Card 
            title="Riwayat Notifikasi Terkirim" 
            variant="borderless" 
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}
          >
            <div className="table-scroll-x">
              <Table
                columns={historyColumns}
                dataSource={history}
                rowKey="id"
                loading={historyLoading}
                pagination={{ pageSize: 5 }}
                size="small"
              />
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
