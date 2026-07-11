<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>InKasir - Self Ordering QR</title>
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- Google Fonts: Inter & Poppins -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Poppins:wght@400;600;700;900&display=swap" rel="stylesheet">
    <!-- FontAwesome for Premium Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <!-- Vue 3 CDN -->
    <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
    <!-- Axios CDN -->
    <script src="https://unpkg.com/axios/dist/axios.min.js"></script>

    <style>
        body {
            font-family: 'Inter', sans-serif;
            background-color: #F8FAFC;
            -webkit-tap-highlight-color: transparent;
        }
        .heading-font {
            font-family: 'Poppins', sans-serif;
        }
        .brand-orange {
            color: #f06209;
        }
        .bg-brand-orange {
            background-color: #f06209;
        }
        .border-brand-orange {
            border-color: #f06209;
        }
        /* Custom scrollbar */
        ::-webkit-scrollbar {
            width: 4px;
            height: 4px;
        }
        ::-webkit-scrollbar-thumb {
            background: #CBD5E1;
            border-radius: 4px;
        }
    </style>
</head>
<body class="text-slate-800 antialiased">
    <div id="app" class="max-w-md mx-auto min-h-screen flex flex-col bg-white shadow-xl relative pb-24">
        
        <!-- LOADING SPINNER -->
        <div v-if="loading" class="fixed inset-0 bg-white/80 z-50 flex flex-col items-center justify-center">
            <div class="w-12 h-12 border-4 border-slate-200 border-t-[#f06209] rounded-full animate-spin mb-4"></div>
            <p class="text-slate-500 font-bold text-sm">Menyiapkan Menu Meja...</p>
        </div>

        <!-- MAIN MENU SCREEN -->
        <template v-if="screen === 'menu'">
            <!-- Header Outlet -->
            <div class="bg-gradient-to-r from-slate-900 via-slate-800 to-[#2A1C15] p-5 text-white rounded-b-[2rem] shadow-lg sticky top-0 z-30">
                <div class="flex justify-between items-center">
                    <div>
                        <span class="bg-[#f06209] text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">QR ORDER</span>
                        <h1 class="heading-font text-xl font-black mt-2">@{{ tableInfo.tenant_name }}</h1>
                        <p class="text-slate-300 text-xs mt-0.5"><i class="fa-solid fa-map-marker-alt text-red-500 mr-1"></i> @{{ tableInfo.branch_name }}</p>
                    </div>
                    <div class="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl text-center border border-white/20">
                        <span class="block text-[10px] text-slate-300 uppercase tracking-widest font-black">NO. MEJA</span>
                        <span class="text-lg font-black text-[#f06209]">@{{ tableInfo.table_name }}</span>
                    </div>
                </div>
                
                <!-- Search bar -->
                <div class="mt-4 relative">
                    <span class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <i class="fa-solid fa-magnify text-slate-400"></i>
                    </span>
                    <input 
                        type="text" 
                        v-model="searchQuery" 
                        placeholder="Cari makanan, minuman, cemilan..." 
                        class="w-full bg-white/10 backdrop-blur-md text-white placeholder-slate-400 text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#f06209] border border-white/10"
                    />
                </div>
            </div>

            <!-- Categories Slider -->
            <div class="px-4 py-3 bg-white sticky top-[138px] z-20 shadow-sm border-b border-slate-100">
                <div class="flex space-x-2 overflow-x-auto pb-1" style="scrollbar-width: none; -ms-overflow-style: none;">
                    <button 
                        @click="activeCategory = null"
                        :class="activeCategory === null ? 'bg-[#f06209] text-white shadow-md shadow-orange-500/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                        class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-300"
                    >
                        Semua Menu
                    </button>
                    <button 
                        v-for="cat in categories" 
                        :key="cat.id"
                        @click="activeCategory = cat.id"
                        :class="activeCategory === cat.id ? 'bg-[#f06209] text-white shadow-md shadow-orange-500/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
                        class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-300"
                    >
                        @{{ cat.name }}
                    </button>
                </div>
            </div>

            <!-- Products Grid -->
            <div class="p-4 space-y-4">
                <div v-if="filteredProducts.length === 0" class="text-center py-12">
                    <i class="fa-solid fa-cookie-bite text-4xl text-slate-300 mb-3 block"></i>
                    <p class="text-slate-500 font-medium">Menu tidak ditemukan.</p>
                </div>

                <div 
                    v-for="product in filteredProducts" 
                    :key="product.id"
                    class="bg-white rounded-2xl border border-slate-100 p-3 flex gap-3 shadow-sm hover:shadow-md transition-all duration-300"
                >
                    <!-- Product Image -->
                    <div class="w-24 h-24 rounded-xl overflow-hidden bg-slate-100 relative flex-shrink-0">
                        <img 
                            v-if="product.image" 
                            :src="'/storage/' + product.image" 
                            class="w-full h-full object-cover" 
                            @error="$event.target.style.display = 'none'"
                        />
                        <div class="absolute inset-0 flex items-center justify-center bg-orange-50 text-[#f06209]">
                            <i class="fa-solid fa-utensils text-2xl"></i>
                        </div>
                    </div>

                    <!-- Product Info -->
                    <div class="flex-1 flex flex-col justify-between">
                        <div>
                            <h3 class="font-bold text-sm text-slate-800 leading-snug">@{{ product.name }}</h3>
                            <p class="text-slate-400 text-[11px] mt-1 line-clamp-2">@{{ product.description || 'Tidak ada deskripsi.' }}</p>
                        </div>
                        <div class="flex justify-between items-end mt-2">
                            <span class="text-sm font-black text-slate-900 heading-font">@{{ formatCurrency(product.sell_price) }}</span>
                            
                            <!-- Add to cart buttons -->
                            <div v-if="getItemQty(product.id) > 0" class="flex items-center space-x-2">
                                <button @click="decreaseQty(product.id)" class="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-600 hover:bg-slate-200 transition-all"><i class="fa-solid fa-minus text-xs"></i></button>
                                <span class="font-bold text-xs">@{{ getItemQty(product.id) }}</span>
                                <button @click="openProductModal(product)" class="w-8 h-8 rounded-lg bg-[#f06209] text-white flex items-center justify-center font-bold hover:bg-orange-600 transition-all"><i class="fa-solid fa-plus text-xs"></i></button>
                            </div>
                            <button 
                                v-else 
                                @click="openProductModal(product)"
                                class="bg-[#f06209]/10 text-[#f06209] px-4 py-1.5 rounded-lg text-xs font-black hover:bg-[#f06209] hover:text-white transition-all duration-300"
                            >
                                Tambah
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- FLOATING CART OVERLAY -->
            <div v-if="cartTotalQty > 0" class="fixed bottom-4 left-4 right-4 max-w-md mx-auto bg-gradient-to-r from-slate-900 to-[#2A1C15] p-4 rounded-2xl shadow-2xl z-40 flex justify-between items-center border border-white/10">
                <div class="flex items-center space-x-3">
                    <div class="bg-[#f06209] text-white w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm relative">
                        @{{ cartTotalQty }}
                    </div>
                    <div>
                        <span class="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">TOTAL ESTIMASI</span>
                        <span class="text-white font-black text-sm">@{{ formatCurrency(cartTotalPrice) }}</span>
                    </div>
                </div>
                <button 
                    @click="screen = 'checkout'"
                    class="bg-[#f06209] text-white px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center space-x-2 hover:bg-orange-600 shadow-lg shadow-orange-500/25 transition-all"
                >
                    <span>Lanjut Pesan</span>
                    <i class="fa-solid fa-arrow-right"></i>
                </button>
            </div>
        </template>

        <!-- CHECKOUT SCREEN -->
        <template v-else-if="screen === 'checkout'">
            <div class="p-5 flex-1 flex flex-col justify-between">
                <div>
                    <!-- Back header -->
                    <div class="flex items-center space-x-3 mb-6">
                        <button @click="screen = 'menu'" class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all"><i class="fa-solid fa-chevron-left"></i></button>
                        <h2 class="heading-font text-lg font-black text-slate-800">Detail Pesanan Anda</h2>
                    </div>

                    <!-- Cart Items List -->
                    <div class="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-4 space-y-4">
                        <h3 class="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2"><i class="fa-solid fa-shopping-basket mr-1.5 brand-orange"></i> Item Pilihan</h3>
                        <div v-for="(item, index) in cart" :key="index" class="flex justify-between items-start border-b border-slate-50 last:border-0 pb-3 last:pb-0">
                            <div>
                                <h4 class="font-bold text-xs text-slate-800">@{{ item.product_name }}</h4>
                                <p v-if="item.variant_name" class="text-[10px] text-slate-400 font-medium mt-0.5">Varian: @{{ item.variant_name }}</p>
                                <p v-if="item.notes" class="text-[10px] text-amber-600 italic font-medium mt-0.5">Note: "@{{ item.notes }}"</p>
                                <span class="text-[10px] font-bold text-slate-500 mt-1 block">@{{ item.quantity }}x @{{ formatCurrency(item.unit_price) }}</span>
                            </div>
                            <div class="text-right">
                                <span class="font-black text-xs text-slate-800">@{{ formatCurrency(item.unit_price * item.quantity) }}</span>
                                <button @click="removeFromCart(index)" class="block text-[10px] text-red-500 font-bold hover:underline mt-1 ml-auto">Hapus</button>
                            </div>
                        </div>
                    </div>

                    <!-- Personal Information Form -->
                    <div class="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-4 space-y-3">
                        <h3 class="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2"><i class="fa-solid fa-user-pen mr-1.5 brand-orange"></i> Nama Pemesan</h3>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nama Pelanggan (Untuk Pemanggilan)</label>
                            <input 
                                type="text" 
                                v-model="customerName" 
                                placeholder="Masukkan nama Anda..." 
                                class="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#f06209] bg-slate-50 focus:bg-white transition-all"
                            />
                        </div>
                    </div>

                    <!-- Payment Method Select -->
                    <div class="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-6 space-y-3">
                        <h3 class="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2"><i class="fa-solid fa-credit-card mr-1.5 brand-orange"></i> Metode Pembayaran</h3>
                        <div class="grid grid-cols-2 gap-3">
                            <button 
                                @click="paymentMethod = 'cashier'"
                                :class="paymentMethod === 'cashier' ? 'border-[#f06209] bg-orange-50/50 text-[#f06209] font-black' : 'border-slate-200 bg-white text-slate-500'"
                                class="border-2 rounded-xl p-3 text-center flex flex-col items-center justify-center gap-1 transition-all"
                            >
                                <i class="fa-solid fa-cash-register text-lg"></i>
                                <span class="text-xs">Bayar di Kasir</span>
                            </button>
                            <button 
                                @click="paymentMethod = 'qris'"
                                :class="paymentMethod === 'qris' ? 'border-[#f06209] bg-orange-50/50 text-[#f06209] font-black' : 'border-slate-200 bg-white text-slate-500'"
                                class="border-2 rounded-xl p-3 text-center flex flex-col items-center justify-center gap-1 transition-all"
                            >
                                <i class="fa-solid fa-qrcode text-lg"></i>
                                <span class="text-xs">Bayar di HP (QRIS)</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Submit Checkout Order -->
                <div class="bg-slate-50 rounded-2xl p-4 border border-slate-100 sticky bottom-0">
                    <div class="flex justify-between items-center mb-3">
                        <span class="text-xs font-semibold text-slate-500">Subtotal</span>
                        <span class="text-xs font-bold text-slate-800">@{{ formatCurrency(cartTotalPrice) }}</span>
                    </div>
                    <div class="flex justify-between items-center border-t border-slate-200 pt-3 mb-4">
                        <span class="text-sm font-bold text-slate-900">Total Pembayaran</span>
                        <span class="text-base font-black brand-orange heading-font">@{{ formatCurrency(cartTotalPrice) }}</span>
                    </div>
                    <button 
                        @click="submitOrder"
                        :disabled="!customerName.trim() || submitting"
                        :class="(!customerName.trim() || submitting) ? 'opacity-50 cursor-not-allowed' : 'hover:bg-orange-600'"
                        class="w-full bg-[#f06209] text-white py-3.5 rounded-xl text-sm font-black shadow-lg shadow-orange-500/20 transition-all text-center flex items-center justify-center space-x-2"
                    >
                        <i v-if="submitting" class="fa-solid fa-spinner animate-spin mr-2"></i>
                        <span>Kirim Pesanan Sekarang</span>
                    </button>
                </div>
            </div>
        </template>

        <!-- SUCCESS SCREEN -->
        <template v-else-if="screen === 'success'">
            <div class="p-6 flex-1 flex flex-col justify-between items-center text-center">
                <div class="my-auto space-y-6 w-full">
                    <!-- Success Check Animation -->
                    <div class="w-20 h-20 rounded-full bg-green-50 border border-green-200 flex items-center justify-center mx-auto text-green-500 shadow-lg shadow-green-500/10">
                        <i class="fa-solid fa-check text-4xl"></i>
                    </div>

                    <div>
                        <h2 class="heading-font text-2xl font-black text-slate-800">Pesanan Terkirim!</h2>
                        <p class="text-slate-400 text-xs mt-1">Harap simpan halaman ini sampai pesanan disajikan.</p>
                    </div>

                    <!-- Queue Ticket Board -->
                    <div class="bg-slate-50 rounded-3xl p-5 border border-slate-100 max-w-sm w-full mx-auto shadow-sm">
                        <span class="block text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">NOMOR ANTRIAN ANDA</span>
                        <span class="text-5xl font-black brand-orange heading-font tracking-tight">#@{{ orderResult.queue_number }}</span>
                        
                        <div class="border-t border-dashed border-slate-300 my-4"></div>

                        <div class="grid grid-cols-2 gap-4 text-left text-xs">
                            <div>
                                <span class="block text-[10px] text-slate-400 uppercase font-medium">KODE TRANSAKSI</span>
                                <span class="font-bold text-slate-700">@{{ orderResult.transaction_code }}</span>
                            </div>
                            <div>
                                <span class="block text-[10px] text-slate-400 uppercase font-medium">MEJA / TABLE</span>
                                <span class="font-bold text-slate-700">@{{ orderResult.table_name }}</span>
                            </div>
                            <div>
                                <span class="block text-[10px] text-slate-400 uppercase font-medium">METODE BAYAR</span>
                                <span class="font-bold text-slate-700 uppercase">@{{ orderResult.payment_method === 'cashier' ? 'Kasir' : 'HP (QRIS)' }}</span>
                            </div>
                            <div>
                                <span class="block text-[10px] text-slate-400 uppercase font-medium">TOTAL BILL</span>
                                <span class="font-bold text-slate-700">@{{ formatCurrency(orderResult.total) }}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Payment Action for QRIS option -->
                    <div v-if="orderResult.payment_method === 'qris'" class="w-full">
                        <a 
                            :href="orderResult.payment_url" 
                            target="_blank"
                            class="w-full bg-[#f06209] text-white py-3.5 rounded-xl text-sm font-black shadow-lg shadow-orange-500/20 transition-all text-center flex items-center justify-center space-x-2"
                        >
                            <i class="fa-solid fa-wallet"></i>
                            <span>Bayar Sekarang (Buka QRIS)</span>
                        </a>
                    </div>
                    
                    <div v-else class="bg-orange-50 border border-orange-100 rounded-xl p-3 text-left">
                        <p class="text-[11px] text-orange-700 font-semibold leading-relaxed">
                            <i class="fa-solid fa-circle-info mr-1"></i> Silakan kunjungi meja kasir dan tunjukkan nomor antrean Anda di atas untuk melakukan pembayaran.
                        </p>
                    </div>
                </div>

                <button 
                    @click="resetOrder"
                    class="mt-8 text-xs font-bold text-slate-500 hover:text-slate-800 transition-all underline"
                >
                    Pesan Tambahan Lagi
                </button>
            </div>
        </template>

        <!-- VARIANT SELECT MODAL -->
        <div v-if="activeProduct" class="fixed inset-0 bg-black/60 z-50 flex items-end justify-center backdrop-blur-sm">
            <div class="bg-white max-w-md w-full rounded-t-3xl p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div class="flex justify-between items-start">
                    <div>
                        <h3 class="font-black text-base text-slate-800">@{{ activeProduct.name }}</h3>
                        <span class="text-sm font-extrabold brand-orange mt-1 block">@{{ formatCurrency(activeProduct.sell_price) }}</span>
                    </div>
                    <button @click="closeProductModal" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all"><i class="fa-solid fa-times"></i></button>
                </div>

                <!-- Variant Select option -->
                <div v-if="activeProduct.variants && activeProduct.variants.length > 0">
                    <span class="block text-[10px] font-bold text-slate-500 uppercase mb-2">Pilih Varian (Spesifik)</span>
                    <div class="grid grid-cols-2 gap-2">
                        <button 
                            v-for="v in activeProduct.variants"
                            :key="v.id"
                            @click="selectedVariant = v"
                            :class="selectedVariant && selectedVariant.id === v.id ? 'border-[#f06209] bg-orange-50 text-[#f06209] font-bold' : 'border-slate-200 text-slate-600'"
                            class="border rounded-xl p-3 text-xs text-left transition-all"
                        >
                            <span>@{{ v.value }}</span>
                            <span v-if="Number(v.additional_price) > 0" class="block text-[10px] font-bold text-slate-400 mt-0.5">+ @{{ formatCurrency(v.additional_price) }}</span>
                        </button>
                    </div>
                </div>

                <!-- Quantity Modifier -->
                <div>
                    <span class="block text-[10px] font-bold text-slate-500 uppercase mb-2">Jumlah</span>
                    <div class="flex items-center space-x-3">
                        <button @click="modalQty = Math.max(1, modalQty - 1)" class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all font-bold"><i class="fa-solid fa-minus"></i></button>
                        <span class="font-bold text-base w-8 text-center">@{{ modalQty }}</span>
                        <button @click="modalQty++" class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all font-bold"><i class="fa-solid fa-plus"></i></button>
                    </div>
                </div>

                <!-- Cooking Notes -->
                <div>
                    <label class="block text-[10px] font-bold text-slate-500 uppercase mb-2">Catatan Tambahan (Opsional)</label>
                    <input 
                        type="text" 
                        v-model="modalNotes" 
                        placeholder="Contoh: jangan pake daun bawang, sambal dipisah..." 
                        class="w-full border border-slate-200 rounded-xl px-4 py-3 text-xs font-semibold focus:outline-none focus:border-[#f06209] bg-slate-50 focus:bg-white transition-all"
                    />
                </div>

                <button 
                    @click="addToCart"
                    class="w-full bg-[#f06209] text-white py-3.5 rounded-xl text-xs font-black shadow-lg shadow-orange-500/20 hover:bg-orange-600 transition-all"
                >
                    Konfirmasi Tambah - @{{ formatCurrency(activeProductCalculatedPrice) }}
                </button>
            </div>
        </div>

    </div>

    <!-- Application Script code -->
    <script>
        const { createApp, ref, computed, onMounted } = Vue;

        createApp({
            setup() {
                const token = ref('{{ $token }}');
                const screen = ref('menu'); // menu, checkout, success
                const loading = ref(true);
                const submitting = ref(false);

                const tableInfo = ref({});
                const categories = ref([]);
                const products = ref([]);
                const cart = ref([]);

                // Form States
                const customerName = ref('');
                const paymentMethod = ref('cashier'); // cashier, qris
                const orderResult = ref({});

                // Modal state
                const activeProduct = ref(null);
                const selectedVariant = ref(null);
                const modalQty = ref(1);
                const modalNotes = ref('');

                // Filters
                const searchQuery = ref('');
                const activeCategory = ref(null);

                // Fetch Table Info and Menu
                const loadData = async () => {
                    loading.value = true;
                    try {
                        const infoRes = await axios.get('/api/public/table-order/info', { params: { token: token.value } });
                        tableInfo.value = infoRes.data.data;

                        const menuRes = await axios.get('/api/public/table-order/menu', { params: { token: token.value } });
                        categories.value = menuRes.data.data.categories;
                        products.value = menuRes.data.data.products;
                    } catch (err) {
                        alert(err.response?.data?.message || 'Gagal memuat data meja. Silakan scan ulang QR.');
                    } finally {
                        loading.value = false;
                    }
                };

                onMounted(() => {
                    loadData();
                });

                // Filter products list
                const filteredProducts = computed(() => {
                    let temp = [...products.value];
                    if (activeCategory.value !== null) {
                        temp = temp.filter(p => p.category_id === activeCategory.value);
                    }
                    if (searchQuery.value.trim() !== '') {
                        const q = searchQuery.value.toLowerCase();
                        temp = temp.filter(p => p.name.toLowerCase().includes(q));
                    }
                    return temp;
                });

                // Format currency helper
                const formatCurrency = (val) => {
                    const num = Math.round(Number(val || 0));
                    return 'Rp ' + num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
                };

                // Open Product Detail Modal
                const openProductModal = (product) => {
                    activeProduct.value = product;
                    selectedVariant.value = product.variants && product.variants.length > 0 ? product.variants[0] : null;
                    modalQty.value = 1;
                    modalNotes.value = '';
                };

                const closeProductModal = () => {
                    activeProduct.value = null;
                    selectedVariant.value = null;
                };

                // Add item to cart
                const addToCart = () => {
                    const price = Number(activeProduct.value.sell_price) + (selectedVariant.value ? Number(selectedVariant.value.additional_price) : 0);
                    
                    // Check if duplicate variant already in cart
                    const dupIndex = cart.value.findIndex(i => 
                        i.product_id === activeProduct.value.id && 
                        i.variant_id === (selectedVariant.value ? selectedVariant.value.id : null)
                    );

                    if (dupIndex !== -1) {
                        cart.value[dupIndex].quantity += modalQty.value;
                        if (modalNotes.value.trim()) {
                            cart.value[dupIndex].notes = modalNotes.value;
                        }
                    } else {
                        cart.value.push({
                            product_id: activeProduct.value.id,
                            product_name: activeProduct.value.name,
                            variant_id: selectedVariant.value ? selectedVariant.value.id : null,
                            variant_name: selectedVariant.value ? selectedVariant.value.value : null,
                            quantity: modalQty.value,
                            unit_price: price,
                            notes: modalNotes.value
                        });
                    }

                    closeProductModal();
                };

                const removeFromCart = (index) => {
                    cart.value.splice(index, 1);
                };

                const decreaseQty = (productId) => {
                    // find last added item for this product and reduce its quantity
                    const idx = cart.value.map(i => i.product_id).lastIndexOf(productId);
                    if (idx !== -1) {
                        if (cart.value[idx].quantity > 1) {
                            cart.value[idx].quantity--;
                        } else {
                            cart.value.splice(idx, 1);
                        }
                    }
                };

                const getItemQty = (productId) => {
                    return cart.value
                        .filter(i => i.product_id === productId)
                        .reduce((sum, i) => sum + i.quantity, 0);
                };

                // Cart Computeds
                const cartTotalQty = computed(() => cart.value.reduce((sum, i) => sum + i.quantity, 0));
                const cartTotalPrice = computed(() => cart.value.reduce((sum, i) => sum + (i.unit_price * i.quantity), 0));
                
                const activeProductCalculatedPrice = computed(() => {
                    if (!activeProduct.value) return 0;
                    const base = Number(activeProduct.value.sell_price) + (selectedVariant.value ? Number(selectedVariant.value.additional_price) : 0);
                    return base * modalQty.value;
                });

                // Submit Checkout Order to server
                const submitOrder = async () => {
                    if (cart.value.length === 0 || !customerName.value.trim()) return;
                    submitting.value = true;
                    try {
                        const res = await axios.post('/api/public/table-order/checkout', {
                            token: token.value,
                            customer_name: customerName.value,
                            payment_method: paymentMethod.value,
                            items: cart.value
                        });

                        if (res.data.success) {
                            orderResult.value = res.data.data;
                            screen.value = 'success';
                            cart.value = [];
                        }
                    } catch (err) {
                        alert(err.response?.data?.message || 'Gagal mengirimkan pesanan. Silakan coba kembali.');
                    } finally {
                        submitting.value = false;
                    }
                };

                const resetOrder = () => {
                    screen.value = 'menu';
                };

                return {
                    token,
                    screen,
                    loading,
                    submitting,
                    tableInfo,
                    categories,
                    products,
                    cart,
                    customerName,
                    paymentMethod,
                    orderResult,
                    activeProduct,
                    selectedVariant,
                    modalQty,
                    modalNotes,
                    searchQuery,
                    activeCategory,
                    filteredProducts,
                    formatCurrency,
                    openProductModal,
                    closeProductModal,
                    addToCart,
                    removeFromCart,
                    decreaseQty,
                    getItemQty,
                    cartTotalQty,
                    cartTotalPrice,
                    activeProductCalculatedPrice,
                    submitOrder,
                    resetOrder
                };
            }
        }).mount('#app');
    </script>
</body>
</html>
