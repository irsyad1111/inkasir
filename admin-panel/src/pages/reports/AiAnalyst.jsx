import React, { useState, useEffect } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Statistic, 
  Spin, 
  Empty, 
  Select, 
  DatePicker, 
  Button, 
  Tag, 
  Typography, 
  Tabs, 
  List, 
  Progress, 
  Tooltip, 
  Table, 
  Space,
  Badge
} from 'antd';
import {
  BulbOutlined,
  ThunderboltOutlined,
  SearchOutlined,
  SyncOutlined,
  CalendarOutlined,
  ShopOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  ShoppingOutlined,
  InboxOutlined,
  TeamOutlined,
  WarningOutlined,
  ClockCircleOutlined,
  UserOutlined,
  ContainerOutlined,
  InfoCircleOutlined,
  HeartOutlined,
  GiftOutlined
} from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

export default function AiAnalyst() {
  const [dateRange, setDateRange] = useState([dayjs().subtract(30, 'day'), dayjs()]);
  const [branchId, setBranchId] = useState(undefined);
  const [branches, setBranches] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [aiData, setAiData] = useState(null);

  useEffect(() => {
    fetchBranches();
    fetchAiReport();
  }, []);

  const fetchBranches = async () => {
    try {
      const res = await axios.get('/admin/branches', { params: { per_page: 1000 } });
      if (res.data?.data) {
        setBranches(res.data.data);
      }
    } catch (e) {
      console.error('Gagal mengambil daftar cabang:', e);
    }
  };

  const fetchAiReport = async () => {
    setLoading(true);
    try {
      const params = {
        start_date: dateRange[0].format('YYYY-MM-DD'),
        end_date: dateRange[1].format('YYYY-MM-DD'),
        branch_id: branchId
      };
      const res = await axios.get('/admin/reports/transactions/ai-analysis', { params });
      if (res.data?.status === 'success') {
        setAiData(res.data.data);
      }
    } catch (e) {
      console.error('Gagal memuat analisis AI:', e);
    } finally {
      setLoading(false);
    }
  };

  const formatIDR = (num) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num || 0);
  };

  // Helper component to render insights/recommendations cards
  const NarrativeList = ({ items, type }) => {
    const isRec = type === 'recommendation';
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {items && items.length > 0 ? (
          items.map((item, idx) => (
            <div 
              key={idx} 
              style={{ 
                padding: '14px 18px', 
                borderRadius: 10, 
                backgroundColor: isRec ? '#f6ffed' : '#f0f5ff', 
                borderLeft: `5px solid ${isRec ? '#52c41a' : '#2f54eb'}`,
                fontSize: 13,
                color: isRec ? '#1b431c' : '#1d39c4',
                boxShadow: '0 2px 8px rgba(0,0,0,0.01)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10
              }}
            >
              {isRec ? (
                <CheckCircleOutlined style={{ color: '#52c41a', marginTop: 3, fontSize: 15 }} />
              ) : (
                <BulbOutlined style={{ color: '#2f54eb', marginTop: 3, fontSize: 15 }} />
              )}
              <span dangerouslySetInnerHTML={{ __html: item.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
            </div>
          ))
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada rekomendasi khusus untuk saat ini." />
        )}
      </div>
    );
  };

  return (
    <div style={{ padding: '4px' }}>
      
      {/* FILTER CONTROL BAR */}
      <Card bordered={false} style={{ borderRadius: 16, marginBottom: 24, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={12} lg={8}>
            <Space direction="vertical" style={{ width: '100%' }} size={4}>
              <Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}><CalendarOutlined /> Rentang Waktu Analisis</Text>
              <RangePicker
                value={dateRange}
                onChange={(dates) => setDateRange(dates)}
                style={{ width: '100%', height: 42, borderRadius: 8 }}
                allowClear={false}
              />
            </Space>
          </Col>
          <Col xs={24} md={12} lg={8}>
            <Space direction="vertical" style={{ width: '100%' }} size={4}>
              <Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}><ShopOutlined /> Cabang / Outlet</Text>
              <Select
                placeholder="Semua Cabang"
                allowClear
                value={branchId}
                onChange={(val) => setBranchId(val)}
                style={{ width: '100%' }}
                size="large"
              >
                {branches.map(b => (
                  <Select.Option key={b.id} value={b.id}>{b.name}</Select.Option>
                ))}
              </Select>
            </Space>
          </Col>
          <Col xs={24} lg={8} style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingTop: 20 }}>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={fetchAiReport}
              loading={loading}
              style={{ width: '100%', height: 42, borderRadius: 8, fontWeight: 700, background: '#722ed1', borderColor: '#722ed1' }}
            >
              Proses Analisis AI
            </Button>
          </Col>
        </Row>
      </Card>

      {loading ? (
        <Card bordered={false} style={{ borderRadius: 16, textAlign: 'center', padding: '100px 0', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
          <Spin size="large" style={{ color: '#722ed1' }} />
          <div style={{ marginTop: 24, color: '#722ed1', fontWeight: 800, fontSize: 18 }}>
            Menganalisis Performa Toko & Database Finansial...
          </div>
          <Text type="secondary">InKasir AI engine memproses analitik lokal secara aman.</Text>
        </Card>
      ) : aiData ? (
        <>
          {/* AI HERO CARD GRADIENT */}
          <Card 
            bordered={false} 
            style={{ 
              borderRadius: 20, 
              background: 'linear-gradient(135deg, #722ed1 0%, #3f1a84 100%)', 
              boxShadow: '0 10px 32px rgba(114, 46, 209, 0.18)',
              marginBottom: 24
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <Space style={{ marginBottom: 8 }}>
                  <Tag color="#fff" style={{ border: 'none', color: '#722ed1', fontWeight: 900, borderRadius: 6 }}>
                    <ThunderboltOutlined /> LOCAL AI CHIP ACTIVE
                  </Tag>
                  <span style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: 600 }}>100% Offline-Ready & Secure</span>
                </Space>
                <Title level={2} style={{ color: '#fff', margin: 0, fontWeight: 900, letterSpacing: -0.5 }}>InKasir Smart AI Analyst</Title>
                <Paragraph style={{ color: 'rgba(255,255,255,0.8)', margin: '6px 0 0 0', fontSize: 13 }}>
                  Menganalisis performa multi-dimensi dari penjualan, stok, pelanggan, HR, hingga vendor. Terakhir diperbarui: {dayjs(aiData.generated_at).format('DD MMMM YYYY, HH:mm')} WIB
                </Paragraph>
              </div>
              <Button 
                type="default" 
                icon={<SyncOutlined spin={loading} />}
                onClick={fetchAiReport}
                style={{ 
                  borderRadius: 10, 
                  height: 44, 
                  fontWeight: 700, 
                  color: '#fff', 
                  background: 'rgba(255,255,255,0.15)', 
                  borderColor: 'rgba(255,255,255,0.25)'
                }}
              >
                Minta Analisis Ulang
              </Button>
            </div>
          </Card>

          {/* MAIN TABBED MULTI-DOMAIN ANALYTICS */}
          <Tabs 
            type="card"
            defaultActiveKey="overview"
            className="ai-custom-tabs"
            style={{ marginBottom: 24 }}
            items={[
              {
                key: 'overview',
                label: <span><BulbOutlined /> Ringkasan Eksekutif</span>,
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={16}>
                      <Card 
                        title={<span style={{ fontWeight: 800 }}><InfoCircleOutlined style={{ color: '#722ed1' }} /> Tinjauan Utama Bisnis</span>} 
                        bordered={false} 
                        style={{ borderRadius: 16, height: '100%', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}
                      >
                        <Paragraph style={{ fontSize: 16, lineHeight: '28px', color: '#334155', textAlign: 'justify', margin: 0 }}>
                          {aiData.ai_executive_summary}
                        </Paragraph>
                      </Card>
                    </Col>
                    <Col xs={24} lg={8}>
                      <Card 
                        title={<span style={{ fontWeight: 800 }}><ThunderboltOutlined style={{ color: '#faad14' }} /> Ringkasan Metrik</span>} 
                        bordered={false} 
                        style={{ borderRadius: 16, height: '100%', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}
                      >
                        <Row gutter={[16, 24]}>
                          <Col span={12}>
                            <Statistic title="Omset Terhitung" value={formatIDR(aiData.sales.metrics.total_revenue)} valueStyle={{ color: '#2f54eb', fontWeight: 800, fontSize: 16 }} />
                          </Col>
                          <Col span={12}>
                            <Statistic title="Laba Kotor" value={formatIDR(aiData.sales.metrics.total_profit)} valueStyle={{ color: '#52c41a', fontWeight: 800, fontSize: 16 }} />
                          </Col>
                          <Col span={12}>
                            <Statistic title="Rasio Margin" value={`${aiData.sales.metrics.margin_percent.toFixed(1)}%`} valueStyle={{ color: '#fa8c16', fontWeight: 800, fontSize: 16 }} />
                          </Col>
                          <Col span={12}>
                            <Statistic title="Transaksi" value={aiData.sales.metrics.transaction_count} valueStyle={{ color: '#722ed1', fontWeight: 800, fontSize: 16 }} />
                          </Col>
                          <Col span={24} style={{ borderTop: '1px solid #f0f0f0', paddingTop: 16 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                              <Text type="secondary">Hari Puncak:</Text>
                              <Text strong>{aiData.sales.metrics.peak_day}</Text>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                              <Text type="secondary">Jam Puncak:</Text>
                              <Text strong>{aiData.sales.metrics.peak_hour}</Text>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Text type="secondary">Kanal Bayar Utama:</Text>
                              <Text strong>{aiData.sales.metrics.preferred_payment}</Text>
                            </div>
                          </Col>
                        </Row>
                      </Card>
                    </Col>
                  </Row>
                )
              },
              {
                key: 'sales',
                label: <span><DollarOutlined /> Penjualan & Tren</span>,
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Temuan Tren & Metode Pembayaran</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <div style={{ marginBottom: 20 }}>
                          <Text type="secondary">Rata-rata Nilai Belanja (AOV):</Text>
                          <Title level={4} style={{ margin: '4px 0 0 0', fontWeight: 800, color: '#2f54eb' }}>
                            {formatIDR(aiData.sales.metrics.average_order_value)} <span style={{ fontSize: 11, fontWeight: 'normal', color: '#8c8c8c' }}>per transaksi</span>
                          </Title>
                        </div>
                        <NarrativeList items={aiData.sales.insights} type="insight" />
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Rekomendasi Optimalisasi Penjualan</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <NarrativeList items={aiData.sales.recommendations} type="recommendation" />
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Card title={<span style={{ fontWeight: 800 }}>🏆 5 Produk Terlaris Periode Ini</span>} bordered={false} style={{ borderRadius: 16 }}>
                        <Row gutter={[16, 16]}>
                          {aiData.sales.metrics.bestsellers.map((item, idx) => (
                            <Col xs={24} sm={12} md={8} lg={4} key={idx}>
                              <div style={{ padding: 16, borderRadius: 12, backgroundColor: '#f9f0ff', border: '1px solid #efdbff', textAlign: 'center', height: '100%' }}>
                                <Badge count={`#${idx + 1}`} style={{ backgroundColor: '#722ed1' }} />
                                <div style={{ fontWeight: 700, margin: '10px 0 4px', fontSize: 13, minHeight: 38, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                  {item.name}
                                </div>
                                <Text type="secondary">{item.qty} unit terjual</Text>
                              </div>
                            </Col>
                          ))}
                          {aiData.sales.metrics.bestsellers.length === 0 && (
                            <Col span={24} style={{ textAlign: 'center', padding: '20px 0' }}>
                              <Empty description="Belum ada data penjualan tercatat." />
                            </Col>
                          )}
                        </Row>
                      </Card>
                    </Col>
                  </Row>
                )
              },
              {
                key: 'finance',
                label: <span><DollarOutlined /> Keuangan & Kasbon</span>,
                children: aiData.finance ? (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Tinjauan Keuangan & Arus Kas</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                          <Col span={12}>
                            <Statistic title="Piutang Kasbon (Outstanding)" value={formatIDR(aiData.finance.metrics.total_kasbon_outstanding)} valueStyle={{ fontWeight: 800, color: '#ea580c' }} />
                          </Col>
                          <Col span={12}>
                            <Statistic title="Cicilan Kasbon Diterima" value={formatIDR(aiData.finance.metrics.total_kasbon_repayments)} valueStyle={{ color: '#059669', fontWeight: 800 }} />
                          </Col>
                        </Row>
                        <div style={{ marginBottom: 20 }}>
                          <Text type="secondary">Estimasi Arus Kas Bersih Riil (Cash Inflow):</Text>
                          <Title level={4} style={{ margin: '4px 0 0 0', fontWeight: 800, color: '#2563eb' }}>
                            {formatIDR(aiData.finance.metrics.realized_cash_flow)}
                          </Title>
                        </div>
                        <NarrativeList items={aiData.finance.insights} type="insight" />
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Rekomendasi Manajemen Kas & Kredit</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <NarrativeList items={aiData.finance.recommendations} type="recommendation" />
                      </Card>
                    </Col>
                  </Row>
                ) : (
                  <Empty description="Data keuangan belum terintegrasi." />
                )
              },
              {
                key: 'inventory',
                label: <span><InboxOutlined /> Stok & Inventaris</span>,
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Status Stok & Analisis Rak</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                          <Col span={8}>
                            <Statistic title="Total Produk" value={aiData.inventory.metrics.total_products} valueStyle={{ fontWeight: 800 }} />
                          </Col>
                          <Col span={8}>
                            <Statistic title="Di bawah Min" value={aiData.inventory.metrics.low_stock_count} valueStyle={{ color: '#fa8c16', fontWeight: 800 }} />
                          </Col>
                          <Col span={8}>
                            <Statistic title="Stok Kosong" value={aiData.inventory.metrics.out_of_stock_count} valueStyle={{ color: '#f5222d', fontWeight: 800 }} />
                          </Col>
                        </Row>
                        <NarrativeList items={aiData.inventory.insights} type="insight" />
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Rekomendasi Restok & PO Pemasok</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <NarrativeList items={aiData.inventory.recommendations} type="recommendation" />
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Card title={<span style={{ fontWeight: 800 }}><WarningOutlined style={{ color: '#fa8c16' }} /> Daftar 5 Produk Paling Kritis (Segera Restok)</span>} bordered={false} style={{ borderRadius: 16 }}>
                        <Table 
                          dataSource={aiData.inventory.metrics.low_stock_items} 
                          rowKey="sku"
                          pagination={false} 
                          size="middle"
                          columns={[
                            { title: 'Nama Produk', dataIndex: 'name', key: 'name', render: text => <Text strong>{text}</Text> },
                            { title: 'SKU', dataIndex: 'sku', key: 'sku', render: text => <Tag color="blue">{text || '-'}</Tag> },
                            { title: 'Stok Saat Ini', dataIndex: 'qty', key: 'qty', render: (val) => <Text type="danger" strong>{val} Unit</Text> },
                            { title: 'Batas Minimal', dataIndex: 'min_stock', key: 'min_stock', render: val => `${val} Unit` },
                            { 
                              title: 'Tingkat Kritis', 
                              key: 'criticality', 
                              render: (_, record) => {
                                const percent = record.min_stock > 0 ? (record.qty / record.min_stock) * 100 : 0;
                                return (
                                  <div style={{ width: 120 }}>
                                    <Progress percent={Math.min(100, Math.round(percent))} size="small" status={record.qty === 0 ? "exception" : "active"} strokeColor={record.qty === 0 ? '#ff4d4f' : '#fa8c16'} />
                                  </div>
                                );
                              }
                            }
                          ]}
                        />
                      </Card>
                    </Col>
                  </Row>
                )
              },
              {
                key: 'loyalty',
                label: <span><GiftOutlined /> Loyalitas & CRM</span>,
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Tinjauan CRM & Member Aktivitas</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                          <Col span={12}>
                            <Statistic title="Total Member Terdaftar" value={aiData.loyalty.metrics.total_members} valueStyle={{ fontWeight: 800, color: '#722ed1' }} />
                          </Col>
                          <Col span={12}>
                            <Statistic title="Kontribusi Belanja" value={`${aiData.loyalty.metrics.member_revenue_percent.toFixed(1)}%`} valueStyle={{ color: '#13c2c2', fontWeight: 800 }} />
                          </Col>
                        </Row>
                        <NarrativeList items={aiData.loyalty.insights} type="insight" />
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Strategi Retensi & Campaign Tips</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <NarrativeList items={aiData.loyalty.recommendations} type="recommendation" />
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Card title={<span style={{ fontWeight: 800 }}><HeartOutlined style={{ color: '#ff4d4f' }} /> Loyalitas Leaderboard: 5 Member Teratas</span>} bordered={false} style={{ borderRadius: 16 }}>
                        <Table 
                          dataSource={aiData.loyalty.metrics.top_members} 
                          rowKey="phone"
                          pagination={false} 
                          size="middle"
                          columns={[
                            { title: 'Nama Member', dataIndex: 'name', key: 'name', render: (text, rec, idx) => <Text strong>{idx + 1}. {text}</Text> },
                            { title: 'No. WhatsApp', dataIndex: 'phone', key: 'phone' },
                            { title: 'Total Akumulasi Belanja', dataIndex: 'total_spent', key: 'total_spent', render: val => <Text style={{ color: '#52c41a', fontWeight: 'bold' }}>{formatIDR(val)}</Text> },
                            { title: 'Total Transaksi Selesai', dataIndex: 'transactions', key: 'transactions', render: val => `${val} Kali` }
                          ]}
                        />
                      </Card>
                    </Col>
                  </Row>
                )
              },
              {
                key: 'staff',
                label: <span><TeamOutlined /> Kinerja Karyawan</span>,
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Analisis Produktivitas & Absensi</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                          <Col span={8}>
                            <Statistic title="Total Staf" value={aiData.staff.metrics.total_employees} valueStyle={{ fontWeight: 800 }} />
                          </Col>
                          <Col span={8}>
                            <Statistic title="Hadir (Bulan Ini)" value={aiData.staff.metrics.attendance_summary.present} valueStyle={{ color: '#52c41a', fontWeight: 800 }} />
                          </Col>
                          <Col span={8}>
                            <Statistic title="Keterlambatan" value={aiData.staff.metrics.attendance_summary.late} valueStyle={{ color: '#faad14', fontWeight: 800 }} />
                          </Col>
                        </Row>
                        <NarrativeList items={aiData.staff.insights} type="insight" />
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Rekomendasi Manajemen Staff & Shift</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <NarrativeList items={aiData.staff.recommendations} type="recommendation" />
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Card title={<span style={{ fontWeight: 800 }}><UserOutlined /> Kontribusi & Penjualan Per Kasir</span>} bordered={false} style={{ borderRadius: 16 }}>
                        <Table 
                          dataSource={aiData.staff.metrics.active_cashiers} 
                          rowKey="name"
                          pagination={false} 
                          size="middle"
                          columns={[
                            { title: 'Nama Kasir / Staf', dataIndex: 'name', key: 'name', render: text => <Text strong>{text}</Text> },
                            { title: 'Nominal Penjualan Berhasil', dataIndex: 'revenue', key: 'revenue', render: val => formatIDR(val) },
                            { title: 'Jumlah Transaksi', dataIndex: 'tx_count', key: 'tx_count', render: val => `${val} Transaksi` },
                            { 
                              title: 'Rasio Kontribusi', 
                              key: 'ratio', 
                              render: (_, record) => {
                                const percent = aiData.sales.metrics.total_revenue > 0 ? (record.revenue / aiData.sales.metrics.total_revenue) * 100 : 0;
                                return (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Progress percent={Math.round(percent)} size="small" style={{ width: 100 }} />
                                  </div>
                                );
                              }
                            }
                          ]}
                        />
                      </Card>
                    </Col>
                  </Row>
                )
              },
              {
                key: 'supplier',
                label: <span><ContainerOutlined /> PO & UMKM Vendor</span>,
                children: (
                  <Row gutter={[20, 20]}>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Alur Pemasok & Pengadaan Stok</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                          <Col span={8}>
                            <Statistic title="Total Vendor" value={aiData.supplier.metrics.total_suppliers} valueStyle={{ fontWeight: 800 }} />
                          </Col>
                          <Col span={8}>
                            <Statistic title="Total Belanja PO" value={formatIDR(aiData.supplier.metrics.total_po_spent)} valueStyle={{ color: '#2f54eb', fontWeight: 800, fontSize: 14 }} />
                          </Col>
                          <Col span={8}>
                            <Statistic title="PO Pending" value={aiData.supplier.metrics.pending_po_count} valueStyle={{ color: '#fa8c16', fontWeight: 800 }} />
                          </Col>
                        </Row>
                        <NarrativeList items={aiData.supplier.insights} type="insight" />
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card title={<span style={{ fontWeight: 800 }}>Rekomendasi Kerja Sama & Negosiasi PO</span>} bordered={false} style={{ borderRadius: 16, height: '100%' }}>
                        <NarrativeList items={aiData.supplier.recommendations} type="recommendation" />
                      </Card>
                    </Col>
                    <Col span={24}>
                      <Card title={<span style={{ fontWeight: 800 }}><ShopOutlined /> Pembelanjaan Modal per Supplier</span>} bordered={false} style={{ borderRadius: 16 }}>
                        <Table 
                          dataSource={aiData.supplier.metrics.top_suppliers} 
                          rowKey="name"
                          pagination={false} 
                          size="middle"
                          columns={[
                            { title: 'Nama Supplier / Vendor', dataIndex: 'name', key: 'name', render: text => <Text strong>{text}</Text> },
                            { title: 'Total PO Diterbitkan', dataIndex: 'count', key: 'count', render: val => `${val} Kali` },
                            { title: 'Total Pengeluaran (Belanja)', dataIndex: 'spent', key: 'spent', render: val => <Text style={{ color: '#f5222d', fontWeight: 'bold' }}>{formatIDR(val)}</Text> },
                          ]}
                        />
                      </Card>
                    </Col>
                  </Row>
                )
              }
            ]}
          />
        </>
      ) : (
        <Card bordered={false} style={{ borderRadius: 16, textAlign: 'center', padding: '60px 0', boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
          <Empty description="Tidak ada data analisis yang termuat. Selesaikan transaksi di Kasir terlebih dahulu untuk menghasilkan analisis." />
        </Card>
      )}
    </div>
  );
}
