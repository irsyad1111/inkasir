# Panduan & Dokumentasi Integrasi: Aplikasi Delivery Online (Boy Delivery) ➔ InKasir POS

Dokumen ini berisi spesifikasi teknis, rancangan API, struktur data keuangan, dan prompt AI untuk mengintegrasikan aplikasi **Delivery Online** dengan **InKasir POS**.

---

## 1. Arsitektur & Alur Kerja (End-to-End Flow)

```
[Aplikasi Delivery Customer] 
         │ (1. Customer pilih resto kuliner & checkout pesanan)
         ▼
[API InKasir Gateway]
         │ (2. Validasi merchant & stok, buat transaksi tipe 'DELIVERY_ONLINE')
         │ (3. Kirim Push Notification / Audio alert)
         ▼
[Aplikasi InKasir (Kasir / Tablet Resto)]
         │ (4. Suara "Pesanan Delivery Masuk!" + Auto Print Struk Dapur)
         │ (5. Kasir klik "Terima Pesanan")
         ▼
[Webhook Update ke App Delivery]
         │ (6. Status: PREPARING ➔ READY_FOR_PICKUP ➔ COMPLETED)
```

---

## 2. Spesifikasi Endpoint API InKasir

### A. Ambil Daftar Restoran Makanan (Mitra)
* **Method:** `GET`
* **URL:** `/api/v1/delivery/merchants`
* **Query Params:**
  * `lat` *(float)*: Latitude customer (contoh: `-6.2088`)
  * `lng` *(float)*: Longitude customer (contoh: `106.8456`)
  * `radius_km` *(int)*: Jarak radius filter (default: `10`)
* **Response:**
```json
{
  "status": "success",
  "data": [
    {
      "merchant_id": 12,
      "name": "Ayam Geprek Juara",
      "slug": "ayam-geprek-juara",
      "logo_url": "https://api.inkasir.com/storage/logos/resto1.jpg",
      "address": "Jl. Sudirman No. 45",
      "latitude": -6.2088,
      "longitude": 106.8456,
      "distance_km": 1.2,
      "is_open": true,
      "rating": 4.8
    }
  ]
}
```

---

### B. Ambil Menu Makanan Restoran
* **Method:** `GET`
* **URL:** `/api/v1/delivery/merchants/{merchant_id}/menu`
* **Response:**
```json
{
  "status": "success",
  "merchant": {
    "merchant_id": 12,
    "name": "Ayam Geprek Juara"
  },
  "categories": [
    {
      "id": 1,
      "name": "Makanan Utama",
      "items": [
        {
          "product_id": 101,
          "name": "Paket Ayam Geprek Sambal Bawang",
          "description": "Nasi + Ayam Geprek + Sambal Bawang + Lalapan",
          "price": 25000,
          "image_url": "https://api.inkasir.com/storage/products/geprek.jpg",
          "is_available": true,
          "stock": 50,
          "variants": [
            { "id": 1, "name": "Level 1 (Sedang)", "extra_price": 0 },
            { "id": 2, "name": "Level 5 (Super Pedas)", "extra_price": 2000 }
          ]
        }
      ]
    }
  ]
}
```

---

### C. Kirim Pesanan Customer (Checkout)
* **Method:** `POST`
* **URL:** `/api/v1/delivery/orders`
* **Headers:**
  * `Authorization: Bearer <DELIVERY_PARTNER_API_KEY>`
  * `Content-Type: application/json`
* **Request Body:**
```json
{
  "merchant_id": 12,
  "delivery_order_number": "BOY-DELIVERY-2026-0099",
  "customer": {
    "name": "Budi Santoso",
    "phone": "081234567890",
    "address": "Jl. Melati No. 10",
    "notes": "Pagar warna hitam"
  },
  "driver": {
    "name": "Rian (Driver #12)",
    "phone": "089876543210"
  },
  "items": [
    {
      "product_id": 101,
      "quantity": 2,
      "price": 25000,
      "variant_id": 1,
      "notes": "Sambal dipisah ya"
    }
  ],
  "financial_summary": {
    "food_subtotal": 50000,
    "platform_fee": 2000,
    "delivery_fee": 10000,
    "merchant_commission_rate": 0.10,
    "merchant_net_revenue": 45000,
    "payment_method": "ONLINE_WALLET",
    "payment_status": "PAID"
  }
}
```

