import React, { useState, useEffect } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TouchableOpacity, Platform, StatusBar as RNStatusBar, ActivityIndicator, FlatList
} from 'react-native';
import {
  Text, Card, Title, Paragraph, Button, Divider, Portal, Dialog
} from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const PURPLE = '#7C3AED';
const DARK_PURPLE = '#4C1D95';
const BG = '#F9FAF9';

export default function AiAnalystScreen() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // Data State
  const [aiData, setAiData] = useState<any>(null);
  
  // Filters
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('month');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [branches, setBranches] = useState<any[]>([]);
  const [branchModalVisible, setBranchModalVisible] = useState(false);

  // Sub Tabs
  const [activeTab, setActiveTab] = useState<'overview' | 'sales' | 'inventory' | 'loyalty' | 'staff' | 'supplier'>('overview');

  useEffect(() => {
    fetchBranches();
    fetchAiReport();
  }, [period, selectedBranch]);

  const fetchBranches = async () => {
    try {
      const res = await api.get('/admin/branches/all');
      if (res.data) {
        setBranches(res.data);
      }
    } catch (e) {
      console.log('Failed fetching branches list for AI Analyst:', e);
    }
  };

  const fetchAiReport = async () => {
    setLoading(true);
    try {
      let startDate = '';
      let endDate = '';
      const today = new Date();
      
      if (period === 'today') {
        startDate = today.toISOString().split('T')[0];
        endDate = today.toISOString().split('T')[0];
      } else if (period === 'week') {
        const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
        startDate = lastWeek.toISOString().split('T')[0];
        endDate = today.toISOString().split('T')[0];
      } else if (period === 'month') {
        const lastMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        startDate = lastMonth.toISOString().split('T')[0];
        endDate = today.toISOString().split('T')[0];
      }

      const params: any = {
        start_date: startDate,
        end_date: endDate
      };

      if (selectedBranch !== 'all') {
        params.branch_id = selectedBranch;
      }

      const { data } = await api.get('/admin/reports/transactions/ai-analysis', { params });
      if (data?.status === 'success') {
        setAiData(data.data);
      }
    } catch (e) {
      console.log('Failed fetching AI Analyst report:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAiReport();
    setRefreshing(false);
  };

  const formatCurrency = (val: number) => {
    return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(val || 0);
  };

  // Helper renderer for insight list items
  const renderNarrativeList = (items: string[], isRecommendation = false) => {
    if (!items || items.length === 0) {
      return (
        <View style={styles.emptyNarrative}>
          <MaterialCommunityIcons name="information-outline" size={24} color="#A1A1AA" />
          <Text style={styles.emptyText}>Tidak ada temuan khusus untuk periode ini.</Text>
        </View>
      );
    }

    return items.map((item, idx) => (
      <View 
        key={idx} 
        style={[
          styles.narrativeItem, 
          { 
            backgroundColor: isRecommendation ? '#F0FDF4' : '#EFF6FF',
            borderLeftColor: isRecommendation ? '#10B981' : '#3B82F6'
          }
        ]}
      >
        <MaterialCommunityIcons 
          name={isRecommendation ? 'check-circle-outline' : 'lightbulb-on-outline'} 
          size={18} 
          color={isRecommendation ? '#10B981' : '#3B82F6'} 
          style={styles.narrativeIcon}
        />
        <Text style={[styles.narrativeText, { color: isRecommendation ? '#14532D' : '#1E3A8A' }]}>
          {item.replace(/\*\*/g, '')}
        </Text>
      </View>
    ));
  };

  const selectedBranchName = selectedBranch === 'all' 
    ? 'Semua Outlet' 
    : branches.find(b => b.id.toString() === selectedBranch)?.name || 'Outlet';

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* HEADER BAR */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/(tabs)')}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>InKasir AI Analyst</Text>
        <TouchableOpacity style={styles.refreshButton} onPress={fetchAiReport}>
          <MaterialCommunityIcons name="sync" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* FILTER PANEL */}
      <View style={styles.filterBar}>
        <TouchableOpacity style={styles.branchSelect} onPress={() => setBranchModalVisible(true)}>
          <MaterialCommunityIcons name="storefront-outline" size={16} color={PURPLE} />
          <Text style={styles.branchSelectText} numberOfLines={1}>{selectedBranchName}</Text>
          <MaterialCommunityIcons name="chevron-down" size={16} color={PURPLE} />
        </TouchableOpacity>

        <View style={styles.periodTabs}>
          <TouchableOpacity 
            style={[styles.periodTab, period === 'today' && styles.periodTabActive]} 
            onPress={() => setPeriod('today')}
          >
            <Text style={[styles.periodTabText, period === 'today' && styles.periodTabTextActive]}>Hari Ini</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.periodTab, period === 'week' && styles.periodTabActive]} 
            onPress={() => setPeriod('week')}
          >
            <Text style={[styles.periodTabText, period === 'week' && styles.periodTabTextActive]}>7 Hari</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.periodTab, period === 'month' && styles.periodTabActive]} 
            onPress={() => setPeriod('month')}
          >
            <Text style={[styles.periodTabText, period === 'month' && styles.periodTabTextActive]}>30 Hari</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* HORIZONTAL TAB MENU */}
      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScrollContent}>
          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'overview' && styles.tabButtonActive]}
            onPress={() => setActiveTab('overview')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="brain" size={16} color={activeTab === 'overview' ? PURPLE : '#8A7A71'} />
            <Text style={[styles.tabButtonText, activeTab === 'overview' && styles.tabButtonTextActive]}>Ringkasan</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'sales' && styles.tabButtonActive]}
            onPress={() => setActiveTab('sales')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="currency-usd" size={16} color={activeTab === 'sales' ? PURPLE : '#8A7A71'} />
            <Text style={[styles.tabButtonText, activeTab === 'sales' && styles.tabButtonTextActive]}>Penjualan</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'inventory' && styles.tabButtonActive]}
            onPress={() => setActiveTab('inventory')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="package-variant" size={16} color={activeTab === 'inventory' ? PURPLE : '#8A7A71'} />
            <Text style={[styles.tabButtonText, activeTab === 'inventory' && styles.tabButtonTextActive]}>Stok Rak</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'loyalty' && styles.tabButtonActive]}
            onPress={() => setActiveTab('loyalty')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="gift-outline" size={16} color={activeTab === 'loyalty' ? PURPLE : '#8A7A71'} />
            <Text style={[styles.tabButtonText, activeTab === 'loyalty' && styles.tabButtonTextActive]}>Pelanggan</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'staff' && styles.tabButtonActive]}
            onPress={() => setActiveTab('staff')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="account-group" size={16} color={activeTab === 'staff' ? PURPLE : '#8A7A71'} />
            <Text style={[styles.tabButtonText, activeTab === 'staff' && styles.tabButtonTextActive]}>Karyawan</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'supplier' && styles.tabButtonActive]}
            onPress={() => setActiveTab('supplier')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="truck-delivery" size={16} color={activeTab === 'supplier' ? PURPLE : '#8A7A71'} />
            <Text style={[styles.tabButtonText, activeTab === 'supplier' && styles.tabButtonTextActive]}>Pemasok PO</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* CONTENT ScrollView */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={PURPLE} />
          <Text style={styles.loadingText}>AI sedang menganalisis database lokal Anda...</Text>
        </View>
      ) : aiData ? (
        <ScrollView 
          style={styles.contentScroll}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[PURPLE]} />
          }
        >
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <View style={styles.tabContent}>
              <View style={styles.aiBannerCard}>
                <View style={styles.aiBannerHeader}>
                  <MaterialCommunityIcons name="lightning-bolt" size={18} color="#FFFFFF" />
                  <Text style={styles.aiBannerTitle}>EXECUTIVE SUMMARY</Text>
                </View>
                <Text style={styles.aiBannerDesc}>
                  {aiData.ai_executive_summary}
                </Text>
              </View>

              <Text style={styles.sectionTitle}>Performa Finansial Global</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Total Pendapatan</Text>
                  <Text style={[styles.statsValue, { color: '#2563EB' }]}>
                    {formatCurrency(aiData.sales.metrics.total_revenue)}
                  </Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Laba Bersih Estimasi</Text>
                  <Text style={[styles.statsValue, { color: '#10B981' }]}>
                    {formatCurrency(aiData.sales.metrics.total_profit)}
                  </Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Margin Laba</Text>
                  <Text style={[styles.statsValue, { color: '#F59E0B' }]}>
                    {aiData.sales.metrics.margin_percent.toFixed(1)}%
                  </Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Volume Penjualan</Text>
                  <Text style={[styles.statsValue, { color: '#7C3AED' }]}>
                    {aiData.sales.metrics.transaction_count} Trx
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Waktu & Transaksi Terpadat</Text>
              <Card style={styles.metricCard}>
                <Card.Content>
                  <View style={styles.metricRow}>
                    <Text style={styles.metricName}>Hari Paling Rame</Text>
                    <Text style={styles.metricVal}>{aiData.sales.metrics.peak_day}</Text>
                  </View>
                  <Divider style={styles.metricDivider} />
                  <View style={styles.metricRow}>
                    <Text style={styles.metricName}>Jam Paling Padat</Text>
                    <Text style={styles.metricVal}>{aiData.sales.metrics.peak_hour}</Text>
                  </View>
                  <Divider style={styles.metricDivider} />
                  <View style={styles.metricRow}>
                    <Text style={styles.metricName}>Kanal Pembayaran</Text>
                    <Text style={styles.metricVal}>{aiData.sales.metrics.preferred_payment}</Text>
                  </View>
                </Card.Content>
              </Card>
            </View>
          )}

          {/* TAB 2: SALES */}
          {activeTab === 'sales' && (
            <View style={styles.tabContent}>
              <View style={styles.aovCard}>
                <Text style={styles.aovLabel}>Belanja Rata-Rata Pelanggan (AOV)</Text>
                <Text style={styles.aovValue}>{formatCurrency(aiData.sales.metrics.average_order_value)}</Text>
              </View>

              <Text style={styles.sectionTitle}>Temuan Tren Penjualan</Text>
              {renderNarrativeList(aiData.sales.insights)}

              <Text style={styles.sectionTitle}>Rekomendasi Menaikkan Omset</Text>
              {renderNarrativeList(aiData.sales.recommendations, true)}

              <Text style={styles.sectionTitle}>Top 5 Produk Terlaris</Text>
              <Card style={styles.metricCard}>
                <Card.Content style={{ paddingVertical: 8 }}>
                  {aiData.sales.metrics.bestsellers.map((item: any, idx: number) => (
                    <View key={idx}>
                      <View style={styles.itemRow}>
                        <View style={styles.itemIndexContainer}>
                          <Text style={styles.itemIndex}>{idx + 1}</Text>
                        </View>
                        <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                        <Text style={styles.itemQty}>{item.qty} Pcs</Text>
                      </View>
                      {idx < aiData.sales.metrics.bestsellers.length - 1 && <Divider style={styles.metricDivider} />}
                    </View>
                  ))}
                  {aiData.sales.metrics.bestsellers.length === 0 && (
                    <Text style={styles.centerText}>Belum ada produk terjual.</Text>
                  )}
                </Card.Content>
              </Card>
            </View>
          )}

          {/* TAB 3: INVENTORY */}
          {activeTab === 'inventory' && (
            <View style={styles.tabContent}>
              <View style={styles.statsGrid}>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Total Produk</Text>
                  <Text style={styles.statsValue}>{aiData.inventory.metrics.total_products}</Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Stok Menipis</Text>
                  <Text style={[styles.statsValue, { color: '#EF4444' }]}>{aiData.inventory.metrics.low_stock_count}</Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Stok Habis (0)</Text>
                  <Text style={[styles.statsValue, { color: '#DC2626' }]}>{aiData.inventory.metrics.out_of_stock_count}</Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Analisis Rak & Gudang</Text>
              {renderNarrativeList(aiData.inventory.insights)}

              <Text style={styles.sectionTitle}>Rekomendasi Restok Barang</Text>
              {renderNarrativeList(aiData.inventory.recommendations, true)}

              <Text style={styles.sectionTitle}>Daftar Stok Kritis (Urgent)</Text>
              <Card style={styles.metricCard}>
                <Card.Content style={{ paddingVertical: 8 }}>
                  {aiData.inventory.metrics.low_stock_items.map((item: any, idx: number) => (
                    <View key={idx}>
                      <View style={styles.itemRow}>
                        <View style={[styles.itemIndexContainer, { backgroundColor: '#FEE2E2' }]}>
                          <Text style={[styles.itemIndex, { color: '#EF4444' }]}>!</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                          <Text style={styles.itemSku}>SKU: {item.sku}</Text>
                        </View>
                        <Text style={styles.itemStockText}>
                          Sisa <Text style={{ color: '#EF4444', fontWeight: 'bold' }}>{item.qty}</Text> / Min {item.min_stock}
                        </Text>
                      </View>
                      {idx < aiData.inventory.metrics.low_stock_items.length - 1 && <Divider style={styles.metricDivider} />}
                    </View>
                  ))}
                  {aiData.inventory.metrics.low_stock_items.length === 0 && (
                    <Text style={styles.centerText}>Semua stok produk aman.</Text>
                  )}
                </Card.Content>
              </Card>
            </View>
          )}

          {/* TAB 4: LOYALTY */}
          {activeTab === 'loyalty' && (
            <View style={styles.tabContent}>
              <View style={styles.statsGrid}>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Total Member</Text>
                  <Text style={styles.statsValue}>{aiData.loyalty.metrics.total_members} Orang</Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Kontribusi Member</Text>
                  <Text style={[styles.statsValue, { color: '#13C2C2' }]}>
                    {aiData.loyalty.metrics.member_revenue_percent.toFixed(1)}%
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Analisis Loyalitas Pelanggan</Text>
              {renderNarrativeList(aiData.loyalty.insights)}

              <Text style={styles.sectionTitle}>Rekomendasi Retensi Member</Text>
              {renderNarrativeList(aiData.loyalty.recommendations, true)}

              <Text style={styles.sectionTitle}>Top 5 Loyalist Teraktif</Text>
              <Card style={styles.metricCard}>
                <Card.Content style={{ paddingVertical: 8 }}>
                  {aiData.loyalty.metrics.top_members.map((item: any, idx: number) => (
                    <View key={idx}>
                      <View style={styles.itemRow}>
                        <View style={[styles.itemIndexContainer, { backgroundColor: '#F3E8FF' }]}>
                          <Text style={[styles.itemIndex, { color: '#7C3AED' }]}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                          <Text style={styles.itemSku}>{item.phone}</Text>
                        </View>
                        <Text style={[styles.itemQty, { color: '#10B981' }]}>{formatCurrency(item.total_spent)}</Text>
                      </View>
                      {idx < aiData.loyalty.metrics.top_members.length - 1 && <Divider style={styles.metricDivider} />}
                    </View>
                  ))}
                  {aiData.loyalty.metrics.top_members.length === 0 && (
                    <Text style={styles.centerText}>Belum ada data member aktif.</Text>
                  )}
                </Card.Content>
              </Card>
            </View>
          )}

          {/* TAB 5: STAFF */}
          {activeTab === 'staff' && (
            <View style={styles.tabContent}>
              <View style={styles.statsGrid}>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Total Karyawan</Text>
                  <Text style={styles.statsValue}>{aiData.staff.metrics.total_employees}</Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Keterlambatan</Text>
                  <Text style={[styles.statsValue, { color: '#F59E0B' }]}>
                    {aiData.staff.metrics.attendance_summary.late} Kali
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Analisis Produktivitas Karyawan</Text>
              {renderNarrativeList(aiData.staff.insights)}

              <Text style={styles.sectionTitle}>Rekomendasi Manajemen Staf</Text>
              {renderNarrativeList(aiData.staff.recommendations, true)}

              <Text style={styles.sectionTitle}>Penjualan per Kasir</Text>
              <Card style={styles.metricCard}>
                <Card.Content style={{ paddingVertical: 8 }}>
                  {aiData.staff.metrics.active_cashiers.map((item: any, idx: number) => (
                    <View key={idx}>
                      <View style={styles.itemRow}>
                        <View style={[styles.itemIndexContainer, { backgroundColor: '#FEF3C7' }]}>
                          <Text style={[styles.itemIndex, { color: '#D97706' }]}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                          <Text style={styles.itemSku}>{item.tx_count} Transaksi</Text>
                        </View>
                        <Text style={styles.itemQty}>{formatCurrency(item.revenue)}</Text>
                      </View>
                      {idx < aiData.staff.metrics.active_cashiers.length - 1 && <Divider style={styles.metricDivider} />}
                    </View>
                  ))}
                  {aiData.staff.metrics.active_cashiers.length === 0 && (
                    <Text style={styles.centerText}>Belum ada data penjualan kasir.</Text>
                  )}
                </Card.Content>
              </Card>
            </View>
          )}

          {/* TAB 6: SUPPLIER */}
          {activeTab === 'supplier' && (
            <View style={styles.tabContent}>
              <View style={styles.statsGrid}>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Total Vendor</Text>
                  <Text style={styles.statsValue}>{aiData.supplier.metrics.total_suppliers}</Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>Belanja PO</Text>
                  <Text style={[styles.statsValue, { color: '#2563EB', fontSize: 13 }]}>
                    {formatCurrency(aiData.supplier.metrics.total_po_spent)}
                  </Text>
                </View>
                <View style={styles.statsCard}>
                  <Text style={styles.statsLabel}>PO Pending</Text>
                  <Text style={[styles.statsValue, { color: '#EF4444' }]}>
                    {aiData.supplier.metrics.pending_po_count} PO
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Analisis Aliran Pemasok</Text>
              {renderNarrativeList(aiData.supplier.insights)}

              <Text style={styles.sectionTitle}>Saran Negosiasi PO</Text>
              {renderNarrativeList(aiData.supplier.recommendations, true)}

              <Text style={styles.sectionTitle}>Pembelian per Vendor</Text>
              <Card style={styles.metricCard}>
                <Card.Content style={{ paddingVertical: 8 }}>
                  {aiData.supplier.metrics.top_suppliers.map((item: any, idx: number) => (
                    <View key={idx}>
                      <View style={styles.itemRow}>
                        <View style={[styles.itemIndexContainer, { backgroundColor: '#F1F5F9' }]}>
                          <Text style={[styles.itemIndex, { color: '#475569' }]}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                          <Text style={styles.itemSku}>{item.count} Purchase Order</Text>
                        </View>
                        <Text style={[styles.itemQty, { color: '#EF4444' }]}>{formatCurrency(item.spent)}</Text>
                      </View>
                      {idx < aiData.supplier.metrics.top_suppliers.length - 1 && <Divider style={styles.metricDivider} />}
                    </View>
                  ))}
                  {aiData.supplier.metrics.top_suppliers.length === 0 && (
                    <Text style={styles.centerText}>Belum ada transaksi PO.</Text>
                  )}
                </Card.Content>
              </Card>
            </View>
          )}

          {/* BOTTOM MARGIN */}
          <View style={{ height: 40 }} />
        </ScrollView>
      ) : (
        <View style={styles.centerContainer}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color="#A1A1AA" />
          <Text style={styles.emptyText}>Gagal memuat analisis AI.</Text>
          <Button mode="contained" onPress={fetchAiReport} style={{ marginTop: 12, backgroundColor: PURPLE }}>
            Coba Lagi
          </Button>
        </View>
      )}

      {/* BRANCH MODAL SELECTOR */}
      <Portal>
        <Dialog visible={branchModalVisible} onDismiss={() => setBranchModalVisible(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Pilih Cabang / Outlet</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <ScrollView style={{ maxHeight: 300 }}>
              <TouchableOpacity 
                style={[styles.dialogOption, selectedBranch === 'all' && styles.dialogOptionActive]}
                onPress={() => {
                  setSelectedBranch('all');
                  setBranchModalVisible(false);
                }}
              >
                <Text style={[styles.dialogOptionText, selectedBranch === 'all' && styles.dialogOptionTextActive]}>
                  Semua Outlet
                </Text>
                {selectedBranch === 'all' && <MaterialCommunityIcons name="check" size={20} color={PURPLE} />}
              </TouchableOpacity>
              
              {branches.map(b => (
                <TouchableOpacity 
                  key={b.id}
                  style={[styles.dialogOption, selectedBranch === b.id.toString() && styles.dialogOptionActive]}
                  onPress={() => {
                    setSelectedBranch(b.id.toString());
                    setBranchModalVisible(false);
                  }}
                >
                  <Text style={[styles.dialogOptionText, selectedBranch === b.id.toString() && styles.dialogOptionTextActive]}>
                    {b.name}
                  </Text>
                  {selectedBranch === b.id.toString() && <MaterialCommunityIcons name="check" size={20} color={PURPLE} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setBranchModalVisible(false)} textColor={PURPLE}>Batal</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
  },
  header: {
    height: 56,
    backgroundColor: PURPLE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3.84,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  refreshButton: {
    padding: 4,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F4EAE1',
    gap: 8,
  },
  branchSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    justifyContent: 'space-between',
  },
  branchSelectText: {
    fontSize: 12,
    fontWeight: '700',
    color: PURPLE,
    flex: 1,
    marginHorizontal: 4,
  },
  periodTabs: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 2,
  },
  periodTab: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  periodTabActive: {
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1.41,
  },
  periodTabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  periodTabTextActive: {
    color: PURPLE,
    fontWeight: '800',
  },
  tabContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
  },
  tabScrollContent: {
    flexDirection: 'row',
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: '#F5EAE4',
  },
  tabButton: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  tabButtonActive: {
    backgroundColor: '#F5F3FF', // Soft purple background for active tab
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A7A71',
  },
  tabButtonTextActive: {
    color: PURPLE,
    fontWeight: '800',
  },
  contentScroll: {
    flex: 1,
  },
  tabContent: {
    padding: 16,
  },
  aiBannerCard: {
    backgroundColor: DARK_PURPLE,
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    elevation: 3,
    shadowColor: PURPLE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  aiBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  aiBannerTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#F472B6',
    letterSpacing: 1,
  },
  aiBannerDesc: {
    fontSize: 13,
    lineHeight: 22,
    color: '#F3E8FF',
    textAlign: 'justify',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1E293B',
    marginBottom: 12,
    marginTop: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  statsCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
  },
  statsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  statsValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1E293B',
  },
  metricCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 20,
    elevation: 2,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    alignItems: 'center',
  },
  metricName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  metricVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  metricDivider: {
    backgroundColor: '#F1F5F9',
  },
  aovCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  aovLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3B82F6',
    marginBottom: 4,
  },
  aovValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1E3A8A',
  },
  narrativeItem: {
    padding: 14,
    borderRadius: 10,
    borderLeftWidth: 4,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  narrativeIcon: {
    marginTop: 2,
  },
  narrativeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  emptyNarrative: {
    backgroundColor: '#F4F4F5',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 12,
    color: '#71717A',
    fontWeight: '600',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  itemIndexContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIndex: {
    fontSize: 11,
    fontWeight: '800',
    color: PURPLE,
  },
  itemName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  itemQty: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
  },
  itemSku: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  itemStockText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  centerText: {
    textAlign: 'center',
    paddingVertical: 12,
    color: '#64748B',
    fontSize: 12,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1E293B',
  },
  dialogContent: {
    paddingHorizontal: 0,
  },
  dialogOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dialogOptionActive: {
    backgroundColor: '#F5F3FF',
  },
  dialogOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  dialogOptionTextActive: {
    color: PURPLE,
    fontWeight: '800',
  },
});
