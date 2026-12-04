import React, { useState } from 'react';
import { Card, Typography, Row, Col, Space, Tag, Tabs, Collapse, Alert, Divider, Button, Timeline, Statistic, message } from 'antd';
import {
  RocketOutlined,
  ApiOutlined,
  CopyOutlined,
  CheckCircleOutlined,
  CarOutlined,
  ShopOutlined,
  DollarOutlined,
  CodeOutlined,
  DatabaseOutlined,
  NotificationOutlined,
  ThunderboltOutlined,
  SendOutlined,
  SafetyCertificateOutlined,
  BookOutlined,
  AuditOutlined
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;
const { TabPane } = Tabs;
const { Panel } = Collapse;

export default function DeliveryIntegrationGuide() {
  const [activeTab, setActiveTab] = useState('prompt');

  const copyToClipboard = (text, label = 'Teks') => {
    navigator.clipboard.writeText(text);
    message.success(`${label} berhasil disalin ke clipboard!`);
  };

  const PROMPT_DELIVERY_APP = `### SYSTEM CONTEXT & INTEGRATION SPECIFICATION:
Saya sedang mengembangkan aplikasi Delivery Online (Boy Delivery / Food Delivery).
Aplikasi ini terhubung langsung dengan POS InKasir via REST API.

Tolong implementasikan modul integrasi restoran dan pemesanan makanan dengan aturan berikut:

1. FLOW SINKRONISASI RESTORAN:
   - Ambil daftar resto mitra makanan aktif via:
     GET https://api.inkasir.com/api/v1/delivery/merchants?lat={latitude}&lng={longitude}&radius_km=10
   - Ambil menu makanan dari resto yang dipilih via:
     GET https://api.inkasir.com/api/v1/delivery/merchants/{merchant_id}/menu
   - Hanya tampilkan produk dengan \`is_available = true\` dan stok > 0.

2. FLOW CHECKOUT MAKANAN:
   - Ketika customer selesai memilih menu dan konfirmasi pembayaran:
     Kirim HTTP POST ke:
     URL: https://api.inkasir.com/api/v1/delivery/orders
     Headers:
       Authorization: Bearer <DELIVERY_PARTNER_API_KEY>
       Content-Type: application/json
     Body JSON:
       {
         "merchant_id": 12,
         "delivery_order_number": "BOY-DELIVERY-2026-0099",
         "customer": {
           "name": "Budi Santoso",
           "phone": "081234567890",
           "address": "Jl. Melati No. 10",
           "notes": "Pagar warna hitam"
         },
         "driver": {
           "name": "Rian (Driver #12)",
           "phone": "089876543210"
         },
         "items": [
           {
             "product_id": 101,
             "quantity": 2,
             "price": 25000,
             "variant_id": 1,
             "notes": "Sambal dipisah ya"
           }
         ],
         "financial_summary": {
           "food_subtotal": 50000,
           "platform_fee": 2000,
           "delivery_fee": 10000,
           "merchant_commission_rate": 0.10,
           "merchant_net_revenue": 45000,
           "payment_method": "ONLINE_WALLET",
           "payment_status": "PAID"
         }
       }

3. FLOW STATUS PESANAN (LIFECYCLE):
   Sediakan webhook endpoint di aplikasi delivery: POST /api/webhooks/inkasir-order-status
   Untuk menerima perubahan status dari resto InKasir:
   - PENDING_CONFIRMATION : Pesanan terkirim ke kasir resto, menunggu kasir klik "Terima".
   - PREPARING            : Kasir resto konfirmasi, makanan sedang dimasak (notifikasi customer & carikan driver).
   - READY_FOR_PICKUP     : Makanan sudah selesai dibungkus, siap diambil oleh driver delivery.
   - COMPLETED            : Driver telah mengantarkan makanan ke customer.
   - REJECTED             : Resto menolak pesanan (stok habis/tutup), trigger auto-refund saldo customer.

Pastikan UI aplikasi delivery menampilkan estimasi waktu memasak dari resto dan tracking status secara real-time.`;

  const JSON_MERCHANTS_EXAMPLE = `{
  "status": "success",
  "data": [
    {
      "merchant_id": 12,
      "name": "Ayam Geprek Juara",
      "slug": "ayam-geprek-juara",
      "logo_url": "https://api.inkasir.com/storage/logos/resto1.jpg",
      "address": "Jl. Sudirman No. 45",
      "latitude": -6.2088,
      "longitude": 106.8456,
      "distance_km": 1.2,
      "is_open": true,
      "rating": 4.8
    }
  ]
}`;

  const JSON_MENU_EXAMPLE = `{
  "status": "success",
  "merchant": {
    "merchant_id": 12,
    "name": "Ayam Geprek Juara"
  },
  "categories": [
    {
      "id": 1,
      "name": "Makanan Utama",
      "items": [
        {
          "product_id": 101,
          "name": "Paket Ayam Geprek Sambal Bawang",
          "description": "Nasi + Ayam Geprek + Sambal Bawang + Lalapan",
          "price": 25000,
          "image_url": "https://api.inkasir.com/storage/products/geprek.jpg",
          "is_available": true,
          "stock": 50,
          "variants": [
            { "id": 1, "name": "Level 1 (Sedang)", "extra_price": 0 },
            { "id": 2, "name": "Level 5 (Super Pedas)", "extra_price": 2000 }
          ]
        }
      ]
    }
  ]
}`;

  const JSON_ORDER_REQUEST = `{
  "merchant_id": 12,
  "delivery_order_number": "BOY-DELIVERY-2026-0099",
  "customer": {
    "name": "Budi Santoso",
    "phone": "081234567890",
    "address": "Jl. Melati No. 10",
    "notes": "Pagar warna hitam"
  },
  "driver": {
    "name": "Rian (Driver #12)",
    "phone": "089876543210"
  },
  "items": [
    {
      "product_id": 101,
      "quantity": 2,
      "price": 25000,
      "variant_id": 1,
      "notes": "Sambal dipisah ya"
    }
  ],
  "financial_summary": {
    "food_subtotal": 50000,
    "platform_fee": 2000,
    "delivery_fee": 10000,
    "merchant_commission_rate": 0.10,
    "merchant_net_revenue": 45000,
    "payment_method": "ONLINE_WALLET",
    "payment_status": "PAID"
  }
}`;

  return (
    <div style={{ padding: '4px 0' }}>
      {/* Header Banner */}
      <Card
        style={{
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          borderRadius: 16,
          marginBottom: 24,
          border: '1px solid #334155',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
        }}
      >
        <Row align="middle" justify="space-between" gutter={[16, 16]}>
          <Col xs={24} md={16}>
            <Space orientation="vertical" size={4}>
              <Space>
                <Tag color="#10B981" icon={<ThunderboltOutlined />} style={{ borderRadius: 6, fontWeight: 600 }}>
                  REST API & REALTIME WEBHOOK
                </Tag>
                <Tag color="#3B82F6" style={{ borderRadius: 6 }}>
                  INTEGRASI BOY DELIVERY
                </Tag>
              </Space>
              <Title level={3} style={{ color: '#fff', margin: '8px 0 4px 0' }}>
                <CarOutlined style={{ marginRight: 10, color: '#10B981' }} />
                Panduan Integrasi Aplikasi Delivery Online ➔ InKasir POS
              </Title>
              <Text style={{ color: '#94a3b8', fontSize: 14 }}>
                Spesifikasi teknis, alur sinkronisasi menu resto makanan, notifikasi order masuk kasir, dan isolasi laporan keuangan.
              </Text>
            </Space>
          </Col>
          <Col xs={24} md={8} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              size="large"
              icon={<CopyOutlined />}
              onClick={() => copyToClipboard(PROMPT_DELIVERY_APP, 'Master Prompt AI')}
              style={{
                backgroundColor: '#10B981',
                borderColor: '#10B981',
                borderRadius: 8,
                fontWeight: 600,
                height: 44,
              }}
            >
              Salin Master Prompt AI
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Quick Summary Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card style={{ borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <Statistic
              title={<span style={{ color: '#64748b' }}>Filter Kategori</span>}
              value="Kuliner / Makanan"
              prefix={<ShopOutlined style={{ color: '#3B82F6' }} />}
              valueStyle={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>Hanya resto makanan yang tampil</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card style={{ borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <Statistic
              title={<span style={{ color: '#64748b' }}>Notifikasi Kasir</span>}
              value="Real-time Audio"
              prefix={<NotificationOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>Pop-up + Suara pesanan masuk</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card style={{ borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <Statistic
              title={<span style={{ color: '#64748b' }}>Status Pesanan</span>}
              value="5 Tahap Lifecycle"
              prefix={<ThunderboltOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>Pending ➔ Masak ➔ Pickup ➔ Done</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card style={{ borderRadius: 12, border: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <Statistic
              title={<span style={{ color: '#64748b' }}>Pembukuan Kas</span>}
              value="100% Terisolasi"
              prefix={<DollarOutlined style={{ color: '#8B5CF6' }} />}
              valueStyle={{ fontSize: 18, fontWeight: 700, color: '#1e293b' }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>Ongkir & komisi terpisah rapi</Text>
          </Card>
        </Col>
      </Row>

      {/* Main Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        type="card"
        style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e2e8f0' }}
      >
        {/* Tab 1: Master Prompt AI */}
        <TabPane
          tab={
            <span>
              <RocketOutlined style={{ marginRight: 6 }} />
              Master Prompt AI (Copy-Paste)
            </span>
          }
          key="prompt"
        >
          <Alert
            message="Petunjuk Penggunaan Prompt"
            description="Salin teks prompt di bawah ini lalu kirimkan ke AI Assistant (ChatGPT/Claude/Gemini/Antigravity) saat Anda sedang mengoding aplikasi Delivery Online Anda. Prompt ini sudah mencakup spesifikasi data, endpoint, alur status, dan webhook."
            type="info"
            showIcon
            style={{ marginBottom: 16, borderRadius: 8 }}
          />

          <Card
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span><CodeOutlined style={{ marginRight: 8, color: '#10B981' }} /> Prompt Siap Pakai untuk AI / Developer App Delivery</span>
                <Button
                  type="primary"
                  icon={<CopyOutlined />}
                  onClick={() => copyToClipboard(PROMPT_DELIVERY_APP, 'Prompt')}
                  style={{ backgroundColor: '#10B981', borderColor: '#10B981', borderRadius: 6 }}
                >
                  Salin Prompt
                </Button>
              </div>
            }
            style={{ borderRadius: 8, background: '#1e293b', color: '#f8fafc' }}
          >
            <pre style={{ color: '#a7f3d0', fontSize: 13, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'monospace', margin: 0 }}>
              {PROMPT_DELIVERY_APP}
            </pre>
          </Card>
        </TabPane>

        {/* Tab 2: Dokumentasi API Endpoint */}
        <TabPane
          tab={
            <span>
              <ApiOutlined style={{ marginRight: 6 }} />
              Spesifikasi API Endpoint
            </span>
          }
          key="endpoints"
        >
          <Collapse defaultActiveKey={['1', '2', '3']} style={{ background: '#fff', borderRadius: 8 }}>
            {/* Endpoint 1 */}
            <Panel
              header={
                <Space>
                  <Tag color="green" style={{ fontWeight: 700 }}>GET</Tag>
                  <Text strong>/api/v1/delivery/merchants</Text>
                  <Text type="secondary">- Mengambil daftar resto makanan aktif terdekat</Text>
                </Space>
              }
              key="1"
            >
              <Paragraph>
                <Text strong>Query Parameters:</Text>
                <ul>
                  <li><code>lat</code> (float, optional) - Latitude posisi customer.</li>
                  <li><code>lng</code> (float, optional) - Longitude posisi customer.</li>
                  <li><code>radius_km</code> (int, optional, default: 10) - Jarak maksimal resto.</li>
                </ul>
              </Paragraph>
              <Text strong>Contoh Response JSON:</Text>
              <Card style={{ background: '#0f172a', borderRadius: 8, marginTop: 8 }}>
                <pre style={{ color: '#38bdf8', fontSize: 12, margin: 0 }}>
                  {JSON_MERCHANTS_EXAMPLE}
                </pre>
              </Card>
            </Panel>

            {/* Endpoint 2 */}
            <Panel
              header={
                <Space>
                  <Tag color="green" style={{ fontWeight: 700 }}>GET</Tag>
                  <Text strong>/api/v1/delivery/merchants/{'{merchant_id}'}/menu</Text>
                  <Text type="secondary">- Mengambil katalog menu resto</Text>
                </Space>
              }
              key="2"
            >
              <Text strong>Contoh Response JSON:</Text>
              <Card style={{ background: '#0f172a', borderRadius: 8, marginTop: 8 }}>
                <pre style={{ color: '#38bdf8', fontSize: 12, margin: 0 }}>
                  {JSON_MENU_EXAMPLE}
                </pre>
              </Card>
            </Panel>

            {/* Endpoint 3 */}
            <Panel
              header={
                <Space>
                  <Tag color="blue" style={{ fontWeight: 700 }}>POST</Tag>
                  <Text strong>/api/v1/delivery/orders</Text>
                  <Text type="secondary">- Kirim pesanan baru customer ke resto InKasir</Text>
                </Space>
              }
              key="3"
            >
              <Text strong>Request Body JSON:</Text>
              <Card style={{ background: '#0f172a', borderRadius: 8, marginTop: 8 }}>
                <pre style={{ color: '#34d399', fontSize: 12, margin: 0 }}>
                  {JSON_ORDER_REQUEST}
                </pre>
              </Card>
            </Panel>
          </Collapse>
        </TabPane>

        {/* Tab 3: Alur Keuangan & Pembukuan */}
        <TabPane
          tab={
            <span>
              <DollarOutlined style={{ marginRight: 6 }} />
              Skema Keuangan (Tanpa Selisih Kas)
            </span>
          }
          key="finance"
        >
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Card title="Pemisahan Komponen Dana" style={{ borderRadius: 8, height: '100%' }}>
                <Timeline
                  items={[
                    {
                      color: 'green',
                      children: (
                        <div>
                          <Text strong>Subtotal Makanan (Gross Food Sales)</Text>
                          <br />
                          <Text type="secondary">Rp 50.000 tercatat sebagai omset penjualan resto di InKasir.</Text>
                        </div>
                      ),
                    },
                    {
                      color: 'blue',
                      children: (
                        <div>
                          <Text strong>Ongkos Kirim (Delivery Fee)</Text>
                          <br />
                          <Text type="secondary">Rp 10.000 menjadi hak Driver / Aplikasi Delivery, TIDAK masuk ke laporan omset kasir resto.</Text>
                        </div>
                      ),
                    },
                    {
                      color: 'orange',
                      children: (
                        <div>
                          <Text strong>Potongan Komisi Platform (Service Fee)</Text>
                          <br />
                          <Text type="secondary">Misal 10% (Rp 5.000) tercatat sebagai potongan komisi platform delivery.</Text>
                        </div>
                      ),
                    },
                    {
                      color: 'purple',
                      children: (
                        <div>
                          <Text strong>Net Settlement Resto</Text>
                          <br />
                          <Text type="secondary">Rp 45.000 adalah saldo bersih yang akan dicairkan ke rekening resto.</Text>
                        </div>
                      ),
                    },
                  ]}
                />
              </Card>
            </Col>

            <Col xs={24} md={12}>
              <Card title="Rekap Kas Harian (End of Day)" style={{ borderRadius: 8, height: '100%' }}>
                <Alert
                  type="success"
                  showIcon
                  message="Laci Uang Kasir Tidak Terganggu"
                  description="Transaksi delivery otomatis diberi label metode pembayaran 'ONLINE_DELIVERY'. Kasir tidak perlu memasukkan uang fisik ke laci kasir, sehingga pencatatan kas fisik saat tutup kasir di malam hari tetap 100% akurat dan seimbang."
                  style={{ marginBottom: 16 }}
                />
                <Divider />
                <Text strong>Filter Laporan di InKasir Admin:</Text>
                <ul>
                  <li><strong>Semua Penjualan</strong> (Kasir Offline + Delivery Online)</li>
                  <li><strong>Kasir Offline</strong> (Dine-in / Takeaway)</li>
                  <li><strong>Channel Delivery Online</strong> (Pemesanan dari Boy Delivery)</li>
                </ul>
              </Card>
            </Col>
          </Row>
        </TabPane>

        {/* Tab 4: Diagram Alur Real-time */}
        <TabPane
          tab={
            <span>
              <ThunderboltOutlined style={{ marginRight: 6 }} />
              Siklus Status Pesanan (State Machine)
            </span>
          }
          key="lifecycle"
        >
          <Card style={{ borderRadius: 8 }}>
            <Timeline
              mode="left"
              items={[
                {
                  label: 'Step 1',
                  color: 'gray',
                  children: (
                    <div>
                      <Tag color="default">PENDING_CONFIRMATION</Tag>
                      <br />
                      <Text>Customer checkout di App Delivery. InKasir membunyikan suara ringtone pesanan baru.</Text>
                    </div>
                  ),
                },
                {
                  label: 'Step 2',
                  color: 'blue',
                  children: (
                    <div>
                      <Tag color="blue">PREPARING (Sedang Dimasak)</Tag>
                      <br />
                      <Text>Kasir InKasir menekan tombol "Terima Pesanan". Struk otomatis tercetak ke dapur. App Delivery mulai mencari driver terdekat.</Text>
                    </div>
                  ),
                },
                {
                  label: 'Step 3',
                  color: 'orange',
                  children: (
                    <div>
                      <Tag color="orange">READY_FOR_PICKUP (Siap Diambil)</Tag>
                      <br />
                      <Text>Dapur selesai memasak dan kasir menekan "Pesanan Siap". Driver tiba di resto dan mengambil bungkusan makanan.</Text>
                    </div>
                  ),
                },
                {
                  label: 'Step 4',
                  color: 'green',
                  children: (
                    <div>
                      <Tag color="green">COMPLETED (Selesai)</Tag>
                      <br />
                      <Text>Driver menyerahkan makanan ke customer. Saldo otomatis terselesaikan dan laporan kasir diperbarui.</Text>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        </TabPane>
      </Tabs>
    </div>
  );
}
