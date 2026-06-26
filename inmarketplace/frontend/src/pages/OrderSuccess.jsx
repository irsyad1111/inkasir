import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, ShoppingBag, MessageSquare, ArrowLeft, RefreshCw } from 'lucide-react';
import axios from 'axios';

function OrderSuccess() {
  const [searchParams] = useSearchParams();
  const orderCode = searchParams.get('code');
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState(null);
  const [branding, setBranding] = useState(null);

  // Extract tenant slug from host or query parameter
  const getTenantSlug = () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('tenant')) return urlParams.get('tenant');
    
    const host = window.location.host;
    const parts = host.split('.');
    if (parts.length > 2 && parts[0] !== 'www' && parts[0] !== 'inmarketplace') {
      return parts[0];
    }
    return 'toko-demo-utama'; // fallback for dev
  };

  useEffect(() => {
    const tenant = getTenantSlug();
    
    // Fetch store info to get brand colors
    axios.get(`http://localhost:8001/api/store-info?tenant=${tenant}`)
      .then(res => {
        if (res.data.success) {
          setBranding(res.data.branding);
        }
      })
      .catch(err => console.error(err));

    // Fetch order details via a standard products / transactions query or just search order
    // For order success we can simulate showing it or fetch stats if logged in.
    // For storefront, we can fetch public transaction status.
    // Let's create a quick API call if we want, or display a beautiful mock details from local storage
    const cartData = localStorage.getItem('last_checkout_order');
    if (cartData) {
      const parsed = JSON.parse(cartData);
      if (parsed.transaction_code === orderCode) {
        setOrder(parsed);
        setLoading(false);
        return;
      }
    }
    
    // Fallback: build a mock structure if local storage cleared
    setOrder({
      transaction_code: orderCode || 'TRX0012026061900001',
      total: 165000,
      notes: 'Order Online - JNE Reguler\nPenerima: Budi (08123456789)'
    });
    setLoading(false);
  }, [orderCode]);

  const themeColor = branding?.theme_color || '#6366f1';

  if (loading) {
    return (
      <div class="min-height-screen flex items-center justify-center bg-[#0b0f19]">
        <div class="flex flex-col items-center space-y-4">
          <RefreshCw class="w-10 h-10 text-indigo-500 animate-spin" />
          <p class="text-sm text-gray-400">Memuat detail pesanan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0f19] flex items-center justify-center p-4 md:p-6">
      <div className="w-full max-w-2xl bg-white/5 border border-white/10 backdrop-blur-xl rounded-3xl p-6 md:p-10 text-center space-y-8 shadow-2xl relative overflow-hidden">
        {/* Background light blur */}
        <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-purple-500/10 blur-3xl pointer-events-none"></div>

        {/* Success Animation */}
        <div className="flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 bg-emerald-500/20 blur-xl rounded-full scale-150 animate-pulse"></div>
            <CheckCircle2 className="w-20 h-20 text-emerald-400 relative z-10" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold text-white">
            {order?.payment_method === 'BANK_TRANSFER' ? 'Pesanan Dibuat!' : 'Pembayaran Sukses!'}
          </h1>
          <p className="text-gray-400 max-w-md mx-auto text-sm">
            {order?.payment_method === 'BANK_TRANSFER' 
              ? 'Silakan lakukan transfer ke rekening bank di bawah ini untuk memproses pesanan Anda.'
              : 'Terima kasih telah berbelanja di toko kami. Pesanan Anda telah diterima dan diteruskan ke kasir untuk segera diproses.'}
          </p>
        </div>

        {/* Invoice Box */}
        <div className="bg-white/5 border border-white/5 rounded-2xl p-6 text-left space-y-4 max-w-md mx-auto">
          <div className="flex justify-between items-center text-xs text-gray-400 border-b border-white/5 pb-3">
            <span>KODE PESANAN</span>
            <span className="font-mono font-bold text-white text-sm">{order?.transaction_code}</span>
          </div>

          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-gray-300">
              <span>Metode Pembayaran</span>
              <span className="font-semibold text-white">
                {order?.payment_method === 'BANK_TRANSFER' ? 'Transfer Bank Manual' : 'QRIS Nobu'}
              </span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>Status Pembayaran</span>
              <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                order?.payment_method === 'BANK_TRANSFER' 
                  ? 'bg-amber-500/10 text-amber-400' 
                  : 'bg-emerald-500/10 text-emerald-400'
              }`}>
                {order?.payment_method === 'BANK_TRANSFER' ? 'MENUNGGU TRANSFER' : 'LUNAS'}
              </span>
            </div>
            <div className="flex justify-between text-gray-300">
              <span>Total Bayar</span>
              <span className="font-bold text-indigo-400">Rp {number_format(order?.total || 0)}</span>
            </div>
          </div>

          {order?.payment_method === 'BANK_TRANSFER' && (
            <div className="border-t border-white/5 pt-3 text-xs space-y-2 text-gray-300">
              <p className="font-bold text-white">Informasi Rekening Bank:</p>
              <div className="p-3 bg-white/5 rounded-xl space-y-1.5 border border-white/5">
                <div className="flex justify-between">
                  <span className="text-gray-400">Bank</span>
                  <span className="font-semibold text-white">{branding?.bank_name || 'BCA'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">No. Rekening</span>
                  <span className="font-mono font-bold text-indigo-400">{branding?.bank_account_number || '12345678'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Atas Nama</span>
                  <span className="font-semibold text-white">{branding?.bank_account_name || 'Merchant Owner'}</span>
                </div>
              </div>
              <p className="text-[10px] text-gray-400 italic">
                * Harap transfer sesuai total bayar di atas dan kirimkan bukti transfer melalui WhatsApp.
              </p>
            </div>
          )}

          <div className="border-t border-white/5 pt-3 text-xs text-gray-400">
            <p className="font-bold text-white mb-1">Catatan Pengiriman:</p>
            <p className="whitespace-pre-line leading-relaxed">{order?.notes}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
          <Link
            to="/"
            style={{ backgroundColor: themeColor }}
            className="flex-1 py-3 px-6 text-white font-bold rounded-xl transition-transform transform active:scale-95 flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-5 h-5" />
            Belanja Lagi
          </Link>
          <a
            href={`https://wa.me/${branding?.phone || '628123456789'}?text=${encodeURIComponent(
              order?.payment_method === 'BANK_TRANSFER'
                ? `Halo, saya ingin konfirmasi pembayaran transfer manual untuk pesanan #${order?.transaction_code} sebesar Rp ${number_format(order?.total || 0)}`
                : `Halo, saya ingin tanya status order #${order?.transaction_code}`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="flex-1 py-3 px-6 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2"
          >
            <MessageSquare className="w-5 h-5 text-emerald-400" />
            {order?.payment_method === 'BANK_TRANSFER' ? 'Kirim Bukti Bayar' : 'Chat WhatsApp'}
          </a>
        </div>
      </div>
    </div>
  );
}

// Helper formatting
function number_format(val) {
  return new Intl.NumberFormat('id-ID').format(val);
}

export default OrderSuccess;
