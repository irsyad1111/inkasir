import React, { useState, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  DatePicker,
  Select,
  Button,
  Modal,
  Space,
  Tag,
  Typography,
  theme,
  Empty,
  Spin,
  message,
  Descriptions,
  Divider,
} from 'antd';
import {
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  DesktopOutlined,
  CalendarOutlined,
  EyeOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

export default function OfflineSyncReport() {
  const { token } = theme.useToken();
  const [loading, setLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });

  // Filters
  const [branchId, setBranchId] = useState(undefined);
  const [status, setStatus] = useState(undefined);
  const [dateRange, setDateRange] = useState([dayjs().subtract(30, 'day'), dayjs()]);

  // Modal details
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);

  // Statistics
  const [stats, setStats] = useState({
    totalSynced: 0,
    totalFailed: 0,
    activeDevices: 0,
  });

  // Fetch branches for filter options
  const fetchBranches = async () => {
    try {
      const res = await axios.get('/admin/branches', { params: { per_page: 1000 } });
      setBranches(res.data.data || []);
    } catch (err) {
      console.error('Gagal mengambil data cabang:', err);
    }
  };

  // Fetch report data
  const fetchReportData = async (page = 1) => {
    setLoading(true);
    try {
      const params = {
        branch_id: branchId,
        status: status,
        start_date: dateRange ? dateRange[0].format('YYYY-MM-DDT00:00:00') : undefined,
        end_date: dateRange ? dateRange[1].format('YYYY-MM-DDT23:59:59') : undefined,
        page,
        per_page: pagination.pageSize,
      };

      const res = await axios.get('/admin/reports/offline-sync', { params });
      setHistory(res.data.data || []);
      setPagination({
        current: res.data.current_page,
        pageSize: res.data.per_page,
        total: res.data.total,
      });

      // Calculate simple dashboard metrics based on paginated/fetched results
      // (Since we have the query params, we fetch again or calculate from current filters)
      const allRes = await axios.get('/admin/reports/offline-sync', {
        params: { ...params, per_page: 1000 },
      });
      const allRecords = allRes.data.data || [];

      const synced = allRecords.filter(r => r.status === 'synced').length;
      const failed = allRecords.filter(r => r.status === 'failed').length;
      const uniqueDevices = new Set(allRecords.map(r => r.device_id)).size;

      setStats({
        totalSynced: synced,
        totalFailed: failed,
        activeDevices: uniqueDevices,
      });
    } catch (err) {
      message.error('Gagal memuat data riwayat sinkronisasi offline');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
    fetchReportData(1);
  }, []);

  // Refetch when filters change
  useEffect(() => {
    fetchReportData(1);
  }, [branchId, status, dateRange]);

  const handleTableChange = (pag) => {
    fetchReportData(pag.current);
  };

  const handleResetFilters = () => {
    setBranchId(undefined);
    setStatus(undefined);
    setDateRange([dayjs().subtract(30, 'day'), dayjs()]);
  };

  // Helper currency formatter
  const formatIDR = (val) => {
    const num = Number(val) || 0;
    return 'Rp ' + num.toLocaleString('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  };

  // Parse payload safely
  const parsePayload = (rawPayload) => {
    if (!rawPayload) return {};
    try {
      return typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
    } catch {
      return {};
    }
  };

  // Columns for the log table
  const columns = [
    {
      title: 'Waktu Upload',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (text) => (
        <span style={{ fontWeight: 500 }}>
          {dayjs(text).format('DD MMM YYYY, HH:mm:ss')}
        </span>
      ),
    },
    {
      title: 'Toko / Cabang',
      dataIndex: 'branch_name',
      key: 'branch_name',
      render: (text) => text || <Tag color="default">Utama / Pusat</Tag>,
    },
    {
      title: 'ID Transaksi Lokal',
      dataIndex: 'local_id',
      key: 'local_id',
      render: (text) => <Text code>{text}</Text>,
    },
    {
      title: 'Device ID',
      dataIndex: 'device_id',
      key: 'device_id',
      render: (text) => (
        <span>
          <DesktopOutlined style={{ marginRight: 6, color: token.colorTextDescription }} />
          {text}
        </span>
      ),
    },
    {
      title: 'Status Sinkronisasi',
      dataIndex: 'status',
      key: 'status',
      render: (val, record) => {
        if (val === 'synced') {
          return (
            <Tag color="success" icon={<CheckCircleOutlined />}>
              Synced (Berhasil)
            </Tag>
          );
        } else if (val === 'failed') {
          return (
            <Tag color="error" icon={<CloseCircleOutlined />}>
              Gagal
            </Tag>
          );
        } else {
          return (
            <Tag color="warning" icon={<ExclamationCircleOutlined />}>
              Duplikat
            </Tag>
          );
        }
      },
    },
    {
      title: 'Aksi',
      key: 'action',
      align: 'center',
      render: (_, record) => (
        <Button
          type="primary"
          ghost
          icon={<EyeOutlined />}
          size="small"
          onClick={() => {
            setSelectedRecord(record);
            setDetailModalVisible(true);
          }}
        >
          Detail Payload
        </Button>
      ),
    },
  ];

  const payloadData = selectedRecord ? parsePayload(selectedRecord.payload) : {};

  return (
    <div style={{ padding: '0px' }}>
      {/* Header section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Riwayat Sinkronisasi Offline</Title>
          <Paragraph type="secondary" style={{ margin: '4px 0 0 0' }}>
            Pantau log sinkronisasi transaksi offline dari aplikasi kasir mobile ke cloud server (tanggal, waktu, status, dan data transaksi).
          </Paragraph>
        </div>
        <Button
          type="default"
          icon={<ReloadOutlined />}
          onClick={() => fetchReportData(pagination.current)}
          style={{ borderRadius: 8, height: 40, fontWeight: 600 }}
        >
          Segarkan Data
        </Button>
      </div>

      {/* KPI Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card
            bordered={false}
            style={{
              borderRadius: 16,
              boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
              background: 'linear-gradient(135deg, #f6ffed 0%, #d9f7be 100%)',
            }}
          >
            <Statistic
              title={<span style={{ color: '#389e0d', fontWeight: 600 }}>Berhasil Disinkronisasi</span>}
              value={stats.totalSynced}
              valueStyle={{ color: '#237804', fontWeight: 800 }}
              prefix={<CheckCircleOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card
            bordered={false}
            style={{
              borderRadius: 16,
              boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
              background: 'linear-gradient(135deg, #fff1f0 0%, #ffccc7 100%)',
            }}
          >
            <Statistic
              title={<span style={{ color: '#cf1322', fontWeight: 600 }}>Gagal Sinkronisasi</span>}
              value={stats.totalFailed}
              valueStyle={{ color: '#a8071a', fontWeight: 800 }}
              prefix={<CloseCircleOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card
            bordered={false}
            style={{
              borderRadius: 16,
              boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
              background: 'linear-gradient(135deg, #e6f7ff 0%, #bae7ff 100%)',
            }}
          >
            <Statistic
              title={<span style={{ color: '#096dd9', fontWeight: 600 }}>Perangkat Terdaftar</span>}
              value={stats.activeDevices}
              valueStyle={{ color: '#0050b3', fontWeight: 800 }}
              prefix={<DesktopOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Section */}
      <Card
        style={{
          borderRadius: 16,
          boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
          marginBottom: 24,
          border: '1px solid #f0f0f0',
        }}
      >
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={6}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#4d4d4d' }}>Toko / Cabang</label>
            <Select
              placeholder="Semua Toko"
              value={branchId}
              onChange={setBranchId}
              allowClear
              style={{ width: '100%' }}
            >
              {branches.map(b => (
                <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={6}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#4d4d4d' }}>Status</label>
            <Select
              placeholder="Semua Status"
              value={status}
              onChange={setStatus}
              allowClear
              style={{ width: '100%' }}
            >
              <Select.Option value="synced">Synced (Berhasil)</Select.Option>
              <Select.Option value="failed">Gagal</Select.Option>
            </Select>
          </Col>
          <Col xs={24} sm={8}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, color: '#4d4d4d' }}>Periode Unggah</label>
            <RangePicker
              value={dateRange}
              onChange={setDateRange}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} sm={4}>
            <label style={{ display: 'block', marginBottom: 6, opacity: 0 }}>Aksi</label>
            <Button block type="default" onClick={handleResetFilters}>
              Reset Filter
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Data Table */}
      <Card
        style={{
          borderRadius: 16,
          boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
          border: '1px solid #f0f0f0',
        }}
      >
        <Table
          columns={columns}
          dataSource={history}
          rowKey="id"
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: false,
          }}
          loading={loading}
          onChange={handleTableChange}
          locale={{
            emptyText: <Empty description="Belum ada riwayat sinkronisasi offline untuk filter ini." />,
          }}
        />
      </Card>

      {/* Detail Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SyncOutlined spin={selectedRecord?.status === 'processing'} style={{ color: token.colorPrimary }} />
            <span>Detail Sinkronisasi Transaksi</span>
          </div>
        }
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setDetailModalVisible(false)}>
            Tutup
          </Button>,
        ]}
        width={700}
        destroyOnClose
      >
        {selectedRecord && (
          <div style={{ marginTop: 16 }}>
            <Descriptions title="Informasi Sinkronisasi" bordered column={2} size="small">
              <Descriptions.Item label="Device ID" span={2}>
                {selectedRecord.device_id}
              </Descriptions.Item>
              <Descriptions.Item label="ID Transaksi Lokal">
                {selectedRecord.local_id}
              </Descriptions.Item>
              <Descriptions.Item label="Waktu Unggah">
                {dayjs(selectedRecord.created_at).format('DD MMM YYYY, HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                {selectedRecord.status === 'synced' ? (
                  <Tag color="success">Synced (Berhasil)</Tag>
                ) : selectedRecord.status === 'failed' ? (
                  <Tag color="error">Gagal</Tag>
                ) : (
                  <Tag color="warning">Duplikat</Tag>
                )}
              </Descriptions.Item>
              {selectedRecord.status === 'failed' && (
                <Descriptions.Item label="Pesan Error" span={2} labelStyle={{ color: 'red' }}>
                  <span style={{ color: 'red', fontWeight: 600 }}>{selectedRecord.error_message}</span>
                </Descriptions.Item>
              )}
            </Descriptions>

            <Divider style={{ margin: '16px 0' }} />

            <Title level={5}>Rincian Transaksi Terunggah</Title>
            {Object.keys(payloadData).length > 0 ? (
              <div style={{ background: '#f8fafc', padding: 16, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                <Descriptions column={2} size="small">
                  <Descriptions.Item label="Subtotal">
                    {formatIDR(payloadData.subtotal)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Diskon">
                    {formatIDR(payloadData.discount_amount)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Pajak">
                    {formatIDR(payloadData.tax_amount)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Total Pembayaran">
                    <Text strong style={{ color: token.colorPrimary }}>
                      {formatIDR(payloadData.total)}
                    </Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Tipe Orde" span={2}>
                    <Tag>{payloadData.order_type || 'Takeaway'}</Tag>
                  </Descriptions.Item>
                  {payloadData.notes && (
                    <Descriptions.Item label="Catatan" span={2}>
                      {payloadData.notes}
                    </Descriptions.Item>
                  )}
                </Descriptions>

                <Divider style={{ margin: '12px 0' }} />

                <Text strong style={{ display: 'block', marginBottom: 8 }}>Item Pembelian:</Text>
                {payloadData.items && payloadData.items.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {payloadData.items.map((item, index) => (
                      <div
                        key={index}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          background: '#ffffff',
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid #f0f0f0',
                        }}
                      >
                        <div>
                          <Text strong>{item.product_name || item.name}</Text>
                          <br />
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {Number(item.quantity)} x {formatIDR(item.unit_price || item.price)}
                          </Text>
                        </div>
                        <Text strong style={{ alignSelf: 'center' }}>
                          {formatIDR(item.total || (Number(item.quantity) * Number(item.unit_price || item.price)))}
                        </Text>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Text type="secondary">Tidak ada rincian item.</Text>
                )}

                <Divider style={{ margin: '12px 0' }} />

                <Text strong style={{ display: 'block', marginBottom: 8 }}>Metode Pembayaran:</Text>
                {payloadData.payments && payloadData.payments.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {payloadData.payments.map((p, index) => (
                      <div
                        key={index}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          background: '#ffffff',
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid #f0f0f0',
                        }}
                      >
                        <Tag color="blue">{p.method?.toUpperCase() || 'TUNAI'}</Tag>
                        <Text strong>{formatIDR(p.amount)}</Text>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      background: '#ffffff',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #f0f0f0',
                    }}
                  >
                    <Tag color="green">TUNAI</Tag>
                    <Text strong>{formatIDR(payloadData.total)}</Text>
                  </div>
                )}
              </div>
            ) : (
              <Empty description="Detail payload tidak valid atau kosong." />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