---

## 3. Skema Laporan Keuangan (Financial Isolation)

Agar pembukuan kasir offline tidak tercampur dengan transaksi delivery:
1. **Gross Food Sales (`subtotal`):** Rp 50.000 (Dicatat sebagai omset penjualan resto).
2. **Delivery Fee (`ongkir`):** Rp 10.000 (Menjadi hak Driver / Sistem Delivery, tidak masuk omset kasir resto).
3. **Commission Fee (`service_charge`):** Rp 5.000 (Tercatat sebagai biaya komisi platform).
4. **Net Settlement Resto:** Rp 45.000 (Saldo bersih yang diterima pemilik resto).
5. **Rekap Kas Harian (*End of Day*):** Masuk ke tipe pembayaran `ONLINE_DELIVERY` sehingga tidak mengacaukan uang fisik di laci kasir (*Cash Drawer*).

---

## 4. Master Prompt AI (Salin ke Proyek Aplikasi Delivery Anda)

```markdown
### SYSTEM CONTEXT & INTEGRATION SPECIFICATION:
Saya sedang mengembangkan aplikasi Delivery Online (Boy Delivery / Food Delivery).
Aplikasi ini terhubung langsung dengan POS InKasir via REST API.

Tolong implementasikan modul integrasi restoran dan pemesanan makanan dengan aturan berikut:

1. FLOW SINKRONISASI RESTORAN:
   - Ambil daftar resto mitra makanan aktif via:
     GET https://api.inkasir.com/api/v1/delivery/merchants?lat={latitude}&lng={longitude}&radius_km=10
   - Ambil menu makanan dari resto yang dipilih via:
     GET https://api.inkasir.com/api/v1/delivery/merchants/{merchant_id}/menu
   - Hanya tampilkan produk dengan `is_available = true` dan stok > 0.

2. FLOW CHECKOUT MAKANAN:
   - Ketika customer selesai memilih menu dan konfirmasi pembayaran:
     Kirim HTTP POST ke:
     URL: https://api.inkasir.com/api/v1/delivery/orders
     Headers:
       Authorization: Bearer <DELIVERY_PARTNER_API_KEY>
       Content-Type: application/json
     Body JSON:
       {
         "merchant_id": 12,
         "delivery_order_number": "BOY-DELIVERY-2026-0099",
         "customer": {
           "name": "Budi Santoso",
           "phone": "081234567890",
           "address": "Jl. Melati No. 10",
           "notes": "Pagar warna hitam"
         },
         "driver": {
           "name": "Rian (Driver #12)",
           "phone": "089876543210"
         },
         "items": [
           {
             "product_id": 101,
             "quantity": 2,
             "price": 25000,
             "variant_id": 1,
             "notes": "Sambal dipisah ya"
           }
         ],
         "financial_summary": {
           "food_subtotal": 50000,
           "platform_fee": 2000,
           "delivery_fee": 10000,
           "merchant_commission_rate": 0.10,
           "merchant_net_revenue": 45000,
           "payment_method": "ONLINE_WALLET",
           "payment_status": "PAID"
         }
       }

3. FLOW STATUS PESANAN (LIFECYCLE):
   Sediakan webhook endpoint di aplikasi delivery: POST /api/webhooks/inkasir-order-status
   Untuk menerima perubahan status dari resto InKasir:
   - PENDING_CONFIRMATION : Pesanan terkirim ke kasir resto, menunggu kasir klik "Terima".
   - PREPARING            : Kasir resto konfirmasi, makanan sedang dimasak (notifikasi customer & carikan driver).
   - READY_FOR_PICKUP     : Makanan sudah selesai dibungkus, siap diambil oleh driver delivery.
   - COMPLETED            : Driver telah mengantarkan makanan ke customer.
   - REJECTED             : Resto menolak pesanan (stok habis/tutup), trigger auto-refund saldo customer.

Pastikan UI aplikasi delivery menampilkan estimasi waktu memasak dari resto dan tracking status secara real-time.
```
