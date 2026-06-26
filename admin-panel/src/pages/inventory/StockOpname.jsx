import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Select, DatePicker,
  Input, InputNumber, Row, Col, message, Typography, Progress, Alert
} from 'antd';
import { PlusOutlined, AuditOutlined, CheckOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Text } = Typography;
const { Option } = Select;

const STATUS_COLOR = {
  draft: 'default', in_progress: 'blue', completed: 'green', cancelled: 'red',
};

export default function StockOpname() {
  const [opnames, setOpnames] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [branches, setBranches] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm();
  const [sessionOpen, setSessionOpen] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [sessionSaving, setSessionSaving] = useState(false);

  const fetchOpnames = async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/stock-opnames', { params: { page } });
      setOpnames(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch { message.error('Gagal memuat data opname'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchOpnames();
    axios.get('/admin/branches/all').then(r => setBranches(r.data));
  }, []);

  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      const { data } = await axios.post('/admin/stock-opnames', {
        ...values,
        opname_date: values.opname_date.format('YYYY-MM-DD'),
      });
      message.success('Sesi opname dimulai! Silakan hitung stok fisik.');
      setCreateOpen(false);
      createForm.resetFields();
      setActiveSession(data.data);
      setSessionOpen(true);
      fetchOpnames();
    } catch (e) {
      message.error(e.response?.data?.message || 'Gagal memulai opname');
    }
  };

  const openSession = async (record) => {
    const { data } = await axios.get(`/admin/stock-opnames/${record.id}`);
    setActiveSession(data);
    setSessionOpen(true);
  };

  const handleUpdateActual = (itemId, value) => {
    setActiveSession(prev => ({
      ...prev,
      items: prev.items.map(i =>
        i.id === itemId ? { ...i, actual_quantity: value } : i
      )
    }));
  };

  const handleSaveSession = async () => {
    setSessionSaving(true);
    try {
      const itemsToSave = activeSession.items.filter(i => i.actual_quantity !== null && i.actual_quantity !== undefined);
      await axios.post(`/admin/stock-opnames/${activeSession.id}/items`, {
        items: itemsToSave.map(i => ({
          id: i.id,
          actual_quantity: i.actual_quantity,
        }))
      });
      message.success('Progress opname disimpan.');
    } catch (e) {
      message.error('Gagal menyimpan');
    } finally {
      setSessionSaving(false);
    }
  };

  const handleCompleteOpname = () => {
    Modal.confirm({
      title: 'Selesaikan Opname?',
      content: 'Stok sistem akan disesuaikan mengikuti hitungan fisik Anda. Tindakan ini tidak dapat dibatalkan.',
      okText: 'Ya, Selesaikan',
      okType: 'danger',
      onOk: async () => {
        await handleSaveSession();
        await axios.post(`/admin/stock-opnames/${activeSession.id}/complete`);
        message.success('Opname selesai! Stok telah disesuaikan.');
        setSessionOpen(false);
        fetchOpnames();
      }
    });
  };

  const filledCount = activeSession?.items?.filter(i => i.actual_quantity !== null && i.actual_quantity !== undefined).length || 0;
  const totalItems = activeSession?.items?.length || 0;

  const columns = [
    { title: 'No. Opname', dataIndex: 'opname_number', key: 'no', render: (t) => <Text code>{t}</Text> },
    { title: 'Outlet', dataIndex: ['branch', 'name'], key: 'branch' },
    { title: 'Tgl Opname', dataIndex: 'opname_date', key: 'date', render: (d) => dayjs(d).format('DD MMM YYYY') },
    { title: 'Oleh', dataIndex: ['user', 'name'], key: 'user' },
    {
      title: 'Status', dataIndex: 'status', key: 'status',
      render: (s) => <Tag color={STATUS_COLOR[s]}>{s?.replace('_', ' ').toUpperCase()}</Tag>
    },
    {
      title: 'Aksi', key: 'action',
      render: (_, record) => (
        <Button
          size="small"
          type={record.status === 'in_progress' ? 'primary' : 'default'}
          ghost={record.status === 'in_progress'}
          icon={<AuditOutlined />}
          onClick={() => openSession(record)}
          disabled={record.status === 'cancelled'}
        >
          {record.status === 'in_progress' ? 'Lanjutkan Hitung' : 'Lihat Detail'}
        </Button>
      )
    },
  ];

  return (
    <Card bordered={false} title={<Space><AuditOutlined /> Stock Opname</Space>}>
      <div className="page-toolbar">
        <Text type="secondary">Cocokkan stok fisik di rak/gudang dengan data di sistem secara berkala.</Text>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          Mulai Opname Baru
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table columns={columns} dataSource={opnames} rowKey="id" loading={loading}
          scroll={{ x: 600 }}
          pagination={{ current: currentPage, total, onChange: fetchOpnames }}
        />
      </div>

      {/* Create Modal */}
      <Modal title="Mulai Sesi Opname Baru" open={createOpen} onCancel={() => setCreateOpen(false)} onOk={handleCreate}>
        <Form form={createForm} layout="vertical">
          <Form.Item name="branch_id" label="Outlet / Toko" rules={[{ required: true }]}>
            <Select>
              {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="opname_date" label="Tanggal Opname" rules={[{ required: true }]} initialValue={dayjs()}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="notes" label="Catatan">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Session Drawer */}
      <Modal
        title={`Sesi Opname: ${activeSession?.opname_number}`}
        open={sessionOpen}
        onCancel={() => setSessionOpen(false)}
        width={900}
        footer={
          activeSession?.status === 'in_progress' ? (
            <Space>
              <Button onClick={handleSaveSession} loading={sessionSaving}>Simpan Progress</Button>
              <Button type="primary" danger icon={<CheckOutlined />} onClick={handleCompleteOpname}>
                Selesaikan & Adjust Stok
              </Button>
            </Space>
          ) : <Button onClick={() => setSessionOpen(false)}>Tutup</Button>
        }
      >
        {activeSession?.status === 'in_progress' && (
          <Alert
            message={`Progress: ${filledCount} / ${totalItems} produk telah dihitung.`}
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            description={<Progress percent={Math.round((filledCount / (totalItems || 1)) * 100)} size="small" />}
          />
        )}
        <Table
          size="small"
          dataSource={activeSession?.items || []}
          rowKey="id"
          pagination={{ pageSize: 15 }}
          columns={[
            {
              title: 'SKU',
              key: 'sku',
              width: 100,
              render: (_, record) => (
                <span style={{ color: record.product?.deleted_at ? '#faad14' : 'inherit' }}>
                  {record.product_sku || record.product?.sku || '-'}
                </span>
              )
            },
            {
              title: 'Nama Produk',
              key: 'name',
              render: (_, record) => {
                // Coba ambil nama varian dari beberapa sumber:
                // 1. product_name sudah mengandung "Produk — Varian" (opname baru)
                // 2. Fallback ke relasi variant (untuk opname lama sebelum fix)
                const rawName = record.product_name || record.product?.name || '-';
                const isDeleted = record.product?.deleted_at;

                // Pisahkan nama produk dan varian jika formatnya "Produk — Varian"
                const separator = ' \u2014 ';
                const hasSeparator = rawName.includes(separator);
                const productPart = hasSeparator ? rawName.split(separator)[0] : rawName;
                const variantPart = hasSeparator
                  ? rawName.split(separator).slice(1).join(separator)
                  : (record.variant
                      ? `${record.variant.name} ${record.variant.value}`.trim()
                      : null);

                return (
                  <div>
                    <span style={{ fontWeight: variantPart ? 500 : 'normal' }}>
                      {productPart}
                    </span>
                    {variantPart && (
                      <Tag
                        color="blue"
                        style={{ marginLeft: 6, fontSize: 11, fontWeight: 600 }}
                      >
                        {variantPart}
                      </Tag>
                    )}
                    {isDeleted && (
                      <Tag color="error" style={{ marginLeft: 4, fontSize: 10 }}>Dihapus</Tag>
                    )}
                  </div>
                );
              }
            },
            {
              title: 'Stok Sistem', dataIndex: 'system_quantity', key: 'sys',
              render: (v) => <Tag>{Number(v).toLocaleString('id-ID')}</Tag>
            },
            {
              title: 'Stok Fisik (Isi)',
              key: 'actual',
              render: (_, record) => (
                <InputNumber
                  min={0}
                  value={record.actual_quantity}
                  disabled={activeSession?.status !== 'in_progress'}
                  onChange={(v) => handleUpdateActual(record.id, v)}
                  style={{ width: 100 }}
                />
              )
            },
            {
              title: 'Selisih', key: 'diff',
              render: (_, record) => {
                if (record.actual_quantity === null || record.actual_quantity === undefined) return '-';
                const diff = Number(record.actual_quantity) - Number(record.system_quantity);
                return (
                  <Tag color={diff === 0 ? 'green' : diff > 0 ? 'blue' : 'red'}>
                    {diff > 0 ? '+' : ''}{diff}
                  </Tag>
                );
              }
            },
          ]}
        />
      </Modal>
    </Card>
  );
}
