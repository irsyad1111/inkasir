import React, { useState, useEffect, useCallback } from 'react';
import {
  Table, Card, Row, Col, Statistic, Select, DatePicker, Button,
  Tag, Space, Drawer, Descriptions, Divider, Progress, Empty,
  Skeleton, message, Badge, Tooltip
} from 'antd';
import {
  DollarOutlined, ClockCircleOutlined, CheckCircleOutlined,
  ExclamationCircleOutlined, ArrowUpOutlined, ArrowDownOutlined,
  ReloadOutlined, EyeOutlined, TeamOutlined, CreditCardOutlined,
  QrcodeOutlined, BankOutlined, TrophyOutlined, WarningOutlined
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Option } = Select;

const formatRp = (v) =>
  'Rp ' + Number(v || 0).toLocaleString('id-ID', { minimumFractionDigits: 0 });

const METHOD_CONFIG = {
  cash:         { label: 'Tunai',       color: '#22c55e', icon: <DollarOutlined /> },
  card:         { label: 'Kartu',       color: '#3b82f6', icon: <CreditCardOutlined /> },
  qris:         { label: 'QRIS',        color: '#8b5cf6', icon: <QrcodeOutlined /> },
  transfer:     { label: 'Transfer',    color: '#06b6d4', icon: <BankOutlined /> },
  member_point: { label: 'Poin Member', color: '#f59e0b', icon: <TrophyOutlined /> },
  voucher:      { label: 'Voucher',     color: '#ec4899', icon: <DollarOutlined /> },
  ppob:         { label: 'PPOB',        color: '#64748b', icon: <BankOutlined /> },
};

