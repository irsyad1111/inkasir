import React, { useState, useEffect, useRef } from 'react';
import { Card, Form, Input, Button, Row, Col, Select, Checkbox, Space, Typography, message, Divider } from 'antd';
import { FileImageOutlined, DownloadOutlined, RedoOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';

const { Title, Paragraph, Text } = Typography;

export default function SuperAdminPoster() {
  const canvasRef = useRef(null);
  const [form] = Form.useForm();
  
  const [template, setTemplate] = useState('dark');
  const [posterSize, setPosterSize] = useState('1:1');
  const [heading, setHeading] = useState('WAKTUNYA KASIR MANUAL GO DIGITAL!');
  const [subheading, setSubheading] = useState('Kelola penjualan, stok produk, absensi karyawan, hingga struk WhatsApp otomatis.');
  const [badgeText, setBadgeText] = useState('DISKON 50%');
  const [promoPrice, setPromoPrice] = useState('Hanya Rp 50 ribu /bulan');
  const [ctaText, setCtaText] = useState('Daftar di inkasir.com • Coba Gratis 14 Hari');
  const [mockupType, setMockupType] = useState('both');
  const [features, setFeatures] = useState([
    'POS Kasir Multi-Cabang',
    'Nota WhatsApp Otomatis',
    'Laporan Laba/Rugi Real-Time',
    'Pembayaran QRIS & PPOB'
  ]);

  // Load image helper
  const loadImage = (src) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal memuat gambar: ' + src));
      img.src = src;
    });
  };

  const drawPoster = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Set canvas dimensions dynamically based on selected ratio
    let width = 1080;
    let height = 1080;
    if (posterSize === '4:5') {
      height = 1350;
    } else if (posterSize === '9:16') {
      height = 1920;
    }
    
    canvas.width = width;
    canvas.height = height;

    // 1. Draw Background Template
    if (template === 'dark') {
      // Dark Charcoal Gradient
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(1, '#1E293B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Glowing abstract light orbs
      const glow = ctx.createRadialGradient(900, 200, 50, 900, 200, 400);
      glow.addColorStop(0, 'rgba(255, 79, 24, 0.15)');
      glow.addColorStop(1, 'rgba(255, 79, 24, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const glow2 = ctx.createRadialGradient(200, height - 200, 50, 200, height - 200, 350);
      glow2.addColorStop(0, 'rgba(79, 70, 229, 0.12)');
      glow2.addColorStop(1, 'rgba(79, 70, 229, 0)');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, width, height);
    } else if (template === 'orange') {
      // Vibrant InKasir Orange Gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#FF4F18');
      grad.addColorStop(1, '#B91C1C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // White overlay circles for pattern
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.beginPath();
      ctx.arc(width, 0, 500, 0, Math.PI * 2);
      ctx.fill();
    } else if (template === 'yellowGreen') {
      // 1. Yellow background top
      ctx.fillStyle = '#FDE047'; // Bright Yellow
      ctx.fillRect(0, 0, width, height);

      // 2. Green curvy wave bottom
      ctx.fillStyle = '#16A34A'; // Fresh Green
      ctx.beginPath();
      ctx.moveTo(0, height * 0.35);
      ctx.bezierCurveTo(width * 0.3, height * 0.28, width * 0.7, height * 0.42, width, height * 0.36);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Curved wave outline / secondary accent wave
      ctx.fillStyle = '#15803D'; 
      ctx.beginPath();
      ctx.moveTo(0, height * 0.36);
      ctx.bezierCurveTo(width * 0.3, height * 0.30, width * 0.7, height * 0.44, width, height * 0.38);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#16A34A'; // Fill main wave on top of secondary
      ctx.beginPath();
      ctx.moveTo(0, height * 0.37);
      ctx.bezierCurveTo(width * 0.3, height * 0.31, width * 0.7, height * 0.45, width, height * 0.39);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
    } else if (template === 'rzfGreen') {
      // Forest Green
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#15803D');
      grad.addColorStop(1, '#14532D');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Top light glow
      const glow = ctx.createRadialGradient(width / 2, 0, 100, width / 2, 0, 800);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.15)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Accent patterns
      ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.beginPath();
      ctx.arc(0, 0, 400, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Clean Minimalist Light
      ctx.fillStyle = '#FAF9F6';
      ctx.fillRect(0, 0, width, height);

      // Subtle grid patterns or accents
      ctx.fillStyle = 'rgba(255, 79, 24, 0.02)';
      ctx.fillRect(0, 0, width, 160);
      
      ctx.strokeStyle = 'rgba(255, 79, 24, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i < width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
      }
    }

    // 2. Draw Top Branding Header
    if (template === 'rzfGreen') {
      // RZF Style Header
      ctx.fillStyle = '#EAB308'; // Yellow badge
      ctx.beginPath();
      ctx.roundRect(80, 60, 110, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText('SERI #2', 108, 83);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('#TokoDigitalNaikLevel', width - 80, 83);
      ctx.textAlign = 'left'; // reset
    } else if (template === 'yellowGreen') {
      // Yellow-Green header logo
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.roundRect(80, 60, 50, 50, 12);
      ctx.fill();
      
      ctx.fillStyle = '#FFF';
      ctx.font = 'extrabold 30px Arial Black, sans-serif';
      ctx.fillText('S', 93, 97);

      ctx.fillStyle = '#DC2626'; // Red text for logo on Yellow background
      ctx.font = 'extrabold 32px Arial, sans-serif';
      ctx.fillText('In', 145, 95);
      ctx.fillStyle = '#16A34A';
      ctx.fillText('Kasir', 178, 95);
    } else {
      ctx.fillStyle = template === 'light' ? '#FF4F18' : '#FFF';
      ctx.beginPath();
      ctx.roundRect(80, 60, 50, 50, 12);
      ctx.fill();
      
      ctx.fillStyle = template === 'light' ? '#FFF' : '#FF4F18';
      ctx.font = 'extrabold 30px Arial Black, sans-serif';
      ctx.fillText('S', 93, 97);

      ctx.fillStyle = template === 'light' ? '#0F172A' : '#FFF';
      ctx.font = 'bold 32px Arial, sans-serif';
      ctx.fillText('In', 145, 95);
      ctx.fillStyle = '#FF4F18';
      ctx.fillText('Kasir', 178, 95);
    }

    // 3. Draw Promo Badge Tag
    if (badgeText && template !== 'rzfGreen') {
      ctx.fillStyle = '#FF4F18';
      ctx.beginPath();
      ctx.roundRect(width - 230, 60, 150, 42, 21);
      ctx.fill();
      
      ctx.fillStyle = '#FFF';
      ctx.font = 'bold 16px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, width - 155, 87);
      ctx.textAlign = 'left'; // reset
    }

    // 4. Draw Headline / Text Elements
    if (template === 'yellowGreen') {
      ctx.fillStyle = '#DC2626'; // Red text
    } else if (template === 'rzfGreen') {
      ctx.fillStyle = '#FFFFFF';
    } else {
      ctx.fillStyle = template === 'light' ? '#0F172A' : '#FFF';
    }
    ctx.font = 'extrabold 46px Arial, sans-serif';
    
    // Multi-line Heading wrapper
    const words = heading.split(' ');
    let line = '';
    let y = 190;
    const maxWidth = 920;
    const lineHeight = 58;

    for (let n = 0; n < words.length; n++) {
      let testLine = line + words[n] + ' ';
      let metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        if (template === 'yellowGreen') {
          // Thick white stroke for outline
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 10;
          ctx.lineJoin = 'round';
          ctx.strokeText(line, 80, y);
        }
        ctx.fillText(line, 80, y);
        line = words[n] + ' ';
        y += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (template === 'yellowGreen') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, 80, y);
    }
    ctx.fillText(line, 80, y);

    // Subheading Text
    if (template === 'yellowGreen') {
      ctx.fillStyle = '#475569'; // Slate for subhead on Yellow
    } else if (template === 'rzfGreen') {
      ctx.fillStyle = '#FEF08A'; // Light yellow for highlight subhead
    } else {
      ctx.fillStyle = template === 'light' ? '#475569' : 'rgba(255, 255, 255, 0.7)';
    }
    ctx.font = 'normal 22px Arial, sans-serif';
    
    const subWords = subheading.split(' ');
    let subLine = '';
    let subY = y + 45;
    for (let n = 0; n < subWords.length; n++) {
      let testLine = subLine + subWords[n] + ' ';
      let metrics = ctx.measureText(testLine);
      if (metrics.width > 920 && n > 0) {
        ctx.fillText(subLine, 80, subY);
        subLine = subWords[n] + ' ';
        subY += 34;
      } else {
        subLine = testLine;
      }
    }
    ctx.fillText(subLine, 80, subY);

    // 5. Draw Features Checklist (Left Side)
    let featY = subY + 70;
    
    features.forEach((feat) => {
      // Draw circle icon
      if (template === 'yellowGreen') {
        ctx.fillStyle = '#FDE047'; // Yellow circle
      } else if (template === 'rzfGreen') {
        ctx.fillStyle = '#EAB308'; // RZF Yellow circle
      } else {
        ctx.fillStyle = '#FF4F18'; // Orange circle
      }
      ctx.beginPath();
      ctx.arc(95, featY - 8, 12, 0, Math.PI * 2);
      ctx.fill();

      // Checkmark tick
      if (template === 'yellowGreen') {
        ctx.strokeStyle = '#16A34A'; // Green check
      } else if (template === 'rzfGreen') {
        ctx.strokeStyle = '#15803D'; // Dark Green check
      } else {
        ctx.strokeStyle = '#FFF'; // White check
      }
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(90, featY - 9);
      ctx.lineTo(94, featY - 5);
      ctx.lineTo(100, featY - 12);
      ctx.stroke();

      // Text
      if (template === 'yellowGreen' || template === 'rzfGreen') {
        ctx.fillStyle = '#FFF'; // White text on green background
      } else {
        ctx.fillStyle = template === 'light' ? '#1E293B' : '#FFF';
      }
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText(feat, 124, featY);
      
      featY += 46;
    });

    // 6. Draw Mockups (Right Side/Center overlapping layout)
    try {
      // Define layout positions based on poster ratio size
      let tx, ty, tw, th;
      let mx, my, mw, mh;

      if (posterSize === '9:16') {
        // Vertical layout - center large mockups below checklist
        tx = 180;
        ty = featY + 120;
        tw = 720;
        th = 405;

        mx = 700;
        my = ty + 100;
        mw = 220;
        mh = 391;
      } else if (posterSize === '4:5') {
        // Slightly taller layout - right aligned but pushed lower
        tx = mockupType === 'both' ? 520 : 340;
        ty = subY + 140;
        tw = 480;
        th = 270;

        mx = mockupType === 'both' ? 840 : 420;
        my = subY + 200;
        mw = 180;
        mh = 320;
      } else {
        // Square layout - right aligned
        tx = mockupType === 'both' ? 520 : 340;
        ty = subY + 60;
        tw = 480;
        th = 270;

        mx = mockupType === 'both' ? 840 : 420;
        my = subY + 110;
        mw = 180;
        mh = 320;
      }

      if (mockupType === 'tablet' || mockupType === 'both') {
        const tabletImg = await loadImage('/images/mockup-tablet.png');
        
        // Draw shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 40;
        ctx.shadowOffsetX = 10;
        ctx.shadowOffsetY = 20;

        // Draw browser header control mockup
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, 30, [10, 10, 0, 0]);
        ctx.fill();
        
        // Browser header buttons
        ctx.shadowColor = 'transparent'; // reset shadow for buttons
        ctx.fillStyle = '#EF4444';
        ctx.beginPath(); ctx.arc(tx + 20, ty + 15, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath(); ctx.arc(tx + 35, ty + 15, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10B981';
        ctx.beginPath(); ctx.arc(tx + 50, ty + 15, 5, 0, Math.PI * 2); ctx.fill();

        // Draw tablet dashboard image
        ctx.drawImage(tabletImg, tx, ty + 30, tw, th);
      }

      if (mockupType === 'mobile' || mockupType === 'both') {
        const mobileImg = await loadImage('/images/mockup-mobile.png');

        // Draw shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 30;
        ctx.shadowOffsetX = 10;
        ctx.shadowOffsetY = 15;

        // Phone outer frame (black rounded rect)
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(mx - 6, my - 6, mw + 12, mh + 12, 24);
        ctx.fill();
        ctx.stroke();

        // Speaker notch
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(mx + 45, my - 2, 90, 8, 4);
        ctx.fill();

        // Draw mobile screenshoot image
        ctx.shadowColor = 'transparent'; // reset
        ctx.drawImage(mobileImg, mx, my + 8, mw, mh - 8);
      }
    } catch (e) {
      console.warn("Failed to load mockup images, rendering placeholder text:", e);
      ctx.fillStyle = '#FF4F18';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText('[Mockup Screen InKasir]', 600, subY + 200);
    }

    // Draw Floating Blue/RZF Promo Price Pill overlapping the phone screen
    if (promoPrice && (mockupType === 'mobile' || mockupType === 'both')) {
      const bx = mx - 60;
      const by = my + mh / 2 - 30;
      const bw = 320;
      const bh = 76;

      // Draw shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 15;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 8;

      // Pill blue/yellow gradient background
      const pillGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
      if (template === 'rzfGreen') {
        pillGrad.addColorStop(0, '#EAB308'); // RZF Gold Pill
        pillGrad.addColorStop(1, '#FACC15');
      } else if (template === 'yellowGreen') {
        pillGrad.addColorStop(0, '#0253A7'); // Darker Blue Pill for contrast
        pillGrad.addColorStop(1, '#0284C7');
      } else {
        pillGrad.addColorStop(0, '#0284C7'); // InKasir Blue Pill
        pillGrad.addColorStop(1, '#0EA5E9');
      }
      ctx.fillStyle = pillGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 38);
      ctx.fill();

      // Reset shadow
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // White/Dark outline border
      ctx.strokeStyle = template === 'rzfGreen' ? '#1E293B' : '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 38);
      ctx.stroke();

      // Draw price text
      ctx.fillStyle = template === 'rzfGreen' ? '#1E293B' : '#FFFFFF';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(promoPrice, bx + bw / 2, by + 46);
      ctx.textAlign = 'left'; // reset
    }

    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // 7. Draw Bottom CTA Banner
    ctx.fillStyle = template === 'orange' ? '#FFF' : '#FF4F18';
    ctx.beginPath();
    ctx.roundRect(80, height - 160, 920, 80, 16);
    ctx.fill();

    ctx.fillStyle = template === 'orange' ? '#FF4F18' : '#FFF';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ctaText, 540, height - 112);
    ctx.textAlign = 'left'; // reset
  };

  useEffect(() => {
    drawPoster();
  }, [template, heading, subheading, badgeText, promoPrice, ctaText, mockupType, features, posterSize]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Create an anchor link
    const link = document.createElement('a');
    link.download = 'inkasir-promo-poster.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    message.success('Poster berhasil diunduh!');
  };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0, fontWeight: 800, color: '#1F2937' }}>
          <FileImageOutlined style={{ marginRight: 8, color: '#FF4D4F' }} /> Pembuat Poster Promo
        </Title>
        <Paragraph type="secondary" style={{ fontSize: 14 }}>
          Buat poster promosi Instagram/Facebook berkualitas tinggi secara instan dengan mockup aplikasi InKasir.
        </Paragraph>
      </div>

      <Row gutter={[24, 24]}>
        {/* Editor Controls (Left) */}
        <Col xs={24} lg={11}>
          <Card 
            title="Pengaturan Konten Poster" 
            bordered={false} 
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)', height: '100%' }}
          >
            <Form
              form={form}
              layout="vertical"
              initialValues={{
                template,
                posterSize,
                heading,
                subheading,
                badgeText,
                promoPrice,
                ctaText,
                mockupType,
              }}
              onValuesChange={(changed, all) => {
                if (changed.template !== undefined) setTemplate(changed.template);
                if (changed.posterSize !== undefined) setPosterSize(changed.posterSize);
                if (changed.heading !== undefined) setHeading(changed.heading.toUpperCase());
                if (changed.subheading !== undefined) setSubheading(changed.subheading);
                if (changed.badgeText !== undefined) setBadgeText(changed.badgeText.toUpperCase());
                if (changed.promoPrice !== undefined) setPromoPrice(changed.promoPrice);
                if (changed.ctaText !== undefined) setCtaText(changed.ctaText);
                if (changed.mockupType !== undefined) setMockupType(changed.mockupType);
              }}
            >
              <Form.Item name="posterSize" label="Ukuran & Rasio Poster Iklan">
                <Select size="large">
                  <Select.Option value="1:1">Instagram/Facebook Feed (1:1 - 1080 x 1080 px)</Select.Option>
                  <Select.Option value="4:5">Facebook/Instagram Vertical Feed (4:5 - 1080 x 1350 px)</Select.Option>
                  <Select.Option value="9:16">Reels, TikTok, & Stories Vertical (9:16 - 1080 x 1920 px)</Select.Option>
                </Select>
              </Form.Item>

              <Form.Item name="template" label="Template Warna Background">
                <Select size="large">
                  <Select.Option value="dark">Sleek Dark Mode (Charcoal & Orange Glow)</Select.Option>
                  <Select.Option value="orange">Vibrant Orange Gradient (Brand Identity)</Select.Option>
                  <Select.Option value="light">Minimalist Light (Clean White Grid)</Select.Option>
                  <Select.Option value="yellowGreen">Yellow-Green Split (Aplikasi Style)</Select.Option>
                  <Select.Option value="rzfGreen">Forest Green (RZF Professional Style)</Select.Option>
                </Select>
              </Form.Item>

              <Form.Item name="heading" label="Judul Utama Poster (Headline)">
                <Input.TextArea rows={2} placeholder="Masukkan Headline..." size="large" />
              </Form.Item>

              <Form.Item name="subheading" label="Subtext / Deskripsi Singkat">
                <Input.TextArea rows={3} placeholder="Masukkan deskripsi..." size="large" />
              </Form.Item>

              <Form.Item name="promoPrice" label="Harga / Teks Promo Mengambang (Pill Bubble)">
                <Input placeholder="Hanya Rp 50 ribu /bulan" size="large" />
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="badgeText" label="Badge Promo (Pojok Kanan)">
                    <Input placeholder="DISKON 50%" size="large" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="mockupType" label="Mockup Tampilan Screen">
                    <Select size="large">
                      <Select.Option value="both">Kombinasi (Tablet & HP Overlap)</Select.Option>
                      <Select.Option value="tablet">Tablet / Dashboard Saja</Select.Option>
                      <Select.Option value="mobile">HP / POS Kasir Saja</Select.Option>
                      <Select.Option value="none">Tanpa Mockup</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item name="ctaText" label="Call To Action (Banner Bawah)">
                <Input placeholder="Daftar di inkasir.com • Coba Gratis 14 Hari" size="large" />
              </Form.Item>

              <Form.Item label="Fitur Checklist yang Ditampilkan">
                <Checkbox.Group
                  value={features}
                  onChange={(checkedValues) => setFeatures(checkedValues)}
                  style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                  <Checkbox value="POS Kasir Multi-Cabang">POS Kasir Multi-Cabang</Checkbox>
                  <Checkbox value="Nota WhatsApp Otomatis">Nota WhatsApp Otomatis</Checkbox>
                  <Checkbox value="Laporan Laba/Rugi Real-Time">Laporan Laba/Rugi Real-Time</Checkbox>
                  <Checkbox value="Pembayaran QRIS & PPOB">Pembayaran QRIS & PPOB</Checkbox>
                  <Checkbox value="Absensi Selfie Staf & GPS">Absensi Selfie Staf & GPS</Checkbox>
                  <Checkbox value="Komisi Karyawan & Payroll">Komisi Karyawan & Payroll</Checkbox>
                </Checkbox.Group>
              </Form.Item>

              <Divider />

              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Button 
                  icon={<RedoOutlined />} 
                  onClick={() => {
                    form.resetFields();
                    setTemplate('dark');
                    setPosterSize('1:1');
                    setPromoPrice('Hanya Rp 50 ribu /bulan');
                    setHeading('WAKTUNYA KASIR MANUAL GO DIGITAL!');
                    setSubheading('Kelola penjualan, stok produk, absensi karyawan, hingga struk WhatsApp otomatis.');
                    setBadgeText('DISKON 50%');
                    setCtaText('Daftar di inkasir.com • Coba Gratis 14 Hari');
                    setMockupType('both');
                    setFeatures([
                      'POS Kasir Multi-Cabang',
                      'Nota WhatsApp Otomatis',
                      'Laporan Laba/Rugi Real-Time',
                      'Pembayaran QRIS & PPOB'
                    ]);
                  }}
                  size="large"
                >
                  Reset Default
                </Button>
                
                <Link to="/superadmin/marketing-material">
                  <Button type="link">Kembali ke Bahan Marketing</Button>
                </Link>
              </Space>
            </Form>
          </Card>
        </Col>

        {/* Real-time Preview (Right) */}
        <Col xs={24} lg={13} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Card 
            title="Pratinjau Poster (Real-time Canvas)" 
            bordered={false} 
            extra={
              <Button 
                type="primary" 
                icon={<DownloadOutlined />} 
                onClick={handleDownload}
                size="large"
                style={{
                  background: 'linear-gradient(135deg, #FF4F18 0%, #E03E0D 100%)',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 700,
                  boxShadow: '0 4px 12px rgba(255, 79, 24, 0.2)'
                }}
              >
                Unduh Poster (PNG)
              </Button>
            }
            style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)', width: '100%', textAlign: 'center' }}
          >
            {/* Styled wrapper with scaled canvas for responsiveness */}
            <div style={{ 
              background: '#F3F4F6', 
              borderRadius: 12, 
              padding: 16, 
              display: 'flex', 
              justifyContent: 'center', 
              alignItems: 'center',
              overflow: 'hidden',
              border: '1px solid #E5E7EB'
            }}>
              <canvas 
                ref={canvasRef} 
                style={{ 
                  width: '100%', 
                  maxWidth: 500, 
                  height: 'auto', 
                  aspectRatio: '1', 
                  borderRadius: 8,
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
                  background: '#FFF'
                }} 
              />
            </div>
            <div style={{ marginTop: 12 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Hasil unduhan poster berukuran resolusi tinggi 1080x1080 piksel, sangat pas untuk postingan Instagram Grid, Feed, atau Ads.
              </Text>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
