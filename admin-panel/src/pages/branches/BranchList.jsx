import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, message, Card, Tag, Switch, Row, Col, Tabs, Select } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ShopOutlined, ArrowLeftOutlined, UserOutlined } from '@ant-design/icons';
import axios from 'axios';

export default function BranchList() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  const [viewingDetailBranch, setViewingDetailBranch] = useState(null);
  
  // States for Branch Products
  const [branchProducts, setBranchProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [totalProducts, setTotalProducts] = useState(0);
  const [productsPage, setProductsPage] = useState(1);
  const [productsSearch, setProductsSearch] = useState('');

  // States for Branch Employees
  const [branchEmployees, setBranchEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [employeesPage, setEmployeesPage] = useState(1);
  const [employeesSearch, setEmployeesSearch] = useState('');

  // State for all tenant employees (for the PIC dropdown selection)
  const [allEmployees, setAllEmployees] = useState([]);

  const fetchAllEmployees = async () => {
    try {
      const { data } = await axios.get('/admin/employees', { params: { per_page: 1000 } });
      setAllEmployees(data.data || []);
    } catch (error) {
      console.error('Gagal memuat daftar karyawan untuk PIC:', error);
    }
  };

  const fetchBranchProducts = async (branchId, page = 1, search = '') => {
    setLoadingProducts(true);
    try {
      const { data } = await axios.get(`/admin/branches/${branchId}/products`, {
        params: { page, search }
      });
      setBranchProducts(data.data || []);
      setTotalProducts(data.total || 0);
      setProductsPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal memuat produk outlet');
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchBranchEmployees = async (branchId, page = 1, search = '') => {
    setLoadingEmployees(true);
    try {
      const { data } = await axios.get(`/admin/branches/${branchId}/employees`, {
        params: { page, search }
      });
      setBranchEmployees(data.data || []);
      setTotalEmployees(data.total || 0);
      setEmployeesPage(data.current_page || 1);
    } catch (error) {
      message.error('Gagal memuat karyawan outlet');
    } finally {
      setLoadingEmployees(false);
    }
  };

  const fetchBranches = async (page = 1, search = '') => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/branches', {
        params: { page, search }
      });
      setBranches(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat data outlet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
    fetchAllEmployees();
  }, []);

  const handleSearch = (value) => {
    setSearchText(value);
    fetchBranches(1, value);
  };

  const handleOpenModal = (record = null) => {
    setEditingItem(record);
    if (record) {
      form.setFieldsValue({
        ...record,
        is_active: !!record.is_active,
        is_main: !!record.is_main
      });
    }
    else {
      form.resetFields();
      form.setFieldsValue({ is_active: true, is_main: false });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    try {
      if (editingItem) {
        await axios.put(`/admin/branches/${editingItem.id}`, values);
        message.success('Outlet diperbarui');
      } else {
        await axios.post('/admin/branches', values);
        message.success('Outlet ditambahkan');
      }
      setIsModalOpen(false);
      fetchBranches(currentPage, searchText);
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyimpan data');
    }
  };

  const handleDelete = (id) => {
    Modal.confirm({
      title: 'Hapus Outlet?',
      content: 'Data outlet ini akan dihapus permanen. Produk dan karyawan yang terkait mungkin akan terpengaruh.',
      okText: 'Hapus',
      okType: 'danger',
      onOk: async () => {
        try {
          await axios.delete(`/admin/branches/${id}`);
          message.success('Outlet dihapus');
          fetchBranches(currentPage, searchText);
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menghapus outlet');
        }
      }
    });
  };

  const columns = [
    { 
      title: 'Nama Outlet', 
      key: 'name', 
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <strong>{record.name}</strong>
          <span style={{ fontSize: 12, color: '#888' }}>{record.code || '-'}</span>
        </Space>
      )
    },
    { title: 'Alamat', dataIndex: 'address', key: 'address' },
    { title: 'Telepon', dataIndex: 'phone', key: 'phone' },
    {
      title: 'Status',
      key: 'status',
      render: (_, record) => (
        <Space>
          {record.is_main ? <Tag color="gold">Pusat</Tag> : <Tag color="blue">Cabang</Tag>}
          <Tag color={record.is_active ? 'green' : 'red'}>{record.is_active ? 'Aktif' : 'Nonaktif'}</Tag>
        </Space>
      )
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button 
            type="primary" 
            ghost 
            size="small"
            icon={<ShopOutlined />} 
            onClick={() => {
              setViewingDetailBranch(record);
              setProductsSearch('');
              setEmployeesSearch('');
              fetchBranchProducts(record.id, 1, '');
              fetchBranchEmployees(record.id, 1, '');
            }}
          >
            Detail Toko
          </Button>
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenModal(record)} />
          {!record.is_main && (
            <Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
          )}
        </Space>
      ),
    },
  ];

  if (viewingDetailBranch) {
    const picName = viewingDetailBranch.pic?.name || '-';
    const picPhone = viewingDetailBranch.pic?.phone || '-';

    return (
      <Card
        bordered={false}
        title={
          <Space>
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              onClick={() => {
                setViewingDetailBranch(null);
                fetchBranches(currentPage, searchText);
              }}
              style={{ marginRight: 8 }}
            />
            <span style={{ fontSize: 18, fontWeight: 800 }}>Detail Outlet: {viewingDetailBranch.name}</span>
          </Space>
        }
        extra={
          <Space>
            {viewingDetailBranch.is_main ? <Tag color="gold">Outlet Pusat</Tag> : <Tag color="blue">Outlet Cabang</Tag>}
            <Tag color={viewingDetailBranch.is_active ? 'green' : 'red'}>
              {viewingDetailBranch.is_active ? 'Aktif' : 'Nonaktif'}
            </Tag>
          </Space>
        }
      >
        <Row gutter={[24, 24]}>
          {/* Left Column: Branch Info */}
          <Col xs={24} md={8}>
            <Card
              bordered
              style={{
                borderRadius: 12,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                height: '100%',
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #00a877 0%, #00c68c 100%)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: 32,
                    marginBottom: 12,
                    boxShadow: '0 4px 12px rgba(0, 168, 119, 0.2)',
                  }}
                >
                  <ShopOutlined />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {viewingDetailBranch.name}
                </h3>
                <span style={{ fontSize: 12, color: '#64748b', fontFamily: 'monospace', fontWeight: 600 }}>
                  ID Toko: {viewingDetailBranch.code || '-'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
                <div>
                  <span style={{ display: 'block', fontSize: 11, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                    Alamat Lengkap
                  </span>
                  <span style={{ color: '#334155', fontWeight: 500, fontSize: 13 }}>
                    {viewingDetailBranch.address || '-'}
                  </span>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: 11, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                    Kota
                  </span>
                  <span style={{ color: '#334155', fontWeight: 500, fontSize: 13 }}>
                    {viewingDetailBranch.city || '-'}
                  </span>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: 11, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>
                    No. Telepon Toko
                  </span>
                  <span style={{ color: '#334155', fontWeight: 500, fontSize: 13 }}>
                    {viewingDetailBranch.phone || '-'}
                  </span>
                </div>
              </div>

              {/* PIC Toko Panel */}
              <div
                style={{
                  marginTop: 20,
                  padding: 16,
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <UserOutlined style={{ fontSize: 16, color: '#00a877' }} />
                  <span style={{ fontWeight: 800, fontSize: 13, color: '#0f172a' }}>Penanggung Jawab (PIC)</span>
                </div>
                {viewingDetailBranch.pic ? (
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#334155' }}>
                      {viewingDetailBranch.pic.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                      NIK: <span style={{ fontFamily: 'monospace' }}>{viewingDetailBranch.pic.nik || '-'}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      Jabatan: {viewingDetailBranch.pic.position || '-'}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      No. Telp: {viewingDetailBranch.pic.phone || '-'}
                    </div>
                  </div>
                ) : (
                  <div style={{ color: '#94a3b8', fontSize: 12, fontStyle: 'italic' }}>
                    Belum ada penanggung jawab yang ditunjuk.
                  </div>
                )}
              </div>
            </Card>
          </Col>

          {/* Right Column: Dynamic Tabs (Products & Employees) */}
          <Col xs={24} md={16}>
            <Tabs
              defaultActiveKey="products"
              type="card"
              items={[
                {
                  key: 'products',
                  label: <span style={{ fontWeight: 700, padding: '0 8px' }}>Daftar Produk Toko</span>,
                  children: (
                    <div style={{ padding: '8px 0' }}>
                      {/* Search Products */}
                      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
                        <Input.Search
                          placeholder="Cari produk di toko ini..."
                          allowClear
                          value={productsSearch}
                          onChange={(e) => setProductsSearch(e.target.value)}
                          onSearch={(v) => {
                            setProductsSearch(v);
                            fetchBranchProducts(viewingDetailBranch.id, 1, v);
                          }}
                          style={{ width: 280 }}
                        />
                      </div>

                      <div className="table-scroll-x">
                        <Table
                          size="small"
                          dataSource={branchProducts}
                          rowKey="id"
                          loading={loadingProducts}
                          scroll={{ x: 600 }}
                          columns={[
                            {
                              title: 'Produk',
                              key: 'name',
                              render: (_, record) => (
                                <Space>
                                  <div style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 6,
                                    overflow: 'hidden',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                  }}>
                                    {record.image ? (
                                      <img src={record.image} alt={record.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                      <ShopOutlined style={{ fontSize: 16, color: '#94a3b8' }} />
                                    )}
                                  </div>
                                  <Space direction="vertical" size={0}>
                                    <strong style={{ fontSize: 13 }}>{record.name}</strong>
                                    <span style={{ fontSize: 10, color: '#888', fontFamily: 'monospace' }}>SKU: {record.sku || '-'}</span>
                                  </Space>
                                </Space>
                              )
                            },
                            {
                              title: 'Kategori',
                              dataIndex: ['category', 'name'],
                              key: 'category',
                              render: (cat) => cat ? <Tag color="blue">{cat}</Tag> : '-'
                            },
                            {
                              title: 'Stok Toko',
                              key: 'stock',
                              render: (_, record) => {
                                const qty = Number(record.stock_quantity || 0);
                                if (qty > 10) return <Tag color="success" style={{ fontWeight: 600 }}>{qty} {record.unit?.name || ''}</Tag>;
                                if (qty > 0) return <Tag color="warning" style={{ fontWeight: 600 }}>{qty} {record.unit?.name || ''}</Tag>;
                                return <Tag color="error" style={{ fontWeight: 600 }}>Habis</Tag>;
                              }
                            },
                            {
                              title: 'Harga Jual',
                              dataIndex: 'sell_price',
                              key: 'sell_price',
                              render: (p) => <span style={{ fontWeight: 700, color: '#00a877' }}>Rp {Number(p || 0).toLocaleString('id-ID')}</span>
                            }
                          ]}
                          pagination={{
                            current: productsPage,
                            total: totalProducts,
                            pageSize: 10,
                            onChange: (page) => fetchBranchProducts(viewingDetailBranch.id, page, productsSearch)
                          }}
                        />
                      </div>
                    </div>
                  )
                },
                {
                  key: 'employees',
                  label: <span style={{ fontWeight: 700, padding: '0 8px' }}>Daftar Karyawan Toko</span>,
                  children: (
                    <div style={{ padding: '8px 0' }}>
                      {/* Search Employees */}
                      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
                        <Input.Search
                          placeholder="Cari karyawan di toko ini..."
                          allowClear
                          value={employeesSearch}
                          onChange={(e) => setEmployeesSearch(e.target.value)}
                          onSearch={(v) => {
                            setEmployeesSearch(v);
                            fetchBranchEmployees(viewingDetailBranch.id, 1, v);
                          }}
                          style={{ width: 280 }}
                        />
                      </div>

                      <Table
                        size="small"
                        dataSource={branchEmployees}
                        rowKey="id"
                        loading={loadingEmployees}
                        columns={[
                          {
                            title: 'Karyawan',
                            key: 'name',
                            render: (_, record) => (
                              <Space direction="vertical" size={0}>
                                <strong style={{ fontSize: 13 }}>{record.name}</strong>
                                <span style={{ fontSize: 10, color: '#888', fontFamily: 'monospace' }}>NIK: {record.nik || '-'}</span>
                              </Space>
                            )
                          },
                          {
                            title: 'Jabatan',
                            dataIndex: 'position',
                            key: 'position',
                            render: (pos) => pos ? <Tag color="purple">{pos}</Tag> : '-'
                          },
                          {
                            title: 'No. Telepon',
                            dataIndex: 'phone',
                            key: 'phone',
                            render: (p) => p || '-'
                          },
                          {
                            title: 'Status',
                            dataIndex: 'is_active',
                            key: 'is_active',
                            render: (active) => (
                              <Tag color={active ? 'green' : 'red'}>
                                {active ? 'Aktif' : 'Nonaktif'}
                              </Tag>
                            )
                          }
                        ]}
                        pagination={{
                          current: employeesPage,
                          total: totalEmployees,
                          pageSize: 10,
                          onChange: (page) => fetchBranchEmployees(viewingDetailBranch.id, page, employeesSearch)
                        }}
                      />
                    </div>
                  )
                }
              ]}
            />
          </Col>
        </Row>
      </Card>
    );
  }

  return (
    <Card bordered={false} title="Manajemen Toko & Outlet">
      <div className="page-toolbar">
        <Input.Search placeholder="Cari outlet..." allowClear onSearch={handleSearch} style={{ width: 300 }} />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => handleOpenModal()}>Tambah Outlet</Button>
      </div>

      <Table 
        columns={columns} 
        dataSource={branches} 
        rowKey="id" 
        loading={loading}
          scroll={{ x: 600 }}
        pagination={{ current: currentPage, total: total, onChange: (page) => fetchBranches(page, searchText) }}
      />

      <Modal
        title={editingItem ? "Edit Outlet" : "Tambah Outlet Baru"}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Row gutter={16}>
            <Col span={16}>
              <Form.Item name="name" label="Nama Outlet / Toko" rules={[{ required: true }]}>
                <Input placeholder="Contoh: Toko Cabang Sudirman" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="code" label="Kode Toko">
                <Input placeholder="Contoh: JKT-01" />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="city" label="Kota">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="No. Telepon">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label="Alamat Lengkap">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="pic_employee_id" label="Penanggung Jawab Toko (PIC)" tooltip="Pilih salah satu karyawan sebagai penanggung jawab untuk outlet / toko ini.">
                <Select placeholder="Pilih Karyawan PIC" allowClear showSearch optionFilterProp="label">
                  {allEmployees.map(emp => (
                    <Select.Option key={emp.id} value={emp.id} label={emp.name}>
                      <Space>
                        <strong>{emp.name}</strong>
                        <span style={{ fontSize: 11, color: '#888' }}>({emp.position || 'Karyawan'})</span>
                      </Space>
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="is_main" valuePropName="checked" label="Jadikan Outlet Pusat?">
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="is_active" valuePropName="checked" label="Status Aktif">
                <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Card>
  );
}
