import { BLEPrinter } from 'react-native-thermal-receipt-printer';
import { PermissionsAndroid, Platform } from 'react-native';
import { usePrinterStore } from '../store/printerStore';

export interface PrinterDevice {
  device_name: string;
  mac_address: string;
}

/**
 * Check and request Android Bluetooth/Location permissions dynamically
 */
export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  try {
    const rawVersion = Platform.Version;
    const apiLevel = typeof rawVersion === 'string' ? parseInt(rawVersion, 10) : rawVersion;

    if (apiLevel && apiLevel >= 31) {
      // Android 12+ requires BLUETOOTH_SCAN and BLUETOOTH_CONNECT
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);

      return (
        granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED &&
        granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED &&
        granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED
      );
    } else {
      // Older Android versions require ACCESS_FINE_LOCATION
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
  } catch (err) {
    console.warn('Bluetooth permission check error:', err);
    return false;
  }
}

/**
 * Helper to wrap promises in a timeout to prevent native Bluetooth API hangs.
 */
function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage: string): Promise<T> {
  let timeoutId: any;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(errorMessage)), ms);
  });
  return Promise.race([
    promise.then((res) => {
      clearTimeout(timeoutId);
      return res;
    }),
    timeoutPromise
  ]);
}

/**
 * Scan for paired/nearby Bluetooth devices
 */
export async function scanPrinters(): Promise<PrinterDevice[]> {
  // Check if native module is linked (e.g. running inside Expo Go)
  if (!BLEPrinter || typeof BLEPrinter.init !== 'function') {
    throw new Error('Modul Bluetooth Printer tidak aktif di aplikasi. Silakan jalankan aplikasi dengan menggunakan build native APK/AAB atau Custom Dev Build (bukan lewat aplikasi Expo Go).');
  }

  const hasPermission = await requestBluetoothPermissions();
  if (!hasPermission) {
    throw new Error('Izin Bluetooth/Lokasi ditolak. Silakan aktifkan di Pengaturan Aplikasi.');
  }

  try {
    // Timeout in 4 seconds if native BLE initialization hangs
    await withTimeout(BLEPrinter.init(), 4000, 'Gagal inisialisasi Bluetooth. Pastikan Bluetooth di perangkat Anda sudah aktif.');
    
    // Timeout in 4 seconds if getting the device list hangs
    const devices = await withTimeout(
      BLEPrinter.getDeviceList(),
      4000,
      'Gagal memuat daftar perangkat. Pastikan Bluetooth aktif.'
    );
    
    // Format device fields cleanly
    return (devices || []).map((d: any) => ({
      device_name: d.device_name || d.name || 'Unknown Printer',
      mac_address: d.mac_address || d.inner_mac_address || d.address || '',
    })).filter((d) => d.mac_address !== '');
  } catch (err: any) {
    throw new Error(err.message || 'Bluetooth tidak merespon. Silakan matikan lalu aktifkan kembali Bluetooth HP Anda.');
  }
}

/**
 * Connect to a specific Bluetooth printer using its MAC Address
 */
export async function connectToPrinter(macAddress: string): Promise<void> {
  if (!BLEPrinter || typeof BLEPrinter.init !== 'function') {
    throw new Error('Modul Bluetooth Printer tidak aktif di aplikasi. Silakan jalankan menggunakan build native APK/AAB.');
  }

  // Add a small settling delay if multi-printer is active to allow BLE stack to clear previous connection
  const printerStore = usePrinterStore.getState();
  if (printerStore.selectedPrinter && printerStore.selectedKitchenPrinter && 
      printerStore.selectedPrinter.mac_address !== printerStore.selectedKitchenPrinter.mac_address) {
    await new Promise((resolve) => setTimeout(resolve, 800));
  }

  try {
    await withTimeout(BLEPrinter.init(), 4000, 'Gagal inisialisasi Bluetooth saat menghubungkan.');
    await withTimeout(
      BLEPrinter.connectPrinter(macAddress),
      8000,
      'Gagal menyambungkan ke printer. Pastikan printer menyala, berada dalam jangkauan, dan sudah dipasangkan (paired) di Pengaturan Bluetooth HP.'
    );
  } catch (err: any) {
    throw new Error(err.message || 'Gagal menyambungkan ke printer Bluetooth.');
  }
}

