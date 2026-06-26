import React, { useState, useEffect } from 'react';
import { Table, DatePicker, message, Space, Tag, Button, Modal, Card, Descriptions } from 'antd';
import { SyncOutlined, EyeOutlined } from '@ant-design/icons';
import axios from 'axios';
import dayjs from 'dayjs';

export default function PayrollList() {
  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [period, setPeriod] = useState(dayjs());

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const fetchPayrolls = async (page = 1, currentPeriod = period) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/payrolls', {
        params: { 
          page, 
          period: currentPeriod.format('YYYY-MM')
        }
      });
      setPayrolls(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat slip gaji');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayrolls();
  }, []);

  const handlePeriodChange = (date) => {
    setPeriod(date);
    if (date) {
      fetchPayrolls(1, date);
    }
  };

  const handleGeneratePayroll = () => {
    Modal.confirm({
      title: `Generate Payroll Bulan ${period.format('MMMM YYYY')}?`,
      content: 'Proses ini akan merekap semua absen karyawan dan menghitung total gaji, tunjangan, serta potongan secara otomatis.',
      okText: 'Generate Sekarang',
      onOk: async () => {
        setGenerating(true);
        try {
          const res = await axios.post('/admin/payrolls/generate', {
            branch_id: 1, // Untuk kemudahan demo
            period: period.format('YYYY-MM')
          });
          message.success(res.data.message);
          fetchPayrolls(1, period);
        } catch (error) {
          message.error('Gagal generate payroll. Pastikan data absen sudah lengkap.');
        } finally {
          setGenerating(false);
        }
      }
    });
  };

  const showDetail = (record) => {
    setDetailData(record);
    setIsDetailOpen(true);
  };

  const columns = [
    {
      title: 'Periode',
      dataIndex: 'period',
      key: 'period',
    },
    {
      title: 'Nama Karyawan',
      key: 'name',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <strong>{record.employee?.name}</strong>
          <span style={{ fontSize: 12, color: '#888' }}>{record.employee?.employee_code}</span>
        </Space>
      )
    },
    {
      title: 'Gaji Pokok',
      dataIndex: 'base_salary',
      key: 'base_salary',
      render: (val) => `Rp ${Number(val).toLocaleString('id-ID')}`
    },
    {
      title: 'Tunjangan',
      key: 'total_allowance',
      render: (_, record) => {
        const totalAllowance = Number(record.daily_allowance || 0) + Number(record.transport_allowance || 0) + Number(record.meal_allowance || 0) + Number(record.overtime_pay || 0);
        return <span style={{ color: 'green' }}>+ Rp {totalAllowance.toLocaleString('id-ID')}</span>;
      }
    },
    {
      title: 'Potongan',
      dataIndex: 'total_deductions',
      key: 'total_deductions',
      render: (val) => <span style={{ color: 'red' }}>- Rp {Number(val || 0).toLocaleString('id-ID')}</span>
    },
    {
      title: 'Total Gaji (Net)',
      dataIndex: 'net_salary',
      key: 'net_salary',
      render: (val) => <strong>Rp {Number(val).toLocaleString('id-ID')}</strong>
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'paid' ? 'green' : 'orange'}>
          {status?.toUpperCase()}
        </Tag>
      )
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Button type="primary" size="small" icon={<EyeOutlined />} onClick={() => showDetail(record)}>
          Slip
        </Button>
      )
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          <label>Pilih Periode:</label>
          <DatePicker 
            picker="month" 
            value={period} 
            onChange={handlePeriodChange} 
            allowClear={false}
          />
        </Space>

        <Button 
          type="primary" 
          icon={<SyncOutlined spin={generating} />} 
          onClick={handleGeneratePayroll}
          loading={generating}
        >
          Generate Payroll Bulan Ini
        </Button>
      </div>

      <div className="table-scroll-x">
        <Table 
        columns={columns} 
        dataSource={payrolls} 
        rowKey="id" 
        loading={loading}
          scroll={{ x: 600 }}
        pagination={{
          current: currentPage,
          total: total,
          onChange: (page) => fetchPayrolls(page, period),
        }}
      />
    </div>

      <Modal
        title="Slip Gaji Karyawan"
        open={isDetailOpen}
        footer={[<Button key="close" onClick={() => setIsDetailOpen(false)}>Tutup</Button>]}
        onCancel={() => setIsDetailOpen(false)}
        width={500}
      >
        {detailData && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="Nama">{detailData.employee?.name}</Descriptions.Item>
              <Descriptions.Item label="Jabatan">{detailData.employee?.position || '-'}</Descriptions.Item>
              <Descriptions.Item label="Periode">{detailData.period}</Descriptions.Item>
              <Descriptions.Item label="Total Kehadiran">{detailData.present_days} Hari</Descriptions.Item>
              <Descriptions.Item label="Total Keterlambatan">{detailData.late_minutes} Menit</Descriptions.Item>
            </Descriptions>

            <Card size="small" title="Rincian Gaji">
              <div className="page-toolbar">
                <span>Gaji Pokok:</span>
                <span>Rp {Number(detailData.base_salary).toLocaleString('id-ID')}</span>
              </div>
              <div className="page-toolbar">
                <span>Total Tunjangan:</span>
                <span style={{ color: 'green' }}>Rp {(Number(detailData.daily_allowance || 0) + Number(detailData.transport_allowance || 0) + Number(detailData.meal_allowance || 0) + Number(detailData.overtime_pay || 0)).toLocaleString('id-ID')}</span>
              </div>
              <div className="page-toolbar">
                <span>Potongan (Absen, Terlambat, BPJS):</span>
                <span style={{ color: 'red' }}>Rp {Number(detailData.total_deductions || 0).toLocaleString('id-ID')}</span>
              </div>
              <hr />
              <div className="page-toolbar">
                <strong>Gaji Bersih Diterima:</strong>
                <strong>Rp {Number(detailData.net_salary).toLocaleString('id-ID')}</strong>
              </div>
            </Card>

            {detailData.employee?.bank_name && (
              <Card size="small" title="Informasi Transfer">
                <p style={{ margin: 0 }}>Bank: {detailData.employee.bank_name}</p>
                <p style={{ margin: 0 }}>No Rek: {detailData.employee.bank_account}</p>
              </Card>
            )}
          </Space>
        )}
      </Modal>
    </div>
  );
}
