import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, Switch, Select, InputNumber, Row, Col, Space, Typography, Divider, message, Alert } from 'antd';
import { GiftOutlined, SaveOutlined, InfoCircleOutlined, StarOutlined } from '@ant-design/icons';
import axios from 'axios';

const { Title, Text, Paragraph } = Typography;

export default function LoyaltyPoints() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [config, setConfig] = useState(null);
  const [savingConfig, setSavingConfig] = useState(false);

  // Watch form fields for live simulation card updates
  const watchRedeemRate = Form.useWatch('redeem_rate', form) ?? 1000;
  const watchMaxRedeemPercent = Form.useWatch('max_redeem_percent', form) ?? 100;

  const calculatedDeduction = Math.min(
    (150000 * watchMaxRedeemPercent) / 100,
    50 * watchRedeemRate
  );

  // Load points config
  const loadData = async () => {
    setLoading(true);
    try {
      const configRes = await axios.get('/admin/point-config');
      setConfig(configRes.data);
      form.setFieldsValue(configRes.data);
    } catch (err) {
      console.error(err);
      message.error('Gagal memuat data loyalty & points');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveConfig = async (values) => {
    setSavingConfig(true);
    try {
      const { data } = await axios.put('/admin/point-config', values);
      message.success('Konfigurasi Poin berhasil disimpan');
      setConfig(data.config);
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Gagal menyimpan konfigurasi');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <Row gutter={24}>
        {/* Left Column: Loyalty & Points Configuration */}
        <Col xs={24} lg={15}>
          <Card 
            bordered={false} 
            title={
              <Space>
                <GiftOutlined style={{ color: '#f59e0b' }} />
                <span>Aturan & Konfigurasi Poin Member</span>
              </Space>
            }
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)', marginBottom: 24 }}
          >
            <Alert
              type="info"
              showIcon
              icon={<InfoCircleOutlined />}
              message="Cara Kerja Poin & Transaksi"
              description="Ketika member terpilih saat checkout POS, sistem otomatis menghitung perolehan poin berdasarkan pembelanjaan mereka, dan memotong poin jika kasir memilih untuk menggunakan poin sebagai potongan pembayaran."
              style={{ marginBottom: 24, borderRadius: 8 }}
            />

            <Form
              form={form}
              layout="vertical"
              onFinish={handleSaveConfig}
              initialValues={{
                is_enabled: false,
                earn_type: 'per_amount',
                earn_value: 10000,
                earn_point: 1,
                min_transaction: 0,
                redeem_rate: 1000,
                allow_redeem: true,
                max_redeem_percent: 100
              }}
            >
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="is_enabled" label="Sistem Poin Member" valuePropName="checked">
                    <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" style={{ backgroundColor: config?.is_enabled ? '#10b981' : undefined }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="allow_redeem" label="Izinkan Penukaran Poin di POS" valuePropName="checked">
                    <Switch checkedChildren="Ya" unCheckedChildren="Tidak" style={{ backgroundColor: config?.allow_redeem ? '#10b981' : undefined }} />
                  </Form.Item>
                </Col>
              </Row>

              <Divider style={{ margin: '12px 0' }} />

              <Title level={5} style={{ marginBottom: 16, color: '#475569' }}>
                <StarOutlined style={{ marginRight: 6 }} />Perhitungan Perolehan Poin (Earn Rules)
              </Title>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="earn_type" label="Metode Perolehan Poin" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="per_amount">Setiap Kelipatan Nominal Belanja</Select.Option>
                      <Select.Option value="per_transaction">Setiap Kali Transaksi</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    noStyle
                    shouldUpdate={(prevValues, currentValues) => prevValues.earn_type !== currentValues.earn_type}
                  >
                    {({ getFieldValue }) => {
                      const earnType = getFieldValue('earn_type');
                      return earnType === 'per_amount' ? (
                        <Form.Item 
                          name="earn_value" 
                          label="Kelipatan Nominal Belanja (IDR)" 
                          rules={[{ required: true, message: 'Nominal wajib diisi' }]}
                        >
                          <InputNumber
                            formatter={(value) => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                            parser={(value) => value.replace(/\Rp\s?|(\.)/g, '')}
                            style={{ width: '100%' }}
                            min={100}
                          />
                        </Form.Item>
                      ) : (
                        <Form.Item label="Perolehan Tetap Per Transaksi" style={{ color: '#94a3b8' }}>
                          <Input value="Poin didapatkan langsung per transaksi" disabled style={{ backgroundColor: '#f1f5f9', color: '#64748b' }} />
                        </Form.Item>
                      );
                    }}
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item 
                    name="earn_point" 
                    label="Jumlah Poin Didapat" 
                    rules={[{ required: true }]}
                    tooltip="Poin yang akan diperoleh member setiap kali syarat nominal terpenuhi."
                  >
                    <InputNumber min={0.1} style={{ width: '100%' }} addonAfter="Poin" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item 
                    name="min_transaction" 
                    label="Pembelanjaan Minimum untuk Poin"
                    tooltip="Member hanya mendapat poin jika total transaksi mencapai atau melebihi nominal ini."
                  >
                    <InputNumber
                      formatter={(value) => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                      parser={(value) => value.replace(/\Rp\s?|(\.)/g, '')}
                      style={{ width: '100%' }}
                      min={0}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Divider style={{ margin: '12px 0' }} />

              <Title level={5} style={{ marginBottom: 16, color: '#475569' }}>
                <GiftOutlined style={{ marginRight: 6 }} />Aturan Penukaran Poin (Redemption Rules)
              </Title>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item 
                    name="redeem_rate" 
                    label="Nilai Tukar Poin (IDR per 1 Poin)" 
                    rules={[{ required: true }]}
                    tooltip="Contoh: Jika diisi 1.000, maka 1 Poin = Potongan Rp 1.000."
                  >
                    <InputNumber
                      formatter={(value) => `Rp ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                      parser={(value) => value.replace(/\Rp\s?|(\.)/g, '')}
                      style={{ width: '100%' }}
                      min={1}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item 
                    name="max_redeem_percent" 
                    label="Maksimal Potongan dari Total Belanja (%)" 
                    rules={[{ required: true }]}
                    tooltip="Membatasi penukaran poin agar maksimal hanya memotong X% dari total struk."
                  >
                    <InputNumber min={1} max={100} style={{ width: '100%' }} addonAfter="%" />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item style={{ marginTop: 24, marginBottom: 0 }}>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  icon={<SaveOutlined />} 
                  loading={savingConfig}
                  size="large"
                  style={{ width: '100%', height: 48, borderRadius: 8, background: '#10b981', borderColor: '#10b981', fontWeight: 700 }}
                >
                  Simpan Aturan Loyalty Poin
                </Button>
              </Form.Item>
            </Form>
          </Card>
        </Col>

        {/* Right Column: Information Guide */}
        <Col xs={24} lg={9}>
          <Card
            bordered={false}
            title={
              <Space>
                <GiftOutlined style={{ color: '#ea580c' }} />
                <span>Simulasi Penukaran Poin</span>
              </Space>
            }
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)', backgroundColor: '#fff8f2', border: '1px solid #ffedd5', marginBottom: 24 }}
          >
            <Paragraph>
              Berikut adalah visualisasi cara kerja sistem poin di kasir saat checkout:
            </Paragraph>
            
            <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #fed7aa', marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Total Belanja Pelanggan</Text>
                <Text strong>Rp 150.000</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Poin Dimiliki Member</Text>
                <Text strong style={{ color: '#ea580c' }}>50 Poin</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Nilai Tukar Poin (1 Poin)</Text>
                <Text strong style={{ color: '#16a34a' }}>Rp {Number(watchRedeemRate).toLocaleString('id-ID')}</Text>
              </div>
              <Divider style={{ margin: '8px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Poin yang Ditukarkan (Maks)</Text>
                <Text strong style={{ color: '#ea580c' }}>50 Poin</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Deduction (Potongan Poin)</Text>
                <Text strong style={{ color: '#dc2626' }}>- Rp {Number(calculatedDeduction).toLocaleString('id-ID')}</Text>
              </div>
              <Divider style={{ margin: '8px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Text strong>Grand Total Bayar</Text>
                <Text strong style={{ color: '#16a34a', fontSize: 16 }}>Rp {Number(Math.max(0, 150000 - calculatedDeduction)).toLocaleString('id-ID')}</Text>
              </div>
            </div>
            
            <Text type="secondary" style={{ fontSize: 11 }}>
              * Pengaturan ini berlaku secara instan dan real-time di seluruh outlet kasir toko Anda.
            </Text>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
