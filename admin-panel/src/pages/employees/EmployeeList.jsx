import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Tag, Modal, Form, InputNumber, Switch, message, DatePicker, Select, Row, Col, Checkbox, Divider } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Option } = Select;

export default function EmployeeList() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  const [branches, setBranches] = useState([]);
  const [positions, setPositions] = useState([]);

  const fetchEmployees = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/employees', {
        params: { page, search }
      });
      setEmployees(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data karyawan');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [branchRes, posRes] = await Promise.all([
        axios.get('/admin/branches/all'),
        axios.get('/admin/job-positions/all')
      ]);
      setBranches(Array.isArray(branchRes.data) ? branchRes.data : []);
      setPositions(Array.isArray(posRes.data) ? posRes.data : []);
    } catch (error) {
      message.error('Gagal memuat data referensi (jabatan / outlet)');
      console.error('Failed to fetch options', error);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchOptions();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchEmployees(1, value);
  };

  const handleOpenModal = async (record = null) => {
    // Reload options setiap kali modal dibuka agar selalu fresh
    await fetchOptions();
    setEditingItem(record);
    if (record) {
      form.setFieldsValue({
        ...record,
        join_date: record.join_date ? dayjs(record.join_date) : null,
        birthdate: record.birthdate ? dayjs(record.birthdate) : null,
        is_active: record.is_active ? true : false,
        login_email: record.user?.email || null,
        login_pin: record.user?.pin || null,
        login_role: record.user?.roles?.[0]?.name || 'employee',
        permissions: (() => {
          const raw = record.user?.custom_permissions;
          if (!raw) return ['pos_access'];
          // Backend may return string (JSON) or array
          if (Array.isArray(raw)) return raw;
          try { return JSON.parse(raw); } catch { return ['pos_access']; }
        })(),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ is_active: true, employment_type: 'permanent', salary_type: 'monthly', base_salary: 0, login_role: 'employee', permissions: ['pos_access'], login_password: '12345678' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      const payload = {
        ...values,
        join_date: values.join_date ? values.join_date.format('YYYY-MM-DD') : null,
        birthdate: values.birthdate ? values.birthdate.format('YYYY-MM-DD') : null,
      };

      if (editingItem) {
        await axios.put(`/admin/employees/${editingItem.id}`, payload);
        message.success('Data karyawan diperbarui');
      } else {
        await axios.post('/admin/employees', payload);
        message.success('Karyawan berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchEmployees(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data');
    }
  };

  const columns = [
    {
      title: 'Kode / NIK',
      key: 'code',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <strong>{record.employee_code}</strong>
          <span style={{ fontSize: 12, color: '#888' }}>{record.nik || '-'}</span>
        </Space>
      )
    },
    {
      title: 'Nama',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <Space direction="vertical" size={0}>
          <span>{text}</span>
          <span style={{ fontSize: 12, color: '#888' }}>{record.position || 'Staf'}</span>
        </Space>
      )
    },
    {
      title: 'Status Pegawai',
      dataIndex: 'employment_type',
      key: 'employment_type',
      render: (type) => (
        <Tag color={type === 'permanent' ? 'green' : type === 'contract' ? 'blue' : 'orange'}>
          {type?.toUpperCase()}
        </Tag>
      )
    },
    {
      title: 'Gaji Pokok',
      dataIndex: 'base_salary',
      key: 'base_salary',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => <Tag color={active ? 'blue' : 'default'}>{active ? 'Aktif' : 'Nonaktif'}</Tag>
    },
    {
      title: 'Akun Kasir',
      key: 'user',
      render: (_, record) => record.user
        ? <Tag color="green" style={{ fontSize: 11 }}>✓ {record.user.email}</Tag>
        : <Tag color="default" style={{ fontSize: 11 }}>Belum ada</Tag>
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="page-toolbar">
        <Input.Search 
          placeholder="Cari nama atau kode..." 
          allowClear 
          onSearch={handleSearch} 
          style={{ width: 300 }} 
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>
          Tambah Karyawan
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table 
        columns={columns} 
        dataSource={employees} 
        rowKey="id" 
        loading={loading}
          scroll={{ x: 600 }}
        pagination={{
          current: currentPage,
          total: total,
          onChange: (page) => fetchEmployees(page, searchText),
        }}
      />
    </div>

      <Modal
        title={editingItem ? "Edit Karyawan" : "Tambah Karyawan Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={700}
        style={{ top: 20 }}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={14}>
              <Form.Item name="name" label="Nama Lengkap" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item name="phone" label="No. WhatsApp">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={6}>
              <Form.Item name="nik" label="NIK KTP">
                <Input />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="position" label="Posisi / Jabatan">
                <Select
                  placeholder="Pilih Jabatan"
                  showSearch
                  allowClear
                  filterOption={(input, opt) =>
                    opt.children.toLowerCase().includes(input.toLowerCase())
                  }
                  notFoundContent={positions.length === 0 ? 'Belum ada jabatan. Tambah di tab Master Jabatan.' : 'Tidak ditemukan'}
                >
                  {positions.map(p => <Option key={p.id} value={p.name}>{p.name}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="branch_id" label="Outlet / Cabang">
                <Select placeholder="Pilih Toko">
                  {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="join_date" label="Tgl Bergabung" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="employment_type" label="Status Karyawan" rules={[{ required: true }]}>
                <Select>
                  <Option value="permanent">Tetap (Permanent)</Option>
                  <Option value="contract">Kontrak</Option>
                  <Option value="parttime">Part-time</Option>
                  <Option value="internship">Magang</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="salary_type" label="Sistem Gaji" rules={[{ required: true }]}>
                <Select>
                  <Option value="monthly">Bulanan</Option>
                  <Option value="daily">Harian</Option>
                  <Option value="hourly">Jam-an</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="base_salary" label="Gaji Pokok" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="daily_allowance" label="Tunjangan Harian">
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="transport_allowance" label="Tunj. Transport (Harian)">
                <InputNumber style={{ width: '100%' }} formatter={val => `Rp ${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={val => val.replace(/Rp\s?|(,*)/g, '')} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="address" label="Alamat">
            <Input.TextArea rows={2} />
          </Form.Item>

          <div style={{ background: '#f0f5ff', border: '1px solid #adc6ff', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
            <div style={{ fontWeight: 600, marginBottom: 10, color: '#2f54eb' }}>🔐 Akses Fitur Karyawan (Opsional)</div>
            <p style={{ fontSize: 12, color: '#666', marginBottom: 12 }}>
              Isi bagian ini agar karyawan bisa login ke aplikasi kasir. Kosongkan jika tidak perlu login.
              {editingItem?.user && (
                <span style={{ color: '#52c41a', marginLeft: 8 }}>✓ Akun sudah terdaftar: {editingItem.user.email}</span>
              )}
            </p>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="login_email"
                  label="Email Login"
                  rules={[
                    { type: 'email', message: 'Format email tidak valid' },
                  ]}
                >
                  <Input type="email" placeholder="kasir@tokoanda.com" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                    name="login_password"
                    label={editingItem?.user_id ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password'}
                    dependencies={['login_email']}
                    rules={[
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          const email = getFieldValue('login_email');
                          if (email && !editingItem?.user_id && !value) {
                            return Promise.reject(new Error('Password wajib diisi saat email login diisi'));
                          }
                          if (value && value.length < 6) {
                            return Promise.reject(new Error('Password minimal 6 karakter'));
                          }
                          return Promise.resolve();
                        },
                      }),
                    ]}
                  >
                  <Input.Password placeholder={editingItem?.user_id ? 'Isi untuk ubah password' : 'Min. 6 karakter'} />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item name="login_pin" label="PIN Kasir (6 digit)" extra="Digunakan untuk login cepat via PIN di terminal kasir">
                  <Input maxLength={6} placeholder="Contoh: 123456" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item name="permissions" label="Akses Fitur Aplikasi (Mobile)">
                  <Checkbox.Group style={{ width: '100%' }}>
                    <Row gutter={[16, 12]}>
                      <Col span={12}>
                        <Checkbox value="pos_access">Akses Kasir (POS)</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="report_view">Lihat Laporan Penjualan</Checkbox>
                      </Col>
                      
                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Manajemen Produk & Kategori</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="product_view">Lihat Menu Produk</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="product_create">Tambah Produk Baru</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="product_edit">Ubah Data Produk</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="product_delete">Hapus Data Produk</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="category_manage">Kelola Kategori (Tambah/Edit/Hapus)</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Manajemen Cabang / Outlet</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="branches_view">Lihat Cabang</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="branches_create">Tambah Cabang Baru</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="branches_edit">Ubah Data Cabang</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="branches_delete">Hapus Cabang</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Stok & Purchase Order (Gudang)</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="inventory_view">Lihat Stok / Gudang</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="inventory_create">Tambah / Input Stok (Buat PO)</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="inventory_edit">Ubah / Edit Stok (Terima PO)</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="inventory_delete">Hapus Stok (Batalkan PO)</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Stock Opname</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="opname_view">Lihat Sesi Opname</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="opname_create">Mulai Sesi Opname Baru</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="opname_edit">Ubah / Input Hasil Opname</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="opname_complete">Selesaikan Sesi Opname</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>CRM & Member</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="crm_view">Lihat Member</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="crm_create">Tambah Member Baru</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="crm_edit">Ubah Data Member</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="crm_delete">Hapus Member</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Loyalty & Poin</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="loyalty_view">Lihat Loyalty Poin</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="loyalty_manage">Kelola Loyalty Poin</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Data Karyawan</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="employee_view">Lihat Karyawan</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="employee_create">Tambah Karyawan Baru</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="employee_edit">Ubah Data Karyawan</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="employee_delete">Hapus Karyawan</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Data Supplier</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="supplier_view">Lihat Supplier</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="supplier_create">Tambah Supplier Baru</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="supplier_edit">Ubah Data Supplier</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="supplier_delete">Hapus Supplier</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Kas & Rekonsiliasi</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="cash_reconciliation_view">Lihat Kas & Rekonsiliasi</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="cash_reconciliation_manage">Kelola Kas & Rekonsiliasi</Checkbox>
                      </Col>

                      <Col span={24}>
                        <Divider style={{ margin: '8px 0' }} />
                        <strong>Fitur Lainnya</strong>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="ppob_view">Lihat PPOB</Checkbox>
                      </Col>
                      <Col span={12}>
                        <Checkbox value="ppob_transaction">Transaksi PPOB</Checkbox>
                      </Col>
                    </Row>
                  </Checkbox.Group>
                </Form.Item>
              </Col>
            </Row>
          </div>

          <Form.Item name="is_active" valuePropName="checked">
            <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
