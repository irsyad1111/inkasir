import React, { useState, useEffect, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TouchableOpacity, Platform, StatusBar as RNStatusBar,
  ActivityIndicator, Animated, LayoutAnimation, UIManager
} from 'react-native';
import { Text, Divider, Portal, Dialog, Button } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';

const BRAND = '#f06209';
const BRAND_LIGHT = '#FEF0ED';
const BRAND_DARK = '#c44e07';
const BG = '#FDFCFB';
const CARD_BG = '#FFFFFF';

/* ────────────────────────────────────────────────────────────
   Helpers
──────────────────────────────────────────────────────────── */
function formatCurrency(val: number) {
  return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(val || 0);
}

function formatCurrencyShort(val: number) {
  if (val >= 1_000_000_000) return `Rp ${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1)}Jt`;
  if (val >= 1_000) return `Rp ${(val / 1_000).toFixed(0)}K`;
  return `Rp ${val}`;
}

/** Render a mini ASCII bar chart row */
function MiniBar({ label, value, maxValue, color = BRAND }: { label: string; value: number; maxValue: number; color?: string }) {
  const pct = maxValue > 0 ? value / maxValue : 0;
  const bars = Math.round(pct * 12); // max 12 blocks
  const filled = '█'.repeat(Math.max(0, bars));
  const empty = '░'.repeat(Math.max(0, 12 - bars));

  return (
    <View style={mbStyles.row}>
      <Text style={mbStyles.label}>{label}</Text>
      <Text style={[mbStyles.bar, { color }]}>{filled}<Text style={{ color: '#E2E8F0' }}>{empty}</Text></Text>
      <Text style={mbStyles.val}>{value}</Text>
    </View>
  );
}

const mbStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 5, gap: 6 },
  label: { width: 36, fontSize: 10, fontWeight: '700', color: '#64748B' },
  bar: { flex: 1, fontSize: 10, letterSpacing: -0.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  val: { width: 28, fontSize: 10, fontWeight: '800', color: '#334155', textAlign: 'right' } });

/** Render Insight / Recommendation list */
function InsightList({ items, isRecommendation = false }: { items: string[]; isRecommendation?: boolean }) {
  if (!items || items.length === 0) {
    return (
      <View style={styles.emptyNarrative}>
        <MaterialCommunityIcons name="information-outline" size={22} color="#A1A1AA" />
        <Text style={styles.emptyText}>Tidak ada temuan khusus untuk periode ini.</Text>
      </View>
    );
  }
  return (
    <>
      {items.map((item, idx) => (
        <View
          key={idx}
          style={[
            styles.narrativeItem,
            { backgroundColor: isRecommendation ? '#FFF7ED' : '#FEF0ED', borderLeftColor: isRecommendation ? BRAND : BRAND_DARK }
          ]}
        >
          <MaterialCommunityIcons
            name={isRecommendation ? 'check-circle-outline' : 'lightbulb-on-outline'}
            size={16}
            color={isRecommendation ? BRAND : BRAND_DARK}
            style={{ marginTop: 1 }}
          />
          <Text style={[styles.narrativeText, { color: '#7C2D0A' }]}>
            {item.replace(/\*\*/g, '')}
          </Text>
        </View>
      ))}
    </>
  );
}

/** Health Score Ring Visual */
function HealthScoreCard({ score }: { score: number }) {
  const getColor = (s: number) => {
    if (s >= 75) return '#10B981';
    if (s >= 50) return '#F59E0B';
    if (s >= 25) return '#EF4444';
    return '#DC2626';
  };
  const getLabel = (s: number) => {
    if (s >= 75) return 'Bisnis Sehat';
    if (s >= 50) return 'Cukup Baik';
    if (s >= 25) return 'Perlu Perhatian';
    return 'Kritis';
  };
  const color = getColor(score);
  const label = getLabel(score);
  const barFill = Math.round((score / 100) * 20);
  const barEmpty = 20 - barFill;

  return (
    <View style={hsStyles.card}>
      <View style={hsStyles.left}>
        <Text style={[hsStyles.score, { color }]}>{score}</Text>
        <Text style={hsStyles.outOf}>/100</Text>
      </View>
      <View style={hsStyles.right}>
        <Text style={[hsStyles.label, { color }]}>{label}</Text>
        <View style={hsStyles.barRow}>
          <Text style={[hsStyles.barFull, { color }]}>{'█'.repeat(barFill)}</Text>
          <Text style={hsStyles.barEmpty}>{'░'.repeat(barEmpty)}</Text>
        </View>
        <Text style={hsStyles.desc}>Skor Kesehatan Bisnis AI</Text>
      </View>
    </View>
  );
}

