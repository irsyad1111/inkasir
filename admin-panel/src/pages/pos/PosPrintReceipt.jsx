import React, { useRef, useEffect, useState } from 'react';
import { Modal, Button, Divider, message as antMessage, Tooltip, Tag, Input } from 'antd';
import {
  PrinterOutlined, CloseOutlined, UsbOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import { useReactToPrint } from 'react-to-print';
import { buildEscPosReceipt, printViaSerialPort, printViaUSB } from '../../utils/escpos';
import axios from 'axios';
import { usePosStore } from '../../store/posStore';
import { getApiBaseURL } from '../../store/authStore';

const fmt = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

export default function PosPrintReceipt({ data, storeSettings, onClose }) {
  const printRef = useRef();
  const [usbPrinting, setUsbPrinting] = useState(false);
  const { posToken } = usePosStore();
  const [waPhone, setWaPhone] = useState(data?.member?.phone || '');
  const [sendingWa, setSendingWa] = useState(false);

  const handleSendWaImage = async () => {
    if (!waPhone.trim()) {
      antMessage.warning('Silakan masukkan nomor WhatsApp penerima.');
      return;
    }
    setSendingWa(true);
    try {
      const inst = axios.create({ baseURL: getApiBaseURL(), headers: { Accept: 'application/json' } });
      inst.defaults.headers.common['Authorization'] = `Bearer ${posToken}`;
      const res = await inst.post(`/pos/transactions/${data.id}/send-whatsapp-receipt`, {
        phone: waPhone
      });
      antMessage.success(res.data.message || 'Struk berhasil dikirim via WhatsApp!');
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || 'Gagal mengirim WhatsApp.';
      antMessage.error(msg);
    } finally {
      setSendingWa(false);
    }
  };

  // ── Printer settings ────────────────────────────
  const s           = storeSettings?.settings ?? {};
  const paperWidth  = s.printer_paper_width  || '80';  // '58' | '80'
  const printerMode = s.printer_mode         || 'browser';  // 'browser' | 'usb'
  const autoPrint   = s.printer_auto_print   === true;

  // ── Store info ──────────────────────────────────
  const storeName  = storeSettings?.name    || data?.branch?.name   || 'Toko';
  const storeAddr  = storeSettings?.address || data?.branch?.address || '';
  const storePhone = storeSettings?.phone   || data?.branch?.phone   || '-';
  const storeEmail = storeSettings?.email   || '';
  const storeLogo  = storeSettings?.logo    || null;

  const showLogo    = s.receipt_show_logo    !== false;
  const showAddress = s.receipt_show_address !== false;
  const showPhone   = s.receipt_show_phone   !== false;
  const showEmail   = s.receipt_show_email   === true;
  const headerText  = s.receipt_header ?? '';
  const footerText  = s.receipt_footer ?? 'Terima kasih atas kunjungan Anda';
  const socialMedia = s.social_media ?? '';

  // ── CSS thermal @page ───────────────────────────
  const thermalPageStyle = `
    @media print {
      @page {
        size: ${paperWidth}mm auto;
        margin: 0;
      }
      body {
        width: ${paperWidth}mm;
        margin: 0;
        padding: 0;
        font-family: 'Courier New', Courier, monospace;
        font-size: ${paperWidth === '58' ? '10px' : '11px'};
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .no-print { display: none !important; }
    }
  `;

  // ── Browser print (react-to-print) ──────────────
  const handleBrowserPrint = useReactToPrint({
    content:       () => printRef.current,
    documentTitle: `Struk-${data?.transaction_code || data?.invoice_number || ''}`,
    pageStyle:     thermalPageStyle,
  });

  // ── Auto-print on mount ─────────────────────────
  useEffect(() => {
    if (!autoPrint || !data) return;
    if (printerMode === 'usb') {
      // Delay sedikit agar modal sudah render
      const t = setTimeout(() => handleUsbPrint(), 600);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => handleBrowserPrint(), 500);
      return () => clearTimeout(t);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── USB / ESC/POS print ─────────────────────────
  const handleUsbPrint = async () => {
    setUsbPrinting(true);
    try {
      const bytes = buildEscPosReceipt(data, storeSettings);
      try {
        await printViaUSB(bytes);
        antMessage.success('Struk berhasil dicetak via WebUSB!');
      } catch (usbErr) {
        console.warn('WebUSB failed, trying Web Serial:', usbErr);
        if (usbErr.name === 'NotFoundError') {
          throw usbErr; // User canceled the connection dialog
        }
        // Fallback to Web Serial
        await printViaSerialPort(bytes);
        antMessage.success('Struk berhasil dicetak via Serial Port!');
      }
    } catch (err) {
      console.error('USB print error:', err);
      antMessage.error(err.message || 'Gagal cetak ke printer USB');
    } finally {
      setUsbPrinting(false);
    }
  };

  // ── Web Serial / USB API availability check ──────
  const usbSupported = ('usb' in navigator) || ('serial' in navigator);

  if (!data) return null;

  const items = data.items || data.transaction_items || [];

  // ── Footer buttons ──────────────────────────────
  const footerButtons = [
    <Button key="close" icon={<CloseOutlined />} onClick={onClose}>
      Tutup
    </Button>,
  ];

  if (printerMode === 'usb') {
    footerButtons.push(
      <Tooltip
        key="usb-tip"
        title={!usbSupported ? 'Web USB/Serial API hanya tersedia di Chrome/Edge' : ''}
      >
        <Button
          key="print-usb"
          type="primary"
          icon={<UsbOutlined />}
          loading={usbPrinting}
          disabled={!usbSupported}
          onClick={handleUsbPrint}
        >
          Cetak USB (ESC/POS)
        </Button>
      </Tooltip>,
    );
    // Tetap sediakan tombol browser sebagai fallback
    footerButtons.push(
      <Button key="print-browser" icon={<PrinterOutlined />} onClick={handleBrowserPrint}>
        Cetak Browser
      </Button>,
    );
  } else {
    footerButtons.push(
      <Button key="print" type="primary" icon={<PrinterOutlined />} onClick={handleBrowserPrint}>
        Cetak Struk
      </Button>,
    );
  }

  return (
    <Modal
      open={true}
      onCancel={onClose}
      title={
        <span>
          Struk Transaksi{' '}
          <Tag color="blue" style={{ fontSize: 11, marginLeft: 4 }}>
            {paperWidth}mm
          </Tag>
          {printerMode === 'usb' && (
            <Tag color="purple" style={{ fontSize: 11 }}>USB</Tag>
          )}
        </span>
      }
      width={420}
      centered
      footer={footerButtons}
    >
      {/* Printable area */}
      <div
        ref={printRef}
        style={{
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: paperWidth === '58' ? 11 : 12,
          padding: 8,
          maxWidth: paperWidth === '58' ? 220 : 300,
          margin: '0 auto',
        }}
      >
        {/* ── Header Toko ── */}
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          {showLogo && storeLogo && (
            <img
              src={storeLogo}
              alt="Logo Toko"
              style={{
                height: 48, objectFit: 'contain',
                display: 'block', margin: '0 auto 6px',
              }}
            />
          )}
          <div style={{ fontWeight: 700, fontSize: paperWidth === '58' ? 13 : 15 }}>
            {storeName}
          </div>
          {showAddress && storeAddr && (
            <div style={{ fontSize: 10, color: '#555' }}>{storeAddr}</div>
          )}
          {showPhone && (
            <div style={{ fontSize: 10, color: '#555' }}>Tel: {storePhone}</div>
          )}
          {showEmail && storeEmail && (
            <div style={{ fontSize: 10, color: '#555' }}>{storeEmail}</div>
          )}
          {socialMedia && (
            <div style={{ fontSize: 10, color: '#777' }}>{socialMedia}</div>
          )}
          <Divider style={{ margin: '5px 0', borderColor: '#bbb', borderStyle: 'dashed' }} />
        </div>

        {/* ── Header nota custom ── */}
        {headerText && (
          <div style={{ textAlign: 'center', fontSize: 10, fontStyle: 'italic', marginBottom: 6, color: '#555' }}>
            {headerText}
          </div>
        )}

        {/* ── Detail Transaksi ── */}
        <div style={{ fontSize: 10, marginBottom: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>No. Invoice</span>
            <strong>{data.transaction_code || data.invoice_number}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Tanggal</span>
            <span>{new Date(data.created_at || Date.now()).toLocaleString('id-ID')}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Kasir</span>
            <span>{data.cashier?.name || data.user?.name || (typeof data.cashier === 'string' ? data.cashier : '-')}</span>
          </div>
          {data.member && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Member</span><span>{data.member?.name}</span>
            </div>
          )}
          {/* FnB: Order Type */}
          {data.order_type && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Jenis Pesanan</span>
              <strong style={{ color: data.order_type === 'dine_in' ? '#00a877' : '#7c3aed' }}>
                {data.order_type === 'dine_in' ? '🏠 MAKAN DI TEMPAT' : '🥡 TAKEAWAY'}
              </strong>
            </div>
          )}
          {/* FnB: Table Number */}
          {data.table_number && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Nomor Meja</span>
              <strong style={{ color: '#3b82f6', fontSize: 13 }}>Meja {data.table_number}</strong>
            </div>
          )}
        </div>

        <Divider style={{ margin: '5px 0', borderColor: '#bbb', borderStyle: 'dashed' }} />

        {/* ── Items ── */}
        {items.map((item, i) => (
          <div key={i} style={{ marginBottom: 4 }}>
            <div style={{ fontWeight: 600, fontSize: 11 }}>{item.product_name || item.name}</div>
            {item.is_ppob && item.ppob_data?.customer_no && (
              <div style={{ fontSize: 9, color: '#3b82f6', fontWeight: 600 }}>
                No: {item.ppob_data.customer_no}
              </div>
            )}
            <div className="page-toolbar">
              <span>{item.quantity} x {fmt(item.unit_price)}</span>
              <span>{fmt(item.subtotal || item.quantity * item.unit_price)}</span>
            </div>
          </div>
        ))}

        <Divider style={{ margin: '5px 0', borderColor: '#bbb', borderStyle: 'dashed' }} />

        {/* ── Totals ── */}
        <div style={{ fontSize: 11 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Subtotal</span><span>{fmt(data.subtotal)}</span>
          </div>
          {Number(data.discount_amount) > 0 && (
            <div className="page-toolbar">
              <span>Diskon</span><span>-{fmt(data.discount_amount)}</span>
            </div>
          )}
          {Number(data.point_value) > 0 && (
            <div className="page-toolbar">
              <span>Poin Digunakan (-{Number(data.point_redeemed || 0).toLocaleString('id-ID')} Pts)</span>
              <span>-{fmt(data.point_value)}</span>
            </div>
          )}
          {(() => {
            // Gunakan tax_amount dari transaksi, atau hitung dari storeSettings sebagai fallback
            const txTax = Number(data.tax_amount);
            const settingsTaxEnabled = !!s.tax_enabled;
            const settingsTaxRate    = parseFloat(s.tax_rate || 0);
            const settingsTaxType    = s.tax_type || 'exclusive';
            const subtotalBase       = Number(data.subtotal || 0) - Number(data.discount_amount || 0) - Number(data.point_value || 0);
            const fallbackTax        = (settingsTaxEnabled && settingsTaxRate > 0 && settingsTaxType === 'exclusive')
              ? Math.round(subtotalBase * (settingsTaxRate / 100)) : 0;
            const displayTax = txTax > 0 ? txTax : fallbackTax;
            const taxLbl     = s.tax_label || s.receipt_tax_label || 'Pajak';
            return displayTax > 0 ? (
              <div className="page-toolbar">
                <span>{taxLbl} ({settingsTaxRate}%)</span><span>+{fmt(displayTax)}</span>
              </div>
            ) : null;
          })()}
        </div>

        <Divider style={{ margin: '5px 0', borderColor: '#333' }} />

        <div className="page-toolbar">
          <span>TOTAL</span>
          <span>{fmt(data.total !== undefined ? data.total : (data.grand_total || data.total_amount))}</span>
        </div>

        <Divider style={{ margin: '5px 0', borderColor: '#333' }} />

        {(data.payments || []).map((p, i) => (
          <div key={i}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span>Bayar ({p.method?.toUpperCase()})</span><span>{fmt(p.amount)}</span>
            </div>
            {p.reference && (
              <div style={{ fontSize: 9, color: '#555', marginTop: 1, fontFamily: 'monospace' }}>
                Ref: {p.reference}
              </div>
            )}
          </div>
        ))}
        {(data.change_amount !== undefined || data.change !== undefined) && (
          <div className="page-toolbar">
            <span>Kembalian</span>
            <span>{fmt(data.change_amount !== undefined ? data.change_amount : data.change)}</span>
          </div>
        )}

        {/* ── Poin ── */}
        {((data.point_earned > 0 || data.points_earned > 0) || (data.point_redeemed > 0 || data.points_redeemed > 0) || data.member?.total_points !== undefined) && (
          <div style={{ marginTop: 6, padding: '6px', background: '#f8fafc', borderRadius: 6, fontSize: 10, borderWidth: 1, borderColor: '#e2e8f0', borderStyle: 'solid' }}>
            {(data.point_earned > 0 || data.points_earned > 0) && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a', fontWeight: '600' }}>
                <span>Poin Diperoleh:</span>
                <span>+{data.point_earned || data.points_earned} Pts</span>
              </div>
            )}
            {(data.point_redeemed > 0 || data.points_redeemed > 0) && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ef4444', fontWeight: '600', marginTop: 2 }}>
                <span>Poin Digunakan:</span>
                <span>-{data.point_redeemed || data.points_redeemed} Pts</span>
              </div>
            )}
            {data.member && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontWeight: '700', marginTop: 4, borderTopWidth: 0.5, borderTopColor: '#e2e8f0', paddingTop: 4 }}>
                <span>Sisa Poin Member:</span>
                <span>{Number(data.member.total_points || 0).toLocaleString('id-ID')} Pts</span>
              </div>
            )}
          </div>
        )}

        <Divider style={{ margin: '6px 0', borderColor: '#bbb', borderStyle: 'dashed' }} />

        {/* ── Footer nota custom ── */}
        <div style={{ textAlign: 'center', fontSize: 10, color: '#777' }}>
          <div>{footerText}</div>
        </div>
      </div>

      {/* ── Kirim WA Section (No Print) ── */}
      <div className="no-print" style={{ marginTop: 16, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: '#1e293b', marginBottom: 8 }}>
          Kirim Struk via WhatsApp (Gambar PNG)
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Input
            placeholder="Nomor WA (contoh: 08123456xxx)"
            value={waPhone}
            onChange={e => setWaPhone(e.target.value)}
            disabled={sendingWa}
            style={{ flex: 1 }}
          />
          <Button
            type="primary"
            onClick={handleSendWaImage}
            loading={sendingWa}
            style={{ backgroundColor: '#25D366', borderColor: '#25D366' }}
          >
            Kirim WA
          </Button>
        </div>
      </div>

      {/* Info auto-print */}
      {autoPrint && (
        <div className="no-print" style={{ marginTop: 12, textAlign: 'center', fontSize: 11, color: '#888' }}>
          <InfoCircleOutlined /> Auto-cetak aktif — dialog print / USB akan muncul otomatis
        </div>
      )}
    </Modal>
  );
}
