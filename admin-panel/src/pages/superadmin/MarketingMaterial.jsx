import React, { useState } from 'react';
import { Card, Tabs, Typography, Row, Col, Tag, Button, Input, Select, Divider, List, Space, Alert, message } from 'antd';
import { 
  RocketOutlined, 
  VideoCameraOutlined, 
  FileImageOutlined, 
  CopyOutlined, 
  BulbOutlined, 
  CheckCircleOutlined,
  SmileOutlined,
  DollarOutlined,
  LineChartOutlined,
  MobileOutlined,
  GlobalOutlined,
  ShareAltOutlined
} from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;

export default function MarketingMaterial() {
  const [businessType, setBusinessType] = useState('retail');
  const [tone, setTone] = useState('casual');
  const [generatedScript, setGeneratedScript] = useState('');

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    message.success('Teks berhasil disalin ke clipboard!');
  };

  // Dynamic Video Script Templates
  const scripts = {
    retail: {
      casual: {
        hook: "“Pusing ngurusin stok barang yang suka selisih pas akhir bulan?”",
        body: "Kenalin nih, InKasir! Aplikasi kasir pintar yang bikin kelola toko retail jadi super enteng. Tinggal scan barcode pakai kamera HP, stok langsung terpotong otomatis. Nota belanja langsung kirim otomatis lewat WhatsApp pelanggan, gak perlu boros kertas struk lagi!",
        cta: "Yuk upgrade tokomu sekarang! Hubungi admin untuk promo free trial bulan ini!"
      },
      pro: {
        hook: "“Optimalkan efisiensi operasional ritel Anda dengan sistem manajemen berbasis cloud terpadu.”",
        body: "InKasir hadir sebagai solusi Point of Sale pintar untuk bisnis retail modern. Dilengkapi fitur manajemen multi-cabang, pencatatan stok real-time, laporan laba rugi otomatis, serta integrasi printer thermal dan scanner barcode. Kelola puluhan cabang dalam genggaman Anda.",
        cta: "Tingkatkan profit bisnis ritel Anda hari ini. Hubungi kami untuk demonstrasi gratis."
      },
      hardsell: {
        hook: "“STOP rekap manual yang bikin waktu terbuang sia-sia!”",
        body: "Hanya dengan 1 aplikasi InKasir, Anda mendapatkan fitur Kasir POS, manajemen inventori otomatis, absensi karyawan, hingga penerimaan pembayaran QRIS otomatis! Harga langganan super murah, fitur super lengkap tanpa biaya tersembunyi.",
        cta: "Daftar sekarang di website resmi InKasir sebelum slot promo diskon 50% habis!"
      }
    },
    fb: {
      casual: {
        hook: "“Bikin antrean kasir tokomu jadi secepat kilat tanpa ribet!”",
        body: "Buat kamu yang punya kafe, resto, atau warung kopi, wajib banget pakai InKasir! Fitur pesanannya super gampang, kasir bisa langsung cetak pesanan ke dapur dalam sekali klik. Tambah varian rasa/top-up topping juga praktis banget tinggal pencet.",
        cta: "Gak usah tunda lagi, bikin bisnismu makin hits & profesional dengan InKasir!"
      },
      pro: {
        hook: "“Manajemen operasional F&B kini lebih terstruktur dan transparan.”",
        body: "InKasir mempermudah bisnis kuliner Anda dengan sistem pemesanan responsif, manajemen meja, pembagian komisi staff, serta analitik menu terlaris. Pantau performa outlet dan arus kas langsung dari smartphone Anda, kapan saja dan di mana saja.",
        cta: "Hubungi tim sales kami untuk mendapatkan penawaran kemitraan eksklusif."
      },
      hardsell: {
        hook: "“Masih pakai nota kertas yang sering hilang dan berantakan?”",
        body: "Ganti ke nota digital WhatsApp InKasir! Hemat biaya operasional bulanan ratusan ribu rupiah. Pelanggan senang, pembukuan Anda rapi 100% aman terkendali. Plus sudah support pembayaran QRIS otomatis!",
        cta: "Mulai langkah sukses kuliner Anda dengan aktivasi akun InKasir Anda sekarang juga!"
      }
    },
    jasa: {
      casual: {
        hook: "“Mau kelola jadwal booking jasa pelanggan biar gak bentrok terus?”",
        body: "Pakai InKasir dong! Cocok banget buat salon, barbershop, laundry, atau carwash. Anda bisa catat transaksi pelanggan, atur komisi staff per jasa, dan buat program loyalitas poin biar pelanggan balik lagi terus.",
        cta: "Tunggu apa lagi? Yuk langsung hubungi kami dan cobain fiturnya sekarang!"
      },
      pro: {
        hook: "“Tingkatkan loyalitas pelanggan bisnis jasa Anda melalui layanan profesional.”",
        body: "InKasir mendukung bisnis jasa dengan pencatatan database pelanggan yang lengkap, skema loyalitas poin terintegrasi, laporan absensi karyawan, serta pencatatan pengeluaran operasional secara detail guna menjaga cash flow tetap sehat.",
        cta: "Langkah mudah menuju digitalisasi usaha. Kunjungi InKasir.com untuk mendaftar."
      },
      hardsell: {
        hook: "“Hemat waktu kelola usaha jasa Anda hingga 80%!”",
        body: "Jangan biarkan bisnis Anda kalah bersaing karena manajemen manual. InKasir memberikan laporan keuntungan bersih, performa kerja staff, hingga rekap transaksi harian secara instan. Mudah digunakan oleh siapa saja bahkan yang gaptek sekalipun!",
        cta: "Klaim akun demo gratis Anda hari ini dengan mengklik tombol daftar di bawah!"
      }
    }
  };

  const currentScript = scripts[businessType]?.[tone] || { hook: '', body: '', cta: '' };
  const fullGeneratedText = `[HOOK / OPENING VIDEO]\n${currentScript.hook}\n\n[BODY / PENJELASAN]\n${currentScript.body}\n\n[CTA / CLOSING]\n${currentScript.cta}`;

  const featuresList = [
    {
      icon: <MobileOutlined style={{ color: '#FF750F', fontSize: 24 }} />,
      title: "Point of Sale (POS) Mobile & Web",
      tagline: "Kasir Pintar dalam Genggaman",
      desc: "Transaksi kasir sangat cepat dengan scanner kamera HP, pencarian produk kilat, diskon langsung, dan support multi-metode pembayaran (Cash, Transfer Manual, QRIS Manual, hingga QRIS otomatis).",
      sellingPoints: [
        "Mendukung cetak struk via printer Bluetooth Thermal",
        "Deteksi scanner kamera HP opsional dengan tombol flash/torch",
        "Desain antarmuka minimalis, sangat mudah digunakan karyawan baru"
      ],
      videoIdea: "Tunjukkan kasir memegang HP, menekan tombol barcode, lalu mengarahkan kamera ke produk, produk langsung muncul di keranjang belanja secara instan.",
      posterHeadline: "Ubah Smartphone-mu Jadi Mesin Kasir Canggih dalam 1 Menit!"
    },
    {
      icon: <ShareAltOutlined style={{ color: '#FF750F', fontSize: 24 }} />,
      title: "Nota Transaksi via WhatsApp & Email",
      tagline: "Go Green & Hemat Biaya Kertas",
      desc: "Kirim bukti pembayaran resmi langsung ke nomor WhatsApp atau email pelanggan secara otomatis, tanpa memerlukan printer struk.",
      sellingPoints: [
        "Mengurangi biaya bulanan pembelian kertas thermal",
        "Database kontak pelanggan terisi secara otomatis guna sarana promosi kembali",
        "Desain nota digital bersih, profesional, dan mencantumkan logo toko Anda sendiri"
      ],
      videoIdea: "Video transisi dari kasir merobek kertas struk kusut (ekspresi kesal) ke layar HP pelanggan menerima notifikasi pesan WhatsApp berisi link struk digital rapi (ekspresi senang).",
      posterHeadline: "Kirim Struk Belanja Lewat WhatsApp! Modern, Hemat, dan Profesional."
    },
    {
      icon: <LineChartOutlined style={{ color: '#FF750F', fontSize: 24 }} />,
      title: "Laporan Bisnis & Laba Rugi Otomatis",
      tagline: "Keputusan Bisnis Lebih Tepat",
      desc: "Sistem mencatat setiap penjualan, modal produk, pengeluaran operasional, dan menghitung laba bersih harian, mingguan, hingga bulanan secara real-time.",
      sellingPoints: [
        "Menghilangkan proses rekap manual di pembukuan kertas",
        "Laporan detail per kasir, per cabang, hingga per produk terlaris",
        "Tersedia modul analisis grafis yang mudah dipahami pemilik usaha"
      ],
      videoIdea: "Tunjukkan grafik naik di admin panel web, dilanjutkan ekspresi owner usaha tersenyum puas sambil melihat grafik keuntungan dari layar laptop di cafe.",
      posterHeadline: "Pantau Keuntungan Bersih Usaha Anda Kapan Saja & Di Mana Saja!"
    },
    {
      icon: <GlobalOutlined style={{ color: '#FF750F', fontSize: 24 }} />,
      title: "Manajemen Multi-Cabang & Multi-Gudang",
      tagline: "Ekspansi Bisnis Tanpa Hambatan",
      desc: "Kelola banyak cabang toko dan pisahkan persediaan stok gudang masing-masing cabang dalam satu akun terpusat.",
      sellingPoints: [
        "Mutasi stok produk antar-gudang cabang dengan mudah",
        "Kontrol hak akses staff kasir dan manager cabang secara teratur",
        "Laporan performa penjualan per cabang untuk perbandingan strategi penjualan"
      ],
      videoIdea: "Split screen menunjukkan 3 lokasi toko yang berbeda dengan kasir yang sibuk melayani pembeli, lalu beralih ke owner yang memantau ketiganya hanya dari satu layar laptop.",
      posterHeadline: "Kelola 10 Cabang Toko Semudah Mengelola 1 Toko!"
    },
    {
      icon: <DollarOutlined style={{ color: '#FF750F', fontSize: 24 }} />,
      title: "Transaksi Produk Digital & PPOB Terintegrasi",
      tagline: "Sumber Pendapatan Tambahan Toko",
      desc: "Toko Anda bisa melayani pembelian pulsa, paket data, token PLN, bayar tagihan BPJS, PDAM, hingga top-up e-wallet langsung dari saldo kasir Anda.",
      sellingPoints: [
        "Harga agen super murah, keuntungan margin penjualan bisa diatur mandiri",
        "Transaksi super cepat terintegrasi langsung dengan saldo master PPOB",
        "Menarik lebih banyak pembeli fisik datang ke toko Anda"
      ],
      videoIdea: "Seorang pelanggan datang bertanya 'Bisa beli token listrik di sini?', kasir menjawab 'Bisa!' dan mengetik nomor meteran di HP kasir, struk langsung tercetak.",
      posterHeadline: "Toko Anda Jadi Agen Pulsa & Pembayaran Tagihan Terlengkap!"
    }
  ];

  return (
    <div style={{ padding: '0px' }}>
      <Card bordered={false} style={{ borderRadius: 12, marginBottom: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
        <Space direction="vertical" size="small">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <RocketOutlined style={{ fontSize: 28, color: '#f06209' }} />
            <Title level={2} style={{ margin: 0, fontWeight: 800 }}>Bahan & Analisa Marketing InKasir</Title>
          </div>
          <Paragraph type="secondary" style={{ fontSize: 15, margin: 0 }}>
            Halaman khusus Superadmin untuk membedah seluruh fitur, keunggulan, serta tools pembantu pembuatan konten video marketing dan poster promosi SaaS InKasir.
          </Paragraph>
        </Space>
      </Card>

      <Tabs 
        defaultActiveKey="1"
        type="card"
        items={[
          {
            key: '1',
            label: (
              <span>
                <BulbOutlined />
                💡 Analisa Fitur Utama
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24}>
                  <Alert 
                    message="Panduan Bahan Marketing"
                    description="Gunakan poin-poin analisa fitur di bawah ini untuk dicantumkan pada poster sosial media (Instagram, Facebook Ads) atau dijadikan poin pembicaraan (voiceover) pada video TikTok dan Reels."
                    type="info"
                    showIcon
                    style={{ borderRadius: 10, marginBottom: 12 }}
                  />
                </Col>
                {featuresList.map((feat, index) => (
                  <Col xs={24} lg={12} key={index}>
                    <Card 
                      title={
                        <Space>
                          {feat.icon}
                          <span style={{ fontWeight: 800, fontSize: 16 }}>{feat.title}</span>
                        </Space>
                      }
                      extra={<Tag color="orange" style={{ fontWeight: 600 }}>{feat.tagline}</Tag>}
                      bordered
                      style={{ borderRadius: 12, height: '100%', borderColor: '#f0f0f0' }}
                    >
                      <Paragraph style={{ color: '#434343', fontSize: 14 }}>
                        {feat.desc}
                      </Paragraph>
                      
                      <Divider style={{ margin: '12px 0' }} />
                      
                      <Text strong style={{ display: 'block', marginBottom: 8, color: '#f06209' }}>
                        <CheckCircleOutlined /> Keunggulan Unik (Selling Points):
                      </Text>
                      <List
                        size="small"
                        dataSource={feat.sellingPoints}
                        renderItem={item => <List.Item style={{ padding: '4px 0', border: 'none' }}>• {item}</List.Item>}
                        style={{ marginBottom: 16 }}
                      />

                      <Card style={{ backgroundColor: '#FAF9F6', border: '1px dashed #E6E4DA', borderRadius: 8, marginBottom: 12 }}>
                        <Text strong style={{ display: 'block', color: '#1890ff', fontSize: 12 }}>
                          <VideoCameraOutlined /> IDE IDE VIDEO MARKETING:
                        </Text>
                        <Text style={{ fontSize: 13, color: '#555' }}>{feat.videoIdea}</Text>
                      </Card>

                      <Card style={{ backgroundColor: '#FFF5EB', border: '1px dashed #FFD8BF', borderRadius: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <Text strong style={{ display: 'block', color: '#f06209', fontSize: 12 }}>
                              <FileImageOutlined /> COPYPOSTER / HEADLINE PROMOSI:
                            </Text>
                            <Text italic style={{ fontSize: 13, color: '#2A1C15', fontWeight: 600 }}>"{feat.posterHeadline}"</Text>
                          </div>
                          <Button 
                            type="text" 
                            icon={<CopyOutlined style={{ color: '#f06209' }} />} 
                            onClick={() => handleCopy(feat.posterHeadline)}
                          />
                        </div>
                      </Card>
                    </Card>
                  </Col>
                ))}
              </Row>
            )
          },
          {
            key: '2',
            label: (
              <span>
                <VideoCameraOutlined />
                🎬 Script Video Generator
              </span>
            ),
            children: (
              <Row gutter={[24, 24]}>
                <Col xs={24} md={10}>
                  <Card title="Pengaturan Skrip Video" style={{ borderRadius: 12, borderColor: '#f0f0f0' }}>
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      <div>
                        <Text strong style={{ display: 'block', marginBottom: 8 }}>Pilih Kategori Usaha Target:</Text>
                        <Select 
                          value={businessType} 
                          onChange={setBusinessType} 
                          style={{ width: '100%' }}
                          options={[
                            { value: 'retail', label: 'Toko Kelontong / Retail / Swalayan' },
                            { value: 'fb', label: 'Resto / Kafe / Warung Makan / F&B' },
                            { value: 'jasa', label: 'Salon / Barbershop / Laundry / Jasa' }
                          ]}
                        />
                      </div>

                      <div>
                        <Text strong style={{ display: 'block', marginBottom: 8 }}>Gaya / Tone Bahasa:</Text>
                        <Select 
                          value={tone} 
                          onChange={setTone} 
                          style={{ width: '100%' }}
                          options={[
                            { value: 'casual', label: 'Santai & Kekinian (TikTok/Reels/Shorts)' },
                            { value: 'pro', label: 'Profesional & Edukatif (LinkedIn/FB Ads/Website)' },
                            { value: 'hardsell', label: 'Hard-sell & Urgensi (Penawaran Kilat/Promo)' }
                          ]}
                        />
                      </div>

                      <div style={{ marginTop: 12 }}>
                        <Text type="secondary">
                          Skrip video ini memiliki struktur lengkap yang terdiri dari <strong>Hook</strong> untuk memikat perhatian di 3 detik pertama, <strong>Body</strong> penjelasan fitur utama, serta <strong>CTA (Call to Action)</strong> ajakan bertindak.
                        </Text>
                      </div>
                    </Space>
                  </Card>
                </Col>

                <Col xs={24} md={14}>
                  <Card 
                    title="Hasil Generator Skrip Video" 
                    extra={
                      <Button 
                        type="primary" 
                        icon={<CopyOutlined />} 
                        onClick={() => handleCopy(fullGeneratedText)}
                        style={{ backgroundColor: '#f06209', borderColor: '#f06209' }}
                      >
                        Salin Skrip Lengkap
                      </Button>
                    }
                    style={{ borderRadius: 12, borderColor: '#f0f0f0' }}
                  >
                    <div style={{ gap: 16, display: 'flex', flexDirection: 'column' }}>
                      <div>
                        <Tag color="red" style={{ marginBottom: 8, fontWeight: 700 }}>HOOK (0 - 3 Detik Pertama)</Tag>
                        <Card style={{ backgroundColor: '#FFF2F0', borderColor: '#FFA39E', borderRadius: 8 }}>
                          <Text style={{ fontSize: 15, fontWeight: 700, color: '#CF1322' }}>{currentScript.hook}</Text>
                        </Card>
                      </div>

                      <div>
                        <Tag color="orange" style={{ marginBottom: 8, fontWeight: 700 }}>BODY (Penjelasan & Solusi)</Tag>
                        <Card style={{ backgroundColor: '#FFF7E6', borderColor: '#FFE7BA', borderRadius: 8 }}>
                          <Text style={{ fontSize: 14, color: '#D4380D', lineHeight: 1.6 }}>{currentScript.body}</Text>
                        </Card>
                      </div>

                      <div>
                        <Tag color="green" style={{ marginBottom: 8, fontWeight: 700 }}>CTA (Call to Action / Ajakan)</Tag>
                        <Card style={{ backgroundColor: '#F6FFED', borderColor: '#B7EB8F', borderRadius: 8 }}>
                          <Text style={{ fontSize: 14, color: '#389E0D', fontWeight: 600 }}>{currentScript.cta}</Text>
                        </Card>
                      </div>
                    </div>
                  </Card>
                </Col>
              </Row>
            )
          },
          {
            key: '3',
            label: (
              <span>
                <FileImageOutlined />
                🖼️ Ide Desain Poster
              </span>
            ),
            children: (
              <Card style={{ borderRadius: 12, borderColor: '#f0f0f0' }}>
                <Title level={4} style={{ color: '#f06209', fontWeight: 800, marginBottom: 16 }}>Panduan Desain & Tata Letak Poster</Title>
                
                <Row gutter={[24, 24]}>
                  <Col xs={24} md={12}>
                    <Card title="🎨 Identitas Visual Brand" style={{ backgroundColor: '#FAF9F6', borderRadius: 8 }}>
                      <List
                        size="medium"
                        dataSource={[
                          "Warna Utama: Gunakan primary orange (#f06209) untuk tombol CTA dan highlight tulisan penting.",
                          "Warna Pendukung: Putih bersih (#FFFFFF) sebagai background dominan dan Abu-abu gelap (#2D3748) untuk teks penjelasan.",
                          "Tipografi: Gunakan font modern tanpa kaki (Sans-serif) seperti Outfit, Inter, atau Roboto untuk kesan premium dan bersih.",
                          "Aset Gambar: Pasang screenshot aplikasi InKasir POS mobile yang ditaruh di dalam frame Mockup HP modern tanpa bezel."
                        ]}
                        renderItem={item => {
                          const [title, desc] = item.split(': ');
                          return (
                            <List.Item style={{ padding: '8px 0', border: 'none', display: 'block' }}>
                              <Text strong style={{ color: '#2A1C15' }}>{title}:</Text> <Text style={{ color: '#555' }}>{desc}</Text>
                            </List.Item>
                          );
                        }}
                      />
                    </Card>
                  </Col>

                  <Col xs={24} md={12}>
                    <Card title="📝 Kumpulan Tagline & Subheading Poster" style={{ backgroundColor: '#FFF5EB', borderRadius: 8 }}>
                      <List
                        size="small"
                        dataSource={[
                          "Aplikasi Kasir Praktis & Manajemen Toko Berbasis Cloud Terlengkap.",
                          "Kelola Transaksi, Pantau Keuntungan, Kirim Struk WhatsApp - Semua dalam Satu Genggaman.",
                          "Solusi Terbaik Digitalisasi Usaha Ritel & Kuliner UMKM Indonesia.",
                          "Tinggalkan Buku Pembukuan Kuno! Sambut Era Kasir Digital InKasir.",
                          "Pantau Laporan Penjualan Semua Cabang Toko dari Rumah Sambil Minum Kopi."
                        ]}
                        renderItem={item => (
                          <List.Item 
                            style={{ padding: '8px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                            actions={[
                              <Button type="link" size="small" icon={<CopyOutlined />} onClick={() => handleCopy(item)}>Salin</Button>
                            ]}
                          >
                            <Text style={{ fontSize: 13, fontWeight: 600, color: '#434343' }}>“{item}”</Text>
                          </List.Item>
                        )}
                      />
                    </Card>
                  </Col>
                </Row>
              </Card>
            )
          },
          {
            key: '4',
            label: (
              <span>
                <SmileOutlined />
                🚀 Strategi Launching
              </span>
            ),
            children: (
              <Card style={{ borderRadius: 12, borderColor: '#f0f0f0' }}>
                <Title level={4} style={{ color: '#f06209', fontWeight: 800, marginBottom: 16 }}>Tips Strategi Promosi & Penjualan (SaaS)</Title>
                
                <Row gutter={[24, 24]}>
                  <Col xs={24} md={8}>
                    <Card 
                      title={
                        <Space>
                          <SmileOutlined style={{ color: '#f06209' }} />
                          <span>1. Free Trial 14 Hari</span>
                        </Space>
                      }
                      style={{ height: '100%', borderRadius: 8 }}
                    >
                      <Paragraph style={{ color: '#555' }}>
                        Biarkan target calon pelanggan mencoba aplikasi secara penuh selama 14 hari tanpa biaya. Begitu mereka melihat kemudahan mencetak struk belanja dan rekap otomatis, peluang konversi langganan berbayar meningkat drastis!
                      </Paragraph>
                    </Card>
                  </Col>

                  <Col xs={24} md={8}>
                    <Card 
                      title={
                        <Space>
                          <DollarOutlined style={{ color: '#f06209' }} />
                          <span>2. Promo Diskon Bundling</span>
                        </Space>
                      }
                      style={{ height: '100%', borderRadius: 8 }}
                    >
                      <Paragraph style={{ color: '#555' }}>
                        Buat kupon diskon langganan tahunan (misal diskon 30%) atau tawarkan bundling printer thermal thermal gratis untuk pembelian langganan tahunan paket Pro/Enterprise. Skema ini sangat diminati pemilik usaha baru.
                      </Paragraph>
                    </Card>
                  </Col>

                  <Col xs={24} md={8}>
                    <Card 
                      title={
                        <Space>
                          <ShareAltOutlined style={{ color: '#f06209' }} />
                          <span>3. Afiliasi Sales Lapangan</span>
                        </Space>
                      }
                      style={{ height: '100%', borderRadius: 8 }}
                    >
                      <Paragraph style={{ color: '#555' }}>
                        Manfaatkan fitur Kemitraan Sales di InKasir untuk merekrut agen marketing lapangan. Berikan mereka link afiliasi khusus dan persentase komisi rutin untuk setiap transaksi/langganan toko baru yang mereka daftarkan secara offline.
                      </Paragraph>
                    </Card>
                  </Col>
                </Row>
              </Card>
            )
          }
        ]}
      />
    </div>
  );
}
