import React, { useState, useEffect } from 'react';
import { Card, Tabs, Form, Input, InputNumber, Switch, Button, Row, Col, Alert, message, Spin } from 'antd';
import { ClockCircleOutlined, MoneyCollectOutlined, SettingOutlined, SaveOutlined } from '@ant-design/icons';
import AttendanceList from './AttendanceList';
import PayrollList from './PayrollList';
import axios from 'axios';

export default function AttendancePayrollPage() {
  const [activePlan, setActivePlan] = useState(null);
  const [activeTab, setActiveTab] = useState('1');
  const [attendanceForm] = Form.useForm();
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    // Fetch license/plan info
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

    // Fetch attendance settings
    setLoadingSettings(true);
    axios.get('/admin/store-settings')
      .then(res => {
        const s = res.data?.settings || {};
        attendanceForm.setFieldsValue({
          attendance_require_location: s.attendance_require_location ?? false,
          attendance_require_selfie:   s.attendance_require_selfie   ?? false,
          attendance_location_lat:     s.attendance_location_lat     ?? '',
          attendance_location_lng:     s.attendance_location_lng     ?? '',
          attendance_location_radius:  s.attendance_location_radius  ?? 100,
          attendance_clock_in_enabled: s.attendance_clock_in_enabled ?? false,
          attendance_clock_in_start:   s.attendance_clock_in_start   ?? '07:00',
          attendance_clock_in_end:     s.attendance_clock_in_end     ?? '10:00',
          attendance_clock_out_start:  s.attendance_clock_out_start  ?? '16:00',
          attendance_clock_out_end:    s.attendance_clock_out_end    ?? '20:00',
        });
      })
      .catch(() => {})
      .finally(() => setLoadingSettings(false));
  }, [attendanceForm]);

  const handleSaveSettings = async (values) => {
    setSavingSettings(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan absensi berhasil disimpan!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSavingSettings(false);
    }
  };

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
    {
      key: '3',
      label: (<span><SettingOutlined /> Pengaturan Absensi</span>),
      children: (
        <Spin spinning={loadingSettings}>
          <Form
            form={attendanceForm}
            layout="vertical"
            onFinish={handleSaveSettings}
            style={{ maxWidth: 800, marginTop: 16 }}
          >
            <Alert
              type="info"
              showIcon
              message="Aturan Presensi Karyawan"
              description="Atur kewajiban lokasi GPS, radius toleransi, selfie, serta jam operasional untuk absensi masuk & keluar karyawan."
              style={{ marginBottom: 24 }}
            />

            <Row gutter={24}>
              <Col xs={24} md={12}>
                <Card
                  size="small"
                  style={{ borderRadius: 12, marginBottom: 16, border: '1px solid #bfdbfe', background: '#eff6ff' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 6px' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>📍 Wajibkan Lokasi Akurat (GPS)</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Karyawan harus membagikan lokasi GPS saat absen di mobile app.</div>
                    </div>
                    <Form.Item name="attendance_require_location" valuePropName="checked" style={{ margin: 0 }}>
                      <Switch checkedChildren="YA" unCheckedChildren="TIDAK" />
                    </Form.Item>
                  </div>
                </Card>

                <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.attendance_require_location !== currentValues.attendance_require_location}>
                  {({ getFieldValue }) => getFieldValue('attendance_require_location') && (
                    <Card size="small" style={{ borderRadius: 12, marginBottom: 16, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                      <div style={{ padding: '8px 4px' }}>
                        <strong style={{ display: 'block', marginBottom: 12, color: '#475569' }}>Koordinat Lokasi Toko:</strong>
                        <Row gutter={12}>
                          <Col span={12}>
                            <Form.Item name="attendance_location_lat" label="Latitude" rules={[{ required: true, message: 'Wajib!' }]}>
                              <Input placeholder="Contoh: -6.2088" />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="attendance_location_lng" label="Longitude" rules={[{ required: true, message: 'Wajib!' }]}>
                              <Input placeholder="Contoh: 106.8456" />
                            </Form.Item>
                          </Col>
                        </Row>
                        <Form.Item name="attendance_location_radius" label="Radius Toleransi (Meter)" rules={[{ required: true, message: 'Wajib!' }]}>
                          <InputNumber style={{ width: '100%' }} min={10} max={5000} placeholder="Default: 100" />
                        </Form.Item>
                        <Button 
                          type="dashed" 
                          block 
                          style={{ marginTop: 8 }}
                          onClick={() => {
                            if (navigator.geolocation) {
                              navigator.geolocation.getCurrentPosition(
                                (position) => {
                                  attendanceForm.setFieldsValue({
                                    attendance_location_lat: position.coords.latitude,
                                    attendance_location_lng: position.coords.longitude,
                                  });
                                  message.success('Berhasil mendeteksi lokasi browser!');
                                },
                                (err) => {
                                  message.error('Gagal mendapatkan lokasi browser. Pastikan izin lokasi aktif.');
                                }
                              );
                            } else {
                              message.error('Browser tidak mendukung Geolocation.');
                            }
                          }}
                        >
                          Ambil Lokasi Browser Saat Ini
                        </Button>
                      </div>
                    </Card>
                  )}
                </Form.Item>
              </Col>

              <Col xs={24} md={12}>
                <Card
                  size="small"
                  style={{ borderRadius: 12, marginBottom: 16, border: '1px solid #fed7aa', background: '#fff7ed' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 6px' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>📸 Wajibkan Foto Selfie</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Karyawan harus mengambil foto selfie saat absen di mobile app.</div>
                    </div>
                    <Form.Item name="attendance_require_selfie" valuePropName="checked" style={{ margin: 0 }}>
                      <Switch checkedChildren="YA" unCheckedChildren="TIDAK" />
                    </Form.Item>
                  </div>
                </Card>

                <Card
                  size="small"
                  style={{ borderRadius: 12, marginBottom: 16, border: '1px solid #e2e8f0', background: '#f8fafc' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 6px', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>⏰ Jam Mulai & Tutup Absen</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Batasi rentang waktu absensi karyawan.</div>
                    </div>
                    <Form.Item name="attendance_clock_in_enabled" valuePropName="checked" style={{ margin: 0 }}>
                      <Switch checkedChildren="YA" unCheckedChildren="TIDAK" />
                    </Form.Item>
                  </div>
                </Card>

                <Form.Item noStyle shouldUpdate={(prevValues, currentValues) => prevValues.attendance_clock_in_enabled !== currentValues.attendance_clock_in_enabled}>
                  {({ getFieldValue }) => getFieldValue('attendance_clock_in_enabled') && (
                    <Card size="small" style={{ borderRadius: 12, marginBottom: 16, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                      <div style={{ padding: '8px 4px' }}>
                        <strong style={{ display: 'block', marginBottom: 12, color: '#475569' }}>Batas Waktu Absen Masuk (Clock In):</strong>
                        <Row gutter={12}>
                          <Col span={12}>
                            <Form.Item name="attendance_clock_in_start" label="Jam Mulai" rules={[{ required: true, message: 'Wajib!' }]}>
                              <Input placeholder="07:00" />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="attendance_clock_in_end" label="Jam Tutup" rules={[{ required: true, message: 'Wajib!' }]}>
                              <Input placeholder="10:00" />
                            </Form.Item>
                          </Col>
                        </Row>

                        <strong style={{ display: 'block', margin: '12px 0', color: '#475569' }}>Batas Waktu Absen Keluar (Clock Out):</strong>
                        <Row gutter={12}>
                          <Col span={12}>
                            <Form.Item name="attendance_clock_out_start" label="Jam Mulai" rules={[{ required: true, message: 'Wajib!' }]}>
                              <Input placeholder="16:00" />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="attendance_clock_out_end" label="Jam Tutup" rules={[{ required: true, message: 'Wajib!' }]}>
                              <Input placeholder="20:00" />
                            </Form.Item>
                          </Col>
                        </Row>
                      </div>
                    </Card>
                  )}
                </Form.Item>
              </Col>
            </Row>

            <Form.Item style={{ marginTop: 12 }}>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={savingSettings}
                size="large"
                style={{ width: '100%', height: 48, borderRadius: 8, background: '#1d4ed8', borderColor: '#1d4ed8', fontWeight: 700 }}
              >
                Simpan Aturan Absensi
              </Button>
            </Form.Item>
          </Form>
        </Spin>
      )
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