/**
 * Align and pad columns left/right to look beautiful on thermal paper
 */
function formatLine(left: string, right: string, width: number): string {
  const leftLen = left.length;
  const rightLen = right.length;

  if (leftLen + rightLen >= width) {
    // If text exceeds width, split or truncate gracefully
    const maxLeftLen = width - rightLen - 1;
    const truncatedLeft = left.substring(0, maxLeftLen);
    const spaces = width - truncatedLeft.length - rightLen;
    return truncatedLeft + ' '.repeat(spaces) + right;
  }

  const spaces = width - leftLen - rightLen;
  return left + ' '.repeat(spaces) + right;
}

/**
 * Build ESC/POS formatted receipt template
 */
export function buildReceiptTemplate(order: any, storeSettings: any, paperSize: '58' | '80' = '58'): string {
  const width = paperSize === '80' ? 48 : 32;
  const divider = '-'.repeat(width) + '\n';
  const doubleDivider = '='.repeat(width) + '\n';

  const settings = storeSettings?.settings ?? {};
  const storeName = storeSettings?.name || 'Toko Kita';
  const storeAddress = storeSettings?.address || '';
  const storePhone = storeSettings?.phone || '';

  let receipt = '';

  // Header (Centered)
  receipt += `<C><B>${storeName}</B></C>\n`;
  if (storeAddress && settings.receipt_show_address !== false) {
    receipt += `<C>${storeAddress}</C>\n`;
  }
  if (storePhone && settings.receipt_show_phone !== false) {
    receipt += `<C>Telp: ${storePhone}</C>\n`;
  }
  if (settings.social_media) {
    receipt += `<C>${settings.social_media}</C>\n`;
  }
  if (settings.receipt_header) {
    receipt += `<C>${settings.receipt_header}</C>\n`;
  }
  receipt += divider;

  // Metadata
  const invoiceNo = order.invoice_no || order.invoice_number || order.transaction_code || '-';
  receipt += `<L>Invoice : ${invoiceNo}</L>\n`;
  receipt += `<L>Tanggal : ${new Date(order.created_at || Date.now()).toLocaleString('id-ID')}</L>\n`;
  if (order.queue_number) {
    const padded = String(order.queue_number).padStart(3, '0');
    receipt += `<L>Antrian : A-${padded}</L>\n`;
  }
  if (order.table_number) {
    receipt += `<L>Meja    : ${order.table_number} (${order.order_type?.toUpperCase()})</L>\n`;
  } else if (order.order_type) {
    receipt += `<L>Tipe    : ${order.order_type?.toUpperCase()}</L>\n`;
  }
  receipt += divider;

  // Items
  receipt += `<L><B>Daftar Item</B></L>\n`;
  const items = order.items || order.transaction_items || [];
  items.forEach((item: any) => {
    const product = item.product || {};
    const name = item.product_name || item.name || product.name || 'Produk';
    const variantLabel = item.variant?.label ? ` (${item.variant.label})` : '';
    const qty = Number(item.quantity || 0);
    const price = formatCurrencyRaw(item.unit_price || item.price || 0);
    const subtotal = formatCurrencyRaw(item.subtotal || (qty * (item.unit_price || item.price || 0)));

    // Row 1: Product Name & variant
    receipt += `<L>${name}${variantLabel}</L>\n`;
    // Row 2: Qty x Unit Price aligned left, subtotal aligned right
    receipt += `<L>${formatLine(`  ${qty} pcs x ${price}`, subtotal, width)}</L>\n`;
  });
  receipt += divider;

  // Totals
  const subTotalAmount = order.subtotal || order.subtotal_amount || 0;
  receipt += `<L>${formatLine('Subtotal', formatCurrencyRaw(subTotalAmount), width)}</L>\n`;
  
  const discountAmount = order.discount_amount || 0;
  if (discountAmount > 0) {
    receipt += `<L>${formatLine('Diskon', `-${formatCurrencyRaw(discountAmount)}`, width)}</L>\n`;
  }
  const taxAmount = order.tax_amount || 0;
  if (taxAmount > 0) {
    const taxLineLabel = settings.tax_label || settings.receipt_tax_label || 'Pajak';
    const taxRateDisplay = settings.tax_rate ? ` (${settings.tax_rate}%)` : '';
    receipt += `<L>${formatLine(`${taxLineLabel}${taxRateDisplay}`, formatCurrencyRaw(taxAmount), width)}</L>\n`;
  }
  
  receipt += doubleDivider;
  const grandTotalAmount = order.grand_total || order.total || order.total_amount || 0;
  receipt += `<L><B>${formatLine('TOTAL', formatCurrencyRaw(grandTotalAmount), width)}</B></L>\n`;
  receipt += doubleDivider;

  // Payment
  const payment = order.payments?.[0] || {};
  const method = payment.method || order.payment_method || 'cash';
  const payLabel = method.toUpperCase();
  const payData = typeof payment.payment_data === 'string' ? JSON.parse(payment.payment_data) : (payment.payment_data || {});
  const adminFee = Number(payData.admin_fee || 0);
  const payAmount = payData.payment_amount || payment.amount || order.pay_amount || grandTotalAmount;
  
  receipt += `<L>${formatLine('Pembayaran', payLabel, width)}</L>\n`;
  if (payment.reference) {
    receipt += `<L>Ref        : ${payment.reference}</L>\n`;
  }
  if (adminFee > 0) {
    receipt += `<L>${formatLine('Biaya Admin', formatCurrencyRaw(adminFee), width)}</L>\n`;
    receipt += `<L>${formatLine('Total Bayar', formatCurrencyRaw(Number(grandTotalAmount) + adminFee), width)}</L>\n`;
  }
  receipt += `<L>${formatLine('Diterima', formatCurrencyRaw(payAmount), width)}</L>\n`;

  if (method.toLowerCase() === 'cash' || method.toLowerCase() === 'tunai') {
    const change = (order.change_amount !== undefined && order.change_amount !== null && Number(order.change_amount) > 0)
      ? Number(order.change_amount)
      : (order.change ?? Math.max(0, payAmount - grandTotalAmount));
    receipt += `<L>${formatLine('Kembalian', formatCurrencyRaw(change), width)}</L>\n`;
  }
  receipt += divider;

  // Footer (Centered)
  if (settings.receipt_footer) {
    receipt += `<C>${settings.receipt_footer}</C>\n`;
  } else {
    receipt += `<C>Terima Kasih</C>\n`;
    receipt += `<C>Selamat Belanja Kembali</C>\n`;
  }

  // Print empty lines for paper feed
  receipt += '\n\n\n';

  return receipt;
}

