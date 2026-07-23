import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, Select, Row, Col, Card, Statistic, message, Radio } from 'antd';
import { 
  UserOutlined, 
  SearchOutlined, 
  KeyOutlined, 
  StopOutlined, 
  CheckCircleOutlined, 
  TeamOutlined,
  ShopOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';

const { Option } = Select;

export default function UserManagement() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Password reset modal states
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [resetForm] = Form.useForm();

  // Metrics
  const [activeUsersCount, setActiveUsersCount] = useState(0);
  const [adminUsersCount, setAdminUsersCount] = useState(0);

  const fetchUsers = async (page = 1, search = '', role = '', status = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/super-admin/users', {
        params: { page, search, role, status, per_page: 15 }
      });
      setUsers(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);

      // Metrik lokal halaman ini
      if (page === 1) {
        const activeCount = (data.data || []).filter(u => u.status === 'active').length;
        setActiveUsersCount(activeCount);
        
        const adminCount = (data.data || []).filter(u => {
          const roleNames = u.roles?.map(r => r.name) || [];
          return roleNames.includes('admin') || roleNames.includes('super_admin');
        }).length;
        setAdminUsersCount(adminCount);
      }
    } catch (error) {
      message.error('Gagal mengambil data users platform');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const searchParam = params.get('search') || '';
    if (searchParam) {
      setSearchText(searchParam);
      fetchUsers(1, searchParam);
    } else {
      fetchUsers();
    }
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchUsers(1, value, roleFilter, statusFilter);
  };

  const handleRoleFilterChange = (value) => {
    setRoleFilter(value);
    fetchUsers(1, searchText, value, statusFilter);
  };

  const handleStatusFilterChange = (value) => {
    setStatusFilter(value);
    fetchUsers(1, searchText, roleFilter, value);
  };

  const handleToggleStatus = async (user) => {
    try {
      const { data } = await axios.post(`/super-admin/users/${user.id}/toggle`);
      message.success(data.message || 'Status user berhasil diperbarui');
      fetchUsers(currentPage, searchText, roleFilter, statusFilter);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengubah status user.');
    }
  };

  const handleOpenResetModal = (user) => {
    setSelectedUser(user);
    resetForm.resetFields();
    setIsResetModalOpen(true);
  };

  const handleResetPassword = async (values) => {
    try {
      await axios.post(`/super-admin/users/${selectedUser.id}/reset-password`, values);
      message.success(`Password untuk user ${selectedUser.name} berhasil direset.`);
      setIsResetModalOpen(false);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal meriset password.');
    }
  };

  const columns = [
    {
      title: 'Nama / Username',
      key: 'name',
      render: (_, r) => (
        <Space direction="vertical" size={0}>
          <strong style={{ color: '#1e293b', fontSize: 14 }}>{r.name}</strong>
          <span style={{ fontSize: 12, color: '#64748b' }}>@{r.username || r.email.split('@')[0]}</span>
        </Space>
      )
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      render: (email) => <span style={{ fontWeight: 500 }}>{email}</span>
    },
    {
      title: 'Toko / Outlet (Tenant)',
      key: 'tenant',
      render: (_, r) => {
        if (!r.tenant) return <Tag color="red">PLATFORM SUPERADMIN</Tag>;
        return (
          <Space direction="vertical" size={0}>
            <span style={{ fontWeight: 600, color: '#334155' }}>{r.tenant.name}</span>
            <span style={{ fontSize: 11, color: '#64748b' }}>Cabang: {r.branch?.name || 'Utama'}</span>
          </Space>
        );
      }
    },
    {
      title: 'Peran / Role',
      key: 'roles',
      render: (_, r) => {
        let roleNames = r.roles?.map(role => role.name) || [];
        if (roleNames.length === 0) {
          roleNames = r.tenant_id ? ['admin'] : ['super_admin'];
        }
        return (
          <Space size={[0, 4]} wrap>
            {roleNames.map(name => {
              let color = 'default';
              if (name === 'super_admin') color = 'red';
              if (name === 'admin') color = 'blue';
              if (name === 'manager') color = 'purple';
              if (name === 'cashier') color = 'cyan';
              if (name === 'sales') color = 'gold';
              return (
                <Tag color={color} style={{ fontWeight: 600, borderRadius: 6, textTransform: 'uppercase' }} key={name}>
                  {name.replace('_', ' ')}
                </Tag>
              );
            })}
          </Space>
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
          <Tag color={active ? 'green' : 'red'} style={{ borderRadius: 6, fontWeight: 600, padding: '2px 8px' }}>
            {active ? 'AKTIF' : 'NONAKTIF'}
          </Tag>
        );
      }
    },
    {
      title: 'Pendaftaran',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => dayjs(date).format('DD MMM YYYY, HH:mm')
    },
    {
      title: 'Aksi Manajemen',
      key: 'action',
      render: (_, record) => {
        const isSelf = record.email === 'superadmin@pos.com'; // or similar check
        return (
          <Space>
            <Button 
              type="text" 
              icon={<KeyOutlined style={{ color: '#faad14' }} />} 
              onClick={() => handleOpenResetModal(record)} 
              title="Reset Password User" 
            />
            {!isSelf && (
              <Button 
                type="text" 
                danger={record.status === 'active'} 
                icon={record.status === 'inactive' ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : <StopOutlined />} 
                onClick={() => handleToggleStatus(record)} 
                title={record.status === 'inactive' ? 'Aktifkan Akun' : 'Nonaktifkan Akun'}
              />
            )}
          </Space>
        );
      }
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      {/* Top Navigation Tabs */}
      <div style={{ marginBottom: 16 }}>
        <Radio.Group
          value="/superadmin/users"
          onChange={(e) => navigate(e.target.value)}
          optionType="button"
          buttonStyle="solid"
          size="large"
        >
          <Radio.Button value="/superadmin/tenants">
            <ShopOutlined /> Manajemen Toko
          </Radio.Button>
          <Radio.Button value="/superadmin/users">
            <TeamOutlined /> Manajemen Users
          </Radio.Button>
        </Radio.Group>
      </div>

      {/* Page Toolbar */}
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: '#1e293b' }}>Manajemen Users Platform</h2>
          <p style={{ color: '#64748b', margin: 0 }}>Pantau seluruh pengguna terdaftar, owner toko, kasir, sales, dan ubah status aktif akun.</p>
        </div>
      </div>

      {/* Metrics Section */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={8}>
          <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #F0FDF4)' }}>
            <Statistic
              title="Users Aktif Halaman Ini"
              value={activeUsersCount}
              valueStyle={{ color: '#22c55e', fontWeight: 800 }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #EFF6FF)' }}>
            <Statistic
              title="Admins / Superadmins"
              value={adminUsersCount}
              valueStyle={{ color: '#3b82f6', fontWeight: 800 }}
              prefix={<SafetyCertificateOutlined />}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card bordered={false} style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)', background: 'linear-gradient(135deg, #FFF, #EEF2FF)' }}>
            <Statistic
              title="Total Pengguna Terdaftar"
              value={total}
              valueStyle={{ color: '#4f46e5', fontWeight: 800 }}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Section */}
      <Card style={{ marginBottom: 16, borderRadius: 12 }}>
        <Row gutter={16}>
          <Col span={10}>
            <Input.Search
              placeholder="Cari nama user, username, email..."
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onSearch={handleSearch}
              style={{ width: '100%' }}
            />
          </Col>
          <Col span={6}>
            <Select
              placeholder="Filter Peran / Role"
              style={{ width: '100%' }}
              allowClear
              onChange={handleRoleFilterChange}
            >
              <Option value="super_admin">Superadmin Platform</Option>
              <Option value="admin">Owner Toko (Admin)</Option>
              <Option value="manager">Manager Outlet</Option>
              <Option value="cashier">Staff Kasir</Option>
              <Option value="sales">Kemitraan Sales</Option>
            </Select>
          </Col>
          <Col span={6}>
            <Select
              placeholder="Filter Status Akun"
              style={{ width: '100%' }}
              allowClear
              onChange={handleStatusFilterChange}
            >
              <Option value="active">Aktif</Option>
              <Option value="inactive">Nonaktif</Option>
            </Select>
          </Col>
        </Row>
      </Card>

      {/* Table Section */}
      <div className="table-scroll-x" style={{ background: '#fff', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)', padding: 12 }}>
        <Table
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            current: currentPage,
            total: total,
            pageSize: 15,
            onChange: (page) => fetchUsers(page, searchText, roleFilter, statusFilter),
          }}
        />
      </div>

      {/* Reset Password Modal */}
      <Modal
        title={`Reset Password User: ${selectedUser?.name}`}
        open={isResetModalOpen}
        onCancel={() => setIsResetModalOpen(false)}
        onOk={() => resetForm.submit()}
        width={400}
      >
        <Form form={resetForm} layout="vertical" onFinish={handleResetPassword}>
          <Form.Item
            name="password"
            label="Password Baru"
            rules={[
              { required: true, message: 'Password baru wajib diisi!' },
              { min: 6, message: 'Password minimal 6 karakter!' }
            ]}
          >
            <Input.Password placeholder="Masukkan password baru" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
