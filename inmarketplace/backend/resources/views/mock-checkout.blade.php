<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Simulator Pembayaran InMarketplace</title>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&display=swap" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        body {
            font-family: 'Outfit', sans-serif;
            background: radial-gradient(circle at 10% 20%, rgb(0, 0, 0) 0%, rgb(18, 18, 30) 90.2%);
            color: #f3f4f6;
            min-height: 100vh;
        }
        .glass {
            background: rgba(255, 255, 255, 0.03);
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .glow {
            box-shadow: 0 0 40px rgba(99, 102, 241, 0.15);
        }
    </style>
</head>
<body class="flex items-center justify-center p-4">

    <div class="w-full max-w-lg glass glow rounded-3xl p-6 md:p-8 space-y-6">
        <!-- Brand/Header -->
        <div class="text-center space-y-1">
            <span class="px-3 py-1 text-xs font-semibold tracking-wider text-indigo-400 bg-indigo-500/10 rounded-full">
                SIMULATOR PEMBAYARAN DEMO
            </span>
            <h1 class="text-2xl font-bold tracking-tight text-white mt-3">Nobu QRIS Pembayaran</h1>
            <p class="text-sm text-gray-400">Silakan selesaikan pembayaran untuk order Anda</p>
        </div>

        @if($error)
            <div class="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-xs text-yellow-300">
                <span class="font-bold">Info Duitku:</span> {{ $error }} (Mengaktifkan mode simulator lokal otomatis)
            </div>
        @endif

        <!-- Order Summary Card -->
        <div class="bg-white/5 border border-white/5 rounded-2xl p-5 space-y-4">
            <div class="flex justify-between items-center text-sm border-b border-white/5 pb-3">
                <div>
                    <p class="text-xs text-gray-400">Order ID</p>
                    <p class="font-bold text-white">{{ $merchantOrderId }}</p>
                </div>
                <div class="text-right">
                    <p class="text-xs text-gray-400">Total Tagihan</p>
                    <p class="font-bold text-indigo-400 text-lg">Rp {{ number_format($amount, 0, ',', '.') }}</p>
                </div>
            </div>

            <!-- Items -->
            <div class="space-y-2 max-h-36 overflow-y-auto pr-1">
                @foreach($transaction->items as $item)
                    <div class="flex justify-between items-center text-xs text-gray-300">
                        <span>{{ $item->product_name }} <span class="text-gray-500">x{{ floatval($item->quantity) }}</span></span>
                        <span>Rp {{ number_format($item->total, 0, ',', '.') }}</span>
                    </div>
                @endforeach
            </div>

            <div class="border-t border-white/5 pt-3 text-xs space-y-1">
                <div class="flex justify-between text-gray-400">
                    <span>Subtotal</span>
                    <span>Rp {{ number_format($transaction->subtotal, 0, ',', '.') }}</span>
                </div>
                @if($transaction->discount_amount > 0)
                    <div class="flex justify-between text-emerald-400">
                        <span>Diskon Poin Member</span>
                        <span>-Rp {{ number_format($transaction->discount_amount, 0, ',', '.') }}</span>
                    </div>
                @endif
                <div class="flex justify-between text-gray-400">
                    <span>Pengiriman</span>
                    <span>Rp {{ number_format($transaction->total - $transaction->subtotal + $transaction->discount_amount, 0, ',', '.') }}</span>
                </div>
            </div>
        </div>

        <!-- Simulated QRIS Code -->
        <div class="flex flex-col items-center justify-center p-6 bg-white rounded-2xl shadow-inner">
            <div class="relative p-2 bg-white rounded-lg">
                <!-- QR Image mockup -->
                <img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=http://localhost:5002/%23/order-success?code={{ $merchantOrderId }}" 
                     alt="Nobu QRIS Mockup"
                     class="w-44 h-44 object-contain">
                <div class="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/60 transition-opacity rounded-lg cursor-pointer">
                    <p class="text-white text-xs font-semibold px-2 text-center">Scan atau klik tombol di bawah untuk simulasi sukses</p>
                </div>
            </div>
            <img src="https://upload.wikimedia.org/wikipedia/commons/a/a2/Logo_QRIS.svg" alt="QRIS Logo" class="h-6 mt-4 object-contain">
        </div>

        <!-- Call-to-action Action Buttons -->
        <div class="space-y-3">
            <button id="pay-btn" onclick="simulatePayment()" class="w-full py-4 px-6 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold rounded-2xl shadow-lg transition-all duration-300 transform active:scale-95 text-center">
                Simulasikan Pembayaran Sukses
            </button>
            <button onclick="cancelPayment()" class="w-full py-3 px-6 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white text-sm font-semibold rounded-2xl border border-white/5 transition-all text-center">
                Batalkan Pembayaran
            </button>
        </div>

        <div id="status-card" class="hidden p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-2">
            <div class="inline-flex p-2 bg-emerald-500/20 text-emerald-400 rounded-full animate-bounce">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
            </div>
            <p class="font-bold text-white text-sm">Pembayaran Berhasil Diterima!</p>
            <p class="text-xs text-gray-400">Mengarahkan Anda kembali ke halaman toko online...</p>
        </div>
    </div>

    <script>
        function simulatePayment() {
            const payBtn = document.getElementById('pay-btn');
            const statusCard = document.getElementById('status-card');
            
            payBtn.disabled = true;
            payBtn.innerText = 'Memproses Pembayaran...';

            const payload = {
                merchantCode: 'MOCK_MERCHANT',
                amount: '{{ $amount }}',
                merchantOrderId: '{{ $merchantOrderId }}',
                productDetails: 'Simulated payment',
                additionalParam: '',
                paymentCode: 'SP',
                resultCode: '00',
                reference: 'MOCK-REF-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
                signature: ''
            };

            fetch('/api/callback/duitku', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-Payment-Simulated': 'true'
                },
                body: JSON.stringify(payload)
            })
            .then(res => {
                if (res.ok) {
                    statusCard.classList.remove('hidden');
                    payBtn.classList.add('hidden');
                    
                    // Redirect back to store after 2 seconds
                    setTimeout(() => {
                        const redirectUrl = `http://localhost:5002/order-success?code={{ $merchantOrderId }}`;
                        window.location.href = redirectUrl;
                    }, 2500);
                } else {
                    alert('Gagal memproses callback pembayaran ke server.');
                    payBtn.disabled = false;
                    payBtn.innerText = 'Simulasikan Pembayaran Sukses';
                }
            })
            .catch(err => {
                console.error(err);
                alert('Terjadi kesalahan koneksi.');
                payBtn.disabled = false;
                payBtn.innerText = 'Simulasikan Pembayaran Sukses';
            });
        }

        function cancelPayment() {
            window.location.href = `http://localhost:5002/`;
        }
    </script>
</body>
</html>
