import React from 'react';
import { Card, Table, Typography, Tag, Row, Col, Alert, Timeline, Divider, Badge } from 'antd';
import {
  LineChartOutlined,
  CheckCircleOutlined,
  ThunderboltOutlined,
  ArrowRightOutlined,
  InfoCircleOutlined,
  BulbOutlined,
  SafetyOutlined
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;

export default function CompetitorAnalysis() {
  const competitorColumns = [
    {
      title: 'Fitur / Parameter',
      dataIndex: 'feature',
      key: 'feature',
      render: (text) => <Text strong style={{ color: '#2A1C15' }}>{text}</Text>,
    },
    {
      title: 'Kasir Pintar Free',
      dataIndex: 'kpFree',
      key: 'kpFree',
      render: (text) => <Text type="secondary">{text}</Text>,
    },
    {
      title: 'Kasir Pintar Pro (Rp 55.500/bln)',
      dataIndex: 'kpPro',
      key: 'kpPro',
      render: (text) => <Text style={{ color: '#2563EB', fontWeight: '500' }}>{text}</Text>,
    },
    {
      title: 'Pemetaan InKasir Saat Ini',
      dataIndex: 'inkasir',
      key: 'inkasir',
      render: (item) => (
        <div>
          <Tag color={item.color} style={{ fontWeight: 'bold', marginBottom: 4 }}>
            {item.status}
          </Tag>
          <div style={{ fontSize: 12, color: '#475569' }}>{item.desc}</div>
        </div>
      ),
    },
  ];

  const competitorData = [
    {
      key: '1',
      feature: 'Biaya',
      kpFree: 'Gratis selamanya',
      kpPro: 'Mulai dari Rp 55.500/bulan',
      inkasir: {
        status: 'DIDUKUNG',
        color: 'success',
        desc: 'InKasir mendukung pembuatan paket harga langganan (Free, Lite, Premium) secara dinamis dari database.',
      },
    },
    {
      key: '2',
      feature: 'Kapasitas Barang',
      kpFree: 'Maksimal 1.000 item',
      kpPro: 'Maksimal 10.000 item',
      inkasir: {
        status: 'DIDUKUNG',
        color: 'success',
        desc: 'Bisa disetel via properti `max_products` di database. Controller otomatis membatasi jika kuota penuh.',
      },
    },
    {
      key: '3',
      feature: 'Manajemen Akun',
      kpFree: '1 Perangkat',
      kpPro: '6 Akun (1 Owner, 5 Staf) Multi-perangkat',
      inkasir: {
        status: 'DIDUKUNG',
        color: 'success',
        desc: 'Bisa dibatasi via `max_users` di model subscription plan. Pemilik toko dibatasi membuat akun staf/kasir.',
      },
    },
    {
      key: '4',
      feature: 'Manajemen Staf',
      kpFree: 'Tidak ada',
      kpPro: 'Hak akses (role) dan kontrol remote',
      inkasir: {
        status: 'LEBIH UNGGUL',
        color: 'purple',
        desc: 'InKasir memiliki Role & Permission yang sangat detail untuk setiap modul (kasir, supervisor, dll).',
      },
    },
    {
      key: '5',
      feature: 'Cetak Struk',
      kpFree: 'Ada batas, watermark kompetitor',
      kpPro: 'Bebas kustomisasi struk, tanpa batas',
      inkasir: {
        status: 'LEBIH UNGGUL',
        color: 'purple',
        desc: 'Tanpa batasan cetak. Struk InKasir juga bisa dikirim gratis via WhatsApp Gateway terintegrasi.',
      },
    },
    {
      key: '6',
      feature: 'Laporan Keuangan',
      kpFree: 'Penjualan dasar terbatas',
      kpPro: 'Lengkap (Laba Rugi, Transaksi, dll)',
      inkasir: {
        status: 'LEBIH UNGGUL',
        color: 'purple',
        desc: 'InKasir memiliki laporan keuangan komprehensif, log transaksi offline-sync, ditambah modul AI Analyst.',
      },
    },
    {
      key: '7',
      feature: 'Absensi & Payroll',
      kpFree: 'Tidak ada',
      kpPro: 'Tidak ada (atau harus beli add-on lain)',
      inkasir: {
        status: 'SANGAT UNGGUL',
        color: 'gold',
        desc: 'InKasir memiliki sistem Absensi Selfie GPS Geofencing (radius toko) dan laporan Gaji Karyawan terintegrasi.',
      },
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ color: '#2A1C15', margin: 0 }}>
          <LineChartOutlined style={{ marginRight: 8, color: '#f06209' }} />
          Analisis Kompetitor & Rencana Paket Lisensi
        </Title>
        <Paragraph style={{ color: '#64748B', marginTop: 4 }}>
          Pemetaan fitur dan perbandingan komparatif paket harga InKasir dengan kompetitor utama (Kasir Pintar).
        </Paragraph>
      </div>

      <Row gutter={[24, 24]}>
        {/* Table Comparison */}
        <Col span={24}>
          <Card 
            title={<span style={{ fontWeight: '800', color: '#2A1C15' }}><ThunderboltOutlined style={{ color: '#f06209' }} /> Tabel Perbandingan Fitur</span>}
            bordered={false} 
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
          >
            <Table 
              columns={competitorColumns} 
              dataSource={competitorData} 
              pagination={false} 
              bordered
            />
          </Card>
        </Col>

        {/* Readiness Section */}
        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ fontWeight: '800', color: '#2A1C15' }}><SafetyOutlined style={{ color: '#f06209' }} /> Kesiapan Fitur Paket InKasir Saat Ini</span>}
            bordered={false} 
            style={{ borderRadius: 16, height: '100%', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
          >
            <Alert
              message={<span style={{ fontWeight: 'bold' }}>100% Siap Digunakan Secara Teknis</span>}
              description="Backend InKasir telah memiliki kolom kontrol batasan lisensi yang lengkap pada model SubscriptionPlan."
              type="success"
              showIcon
              style={{ marginBottom: 20, borderRadius: 12 }}
            />

            <Paragraph>
              Struktur tabel database InKasir saat ini mendukung penuh limitasi sebagai berikut:
            </Paragraph>

            <ul style={{ paddingLeft: 20, lineHeight: '2.2' }}>
              <li><Text strong>Limitasi Barang/Produk:</Text> Kolom <Text code>max_products</Text> membatasi penambahan produk baru secara otomatis di sisi API Controller.</li>
              <li><Text strong>Limitasi Cabang/Outlet:</Text> Kolom <Text code>max_branches</Text> membatasi pembuatan cabang master oleh admin tenant.</li>
              <li><Text strong>Limitasi Akun/Staf:</Text> Kolom <Text code>max_users</Text> membatasi jumlah akun pengguna (kasir/staf) yang didaftarkan.</li>
              <li><Text strong>Akses Fitur Terpisah:</Text> Kolom Boolean seperti <Text code>has_ppob</Text>, <Text code>has_employee</Text> (Absensi), dan <Text code>has_ai_analyst</Text> menentukan hak akses modul.</li>
            </ul>
          </Card>
        </Col>

        {/* Action Guide */}
        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ fontWeight: '800', color: '#2A1C15' }}><BulbOutlined style={{ color: '#f06209' }} /> Panduan Konfigurasi Paket</span>}
            bordered={false} 
            style={{ borderRadius: 16, height: '100%', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
          >
            <Paragraph>
              Sebagai Superadmin, Anda dapat menerapkan skema harga kompetitif ini langsung melalui panel admin:
            </Paragraph>

            <Timeline 
              style={{ marginTop: 20 }}
              items={[
                {
                  color: 'orange',
                  children: (
                    <div>
                      <Text strong>Langkah 1: Masuk Menu Paket Langganan</Text>
                      <p style={{ color: '#64748B', fontSize: 13, marginTop: 4 }}>
                        Buka menu <Text strong style={{ color: '#f06209' }}>Paket Langganan</Text> di sidebar bisnis monetisasi superadmin.
                      </p>
                    </div>
                  )
                },
                {
                  color: 'green',
                  children: (
                    <div>
                      <Text strong>Langkah 2: Daftarkan Paket Free (Starter)</Text>
                      <p style={{ color: '#64748B', fontSize: 13, marginTop: 4 }}>
                        Buat/edit paket <Text code>starter</Text> dengan <Text code>max_products: 1000</Text>, <Text code>max_branches: 1</Text>, <Text code>max_users: 1</Text>, dan nonaktifkan fitur absensi/AI.
                      </p>
                    </div>
                  )
                },
                {
                  color: 'blue',
                  children: (
                    <div>
                      <Text strong>Langkah 3: Daftarkan Paket Lite / Basic (Rp 49K)</Text>
                      <p style={{ color: '#64748B', fontSize: 13, marginTop: 4 }}>
                        Tambahkan paket baru dengan <Text code>max_products: 10000</Text>, <Text code>max_users: 6</Text>, dan aktifkan modul FnB & QRIS.
                      </p>
                    </div>
                  )
                },
                {
                  color: 'purple',
                  children: (
                    <div>
                      <Text strong>Langkah 4: Daftarkan Paket Premium Pro (Rp 149K)</Text>
                      <p style={{ color: '#64748B', fontSize: 13, marginTop: 4 }}>
                        Setel paket premium dengan kapasitas tanpa batas (misal: 99999) dan aktifkan seluruh modul premium (Absensi GPS, Payroll, WhatsApp, AI Analyst).
                      </p>
                    </div>
                  )
                }
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
