import React, { useState, useEffect, useCallback } from 'react';
import { Row, Col, Card, Statistic, Typography, Select, DatePicker, Space, Spin, message, Table, Badge, Empty, List, Avatar, Tag } from 'antd';
import {
  DollarOutlined, ShoppingCartOutlined, UsergroupAddOutlined, AppstoreOutlined,
  InboxOutlined, ShopOutlined, TeamOutlined, WarningOutlined, FileTextOutlined,
  CalendarOutlined, CreditCardOutlined, UserOutlined
} from '@ant-design/icons';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title as ChartTitle,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import axios from 'axios';
import dayjs from 'dayjs';
import { useAuthStore } from '../store/authStore';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ChartTitle,
  Tooltip,
  Legend
);

const { Title, Text } = Typography;

export default function Dashboard() {
  const { user } = useAuthStore();
  const userPerms = user?.permissions || [];
  const isOwnerOrSuper = user?.roles?.includes('super_admin') || user?.roles?.includes('admin');
  const hasReportAccess = isOwnerOrSuper || userPerms.includes('report_view');

  // Module Specific Permissions
  const hasProductAccess = userPerms.includes('product_view') || userPerms.includes('category_manage');
  const hasInventoryAccess = userPerms.includes('inventory_view') || userPerms.includes('opname_view');
  const hasEmployeeAccess = userPerms.includes('employee_view');
  const hasCrmAccess = userPerms.includes('crm_view') || userPerms.includes('loyalty_view');
  const hasPpobAccess = userPerms.includes('ppob_view');

  // Stats for Report Access
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(undefined);
  const [dateRange, setDateRange] = useState([dayjs().subtract(29, 'day'), dayjs()]);
  const [summary, setSummary] = useState({
    total_revenue: 0,
    total_transactions: 0,
    total_items_sold: 0,
    average_order_value: 0,
    total_profit: 0,
    total_ppob_revenue: 0,
    total_ppob_transactions: 0,
  });
  const [trend, setTrend] = useState([]);
  const [totalMembers, setTotalMembers] = useState(0);

  // Stats for Custom (Non-Report) Access
  const [productStats, setProductStats] = useState({ total_products: 0, total_categories: 0 });
  const [lowStocks, setLowStocks] = useState([]);
  const [poStats, setPoStats] = useState({ total_pos: 0, pending_pos: 0, recent: [] });
  const [opnameCount, setOpnameCount] = useState(0);
  const [employeeStats, setEmployeeStats] = useState({ total: 0, present_today: 0, recent_attendances: [] });
  const [crmStats, setCrmStats] = useState({ total: 0, recent: [] });
  const [ppobStats, setPpobStats] = useState({ balance: 0, total_tx: 0, recent: [] });

  // Fetch branches (Used for report filter and layout branches info)
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const res = await axios.get('/admin/branches/all');
        setBranches(res.data || []);
      } catch (err) {
        console.error('Gagal mengambil data cabang:', err);
      }
    };
    fetchBranches();
  }, []);

  // Fetch Full Dashboard Data (Report Access)
  const fetchDashboardData = useCallback(async () => {
    if (!hasReportAccess) return;
    setLoading(true);
    try {
      const [start, end] = dateRange;
      const params = {
        start_date: start.format('YYYY-MM-DD'),
        end_date: end.format('YYYY-MM-DD'),
        branch_id: selectedBranch,
      };

      const [summaryRes, trendRes, membersRes] = await Promise.all([
        axios.get('/admin/reports/transactions/summary', { params }),
        axios.get('/admin/reports/transactions/trend', { params }),
        axios.get('/admin/members', { params: { per_page: 1 } }),
      ]);

      setSummary(summaryRes.data || {
        total_revenue: 0,
        total_transactions: 0,
        total_items_sold: 0,
        average_order_value: 0,
        total_profit: 0,
        total_ppob_revenue: 0,
        total_ppob_transactions: 0,
      });

      setTrend(trendRes.data || []);
      setTotalMembers(membersRes.data?.total || 0);
    } catch (err) {
      console.error('Gagal mengambil data dashboard:', err);
      message.error('Gagal memuat data statistik terbaru');
    } finally {
      setLoading(false);
    }
  }, [selectedBranch, dateRange, hasReportAccess]);

  useEffect(() => {
    if (hasReportAccess) {
      fetchDashboardData();
    }
  }, [fetchDashboardData, hasReportAccess]);

  // Fetch Custom Dashboard Data (Non-Report Access)
  useEffect(() => {
    if (hasReportAccess) return;

    const fetchCustomDashboardData = async () => {
      setLoading(true);
      try {
        if (hasProductAccess) {
          try {
            const [prodRes, catRes] = await Promise.all([
              axios.get('/admin/products', { params: { per_page: 1 } }),
              axios.get('/admin/categories')
            ]);
            setProductStats({
              total_products: prodRes.data?.total || 0,
              total_categories: catRes.data?.length || 0
            });
          } catch (e) {
            console.error('Failed to load products stats', e);
          }
        }

        if (hasProductAccess || hasInventoryAccess) {
          try {
            const lowRes = await axios.get('/admin/inventory/reorder-suggestions');
            setLowStocks(lowRes.data || []);
          } catch (e) {
            console.error('Failed to load low stocks', e);
          }
        }

        if (hasInventoryAccess) {
          try {
            const [poRes, opnameRes] = await Promise.all([
              axios.get('/admin/purchase-orders', { params: { per_page: 5 } }),
              axios.get('/admin/stock-opnames', { params: { per_page: 1 } })
            ]);
            setPoStats({
              total_pos: poRes.data?.total || 0,
              pending_pos: poRes.data?.data?.filter(po => po.status === 'pending').length || 0,
              recent: poRes.data?.data || []
            });
            setOpnameCount(opnameRes.data?.total || 0);
          } catch (e) {
            console.error('Failed to load PO stats', e);
          }
        }

        if (hasEmployeeAccess) {
          try {
            const [empRes, attRes] = await Promise.all([
              axios.get('/admin/employees', { params: { per_page: 1 } }),
              axios.get('/admin/attendances', { params: { per_page: 5 } })
            ]);
            setEmployeeStats({
              total: empRes.data?.total || 0,
              present_today: attRes.data?.data?.filter(a => dayjs(a.date).isSame(dayjs(), 'day')).length || 0,
              recent_attendances: attRes.data?.data || []
            });
          } catch (e) {
            console.error('Failed to load employee stats', e);
          }
        }

        if (hasCrmAccess) {
          try {
            const crmRes = await axios.get('/admin/members', { params: { per_page: 5 } });
            setCrmStats({
              total: crmRes.data?.total || 0,
              recent: crmRes.data?.data || []
            });
          } catch (e) {
            console.error('Failed to load CRM stats', e);
          }
        }

        if (hasPpobAccess) {
          try {
            const [balRes, txRes] = await Promise.all([
              axios.get('/admin/ppob/balance'),
              axios.get('/admin/ppob/transactions', { params: { per_page: 5 } })
            ]);
            setPpobStats({
              balance: balRes.data?.balance || 0,
              total_tx: txRes.data?.total || 0,
              recent: txRes.data?.data || []
            });
          } catch (e) {
            console.error('Failed to load PPOB stats', e);
          }
        }
      } catch (err) {
        console.error('Error fetching customized dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCustomDashboardData();
  }, [hasReportAccess, hasProductAccess, hasInventoryAccess, hasEmployeeAccess, hasCrmAccess, hasPpobAccess]);

  const formatIDR = (val) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  // Original Report charts
  const lineData = {
    labels: trend.map(t => dayjs(t.date).format('DD MMM')),
    datasets: [
      {
        label: 'Pendapatan',
        data: trend.map(t => t.revenue),
        borderColor: '#C23A00',
        backgroundColor: 'rgba(194, 58, 0, 0.1)',
        fill: true,
        tension: 0.4,
      },
      {
        label: 'Keuntungan Bersih',
        data: trend.map(t => t.profit),
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const lineOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' },
      title: { display: false },
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  const barData = {
    labels: trend.map(t => dayjs(t.date).format('DD MMM')),
    datasets: [
      {
        label: 'Jumlah Transaksi',
        data: trend.map(t => t.transactions),
        backgroundColor: '#1890ff',
        borderRadius: 6,
      },
    ],
  };

  // Original Full Report dashboard render
  const renderFullReportDashboard = () => (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <Title level={3} style={{ margin: 0 }}>Ringkasan Bisnis</Title>
        <Space wrap>
          <Select
            placeholder="Semua Outlet"
            style={{ width: 200 }}
            allowClear
            value={selectedBranch}
            onChange={(value) => setSelectedBranch(value)}
            options={[
              { value: undefined, label: 'Semua Outlet' },
              ...branches.map(b => ({ value: b.id, label: b.name }))
            ]}
          />
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(dates) => setDateRange(dates)}
            format="DD MMM YYYY"
            allowClear={false}
          />
        </Space>
      </div>

      <Spin spinning={loading} size="large">
        <Row gutter={[24, 24]}>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Total Pendapatan"
                value={summary.total_revenue}
                formatter={(value) => formatIDR(value)}
                valueStyle={{ color: '#3f8600', fontWeight: 700 }}
                prefix={<DollarOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Transaksi POS"
                value={summary.total_transactions}
                valueStyle={{ color: '#1890ff', fontWeight: 700 }}
                prefix={<ShoppingCartOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Total Member"
                value={totalMembers}
                valueStyle={{ color: '#FF750F', fontWeight: 700 }}
                prefix={<UsergroupAddOutlined />}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card bordered={false}>
              <Statistic
                title="Trx PPOB Berhasil"
                value={summary.total_ppob_transactions}
                valueStyle={{ color: '#722ed1', fontWeight: 700 }}
                prefix={<AppstoreOutlined />}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
          <Col xs={24} lg={16}>
            <Card title="Grafik Pendapatan & Keuntungan Harian" bordered={false} style={{ height: '100%' }}>
              {trend.length > 0 ? (
                <Line options={lineOptions} data={lineData} height={100} />
              ) : (
                <div style={{ padding: '40px 0', textAlign: 'center', color: '#999' }}>Tidak ada data pada periode ini</div>
              )}
            </Card>
          </Col>
          <Col xs={24} lg={8}>
            <Card title="Volume Transaksi Harian" bordered={false} style={{ height: '100%' }}>
              {trend.length > 0 ? (
                <Bar data={barData} options={{ responsive: true }} height={220} />
              ) : (
                <div style={{ padding: '40px 0', textAlign: 'center', color: '#999' }}>Tidak ada data pada periode ini</div>
              )}
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );

  // Customized module-based dashboard render (for staff/employee)
  const renderCustomStaffDashboard = () => {
    // Collect statistic cards based on permissions
    const statCards = [];

    if (hasProductAccess) {
      statCards.push(
        <Col xs={24} sm={12} lg={6} key="products">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Total Master Produk"
              value={productStats.total_products}
              valueStyle={{ color: '#C23A00', fontWeight: 700 }}
              prefix={<ShoppingCartOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>,
        <Col xs={24} sm={12} lg={6} key="categories">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Total Kategori Produk"
              value={productStats.total_categories}
              valueStyle={{ color: '#FF750F', fontWeight: 700 }}
              prefix={<AppstoreOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
      );
    }

    if (hasInventoryAccess) {
      statCards.push(
        <Col xs={24} sm={12} lg={6} key="po_pending">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Purchase Orders Pending"
              value={poStats.pending_pos}
              valueStyle={{ color: '#faad14', fontWeight: 700 }}
              prefix={<InboxOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>,
        <Col xs={24} sm={12} lg={6} key="opname_total">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Total Stock Opname"
              value={opnameCount}
              valueStyle={{ color: '#10B981', fontWeight: 700 }}
              prefix={<FileTextOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
      );
    }

    if (hasEmployeeAccess) {
      statCards.push(
        <Col xs={24} sm={12} lg={6} key="employees">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Total Akun Karyawan"
              value={employeeStats.total}
              valueStyle={{ color: '#096dd9', fontWeight: 700 }}
              prefix={<TeamOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
      );
    }

    if (hasCrmAccess) {
      statCards.push(
        <Col xs={24} sm={12} lg={6} key="members">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Total Pelanggan Member"
              value={crmStats.total}
              valueStyle={{ color: '#722ed1', fontWeight: 700 }}
              prefix={<UsergroupAddOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
      );
    }

    if (hasPpobAccess) {
      statCards.push(
        <Col xs={24} sm={12} lg={6} key="ppob_bal">
          <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
            <Statistic
              title="Saldo Deposit PPOB"
              value={ppobStats.balance}
              formatter={(v) => formatIDR(v)}
              valueStyle={{ color: '#3f8600', fontWeight: 700 }}
              prefix={<CreditCardOutlined style={{ marginRight: 8 }} />}
            />
          </Card>
        </Col>
      );
    }

    return (
      <div>
        <div style={{ marginBottom: 24 }}>
          <Title level={3} style={{ margin: 0 }}>Dashboard Karyawan</Title>
          <Text type="secondary">Selamat datang, {user?.name || 'Karyawan'}. Berikut adalah ringkasan modul kerja Anda.</Text>
        </div>

        <Spin spinning={loading} size="large">
          <Row gutter={[24, 24]}>
            {statCards.length > 0 ? statCards : (
              <Col span={24}>
                <Card style={{ textAlign: 'center', padding: '40px 0', borderRadius: 12 }}>
                  <Empty description="Tidak ada modul eksternal yang diizinkan untuk akun Anda selain kasir POS." />
                </Card>
              </Col>
            )}
          </Row>

          {/* Details Tables Row */}
          <Row gutter={[24, 24]} style={{ marginTop: 24 }}>
            {/* Low Stocks Alert (Visible for Product Viewers and Inventory workers) */}
            {(hasProductAccess || hasInventoryAccess) && (
              <Col xs={24} lg={12}>
                <Card title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><WarningOutlined style={{ color: '#faad14' }} /> Peringatan Stok Kritis</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)', height: '100%' }}>
                  <Table
                    dataSource={lowStocks.slice(0, 5)}
                    rowKey={(record) => `${record.product.id}-${record.branch?.id || 'all'}`}
                    pagination={false}
                    size="small"
                    columns={[
                      { title: 'Produk', dataIndex: ['product', 'name'], key: 'name' },
                      { title: 'Outlet', dataIndex: ['branch', 'name'], key: 'branch', render: (val) => val || 'Utama' },
                      { title: 'Stok Sisa', dataIndex: 'quantity', key: 'qty', render: (val) => <Tag color="error">{val}</Tag> },
                      { title: 'Batas Min', dataIndex: 'min_stock', key: 'min' }
                    ]}
                    locale={{ emptyText: <Empty description="Stok produk aman" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
                  />
                </Card>
              </Col>
            )}

            {/* Recent Purchase Orders (Inventory Workers only) */}
            {hasInventoryAccess && (
              <Col xs={24} lg={12}>
                <Card title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><InboxOutlined style={{ color: '#1890ff' }} /> Purchase Orders Terbaru</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)', height: '100%' }}>
                  <List
                    size="small"
                    dataSource={poStats.recent}
                    renderItem={(item) => (
                      <List.Item extra={<Tag color={item.status === 'completed' ? 'success' : 'warning'}>{item.status.toUpperCase()}</Tag>}>
                        <List.Item.Meta
                          avatar={<Avatar icon={<FileTextOutlined />} style={{ backgroundColor: '#e6f7ff', color: '#1890ff' }} />}
                          title={<Text strong>{item.po_number}</Text>}
                          description={`Tanggal: ${dayjs(item.created_at).format('DD MMM YYYY')} • Total: ${formatIDR(item.grand_total)}`}
                        />
                      </List.Item>
                    )}
                    locale={{ emptyText: <Empty description="Tidak ada Purchase Order" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
                  />
                </Card>
              </Col>
            )}

            {/* Today Attendances (HR Karyawan only) */}
            {hasEmployeeAccess && (
              <Col xs={24} lg={12}>
                <Card title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CalendarOutlined style={{ color: '#10B981' }} /> Log Absensi Karyawan</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)', height: '100%' }}>
                  <Table
                    dataSource={employeeStats.recent_attendances}
                    rowKey="id"
                    pagination={false}
                    size="small"
                    columns={[
                      { title: 'Karyawan', dataIndex: ['employee', 'name'], key: 'name' },
                      { title: 'Tanggal', dataIndex: 'date', key: 'date', render: (val) => dayjs(val).format('DD MMM YYYY') },
                      { title: 'Absen Masuk', dataIndex: 'clock_in', key: 'in', render: (val) => val || '-' },
                      { title: 'Status', dataIndex: 'status', key: 'status', render: (val) => <Badge status={val === 'present' ? 'success' : 'warning'} text={val.toUpperCase()} /> }
                    ]}
                    locale={{ emptyText: <Empty description="Tidak ada log absensi" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
                  />
                </Card>
              </Col>
            )}

            {/* Newest CRM Members (CRM workers only) */}
            {hasCrmAccess && (
              <Col xs={24} lg={12}>
                <Card title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><UserOutlined style={{ color: '#722ed1' }} /> Pelanggan Baru</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)', height: '100%' }}>
                  <List
                    size="small"
                    dataSource={crmStats.recent}
                    renderItem={(item) => (
                      <List.Item extra={<Tag color="purple">{item.tier || 'Regular'}</Tag>}>
                        <List.Item.Meta
                          avatar={<Avatar style={{ backgroundColor: '#f9f0ff', color: '#722ed1' }} icon={<UserOutlined />} />}
                          title={<Text strong>{item.name}</Text>}
                          description={`Poin: ${item.total_points} • Pengeluaran: ${formatIDR(item.total_spent)}`}
                        />
                      </List.Item>
                    )}
                    locale={{ emptyText: <Empty description="Belum ada member terdaftar" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
                  />
                </Card>
              </Col>
            )}

            {/* Recent PPOB Transactions (PPOB operators only) */}
            {hasPpobAccess && (
              <Col xs={24} lg={12}>
                <Card title={<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><CreditCardOutlined style={{ color: '#3f8600' }} /> Transaksi PPOB Baru</span>} bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.02)', height: '100%' }}>
                  <List
                    size="small"
                    dataSource={ppobStats.recent}
                    renderItem={(item) => (
                      <List.Item extra={<Tag color={item.status === 'success' ? 'success' : item.status === 'failed' ? 'error' : 'warning'}>{item.status.toUpperCase()}</Tag>}>
                        <List.Item.Meta
                          title={<Text strong>{item.product_name || 'Transaksi PPOB'}</Text>}
                          description={`Pelanggan: ${item.customer_no} • Harga: ${formatIDR(item.price)}`}
                        />
                      </List.Item>
                    )}
                    locale={{ emptyText: <Empty description="Tidak ada transaksi PPOB terbaru" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
                  />
                </Card>
              </Col>
            )}
          </Row>
        </Spin>
      </div>
    );
  };

  return hasReportAccess ? renderFullReportDashboard() : renderCustomStaffDashboard();
}
