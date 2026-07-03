import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Input, Select, Button, Space, Row, Col, Switch, Divider, Tooltip, message, Typography } from 'antd';
import { ReloadOutlined, SearchOutlined, SlidersOutlined, ThunderboltOutlined, GlobalOutlined, InfoCircleOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';

const { Text } = Typography;

export default function DiagnosticLogs() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  
  // Filters
  const [searchText, setSearchText] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [slowOnly, setSlowOnly] = useState(false);

  const fetchData = async (page = 1, search = '', platform = '', slow = false) => {
    setLoading(true);
    try {
      const params = {
        page,
        per_page: 20,
        search,
        platform,
        slow_only: slow ? 'true' : 'false'
      };

      const response = await axios.get('/super-admin/diagnostic-logs', { params });
      setData(response.data.data || []);
      setTotal(response.data.total || 0);
      setCurrentPage(response.data.current_page || 1);
    } catch (error) {
      console.error(error);
      message.error('Gagal memuat data log diagnostik ISP');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(1, searchText, platformFilter, slowOnly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformFilter, slowOnly]);

  const handleSearch = (val) => {
    setSearchText(val);
    fetchData(1, val, platformFilter, slowOnly);
  };

  const handleRefresh = () => {
    fetchData(currentPage, searchText, platformFilter, slowOnly);
  };

  const columns = [
    {
      title: 'Tenant / Merchant',
      key: 'tenant',
      render: (_, r) => {
        if (!r.tenant) return <span style={{ color: '#8A7A71' }}>Public / Unknown</span>;
        return (
          <Link to={`/superadmin/tenants/${r.tenant?.id}`} style={{ display: 'block' }}>
            <Space direction="vertical" size={0}>
              <span style={{ fontWeight: 700, color: '#f06209', textDecoration: 'underline' }}>{r.tenant?.name}</span>
              <span style={{ fontSize: 11, color: '#8A7A71' }}>{r.tenant?.email || '-'}</span>
            </Space>
          </Link>
        );
      }
    },
    {
      title: 'User / Kasir',
      key: 'user',
      render: (_, r) => {
        if (!r.user) return '-';
        const searchVal = r.user?.email || r.user?.name;
        return (
          <Link to={`/superadmin/users?search=${encodeURIComponent(searchVal)}`} style={{ display: 'block' }}>
            <Space direction="vertical" size={0}>
              <span style={{ fontWeight: 600, color: '#f06209', textDecoration: 'underline' }}>{r.user?.name}</span>
              <span style={{ fontSize: 10, color: '#A39288' }}>ID: {r.user?.id}</span>
            </Space>
          </Link>
        );
      }
    },
    {
      title: 'IP Address',
      dataIndex: 'ip_address',
      key: 'ip_address',
      render: (v) => <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#473A33' }}>{v}</span>
    },
    {
      title: 'ISP Provider / Network',
      dataIndex: 'isp',
      key: 'isp',
      render: (v) => (
        <Space size={6}>
          <GlobalOutlined style={{ color: '#0284c7' }} />
          <strong style={{ color: '#0F172A' }}>{v}</strong>
        </Space>
      )
    },
    {
      title: 'Platform',
      dataIndex: 'platform',
      key: 'platform',
      render: (v) => {
        let color = 'default';
        if (v === 'Web Owner') color = 'geekblue';
        if (v === 'Web Cashier') color = 'blue';
        if (v === 'Mobile App') color = 'orange';
        return <Tag color={color} style={{ fontWeight: 600 }}>{v?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Rata-rata Latency',
      dataIndex: 'latency_ms',
      key: 'latency_ms',
      sorter: (a, b) => a.latency_ms - b.latency_ms,
      render: (v) => {
        let color = '#22C55E'; // green
        let status = 'Cepat';
        if (v > 500) {
          color = '#EF4444'; // red
          status = 'Sangat Lambat';
        } else if (v > 200) {
          color = '#F97316'; // orange
          status = 'Sedang';
        }
        return (
          <Space direction="vertical" size={0}>
            <span style={{ color, fontWeight: 800, fontSize: 14 }}>{v} ms</span>
            <span style={{ fontSize: 10, color: '#A39288', fontWeight: 600 }}>({status})</span>
          </Space>
        );
      }
    },
    {
      title: 'Hits Hari Ini',
      dataIndex: 'request_count',
      key: 'request_count',
      render: (v) => <Tag color="purple" style={{ fontWeight: 700 }}>{v} request</Tag>
    },
    {
      title: 'Aktivitas Terakhir',
      dataIndex: 'updated_at',
      key: 'updated_at',
      render: (v) => dayjs(v).format('DD MMM YYYY, HH:mm')
    },
    {
      title: 'User Agent / Device',
      dataIndex: 'user_agent',
      key: 'user_agent',
      ellipsis: true,
      render: (v) => (
        <Tooltip title={v}>
          <span style={{ fontSize: 11, color: '#8A7A71', cursor: 'help' }}>
            {v ? v.substring(0, 45) + '...' : '-'}
          </span>
        </Tooltip>
      )
    }
  ];

  return (
    <div style={{ padding: '4px' }}>
      <div className="page-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800 }}>Log Diagnostik Akses Merchant (ISP &amp; Latency)</h2>
          <p style={{ color: '#888', margin: 0 }}>Pantau nama provider internet (ISP), IP address, platform akses, dan latensi merchant secara real-time untuk mempermudah troubleshooting kelambatan.</p>
        </div>
        <Button icon={<ReloadOutlined />} onClick={handleRefresh} loading={loading}>
          Segarkan Data
        </Button>
      </div>

      <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
        {/* Filters bar */}
        <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <Space size={12} wrap>
            <Input
              placeholder="Cari merchant, email, IP, ISP..."
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={() => fetchData(1, searchText, platformFilter, slowOnly)}
              style={{ width: 280 }}
              suffix={
                <SearchOutlined 
                  onClick={() => fetchData(1, searchText, platformFilter, slowOnly)} 
                  style={{ color: '#A39288', cursor: 'pointer' }} 
                />
              }
            />

            <Select
              placeholder="Filter Platform"
              value={platformFilter || undefined}
              onChange={(val) => setPlatformFilter(val || '')}
              allowClear
              style={{ width: 180 }}
            >
              <Select.Option value="Web Owner">Web Owner</Select.Option>
              <Select.Option value="Web Cashier">Web Cashier</Select.Option>
              <Select.Option value="Mobile App">Mobile App (React Native)</Select.Option>
            </Select>

            <Divider type="vertical" style={{ height: 24 }} />

            <Space size={6}>
              <Switch 
                checked={slowOnly} 
                onChange={(checked) => setSlowOnly(checked)} 
                checkedChildren="Lambat" 
                unCheckedChildren="Semua" 
              />
              <Text type="secondary" style={{ fontSize: 13, fontWeight: 600 }}>
                Hanya Koneksi Lambat (&gt; 500ms)
              </Text>
            </Space>
          </Space>

          <Space>
            <Tag color="success" style={{ padding: '4px 8px', borderRadius: 4, fontWeight: 600 }}>
              &lt; 200ms : Cepat
            </Tag>
            <Tag color="warning" style={{ padding: '4px 8px', borderRadius: 4, fontWeight: 600 }}>
              200ms - 500ms : Sedang
            </Tag>
            <Tag color="error" style={{ padding: '4px 8px', borderRadius: 4, fontWeight: 600 }}>
              &gt; 500ms : Lambat
            </Tag>
          </Space>
        </div>

        {/* Table representation */}
        <div className="table-scroll-x">
          <Table
            dataSource={data}
            loading={loading}
            rowKey="id"
            columns={columns}
            scroll={{ x: 1100 }}
            pagination={{
              current: currentPage,
              total: total,
              pageSize: 20,
              onChange: (page) => fetchData(page, searchText, platformFilter, slowOnly),
            }}
          />
        </div>
      </Card>
    </div>
  );
}