export default function CashReconciliation() {
  // List view
  const [sessions, setSessions]       = useState([]);
  const [loading, setLoading]         = useState(false);
  const [total, setTotal]             = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  // Filters
  const [branches, setBranches]         = useState([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom]         = useState('');
  const [dateTo, setDateTo]             = useState('');

  // Daily summary
  const [dailySummary, setDailySummary] = useState(null);
  const [summaryDate, setSummaryDate]   = useState(dayjs().format('YYYY-MM-DD'));
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Drawer detail
  const [drawerOpen, setDrawerOpen]   = useState(false);
  const [detail, setDetail]           = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // ─── Load branches ────────────────────────────────────────────────────────
  useEffect(() => {
    axios.get('/admin/branches/all').then(r => {
      setBranches(r.data?.data || r.data || []);
    }).catch(() => {});
  }, []);

  // ─── Load sessions list ────────────────────────────────────────────────────
  const fetchSessions = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/cash-reconciliation', {
        params: { page, per_page: 15, branch_id: branchFilter, status: statusFilter, date_from: dateFrom, date_to: dateTo }
      });
      setSessions(data.data || []);
      setTotal(data.total || 0);
      setCurrentPage(data.current_page || 1);
    } catch {
      message.error('Gagal mengambil data sesi kas.');
    } finally {
      setLoading(false);
    }
  }, [branchFilter, statusFilter, dateFrom, dateTo]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  // ─── Load daily summary ────────────────────────────────────────────────────
  const fetchDailySummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const { data } = await axios.get('/admin/cash-reconciliation/daily-summary', {
        params: { date: summaryDate }
      });
      setDailySummary(data);
    } catch {
      message.error('Gagal mengambil rekap harian.');
    } finally {
      setSummaryLoading(false);
    }
  }, [summaryDate]);

  useEffect(() => { fetchDailySummary(); }, [fetchDailySummary]);

  // ─── Load session detail ────────────────────────────────────────────────────
  const openDetail = async (id) => {
    setDrawerOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const { data } = await axios.get(`/admin/cash-reconciliation/${id}`);
      setDetail(data);
    } catch {
      message.error('Gagal mengambil detail sesi.');
    } finally {
      setDetailLoading(false);
    }
  };

  // ─── Session list columns ────────────────────────────────────────────────────
  const columns = [
    {
      title: 'Cabang / Outlet',
      key: 'branch',
      render: (_, r) => <strong style={{ color: '#1e293b' }}>{r.branch?.name ?? '-'}</strong>
    },
    {
      title: 'Kasir',
      key: 'user',
      render: (_, r) => <span style={{ color: '#475569' }}>{r.user?.name ?? '-'}</span>
    },
    {
      title: 'Dibuka',
      dataIndex: 'opened_at',
      render: (v) => v ? dayjs(v).format('DD MMM YYYY, HH:mm') : '-'
    },
    {
      title: 'Ditutup',
      dataIndex: 'closed_at',
      render: (v) => v ? dayjs(v).format('DD MMM YYYY, HH:mm') : <Tag color="orange">Masih Buka</Tag>
    },
    {
      title: 'Modal Awal',
      dataIndex: 'opening_cash',
      render: (v) => <span style={{ fontWeight: 600 }}>{formatRp(v)}</span>
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (s) => s === 'open'
        ? <Badge status="processing" text={<span style={{ color: '#f59e0b', fontWeight: 600 }}>BUKA</span>} />
        : <Badge status="success"   text={<span style={{ color: '#22c55e', fontWeight: 600 }}>TUTUP</span>} />
    },
    {
      title: 'Selisih',
      dataIndex: 'difference',
      render: (v, r) => {
        if (r.status === 'open') return <Tag>Belum Ditutup</Tag>;
        const diff = Number(v);
        if (diff === 0) return <Tag color="green">BALANCE ✓</Tag>;
        if (diff > 0)   return <Tag color="blue" icon={<ArrowUpOutlined />}>LEBIH {formatRp(Math.abs(diff))}</Tag>;
        return              <Tag color="red"  icon={<ArrowDownOutlined />}>KURANG {formatRp(Math.abs(diff))}</Tag>;
      }
    },
    {
      title: 'Detail',
      key: 'action',
      render: (_, r) => (
        <Button size="small" type="primary" ghost icon={<EyeOutlined />} onClick={() => openDetail(r.id)}>
          Rekonsiliasi
        </Button>
      )
    }
  ];

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ padding: 4 }}>
      {/* ─ Header ─ */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontWeight: 800, color: '#1e293b', fontSize: 22 }}>
          Rekap Kas Harian (End of Day)
        </h2>
        <p style={{ color: '#64748b', margin: 0 }}>
          Rekonsiliasi antara data transaksi digital dengan uang fisik di laci kasir.
        </p>
      </div>

      {/* ─ Daily Summary Cards ─ */}
      <Card
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontWeight: 700 }}>Rekap Harian per Cabang</span>
            <DatePicker
              defaultValue={dayjs()}
              format="DD MMM YYYY"
              onChange={(d) => setSummaryDate(d ? d.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'))}
              allowClear={false}
              size="small"
              style={{ borderRadius: 8 }}
            />
            <Button size="small" icon={<ReloadOutlined />} onClick={fetchDailySummary} loading={summaryLoading} />
          </div>
        }
        style={{ borderRadius: 16, marginBottom: 24, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}
        bordered={false}
      >
        {summaryLoading ? (
          <Skeleton active paragraph={{ rows: 2 }} />
        ) : dailySummary?.branches?.length === 0 ? (
          <Empty description="Tidak ada cabang yang ditemukan." />
        ) : (
          <Row gutter={16}>
            {(dailySummary?.branches || []).map((b) => (
              <Col key={b.branch.id} xs={24} sm={12} lg={8} xl={6} style={{ marginBottom: 16 }}>
                <Card
                  size="small"
                  style={{
                    borderRadius: 14,
                    border: '1px solid #e2e8f0',
                    background: b.has_open_session ? '#fffbeb' : '#f8fafc',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong style={{ color: '#1e293b', fontSize: 14 }}>{b.branch.name}</strong>
                    {b.has_open_session
                      ? <Badge status="processing" text={<span style={{ fontSize: 11, color: '#f59e0b' }}>Sesi Buka</span>} />
                      : <Badge status="success"    text={<span style={{ fontSize: 11, color: '#22c55e' }}>Tutup</span>} />
                    }
                  </div>
                  <Row gutter={8}>
                    <Col span={12}>
                      <div style={{ fontSize: 11, color: '#64748b' }}>Total Penjualan</div>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 13 }}>{formatRp(b.total_sales)}</div>
                    </Col>
                    <Col span={12}>
                      <div style={{ fontSize: 11, color: '#64748b' }}>Transaksi</div>
                      <div style={{ fontWeight: 700, color: '#4f46e5', fontSize: 13 }}>{b.transaction_count} txn</div>
                    </Col>
                    <Col span={12} style={{ marginTop: 6 }}>
                      <div style={{ fontSize: 11, color: '#64748b' }}>Tunai</div>
                      <div style={{ fontWeight: 600, color: '#22c55e', fontSize: 12 }}>{formatRp(b.total_cash)}</div>
                    </Col>
                    <Col span={12} style={{ marginTop: 6 }}>
                      <div style={{ fontSize: 11, color: '#64748b' }}>Non-Tunai</div>
                      <div style={{ fontWeight: 600, color: '#3b82f6', fontSize: 12 }}>{formatRp(b.total_non_cash)}</div>
                    </Col>
                  </Row>
                  {b.sessions.some(s => s.status === 'closed') && (
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #e2e8f0' }}>
                      <div style={{ fontSize: 11, color: '#64748b' }}>Selisih Akhir</div>
                      <div style={{
                        fontWeight: 700, fontSize: 13,
                        color: b.total_difference === 0 ? '#22c55e' : b.total_difference > 0 ? '#3b82f6' : '#ef4444'
                      }}>
                        {b.total_difference === 0 ? 'BALANCE ✓' :
                          (b.total_difference > 0 ? '▲ Lebih ' : '▼ Kurang ') + formatRp(Math.abs(b.total_difference))}
                      </div>
                    </div>
                  )}
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Card>

      {/* ─ Filter & Sessions Table ─ */}
      <Card
        style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}
        bordered={false}
        title={<span style={{ fontWeight: 700 }}>Riwayat Sesi Kasir</span>}
        extra={
          <Button icon={<ReloadOutlined />} onClick={() => fetchSessions()} loading={loading}>
            Refresh
          </Button>
        }
      >
        {/* Filters */}
        <Row gutter={12} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={8} md={6}>
            <Select
              placeholder="Semua Cabang"
              style={{ width: '100%' }}
              allowClear
              onChange={(v) => setBranchFilter(v ?? '')}
            >
              {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
            </Select>
          </Col>
          <Col xs={24} sm={6} md={5}>
            <Select
              placeholder="Semua Status"
              style={{ width: '100%' }}
              allowClear
              onChange={(v) => setStatusFilter(v ?? '')}
            >
              <Option value="open">Masih Buka</Option>
              <Option value="closed">Sudah Ditutup</Option>
            </Select>
          </Col>
          <Col xs={12} sm={5} md={5}>
            <DatePicker
              placeholder="Dari Tanggal"
              style={{ width: '100%' }}
              onChange={(d) => setDateFrom(d ? d.format('YYYY-MM-DD') : '')}
            />
          </Col>
          <Col xs={12} sm={5} md={5}>
            <DatePicker
              placeholder="Sampai Tanggal"
              style={{ width: '100%' }}
              onChange={(d) => setDateTo(d ? d.format('YYYY-MM-DD') : '')}
            />
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={sessions}
          rowKey="id"
          loading={loading}
          scroll={{ x: 900 }}
          pagination={{
            current: currentPage,
            total,
            pageSize: 15,
            onChange: fetchSessions,
            showTotal: (t) => `Total ${t} sesi`
          }}
        />
      </Card>

      {/* ─ Detail Drawer ─ */}
      <Drawer
        title={
          <div>
            <div style={{ fontWeight: 800, fontSize: 16 }}>Detail Rekonsiliasi Sesi</div>
            {detail && (
              <div style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                {detail.session?.branch?.name} — {detail.session?.user?.name}
              </div>
            )}
          </div>
        }
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={620}
        destroyOnClose
      >
        {detailLoading ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : detail ? (
          <DetailContent detail={detail} />
        ) : null}
      </Drawer>
    </div>
  );
}

function DetailContent({ detail }) {
  const { session, summary, payment_breakdown } = detail;
  const diff = summary.difference;
  const isClosed = session.status === 'closed';

  const diffColor = diff === 0 ? '#22c55e' : diff > 0 ? '#3b82f6' : '#ef4444';
  const diffLabel = diff === 0 ? 'BALANCE ✓'
    : diff > 0 ? `LEBIH Rp ${Math.abs(diff).toLocaleString('id-ID')}`
    : `KURANG Rp ${Math.abs(diff).toLocaleString('id-ID')}`;

  return (
    <div>
      {/* Session info */}
      <Descriptions column={2} size="small" bordered style={{ marginBottom: 20 }}>
        <Descriptions.Item label="Cabang">{session.branch?.name}</Descriptions.Item>
        <Descriptions.Item label="Kasir">{session.user?.name}</Descriptions.Item>
        <Descriptions.Item label="Dibuka">{dayjs(session.opened_at).format('DD MMM YYYY, HH:mm')}</Descriptions.Item>
        <Descriptions.Item label="Ditutup">
          {session.closed_at ? dayjs(session.closed_at).format('DD MMM YYYY, HH:mm') : <Tag color="orange">Masih Buka</Tag>}
        </Descriptions.Item>
        <Descriptions.Item label="Catatan Tutup" span={2}>{session.closing_notes || '-'}</Descriptions.Item>
      </Descriptions>

      {/* Cash flow summary */}
      <Card
        size="small"
        style={{ borderRadius: 12, marginBottom: 16, background: '#f8fafc', border: '1px solid #e2e8f0' }}
        title={<span style={{ fontWeight: 700 }}>Perhitungan Saldo Kas</span>}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <CashRow label="Modal Awal (Opening Cash)" value={summary.opening_cash} color="#475569" />
          <CashRow label="Total Penerimaan Tunai" value={summary.total_cash} color="#22c55e" prefix="+" />
          <CashRow label="Total Pengeluaran Kas" value={summary.total_cash_out} color="#ef4444" prefix="−" />
          <Divider style={{ margin: '6px 0' }} />
          <CashRow label="Saldo Ekspektasi Sistem" value={summary.expected_cash} color="#1e293b" bold />

          {isClosed && (
            <>
              <CashRow label="Uang Fisik Aktual (Dihitung)" value={summary.actual_cash} color="#4f46e5" bold />
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                background: diff === 0 ? '#f0fdf4' : diff > 0 ? '#eff6ff' : '#fef2f2',
                borderRadius: 10, padding: '10px 14px', marginTop: 4,
                border: `1px solid ${diffColor}30`
              }}>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>Selisih Akhir</span>
                <span style={{ fontWeight: 800, fontSize: 16, color: diffColor }}>{diffLabel}</span>
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Transaction summary */}
      <Row gutter={12} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 10, textAlign: 'center', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 11, color: '#64748b' }}>Total Transaksi</div>
            <div style={{ fontWeight: 800, fontSize: 18, color: '#4f46e5' }}>{summary.transaction_count}</div>
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 10, textAlign: 'center', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 11, color: '#64748b' }}>Total Penjualan</div>
            <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
              {formatRp(summary.total_sales)}
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card size="small" style={{ borderRadius: 10, textAlign: 'center', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: 11, color: '#64748b' }}>Total Diskon</div>
            <div style={{ fontWeight: 700, fontSize: 13, color: '#ef4444' }}>
              {formatRp(summary.total_discount)}
            </div>
          </Card>
        </Col>
      </Row>

      {/* Payment breakdown */}
      <Card
        size="small"
        style={{ borderRadius: 12, border: '1px solid #e2e8f0' }}
        title={<span style={{ fontWeight: 700 }}>Breakdown per Metode Pembayaran</span>}
      >
        {payment_breakdown.length === 0 ? (
          <Empty description="Tidak ada transaksi" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {payment_breakdown.map((p) => {
              const cfg = METHOD_CONFIG[p.method] ?? { label: p.method, color: '#64748b', icon: <DollarOutlined /> };
              const pct = summary.total_sales > 0 ? (p.total / summary.total_sales) * 100 : 0;
              return (
                <div key={p.method}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Space>
                      <span style={{ color: cfg.color }}>{cfg.icon}</span>
                      <span style={{ fontWeight: 600, color: '#1e293b' }}>{cfg.label}</span>
                      <Tag style={{ borderRadius: 6, fontSize: 11 }}>{p.count} transaksi</Tag>
                    </Space>
                    <span style={{ fontWeight: 700, color: cfg.color }}>{formatRp(p.total)}</span>
                  </div>
                  <Progress
                    percent={Math.round(pct)}
                    strokeColor={cfg.color}
                    showInfo={false}
                    size="small"
                    style={{ margin: 0 }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

function CashRow({ label, value, color, prefix = '', bold = false }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ fontSize: 13, color: '#64748b' }}>{label}</span>
      <span style={{ fontWeight: bold ? 700 : 500, color, fontSize: bold ? 14 : 13 }}>
        {prefix} {formatRp(value)}
      </span>
    </div>
  );
}
