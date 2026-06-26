import React, { useState, useEffect } from 'react';
import { Card, Tabs } from 'antd';
import { ClockCircleOutlined, MoneyCollectOutlined } from '@ant-design/icons';
import AttendanceList from './AttendanceList';
import PayrollList from './PayrollList';
import axios from 'axios';

export default function AttendancePayrollPage() {
  const [activePlan, setActivePlan] = useState(null);
  const [activeTab, setActiveTab] = useState('1');

  useEffect(() => {
    axios.get('/admin/license')
      .then(res => {
        if (res.data?.plan) {
          const plan = res.data.plan;
          setActivePlan(plan);
          if (!plan.has_attendance) {
            setActiveTab('2');
          }
        }
      })
      .catch(() => {});
  }, []);

  const items = [
    {
      key: '1',
      label: (<span><ClockCircleOutlined /> Rekap Absensi</span>),
      children: <AttendanceList />,
    },
    {
      key: '2',
      label: (<span><MoneyCollectOutlined /> Penggajian (Payroll)</span>),
      children: <PayrollList />,
    },
  ];

  const filteredItems = items.filter(item => {
    if (item.key === '1') {
      return activePlan ? activePlan.has_attendance : true;
    }
    return true;
  });

  return (
    <Card bordered={false} title="Absensi & Payroll Karyawan">
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={filteredItems} />
    </Card>
  );
}