export async function printReceipt(order: any, storeSettings: any, paperSize: '58' | '80' = '58'): Promise<void> {
  if (!BLEPrinter || typeof BLEPrinter.printText !== 'function') {
    throw new Error('Modul Bluetooth Printer tidak aktif di aplikasi.');
  }

  // Ensure connection is established
  const printerStore = usePrinterStore.getState();
  if (printerStore.selectedPrinter?.mac_address) {
    await connectToPrinter(printerStore.selectedPrinter.mac_address);
  } else {
    throw new Error('Belum ada printer Bluetooth yang terhubung. Hubungkan lewat Pengaturan.');
  }

  const receiptText = buildReceiptTemplate(order, storeSettings, paperSize);
  await BLEPrinter.printText(receiptText);
}

/**
 * Build a large, minimal ESC/POS queue ticket template for F&B.
 * Designed to be read from across a restaurant counter.
 *
 * @param queueNumber  The sequential queue number (integer), e.g. 7
 * @param orderType    'dine_in' | 'takeaway'
 * @param tableNumber  Optional table number string
 * @param storeName    Name of the store/branch
 * @param paperSize    '58' or '80' mm paper
 */
export function buildQueueTicketTemplate(
  queueNumber: number,
  orderType: 'dine_in' | 'takeaway' | null,
  tableNumber: string | null | undefined,
  storeName: string,
  paperSize: '58' | '80' = '58'
): string {
  const width = paperSize === '80' ? 48 : 32;
  const divider = '='.repeat(width) + '\n';
  const thinDivider = '-'.repeat(width) + '\n';

  // Format queue number: zero-padded 3 digits with prefix A
  const paddedNumber = String(queueNumber).padStart(3, '0');
  const displayNumber = `A-${paddedNumber}`;

  const orderTypeLabel = orderType === 'takeaway' ? 'TAKEAWAY' : 'DINE IN';
  const now = new Date();
  const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });

  let ticket = '';

  ticket += divider;
  ticket += `<C><B>${storeName}</B></C>\n`;
  ticket += thinDivider;
  ticket += `<C>NOMOR ANTRIAN</C>\n`;
  ticket += `<C></C>\n`; // blank line
  // Print the queue number as large bold centered text
  ticket += `<C><B>${displayNumber}</B></C>\n`;
  ticket += `<C></C>\n`; // blank line
  ticket += thinDivider;

  // Order type badge
  ticket += `<C><B>${orderTypeLabel}</B></C>\n`;

  // Table number if dine-in
  if (orderType === 'dine_in' && tableNumber) {
    ticket += `<C>Meja: ${tableNumber}</C>\n`;
  }

  ticket += thinDivider;
  ticket += `<C>${dateStr}  ${timeStr}</C>\n`;
  ticket += divider;

  // Paper feed
  ticket += '\n\n\n';

  return ticket;
}

