/**
 * ESC/POS Receipt Builder
 * Menghasilkan byte array perintah ESC/POS untuk printer thermal.
 * Kompatibel dengan: Epson TM seri, Xprinter, POS-80, dan printer ESC/POS umum.
 */

// ESC/POS Commands
const ESC = 0x1B;
const GS  = 0x1D;
const LF  = 0x0A;

const CMD = {
  INIT:         [ESC, 0x40],
  ALIGN_LEFT:   [ESC, 0x61, 0x00],
  ALIGN_CENTER: [ESC, 0x61, 0x01],
  ALIGN_RIGHT:  [ESC, 0x61, 0x02],
  BOLD_ON:      [ESC, 0x45, 0x01],
  BOLD_OFF:     [ESC, 0x45, 0x00],
  DOUBLE_ON:    [GS,  0x21, 0x11],  // double height + width
  DOUBLE_OFF:   [GS,  0x21, 0x00],
  UNDERLINE_ON: [ESC, 0x2D, 0x01],
  UNDERLINE_OFF:[ESC, 0x2D, 0x00],
  FEED_3:       [ESC, 0x64, 0x03],  // feed 3 lines
  CUT_FULL:     [GS,  0x56, 0x42, 0x00],
  CUT_PARTIAL:  [GS,  0x56, 0x42, 0x01],
};

/** Encode string to ASCII bytes, replace non-ASCII with '?' */
function encodeText(str = '') {
  return str
    // Normalisasi karakter Latin umum
    .replace(/[àáâãäå]/gi, 'a')
    .replace(/[èéêë]/gi, 'e')
    .replace(/[ìíîï]/gi, 'i')
    .replace(/[òóôõö]/gi, 'o')
    .replace(/[ùúûü]/gi, 'u')
    .replace(/ñ/gi, 'n')
    .replace(/ç/gi, 'c')
    .split('')
    .map(c => {
      const code = c.charCodeAt(0);
      return code > 127 ? 63 : code; // '?' untuk non-ASCII
    });
}

/** Format rupiah tanpa simbol Rp, pure ASCII digits */
const fmtAmt = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

/** Pad string to fixed width */
function padRight(str, len) {
  return (str + ' '.repeat(len)).substring(0, len);
}
function padLeft(str, len) {
  return (' '.repeat(len) + str).slice(-len);
}

/** Create left-right row text for fixed width line */
function rowText(left, right, width) {
  const space = Math.max(1, width - left.length - right.length);
  return left + ' '.repeat(space) + right;
}

/** Center text in a line */
function centerText(str, width) {
  const pad = Math.max(0, Math.floor((width - str.length) / 2));
  return ' '.repeat(pad) + str;
}

/**
 * Build ESC/POS byte array for a transaction receipt.
 * @param {Object} data         - Transaction data from /pos/checkout response
 * @param {Object} storeSettings - Store settings from /pos/store-settings
 * @returns {Uint8Array}
 */
