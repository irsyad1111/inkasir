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

  const fetchAll = useCallback(async () => {
    try {
      // Fetch reorder suggestions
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
        supplier_name: item.product?.supplier?.name || 'Distributor Pusat',
      }));
      setReorderItems(mapped);
      setLowStockCount(mapped.length);
    } catch (e: any) {
      console.log('Failed fetching inventory data:', e);
    } finally {
      setLoading(false);
    }
  }, [setLowStockCount]);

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

  if (loading) {
    return (
      <View style={styles.loadWrap}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadText}>Menganalisis inventori...</Text>
      </View>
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
        {renderReorder()}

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

  scroll: { paddingHorizontal: 20, paddingTop: 16 },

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
