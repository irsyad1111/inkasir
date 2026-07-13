import { showAlert } from '../../utils/showAlert';
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Modal,
  TextInput } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import api from "../../services/api";
import { useInventoryStore } from "../../store/inventoryStore";

const BRAND = "#f06209";
const BG = "#FCFCFC";

const cleanQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '0';
  const num = parseFloat(val);
  return isNaN(num) ? '0' : String(Number(num));
};

// ── Komponen Badge Status ──
const StatusBadge = ({ label, color, bg }: { label: string; color: string; bg: string }) => (
  <View style={{ backgroundColor: bg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}>
    <Text style={{ fontSize: 10, fontWeight: '900', color }}>{label}</Text>
  </View>
);

// ── Komponen Empty State ──
const EmptyState = ({ icon, title, subtitle }: { icon: string; title: string; subtitle: string }) => (
  <View style={styles.emptyCard}>
    <MaterialCommunityIcons name={icon as any} size={52} color="#10B981" />
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyText}>{subtitle}</Text>
  </View>
);

export default function InventoryScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { setLowStockCount } = useInventoryStore();

  // ── Tab: Reorder / Stok Kritis ──
  const [reorderItems, setReorderItems] = useState<any[]>([]);

  // ── Kadaluarsa ──
  const [expiredItems, setExpiredItems] = useState<any[]>([]);    // sudah kadaluarsa
  const [nearExpiryItems, setNearExpiryItems] = useState<any[]>([]); // ≤30 hari

  // ── Penyesuaian Stok Manual (Adjustment) ──
  const [branches, setBranches] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [adjustModalVisible, setAdjustModalVisible] = useState(false);
  const [savingAdjust, setSavingAdjust] = useState(false);

  // Form States
  const [formBranchId, setFormBranchId] = useState<number | null>(null);
  const [formProductId, setFormProductId] = useState<number | null>(null);
  const [formVariantId, setFormVariantId] = useState<number | null>(null);
  const [formType, setFormType] = useState<'add' | 'subtract'>('subtract');
  const [formQty, setFormQty] = useState('');
  const [formReason, setFormReason] = useState('Barang Rusak');
  const [formNotes, setFormNotes] = useState('');

  // Selector sub-modals visibility
  const [branchSelectVisible, setBranchSelectVisible] = useState(false);
  const [productSelectVisible, setProductSelectVisible] = useState(false);
  const [variantSelectVisible, setVariantSelectVisible] = useState(false);
  const [reasonSelectVisible, setReasonSelectVisible] = useState(false);

  // Selector search query
  const [productSearchQuery, setProductSearchQuery] = useState('');

  const fetchAll = useCallback(async () => {
    try {
      // Fetch reorder suggestions (critical stock)
      const res = await api.get('/admin/inventory/reorder-suggestions');
      const list = Array.isArray(res.data)
        ? res.data
        : (res.data?.data ?? []);
      const mapped = list.map((item: any) => ({
        id: item.product?.id || Math.random(),
        name: item.product?.name || 'Produk Tanpa Nama',
        sku: item.product?.sku || '-',
        stock: item.quantity || 0,
        minimum_stock: item.min_stock || 0,
        branch: item.branch?.name || 'Pusat / Tanpa Cabang',
        supplier_name: item.product?.supplier?.name || 'Distributor Pusat' }));
      setReorderItems(mapped);
      setLowStockCount(mapped.length);

      // Fetch branches
      const branchRes = await api.get('/admin/branches/all');
      const branchesList = Array.isArray(branchRes.data) ? branchRes.data : [];
      setBranches(branchesList);
      if (branchesList.length > 0 && !formBranchId) {
        setFormBranchId(branchesList[0].id);
      }

      // Fetch products to detect expiry dates
      const prodRes = await api.get('/admin/products', { params: { per_page: 200, with_stock: 1 } });
      const allProductsList: any[] = prodRes.data?.data ?? prodRes.data ?? [];
      setAllProducts(allProductsList);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const expired: any[] = [];
      const near: any[] = [];

      allProductsList.forEach((p: any) => {
        if (!p.expiry_date) return;
        const exp = new Date(p.expiry_date);
        exp.setHours(0, 0, 0, 0);
        const daysLeft = Math.floor((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) {
          expired.push({ ...p, daysLeft });
        } else if (daysLeft <= 30) {
          near.push({ ...p, daysLeft });
        }
      });

      setExpiredItems(expired);
      setNearExpiryItems(near);
    } catch (e: any) {
      console.log('Failed fetching inventory data:', e);
    } finally {
      setLoading(false);
    }
  }, [setLowStockCount, formBranchId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Buka modal penyesuaian stok secara otomatis jika ada adjustProductId dari navigasi
  const { adjustProductId } = useLocalSearchParams<{ adjustProductId?: string }>();
  useEffect(() => {
    if (!adjustProductId || !allProducts.length) return;
    const pId = parseInt(adjustProductId, 10);
    if (isNaN(pId)) return;
    const found = allProducts.find((p: any) => p.id === pId);
    if (found) {
      setFormProductId(pId);
      setFormVariantId(null);
      setFormQty('');
      setFormReason('Koreksi');
      setFormNotes('');
      setAdjustModalVisible(true);
    }
  }, [adjustProductId, allProducts]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };

  const handleSaveAdjustment = async () => {
    if (!formBranchId) {
      showAlert('Error', 'Harap pilih outlet / cabang.');
      return;
    }
    if (!formProductId) {
      showAlert('Error', 'Harap pilih produk.');
      return;
    }
    const qty = parseFloat(formQty);
    if (isNaN(qty) || qty <= 0) {
      showAlert('Error', 'Harap masukkan jumlah penyesuaian yang valid (> 0).');
      return;
    }

    setSavingAdjust(true);
    try {
      await api.post('/admin/stock-adjustments', {
        product_id: formProductId,
        branch_id: formBranchId,
        variant_id: formVariantId,
        type: formType,
        quantity: qty,
        reason: formReason,
        notes: formNotes });

      showAlert('Sukses', 'Penyesuaian stok berhasil disimpan.');
      setAdjustModalVisible(false);
      
      // Reset form
      setFormProductId(null);
      setFormVariantId(null);
      setFormQty('');
      setFormNotes('');
      setFormType('subtract');
      setFormReason('Barang Rusak');

      // Refresh list to update low stocks or alert counters
      fetchAll();
    } catch (err: any) {
      showAlert('Gagal', err.response?.data?.message || 'Gagal menyimpan penyesuaian stok.');
    } finally {
      setSavingAdjust(false);
    }
  };

  const getSelectedProductObj = () => allProducts.find(p => p.id === formProductId);
  const getSelectedVariantObj = () => {
    const prod = getSelectedProductObj();
    return prod?.variants?.find((v: any) => v.id === formVariantId);
  };

  const getCurrentStock = () => {
    if (!formProductId || !formBranchId) return 0;
    const prod = getSelectedProductObj();
    if (!prod) return 0;
    
    // Find stock matching product, branch and variant
    const stockObj = prod.stocks?.find((s: any) => 
      s.branch_id === formBranchId && 
      (formVariantId ? s.variant_id === formVariantId : !s.variant_id)
    );
    return stockObj ? Number(stockObj.quantity) : 0;
  };

  const currentStock = getCurrentStock();
  const previewStockAfter = formType === 'add' 
    ? currentStock + Number(formQty || 0)
    : currentStock - Number(formQty || 0);

  const handleExport = async () => {
    const items = reorderItems;
    if (items.length === 0) {
      showAlert('Peringatan', 'Tidak ada data stok kritis untuk diekspor.');
      return;
    }
    setDownloading(true);
    try {
      const todayStr = new Date().toLocaleDateString('id-ID');
      let fileContent = 'LAPORAN STOK KRITIS INKASIR POS\n';
      fileContent += `Tanggal Ekspor: ${todayStr}\n`;
      fileContent += `Total Produk Kritis: ${items.length} Item\n\n`;
      fileContent += 'Nama Produk,SKU,Stok Sekarang,Batas Aman,Cabang,Supplier\n';
      items.forEach((item) => {
        fileContent += `"${item.name}","${item.sku}",${item.stock},${item.minimum_stock},"${item.branch}","${item.supplier_name}"\n`;
      });
      const cleanFileName = `Laporan_Stok_Kritis_${todayStr.replace(/[\/\s]/g, '_')}.csv`;
      const fileUri = `${FileSystem.documentDirectory}${cleanFileName}`;
      await FileSystem.writeAsStringAsync(fileUri, fileContent, { encoding: 'utf8' });
      const isShareAvailable = await Sharing.isAvailableAsync();
      if (isShareAvailable) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Ekspor Laporan Stok' });
      } else {
        showAlert('Gagal', 'Fitur berbagi berkas tidak tersedia di perangkat Anda.');
      }
    } catch (e: any) {
      showAlert('Gagal Ekspor', `Gagal mengekspor laporan: ${e.message}`);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={styles.loadWrap}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={styles.loadText}>Menganalisis inventori...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderReorder = () => (
    reorderItems.length === 0
      ? <EmptyState icon="check-decagram" title="Semua Stok Aman" subtitle="Tidak ada produk dengan stok kritis saat ini." />
      : <>
        {reorderItems.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.skuText}>SKU: {item.sku}</Text>
              </View>
              <StatusBadge label="KRITIS" color={BRAND} bg="#FFF5EB" />
            </View>
            <View style={styles.metricsBox}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>STOK SEKARANG</Text>
                <Text style={[styles.metricValue, { color: BRAND }]}>{cleanQty(item.stock)} pcs</Text>
              </View>
              <View style={styles.verticalDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>BATAS AMAN</Text>
                <Text style={styles.metricValue}>{cleanQty(item.minimum_stock)} pcs</Text>
              </View>
              <View style={styles.verticalDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>CABANG</Text>
                <Text style={[styles.metricValue, { fontSize: 11 }]} numberOfLines={1}>{item.branch}</Text>
              </View>
            </View>
            <View style={styles.cardBottom}>
              <View style={{ flex: 1 }}>
                <Text style={styles.supplierLabel}>Supplier</Text>
                <Text style={styles.supplierValue}>{item.supplier_name}</Text>
              </View>
            </View>
          </View>
        ))}
      </>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <Text style={styles.brandName}>Inventori</Text>
        </View>
        <View style={styles.headerRight}>
          {downloading
            ? <ActivityIndicator size="small" color={BRAND} />
            : <TouchableOpacity onPress={handleExport} style={styles.exportIconBtn} activeOpacity={0.7}>
                <MaterialCommunityIcons name="file-excel" size={24} color="#10B981" />
              </TouchableOpacity>
          }
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Alert Banners Kadaluarsa ── */}
        {expiredItems.length > 0 && (
          <View style={styles.alertBannerRed}>
            <View style={styles.alertBannerRow}>
              <MaterialCommunityIcons name="alert-circle" size={20} color="#EF4444" />
              <Text style={styles.alertBannerTitle}>{expiredItems.length} produk telah kadaluarsa!</Text>
            </View>
            <Text style={styles.alertBannerBody}>{expiredItems.map((p: any) => p.name).join(' • ')}</Text>
          </View>
        )}
        {nearExpiryItems.length > 0 && (
          <View style={styles.alertBannerOrange}>
            <View style={styles.alertBannerRow}>
              <MaterialCommunityIcons name="clock-alert-outline" size={20} color="#D97706" />
              <Text style={[styles.alertBannerTitle, { color: '#D97706' }]}>{nearExpiryItems.length} produk akan kadaluarsa ≤30 hari</Text>
            </View>
            <Text style={[styles.alertBannerBody, { color: '#92400E' }]}>{nearExpiryItems.map((p: any) => `${p.name} (${p.daysLeft}h)`).join(' • ')}</Text>
          </View>
        )}

        {/* ── Stok Kritis Section ── */}
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="alert-rhombus" size={18} color={BRAND} />
          <Text style={styles.sectionTitle}>Stok Kritis</Text>
          {reorderItems.length > 0 && (
            <View style={styles.sectionBadge}>
              <Text style={styles.sectionBadgeText}>{reorderItems.length}</Text>
            </View>
          )}
        </View>
        {renderReorder()}

        {/* ── Produk Kadaluarsa Section ── */}
        {(expiredItems.length > 0 || nearExpiryItems.length > 0) && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 20 }]}>
              <MaterialCommunityIcons name="calendar-remove" size={18} color="#D97706" />
              <Text style={[styles.sectionTitle, { color: '#D97706' }]}>Peringatan Kadaluarsa</Text>
              <View style={[styles.sectionBadge, { backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.sectionBadgeText, { color: '#D97706' }]}>
                  {expiredItems.length + nearExpiryItems.length}
                </Text>
              </View>
            </View>

            {/* Expired */}
            {expiredItems.map((p: any) => {
              const expDate = new Date(p.expiry_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
              return (
                <View key={`exp-${p.id}`} style={[styles.itemCard, { borderLeftWidth: 4, borderLeftColor: '#EF4444' }]}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.productName}>{p.name}</Text>
                      <Text style={styles.skuText}>SKU: {p.sku || '-'}</Text>
                    </View>
                    <StatusBadge label="KADALUARSA" color="#EF4444" bg="#FEE2E2" />
                  </View>
                  <View style={[styles.metricsBox, { backgroundColor: '#FEF2F2' }]}>
                    <View style={styles.metricItem}>
                      <Text style={styles.metricLabel}>TANGGAL KADALUARSA</Text>
                      <Text style={[styles.metricValue, { color: '#EF4444', fontSize: 12 }]}>{expDate}</Text>
                    </View>
                    <View style={styles.verticalDivider} />
                    <View style={styles.metricItem}>
                      <Text style={styles.metricLabel}>SUDAH LEWAT</Text>
                      <Text style={[styles.metricValue, { color: '#EF4444' }]}>{Math.abs(p.daysLeft)} hari</Text>
                    </View>
                    {p.category && (
                      <>
                        <View style={styles.verticalDivider} />
                        <View style={styles.metricItem}>
                          <Text style={styles.metricLabel}>KATEGORI</Text>
                          <Text style={[styles.metricValue, { fontSize: 11 }]} numberOfLines={1}>{p.category?.name || '-'}</Text>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              );
            })}

            {/* Near Expiry */}
            {nearExpiryItems.map((p: any) => {
              const expDate = new Date(p.expiry_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
              return (
                <View key={`near-${p.id}`} style={[styles.itemCard, { borderLeftWidth: 4, borderLeftColor: '#F59E0B' }]}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.productName}>{p.name}</Text>
                      <Text style={styles.skuText}>SKU: {p.sku || '-'}</Text>
                    </View>
                    <StatusBadge label={`${p.daysLeft}H LAGI`} color="#D97706" bg="#FEF3C7" />
                  </View>
                  <View style={[styles.metricsBox, { backgroundColor: '#FFFBEB' }]}>
                    <View style={styles.metricItem}>
                      <Text style={styles.metricLabel}>KADALUARSA PADA</Text>
                      <Text style={[styles.metricValue, { color: '#D97706', fontSize: 12 }]}>{expDate}</Text>
                    </View>
                    <View style={styles.verticalDivider} />
                    <View style={styles.metricItem}>
                      <Text style={styles.metricLabel}>SISA WAKTU</Text>
                      <Text style={[styles.metricValue, { color: '#D97706' }]}>{p.daysLeft} hari</Text>
                    </View>
                    {p.category && (
                      <>
                        <View style={styles.verticalDivider} />
                        <View style={styles.metricItem}>
                          <Text style={styles.metricLabel}>KATEGORI</Text>
                          <Text style={[styles.metricValue, { fontSize: 11 }]} numberOfLines={1}>{p.category?.name || '-'}</Text>
                        </View>
                      </>
                    )}
                  </View>
                </View>
              );
            })}
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── MAIN ADJUSTMENT MODAL ── */}
      <Modal visible={adjustModalVisible} transparent animationType="slide" onRequestClose={() => setAdjustModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: 30 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Penyesuaian Stok Manual</Text>
              <TouchableOpacity onPress={() => setAdjustModalVisible(false)}>
                <Text style={styles.modalCloseBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
              <Text style={styles.inputLabel}>Outlet / Cabang</Text>
              <TouchableOpacity onPress={() => setBranchSelectVisible(true)} style={styles.selectorTrigger}>
                <Text style={styles.selectorTriggerText}>
                  {branches.find(b => b.id === formBranchId)?.name || 'Pilih Outlet'}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Produk</Text>
              <TouchableOpacity onPress={() => setProductSelectVisible(true)} style={styles.selectorTrigger}>
                <Text style={styles.selectorTriggerText}>
                  {allProducts.find(p => p.id === formProductId)?.name || 'Pilih Produk'}
                </Text>
                <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
              </TouchableOpacity>

              {/* Varian — tampil jika produk punya varian */}
              {formProductId && (allProducts.find(p => p.id === formProductId)?.variants?.length || 0) > 0 && (
                <>
                  <Text style={styles.inputLabel}>Varian Produk</Text>
                  <TouchableOpacity onPress={() => setVariantSelectVisible(true)} style={styles.selectorTrigger}>
                    <Text style={styles.selectorTriggerText}>
                      {getSelectedVariantObj() ? `${getSelectedVariantObj()?.name} ${getSelectedVariantObj()?.value}`.trim() : 'Pilih Varian'}
                    </Text>
                    <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
                  </TouchableOpacity>
                </>
              )}

              <Text style={styles.inputLabel}>Jenis Penyesuaian</Text>
              <View style={styles.typeContainer}>
                <TouchableOpacity
                  style={[styles.typeBtn, formType === 'subtract' ? styles.typeBtnSubtractActive : {}]}
                  onPress={() => setFormType('subtract')}
                >
                  <Text style={[styles.typeBtnText, formType === 'subtract' ? styles.typeBtnTextActive : {}]}>Kurangi Stok</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeBtn, formType === 'add' ? styles.typeBtnAddActive : {}]}
                  onPress={() => setFormType('add')}
                >
                  <Text style={[styles.typeBtnText, formType === 'add' ? styles.typeBtnTextActive : {}]}>Tambah Stok</Text>
                </TouchableOpacity>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Jumlah</Text>
                  <TextInput
                    value={formQty}
                    onChangeText={setFormQty}
                    placeholder="Masukkan qty..."
                    keyboardType="numeric"
                    style={styles.modalTextInput}
                  />
                </View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Alasan</Text>
                  <TouchableOpacity onPress={() => setReasonSelectVisible(true)} style={styles.selectorTrigger}>
                    <Text style={styles.selectorTriggerText}>{formReason}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.inputLabel}>Catatan Tambahan (Opsional)</Text>
              <TextInput
                value={formNotes}
                onChangeText={setFormNotes}
                placeholder="Tulis catatan..."
                style={[styles.modalTextInput, { height: 60, textAlignVertical: 'top', paddingVertical: 8 }]}
                multiline
              />

              {/* Preview Banner */}
              {formProductId && formBranchId && (
                <View style={styles.previewBanner}>
                  <Text style={styles.previewTitle}>Pratinjau Perubahan Stok:</Text>
                  <View style={styles.previewRow}>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.previewLabel}>Saat Ini</Text>
                      <Text style={styles.previewValue}>{currentStock}</Text>
                    </View>
                    <Text style={{ fontSize: 18, color: '#CBD5E1' }}>➔</Text>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.previewLabel}>Penyesuaian</Text>
                      <Text style={[styles.previewValue, { color: formType === 'add' ? '#10B981' : '#EF4444' }]}>
                        {formType === 'add' ? `+${formQty || 0}` : `-${formQty || 0}`}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 18, color: '#CBD5E1' }}>➔</Text>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.previewLabel}>Akhir</Text>
                      <Text style={[styles.previewValue, { color: previewStockAfter < 0 ? '#EF4444' : '#3B82F6' }]}>
                        {previewStockAfter}
                      </Text>
                    </View>
                  </View>
                  {previewStockAfter < 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', marginTop: 8 }}>
                      <MaterialCommunityIcons name="alert-circle" size={14} color="#EF4444" />
                      <Text style={[styles.previewWarning, { marginTop: 0 }]}>Stok akhir akan bernilai negatif!</Text>
                    </View>
                  )}
                </View>
              )}

              <TouchableOpacity
                onPress={handleSaveAdjustment}
                disabled={savingAdjust}
                style={[styles.saveBtn, savingAdjust ? { opacity: 0.6 } : {}]}
                activeOpacity={0.8}
              >
                {savingAdjust ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Simpan Penyesuaian</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── SUB-MODAL: SELECT BRANCH ── */}
      <Modal visible={branchSelectVisible} transparent animationType="fade" onRequestClose={() => setBranchSelectVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pilih Outlet / Cabang</Text>
              <TouchableOpacity onPress={() => setBranchSelectVisible(false)}>
                <Text style={styles.modalCloseBtn}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 250 }}>
              {branches.map(b => (
                <TouchableOpacity
                  key={b.id}
                  style={[styles.modalItem, formBranchId === b.id ? styles.modalItemActive : {}]}
                  onPress={() => {
                    setFormBranchId(b.id);
                    setBranchSelectVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, formBranchId === b.id ? styles.modalItemTextActive : {}]}>
                    {b.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── SUB-MODAL: SELECT PRODUCT ── */}
      <Modal visible={productSelectVisible} transparent animationType="slide" onRequestClose={() => setProductSelectVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { height: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pilih Produk</Text>
              <TouchableOpacity onPress={() => setProductSelectVisible(false)}>
                <Text style={styles.modalCloseBtn}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchBar}>
              <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari produk..."
                placeholderTextColor="#8A7A71"
                value={productSearchQuery}
                onChangeText={setProductSearchQuery}
              />
              {productSearchQuery !== '' && (
                <TouchableOpacity onPress={() => setProductSearchQuery('')}>
                  <MaterialCommunityIcons name="close" size={20} color="#8A7A71" />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1, marginTop: 12 }}>
              {allProducts
                .filter(p => p.name.toLowerCase().includes(productSearchQuery.toLowerCase()))
                .map(p => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.modalItem, formProductId === p.id ? styles.modalItemActive : {}]}
                    onPress={() => {
                      setFormProductId(p.id);
                      setFormVariantId(null); // Reset variant on product change
                      setProductSelectVisible(false);
                      setProductSearchQuery('');
                    }}
                  >
                    <Text style={[styles.modalItemText, formProductId === p.id ? styles.modalItemTextActive : {}]}>
                      {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── SUB-MODAL: SELECT VARIANT ── */}
      <Modal visible={variantSelectVisible} transparent animationType="fade" onRequestClose={() => setVariantSelectVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pilih Varian</Text>
              <TouchableOpacity onPress={() => setVariantSelectVisible(false)}>
                <Text style={styles.modalCloseBtn}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 250 }}>
              {(getSelectedProductObj()?.variants || []).map((v: any) => (
                <TouchableOpacity
                  key={v.id}
                  style={[styles.modalItem, formVariantId === v.id ? styles.modalItemActive : {}]}
                  onPress={() => {
                    setFormVariantId(v.id);
                    setVariantSelectVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, formVariantId === v.id ? styles.modalItemTextActive : {}]}>
                    {`${v.name} ${v.value}`.trim()}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── SUB-MODAL: SELECT REASON ── */}
      <Modal visible={reasonSelectVisible} transparent animationType="fade" onRequestClose={() => setReasonSelectVisible(false)}>
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalContentCenter}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Pilih Alasan</Text>
              <TouchableOpacity onPress={() => setReasonSelectVisible(false)}>
                <Text style={styles.modalCloseBtn}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 250 }}>
              {['Barang Rusak', 'Kadaluarsa', 'Hilang/Susut', 'Retur ke Supplier', 'Koreksi', 'Lainnya'].map(r => (
                <TouchableOpacity
                  key={r}
                  style={[styles.modalItem, formReason === r ? styles.modalItemActive : {}]}
                  onPress={() => {
                    setFormReason(r);
                    setReasonSelectVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, formReason === r ? styles.modalItemTextActive : {}]}>
                    {r}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Floating Action Button (FAB) */}
      <TouchableOpacity 
        style={styles.fab} 
        activeOpacity={0.85}
        onPress={() => setAdjustModalVisible(true)}
      >
        <MaterialCommunityIcons name="plus" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  loadText: { marginTop: 12, color: '#8A7A71', fontSize: 14, fontWeight: '600' },

  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  exportIconBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  brandName: { fontSize: 22, fontWeight: '900', color: '#f06209', letterSpacing: -0.5 },

  scroll: { paddingHorizontal: 20, paddingTop: 16 },

  // Alert Banners
  alertBannerRed: {
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10 },
  alertBannerOrange: {
    backgroundColor: '#FFFBEB',
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10 },
  alertBannerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  alertBannerTitle: { fontSize: 13, fontWeight: '800', color: '#991B1B', flex: 1 },
  alertBannerBody: { fontSize: 12, color: '#7F1D1D', lineHeight: 18 },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#2A1C15', flex: 1 },
  sectionBadge: {
    backgroundColor: '#FFF5EB',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2 },
  sectionBadgeText: { fontSize: 12, fontWeight: '900', color: '#f06209' },

  // Empty state
  emptyCard: {
    backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1.2,
    borderColor: '#F4EAE1', padding: 32, alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#2A1C15', marginTop: 8 },
  emptyText: { fontSize: 13, color: '#8A7A71', fontWeight: '600', textAlign: 'center' },

  // Item card
  itemCard: {
    backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1.2,
    borderColor: '#F4EAE1', marginBottom: 14, overflow: 'hidden' },
  cardTop: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 10 },
  productName: { fontSize: 15, fontWeight: '900', color: '#2A1C15', marginBottom: 4 },
  skuText: { fontSize: 12, color: '#8A7A71', fontWeight: '600' },

  metricsBox: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    backgroundColor: '#FDF8F5', borderTopWidth: 1.2, borderBottomWidth: 1.2, borderColor: '#F4EAE1' },
  metricItem: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  metricLabel: { fontSize: 8, fontWeight: '900', color: '#8A7A71', letterSpacing: 0.5, marginBottom: 4 },
  metricValue: { fontSize: 14, fontWeight: '900', color: '#2A1C15' },
  verticalDivider: { width: 1.2, height: 24, backgroundColor: '#F4EAE1' },

  cardBottom: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  supplierLabel: { fontSize: 10, fontWeight: '800', color: '#8A7A71', marginBottom: 3 },
  supplierValue: { fontSize: 14, fontWeight: '800', color: '#2A1C15' },

  // Selector Modal styling
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end' },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 12 },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A' },
  modalCloseBtn: {
    fontSize: 18,
    color: '#94A3B8',
    fontWeight: '600' },
  modalItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC' },
  modalItemActive: {
    backgroundColor: 'rgba(194, 58, 0, 0.05)',
    borderRadius: 8,
    paddingHorizontal: 8 },
  modalItemText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500' },
  modalItemTextActive: {
    color: '#f06209',
    fontWeight: '700' },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20 },
  modalContentCenter: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20 },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A7A71',
    marginBottom: 6,
    marginTop: 10,
    textTransform: 'uppercase' },
  selectorTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    backgroundColor: '#FFFFFF',
    marginBottom: 10 },
  selectorTriggerText: {
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '600',
    flex: 1 },
  typeContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10 },
  typeBtn: {
    flex: 1,
    height: 40,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF' },
  typeBtnSubtractActive: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2' },
  typeBtnAddActive: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4' },
  typeBtnText: {
    fontSize: 13,
    color: '#8A7A71',
    fontWeight: '700' },
  typeBtnTextActive: {
    color: '#2A1C15' },
  modalTextInput: {
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    backgroundColor: '#FFFFFF',
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '600',
    marginBottom: 10 },
  previewBanner: {
    backgroundColor: '#FDF8F5',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    padding: 14,
    marginVertical: 12 },
  previewTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#8A7A71',
    marginBottom: 8 },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  previewLabel: {
    fontSize: 10,
    color: '#8A7A71',
    fontWeight: '600',
    marginBottom: 2 },
  previewValue: {
    fontSize: 15,
    color: '#2A1C15',
    fontWeight: '800' },
  previewWarning: {
    color: '#EF4444',
    fontSize: 11,
    marginTop: 8,
    fontWeight: '700' },
  saveBtn: {
    backgroundColor: '#f06209',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16 },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#f06209',
    justifyContent: 'center',
    alignItems: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 10,
    marginTop: 8 },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#2A1C15',
    fontWeight: '600',
    paddingVertical: 4 } });