export function buildEscPosReceipt(data, storeSettings) {
  const s = storeSettings?.settings ?? {};
  const paperWidth   = parseInt(s.printer_paper_width || '80', 10);
  const charsPerLine = paperWidth === 58 ? 32 : 48;

  // Data toko
  const storeName   = (storeSettings?.name  || data.branch?.name  || 'Toko').substring(0, charsPerLine);
  const storeAddr   = (storeSettings?.address || data.branch?.address || '').substring(0, charsPerLine);
  const storePhone  = storeSettings?.phone || data.branch?.phone || '';
  const storeEmail  = storeSettings?.email || '';
  const socialMedia = s.social_media || '';
  const headerText  = s.receipt_header || '';
  const footerText  = s.receipt_footer || 'Terima kasih!';
  const taxLabel    = s.receipt_tax_label || 'Pajak';

  const showAddress = s.receipt_show_address !== false;
  const showPhone   = s.receipt_show_phone   !== false;
  const showEmail   = s.receipt_show_email   === true;

  const buf = [];

  /** Push multiple bytes */
  const push = (...bytes) => bytes.forEach(b => buf.push(b));
  /** Push command array */
  const cmd  = (c) => c.forEach(b => buf.push(b));
  /** Push text as bytes */
  const text = (str) => encodeText(str).forEach(b => buf.push(b));
  /** Print line with LF */
  const line = (str = '') => { text(str); push(LF); };
  /** Print separator */
  const sep  = (char = '-') => line(char.repeat(charsPerLine));
  /** Print centered line */
  const cline = (str) => line(centerText(str, charsPerLine));
  /** Print left-right row */
  const rline = (l, r) => line(rowText(l, r, charsPerLine));

  // ── Initialize ──────────────────────────
  cmd(CMD.INIT);

  // ── Header Toko ─────────────────────────
  cmd(CMD.ALIGN_CENTER);
  cmd(CMD.BOLD_ON);
  line(storeName);
  cmd(CMD.BOLD_OFF);
  if (showAddress && storeAddr) line(storeAddr);
  if (showPhone && storePhone)  line(`Tel: ${storePhone}`);
  if (showEmail && storeEmail)  line(storeEmail);
  if (socialMedia) line(socialMedia);

  sep('-');

  // ── Header nota custom ───────────────────
  if (headerText) {
    cline(headerText);
    push(LF);
  }

  // ── Detail Transaksi ─────────────────────
  cmd(CMD.ALIGN_LEFT);
  const tanggal = new Date(data.created_at || Date.now()).toLocaleString('id-ID');
  rline('No. Invoice', data.transaction_code || data.invoice_number || '-');
  rline('Tanggal', tanggal);
  rline('Kasir', data.cashier?.name || data.user?.name || '-');
  if (data.member?.name) {
    rline('Member', data.member.name);
  }

  sep('-');

  // ── Items ────────────────────────────────
  const items = data.items || data.transaction_items || [];
  items.forEach(item => {
    const name = (item.product_name || item.name || '').substring(0, charsPerLine);
    line(name);
    const qty      = `  ${item.quantity} x ${fmtAmt(item.unit_price)}`;
    const subtotal = fmtAmt(item.subtotal || item.quantity * item.unit_price);
    rline(qty, subtotal);
  });

  sep('-');

  // ── Totals ───────────────────────────────
  rline('Subtotal', fmtAmt(data.subtotal));
  if (Number(data.discount_amount) > 0) {
    rline('Diskon', `-${fmtAmt(data.discount_amount)}`);
  }
  if (Number(data.point_value) > 0) {
    rline(`Poin Digunakan (-${Number(data.point_redeemed || 0)} Pts)`, `-${fmtAmt(data.point_value)}`);
  }
  if (Number(data.tax_amount) > 0) {
    rline(taxLabel, fmtAmt(data.tax_amount));
  }

  sep('=');

  // ── TOTAL ────────────────────────────────
  const total = Number(
    data.total !== undefined ? data.total : (data.grand_total || data.total_amount || 0)
  );
  cmd(CMD.BOLD_ON);
  rline('TOTAL', fmtAmt(total));
  cmd(CMD.BOLD_OFF);

  sep('-');

  // ── Payments ─────────────────────────────
  (data.payments || []).forEach(p => {
    rline(`Bayar (${(p.method || '').toUpperCase()})`, fmtAmt(p.amount));
  });
  const changeAmt = data.change_amount !== undefined ? data.change_amount : (data.change ?? 0);
  cmd(CMD.BOLD_ON);
  rline('Kembalian', fmtAmt(changeAmt));
  cmd(CMD.BOLD_OFF);

  // ── Poin ─────────────────────────────────
  const hasEarned = data.point_earned > 0 || data.points_earned > 0;
  const hasRedeemed = data.point_redeemed > 0 || data.points_redeemed > 0;
  const hasMember = data.member?.total_points !== undefined;

  if (hasEarned || hasRedeemed || hasMember) {
    push(LF);
    cline('--- POIN MEMBER LOYALITAS ---');
    if (hasEarned) {
      rline(' Poin Diperoleh', `+${data.point_earned || data.points_earned} Pts`);
    }
    if (hasRedeemed) {
      rline(' Poin Digunakan', `-${data.point_redeemed || data.points_redeemed} Pts`);
    }
    if (data.member) {
      rline(' Sisa Poin Member', `${Number(data.member.total_points || 0).toLocaleString('id-ID')} Pts`);
    }
    cline('-----------------------------');
  }

  sep('-');

  // ── Footer ───────────────────────────────
  cmd(CMD.ALIGN_CENTER);
  line(footerText);

  // ── Feed & Cut ───────────────────────────
  cmd(CMD.FEED_3);
  cmd(CMD.CUT_PARTIAL);

  return new Uint8Array(buf);
}

