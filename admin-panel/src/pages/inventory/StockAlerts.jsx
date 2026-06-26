import React, { useState, useEffect } from 'react';
import {
  Card, Row, Col, Table, Tag, Space, Select, Tabs, Statistic,
  Typography, Badge, Alert, Button, Spin, Popconfirm, message
} from 'antd';
import {
  WarningOutlined, ClockCircleOutlined, ThunderboltOutlined,
  SyncOutlined, FallOutlined, DeleteOutlined, ClearOutlined
} from '@ant-design/icons';
import axios from 'axios';

const { Text } = Typography;
const { TabPane } = Tabs;

export default function StockAlerts() {
  const [reorder, setReorder] = useState([]);
  const [expiring, setExpiring] = useState([]);
  const [moving, setMoving] = useState({ fast_moving: [], slow_moving: [], medium_moving: [] });
  const [orphaned, setOrphaned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orphanedLoading, setOrphanedLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(undefined);

  const fetchAll = async (branchId = selectedBranch) => {
    setLoading(true);
    const params = branchId ? { branch_id: branchId } : {};
    
    // 1. Fetch suggestions
    try {
      const res = await axios.get('/admin/inventory/reorder-suggestions', { params });
      setReorder(res.data || []);
    } catch (err) {
      console.error('Failed fetching reorder suggestions:', err);
      message.error('Gagal memuat saran reorder stok');
    }

    // 2. Fetch expiring items
    try {
      const res = await axios.get('/admin/inventory/expiring-items', { params: { ...params, days: 90 } });
      setExpiring(res.data || []);
    } catch (err) {
      console.error('Failed fetching expiring items:', err);
      message.error('Gagal memuat pelacakan expired stok');
    }

    // 3. Fetch moving analysis
    try {
      const res = await axios.get('/admin/inventory/moving-analysis', { params });
      setMoving(res.data || { fast_moving: [], slow_moving: [], medium_moving: [] });
    } catch (err) {
      console.error('Failed fetching moving analysis:', err);
      message.error('Gagal memuat analisis fast/slow moving');
    }

    setLoading(false);
  };

  const fetchOrphaned = async (branchId = selectedBranch) => {
    setOrphanedLoading(true);
    try {
      const params = branchId ? { branch_id: branchId } : {};
      const { data } = await axios.get('/admin/inventory/orphaned-stocks', { params });
      setOrphaned(data);
    } catch { message.error('Gagal memuat stok orphan'); }
    finally { setOrphanedLoading(false); }
  };

  useEffect(() => {
    axios.get('/admin/branches/all').then(r => setBranches(r.data));
    fetchAll();
    fetchOrphaned();
  }, []);

  const handleDeleteOne = async (stockId) => {
    try {
      await axios.delete('/admin/inventory/orphaned-stocks', { params: { stock_id: stockId } });
      message.success('Stok berhasil dihapus.');
      fetchOrphaned();
    } catch { message.error('Gagal menghapus stok.'); }
  };

  const handleDeleteAll = async () => {
    try {
      const params = selectedBranch ? { branch_id: selectedBranch } : {};
      const { data } = await axios.delete('/admin/inventory/orphaned-stocks', { params });
      message.success(data.message);
      fetchOrphaned();
    } catch { message.error('Gagal membersihkan stok.'); }
  };

  const expiredNow = expiring.filter(i => i.is_expired);
  const expiringCritical = expiring.filter(i => !i.is_expired && i.days_left <= 30);

  return (
    <Card bordered={false} title={<Space><WarningOutlined style={{ color: '#fa8c16' }} /> Peringatan & Analisis Inventori</Space>}>
      <div className="page-toolbar">
        <Select style={{ width: 220 }} placeholder="Semua Outlet" allowClear value={selectedBranch}
          onChange={(v) => { setSelectedBranch(v); fetchAll(v); fetchOrphaned(v); }}>
          {branches.map(b => <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>)}
        </Select>
        <Button icon={<SyncOutlined />} onClick={() => { fetchAll(); fetchOrphaned(); }}>Refresh</Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}>
          <Card style={{ borderLeft: '4px solid #ff4d4f', background: '#fff2f0' }}>
            <Statistic title="Perlu Reorder Segera" value={reorder.length} prefix={<WarningOutlined />} valueStyle={{ color: '#ff4d4f' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderLeft: '4px solid #ff4d4f', background: '#fff2f0' }}>
            <Statistic title="Sudah Kedaluwarsa" value={expiredNow.length} prefix={<ClockCircleOutlined />} valueStyle={{ color: '#ff4d4f' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderLeft: '4px solid #fa8c16', background: '#fff7e6' }}>
            <Statistic title="Hampir Expired (≤30 hr)" value={expiringCritical.length} prefix={<ClockCircleOutlined />} valueStyle={{ color: '#fa8c16' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderLeft: '4px solid #722ed1', background: '#f9f0ff' }}>
            <Statistic title="Stok Produk Terhapus" value={orphaned.length} prefix={<DeleteOutlined />} valueStyle={{ color: '#722ed1' }} />
          </Card>
        </Col>
      </Row>

      <Spin spinning={loading}>
        <Tabs defaultActiveKey="reorder">
          <TabPane tab={<Badge count={reorder.length} offset={[8, 0]}><span>🔴 Reorder Suggestions</span></Badge>} key="reorder">
            {reorder.length === 0
              ? <Alert type="success" message="Semua stok produk masih aman di atas batas minimum." showIcon />
              : <div className="table-scroll-x">
                  <Table size="small" dataSource={reorder} rowKey={(r) => `${r.product?.id}-${r.branch?.id}`}
                    scroll={{ x: 500 }}
                    columns={[
                      { title: 'Produk', dataIndex: ['product', 'name'], key: 'name' },
                      { title: 'SKU', dataIndex: ['product', 'sku'], key: 'sku' },
                      { title: 'Outlet', dataIndex: ['branch', 'name'], key: 'branch' },
                      { title: 'Stok Saat Ini', dataIndex: 'quantity', key: 'qty', render: (v) => <Tag color="red">{v}</Tag> },
                      { title: 'Min. Stok', dataIndex: 'min_stock', key: 'min' },
                      { title: 'Perlu Tambah', dataIndex: 'deficit', key: 'deficit', render: (v) => <Tag color="orange">+{v}</Tag> },
                    ]} />
                </div>
            }
          </TabPane>

          <TabPane tab={<Badge count={expiredNow.length + expiringCritical.length} offset={[8, 0]}><span>⏱ Expiry Tracking</span></Badge>} key="expiry">
            {expiredNow.length > 0 && (
              <Alert type="error" message={`${expiredNow.length} produk sudah KEDALUWARSA! Segera tarik dari rak.`} showIcon style={{ marginBottom: 12 }} />
            )}
            <Table size="small" dataSource={expiring} rowKey="batch_number"
              columns={[
                { title: 'Produk', dataIndex: ['product', 'name'], key: 'name' },
                { title: 'No. Batch', dataIndex: 'batch_number', key: 'batch', render: (v) => <Text code>{v}</Text> },
                { title: 'Outlet', dataIndex: ['branch', 'name'], key: 'branch' },
                { title: 'Stok Batch', dataIndex: 'current_quantity', key: 'qty' },
                { title: 'Tgl Expired', dataIndex: 'expired_at', key: 'exp', render: (v) => <Tag>{v}</Tag> },
                { title: 'Sisa Hari', dataIndex: 'days_left', key: 'days',
                  render: (v, r) => r.is_expired ? <Tag color="red">EXPIRED</Tag> : <Tag color={v <= 30 ? 'orange' : 'default'}>{v} hari</Tag> },
              ]} />
          </TabPane>

          <TabPane tab="📊 Fast / Slow Moving" key="moving">
            <Row gutter={16}>
              <Col span={12}>
                <Card title={<Space><ThunderboltOutlined style={{ color: '#52c41a' }} /><span>Fast Moving (≥30 terjual/30 hr)</span></Space>} size="small">
                  <Table size="small" dataSource={moving.fast_moving} rowKey={(r) => r.product_id} pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Produk', dataIndex: ['product', 'name'], key: 'n', ellipsis: true },
                      { title: 'Terjual', dataIndex: 'total_sold', key: 's', render: (v) => <Tag color="green">{Number(v).toLocaleString()}</Tag> },
                    ]} />
                </Card>
              </Col>
              <Col span={12}>
                <Card title={<Space><FallOutlined style={{ color: '#ff4d4f' }} /><span>Slow Moving (&lt;5 terjual/30 hr)</span></Space>} size="small">
                  <Table size="small" dataSource={moving.slow_moving} rowKey={(r) => r.product_id} pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Produk', dataIndex: ['product', 'name'], key: 'n', ellipsis: true },
                      { title: 'Terjual', dataIndex: 'total_sold', key: 's', render: (v) => <Tag color="red">{Number(v).toLocaleString()}</Tag> },
                    ]} />
                </Card>
              </Col>
            </Row>
          </TabPane>

          {/* Tab: Stok Produk yang Sudah Dihapus */}
          <TabPane
            tab={<Badge count={orphaned.length} offset={[8, 0]} color="purple"><span>🗑️ Stok Produk Terhapus</span></Badge>}
            key="orphaned"
          >
            <Spin spinning={orphanedLoading}>
              {orphaned.length === 0 ? (
                <Alert type="success" message="Tidak ada stok yang terhubung ke produk yang sudah dihapus." showIcon />
              ) : (
                <>
                  <div className="page-toolbar">
                    <Alert
                      type="warning" showIcon style={{ flex: 1, marginRight: 12 }}
                      message={`Ditemukan ${orphaned.length} record stok milik produk yang sudah dihapus. Hapus satu per satu atau sekaligus.`}
                    />
                    <Popconfirm
                      title="Hapus Semua Stok Orphan?"
                      description={`${orphaned.length} record stok akan dihapus permanen.`}
                      onConfirm={handleDeleteAll}
                      okText="Ya, Hapus Semua" okType="danger" cancelText="Batal"
                    >
                      <Button danger icon={<ClearOutlined />}>Hapus Semua</Button>
                    </Popconfirm>
                  </div>
                  <Table
                    size="small" dataSource={orphaned} rowKey="id"
                    columns={[
                      { title: 'Nama Produk (Dihapus)', dataIndex: 'product_name', key: 'name', render: (v) => <Text type="secondary">{v}</Text> },
                      { title: 'SKU', dataIndex: 'product_sku', key: 'sku' },
                      { title: 'Outlet', dataIndex: ['branch', 'name'], key: 'branch' },
                      { title: 'Sisa Stok', dataIndex: 'quantity', key: 'qty', render: (v) => <Tag color="purple">{v}</Tag> },
                      { title: 'Produk Dihapus Pada', dataIndex: 'deleted_at', key: 'del',
                        render: (v) => <Text type="secondary" style={{ fontSize: 12 }}>{v}</Text> },
                      {
                        title: 'Aksi', key: 'action',
                        render: (_, record) => (
                          <Popconfirm title="Hapus stok ini?" onConfirm={() => handleDeleteOne(record.id)}
                            okText="Hapus" okType="danger" cancelText="Batal">
                            <Button size="small" danger icon={<DeleteOutlined />}>Hapus</Button>
                          </Popconfirm>
                        )
                      },
                    ]}
                  />
                </>
              )}
            </Spin>
          </TabPane>
        </Tabs>
      </Spin>
    </Card>
  );
}
