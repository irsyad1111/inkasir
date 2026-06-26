import React, { useState, useEffect } from 'react';
import { Table, DatePicker, message, Space, Tag, Image } from 'antd';
import axios from 'axios';
import dayjs from 'dayjs';
import { getStorageURL } from '../../store/authStore';

export default function AttendanceList() {
  const [attendances, setAttendances] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [month, setMonth] = useState(dayjs());

  const fetchAttendances = async (page = 1, currentMonth = month) => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/attendances', {
        params: { 
          page, 
          month: currentMonth.format('YYYY-MM')
        }
      });
      setAttendances(data.data);
      setTotal(data.total);
      setCurrentPage(data.current_page);
    } catch (error) {
      message.error('Gagal memuat rekap absen');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendances();
  }, []);

  const handleMonthChange = (date) => {
    setMonth(date);
    if (date) {
      fetchAttendances(1, date);
    }
  };

  const columns = [
    {
      title: 'Tanggal',
      dataIndex: 'date',
      key: 'date',
    },
    {
      title: 'Nama Karyawan',
      key: 'name',
      render: (_, record) => record.employee?.name
    },
    {
      title: 'Jam Masuk',
      dataIndex: 'clock_in',
      key: 'clock_in',
      render: (val) => val ? <Tag color="blue">{val}</Tag> : '-'
    },
    {
      title: 'Selfie Masuk',
      key: 'selfie_in',
      render: (_, record) => record.clock_in_photo ? (
        <Image 
          src={getStorageURL(record.clock_in_photo)} 
          alt="Selfie Masuk" 
          width={40} 
          height={40} 
          style={{ objectFit: 'cover', borderRadius: 4 }} 
        />
      ) : '-'
    },
    {
      title: 'Lokasi Masuk',
      key: 'location_in',
      render: (_, record) => record.clock_in_latitude && record.clock_in_longitude ? (
        <a 
          href={`https://www.google.com/maps/search/?api=1&query=${record.clock_in_latitude},${record.clock_in_longitude}`} 
          target="_blank" 
          rel="noopener noreferrer"
        >
          📍 Lihat Peta
        </a>
      ) : '-'
    },
    {
      title: 'Jam Keluar',
      dataIndex: 'clock_out',
      key: 'clock_out',
      render: (val) => val ? <Tag color="cyan">{val}</Tag> : '-'
    },
    {
      title: 'Selfie Keluar',
      key: 'selfie_out',
      render: (_, record) => record.clock_out_photo ? (
        <Image 
          src={getStorageURL(record.clock_out_photo)} 
          alt="Selfie Keluar" 
          width={40} 
          height={40} 
          style={{ objectFit: 'cover', borderRadius: 4 }} 
        />
      ) : '-'
    },
    {
      title: 'Lokasi Keluar',
      key: 'location_out',
      render: (_, record) => record.clock_out_latitude && record.clock_out_longitude ? (
        <a 
          href={`https://www.google.com/maps/search/?api=1&query=${record.clock_out_latitude},${record.clock_out_longitude}`} 
          target="_blank" 
          rel="noopener noreferrer"
        >
          📍 Lihat Peta
        </a>
      ) : '-'
    },
    {
      title: 'Durasi Kerja',
      dataIndex: 'work_minutes',
      key: 'work_minutes',
      render: (val) => val ? `${Math.floor(val / 60)}j ${val % 60}m` : '-'
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'present' ? 'green' : status === 'late' ? 'orange' : 'red'}>
          {status?.toUpperCase()}
        </Tag>
      )
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Space>
          <label>Pilih Bulan:</label>
          <DatePicker 
            picker="month" 
            value={month} 
            onChange={handleMonthChange} 
            allowClear={false}
          />
        </Space>
      </div>

      <div className="table-scroll-x">
        <Table 
        columns={columns} 
        dataSource={attendances} 
        rowKey="id" 
        loading={loading}
          scroll={{ x: 600 }}
        pagination={{
          current: currentPage,
          total: total,
          onChange: (page) => fetchAttendances(page, month),
        }}
      />
    </div>
    </div>
  );
}
