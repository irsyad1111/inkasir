import { showAlert } from '../../utils/showAlert';
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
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
} from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import api from "../../services/api";
import { useInventoryStore } from "../../store/inventoryStore";

const BRAND = "#C23A00";
const BG = "#FCFCFC";

const cleanQty = (val: any) => {
  if (val === null || val === undefined || val === '') return '0';
  const num = parseFloat(val);
  return isNaN(num) ? '0' : String(Number(num));
};

type ActiveTab = 'reorder' | 'expiring' | 'moving' | 'orphaned';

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
  const [activeTab, setActiveTab] = useState<ActiveTab>('reorder');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { setLowStockCount } = useInventoryStore();

  // ── Tab 1: Reorder / Stok Kritis ──
  const [reorderItems, setReorderItems] = useState<any[]>([]);

  // ── Tab 2: Kadaluarsa ──
  const [expiringItems, setExpiringItems] = useState<any[]>([]);

  // ── Tab 3: Analisis Pergerakan ──
  const [fastMoving, setFastMoving] = useState<any[]>([]);
  const [slowMoving, setSlowMoving] = useState<any[]>([]);
  const [mediumMoving, setMediumMoving] = useState<any[]>([]);
  const [movingSubTab, setMovingSubTab] = useState<'fast' | 'slow' | 'medium'>('fast');

  // ── Tab 4: Yatim Piatu ──
  const [orphanedItems, setOrphanedItems] = useState<any[]>([]);

  const fetchAll = useCallback(async () => {
    try {
      // Fetch reorder suggestions
      const [reorderRes, expiringRes, movingRes, orphanedRes] = await Promise.allSettled([
        api.get('/admin/inventory/reorder-suggestions'),
        api.get('/admin/inventory/expiring-items', { params: { days: 90 } }),
        api.get('/admin/inventory/moving-analysis'),
        api.get('/admin/inventory/orphaned-products'),
      ]);

      if (reorderRes.status === 'fulfilled') {
        const list = Array.isArray(reorderRes.value.data)
          ? reorderRes.value.data
          : (reorderRes.value.data?.data ?? []);
        const mapped = list.map((item: any) => ({
          id: item.product?.id || Math.random(),
          name: item.product?.name || 'Produk Tanpa Nama',
          sku: item.product?.sku || '-',
          stock: item.quantity || 0,
          minimum_stock: item.min_stock || 0,
          branch: item.branch?.name || 'Pusat / Tanpa Cabang',
          supplier_name: item.product?.supplier?.name || 'Distributor Pusat',
        }));
        setReorderItems(mapped);
        setLowStockCount(mapped.length);
      }

      if (expiringRes.status === 'fulfilled') {
        const list = Array.isArray(expiringRes.value.data)
          ? expiringRes.value.data : (expiringRes.value.data?.data ?? []);
        setExpiringItems(list);
      }

      if (movingRes.status === 'fulfilled') {
        const d = movingRes.value.data || {};
        setFastMoving(Array.isArray(d.fast_moving) ? d.fast_moving : []);
        setSlowMoving(Array.isArray(d.slow_moving) ? d.slow_moving : []);
        setMediumMoving(Array.isArray(d.medium_moving) ? d.medium_moving : []);
      }

      if (orphanedRes.status === 'fulfilled') {
        const list = Array.isArray(orphanedRes.value.data)
          ? orphanedRes.value.data : (orphanedRes.value.data?.data ?? []);
        setOrphanedItems(list);
      }
    } catch (e: any) {
      console.log('Failed fetching inventory data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };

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

  // ── Hitung badge counter per tab ──
  const tabs: { key: ActiveTab; label: string; icon: string; count: number; color: string }[] = [
    { key: 'reorder', label: 'Kritis', icon: 'alert-circle', count: reorderItems.length, color: '#C23A00' },
    { key: 'expiring', label: 'Kadaluarsa', icon: 'calendar-clock', count: expiringItems.length, color: '#F59E0B' },
    { key: 'moving', label: 'Pergerakan', icon: 'trending-up', count: fastMoving.length + slowMoving.length + mediumMoving.length, color: '#3B82F6' },
    { key: 'orphaned', label: 'Yatim Piatu', icon: 'link-off', count: orphanedItems.length, color: '#8B5CF6' },
  ];

  if (loading) {
    return (
      <View style={styles.loadWrap}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadText}>Menganalisis inventori...</Text>
      </View>
    );
  }

  // ── Render content per tab ──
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
              <StatusBadge label="KRITIS" color={BRAND} bg="#FEECE9" />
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

  const renderExpiring = () => (
    expiringItems.length === 0
      ? <EmptyState icon="calendar-check" title="Tidak Ada Produk Kadaluarsa" subtitle="Tidak ada produk yang mendekati tanggal kadaluarsa dalam 90 hari ke depan." />
      : <>
        <View style={styles.infoBox}>
          <MaterialCommunityIcons name="information-outline" size={14} color="#F59E0B" />
          <Text style={styles.infoText}>Menampilkan produk yang kadaluarsa dalam 90 hari ke depan</Text>
        </View>
        {expiringItems.map((item: any, idx: number) => {
          const expDate = item.expiry_date || item.expired_at || '-';
          const daysLeft = item.days_until_expiry ?? item.days_left ?? null;
          const isUrgent = daysLeft !== null && daysLeft <= 30;
          return (
            <View key={item.id || idx} style={styles.itemCard}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>{item.product?.name || item.name || 'Produk'}</Text>
                  <Text style={styles.skuText}>SKU: {item.product?.sku || item.sku || '-'} · Batch: {item.batch_number || '-'}</Text>
                </View>
                <StatusBadge
                  label={isUrgent ? 'SEGERA' : 'MENDEKAT'}
                  color={isUrgent ? '#EF4444' : '#F59E0B'}
                  bg={isUrgent ? '#FEF2F2' : '#FFFBEB'}
                />
              </View>
              <View style={styles.metricsBox}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>TGL KADALUARSA</Text>
                  <Text style={[styles.metricValue, { fontSize: 12, color: isUrgent ? '#EF4444' : '#F59E0B' }]}>{expDate}</Text>
                </View>
                <View style={styles.verticalDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>SISA HARI</Text>
                  <Text style={[styles.metricValue, { color: isUrgent ? '#EF4444' : '#F59E0B' }]}>
                    {daysLeft !== null ? `${daysLeft} hari` : '-'}
                  </Text>
                </View>
                <View style={styles.verticalDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>STOK</Text>
                  <Text style={styles.metricValue}>{cleanQty(item.quantity || item.qty || 0)} pcs</Text>
                </View>
              </View>
              <View style={styles.cardBottom}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.supplierLabel}>Cabang</Text>
                  <Text style={styles.supplierValue}>{item.branch?.name || item.branch || 'Pusat'}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </>
  );

  const movingData = movingSubTab === 'fast' ? fastMoving : movingSubTab === 'slow' ? slowMoving : mediumMoving;
  const renderMoving = () => (
    <>
      {/* Sub-tab pergerakan */}
      <View style={styles.subTabRow}>
        {([
          { key: 'fast', label: 'Fast Moving', color: '#10B981', bg: '#ECFDF5' },
          { key: 'medium', label: 'Medium', color: '#3B82F6', bg: '#EFF6FF' },
          { key: 'slow', label: 'Slow Moving', color: '#F59E0B', bg: '#FFFBEB' },
        ] as const).map(t => (
          <TouchableOpacity
            key={t.key}
            style={[styles.subTabBtn, movingSubTab === t.key && { backgroundColor: t.bg, borderColor: t.color }]}
            onPress={() => setMovingSubTab(t.key)}
            activeOpacity={0.75}
          >
            <Text style={[styles.subTabText, movingSubTab === t.key && { color: t.color }]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {movingData.length === 0
        ? <EmptyState icon="chart-bar" title="Tidak Ada Data" subtitle={`Tidak ada produk dalam kategori ${movingSubTab} moving saat ini.`} />
        : movingData.map((item: any, idx: number) => {
          const colorMap = { fast: '#10B981', medium: '#3B82F6', slow: '#F59E0B' };
          const bgMap = { fast: '#ECFDF5', medium: '#EFF6FF', slow: '#FFFBEB' };
          const labelMap = { fast: 'FAST', medium: 'MEDIUM', slow: 'SLOW' };
          const c = colorMap[movingSubTab];
          const b = bgMap[movingSubTab];
          return (
            <View key={item.id || idx} style={styles.itemCard}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>{item.product?.name || item.name || 'Produk'}</Text>
                  <Text style={styles.skuText}>SKU: {item.product?.sku || item.sku || '-'}</Text>
                </View>
                <StatusBadge label={labelMap[movingSubTab]} color={c} bg={b} />
              </View>
              <View style={styles.metricsBox}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>TERJUAL</Text>
                  <Text style={[styles.metricValue, { color: c }]}>{item.total_sold ?? item.qty_sold ?? 0} pcs</Text>
                </View>
                <View style={styles.verticalDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>STOK SAAT INI</Text>
                  <Text style={styles.metricValue}>{cleanQty(item.current_stock ?? item.qty ?? 0)} pcs</Text>
                </View>
                <View style={styles.verticalDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>FREKUENSI</Text>
                  <Text style={styles.metricValue}>{item.transaction_count ?? item.frequency ?? '-'}×</Text>
                </View>
              </View>
            </View>
          );
        })
      }
    </>
  );

  const renderOrphaned = () => (
    orphanedItems.length === 0
      ? <EmptyState icon="link-variant-off" title="Tidak Ada Produk Yatim" subtitle="Semua produk sudah terhubung ke cabang atau inventori yang aktif." />
      : <>
        <View style={[styles.infoBox, { backgroundColor: '#F5F3FF', borderColor: '#DDD6FE' }]}>
          <MaterialCommunityIcons name="information-outline" size={14} color="#8B5CF6" />
          <Text style={[styles.infoText, { color: '#6D28D9' }]}>
            Produk ini tidak memiliki stok di cabang manapun. Pertimbangkan untuk menghapus atau menambah stok.
          </Text>
        </View>
        {orphanedItems.map((item: any, idx: number) => (
          <View key={item.id || idx} style={styles.itemCard}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{item.name || 'Produk'}</Text>
                <Text style={styles.skuText}>SKU: {item.sku || '-'} · ID: {item.id}</Text>
              </View>
              <StatusBadge label="YATIM" color="#8B5CF6" bg="#F5F3FF" />
            </View>
            <View style={styles.metricsBox}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>KATEGORI</Text>
                <Text style={[styles.metricValue, { fontSize: 11 }]} numberOfLines={1}>{item.category?.name || '-'}</Text>
              </View>
              <View style={styles.verticalDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>HARGA JUAL</Text>
                <Text style={[styles.metricValue, { fontSize: 11 }]}>
                  {item.price ? `Rp${Number(item.price).toLocaleString('id-ID')}` : '-'}
                </Text>
              </View>
              <View style={styles.verticalDivider} />
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>STATUS</Text>
                <Text style={[styles.metricValue, { fontSize: 11, color: item.is_active ? '#10B981' : '#EF4444' }]}>
                  {item.is_active ? 'Aktif' : 'Non-aktif'}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons name="package-variant" size={24} color={BRAND} />
          <Text style={styles.brandName}>Inventori</Text>
        </View>
        <View style={styles.headerRight}>
          {activeTab === 'reorder' && (
            downloading
              ? <ActivityIndicator size="small" color={BRAND} />
              : <TouchableOpacity onPress={handleExport} style={styles.exportIconBtn} activeOpacity={0.7}>
                  <MaterialCommunityIcons name="file-excel" size={24} color="#10B981" />
                </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tab Navigation */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsWrapper}
        contentContainerStyle={styles.tabsContainer}>
        {tabs.map(t => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabBtn, activeTab === t.key && styles.tabBtnActive]}
            onPress={() => setActiveTab(t.key)}
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name={t.icon as any} size={14}
              color={activeTab === t.key ? t.color : '#8A7A71'} />
            <Text style={[styles.tabLabel, activeTab === t.key && { color: t.color, fontWeight: '800' }]}>
              {t.label}
            </Text>
            {t.count > 0 && (
              <View style={[styles.tabBadge, { backgroundColor: activeTab === t.key ? t.color : '#D1D5DB' }]}>
                <Text style={styles.tabBadgeText}>{t.count}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'reorder' && renderReorder()}
        {activeTab === 'expiring' && renderExpiring()}
        {activeTab === 'moving' && renderMoving()}
        {activeTab === 'orphaned' && renderOrphaned()}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  loadWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: BG },
  loadText: { marginTop: 12, color: '#8A7A71', fontSize: 14, fontWeight: '600' },

  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ?? 24) + 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ?? 24) + 4,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    elevation: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  exportIconBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  brandName: { fontSize: 22, fontWeight: '900', color: '#C23A00', letterSpacing: -0.5 },

  // Tabs
  tabsWrapper: { backgroundColor: '#fff', borderBottomWidth: 1.2, borderBottomColor: '#F4EAE1' },
  tabsContainer: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: 'row' },
  tabBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, backgroundColor: '#F5F5F5',
    borderWidth: 1.2, borderColor: 'transparent',
  },
  tabBtnActive: { backgroundColor: '#FEF0ED', borderColor: '#F4C5B5' },
  tabLabel: { fontSize: 12, fontWeight: '700', color: '#8A7A71' },
  tabBadge: { borderRadius: 10, paddingHorizontal: 5, paddingVertical: 1, minWidth: 18, alignItems: 'center' },
  tabBadgeText: { fontSize: 9, fontWeight: '900', color: '#fff' },

  scroll: { paddingHorizontal: 20, paddingTop: 16 },

  // Info box
  infoBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A',
    borderRadius: 10, padding: 12, marginBottom: 14,
  },
  infoText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#92400E', lineHeight: 16 },

  // Sub tab (for moving analysis)
  subTabRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  subTabBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 10,
    alignItems: 'center', borderWidth: 1.2, borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  subTabText: { fontSize: 11, fontWeight: '700', color: '#8A7A71' },

  // Empty state
  emptyCard: {
    backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1.2,
    borderColor: '#F4EAE1', padding: 32, alignItems: 'center', gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: '#2A1C15', marginTop: 8 },
  emptyText: { fontSize: 13, color: '#8A7A71', fontWeight: '600', textAlign: 'center' },

  // Item card
  itemCard: {
    backgroundColor: '#ffffff', borderRadius: 10, borderWidth: 1.2,
    borderColor: '#F4EAE1', marginBottom: 14, overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 10 },
  productName: { fontSize: 15, fontWeight: '900', color: '#2A1C15', marginBottom: 4 },
  skuText: { fontSize: 12, color: '#8A7A71', fontWeight: '600' },

  metricsBox: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 14,
    backgroundColor: '#FDF8F5', borderTopWidth: 1.2, borderBottomWidth: 1.2, borderColor: '#F4EAE1',
  },
  metricItem: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  metricLabel: { fontSize: 8, fontWeight: '900', color: '#8A7A71', letterSpacing: 0.5, marginBottom: 4 },
  metricValue: { fontSize: 14, fontWeight: '900', color: '#2A1C15' },
  verticalDivider: { width: 1.2, height: 24, backgroundColor: '#F4EAE1' },

  cardBottom: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14,
  },
  supplierLabel: { fontSize: 10, fontWeight: '800', color: '#8A7A71', marginBottom: 3 },
  supplierValue: { fontSize: 14, fontWeight: '800', color: '#2A1C15' },
});