/**
 * Print a queue ticket to the connected Bluetooth thermal printer.
 * Should be called automatically after a successful F&B checkout.
 */
export async function printQueueTicket(
  queueNumber: number,
  orderType: 'dine_in' | 'takeaway' | null,
  tableNumber: string | null | undefined,
  storeSettings: any,
  paperSize: '58' | '80' = '58'
): Promise<void> {
  if (!BLEPrinter || typeof BLEPrinter.printText !== 'function') {
    throw new Error('Modul Bluetooth Printer tidak aktif di aplikasi.');
  }

  const printerStore = usePrinterStore.getState();
  if (printerStore.selectedPrinter?.mac_address) {
    await connectToPrinter(printerStore.selectedPrinter.mac_address);
  } else {
    throw new Error('Belum ada printer Bluetooth yang terhubung. Hubungkan lewat Pengaturan.');
  }

  const storeName = storeSettings?.name || 'Toko';
  const ticketText = buildQueueTicketTemplate(queueNumber, orderType, tableNumber, storeName, paperSize);
  await BLEPrinter.printText(ticketText);
}

/**
 * Build a minimal kitchen slip template showing only items, quantities, and table number/queue number.
 */
export function buildKitchenSlipTemplate(
  order: any,
  storeSettings: any,
  paperSize: '58' | '80' = '58'
): string {
  const width = paperSize === '80' ? 48 : 32;
  const divider = '-'.repeat(width) + '\n';
  const doubleDivider = '='.repeat(width) + '\n';

  let ticket = '';

  ticket += `<C><B>NOTA DAPUR</B></C>\n`;
  ticket += doubleDivider;

  // Queue Number (A-001)
  if (order.queue_number) {
    const padded = String(order.queue_number).padStart(3, '0');
    ticket += `<C><B>ANTRIAN: A-${padded}</B></C>\n`;
    ticket += doubleDivider;
  }

  // Metadata
  const invoiceNo = order.invoice_no || order.invoice_number || order.transaction_code || '-';
  ticket += `<L>Invoice : ${invoiceNo}</L>\n`;
  ticket += `<L>Tanggal : ${new Date(order.created_at || Date.now()).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</L>\n`;
  
  if (order.table_number) {
    ticket += `<L>Meja    : ${order.table_number} (${order.order_type?.toUpperCase()})</L>\n`;
  } else if (order.order_type) {
    ticket += `<L>Tipe    : ${order.order_type?.toUpperCase()}</L>\n`;
  }
  ticket += divider;

  // Items List
  ticket += `<L><B>Daftar Pesanan:</B></L>\n`;
  const items = order.items || order.transaction_items || [];
  items.forEach((item: any) => {
    const product = item.product || {};
    const name = item.product_name || item.name || product.name || 'Produk';
    const variantLabel = item.variant?.label ? ` (${item.variant.label})` : '';
    const qty = Number(item.quantity || 0);

    // Kitchen needs to see quantity and name in bold
    ticket += `<L><B>${qty} x ${name}${variantLabel}</B></L>\n`;
  });

  ticket += divider;

  // Notes/Requests
  if (order.notes) {
    ticket += `<L>Catatan : ${order.notes}</L>\n`;
    ticket += divider;
  }

  // Feed paper
  ticket += '\n\n\n';

  return ticket;
}

