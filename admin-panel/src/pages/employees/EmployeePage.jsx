import React from 'react';
import { Card, Tabs } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import EmployeeList from './EmployeeList';
import JobPositionList from './JobPositionList';

export default function EmployeePage() {
  const items = [
    {
      key: '1',
      label: (<span><UserOutlined /> Data Karyawan</span>),
      children: <EmployeeList />,
    },
    {
      key: '2',
      label: (<span>Master Jabatan</span>),
      children: <JobPositionList />,
    },
  ];

  return (
    <Card bordered={false} title="HR & Manajemen Karyawan">
      <Tabs defaultActiveKey="1" items={items} />
    </Card>
  );
}