const hsStyles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#F5EAE4',
    
    gap: 16 },
  left: { alignItems: 'center', justifyContent: 'center', width: 64 },
  score: { fontSize: 40, fontWeight: '900', lineHeight: 44 },
  outOf: { fontSize: 12, color: '#94A3B8', fontWeight: '700' },
  right: { flex: 1 },
  label: { fontSize: 15, fontWeight: '900', marginBottom: 6 },
  barRow: { flexDirection: 'row', marginBottom: 4 },
  barFull: { fontSize: 12, letterSpacing: -0.5 },
  barEmpty: { fontSize: 12, letterSpacing: -0.5, color: '#E2E8F0' },
  desc: { fontSize: 10, color: '#94A3B8', fontWeight: '600' } });

/** Stat Card */
function StatCard({ label, value, color = '#1E293B', icon, bg }: { label: string; value: string; color?: string; icon?: string; bg?: string }) {
  return (
    <View style={[styles.statsCard, { backgroundColor: bg || CARD_BG }]}>
      {icon && <MaterialCommunityIcons name={icon as any} size={18} color={color} style={{ marginBottom: 4 }} />}
      <Text style={styles.statsLabel}>{label}</Text>
      <Text style={[styles.statsValue, { color }]}>{value}</Text>
    </View>
  );
}

/** Skeleton loading card */
function SkeletonBlock({ height = 60, radius = 12, marginBottom = 12 }: { height?: number; radius?: number; marginBottom?: number }) {
  const anim = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.4, duration: 700, useNativeDriver: true }),
    ])).start();
  }, []);
  return <Animated.View style={{ height, borderRadius: radius, backgroundColor: '#F1F5F9', marginBottom, opacity: anim }} />;
}

