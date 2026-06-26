import React from 'react';
import { Card, Typography, Divider, Alert, Timeline, Space } from 'antd';
import { GithubOutlined, DeploymentUnitOutlined, RocketOutlined, CodeOutlined, SaveOutlined } from '@ant-design/icons';

const { Title, Paragraph, Text } = Typography;

export default function GitGuide() {
  const codeStyle = {
    background: '#1e293b',
    color: '#e2e8f0',
    padding: '16px',
    borderRadius: '12px',
    fontFamily: "'Courier New', Courier, monospace",
    fontSize: '13px',
    lineHeight: '1.6',
    overflowX: 'auto',
    margin: '12px 0 20px 0',
    border: '1px solid #334155',
    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.3)',
  };

  return (
    <div style={{ padding: '4px', maxWidth: '1000px' }}>
      <div className="page-toolbar" style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
          <GithubOutlined style={{ color: '#0F172A' }} /> Panduan Git & Pembaruan Server
        </h2>
        <p style={{ color: '#888', margin: 0 }}>Dokumentasi langkah demi langkah cara melakukan inisiasi repositori utama dan update kode aplikasi di server VPS.</p>
      </div>

      <Alert 
        message="PENTING: Jangan Pernah Mengunggah node_modules atau vendor!" 
        description="Folder dependensi berukuran sangat besar dan tidak perlu diunggah ke GitHub. File .gitignore di folder root sudah dikonfigurasi untuk menyaring file tersebut secara otomatis."
        type="warning" 
        showIcon 
        style={{ marginBottom: 24, borderRadius: 12 }} 
      />

      <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.02)' }}>
        <Timeline
          items={[
            {
              color: 'green',
              dot: <SaveOutlined style={{ fontSize: '18px' }} />,
              children: (
                <div style={{ paddingBottom: 16 }}>
                  <Title level={4} style={{ margin: 0 }}>Langkah 1: Menghapus Git Lama di Subfolder</Title>
                  <Paragraph style={{ color: '#64748B', marginTop: 8 }}>
                    Jika ada folder <Text code>.git</Text> lama di subfolder (seperti di <Text code>inwhatsapp</Text> atau <Text code>mobile-owner</Text>), folder tersebut harus dihapus terlebih dahulu agar semua subfolder dapat dilacak di bawah repositori utama tanpa dianggap sebagai submodule.
                  </Paragraph>
                  <pre style={codeStyle}>
                    rm -rf inwhatsapp/.git mobile-owner/.git
                  </pre>
                </div>
              ),
            },
            {
              color: 'blue',
              dot: <CodeOutlined style={{ fontSize: '18px' }} />,
              children: (
                <div style={{ paddingBottom: 16 }}>
                  <Title level={4} style={{ margin: 0 }}>Langkah 2: Menginisialisasi Git Utama & Commit Pertama</Title>
                  <Paragraph style={{ color: '#64748B', marginTop: 8 }}>
                    Jalankan inisialisasi Git baru pada folder utama root projek (<Text code>POS-NEW-2026</Text>) lalu lakukan commit pertama.
                  </Paragraph>
                  <pre style={codeStyle}>
{`# Inisialisasi git di root utama
git init

# Tambahkan semua file yang tidak di-ignore
git add .

# Rekam commit pertama
git commit -m "initial commit: setup pos ecosystem mono-repo"`}
                  </pre>
                </div>
              ),
            },
            {
              color: 'blue',
              dot: <GithubOutlined style={{ fontSize: '18px' }} />,
              children: (
                <div style={{ paddingBottom: 16 }}>
                  <Title level={4} style={{ margin: 0 }}>Langkah 3: Menghubungkan ke GitHub Remote</Title>
                  <Paragraph style={{ color: '#64748B', marginTop: 8 }}>
                    Buat repositori baru di GitHub dengan status <Text strong style={{ color: '#ef4444' }}>PRIVATE</Text> (jangan centang opsi README/gitignore bawaan). Salin URL HTTPS-nya, lalu hubungkan dengan perintah berikut:
                  </Paragraph>
                  <pre style={codeStyle}>
{`# Set nama branch utama ke main
git branch -M main

# Hubungkan repositori lokal Anda ke GitHub
git remote add origin https://github.com/USERNAME-ANDA/POS-NEW-2026.git

# Upload kode pertama kali ke GitHub
git push -u origin main`}
                  </pre>
                </div>
              ),
            },
            {
              color: 'orange',
              dot: <DeploymentUnitOutlined style={{ fontSize: '18px' }} />,
              children: (
                <div style={{ paddingBottom: 16 }}>
                  <Title level={4} style={{ margin: 0 }}>Langkah 4: Melakukan Pembaruan Kode (Update Lokal)</Title>
                  <Paragraph style={{ color: '#64748B', marginTop: 8 }}>
                    Setiap kali Anda selesai melakukan perubahan atau penambahan fitur di komputer lokal Anda, jalankan rangkaian perintah berikut untuk mengirimkannya ke GitHub:
                  </Paragraph>
                  <pre style={codeStyle}>
{`git add .
git commit -m "update: penjelasan commit Anda di sini"
git push origin main`}
                  </pre>
                </div>
              ),
            },
            {
              color: 'red',
              dot: <RocketOutlined style={{ fontSize: '18px' }} />,
              children: (
                <div>
                  <Title level={4} style={{ margin: 0 }}>Langkah 5: Menerapkan Update di Server VPS</Title>
                  <Paragraph style={{ color: '#64748B', marginTop: 8 }}>
                    Masuk ke server VPS Anda menggunakan SSH, buka direktori utama projek Anda, lalu jalankan perintah ini untuk memperbarui aplikasi secara langsung:
                  </Paragraph>
                  <pre style={codeStyle}>
{`# Tarik perubahan terbaru dari GitHub
git pull origin main

# Jalankan migrasi database di folder backend (jika ada tabel baru)
php artisan migrate

# Kompilasi ulang aset frontend (jika ada perubahan tampilan)
npm run build`}
                  </pre>
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