/**
 * Send ESC/POS bytes to a USB/Serial thermal printer via Web Serial API.
 * Requires Chrome/Edge with the Experimental Web Platform Features flag or
 * via HTTPS. User will be prompted to select a serial port on first call.
 *
 * @param {Uint8Array} bytes    - ESC/POS byte array from buildEscPosReceipt()
 * @param {number}     baudRate - Default 9600 (most thermal printers)
 * @returns {Promise<void>}
 */
export async function printViaSerialPort(bytes, baudRate = 9600) {
  if (!('serial' in navigator)) {
    throw new Error(
      'Web Serial API tidak didukung. Gunakan Chrome atau Edge versi terbaru.'
    );
  }

  const port = await navigator.serial.requestPort();
  await port.open({ baudRate });

  const writer = port.writable.getWriter();
  try {
    await writer.write(bytes);
  } finally {
    writer.releaseLock();
    // Sedikit delay sebelum close agar data terkirim semua
    await new Promise(r => setTimeout(r, 500));
    await port.close();
  }
}

/**
 * Send ESC/POS bytes to a USB thermal printer via Web USB API.
 * 
 * @param {Uint8Array} bytes - ESC/POS byte array
 * @returns {Promise<void>}
 */
export async function printViaUSB(bytes) {
  if (!('usb' in navigator)) {
    throw new Error(
      'Web USB API tidak didukung di browser ini. Gunakan Chrome atau Edge.'
    );
  }

  const device = await navigator.usb.requestDevice({ filters: [] });
  await device.open();
  
  if (device.configuration === null) {
    await device.selectConfiguration(1);
  }

  let interfaceNum = 0;
  let endpointNum = 0;
  let claimed = false;

  // Find printer interface class 7
  for (const config of device.configurations) {
    for (const iface of config.interfaces) {
      for (const alt of iface.alternates) {
        if (alt.interfaceClass === 7) {
          interfaceNum = iface.interfaceNumber;
          const outEndpoint = alt.endpoints.find(e => e.direction === 'out' && e.type === 'bulk');
          if (outEndpoint) {
            endpointNum = outEndpoint.endpointNumber;
          }
        }
      }
    }
  }

  // Fallback search
  if (endpointNum === 0) {
    for (const config of device.configurations) {
      for (const iface of config.interfaces) {
        for (const alt of iface.alternates) {
          const outEndpoint = alt.endpoints.find(e => e.direction === 'out');
          if (outEndpoint) {
            interfaceNum = iface.interfaceNumber;
            endpointNum = outEndpoint.endpointNumber;
            break;
          }
        }
        if (endpointNum > 0) break;
      }
      if (endpointNum > 0) break;
    }
  }

  if (endpointNum === 0) {
    throw new Error('Tidak dapat menemukan endpoint output bulk pada printer USB ini.');
  }

  try {
    await device.claimInterface(interfaceNum);
    claimed = true;
    await device.transferOut(endpointNum, bytes);
  } finally {
    if (claimed) {
      await device.releaseInterface(interfaceNum);
    }
    await device.close();
  }
}