/* ────────────────────────────────────────────────────────────
   Main Screen
──────────────────────────────────────────────────────────── */
export default function AiAnalystScreen() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [aiData, setAiData] = useState<any>(null);
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('month');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [branches, setBranches] = useState<any[]>([]);
  const [branchModalVisible, setBranchModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'sales' | 'finance' | 'inventory' | 'loyalty' | 'staff' | 'supplier'>('overview');
  const [tabLayouts, setTabLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const animatedX = React.useRef(new Animated.Value(0)).current;
  const animatedWidth = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const layout = tabLayouts[activeTab];
    if (layout) {
      Animated.parallel([
        Animated.timing(animatedX, {
          toValue: layout.x,
          duration: 200,
          useNativeDriver: false,
        }),
        Animated.timing(animatedWidth, {
          toValue: layout.width,
          duration: 200,
          useNativeDriver: false,
        })
      ]).start();
    }
  }, [activeTab, tabLayouts]);

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
    fetchAiReport();
  }, [period, selectedBranch]);

  const fetchBranches = async () => {
    try {
      const res = await api.get('/admin/branches/all');
      if (res.data) setBranches(res.data);
    } catch (e) { }
  };

  const fetchAiReport = async () => {
    setLoading(true);
    try {
      const today = new Date();
      let startDate = '';
      let endDate = today.toISOString().split('T')[0];
      if (period === 'today') {
        startDate = endDate;
      } else if (period === 'week') {
        startDate = new Date(today.getTime() - 7 * 86400000).toISOString().split('T')[0];
      } else {
        startDate = new Date(today.getTime() - 30 * 86400000).toISOString().split('T')[0];
      }
      const params: any = { start_date: startDate, end_date: endDate };
      if (selectedBranch !== 'all') params.branch_id = selectedBranch;
      const { data } = await api.get('/admin/reports/transactions/ai-analysis', { params });
      if (data?.status === 'success') setAiData(data.data);
    } catch (e) {
      console.log('AI Report fetch failed:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAiReport();
    setRefreshing(false);
  };

  const selectedBranchName = selectedBranch === 'all'
    ? 'Semua Outlet'
    : branches.find(b => b.id.toString() === selectedBranch)?.name || 'Outlet';

  const TABS = [
    { key: 'overview', label: 'Ringkasan', icon: 'brain' },
    { key: 'sales', label: 'Penjualan', icon: 'chart-bar' },
    { key: 'finance', label: 'Keuangan', icon: 'cash' },
    { key: 'inventory', label: 'Stok', icon: 'package-variant' },
    { key: 'loyalty', label: 'Pelanggan', icon: 'account-heart' },
    { key: 'staff', label: 'Karyawan', icon: 'account-group' },
    { key: 'supplier', label: 'Pemasok', icon: 'truck-delivery' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* HEADER — Putih seperti menu lain */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerIconBtn} onPress={() => router.replace('/(tabs)')}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Analisis AI</Text>
        <TouchableOpacity style={styles.headerIconBtn} onPress={fetchAiReport}>
          <MaterialCommunityIcons name="refresh" size={22} color={BRAND} />
        </TouchableOpacity>
      </View>

      {/* FILTER BAR */}
      <View style={styles.filterBar}>
        <TouchableOpacity style={styles.branchSelect} onPress={() => setBranchModalVisible(true)}>
          <MaterialCommunityIcons name="storefront-outline" size={15} color={BRAND} />
          <Text style={styles.branchSelectText} numberOfLines={1}>{selectedBranchName}</Text>
          <MaterialCommunityIcons name="chevron-down" size={15} color={BRAND} />
        </TouchableOpacity>
        <View style={styles.periodTabs}>
          {(['today', 'week', 'month'] as const).map(p => {
            const label = p === 'today' ? 'Hari Ini' : p === 'week' ? '7 Hari' : '30 Hari';
            const active = period === p;
            return (
              <TouchableOpacity
                key={p}
                style={[styles.periodTab, active && styles.periodTabActive]}
                onPress={() => setPeriod(p)}
              >
                <Text style={[styles.periodTabText, active && styles.periodTabTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* TAB BAR */}
      <View style={styles.tabsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
          {tabLayouts[activeTab] && (
            <Animated.View style={[
              styles.tabBtnActive,
              {
                position: 'absolute',
                top: 3,
                bottom: 3,
                left: animatedX,
                width: animatedWidth
              }
            ]} />
          )}
          {TABS.map(tab => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabBtn}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  setTabLayouts(prev => ({ ...prev, [tab.key]: { x, width } }));
                }}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setActiveTab(tab.key as any);
                }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name={tab.icon as any} size={15} color={active ? BRAND : '#8A7A71'} />
                <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* CONTENT */}
      {loading ? (
        <ScrollView style={{ flex: 1, padding: 16 }}>
          <SkeletonBlock height={90} marginBottom={12} />
          <SkeletonBlock height={60} marginBottom={12} />
          <SkeletonBlock height={140} marginBottom={12} />
          <SkeletonBlock height={100} marginBottom={12} />
          <SkeletonBlock height={180} marginBottom={12} />
        </ScrollView>
      ) : aiData ? (
        <ScrollView
          style={styles.contentScroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[BRAND]} tintColor={BRAND} />}
        >
          <View style={{ padding: 16, paddingBottom: 100 }}>

            {/* ───── TAB: OVERVIEW ───── */}
            {activeTab === 'overview' && <TabOverview aiData={aiData} />}

            {/* ───── TAB: SALES ───── */}
            {activeTab === 'sales' && <TabSales aiData={aiData} />}

            {/* ───── TAB: FINANCE ───── */}
            {activeTab === 'finance' && <TabFinance aiData={aiData} />}

            {/* ───── TAB: INVENTORY ───── */}
            {activeTab === 'inventory' && <TabInventory aiData={aiData} />}

            {/* ───── TAB: LOYALTY ───── */}
            {activeTab === 'loyalty' && <TabLoyalty aiData={aiData} />}

            {/* ───── TAB: STAFF ───── */}
            {activeTab === 'staff' && <TabStaff aiData={aiData} />}

            {/* ───── TAB: SUPPLIER ───── */}
            {activeTab === 'supplier' && <TabSupplier aiData={aiData} />}

          </View>
        </ScrollView>
      ) : (
        <View style={styles.centerContainer}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#A1A1AA" />
          <Text style={styles.emptyText}>Gagal memuat analisis AI.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchAiReport}>
            <Text style={styles.retryBtnText}>Coba Lagi</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* BRANCH MODAL */}
      <Portal>
        <Dialog visible={branchModalVisible} onDismiss={() => setBranchModalVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Pilih Cabang / Outlet</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <ScrollView style={{ maxHeight: 300 }}>
              {[{ id: 'all', name: 'Semua Outlet' }, ...branches].map(b => {
                const active = (b.id === 'all' ? 'all' : b.id.toString()) === selectedBranch;
                return (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.dialogOption, active && styles.dialogOptionActive]}
                    onPress={() => { setSelectedBranch(b.id === 'all' ? 'all' : b.id.toString()); setBranchModalVisible(false); }}
                  >
                    <Text style={[styles.dialogOptionText, active && styles.dialogOptionTextActive]}>{b.name}</Text>
                    {active && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setBranchModalVisible(false)} textColor={BRAND}>Batal</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

/* ────────────────────────────────────────────────────────────
   TAB COMPONENTS
──────────────────────────────────────────────────────────── */

function TabOverview({ aiData }: { aiData: any }) {
  const s = aiData.sales?.metrics || {};
  const inv = aiData.inventory?.metrics || {};
  const loy = aiData.loyalty?.metrics || {};

  return (
    <>
      {/* Health Score */}
      <HealthScoreCard score={aiData.ai_health_score ?? 0} />

      {/* Executive Summary */}
      <View style={styles.execCard}>
        <View style={styles.execHeader}>
          <MaterialCommunityIcons name="lightning-bolt" size={16} color={BRAND} />
          <Text style={styles.execLabel}>EXECUTIVE SUMMARY · AI</Text>
        </View>
        <Text style={styles.execText}>{aiData.ai_executive_summary}</Text>
      </View>

      {/* Key Metrics */}
      <SectionTitle title="Performa Global" />
      <View style={styles.statsGrid}>
        <StatCard label="Total Omset" value={formatCurrencyShort(s.total_revenue ?? 0)} color={BRAND} icon="cash-register" bg={BRAND_LIGHT} />
        <StatCard label="Laba Bersih" value={formatCurrencyShort(s.total_profit ?? 0)} color="#10B981" icon="trending-up" bg="#ECFDF5" />
        <StatCard label="Margin" value={`${(s.margin_percent ?? 0).toFixed(1)}%`} color="#F59E0B" icon="percent" bg="#FFFBEB" />
        <StatCard label="Transaksi" value={`${s.transaction_count ?? 0} Trx`} color="#3B82F6" icon="receipt" bg="#EFF6FF" />
      </View>

      {/* Penjualan Per Hari — Mini Bar Chart */}
      <SectionTitle title="Penjualan per Hari" />
      <View style={styles.chartCard}>
        {(() => {
          const days: any[] = s.sales_by_day ?? [];
          const maxCount = Math.max(...days.map((d: any) => d.count ?? 0), 1);
          return days.length > 0 ? (
            days.map((d: any, i: number) => (
              <MiniBar key={i} label={d.short ?? d.day?.substring(0, 3)} value={d.count ?? 0} maxValue={maxCount} color={BRAND} />
            ))
          ) : (
            <Text style={styles.emptyText}>Belum ada data transaksi.</Text>
          );
        })()}
      </View>

      {/* Peak Metrics */}
      <SectionTitle title="Puncak Operasional" />
      <View style={styles.metricCard}>
        {[
          { label: 'Hari Terpanas', val: s.peak_day ?? '-', icon: 'fire', color: BRAND },
          { label: 'Hari Paling Sepi', val: s.slowest_day ?? '-', icon: 'weather-night', color: '#94A3B8' },
          { label: 'Jam Puncak', val: s.peak_hour ?? '-', icon: 'clock-fast', color: '#3B82F6' },
          { label: 'Pembayaran Favorit', val: s.preferred_payment ?? '-', icon: 'credit-card-outline', color: '#10B981' },
        ].map((row, i, arr) => (
          <View key={i}>
            <View style={styles.metricRow}>
              <View style={styles.metricRowLeft}>
                <MaterialCommunityIcons name={row.icon as any} size={15} color={row.color} />
                <Text style={styles.metricName}>{row.label}</Text>
              </View>
              <Text style={[styles.metricVal, { color: row.color }]}>{row.val}</Text>
            </View>
            {i < arr.length - 1 && <Divider style={styles.metricDivider} />}
          </View>
        ))}
      </View>

      {/* Quick Alerts */}
      {(inv.low_stock_count > 0 || loy.member_revenue_percent < 10) && (
        <>
          <SectionTitle title="Peringatan Cepat" />
          {inv.low_stock_count > 0 && (
            <View style={[styles.alertBanner, { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' }]}>
              <MaterialCommunityIcons name="alert" size={18} color="#EF4444" />
              <Text style={{ flex: 1, fontSize: 12, color: '#7F1D1D', fontWeight: '700', lineHeight: 18 }}>
                {inv.low_stock_count} produk berada di bawah stok minimum. Segera lakukan restok.
              </Text>
            </View>
          )}
          {loy.member_revenue_percent < 10 && loy.total_members > 0 && (
            <View style={[styles.alertBanner, { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' }]}>
              <MaterialCommunityIcons name="account-alert" size={18} color="#D97706" />
              <Text style={{ flex: 1, fontSize: 12, color: '#78350F', fontWeight: '700', lineHeight: 18 }}>
                Kontribusi member masih rendah ({loy.member_revenue_percent?.toFixed(1)}%). Tingkatkan program loyalty.
              </Text>
            </View>
          )}
        </>
      )}
    </>
  );
}

function TabSales({ aiData }: { aiData: any }) {
  const m = aiData.sales?.metrics || {};
  const bestsellers: any[] = m.bestsellers ?? [];
  const maxQty = Math.max(...bestsellers.map((b: any) => b.qty ?? 0), 1);

  return (
    <>
      {/* AOV Hero */}
      <View style={styles.aovCard}>
        <Text style={styles.aovLabel}>RATA-RATA BELANJA PER TRANSAKSI (AOV)</Text>
        <Text style={[styles.aovValue, { color: BRAND }]}>{formatCurrency(m.average_order_value ?? 0)}</Text>
        <Text style={styles.aovSub}>Margin Laba: <Text style={{ fontWeight: '900', color: BRAND }}>{(m.margin_percent ?? 0).toFixed(1)}%</Text></Text>
      </View>

      {/* Hours Breakdown Mini Chart */}
      {m.hours_breakdown && m.hours_breakdown.length > 0 && (
        <>
          <SectionTitle title="Distribusi Transaksi per Jam" />
          <View style={styles.chartCard}>
            {(() => {
              const hrs: any[] = m.hours_breakdown;
              const maxH = Math.max(...hrs.map((h: any) => h.count ?? 0), 1);
              return hrs.map((h: any, i: number) => (
                <MiniBar key={i} label={h.label} value={h.count ?? 0} maxValue={maxH} color="#3B82F6" />
              ));
            })()}
          </View>
        </>
      )}

      <SectionTitle title="Temuan Tren Penjualan" />
      <InsightList items={aiData.sales?.insights ?? []} />

      <SectionTitle title="Rekomendasi Menaikkan Omset" />
      <InsightList items={aiData.sales?.recommendations ?? []} isRecommendation />

      <SectionTitle title="Top 5 Produk Terlaris" />
      <View style={styles.metricCard}>
        {bestsellers.length === 0 ? (
          <Text style={styles.centerText}>Belum ada produk terjual.</Text>
        ) : bestsellers.map((item: any, idx: number) => {
          const pct = maxQty > 0 ? item.qty / maxQty : 0;
          const barLen = Math.round(pct * 10);
          return (
            <View key={idx}>
              <View style={styles.itemRow}>
                <View style={[styles.rankBadge, { backgroundColor: BRAND_LIGHT }]}>
                  <Text style={[styles.rankText, { color: BRAND }]}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                  <View style={styles.progressRow}>
                    <View style={[styles.progressBar, { width: `${Math.max(5, pct * 100)}%`, backgroundColor: BRAND }]} />
                  </View>
                </View>
                <Text style={[styles.itemQty, { color: BRAND }]}>{item.qty} Pcs</Text>
              </View>
              {idx < bestsellers.length - 1 && <Divider style={styles.metricDivider} />}
            </View>
          );
        })}
      </View>
    </>
  );
}

function TabInventory({ aiData }: { aiData: any }) {
  const m = aiData.inventory?.metrics || {};
  const lowItems: any[] = m.low_stock_items ?? [];

  return (
    <>
      <View style={styles.statsGrid}>
        <StatCard label="Total Produk" value={`${m.total_products ?? 0}`} color="#1E293B" icon="package-variant" />
        <StatCard label="Dipantau" value={`${m.tracked_products ?? 0}`} color="#3B82F6" icon="eye-check" bg="#EFF6FF" />
        <StatCard label="Stok Menipis" value={`${m.low_stock_count ?? 0}`} color="#EF4444" icon="alert" bg="#FEF2F2" />
        <StatCard label="Stok Habis" value={`${m.out_of_stock_count ?? 0}`} color="#DC2626" icon="close-circle" bg="#FEE2E2" />
      </View>

      <SectionTitle title="Analisis Rak & Gudang" />
      <InsightList items={aiData.inventory?.insights ?? []} />

      <SectionTitle title="Rekomendasi Restok" />
      <InsightList items={aiData.inventory?.recommendations ?? []} isRecommendation />

      <SectionTitle title="Daftar Stok Kritis" />
      <View style={styles.metricCard}>
        {lowItems.length === 0 ? (
          <View style={styles.safeRow}>
            <MaterialCommunityIcons name="check-circle" size={20} color="#10B981" />
            <Text style={{ fontSize: 12, color: '#065F46', fontWeight: '700' }}>Semua stok produk aman.</Text>
          </View>
        ) : lowItems.map((item: any, idx: number) => {
          const pct = item.min_stock > 0 ? item.qty / item.min_stock : 0;
          const urgent = pct <= 0;
          const color = urgent ? '#DC2626' : '#EF4444';
          return (
            <View key={idx}>
              <View style={styles.itemRow}>
                <View style={[styles.rankBadge, { backgroundColor: urgent ? '#FEE2E2' : '#FEF2F2' }]}>
                  <MaterialCommunityIcons name="alert" size={14} color={color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.itemSku}>SKU: {item.sku}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.itemQty, { color }]}>Sisa {item.qty}</Text>
                  <Text style={{ fontSize: 9, color: '#94A3B8' }}>Min {item.min_stock}</Text>
                </View>
              </View>
              {idx < lowItems.length - 1 && <Divider style={styles.metricDivider} />}
            </View>
          );
        })}
      </View>
    </>
  );
}

function TabLoyalty({ aiData }: { aiData: any }) {
  const m = aiData.loyalty?.metrics || {};
  const topMembers: any[] = m.top_members ?? [];
  const memberPct = m.member_revenue_percent ?? 0;

  return (
    <>
      <View style={styles.statsGrid}>
        <StatCard label="Total Member" value={`${m.total_members ?? 0} Org`} color="#7C3AED" icon="account-group" bg="#F5F3FF" />
        <StatCard label="Kontribusi" value={`${memberPct.toFixed(1)}%`} color={memberPct >= 20 ? '#10B981' : '#F59E0B'} icon="chart-donut" bg={memberPct >= 20 ? '#ECFDF5' : '#FFFBEB'} />
        <StatCard label="Trx Member" value={`${m.member_tx_count ?? 0}`} color="#3B82F6" icon="receipt" bg="#EFF6FF" />
        <StatCard label="Rata-rata Belanja" value={formatCurrencyShort(m.average_member_spent ?? 0)} color={BRAND} icon="cash" bg={BRAND_LIGHT} />
      </View>

      {/* Member Contribution Bar */}
      <View style={styles.contribCard}>
        <Text style={styles.contribLabel}>Kontribusi Omset dari Member</Text>
        <View style={styles.contribBarBg}>
          <View style={[styles.contribBarFill, { width: `${Math.min(100, memberPct)}%`, backgroundColor: memberPct >= 30 ? '#10B981' : memberPct >= 15 ? BRAND : '#F59E0B' }]} />
        </View>
        <Text style={styles.contribPct}>{memberPct.toFixed(1)}% dari total omset periode ini</Text>
      </View>

      <SectionTitle title="Analisis Loyalitas Pelanggan" />
      <InsightList items={aiData.loyalty?.insights ?? []} />

      <SectionTitle title="Rekomendasi Retensi Member" />
      <InsightList items={aiData.loyalty?.recommendations ?? []} isRecommendation />

      <SectionTitle title="Top 5 Loyalist Teraktif" />
      <View style={styles.metricCard}>
        {topMembers.length === 0 ? (
          <Text style={styles.centerText}>Belum ada data member aktif.</Text>
        ) : topMembers.map((item: any, idx: number) => (
          <View key={idx}>
            <View style={styles.itemRow}>
              <View style={[styles.rankBadge, { backgroundColor: '#F5F3FF' }]}>
                <Text style={[styles.rankText, { color: '#7C3AED' }]}>{idx + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemSku}>{item.points} Poin</Text>
              </View>
              <Text style={[styles.itemQty, { color: '#10B981' }]}>{formatCurrencyShort(item.total_spent ?? 0)}</Text>
            </View>
            {idx < topMembers.length - 1 && <Divider style={styles.metricDivider} />}
          </View>
        ))}
      </View>
    </>
  );
}

function TabStaff({ aiData }: { aiData: any }) {
  const m = aiData.staff?.metrics || {};
  const cashiers: any[] = m.active_cashiers ?? [];
  const att = m.attendance_summary || { present: 0, late: 0, absent: 0 };
  const maxRev = Math.max(...cashiers.map((c: any) => c.revenue ?? 0), 1);

  return (
    <>
      <View style={styles.statsGrid}>
        <StatCard label="Total Karyawan" value={`${m.total_employees ?? 0}`} color="#1E293B" icon="badge-account" />
        <StatCard label="Hadir Bulan Ini" value={`${att.present}`} color="#10B981" icon="check-circle" bg="#ECFDF5" />
        <StatCard label="Keterlambatan" value={`${att.late}`} color="#F59E0B" icon="clock-alert" bg="#FFFBEB" />
        <StatCard label="Absen" value={`${att.absent}`} color="#EF4444" icon="close-circle" bg="#FEF2F2" />
      </View>

      <SectionTitle title="Analisis Produktivitas" />
      <InsightList items={aiData.staff?.insights ?? []} />

      <SectionTitle title="Rekomendasi Manajemen Staf" />
      <InsightList items={aiData.staff?.recommendations ?? []} isRecommendation />

      <SectionTitle title="Performa Kasir" />
      <View style={styles.metricCard}>
        {cashiers.length === 0 ? (
          <Text style={styles.centerText}>Belum ada data penjualan kasir.</Text>
        ) : cashiers.map((item: any, idx: number) => {
          const pct = maxRev > 0 ? item.revenue / maxRev : 0;
          return (
            <View key={idx}>
              <View style={styles.itemRow}>
                <View style={[styles.rankBadge, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.rankText, { color: '#D97706' }]}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                  <View style={styles.progressRow}>
                    <View style={[styles.progressBar, { width: `${Math.max(5, pct * 100)}%`, backgroundColor: '#F59E0B' }]} />
                  </View>
                  <Text style={styles.itemSku}>{item.tx_count} Transaksi</Text>
                </View>
                <Text style={[styles.itemQty, { color: BRAND }]}>{formatCurrencyShort(item.revenue ?? 0)}</Text>
              </View>
              {idx < cashiers.length - 1 && <Divider style={styles.metricDivider} />}
            </View>
          );
        })}
      </View>
    </>
  );
}

function TabFinance({ aiData }: { aiData: any }) {
  const m = aiData.finance?.metrics || {};

  return (
    <>
      <View style={styles.statsGrid}>
        <StatCard label="Piutang Kasbon" value={formatCurrencyShort(m.total_kasbon_outstanding ?? 0)} color="#EA580C" icon="account-clock" bg="#FFF7ED" />
        <StatCard label="Cicilan Masuk" value={formatCurrencyShort(m.total_kasbon_repayments ?? 0)} color="#10B981" icon="check-circle-outline" bg="#ECFDF5" />
        <StatCard label="Arus Kas Riil" value={formatCurrencyShort(m.realized_cash_flow ?? 0)} color="#2563EB" icon="cash-multiple" bg="#EFF6FF" />
      </View>

      <SectionTitle title="Analisis Keuangan & Piutang" />
      <InsightList items={aiData.finance?.insights ?? []} />

      <SectionTitle title="Saran Kesehatan Kas & Kredit" />
      <InsightList items={aiData.finance?.recommendations ?? []} isRecommendation />
    </>
  );
}

function TabSupplier({ aiData }: { aiData: any }) {
  const m = aiData.supplier?.metrics || {};
  const topSuppliers: any[] = m.top_suppliers ?? [];
  const maxSpent = Math.max(...topSuppliers.map((s: any) => s.spent ?? 0), 1);

  return (
    <>
      <View style={styles.statsGrid}>
        <StatCard label="Total Vendor" value={`${m.total_suppliers ?? 0}`} color="#475569" icon="domain" />
        <StatCard label="Total Belanja PO" value={formatCurrencyShort(m.total_po_spent ?? 0)} color="#2563EB" icon="cash-multiple" bg="#EFF6FF" />
        <StatCard label="Jumlah PO" value={`${m.total_po_count ?? 0}`} color="#0284C7" icon="file-document-outline" bg="#F0F9FF" />
        <StatCard label="PO Pending" value={`${m.pending_po_count ?? 0}`} color="#EF4444" icon="timer-sand" bg="#FEF2F2" />
      </View>

      <SectionTitle title="Analisis Aliran Pemasok" />
      <InsightList items={aiData.supplier?.insights ?? []} />

      <SectionTitle title="Saran Negosiasi PO" />
      <InsightList items={aiData.supplier?.recommendations ?? []} isRecommendation />

      <SectionTitle title="Pembelian per Vendor" />
      <View style={styles.metricCard}>
        {topSuppliers.length === 0 ? (
          <Text style={styles.centerText}>Belum ada transaksi PO.</Text>
        ) : topSuppliers.map((item: any, idx: number) => {
          const pct = maxSpent > 0 ? item.spent / maxSpent : 0;
          return (
            <View key={idx}>
              <View style={styles.itemRow}>
                <View style={[styles.rankBadge, { backgroundColor: '#F1F5F9' }]}>
                  <Text style={[styles.rankText, { color: '#475569' }]}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                  <View style={styles.progressRow}>
                    <View style={[styles.progressBar, { width: `${Math.max(5, pct * 100)}%`, backgroundColor: '#2563EB' }]} />
                  </View>
                  <Text style={styles.itemSku}>{item.count} Purchase Order</Text>
                </View>
                <Text style={[styles.itemQty, { color: '#EF4444' }]}>{formatCurrencyShort(item.spent ?? 0)}</Text>
              </View>
              {idx < topSuppliers.length - 1 && <Divider style={styles.metricDivider} />}
            </View>
          );
        })}
      </View>
    </>
  );
}

/* ────────────────────────────────────────────────────────────
   Section Title Helper
──────────────────────────────────────────────────────────── */
function SectionTitle({ title }: { title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.sectionTitleAccent} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

/* ────────────────────────────────────────────────────────────
   STYLES
──────────────────────────────────────────────────────────── */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28) },
  header: {
    height: 56,
    backgroundColor: CARD_BG,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F5EAE4' },
  headerIconBtn: { padding: 6 },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: BRAND },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: CARD_BG,
    borderBottomWidth: 1,
    borderBottomColor: '#F5EAE4',
    gap: 8 },
  branchSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BRAND_LIGHT,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCDAD0',
    gap: 4 },
  branchSelectText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: BRAND },
  periodTabs: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 2 },
  periodTab: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 6 },
  periodTabActive: {
    backgroundColor: BRAND },
  periodTabText: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  periodTabTextActive: { color: '#FFFFFF', fontWeight: '900' },
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F1F5F9' },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4 },
  tabBtn: {
    flexDirection: 'row',
    height: 34,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14 },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2 },
  tabBtnText: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  tabBtnTextActive: { color: BRAND, fontWeight: '900' },
  contentScroll: { flex: 1 },
  // Section title
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 10,
    gap: 8 },
  sectionTitleAccent: {
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: BRAND },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
    letterSpacing: 0.3,
    textTransform: 'uppercase' },
  // Exec Summary
  execCard: {
    backgroundColor: '#7C2D0A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16 },
  execHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8 },
  execLabel: { fontSize: 10, fontWeight: '900', color: '#FCA5A5', letterSpacing: 1.5 },
  execText: { fontSize: 13, lineHeight: 21, color: '#FEF0ED', textAlign: 'justify' },
  // Stats grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 4 },
  statsCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: CARD_BG,
    borderRadius: 12,
    padding: 14,
    
    borderWidth: 1,
    borderColor: '#F1F5F9' },
  statsLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', marginBottom: 3, marginTop: 2 },
  statsValue: { fontSize: 16, fontWeight: '900', color: '#1E293B' },
  // Chart card
  chartCard: {
    backgroundColor: CARD_BG,
    borderRadius: 12,
    padding: 14,
    marginBottom: 4,
    
    borderWidth: 1,
    borderColor: '#F1F5F9' },
  // Metric card
  metricCard: {
    backgroundColor: CARD_BG,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 4,
    marginBottom: 4,
    
    borderWidth: 1,
    borderColor: '#F1F5F9' },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10 },
  metricRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metricName: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  metricVal: { fontSize: 12, fontWeight: '800', color: '#1E293B' },
  metricDivider: { backgroundColor: '#F8FAFC' },
  // Narrative items
  narrativeItem: {
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 3,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginBottom: 8 },
  narrativeText: { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  emptyNarrative: {
    backgroundColor: '#F4F4F5',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 12 },
  emptyText: { fontSize: 12, color: '#71717A', fontWeight: '600', marginTop: 8 },
  // Item rows in cards
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10 },
  rankBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BRAND_LIGHT },
  rankText: { fontSize: 11, fontWeight: '900', color: BRAND },
  itemName: { flex: 1, fontSize: 13, fontWeight: '700', color: '#1E293B' },
  itemQty: { fontSize: 12, fontWeight: '800', color: '#64748B' },
  itemSku: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  progressRow: {
    height: 4,
    backgroundColor: '#F1F5F9',
    borderRadius: 2,
    marginTop: 4,
    marginBottom: 2,
    overflow: 'hidden' },
  progressBar: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: BRAND },
  // AOV card
  aovCard: {
    backgroundColor: CARD_BG,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 4,
    borderWidth: 1.5,
    borderColor: '#FCDAD0' },
  aovLabel: { fontSize: 10, fontWeight: '800', color: BRAND, letterSpacing: 0.5, marginBottom: 4, textAlign: 'center' },
  aovValue: { fontSize: 24, fontWeight: '900' },
  aovSub: { fontSize: 11, color: '#94A3B8', marginTop: 4, fontWeight: '600' },
  // Alert banners
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10 },
  // Contribution bar
  contribCard: {
    backgroundColor: CARD_BG,
    borderRadius: 12,
    padding: 14,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#F1F5F9' },
  contribLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginBottom: 8 },
  contribBarBg: {
    height: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6 },
  contribBarFill: {
    height: '100%',
    borderRadius: 4 },
  contribPct: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  // Safe row
  safeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14 },
  // Center & generic
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32 },
  centerText: { textAlign: 'center', paddingVertical: 12, color: '#64748B', fontSize: 12 },
  retryBtn: { backgroundColor: BRAND, borderRadius: 10, paddingHorizontal: 24, paddingVertical: 10, marginTop: 12 },
  retryBtnText: { color: '#FFF', fontWeight: '800', fontSize: 13 },
  // Dialog
  dialog: { backgroundColor: CARD_BG, borderRadius: 16 },
  dialogTitle: { fontSize: 16, fontWeight: '900', color: '#1E293B' },
  dialogContent: { paddingHorizontal: 0 },
  dialogOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9' },
  dialogOptionActive: { backgroundColor: BRAND_LIGHT },
  dialogOptionText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  dialogOptionTextActive: { color: BRAND, fontWeight: '800' } });
