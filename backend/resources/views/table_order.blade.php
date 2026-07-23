<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>InKasir - Self Ordering QR</title>
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- Google Fonts: Inter & Poppins -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Poppins:wght@400;600;700;800;900&display=swap" rel="stylesheet">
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
        /* Custom scrollbar */
        ::-webkit-scrollbar {
            width: 0px;
            height: 0px;
            display: none;
        }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes slideUp { from { transform: translateY(100%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .slide-up { animation: slideUp 0.3s ease-out; }
        .fade-in { animation: fadeIn 0.3s ease; }
    </style>
</head>
<body class="text-slate-800 antialiased">
    <div id="app" class="max-w-md mx-auto min-h-screen flex flex-col bg-white shadow-xl relative pb-24" :style="customThemeCSS">

        <!-- DYNAMIC STYLE INJECTOR -->
        <div v-html="'<style>' + dynamicCSS + '</style>'"></div>

        <!-- LOADING SPINNER -->
        <div v-if="loading" class="fixed inset-0 bg-white/95 z-50 flex flex-col items-center justify-center">
            <div class="w-12 h-12 border-4 border-slate-200 border-t-[var(--pc)] rounded-full animate-spin mb-4"></div>
            <p class="text-slate-500 font-bold text-sm">Menyiapkan Menu Meja...</p>
        </div>

        <!-- WELCOME SCREEN -->
        <template v-if="screen === 'menu' && !loading && showWelcome">
            <div class="flex flex-col items-center justify-center min-h-screen px-5 py-6 bg-gradient-to-b from-white to-[#FFF8F5]">
                <!-- Top rounded Card with Image -->
                <div class="w-full max-w-[360px] bg-white rounded-[32px] p-4 shadow-sm border border-[#F5ECE5] mb-7">
                    <div class="w-full h-[200px] rounded-[24px] overflow-hidden bg-[#F5ECE5]">
                        <img src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=600" class="w-full h-full object-cover" />
                    </div>
                </div>

                <!-- Main Text -->
                <h1 class="heading-font text-[26px] font-black text-[#9E3C1B] text-center mb-2.5 leading-snug">
                    Selamat Datang di<br />@{{ tableInfo.tenant_name || 'Restoran' }}!
                </h1>
                <p class="text-sm text-[#5C4A41] text-center mb-8 font-medium leading-relaxed">
                    Siap untuk pengalaman kuliner yang tak terlupakan?
                </p>

                <!-- Location Info Box -->
                <div class="w-full max-w-[360px] bg-[#FBF8F6] border border-[#EADCD0] rounded-[24px] px-6 py-5 mb-7 relative">
                    <div class="flex justify-between items-center">
                        <div class="text-left">
                            <span class="block text-[10px] text-[#A39081] font-extrabold tracking-wider mb-1">INFORMASI LOKASI</span>
                            <span class="heading-font text-base font-extrabold text-[#2A1C15] leading-tight">Anda berada di<br />Meja Nomor:</span>
                        </div>
                        <!-- Table Number Pill -->
                        <div class="bg-[#FFC700] text-[#5C4000] rounded-2xl px-5 py-3 text-2xl font-black min-w-[64px] text-center shadow-md font-sans">
                            @{{ tableInfo.table_name || '-' }}
                        </div>
                    </div>
                    
                    <!-- Verification Text -->
                    <div class="flex items-center gap-1.5 mt-4 text-[11px] text-[#9E3C1B] font-bold">
                        <span class="text-green-500 text-sm"><i class="fa-solid fa-circle-check"></i></span>
                        <span>QR Code Berhasil Terverifikasi</span>
                    </div>
                </div>

                <!-- Start Button -->
                <button @click="showWelcome = false"
                        class="heading-font w-full max-w-[360px] bg-[var(--pc)] text-white border-none rounded-[20px] py-4 text-base font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95">
                    <span>Mulai Pesan Sekarang</span>
                    <i class="fa-solid fa-arrow-right text-sm"></i>
                </button>

                <!-- Footer Text -->
                <div class="flex items-center gap-2 mt-6 text-xs text-[#A39081] font-semibold">
                    <i class="fa-solid fa-qrcode"></i>
                    <span>Bukan meja Anda? Pindai ulang</span>
                </div>
            </div>
        </template>

        <!-- MAIN MENU SCREEN -->
        <template v-if="screen === 'menu' && !loading && !showWelcome">
            <div class="bg-[#FFFDFB] min-h-screen pb-28">
                <!-- Sticky Header Top -->
                <div class="sticky top-0 z-30 bg-white border-b border-[#f8f1eb] px-4 py-3 flex items-center justify-between">
                    <button class="bg-none border-none text-xl text-[#2A1C15] cursor-pointer">
                        <i class="fa-solid fa-qrcode"></i>
                    </button>
                    <h1 class="heading-font text-xl font-black text-[#2A1C15] text-center">
                        @{{ tableInfo.tenant_name || 'Restoran' }}
                    </h1>
                    <button class="bg-none border-none text-xl text-[#2A1C15] cursor-pointer">
                        <i class="fa-solid fa-sliders"></i>
                    </button>
                </div>

                <!-- Search Input -->
                <div class="px-4 pt-4 pb-2">
                    <div class="relative">
                        <span class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#A39081]">
                            <i class="fa-solid fa-magnifying-glass"></i>
                        </span>
                        <input type="text" v-model="searchQuery"
                               placeholder="Cari hidangan favoritmu..."
                               class="w-full pl-11 pr-4 py-3.5 border-none rounded-2xl text-xs font-semibold text-[#2A1C15] placeholder-[#A39081] focus:outline-none bg-[#F5ECE5]" />
                    </div>
                </div>

                <!-- Categories Row -->
                <div class="px-4 py-3 overflow-x-auto flex gap-2.5">
                    <button @click="activeCategory = null"
                            :class="activeCategory === null ? 'bg-[#FFC700]' : 'bg-[#F5ECE5]'"
                            class="px-4.5 py-2.5 rounded-full border-none font-bold text-xs text-[#2A1C15] whitespace-nowrap">
                        Semua
                    </button>
                    <button v-for="cat in sortedCategories"
                            :key="cat.id"
                            @click="activeCategory = cat.id"
                            :class="activeCategory === cat.id ? 'bg-[#FFC700]' : 'bg-[#F5ECE5]'"
                            class="px-4.5 py-2.5 rounded-full border-none font-bold text-xs text-[#2A1C15] whitespace-nowrap">
                        @{{ cat.name }}
                    </button>
                </div>

                <!-- Promo Banner -->
                <div v-if="promoOn && promoTxt && !promoDismissed" class="px-4 py-2">
                    <div class="w-full h-40 rounded-3xl overflow-hidden relative bg-gradient-to-r from-[#2A1C15] to-[var(--pc)]">
                        <img :src="tableInfo.settings?.self_order_promo_image ? imgUrl(tableInfo.settings.self_order_promo_image) : 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&q=80&w=600'" class="w-full h-full object-cover opacity-45" />
                        <div class="absolute inset-0 p-4.5 flex flex-col justify-between bg-gradient-to-t from-black/80 to-transparent">
                            <span class="self-start bg-[#FFC700] text-[#5C4000] text-[10px] font-black px-2.5 py-1 rounded-lg tracking-wider">
                                PROMO HARI INI
                            </span>
                            <div class="flex justify-between items-end">
                                <h4 class="heading-font text-base font-black text-white max-w-[80%] leading-snug">
                                    @{{ promoTxt }}
                                </h4>
                                <button @click="promoDismissed = true" class="bg-white/20 border-none text-white w-6 h-6 rounded-full cursor-pointer flex items-center justify-center text-[10px]">✕</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 2-Column Grid for Products -->
                <div class="px-4 py-4">
                    <div class="grid grid-cols-2 gap-3.5">
                        <div v-for="p in filteredProducts"
                             :key="p.id"
                             @click="openProductModal(p)"
                             class="bg-white rounded-3xl border border-[#F5ECE5] p-3 relative cursor-pointer shadow-sm">
                            <div class="h-28 bg-[#FDFBF9] rounded-2xl overflow-hidden flex items-center justify-center text-4xl mb-2.5">
                                <img v-if="p.image" :src="imgUrl(p.image)" class="w-full h-full object-cover" />
                                <span v-else>🍽️</span>
                            </div>
                            <p class="text-xs font-bold text-[#2A1C15] line-clamp-1 mb-2 heading-font">@{{ p.name }}</p>
                            <div class="flex justify-between items-center">
                                <span class="heading-font text-xs font-black text-[var(--pc)]">@{{ formatCurrency(p.sell_price) }}</span>
                                <button @click.stop="openProductModal(p)" class="w-7 h-7 rounded-full bg-[#FFC700] border-none text-[#5C4000] font-black flex items-center justify-center text-sm">+</button>
                            </div>
                            <div v-if="getItemQty(p.id) > 0" class="absolute top-2.5 right-2.5 bg-[var(--pc)] text-white rounded-full text-[9px] font-black px-2 py-0.5">@{{ getItemQty(p.id) }}x</div>
                        </div>
                    </div>
                    <div v-if="filteredProducts.length === 0" class="text-center py-12 bg-white rounded-3xl border border-[#F5ECE5] mt-2">
                        <div class="text-4xl mb-2.5">🍱</div>
                        <p class="text-[#A39081] font-bold text-xs">Menu tidak ditemukan</p>
                    </div>
                </div>

                <!-- Floating Cart Bar -->
                <div v-if="cartTotalQty > 0" class="fixed bottom-5 left-4 right-4 max-w-md mx-auto z-40">
                    <button @click="screen = 'checkout'"
                            class="w-full bg-[var(--pc)] border-none rounded-[24px] px-6 py-4 flex items-center justify-between cursor-pointer shadow-lg">
                        <div class="flex items-center gap-2.5">
                            <span class="text-lg text-white"><i class="fa-solid fa-bag-shopping"></i></span>
                            <span class="heading-font text-sm text-white font-extrabold">Lihat Keranjang</span>
                        </div>
                        <div class="flex items-center gap-3.5">
                            <span class="bg-white/25 text-white rounded-xl px-2.5 py-1 text-[11px] font-bold">
                                @{{ cartTotalQty }} Item
                            </span>
                            <span class="heading-font text-sm font-black text-white">@{{ formatCurrency(cartTotalPrice) }}</span>
                        </div>
                    </button>
                </div>
            </div>
        </template>

        <!-- CHECKOUT SCREEN -->
        <template v-else-if="screen === 'checkout'">
            <checkout-comp></checkout-comp>
        </template>

        <!-- SUCCESS SCREEN -->
        <template v-else-if="screen === 'success'">
            <success-comp></success-comp>
        </template>

        <!-- PRODUCT DETAIL / VARIANT MODAL -->
        <modal-comp></modal-comp>

    </div>

    <!-- Application Script code -->
    <script>
        const { createApp, ref, computed, onMounted } = Vue;

        const css = `
            .bg-\\[\\#f06209\\] { background-color: var(--pc) !important; }
            .text-\\[\\#f06209\\] { color: var(--pc) !important; }
            .border-\\[\\#f06209\\] { border-color: var(--pc) !important; }
            .focus\\:ring-\\[\\#f06209\\]:focus { --tw-ring-color: var(--pc) !important; }
            .focus\\:border-\\[\\#f06209\\]:focus { border-color: var(--pc) !important; }
            .bg-\\[\\#f06209\\]\\/10 { background-color: var(--pc)1a !important; }
            .hover\\:bg-\\[\\#f06209\\]:hover { background-color: var(--pc) !important; }
            .shadow-orange-500\\/20 { --tw-shadow-color: var(--pc)33 !important; }
            .shadow-orange-500\\/25 { --tw-shadow-color: var(--pc)40 !important; }
            .hover\\:bg-orange-600:hover { filter: brightness(0.9) !important; background-color: var(--pc) !important; }
            .text-orange-700 { color: var(--pc) !important; filter: brightness(0.8); }
            .bg-orange-50 { background-color: var(--pc)0d !important; }
            .border-orange-100 { border-color: var(--pc)26 !important; }
        `;

        const app = createApp({
            setup() {
                const token = ref('{{ $token }}');
                const screen = ref('menu'); // menu, checkout, success
                const loading = ref(true);
                const submitting = ref(false);
                const showWelcome = ref(true);

                const tableInfo = ref({});
                const categories = ref([]);
                const products = ref([]);
                const cart = ref([]);

                const customerName = ref('');
                const orderResult = ref({});
                const activeProduct = ref(null);
                const selectedVariant = ref(null);
                const modalQty = ref(1);
                const modalNotes = ref('');
                const searchQuery = ref('');
                const activeCategory = ref(null);
                const promoDismissed = ref(false);
                const orderHistory = ref([]);
                const HIST_KEY = `qrorder_history_${token.value}`;

                // Restore localStorage orderResult
                onMounted(() => {
                    try {
                        const saved = localStorage.getItem(HIST_KEY);
                        if (saved) {
                            const parsed = JSON.parse(saved);
                            if (Array.isArray(parsed) && parsed.length > 0) {
                                orderHistory.value = parsed;
                                orderResult.value = parsed[parsed.length - 1];
                                screen.value = 'success';
                                showWelcome.value = false;
                            }
                        }
                    } catch (e) {
                        console.error('Failed to restore from localStorage', e);
                    }
                });

                // Fetch Table Info & Menu
                const loadData = async () => {
                    loading.value = true;
                    try {
                        const infoRes = await axios.get('/api/public/table-order/info', { params: { token: token.value } });
                        tableInfo.value = infoRes.data.data || {};

                        const menuRes = await axios.get('/api/public/table-order/menu', { params: { token: token.value } });
                        categories.value = menuRes.data.data.categories || [];
                        products.value = menuRes.data.data.products || [];
                    } catch (err) {
                        alert(err.response?.data?.message || 'Gagal memuat data meja. Silakan scan ulang QR.');
                    } finally {
                        loading.value = false;
                    }
                };

                onMounted(() => {
                    loadData();
                });

                // Computed settings values
                const pc = computed(() => tableInfo.value.settings?.self_order_primary_color || '#f06209');
                const hc = computed(() => tableInfo.value.settings?.self_order_header_color || '');
                const template = computed(() => tableInfo.value.settings?.self_order_template || 'modern');
                const promoOn = computed(() => tableInfo.value.settings?.self_order_promo_enabled === true);
                const promoTxt = computed(() => tableInfo.value.settings?.self_order_promo_text || '');

                const popularProducts = computed(() => {
                    return [...products.value].sort((a,b) => (b.image ? 1 : 0) - (a.image ? 1 : 0)).slice(0, 6);
                });

                const sortedCategories = computed(() => {
                    return [...categories.value].sort((a, b) => {
                        const orderA = (!a.sort_order || Number(a.sort_order) === 0) ? 999999 : Number(a.sort_order);
                        const orderB = (!b.sort_order || Number(b.sort_order) === 0) ? 999999 : Number(b.sort_order);
                        if (orderA !== orderB) return orderA - orderB;
                        return (a.name || '').localeCompare(b.name || '');
                    });
                });

                const categoryOrderMap = computed(() => {
                    const map = {};
                    sortedCategories.value.forEach((cat) => {
                        map[cat.id] = (!cat.sort_order || Number(cat.sort_order) === 0) ? 999999 : Number(cat.sort_order);
                    });
                    return map;
                });

                const filteredProducts = computed(() => {
                    let temp = [...products.value].sort((a, b) => {
                        const catOrderA = categoryOrderMap.value[a.category_id] ?? 999999;
                        const catOrderB = categoryOrderMap.value[b.category_id] ?? 999999;
                        if (catOrderA !== catOrderB) return catOrderA - catOrderB;
                        return (a.name || '').localeCompare(b.name || '');
                    });
                    if (activeCategory.value !== null) {
                        temp = temp.filter(p => p.category_id === activeCategory.value);
                    }
                    if (searchQuery.value.trim() !== '') {
                        const q = searchQuery.value.toLowerCase();
                        temp = temp.filter(p => p.name.toLowerCase().includes(q));
                    }
                    return temp;
                });

                const formatCurrency = (val) => {
                    return 'Rp ' + Math.round(Number(val || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
                };

                const imgUrl = (path) => {
                    if (!path) return '';
                    if (path.startsWith('http')) return path;
                    return `/storage/${path}`;
                };

                const getItemQty = (productId) => {
                    return cart.value.filter(i => i.product_id === productId).reduce((s, i) => s + i.quantity, 0);
                };

                const decreaseQty = (productId) => {
                    const idx = cart.value.map(i => i.product_id).lastIndexOf(productId);
                    if (idx !== -1) {
                        if (cart.value[idx].quantity > 1) {
                            cart.value[idx].quantity--;
                        } else {
                            cart.value.splice(idx, 1);
                        }
                    }
                };

                const openProductModal = (p) => {
                    activeProduct.value = p;
                    selectedVariant.value = p.variants?.length > 0 ? p.variants[0] : null;
                    modalQty.value = 1;
                    modalNotes.value = '';
                };

                const closeProductModal = () => {
                    activeProduct.value = null;
                    selectedVariant.value = null;
                };

                const addToCart = () => {
                    const base = Number(activeProduct.value.sell_price);
                    const add = selectedVariant.value ? Number(selectedVariant.value.additional_price) : 0;
                    const finalPrice = base + add;

                    const di = cart.value.findIndex(i => i.product_id === activeProduct.value.id && i.variant_id === (selectedVariant.value?.id || null));
                    if (di !== -1) {
                        cart.value[di].quantity += modalQty.value;
                        if (modalNotes.value.trim()) cart.value[di].notes = modalNotes.value;
                    } else {
                        cart.value.push({
                            product_id: activeProduct.value.id,
                            product_name: activeProduct.value.name,
                            unit_price: finalPrice,
                            quantity: modalQty.value,
                            variant_id: selectedVariant.value?.id || null,
                            variant_name: selectedVariant.value?.value || null,
                            notes: modalNotes.value
                        });
                    }
                    closeProductModal();
                };

                const removeFromCart = (idx) => {
                    cart.value.splice(idx, 1);
                };

                const cartTotalQty = computed(() => cart.value.reduce((s, i) => s + i.quantity, 0));
                const cartTotalPrice = computed(() => cart.value.reduce((s, i) => s + (i.unit_price * i.quantity), 0));
                const activeProductCalculatedPrice = computed(() => {
                    if (!activeProduct.value) return 0;
                    const base = Number(activeProduct.value.sell_price) + (selectedVariant.value ? Number(selectedVariant.value.additional_price) : 0);
                    return base * modalQty.value;
                });

                const submitOrder = async () => {
                    if (cart.value.length === 0 || !customerName.value.trim()) return;
                    submitting.value = true;
                    try {
                        const res = await axios.post('/api/public/table-order/checkout', {
                            token: token.value,
                            customer_name: customerName.value,
                            payment_method: 'cashier',
                            items: cart.value.map(i => ({
                                product_id: i.product_id,
                                variant_id: i.variant_id,
                                quantity: i.quantity,
                                notes: i.notes || null
                            }))
                        });

                        if (res.data.success) {
                            const result = res.data.data || {};
                            orderResult.value = result;
                            
                            const newHistory = [...orderHistory.value, result];
                            orderHistory.value = newHistory;
                            if (result.transaction_code) {
                                localStorage.setItem(HIST_KEY, JSON.stringify(newHistory));
                            }
                            
                            screen.value = 'success';
                            cart.value = [];
                        }
                    } catch (err) {
                        alert(err.response?.data?.message || 'Gagal mengirim pesanan.');
                    } finally {
                        submitting.value = false;
                    }
                };

                const resetOrder = () => {
                    cart.value = [];
                    orderResult.value = {};
                    screen.value = 'menu';
                    showWelcome.value = false;
                };

                const getCategoryIcon = (name) => {
                    const n = name.toLowerCase();
                    if (n.includes('semua') || n.includes('all')) return '🍱';
                    if (n.includes('ramen') || n.includes('mie') || n.includes('noodle') || n.includes('bakso')) return '🍜';
                    if (n.includes('drink') || n.includes('minum') || n.includes('tea') || n.includes('coffee') || n.includes('kopi') || n.includes('jus')) return '🍹';
                    if (n.includes('side') || n.includes('cemilan') || n.includes('snack') || n.includes('goreng') || n.includes('kentang')) return '🍟';
                    if (n.includes('dessert') || n.includes('manis') || n.includes('cake') || n.includes('es') || n.includes('sweet')) return '🍰';
                    return '🍛';
                };



                // Dynamic branding variable inject
                const customThemeCSS = computed(() => ({
                    '--pc': pc.value
                }));

                const dynamicCSS = computed(() => `
                    ${css}
                `);

                return {
                    token, screen, loading, submitting, tableInfo, categories, sortedCategories, products, cart,
                    customerName, orderResult, activeProduct, selectedVariant, modalQty, modalNotes,
                    searchQuery, activeCategory, promoDismissed, getCategoryIcon, showWelcome,
                    pc, hc, template, promoOn, promoTxt,
                    popularProducts, filteredProducts, formatCurrency, imgUrl, getItemQty, decreaseQty,
                    openProductModal, closeProductModal, addToCart, removeFromCart,
                    cartTotalQty, cartTotalPrice, activeProductCalculatedPrice, submitOrder, resetOrder,
                    customThemeCSS, dynamicCSS, orderHistory, HIST_KEY
                };
            }
        });

        // ── Component: Promo Banner ──
        app.component('promo-banner-comp', {
            template: `
                <div v-if="$parent.promoOn && $parent.promoTxt && !$parent.promoDismissed" 
                     style="background: linear-gradient(90deg, var(--pc)dd, var(--pc));" 
                     class="px-4 py-2.5 flex items-center justify-between gap-2 relative overflow-hidden">
                    <div style="position:absolute; right:-20px; top:-20px; width:70px; height:70px; border-radius:50%; background:rgba(255,255,255,0.12)"></div>
                    <div class="flex items-center gap-2 flex-1 relative z-10">
                        <span class="text-base">🔥</span>
                        <p class="margin-0 text-xs font-bold text-white leading-relaxed">@{{ $parent.promoTxt }}</p>
                    </div>
                    <button @click="$parent.promoDismissed = true" class="relative z-10 bg-white/20 border-none text-white w-5.5 h-5.5 rounded-full cursor-pointer text-xs flex items-center justify-center flex-shrink-0">✕</button>
                </div>
            `
        });

        // ── Component: Checkout Screen ──
        app.component('checkout-comp', {
            template: `
                <div class="p-5 flex-1 flex flex-col justify-between min-h-screen bg-slate-50">
                    <div>
                        <div class="flex items-center gap-3 mb-6">
                            <button @click="$parent.screen = 'menu'" class="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600"><i class="fa-solid fa-chevron-left"></i></button>
                            <h2 class="heading-font text-lg font-black text-slate-800">Detail Pesanan</h2>
                        </div>

                        <!-- Items list -->
                        <div class="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-4 space-y-3.5">
                            <h3 class="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2"><i class="fa-solid fa-shopping-basket mr-1.5 text-[var(--pc)]"></i> Item Pilihan</h3>
                            <div v-for="(item, idx) in $parent.cart" :key="idx" class="flex justify-between items-start border-b border-slate-50 last:border-none pb-3 last:pb-0">
                                <div class="flex-1">
                                    <div class="fontSize-13 text-xs font-bold text-slate-800">@{{ item.product_name }}</div>
                                    <div v-if="item.variant_name" class="text-[10px] text-slate-400 mt-1">Varian: @{{ item.variant_name }}</div>
                                    <div v-if="item.notes" class="text-[10px] text-amber-500 mt-1 italic">"@{{ item.notes }}"</div>
                                    <div class="text-[10px] text-slate-500 font-semibold mt-1">@{{ item.quantity }}x @{{ $parent.formatCurrency(item.unit_price) }}</div>
                                </div>
                                <div class="text-right">
                                    <div class="text-xs font-black text-slate-800">@{{ $parent.formatCurrency(item.unit_price * item.quantity) }}</div>
                                    <button @click="$parent.removeFromCart(idx)" class="bg-none border-none text-red-500 text-[10px] font-bold cursor-pointer mt-1">Hapus</button>
                                </div>
                            </div>
                        </div>

                        <!-- Name field -->
                        <div class="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm mb-4">
                            <h3 class="font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 mb-3"><i class="fa-solid fa-user-pen mr-1.5 text-[var(--pc)]"></i> Nama Pemesan</h3>
                            <input type="text" v-model="$parent.customerName" placeholder="Masukkan nama Anda..." class="w-full padding-3 px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-[var(--pc)] bg-slate-50" />
                        </div>

                        <!-- Info alert -->
                        <div class="bg-[var(--pc)]/10 border border-[var(--pc)]/20 rounded-xl p-3.5 mb-6">
                            <p class="margin-0 text-[11px] text-[var(--pc)] font-semibold leading-relaxed">
                                <i class="fa-solid fa-circle-info mr-1"></i> Selesaikan pembayaran langsung di meja kasir setelah pesanan siap.
                            </p>
                        </div>
                    </div>

                    <!-- Bottom totals & action -->
                    <div class="bg-white border border-slate-100 rounded-2xl p-4 shadow-md sticky bottom-0">
                        <div class="flex justify-between mb-2">
                            <span class="text-xs text-slate-500">Subtotal</span>
                            <span class="text-xs font-bold">@{{ $parent.formatCurrency($parent.cartTotalPrice) }}</span>
                        </div>
                        <div class="flex justify-between border-t border-slate-100 pt-3 mb-4">
                            <span class="text-sm font-bold text-slate-900">Total Pembayaran</span>
                            <span class="heading-font text-base font-black text-[var(--pc)]">@{{ $parent.formatCurrency($parent.cartTotalPrice) }}</span>
                        </div>
                        <button @click="$parent.submitOrder" :disabled="!$parent.customerName.trim() || $parent.submitting" 
                                :class="(!$parent.customerName.trim() || $parent.submitting) ? 'bg-slate-400' : 'bg-[var(--pc)]'"
                                class="w-full border-none rounded-xl py-3.5 text-white font-bold text-sm cursor-pointer heading-font flex items-center justify-center gap-2">
                            <span v-if="$parent.submitting" class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                            Kirim Pesanan Sekarang
                        </button>
                    </div>
                </div>
            `
        });

        // ── Component: Success Screen ──
        app.component('success-comp', {
            template: `
                <div class="p-6 min-h-screen flex flex-col items-center justify-center bg-slate-50">
                    <div class="fade-in w-full max-w-sm flex flex-col items-center gap-4.5">
                        <div class="w-18 h-18 rounded-full bg-green-50 border-2 border-green-200 flex items-center justify-center text-green-500 overflow-hidden shadow-sm">
                            <img v-if="$parent.tableInfo.tenant_logo" :src="$parent.tableInfo.tenant_logo" class="w-full h-full object-cover" />
                            <span v-else class="text-3xl">✅</span>
                        </div>

                        <div class="text-center">
                            <h2 class="heading-font text-xl font-black text-slate-800">Pesanan Terkirim!</h2>
                            <p class="text-slate-400 text-xs mt-1">Tunjukkan nomor antrean atau QR ini ke Kasir</p>
                        </div>

                        <!-- Tab selector if multiple orders in history -->
                        <div v-if="$parent.orderHistory.length > 1" class="w-full bg-white rounded-2xl p-2 border border-slate-100 flex gap-1.5 overflow-x-auto">
                            <button v-for="(h, idx) in $parent.orderHistory" 
                                    :key="h.transaction_code" 
                                    @click="$parent.orderResult = h"
                                    :style="{ background: $parent.orderResult.transaction_code === h.transaction_code ? 'var(--pc)' : '#f8fafc', color: $parent.orderResult.transaction_code === h.transaction_code ? '#fff' : '#64748b' }"
                                    class="px-3 py-2 rounded-xl border-none text-[10px] font-bold cursor-pointer whitespace-nowrap">
                                Pesanan #@{{ idx + 1 }} (@{{ h.queue_number }})
                            </button>
                        </div>

                        <div class="w-full bg-white rounded-3xl p-5 border border-slate-100 shadow-md">
                            <div class="text-center mb-4">
                                <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Nomor Antrean Anda</span>
                                <div class="heading-font text-5xl font-black text-[var(--pc)] leading-tight">#@{{ $parent.orderResult.queue_number }}</div>
                            </div>
                            <div class="border-t border-dashed border-slate-200 my-4"></div>
                            
                            <div class="flex justify-center mb-4">
                                <div class="p-2.5 bg-slate-50 border border-slate-100 rounded-2xl">
                                    <img :src="'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=' + $parent.orderResult.transaction_code" class="w-32 h-32 block" />
                                </div>
                            </div>
                            <p class="text-center text-[10px] text-slate-400 font-bold uppercase tracking-wide mb-4">Tunjukkan QR ini ke Kasir</p>
                            
                            <div class="border-t border-dashed border-slate-200 my-4"></div>
                            
                            <div class="grid grid-cols-2 gap-3.5 text-left">
                                <div v-for="item in [['Kode Transaksi', $parent.orderResult.transaction_code], ['Meja', $parent.orderResult.table_name], ['Metode Bayar', 'Bayar di Kasir'], ['Total Bill', $parent.formatCurrency($parent.orderResult.total)]]" :key="item[0]">
                                    <span class="block text-[9px] text-slate-400 font-bold uppercase">@{{ item[0] }}</span>
                                    <span class="text-xs font-bold text-slate-800">@{{ item[1] }}</span>
                                </div>
                            </div>
                        </div>

                        <div class="bg-green-50 border border-green-200 rounded-xl p-3 w-full">
                            <p class="margin-0 text-[10px] text-green-700 font-semibold leading-relaxed">
                                🛡️ Semua QR pesanan tersimpan di perangkat Anda. Anda dapat memesan makanan tambahan tanpa kehilangan QR pesanan sebelumnya.
                            </p>
                        </div>

                        <div class="flex gap-3 w-full">
                            <button @click="$parent.resetOrder" class="flex-1 bg-[var(--pc)] border-none text-white rounded-xl py-3 font-bold text-xs cursor-pointer text-center">Pesan Tambahan</button>
                            <button @click="
                                if (confirm('Bersihkan seluruh riwayat pesanan Anda di meja ini?')) {
                                    $parent.orderHistory = [];
                                    $parent.orderResult = {};
                                    $parent.screen = 'menu';
                                    $parent.showWelcome = true;
                                    localStorage.removeItem($parent.HIST_KEY);
                                }
                            " class="bg-white border border-slate-200 text-red-500 rounded-xl px-4 py-3 font-bold text-xs cursor-pointer">Reset</button>
                        </div>
                    </div>
                </div>
            `
        });

        // ── Component: Variant Modal ──
        app.component('modal-comp', {
            template: `
                <div v-if="$parent.activeProduct" class="fixed inset-0 bg-black/60 z-50 flex items-end justify-center backdrop-blur-sm" @click="closeByOverlay">
                    <div class="slide-up bg-white max-w-md w-full rounded-t-[24px] p-5 pb-8 max-h-[90vh] overflow-y-auto">
                        <div v-if="$parent.activeProduct.image" class="w-full h-40 rounded-xl overflow-hidden mb-4 bg-slate-50">
                            <img :src="$parent.imgUrl($parent.activeProduct.image)" class="w-full h-full object-cover" />
                        </div>
                        
                        <div class="flex justify-between items-start mb-4">
                            <div>
                                <h3 class="heading-font text-base font-black text-slate-800">@{{ $parent.activeProduct.name }}</h3>
                                <span class="text-sm font-black text-[var(--pc)]">@{{ $parent.formatCurrency($parent.activeProduct.sell_price) }}</span>
                                <p v-if="$parent.activeProduct.description" class="text-slate-500 text-[11px] mt-1.5 leading-relaxed">@{{ $parent.activeProduct.description }}</p>
                            </div>
                            <button @click="$parent.closeProductModal" class="w-8 h-8 rounded-full bg-slate-100 border-none cursor-pointer flex items-center justify-center text-sm">✕</button>
                        </div>

                        <!-- Variants -->
                        <div v-if="$parent.activeProduct.variants?.length > 0" class="mb-4">
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Pilih Varian</span>
                            <div class="grid grid-cols-2 gap-2">
                                <button v-for="v in $parent.activeProduct.variants" :key="v.id" @click="$parent.selectedVariant = v"
                                        :style="v.id === $parent.selectedVariant?.id ? { borderColor: 'var(--pc)', background: 'var(--pc)12' } : {}"
                                        :class="v.id === $parent.selectedVariant?.id ? 'text-[var(--pc)] font-bold' : 'border-slate-200 text-slate-600'"
                                        class="border rounded-xl p-2.5 text-left text-xs bg-slate-50 cursor-pointer">
                                    <span>@{{ v.value }}</span>
                                    <span v-if="Number(v.additional_price) > 0" class="block text-[10px] text-slate-400 font-bold mt-0.5">+ @{{ $parent.formatCurrency(v.additional_price) }}</span>
                                </button>
                            </div>
                        </div>

                        <!-- Qty -->
                        <div class="mb-4">
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Jumlah</span>
                            <div class="flex items-center gap-3">
                                <button @click="$parent.modalQty = Math.max(1, $parent.modalQty - 1)" class="w-9 h-9 rounded-lg bg-slate-100 border-none cursor-pointer text-lg font-bold text-slate-600 flex items-center justify-center">−</button>
                                <span class="text-lg font-black min-w-8 text-center">@{{ $parent.modalQty }}</span>
                                <button @click="$parent.modalQty++" class="w-9 h-9 rounded-lg bg-[var(--pc)] border-none cursor-pointer text-lg font-bold text-white flex items-center justify-center">+</button>
                            </div>
                        </div>

                        <!-- Notes -->
                        <div class="mb-5">
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">Catatan (opsional)</span>
                            <input type="text" v-model="$parent.modalNotes" placeholder="Contoh: jangan pake daun bawang..." class="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-[var(--pc)] bg-slate-50" />
                        </div>

                        <button @click="$parent.addToCart" class="w-full bg-[var(--pc)] border-none rounded-xl py-3.5 text-white font-bold text-xs cursor-pointer heading-font">
                            Tambah ke Pesanan — @{{ $parent.formatCurrency($parent.activeProductCalculatedPrice) }}
                        </button>
                    </div>
                </div>
            `,
            methods: {
                closeByOverlay(e) {
                    if (e.target === e.currentTarget) this.$parent.closeProductModal();
                }
            }
        });

        app.mount('#app');
    </script>
</body>
</html>
