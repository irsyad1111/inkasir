import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card, Tabs, Form, Input, InputNumber, Button, Switch, Upload, Image,
  message, Row, Col, Divider, Typography, Space, Spin, Alert, Select, Tag, Tooltip, Slider
} from 'antd';
import {
  SaveOutlined, UploadOutlined, ShopOutlined, FileTextOutlined,
  EyeOutlined, LoadingOutlined, PrinterOutlined, UsbOutlined,
  GlobalOutlined, InfoCircleOutlined, CreditCardOutlined, BankOutlined,
  QrcodeOutlined, DollarOutlined, LockOutlined, AppstoreOutlined,
  CoffeeOutlined, ShoppingOutlined, ScissorOutlined, ToolOutlined,
  TableOutlined, TeamOutlined, WhatsAppOutlined, MessageOutlined,
  BgColorsOutlined, LayoutOutlined, CheckOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import { getStorageURL } from '../../store/authStore';
import { printViaUSB, printViaSerialPort } from '../../utils/escpos';

const { Title, Text } = Typography;
const { TextArea } = Input;

/* ─── Business Type config ─── */
const BUSINESS_TYPES = [
  { value: 'retail',  label: 'Toko Ritel / Minimarket', desc: 'Penjualan produk fisik, stok, dan eceran' },
  { value: 'fnb',     label: 'Warung Makan / Restoran / Café', desc: 'Pesanan makan, nomor meja, Dine In & Takeaway' },
  { value: 'salon',   label: 'Salon / Barbershop', desc: 'Layanan potong rambut & perawatan' },
  { value: 'other',   label: 'Lainnya', desc: 'Jenis usaha lain yang tidak termasuk di atas' },
];

/* ─── Live Receipt Preview ─── */
function ReceiptPreview({ info, settings = {} }) {
  const fmt = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
  return (
    <div style={{
      fontFamily: 'monospace',
      fontSize: 12,
      border: '1px dashed #d9d9d9',
      borderRadius: 8,
      padding: 16,
      background: '#fafafa',
      maxWidth: 300,
      margin: '0 auto',
    }}>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        {settings.receipt_show_logo && info.logoPreview && (
          <img
            src={getStorageURL(info.logoPreview)}
            alt="logo"
            style={{ height: 48, objectFit: 'contain', marginBottom: 6, display: 'block', margin: '0 auto 6px' }}
          />
        )}
        <div style={{ fontWeight: 700, fontSize: 15 }}>{info.name || 'Nama Toko'}</div>
        {settings.receipt_show_address && (
          <div style={{ fontSize: 10, color: '#666' }}>{info.address || 'Alamat Toko'}</div>
        )}
        {settings.receipt_show_phone && (
          <div style={{ fontSize: 10, color: '#666' }}>Tel: {info.phone || '-'}</div>
        )}
        {settings.receipt_show_email && info.email && (
          <div style={{ fontSize: 10, color: '#666' }}>{info.email}</div>
        )}
        {settings.social_media && (
          <div style={{ fontSize: 10, color: '#888' }}>{settings.social_media}</div>
        )}
      </div>

      <div style={{ borderTop: '1px dashed #ccc', margin: '6px 0' }} />

      {/* Header nota */}
      {settings.receipt_header && (
        <div style={{ textAlign: 'center', fontSize: 10, fontStyle: 'italic', marginBottom: 6, color: '#555', whiteSpace: 'pre-line' }}>
          {settings.receipt_header}
        </div>
      )}

      <div style={{ fontSize: 10, marginBottom: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>No. Invoice</span><strong>TRX20260520001</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Tanggal</span><span>20/5/2026</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Kasir</span><span>Nanda</span>
        </div>
      </div>

      <div style={{ borderTop: '1px dashed #ccc', margin: '6px 0' }} />

      <div style={{ marginBottom: 4 }}>
        <div style={{ fontWeight: 600 }}>Kaos Gym (Ukuran XL)</div>
        <div className="page-toolbar">
          <span>1 x Rp 100.000</span><span>Rp 100.000</span>
        </div>
      </div>

      <div style={{ borderTop: '1px dashed #ccc', margin: '6px 0' }} />

      <div className="page-toolbar">
        <span>Subtotal</span><span>Rp 100.000</span>
      </div>
      {settings.tax_enabled && parseFloat(settings.tax_rate || 0) > 0 && settings.tax_type !== 'inclusive' && (() => {
        const taxAmt = Math.round(100000 * (parseFloat(settings.tax_rate) / 100));
        const taxLbl = settings.tax_label || 'Pajak';
        return (
          <div className="page-toolbar">
            <span>{taxLbl} ({settings.tax_rate}%)</span>
            <span>+{fmt(taxAmt)}</span>
          </div>
        );
      })()}
      <div style={{ borderTop: '1px solid #333', margin: '4px 0' }} />
      <div className="page-toolbar">
        <span>TOTAL</span>
        <span>
          {settings.tax_enabled && parseFloat(settings.tax_rate || 0) > 0 && settings.tax_type !== 'inclusive'
            ? fmt(100000 + Math.round(100000 * (parseFloat(settings.tax_rate) / 100)))
            : 'Rp 100.000'}
        </span>
      </div>
      <div className="page-toolbar">
        <span>Bayar (CASH)</span><span>Rp 120.000</span>
      </div>
      <div className="page-toolbar">
        <span>Kembalian</span>
        <span>
          {settings.tax_enabled && parseFloat(settings.tax_rate || 0) > 0 && settings.tax_type !== 'inclusive'
            ? fmt(120000 - 100000 - Math.round(100000 * (parseFloat(settings.tax_rate) / 100)))
            : 'Rp 20.000'}
        </span>
      </div>

      <div style={{ borderTop: '1px dashed #ccc', margin: '6px 0' }} />

      {/* Footer nota */}
      <div style={{ textAlign: 'center', fontSize: 10, color: '#888', whiteSpace: 'pre-line' }}>
        <div>{settings.receipt_footer || 'Terima kasih!'}</div>
      </div>
    </div>
  );
}

/* ─── Kasir UI Live Preview Component ─── */
function KasirUIPreview({ theme }) {
  const primary = theme.kasir_primary_color || '#FF4F18';
  const bg = theme.kasir_bg_color || '#f8fafc';
  const isDark = theme.kasir_theme_mode === 'dark';
  const layout = theme.kasir_product_layout || 'grid';
  const cardSize = theme.kasir_card_size || 'medium';
  const showImg = theme.kasir_show_product_image !== false;
  const btnStyle = theme.kasir_button_style || 'solid';
  const showCashierName = theme.kasir_show_cashier_name !== false;

  const actualBg = isDark ? '#0f172a' : bg;
  const panelBg  = isDark ? '#1e293b' : '#ffffff';
  const textColor = isDark ? '#f1f5f9' : '#0f172a';
  const subText   = isDark ? '#94a3b8' : '#64748b';
  const borderC   = isDark ? '#334155' : '#e2e8f0';

  const cardPad = cardSize === 'small' ? 6 : cardSize === 'large' ? 14 : 10;
  const cardFont = cardSize === 'small' ? 10 : cardSize === 'large' ? 13 : 11;
  const cardCols = layout === 'list' ? 1 : cardSize === 'large' ? 2 : 3;

  const getBtnStyle = () => {
    if (btnStyle === 'outline') return { background: 'transparent', border: `2px solid ${primary}`, color: primary, borderRadius: 8 };
    if (btnStyle === 'rounded') return { background: primary, border: 'none', color: '#fff', borderRadius: 999 };
    return { background: primary, border: 'none', color: '#fff', borderRadius: 10 };
  };

  const demoProducts = ['Kopi Susu', 'Es Teh', 'Mie Ayam'];

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', border: `1px solid ${borderC}`, borderRadius: 14, overflow: 'hidden', maxWidth: 480, margin: '0 auto', boxShadow: '0 8px 30px rgba(0,0,0,0.08)' }}>
      {/* Header */}
      <div style={{ background: primary, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>Kasir – Toko Saya</div>
        {showCashierName && <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11 }}>Nanda</div>}
      </div>
      {/* Body */}
      <div style={{ display: 'flex', background: actualBg, height: 180 }}>
        {/* Product Grid/List */}
        <div style={{ flex: 1, padding: 10, overflowY: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cardCols}, 1fr)`, gap: 6 }}>
            {demoProducts.map((name, i) => (
              <div key={i} style={{ background: panelBg, border: `1px solid ${borderC}`, borderRadius: 10, padding: cardPad, display: 'flex', flexDirection: layout === 'list' ? 'row' : 'column', alignItems: layout === 'list' ? 'center' : 'flex-start', gap: 6 }}>
                {showImg && (
                  <div style={{ width: layout === 'list' ? 28 : '100%', height: layout === 'list' ? 28 : 32, borderRadius: 6, background: `${primary}22`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>🍵</div>
                )}
                <div>
                  <div style={{ fontSize: cardFont, fontWeight: 700, color: textColor }}>{name}</div>
                  <div style={{ fontSize: cardFont - 1, color: primary, fontWeight: 600 }}>Rp 15.000</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Cart Side */}
        <div style={{ width: 120, background: panelBg, borderLeft: `1px solid ${borderC}`, padding: 10, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: subText, marginBottom: 6 }}>PESANAN</div>
            <div style={{ fontSize: 10, color: textColor, background: isDark ? '#0f172a' : '#f8fafc', borderRadius: 6, padding: '4px 6px', marginBottom: 4 }}>Kopi Susu x1</div>
            <div style={{ fontSize: 10, color: textColor, background: isDark ? '#0f172a' : '#f8fafc', borderRadius: 6, padding: '4px 6px' }}>Es Teh x2</div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: subText, marginBottom: 6 }}>Total: <strong style={{ color: primary }}>Rp 45rb</strong></div>
            <button style={{ ...getBtnStyle(), width: '100%', padding: '5px 0', fontSize: 10, fontWeight: 700, cursor: 'pointer', display: 'block' }}>BAYAR</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Component ─── */
export default function StoreSettings() {
  const navigate = useNavigate();
  const [infoForm]     = Form.useForm();
  const [receiptForm]  = Form.useForm();
  const [printerForm]  = Form.useForm();
  const [paymentForm]  = Form.useForm();
  const [businessForm] = Form.useForm();
  const [waForm]       = Form.useForm();
  const [kasirForm]    = Form.useForm();
  const [attendanceForm] = Form.useForm();
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [qrisUploading, setQrisUploading] = useState(false);
  const [qrisPreview, setQrisPreview]     = useState(null);
  const [activeTab, setActiveTab]         = useState('business');
  const [selectedBizType, setSelectedBizType] = useState('retail');
  const [activePlan, setActivePlan] = useState(null);
  const [publicSettings, setPublicSettings] = useState(null);
  const [qrisStatus, setQrisStatus] = useState('unverified');
  const [hasSharedQris, setHasSharedQris] = useState(false);
  const [isQrisManualActive, setIsQrisManualActive] = useState(false);

  const [isWhatsappModuleActive, setIsWhatsappModuleActive] = useState(false);

  useEffect(() => {
    axios.get('/admin/license')
      .then(res => {
        if (res.data?.plan) {
          setActivePlan(res.data.plan);
        }
      })
      .catch(() => {});

    axios.get('/admin/modules')
      .then(res => {
        const active = res.data?.modules?.find(m => m.key === 'inwhatsapp')?.is_active;
        setIsWhatsappModuleActive(!!active);
      })
      .catch(() => {});

    axios.get('/public/system-settings')
      .then(res => {
        setPublicSettings(res.data);
      })
      .catch(() => {});
  }, []);

  // Kasir UI theme live preview state
  const [kasirTheme, setKasirTheme] = useState({
    kasir_primary_color: '#FF4F18',
    kasir_bg_color: '#f8fafc',
    kasir_product_layout: 'grid',
    kasir_card_size: 'medium',
    kasir_show_product_image: true,
    kasir_button_style: 'solid',
    kasir_show_cashier_name: true,
    kasir_theme_mode: 'light',
  });

  // state untuk live preview
  const [previewInfo, setPreviewInfo] = useState({
    name: '', phone: '', address: '', email: '', logoPreview: null,
  });
  const [previewSettings, setPreviewSettings] = useState({
    receipt_header: '',
    receipt_footer: '',
    receipt_show_logo: true,
    receipt_show_address: true,
    receipt_show_phone: true,
    receipt_show_email: false,
    social_media: '',
  });

  // ─── Fetch settings ───
  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get('/admin/store-settings');
      infoForm.setFieldsValue({
        name: data.name,
        phone: data.phone,
        address: data.address,
        email: data.email,
      });
      receiptForm.setFieldsValue(data.settings);
      printerForm.setFieldsValue({
        printer_paper_width: data.settings?.printer_paper_width || '80',
        printer_mode:        data.settings?.printer_mode        || 'browser',
        printer_auto_print:  data.settings?.printer_auto_print  || false,
        print_receipt:       data.settings?.print_receipt       ?? true,
        print_queue:         data.settings?.print_queue         ?? true,
        print_kitchen:       data.settings?.print_kitchen       ?? true,
      });
      // Business type settings
      const biz = {
        business_type:           data.settings?.business_type          || 'retail',
        business_type_label:     data.settings?.business_type_label    || '',
        fnb_order_type_enabled:  data.settings?.fnb_order_type_enabled ?? true,
        fnb_table_enabled:       data.settings?.fnb_table_enabled      ?? true,
        fnb_table_count:         data.settings?.fnb_table_count        ?? 10,
        fnb_service_charge:      data.settings?.fnb_service_charge     ?? 0,
        self_order_primary_color: data.settings?.self_order_primary_color || '#f06209',
      };
      businessForm.setFieldsValue(biz);
      setSelectedBizType(biz.business_type);
      setQrisStatus(data.qris_status || 'unverified');
      setHasSharedQris(!!data.has_shared_qris);
      setIsQrisManualActive(!!data.settings?.payment_qris_manual_active);

      // Payment settings
      paymentForm.setFieldsValue({
        payment_cash_active:         data.settings?.payment_cash_active         ?? true,
        payment_qris_manual_active:  data.settings?.payment_qris_manual_active  ?? false,
        payment_bank_active:         data.settings?.payment_bank_active         ?? false,
        payment_bank_name:           data.settings?.payment_bank_name           ?? '',
        payment_bank_account_name:   data.settings?.payment_bank_account_name   ?? '',
        payment_bank_account_number: data.settings?.payment_bank_account_number ?? '',
        payment_ipaymu_active:       data.settings?.payment_ipaymu_active       ?? false,
        payment_duitku_merchant_code: data.settings?.payment_duitku_merchant_code ?? data.settings?.payment_ipaymu_va ?? '',
        payment_duitku_api_key:      data.settings?.payment_duitku_api_key      ?? data.settings?.payment_ipaymu_api_key ?? '',
        payment_duitku_sandbox:      data.settings?.payment_duitku_sandbox      ?? data.settings?.payment_ipaymu_sandbox ?? true,
        payment_qris_shared_active:  data.settings?.payment_qris_shared_active  ?? false,
      });
      // WhatsApp & Poin settings
      waForm.setFieldsValue({
        fonnte_token:         data.settings?.fonnte_token         ?? '',
        send_receipt_wa:      data.settings?.send_receipt_wa      ?? false,
        send_receipt_email:   data.settings?.send_receipt_email   ?? false,
        enable_member_points: data.settings?.enable_member_points ?? false,
        blast_delay:          data.settings?.blast_delay          ?? 15,
      });
      // Absensi settings
      attendanceForm.setFieldsValue({
        attendance_require_location: data.settings?.attendance_require_location ?? false,
        attendance_require_selfie:   data.settings?.attendance_require_selfie   ?? false,
        attendance_location_lat:     data.settings?.attendance_location_lat     ?? '',
        attendance_location_lng:     data.settings?.attendance_location_lng     ?? '',
        attendance_location_radius:  data.settings?.attendance_location_radius  ?? 100,
        attendance_clock_in_enabled: data.settings?.attendance_clock_in_enabled ?? false,
        attendance_clock_in_start:   data.settings?.attendance_clock_in_start   ?? '07:00',
        attendance_clock_in_end:     data.settings?.attendance_clock_in_end     ?? '10:00',
        attendance_clock_out_start:  data.settings?.attendance_clock_out_start  ?? '16:00',
        attendance_clock_out_end:    data.settings?.attendance_clock_out_end    ?? '20:00',
      });
      // Kasir UI Theme settings
      const kasirDefaults = {
        kasir_primary_color:      data.settings?.kasir_primary_color      || '#FF4F18',
        kasir_bg_color:           data.settings?.kasir_bg_color           || '#f8fafc',
        kasir_product_layout:     data.settings?.kasir_product_layout     || 'grid',
        kasir_card_size:          data.settings?.kasir_card_size          || 'medium',
        kasir_show_product_image: data.settings?.kasir_show_product_image ?? true,
        kasir_button_style:       data.settings?.kasir_button_style       || 'solid',
        kasir_show_cashier_name:  data.settings?.kasir_show_cashier_name  ?? true,
        kasir_theme_mode:         data.settings?.kasir_theme_mode         || 'light',
      };
      kasirForm.setFieldsValue(kasirDefaults);
      setKasirTheme(kasirDefaults);
      if (data.settings?.payment_qris_manual_image) {
        setQrisPreview(data.settings.payment_qris_manual_image.startsWith('http')
          ? data.settings.payment_qris_manual_image
          : `/storage/${data.settings.payment_qris_manual_image}`);
      }

      setPreviewInfo({
        name: data.name,
        phone: data.phone,
        address: data.address,
        email: data.email,
        logoPreview: data.logo,
      });
      setPreviewSettings({
        receipt_header: '',
        receipt_footer: '',
        receipt_show_logo: true,
        receipt_show_address: true,
        receipt_show_phone: true,
        receipt_show_email: false,
        social_media: '',
        ...(data.settings || {}),
      });
    } catch (err) {
      message.error('Gagal memuat pengaturan toko');
    } finally {
      setLoading(false);
    }
  }, [infoForm, receiptForm, printerForm, paymentForm, businessForm, waForm, kasirForm, attendanceForm]);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  // ─── Save pengaturan WA & Poin ───
  const handleSaveWa = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan WhatsApp & Poin berhasil disimpan!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Save pengaturan Absensi ───
  const handleSaveAttendance = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan absensi berhasil disimpan!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Save info toko ───
  const handleSaveInfo = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', values);
      message.success('Informasi toko berhasil disimpan!');
      setPreviewInfo(prev => ({ ...prev, ...values }));
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Save pengaturan nota ───
  const handleSaveReceipt = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan nota berhasil disimpan!');
      setPreviewSettings(prev => ({ ...prev, ...values }));
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Save pengaturan printer ───
  const handleSavePrinter = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan printer berhasil disimpan!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrint = async () => {
    try {
      const paperWidth = printerForm.getFieldValue('printer_paper_width') || '80';
      const charsPerLine = paperWidth === '58' ? 32 : 48;
      
      const buf = [];
      const push = (...bytes) => bytes.forEach(b => buf.push(b));
      const cmd  = (c) => c.forEach(b => buf.push(b));
      const encodeText = (str = '') => {
        return str.split('').map(c => {
          const code = c.charCodeAt(0);
          return code > 127 ? 63 : code;
        });
      };
      const text = (str) => encodeText(str).forEach(b => buf.push(b));
      const line = (str = '') => { text(str); push(0x0A); };
      const centerText = (str, width) => {
        const pad = Math.max(0, Math.floor((width - str.length) / 2));
        return ' '.repeat(pad) + str;
      };
      const cline = (str) => line(centerText(str, charsPerLine));
      
      // Init
      cmd([0x1B, 0x40]);
      
      // Align Center
      cmd([0x1B, 0x61, 0x01]);
      cmd([0x1B, 0x45, 0x01]); // Bold on
      line("TES KONEKSI PRINTER");
      cmd([0x1B, 0x45, 0x00]); // Bold off
      
      line("Printer thermal terhubung!");
      line("Lebar Kertas: " + paperWidth + "mm");
      line("Sistem Kasir POS 2026");
      line("-".repeat(charsPerLine));
      
      // Feed & Cut
      cmd([0x1B, 0x64, 0x03]); // feed 3 lines
      cmd([0x1D, 0x56, 0x42, 0x01]); // cut partial
      
      const bytes = new Uint8Array(buf);
      
      try {
        await printViaUSB(bytes);
        message.success('Tes print berhasil dikirim via WebUSB!');
      } catch (usbErr) {
        console.warn('WebUSB test failed, trying Web Serial:', usbErr);
        if (usbErr.name === 'NotFoundError') {
          throw usbErr;
        }
        await printViaSerialPort(bytes);
        message.success('Tes print berhasil dikirim via Serial Port!');
      }
    } catch (err) {
      console.error('Test print error:', err);
      message.error(err.message || 'Gagal mengirim perintah tes print');
    }
  };

  // ─── Save pengaturan metode pembayaran ───
  const handleSavePayment = async (values) => {
    if (values.payment_qris_shared_active && (!hasSharedQris || qrisStatus !== 'approved')) {
      message.error('Gagal mengaktifkan QRIS Terpusat. Status KYC Anda belum disetujui (Approved) atau lisensi Anda tidak mendukung fitur ini.');
      return;
    }
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan metode pembayaran berhasil disimpan!');
      setIsQrisManualActive(!!values.payment_qris_manual_active);
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Save jenis usaha ───
  const handleSaveBusiness = async (values) => {
    if (values.self_order_qris_active && (!hasSharedQris || qrisStatus !== 'approved')) {
      message.error('Gagal mengaktifkan Pembayaran QRIS Mandiri. Status KYC Anda belum disetujui (Approved) atau lisensi Anda tidak mendukung fitur ini.');
      return;
    }
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Pengaturan jenis usaha berhasil disimpan!');
      setSelectedBizType(values.business_type);
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Save tampilan kasir ───
  const handleSaveKasir = async (values) => {
    setSaving(true);
    try {
      await axios.put('/admin/store-settings', { settings: values });
      message.success('Tampilan kasir berhasil disimpan! Kasir akan menggunakan tema baru saat berikutnya login.');
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  // ─── Upload gambar QRIS ───
  const handleQrisUpload = async ({ file }) => {
    const rawFile = file.originFileObj || file;
    if (!rawFile) return false;
    setQrisUploading(true);
    const formData = new FormData();
    formData.append('qris_image', rawFile);
    try {
      const { data } = await axios.post('/admin/store-settings/qris-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      message.success('Gambar QRIS berhasil diupload!');
      setQrisPreview(data.qris_image);
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal upload QRIS');
    } finally {
      setQrisUploading(false);
    }
    return false;
  };

  // ─── Upload logo ───
  const handleLogoUpload = async ({ file }) => {
    const rawFile = file.originFileObj || file;
    if (!rawFile) return false;
    setLogoUploading(true);
    const formData = new FormData();
    formData.append('logo', rawFile);
    try {
      const { data } = await axios.post('/admin/store-settings/logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      message.success('Logo berhasil diupload!');
      setPreviewInfo(prev => ({ ...prev, logoPreview: data.logo }));
    } catch (err) {
      message.error(err.response?.data?.message || 'Gagal upload logo');
    } finally {
      setLogoUploading(false);
    }
    return false; // prevent antd auto upload
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
        <Spin indicator={<LoadingOutlined style={{ fontSize: 36 }} spin />} tip="Memuat pengaturan..." />
      </div>
    );
  }

  const tabItems = [
    {
      key: 'business',
      label: <span><AppstoreOutlined /> Jenis Usaha</span>,
      children: (
        <Form
          form={businessForm}
          layout="vertical"
          onFinish={handleSaveBusiness}
          onValuesChange={(changed) => {
            if (changed.business_type) setSelectedBizType(changed.business_type);
          }}
        >
          <Alert
            type="info"
            showIcon
            message="Pilih jenis usaha Anda agar tampilan kasir menyesuaikan secara otomatis (meja, pesanan, dll.)."
            style={{ marginBottom: 24 }}
          />

          {/* Pilihan jenis usaha */}
          <Form.Item name="business_type" label="Jenis Usaha">
            <Select size="large" style={{ maxWidth: 480 }}>
              {BUSINESS_TYPES.map(bt => {
                const isFnbDisabled = bt.value === 'fnb' && activePlan && !activePlan.has_fnb_features;
                return (
                  <Select.Option key={bt.value} value={bt.value} disabled={isFnbDisabled}>
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {bt.label} {isFnbDisabled && <span style={{ color: '#ef4444', fontSize: 11, fontWeight: 'normal', marginLeft: 8 }}>(Butuh Upgrade Paket Premium)</span>}
                      </div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{bt.desc}</div>
                    </div>
                  </Select.Option>
                );
              })}
            </Select>
          </Form.Item>

          <Form.Item name="business_type_label" label="Label Custom (opsional)" tooltip="Nama khusus untuk jenis usaha Anda, misal: Warung Soto Pak Budi">
            <Input placeholder="Contoh: Warung Soto Pak Budi" style={{ maxWidth: 480 }} />
          </Form.Item>

          {/* FnB Settings — hanya muncul jika pilih fnb */}
          {selectedBizType === 'fnb' && (
            <>
              <Divider orientation="left"><CoffeeOutlined /> Pengaturan Warung Makan / Restoran</Divider>

              <Card
                size="small"
                style={{
                  borderRadius: 12,
                  marginBottom: 24,
                  border: '1px solid #fed7aa',
                  background: 'linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)',
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
                }}
              >
                <div style={{ padding: '8px 12px' }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#c2410c', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span>🍽️ Panduan Setup Cepat Fitur Resto / F&B</span>
                  </div>
                  <p style={{ fontSize: 12, color: '#7c2d12', margin: '0 0 16px 0' }}>
                    Ikuti langkah mudah berikut untuk mulai menerima pesanan digital langsung dari meja makan pelanggan Anda:
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <span style={{ color: '#10b981', fontSize: 16 }}><i className="fa-solid fa-circle-check"></i></span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                          Langkah 1: Aktifkan Fitur F&B
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          Atur sistem meja, biaya layanan, dan pembayaran QRIS mandiri di halaman ini (Tab Jenis Usaha) lalu simpan.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                          Langkah 2: Setup Nomor Meja & Unduh QR Code
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          Daftarkan jumlah meja dan unduh/cetak stiker QR Code meja di menu <a href="/admin/tables" onClick={(e) => { e.preventDefault(); navigate('/admin/tables'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Manajemen Meja & QR</a>.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                          Langkah 3: Kelola Daftar Menu Makanan & Minuman
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          Kelola menu makanan/minuman, kategori menu, dan varian rasa/porsi di menu <a href="/admin/products" onClick={(e) => { e.preventDefault(); navigate('/admin/products'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Kelola Produk & Menu</a>.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <span style={{ color: '#ea580c', fontSize: 16 }}><i className="fa-regular fa-circle"></i></span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>
                          Langkah 4: Buka Aplikasi Kasir & Terima Orderan
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                          Buka <a href="/pos/cashier" onClick={(e) => { e.preventDefault(); navigate('/pos/cashier'); }} style={{ color: '#ea580c', fontWeight: 600, textDecoration: 'underline' }}>Aplikasi Kasir (POS)</a>. Pelanggan bisa memesan langsung lewat scan meja, dan pesanannya otomatis masuk ke daftar antrean order kasir.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>

              <Row gutter={[24, 0]}>
                <Col xs={24} md={12}>
                  <Card
                    size="small"
                    style={{ borderRadius: 10, marginBottom: 16, border: '1px solid #fed7aa', background: '#fff7ed' }}
                  >
                    <div className="page-toolbar">
                      <div>
                        <div style={{ fontWeight: 700 }}>🏠 Dine In / Takeaway</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>Kasir wajib memilih jenis pesanan sebelum checkout</div>
                      </div>
                      <Form.Item name="fnb_order_type_enabled" valuePropName="checked" style={{ margin: 0 }}>
                        <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                      </Form.Item>
                    </div>
                  </Card>
                </Col>

                <Col xs={24} md={12}>
                  <Card
                    size="small"
                    style={{ borderRadius: 10, marginBottom: 16, border: '1px solid #bfdbfe', background: '#eff6ff' }}
                  >
                    <div className="page-toolbar">
                      <div>
                        <div style={{ fontWeight: 700 }}>🪑 Nomor Meja</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>Kasir bisa memilih atau memasukkan nomor meja</div>
                      </div>
                      <Form.Item name="fnb_table_enabled" valuePropName="checked" style={{ margin: 0 }}>
                        <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                      </Form.Item>
                    </div>
                  </Card>
                </Col>



                <Col xs={24} sm={12} md={8}>
                  <Form.Item
                    name="fnb_table_count"
                    label="Jumlah Meja"
                    tooltip="Tentukan jumlah meja tersedia. Kasir akan melihat grid tombol meja saat checkout."
                  >
                    <InputNumber min={1} max={500} style={{ width: '100%' }} addonAfter="meja" />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12} md={8}>
                  <Form.Item
                    name="fnb_service_charge"
                    label="Service Charge (%)"
                    tooltip="Biaya layanan otomatis (0 = nonaktif). Contoh: 5 untuk service charge 5%."
                  >
                    <InputNumber min={0} max={50} step={0.5} style={{ width: '100%' }} addonAfter="%" />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12} md={8}>
                  <Form.Item
                    label="Warna Tema QR Order"
                    tooltip="Kustomisasi warna tema utama pada halaman pemesanan meja mandiri pelanggan Anda."
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <Form.Item name="self_order_primary_color" noStyle>
                        <Input type="color" style={{ width: 60, height: 36, padding: 2, cursor: 'pointer', borderRadius: 6, border: '1px solid #d9d9d9' }} />
                      </Form.Item>
                      <span style={{ fontSize: 12, color: '#64748b', fontWeight: 500 }}>Klik untuk pilih warna</span>
                    </div>
                  </Form.Item>
                </Col>
              </Row>

              <Alert
                type="success"
                showIcon
                message="Preview Tampilan Kasir (Mode FnB)"
                description="Kasir akan menampilkan tombol Dine In / Takeaway di bagian atas, dan grid nomor meja saat checkout. Label 'Produk' berubah menjadi 'Menu', 'Keranjang' menjadi 'Pesanan'."
                style={{ marginBottom: 16 }}
              />
            </>
          )}

          {selectedBizType === 'salon' && (
            <Alert type="info" showIcon message="Mode Salon / Barbershop" description="Kasir akan menampilkan label layanan yang sesuai. Fitur meja tidak aktif di mode ini." style={{ marginBottom: 16 }} />
          )}


          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={saving}
              size="large"
              style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', border: 'none', fontWeight: 700 }}
            >
              Simpan Pengaturan Jenis Usaha
            </Button>
          </Form.Item>
        </Form>
      ),
    },
    {
      key: 'info',
      label: <span><ShopOutlined /> Informasi Toko</span>,
      children: (
        <Row gutter={32}>
          {/* Form */}
          <Col xs={24} lg={14}>
            <Form
              form={infoForm}
              layout="vertical"
              onFinish={handleSaveInfo}
              onValuesChange={(_, all) =>
                setPreviewInfo(prev => ({ ...prev, ...all }))
              }
            >
              <Alert
                type="info"
                showIcon
                message="Informasi ini ditampilkan di bagian atas struk/nota kasir."
                style={{ marginBottom: 20 }}
              />

              {/* Logo Upload */}
              <Form.Item label="Logo Toko">
                <Space align="start" size={16}>
                  {previewInfo.logoPreview ? (
                    <Image
                      src={previewInfo.logoPreview}
                      alt="Logo Toko"
                      width={80}
                      height={80}
                      style={{ objectFit: 'contain', border: '1px solid #e8e8e8', borderRadius: 8, padding: 4 }}
                      preview={false}
                    />
                  ) : (
                    <div style={{
                      width: 80, height: 80, border: '1px dashed #d9d9d9',
                      borderRadius: 8, display: 'flex', alignItems: 'center',
                      justifyContent: 'center', color: '#aaa', fontSize: 11,
                    }}>
                      Tidak ada logo
                    </div>
                  )}
                  <Space direction="vertical" size={4}>
                    <Upload
                      accept="image/jpeg,image/png,image/webp"
                      showUploadList={false}
                      beforeUpload={() => false}
                      onChange={({ file }) => handleLogoUpload({ file })}
                    >
                      <Button
                        icon={logoUploading ? <LoadingOutlined /> : <UploadOutlined />}
                        loading={logoUploading}
                      >
                        {logoUploading ? 'Mengupload...' : 'Upload Logo'}
                      </Button>
                    </Upload>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      Format: JPG, PNG, WebP. Maks 2MB.
                    </Text>
                  </Space>
                </Space>
              </Form.Item>

              <Divider style={{ margin: '12px 0' }} />

              <Form.Item
                name="name"
                label="Nama Toko"
                rules={[{ required: true, message: 'Nama toko wajib diisi' }]}
              >
                <Input prefix={<ShopOutlined />} placeholder="Contoh: Toko Serba Ada Jaya" size="large" />
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="phone" label="No. Telepon">
                    <Input placeholder="Contoh: 0812-3456-7890" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="email" label="Email Toko">
                    <Input placeholder="toko@email.com" />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item name="address" label="Alamat Toko">
                <TextArea rows={3} placeholder="Jl. Contoh No. 1, Kota, Provinsi" />
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SaveOutlined />}
                  loading={saving}
                  size="large"
                  style={{ width: '100%' }}
                >
                  Simpan Informasi Toko
                </Button>
              </Form.Item>
            </Form>
          </Col>

          {/* Preview */}
          <Col xs={24} lg={10}>
            <div style={{ position: 'sticky', top: 24 }}>
              <Title level={5} style={{ marginBottom: 12 }}>
                <EyeOutlined /> Preview Nota
              </Title>
              <ReceiptPreview info={previewInfo} settings={previewSettings} />
            </div>
          </Col>
        </Row>
      ),
    },
    {
      key: 'receipt',
      label: <span><FileTextOutlined /> Nota / Struk</span>,
      children: (
        <Row gutter={32}>
          {/* Form */}
          <Col xs={24} lg={14}>
            <Form
              form={receiptForm}
              layout="vertical"
              onFinish={handleSaveReceipt}
              onValuesChange={(_, all) => setPreviewSettings(prev => ({ ...prev, ...all }))}
            >
              <Alert
                type="info"
                showIcon
                message="Kustomisasi teks dan konten yang tampil di struk kasir."
                style={{ marginBottom: 20 }}
              />

              <Form.Item name="receipt_header" label="Teks Header Nota">
                <TextArea
                  rows={2}
                  placeholder="Contoh: Selamat berbelanja, semoga puas!"
                  maxLength={300}
                  showCount
                />
              </Form.Item>

              <Form.Item name="receipt_footer" label="Teks Footer Nota">
                <TextArea
                  rows={2}
                  placeholder="Contoh: Barang yang sudah dibeli tidak dapat dikembalikan"
                  maxLength={300}
                  showCount
                />
              </Form.Item>

              <Form.Item name="social_media" label="Media Sosial (opsional)">
                <Input placeholder="Contoh: @toko_jaya | WA: 08123456789" />
              </Form.Item>

              <Divider orientation="left">Tampilkan di Nota</Divider>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="receipt_show_logo" label="Logo Toko" valuePropName="checked">
                    <Switch checkedChildren="Tampil" unCheckedChildren="Sembunyikan" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="receipt_show_address" label="Alamat Toko" valuePropName="checked">
                    <Switch checkedChildren="Tampil" unCheckedChildren="Sembunyikan" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="receipt_show_phone" label="Nomor Telepon" valuePropName="checked">
                    <Switch checkedChildren="Tampil" unCheckedChildren="Sembunyikan" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="receipt_show_email" label="Email Toko" valuePropName="checked">
                    <Switch checkedChildren="Tampil" unCheckedChildren="Sembunyikan" />
                  </Form.Item>
                </Col>
              </Row>

              <Divider orientation="left">Pajak / PPN</Divider>

              <Form.Item name="tax_enabled" label="Aktifkan Pajak" valuePropName="checked">
                <Switch
                  checkedChildren="Aktif"
                  unCheckedChildren="Nonaktif"
                />
              </Form.Item>

              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item
                    name="tax_rate"
                    label="Tarif Pajak (%)"
                    tooltip="Contoh: 11 untuk PPN 11%, 10 untuk pajak daerah 10%"
                  >
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      suffix="%"
                      placeholder="0"
                    />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item
                    name="tax_type"
                    label="Jenis Pajak"
                    tooltip="Exclusive: ditambahkan di atas harga. Inclusive: sudah termasuk dalam harga."
                  >
                    <Select>
                      <Select.Option value="exclusive">Exclusive (ditambah)</Select.Option>
                      <Select.Option value="inclusive">Inclusive (sudah termasuk)</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="tax_label" label="Label di Struk">
                    <Input placeholder="PPN" />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<SaveOutlined />}
                  loading={saving}
                  size="large"
                  style={{ width: '100%' }}
                >
                  Simpan Pengaturan Nota
                </Button>
              </Form.Item>
            </Form>
          </Col>

          {/* Preview */}
          <Col xs={24} lg={10}>
            <div style={{ position: 'sticky', top: 24 }}>
              <Title level={5} style={{ marginBottom: 12 }}>
                <EyeOutlined /> Preview Nota
              </Title>
              <ReceiptPreview info={previewInfo} settings={previewSettings} />
            </div>
          </Col>
        </Row>
      ),
    },
    {
      key: 'printer',
      label: <span><PrinterOutlined /> Printer</span>,
      children: (
        <Row gutter={32}>
          {/* Form */}
          <Col xs={24} lg={14}>
            <Form
              form={printerForm}
              layout="vertical"
              onFinish={handleSavePrinter}
              initialValues={{ printer_paper_width: '80', printer_mode: 'browser', printer_auto_print: false }}
            >
              <Alert
                type="info"
                showIcon
                message="Konfigurasi printer thermal yang digunakan di kasir."
                style={{ marginBottom: 20 }}
              />

              <Form.Item
                name="printer_paper_width"
                label="Lebar Kertas Thermal"
              >
                <Select size="large">
                  <Select.Option value="58">
                    <Space><Tag color="blue">58mm</Tag> Kertas kecil (standar minimarket)</Space>
                  </Select.Option>
                  <Select.Option value="80">
                    <Space><Tag color="green">80mm</Tag> Kertas standar (Epson TM, POS-80)</Space>
                  </Select.Option>
                </Select>
              </Form.Item>

              <Form.Item
                name="printer_mode"
                label="Mode Cetak"
              >
                <Select size="large">
                  <Select.Option value="browser">
                    <Space><GlobalOutlined /> Browser — dialog print sistem operasi</Space>
                  </Select.Option>
                  <Select.Option value="usb">
                    <Space><UsbOutlined /> USB Langsung — ESC/POS tanpa dialog (Chrome/Edge)</Space>
                  </Select.Option>
                </Select>
              </Form.Item>

              <Form.Item
                name="printer_auto_print"
                label="Cetak Otomatis setelah Transaksi"
                valuePropName="checked"
              >
                <Switch
                  checkedChildren="Aktif — cetak langsung"
                  unCheckedChildren="Nonaktif — klik manual"
                />
              </Form.Item>

              <Divider orientation="left"><PrinterOutlined /> Fitur Cetak Nota</Divider>

              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item
                    name="print_receipt"
                    label="Struk Pembayaran"
                    valuePropName="checked"
                  >
                    <Switch checkedChildren="Cetak" unCheckedChildren="Jangan" />
                  </Form.Item>
                </Col>
              </Row>

              {selectedBizType === 'fnb' && (
                <>
                  <Divider orientation="left" style={{ borderColor: '#f59e0b' }}>
                    🍽️ Cetak F&B (Resto / Kafe)
                  </Divider>
                  <Alert
                    type="warning"
                    showIcon
                    message="Pengaturan berikut hanya berlaku untuk usaha F&B (Restoran / Kafe)"
                    style={{ marginBottom: 16, fontSize: 12 }}
                  />
                  <Row gutter={16}>
                    <Col span={12}>
                      <Form.Item
                        name="print_queue"
                        label="Nomor Antrian"
                        valuePropName="checked"
                        tooltip="Cetak slip nomor antrian otomatis ke pelanggan saat checkout."
                      >
                        <Switch checkedChildren="Cetak" unCheckedChildren="Jangan" />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item
                        name="print_kitchen"
                        label="Nota Dapur"
                        valuePropName="checked"
                        tooltip="Cetak slip pesanan ke printer dapur/koki secara otomatis."
                      >
                        <Switch checkedChildren="Cetak" unCheckedChildren="Jangan" />
                      </Form.Item>
                    </Col>
                  </Row>
                </>
              )}

              <Form.Item>
                <Space style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<SaveOutlined />}
                    loading={saving}
                    size="large"
                    style={{ width: '100%' }}
                  >
                    Simpan Pengaturan Printer
                  </Button>
                  <Button
                    type="default"
                    icon={<PrinterOutlined />}
                    size="large"
                    style={{ width: '100%', borderColor: '#16a34a', color: '#16a34a' }}
                    onClick={handleTestPrint}
                  >
                    Tes Cetak Printer (USB/ESC/POS)
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Col>

          {/* Info panel */}
          <Col xs={24} lg={10}>
            <div style={{ position: 'sticky', top: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Alert
                type="success"
                icon={<GlobalOutlined />}
                showIcon
                message="Mode Browser"
                description={
                  <ul style={{ margin: '4px 0 0', paddingLeft: 16, fontSize: 12 }}>
                    <li>Kompatibel semua browser (Chrome, Firefox, Safari)</li>
                    <li>Muncul dialog pilih printer dari sistem operasi</li>
                    <li>Set printer thermal sebagai default di OS</li>
                    <li>Ukuran kertas diatur sesuai pilihan lebar (58/80mm)</li>
                  </ul>
                }
              />
              <Alert
                type="warning"
                icon={<UsbOutlined />}
                showIcon
                message="Mode USB Langsung (ESC/POS)"
                description={
                  <ul style={{ margin: '4px 0 0', paddingLeft: 16, fontSize: 12 }}>
                    <li>Hanya Chrome / Edge versi terbaru</li>
                    <li>Printer harus terhubung via USB ke komputer kasir</li>
                    <li>Cetak langsung tanpa dialog — lebih cepat</li>
                    <li>Pertama kali: browser akan minta izin memilih port</li>
                  </ul>
                }
              />
              <Alert
                type="info"
                icon={<InfoCircleOutlined />}
                showIcon
                message="Tips Auto-Cetak"
                description="Jika aktif, struk akan langsung dicetak begitu transaksi selesai tanpa perlu klik tombol Cetak."
              />
            </div>
          </Col>
        </Row>
      ),
    },
    {
      key: 'payment',
      label: <span><CreditCardOutlined /> Metode Pembayaran</span>,
      children: (
        <Form
          form={paymentForm}
          layout="vertical"
          onFinish={handleSavePayment}
        >
          <Alert
            type="info"
            showIcon
            message="Aktifkan metode pembayaran yang ingin tersedia di kasir. Pengaturan ini berlaku untuk semua kasir di toko Anda."
            style={{ marginBottom: 24 }}
          />

          {/* ── Tunai ── */}
          <Card
            size="small"
            style={{ marginBottom: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <Row justify="space-between" align="middle">
              <Space>
                <DollarOutlined style={{ fontSize: 20, color: '#16a34a' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Tunai (Cash)</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Pembayaran langsung menggunakan uang tunai</div>
                </div>
              </Space>
              <Form.Item name="payment_cash_active" valuePropName="checked" style={{ margin: 0 }}>
                <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
              </Form.Item>
            </Row>
          </Card>

          {/* ── QRIS Manual ── */}
          <Card
            size="small"
            style={{ marginBottom: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
              <Space>
                <QrcodeOutlined style={{ fontSize: 20, color: '#7c3aed' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>QRIS Manual</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Upload gambar QRIS toko Anda, kasir akan menampilkannya kepada pelanggan</div>
                </div>
              </Space>
              <Form.Item name="payment_qris_manual_active" valuePropName="checked" style={{ margin: 0 }}>
                <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
              </Form.Item>
            </Row>
            <Row gutter={16} align="middle">
              <Col>
                {qrisPreview ? (
                  <Image
                    src={qrisPreview}
                    alt="QRIS"
                    width={100}
                    height={100}
                    style={{ objectFit: 'contain', border: '1px solid #e8e8e8', borderRadius: 8, padding: 4 }}
                    preview={false}
                  />
                ) : (
                  <div style={{
                    width: 100, height: 100, border: '2px dashed #c084fc',
                    borderRadius: 8, display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    color: '#c084fc', fontSize: 11, gap: 4,
                  }}>
                    <QrcodeOutlined style={{ fontSize: 28 }} />
                    <span>Belum ada QRIS</span>
                  </div>
                )}
              </Col>
              <Col>
                <Space direction="vertical" size={4}>
                  <Upload
                    accept="image/jpeg,image/png,image/webp"
                    showUploadList={false}
                    beforeUpload={() => false}
                    onChange={({ file }) => handleQrisUpload({ file })}
                  >
                    <Button
                      icon={qrisUploading ? <LoadingOutlined /> : <UploadOutlined />}
                      loading={qrisUploading}
                      style={{ borderColor: '#7c3aed', color: '#7c3aed' }}
                    >
                      {qrisUploading ? 'Mengupload...' : 'Upload Gambar QRIS'}
                    </Button>
                  </Upload>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    Format: JPG, PNG, WebP. Maks 2MB. Gunakan QRIS dari bank atau penyedia Anda.
                  </Typography.Text>
                </Space>
              </Col>
            </Row>
          </Card>

          {/* ── Transfer Bank Manual ── */}
          <Card
            size="small"
            style={{ marginBottom: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
              <Space>
                <BankOutlined style={{ fontSize: 20, color: '#0891b2' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>Transfer Bank Manual</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>Kasir akan menampilkan nomor rekening tujuan kepada pelanggan</div>
                </div>
              </Space>
              <Form.Item name="payment_bank_active" valuePropName="checked" style={{ margin: 0 }}>
                <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
              </Form.Item>
            </Row>
            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <Form.Item name="payment_bank_name" label="Nama Bank">
                  <Input placeholder="Contoh: BCA, Mandiri, BNI" prefix={<BankOutlined />} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item name="payment_bank_account_number" label="Nomor Rekening">
                  <Input placeholder="Contoh: 1234567890" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item name="payment_bank_account_name" label="Atas Nama">
                  <Input placeholder="Nama pemilik rekening" />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          {/* ── QRIS Terpusat (InKasir) ── */}
          <Card
            size="small"
            style={{ marginBottom: 24, borderRadius: 10, border: '1px solid #fed7aa', background: '#fff7ed' }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <Row justify="space-between" align="middle">
              <Space>
                <SafetyCertificateOutlined style={{ fontSize: 20, color: '#f97316' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    QRIS Otomatis Terpusat (InKasir) 
                    <Tag color="orange" style={{ fontSize: 10, marginLeft: 6 }}>Instan</Tag>
                  </div>
                  <div style={{ fontSize: 12, color: '#c2410c' }}>
                    Terima pembayaran QRIS otomatis instan tanpa perlu mendaftar Payment Gateway sendiri.
                  </div>
                  {(!hasSharedQris || qrisStatus !== 'approved') && (
                    <div style={{ fontSize: 11, color: '#ef4444', marginTop: 4, fontWeight: 600 }}>
                      ⚠️ Fitur terkunci: Paket lisensi Anda harus mendukung QRIS Terpusat dan status KYC Anda harus disetujui (Approved) oleh Super Admin.
                    </div>
                  )}
                </div>
              </Space>
              <Form.Item name="payment_qris_shared_active" valuePropName="checked" style={{ margin: 0 }}>
                <Switch 
                  checkedChildren="Aktif" 
                  unCheckedChildren="Nonaktif" 
                  disabled={!hasSharedQris || qrisStatus !== 'approved'} 
                />
              </Form.Item>
            </Row>
          </Card>

          {/* ── Duitku Payment Gateway ── */}
          <Card
            size="small"
            style={{ marginBottom: 24, borderRadius: 10, border: '1px solid #fbbf24', background: '#fffbeb' }}
            styles={{ body: { padding: '16px 20px' } }}
          >
            <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
              <Space>
                <GlobalOutlined style={{ fontSize: 20, color: '#d97706' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>QRIS / Online via Duitku <Tag color="gold" style={{ fontSize: 10, marginLeft: 4 }}>Gateway</Tag></div>
                  <div style={{ fontSize: 12, color: '#92400e' }}>Pembayaran online otomatis — pelanggan scan QR, sistem verifikasi otomatis via Duitku</div>
                </div>
              </Space>
              <Form.Item name="payment_ipaymu_active" valuePropName="checked" style={{ margin: 0 }}>
                <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
              </Form.Item>
            </Row>
            <Alert
              type="warning"
              showIcon
              message="Daftar ke Duitku.com untuk mendapatkan Merchant Code dan API Key/Merchant Key Anda."
              description={
                publicSettings?.tutorial_duitku_url ? (
                  <span>
                    Butuh bantuan? Silakan pelajari{' '}
                    <a
                      href={publicSettings.tutorial_duitku_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontWeight: 700, textDecoration: 'underline', color: '#b45309' }}
                    >
                      Tutorial Cara Pemakaian & Integrasi Duitku
                    </a>.
                  </span>
                ) : null
              }
              style={{ marginBottom: 16, fontSize: 12 }}
            />
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="payment_duitku_merchant_code"
                  label={<span><LockOutlined /> Duitku Merchant Code</span>}
                >
                  <Input placeholder="Duitku Merchant Code Anda" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="payment_duitku_api_key"
                  label={<span><LockOutlined /> Duitku API Key (Merchant Key)</span>}
                >
                  <Input.Password placeholder="API Key / Merchant Key dari dashboard Duitku" />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item
                  name="payment_duitku_sandbox"
                  label="Mode Sandbox (Testing)"
                  valuePropName="checked"
                  tooltip="Aktifkan untuk testing tanpa uang sungguhan. Matikan ketika siap produksi."
                >
                  <Switch
                    checkedChildren="Sandbox (Testing)"
                    unCheckedChildren="Produksi (Live)"
                  />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={saving}
              size="large"
              style={{ width: '100%' }}
            >
              Simpan Pengaturan Metode Pembayaran
            </Button>
          </Form.Item>
        </Form>
      ),
    },
    {
      key: 'whatsapp_poin',
      label: <span><TeamOutlined style={{ color: '#f59e0b' }} /> Loyalitas & Struk</span>,
      children: (
        <Form
          form={waForm}
          layout="vertical"
          onFinish={handleSaveWa}
        >
          {/* Hidden fields to preserve state */}
          <Form.Item name="fonnte_token" style={{ display: 'none' }}><Input /></Form.Item>
          <Form.Item name="blast_delay" style={{ display: 'none' }}><InputNumber /></Form.Item>
          <Form.Item name="send_receipt_wa" style={{ display: 'none' }}><Switch /></Form.Item>

          <Alert
            type="info"
            showIcon
            icon={<TeamOutlined />}
            message="Loyalitas Poin & Pengiriman Nota Belanja"
            description="Kelola sistem loyalitas member dan otomatisasi pengiriman nota belanja toko Anda."
            style={{ marginBottom: 24, borderRadius: 8 }}
          />

          <Row gutter={24}>
            {/* Kolom Kiri: Notifikasi Nota */}
            <Col xs={24} lg={12}>
              <Card
                title={<Space><MessageOutlined style={{ color: '#3b82f6' }} /><span>Pengiriman Nota Belanja Otomatis</span></Space>}
                style={{ marginBottom: 20, borderRadius: 12, border: '1px solid #e2e8f0' }}
                styles={{ body: { padding: '20px 24px' } }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div className="page-toolbar">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>Kirim Nota via Email</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>Kirim email struk digital berdesain premium ke alamat email member setelah checkout</div>
                    </div>
                    <Form.Item name="send_receipt_email" valuePropName="checked" style={{ margin: 0 }}>
                      <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                    </Form.Item>
                  </div>
                </div>
              </Card>
            </Col>

            {/* Kolom Kanan: Poin Loyalitas */}
            <Col xs={24} lg={12}>
              <Card
                title={<Space><TeamOutlined style={{ color: '#f59e0b' }} /><span>Sistem Loyalitas & Poin</span></Space>}
                style={{ marginBottom: 20, borderRadius: 12, border: '1px solid #f59e0b', backgroundColor: '#fffbeb' }}
                styles={{ body: { padding: '20px 24px' } }}
              >
                <div className="page-toolbar">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#92400e' }}>Aktifkan Poin Member</div>
                    <div style={{ fontSize: 12, color: '#b45309' }}>Hitung dan akumulasi poin member pada setiap transaksi belanja di kasir</div>
                  </div>
                  <Form.Item name="enable_member_points" valuePropName="checked" style={{ margin: 0 }}>
                    <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
                  </Form.Item>
                </div>
                
                <Alert
                  type="warning"
                  showIcon
                  message="Aturan & Konfigurasi Poin"
                  description="Nilai tukar poin, pembelanjaan minimum, dan diskon per tingkat tier dapat disesuaikan pada tab menu 'Loyalty & Points' di panel samping kiri."
                  style={{ fontSize: 12, marginTop: 12 }}
                />
              </Card>
            </Col>
          </Row>

          <Form.Item style={{ marginTop: 12 }}>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={saving}
              size="large"
              style={{ width: '100%', height: 48, borderRadius: 8, background: '#10b981', borderColor: '#10b981' }}
            >
              Simpan Pengaturan Loyalitas & Struk
            </Button>
          </Form.Item>
        </Form>
      ),
    },
    {
      key: 'attendance',
      label: <span><TeamOutlined /> Absensi Karyawan</span>,
      children: (
        <Form
          form={attendanceForm}
          layout="vertical"
          onFinish={handleSaveAttendance}
        >
          <Alert
            type="info"
            showIcon
            message="Pengaturan Absensi Toko"
            description="Atur kewajiban karyawan Anda saat melakukan absen masuk & keluar di aplikasi mobile kasir."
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
              loading={saving}
              size="large"
              style={{ width: '100%', height: 48, borderRadius: 8, background: '#1d4ed8', borderColor: '#1d4ed8', fontWeight: 700 }}
            >
              Simpan Pengaturan Absensi
            </Button>
          </Form.Item>
        </Form>
      ),
    },
    {
      key: 'kasir_ui',
      label: <span><BgColorsOutlined /> Tampilan Kasir</span>,
      children: (() => {
        const COLOR_PRESETS = [
          { color: '#FF4F18', name: 'Oranye (Default)' },
          { color: '#3b82f6', name: 'Biru' },
          { color: '#10b981', name: 'Hijau Emerald' },
          { color: '#8b5cf6', name: 'Ungu' },
          { color: '#f59e0b', name: 'Kuning Amber' },
          { color: '#ef4444', name: 'Merah' },
          { color: '#06b6d4', name: 'Cyan' },
          { color: '#ec4899', name: 'Pink' },
          { color: '#14b8a6', name: 'Teal' },
          { color: '#64748b', name: 'Abu-abu' },
          { color: '#0f172a', name: 'Hitam Elegan' },
          { color: '#7c3aed', name: 'Violet' },
        ];
        const BG_PRESETS = [
          { color: '#f8fafc', name: 'Putih Salju' },
          { color: '#f0f9ff', name: 'Biru Muda' },
          { color: '#f0fdf4', name: 'Hijau Muda' },
          { color: '#fefce8', name: 'Krem' },
          { color: '#fff7ed', name: 'Peach Lembut' },
          { color: '#fdf4ff', name: 'Lavender' },
          { color: '#e2e8f0', name: 'Abu Terang' },
          { color: '#1e293b', name: 'Gelap Navy' },
        ];

        return (
          <Form
            form={kasirForm}
            layout="vertical"
            onFinish={handleSaveKasir}
            onValuesChange={(_, allValues) => setKasirTheme(allValues)}
          >
            <Alert
              type="info"
              showIcon
              icon={<BgColorsOutlined />}
              message="Kustomisasi Tampilan Kasir"
              description="Atur warna, layout, dan gaya interface kasir Anda. Preview di sebelah kanan akan memperlihatkan tampilan secara langsung."
              style={{ marginBottom: 24 }}
            />

            <Row gutter={[32, 0]}>
              {/* ── LEFT: Settings Form ── */}
              <Col xs={24} lg={14}>

                {/* Warna Utama */}
                <Divider orientation="left"><BgColorsOutlined /> Warna Tema</Divider>

                <Form.Item label="Warna Utama Kasir" name="kasir_primary_color" tooltip="Warna tombol, header, dan aksen utama kasir">
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                      {COLOR_PRESETS.map(p => (
                        <Tooltip key={p.color} title={p.name}>
                          <div
                            onClick={() => {
                              kasirForm.setFieldValue('kasir_primary_color', p.color);
                              setKasirTheme(prev => ({ ...prev, kasir_primary_color: p.color }));
                            }}
                            style={{
                              width: 36, height: 36, borderRadius: 10,
                              background: p.color,
                              cursor: 'pointer',
                              border: kasirTheme.kasir_primary_color === p.color ? '3px solid #0f172a' : '2px solid transparent',
                              boxShadow: kasirTheme.kasir_primary_color === p.color ? '0 0 0 2px white inset' : 'none',
                              display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s',
                            }}
                          >
                            {kasirTheme.kasir_primary_color === p.color && <CheckOutlined style={{ color: '#fff', fontSize: 14, fontWeight: 900 }} />}
                          </div>
                        </Tooltip>
                      ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <label style={{ fontSize: 12, color: '#64748b' }}>Atau masukkan kode hex kustom:</label>
                      <input
                        type="color"
                        value={kasirTheme.kasir_primary_color || '#FF4F18'}
                        onChange={e => {
                          kasirForm.setFieldValue('kasir_primary_color', e.target.value);
                          setKasirTheme(prev => ({ ...prev, kasir_primary_color: e.target.value }));
                        }}
                        style={{ width: 40, height: 32, borderRadius: 6, border: '1px solid #e2e8f0', cursor: 'pointer', padding: 2 }}
                      />
                      <Input
                        value={kasirTheme.kasir_primary_color || '#FF4F18'}
                        onChange={e => {
                          kasirForm.setFieldValue('kasir_primary_color', e.target.value);
                          setKasirTheme(prev => ({ ...prev, kasir_primary_color: e.target.value }));
                        }}
                        placeholder="#FF4F18"
                        style={{ width: 110, fontFamily: 'monospace', fontWeight: 700 }}
                        prefix={<div style={{ width: 14, height: 14, borderRadius: 3, background: kasirTheme.kasir_primary_color }} />}
                      />
                    </div>
                  </div>
                </Form.Item>

                <Form.Item label="Warna Background Kasir" name="kasir_bg_color" tooltip="Warna latar halaman kasir">
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                      {BG_PRESETS.map(p => (
                        <Tooltip key={p.color} title={p.name}>
                          <div
                            onClick={() => {
                              kasirForm.setFieldValue('kasir_bg_color', p.color);
                              setKasirTheme(prev => ({ ...prev, kasir_bg_color: p.color }));
                            }}
                            style={{
                              width: 36, height: 36, borderRadius: 10,
                              background: p.color,
                              cursor: 'pointer',
                              border: kasirTheme.kasir_bg_color === p.color ? '3px solid #0f172a' : '2px solid #e2e8f0',
                              boxShadow: kasirTheme.kasir_bg_color === p.color ? '0 0 0 2px rgba(0,0,0,0.15) inset' : 'none',
                              display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s',
                            }}
                          >
                            {kasirTheme.kasir_bg_color === p.color && <CheckOutlined style={{ fontSize: 13, fontWeight: 900, color: p.color === '#f8fafc' || p.color === '#f0f9ff' || p.color === '#f0fdf4' ? '#475569' : '#fff' }} />}
                          </div>
                        </Tooltip>
                      ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <label style={{ fontSize: 12, color: '#64748b' }}>Kode hex kustom:</label>
                      <input
                        type="color"
                        value={kasirTheme.kasir_bg_color || '#f8fafc'}
                        onChange={e => {
                          kasirForm.setFieldValue('kasir_bg_color', e.target.value);
                          setKasirTheme(prev => ({ ...prev, kasir_bg_color: e.target.value }));
                        }}
                        style={{ width: 40, height: 32, borderRadius: 6, border: '1px solid #e2e8f0', cursor: 'pointer', padding: 2 }}
                      />
                      <Input
                        value={kasirTheme.kasir_bg_color || '#f8fafc'}
                        onChange={e => {
                          kasirForm.setFieldValue('kasir_bg_color', e.target.value);
                          setKasirTheme(prev => ({ ...prev, kasir_bg_color: e.target.value }));
                        }}
                        placeholder="#f8fafc"
                        style={{ width: 110, fontFamily: 'monospace', fontWeight: 700 }}
                        prefix={<div style={{ width: 14, height: 14, borderRadius: 3, background: kasirTheme.kasir_bg_color, border: '1px solid #e2e8f0' }} />}
                      />
                    </div>
                  </div>
                </Form.Item>

                {/* Mode Gelap */}
                <Form.Item label="Mode Tema" name="kasir_theme_mode">
                  <div style={{ display: 'flex', gap: 12 }}>
                    {[{ val: 'light', label: '☀️ Light Mode', desc: 'Tampilan terang (default)' }, { val: 'dark', label: '🌙 Dark Mode', desc: 'Tampilan gelap elegan' }].map(opt => (
                      <div
                        key={opt.val}
                        onClick={() => {
                          kasirForm.setFieldValue('kasir_theme_mode', opt.val);
                          setKasirTheme(prev => ({ ...prev, kasir_theme_mode: opt.val }));
                        }}
                        style={{
                          flex: 1, border: `2px solid ${kasirTheme.kasir_theme_mode === opt.val ? kasirTheme.kasir_primary_color : '#e2e8f0'}`,
                          borderRadius: 12, padding: '12px 14px', cursor: 'pointer',
                          background: kasirTheme.kasir_theme_mode === opt.val ? `${kasirTheme.kasir_primary_color}10` : '#fff',
                          transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{opt.label}</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{opt.desc}</div>
                      </div>
                    ))}
                  </div>
                </Form.Item>

                {/* Layout */}
                <Divider orientation="left"><LayoutOutlined /> Layout Produk</Divider>

                <Form.Item label="Tampilan Produk" name="kasir_product_layout">
                  <div style={{ display: 'flex', gap: 12 }}>
                    {[{ val: 'grid', label: '▦ Grid', desc: 'Kartu-kartu dalam grid kotak' }, { val: 'list', label: '☰ List', desc: 'Daftar produk satu baris' }].map(opt => (
                      <div
                        key={opt.val}
                        onClick={() => {
                          kasirForm.setFieldValue('kasir_product_layout', opt.val);
                          setKasirTheme(prev => ({ ...prev, kasir_product_layout: opt.val }));
                        }}
                        style={{
                          flex: 1, border: `2px solid ${kasirTheme.kasir_product_layout === opt.val ? kasirTheme.kasir_primary_color : '#e2e8f0'}`,
                          borderRadius: 12, padding: '12px 14px', cursor: 'pointer',
                          background: kasirTheme.kasir_product_layout === opt.val ? `${kasirTheme.kasir_primary_color}10` : '#fff',
                          transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{opt.label}</div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{opt.desc}</div>
                      </div>
                    ))}
                  </div>
                </Form.Item>

                <Form.Item label="Ukuran Kartu Produk" name="kasir_card_size">
                  <div style={{ display: 'flex', gap: 10 }}>
                    {[{ val: 'small', label: 'Kecil', desc: 'Lebih banyak produk terlihat' }, { val: 'medium', label: 'Sedang', desc: 'Seimbang (default)' }, { val: 'large', label: 'Besar', desc: 'Mudah ditekan jari' }].map(opt => (
                      <div
                        key={opt.val}
                        onClick={() => {
                          kasirForm.setFieldValue('kasir_card_size', opt.val);
                          setKasirTheme(prev => ({ ...prev, kasir_card_size: opt.val }));
                        }}
                        style={{
                          flex: 1, border: `2px solid ${kasirTheme.kasir_card_size === opt.val ? kasirTheme.kasir_primary_color : '#e2e8f0'}`,
                          borderRadius: 10, padding: '10px 8px', cursor: 'pointer', textAlign: 'center',
                          background: kasirTheme.kasir_card_size === opt.val ? `${kasirTheme.kasir_primary_color}10` : '#fff',
                          transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{opt.label}</div>
                        <div style={{ fontSize: 10, color: '#64748b', marginTop: 2 }}>{opt.desc}</div>
                      </div>
                    ))}
                  </div>
                </Form.Item>

                {/* Gaya Tombol */}
                <Form.Item label="Gaya Tombol Bayar" name="kasir_button_style">
                  <div style={{ display: 'flex', gap: 10 }}>
                    {[
                      { val: 'solid', label: 'Solid', preview: (c) => ({ background: c, color: '#fff', border: 'none', borderRadius: 10 }) },
                      { val: 'rounded', label: 'Rounded', preview: (c) => ({ background: c, color: '#fff', border: 'none', borderRadius: 999 }) },
                      { val: 'outline', label: 'Outline', preview: (c) => ({ background: 'transparent', color: c, border: `2px solid ${c}`, borderRadius: 10 }) },
                    ].map(opt => (
                      <div
                        key={opt.val}
                        onClick={() => {
                          kasirForm.setFieldValue('kasir_button_style', opt.val);
                          setKasirTheme(prev => ({ ...prev, kasir_button_style: opt.val }));
                        }}
                        style={{
                          flex: 1, border: `2px solid ${kasirTheme.kasir_button_style === opt.val ? kasirTheme.kasir_primary_color : '#e2e8f0'}`,
                          borderRadius: 10, padding: '12px 8px', cursor: 'pointer', textAlign: 'center',
                          background: kasirTheme.kasir_button_style === opt.val ? `${kasirTheme.kasir_primary_color}10` : '#fff',
                          transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ marginBottom: 8 }}>
                          <span style={{ ...opt.preview(kasirTheme.kasir_primary_color || '#FF4F18'), padding: '4px 14px', fontSize: 12, fontWeight: 700, display: 'inline-block', cursor: 'pointer' }}>
                            BAYAR
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 12, color: kasirTheme.kasir_button_style === opt.val ? kasirTheme.kasir_primary_color : '#475569' }}>{opt.label}</div>
                      </div>
                    ))}
                  </div>
                </Form.Item>

                {/* Toggle options */}
                <Divider orientation="left">Opsi Tampilan</Divider>

                <Row gutter={[16, 16]}>
                  {[
                    { name: 'kasir_show_product_image', label: 'Tampilkan Gambar Produk', desc: 'Foto produk ditampilkan pada kartu' },
                    { name: 'kasir_show_cashier_name', label: 'Tampilkan Nama Kasir', desc: 'Nama kasir aktif terlihat di header' },
                  ].map(opt => (
                    <Col xs={24} sm={12} key={opt.name}>
                      <Card size="small" style={{ borderRadius: 10, border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{opt.label}</div>
                            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{opt.desc}</div>
                          </div>
                          <Form.Item name={opt.name} valuePropName="checked" style={{ margin: 0 }}>
                            <Switch
                              onChange={(val) => setKasirTheme(prev => ({ ...prev, [opt.name]: val }))}
                            />
                          </Form.Item>
                        </div>
                      </Card>
                    </Col>
                  ))}
                </Row>

                <Form.Item style={{ marginTop: 24 }}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    icon={<SaveOutlined />}
                    loading={saving}
                    size="large"
                    style={{ background: kasirTheme.kasir_primary_color || '#FF4F18', border: 'none', fontWeight: 700, height: 48, borderRadius: 10, width: '100%' }}
                  >
                    Simpan Tampilan Kasir
                  </Button>
                </Form.Item>
              </Col>

              {/* ── RIGHT: Live Preview ── */}
              <Col xs={24} lg={10}>
                <div style={{ position: 'sticky', top: 24 }}>
                  <div style={{ marginBottom: 12 }}>
                    <Tag icon={<EyeOutlined />} color="blue" style={{ fontSize: 13, padding: '4px 12px', borderRadius: 100 }}>Live Preview</Tag>
                  </div>
                  <KasirUIPreview theme={kasirTheme} />
                  <Alert
                    type="success"
                    showIcon
                    style={{ marginTop: 16, fontSize: 12 }}
                    message="Tema tersimpan & berlaku otomatis"
                    description="Kasir yang sedang berjalan akan menggunakan tema baru saat refresh atau login berikutnya."
                  />
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginTop: 12, fontSize: 12 }}
                    message="Dark mode + warna terang?"
                    description="Jika memilih Dark Mode, sebaiknya gunakan warna utama yang cerah (biru, oranye, teal) agar kontras optimal."
                  />
                </div>
              </Col>
            </Row>
          </Form>
        );
      })(),
    },
  ];

  return (
    <Card
      bordered={false}
      title={
        <Space>
          <SettingsIcon />
          <span>Pengaturan Toko</span>
        </Space>
      }
    >
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems.filter(tab => {
          if (tab.key === 'kasir_ui') return activePlan ? activePlan.has_custom_layout : true;
          if (tab.key === 'attendance') return activePlan ? activePlan.has_attendance : true;
          return true;
        })}
        size="large"
      />
    </Card>
  );
}

function SettingsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00a877" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