/**
 * Print a kitchen slip to the connected Bluetooth thermal printer.
 */
export async function printKitchenSlip(
  order: any,
  storeSettings: any,
  paperSize: '58' | '80' = '58'
): Promise<void> {
  if (!BLEPrinter || typeof BLEPrinter.printText !== 'function') {
    throw new Error('Modul Bluetooth Printer tidak aktif di aplikasi.');
  }

  const printerStore = usePrinterStore.getState();
  const targetPrinter = printerStore.isKitchenEnabled && printerStore.selectedKitchenPrinter
    ? printerStore.selectedKitchenPrinter
    : printerStore.selectedPrinter;

  const targetPaperSize = printerStore.isKitchenEnabled && printerStore.selectedKitchenPrinter
    ? printerStore.kitchenPaperSize
    : paperSize;

  if (targetPrinter?.mac_address) {
    await connectToPrinter(targetPrinter.mac_address);
  } else {
    throw new Error('Belum ada printer Bluetooth yang terhubung untuk Dapur. Hubungkan lewat Pengaturan.');
  }

  const kitchenText = buildKitchenSlipTemplate(order, storeSettings, targetPaperSize);
  await BLEPrinter.printText(kitchenText);
}

/**
 * Print test page
 */
export async function printTestPage(paperSize: '58' | '80' = '58'): Promise<void> {
  if (!BLEPrinter || typeof BLEPrinter.printText !== 'function') {
    throw new Error('Modul Bluetooth Printer tidak aktif di aplikasi.');
  }

  // Ensure connection is established
  const printerStore = usePrinterStore.getState();
  if (printerStore.selectedPrinter?.mac_address) {
    await connectToPrinter(printerStore.selectedPrinter.mac_address);
  } else {
    throw new Error('Belum ada printer Bluetooth yang terhubung. Hubungkan lewat Pengaturan.');
  }

  const width = paperSize === '80' ? 48 : 32;
  let receipt = '';
  receipt += `<C><B>TEST PRINT</B></C>\n`;
  receipt += `<C>Bluetooth Thermal Printer</C>\n`;
  receipt += '-'.repeat(width) + '\n';
  receipt += `<L>${formatLine('Status', 'BERHASIL', width)}</L>\n`;
  receipt += `<L>${formatLine('Ukuran Kertas', `${paperSize}mm`, width)}</L>\n`;
  receipt += '-'.repeat(width) + '\n';
  receipt += `<C>POS System 2026</C>\n`;
  receipt += '\n\n\n';
  await BLEPrinter.printText(receipt);
}

/**
 * Currency formatter helper
 */
function formatCurrencyRaw(value: number | string): string {
  const num = Math.round(typeof value === 'number' ? value : parseFloat(value) || 0);
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
}
