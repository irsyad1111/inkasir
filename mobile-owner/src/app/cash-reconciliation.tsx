import { showAlert } from '../utils/showAlert';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, Platform, StatusBar as RNStatusBar, LayoutAnimation, UIManager, Animated } from 'react-native';
import { Text, ActivityIndicator, Divider } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import api from '../services/api';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatRp = (v: number | string) => {
  const num = Math.round(Number(v || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

const formatDate = (s: string) => {
  if (!s) return '-';
  const d = new Date(s);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const METHOD_LABELS: Record<string, string> = {
  cash: 'Tunai', card: 'Kartu', qris: 'QRIS',
  transfer: 'Transfer', member_point: 'Poin Member', voucher: 'Voucher', ppob: 'PPOB' };

const METHOD_COLORS: Record<string, string> = {
  cash: '#22c55e', card: '#3b82f6', qris: '#8b5cf6',
  transfer: '#06b6d4', member_point: '#f59e0b', voucher: '#ec4899', ppob: '#64748b' };

export default function CashReconciliationScreen() {
  const [sessions, setSessions]       = useState<any[]>([]);
  const [loading, setLoading]         = useState(false);

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);
  const [refreshing, setRefreshing]   = useState(false);
  const [dailySummary, setDailySummary] = useState<any>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [expanded, setExpanded]       = useState<number | null>(null);
  const [detail, setDetail]           = useState<Record<number, any>>({});
  const [detailLoading, setDetailLoading] = useState<number | null>(null);
  const [activeTab, setActiveTab]     = useState<'sessions' | 'daily'>('daily');

  const [tabProgress] = useState(new Animated.Value(activeTab === 'daily' ? 0 : 1));

  useEffect(() => {
    Animated.timing(tabProgress, {
      toValue: activeTab === 'daily' ? 0 : 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [activeTab]);

  const leftPos = tabProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['1%', '50%'],
  });

  // ─── Fetch daily summary ─────────────────────────────────────────────────
  const fetchDailySummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data } = await api.get('/admin/cash-reconciliation/daily-summary', { params: { date: today } });
      setDailySummary(data);
    } catch {
      setDailySummary(null);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  // ─── Fetch sessions list ─────────────────────────────────────────────────
  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/cash-reconciliation', { params: { per_page: 30 } });
      setSessions(data.data || []);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAll = useCallback(async () => {
    await Promise.all([fetchDailySummary(), fetchSessions()]);
  }, [fetchDailySummary, fetchSessions]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };

  // ─── Fetch session detail ────────────────────────────────────────────────
  const toggleDetail = async (id: number) => {
    if (expanded === id) { setExpanded(null); return; }
    setExpanded(id);
    if (detail[id]) return;
    setDetailLoading(id);
    try {
      const { data } = await api.get(`/admin/cash-reconciliation/${id}`);
      setDetail(prev => ({ ...prev, [id]: data }));
    } catch {
      showAlert('Error', 'Gagal memuat detail sesi.');
    } finally {
      setDetailLoading(null);
    }
  };

  // ─── Difference label ────────────────────────────────────────────────────
  const DiffBadge = ({ diff, closed }: { diff: number | null; closed: boolean }) => {
    if (!closed) return (
      <View style={[s.badge, { backgroundColor: '#FEF3C7' }]}>
        <Text style={[s.badgeText, { color: '#D97706' }]}>BUKA</Text>
      </View>
    );
    if (diff === 0 || diff === null) return (
      <View style={[s.badge, { backgroundColor: '#ECFDF5' }]}>
        <Text style={[s.badgeText, { color: '#10B981' }]}>BALANCE</Text>
      </View>
    );
    const over = diff > 0;
    return (
      <View style={[s.badge, { backgroundColor: over ? '#EFF6FF' : '#FEF2F2' }]}>
        <MaterialCommunityIcons name={over ? 'arrow-up' : 'arrow-down'} size={11} color={over ? '#3B82F6' : '#EF4444'} />
        <Text style={[s.badgeText, { color: over ? '#3B82F6' : '#EF4444' }]}>
          {over ? 'LEBIH' : 'KURANG'} {formatRp(Math.abs(diff))}
        </Text>
      </View>
    );
  };

  return (
    <View style={s.container}>
      <StatusBar style="dark" />
      {Platform.OS === 'android' && <View style={{ height: RNStatusBar.currentHeight ?? 0 }} />}

      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Rekap Kas Harian (EOD)</Text>
        <TouchableOpacity onPress={onRefresh} style={s.backBtn}>
          <MaterialCommunityIcons name="refresh" size={22} color={BRAND} />
        </TouchableOpacity>
      </View>

      {/* Tab Switch */}
      <View style={s.tabBar}>
        <View style={s.tabBarInner}>
          <Animated.View style={[
            s.tabBtnActive,
            {
              position: 'absolute',
              top: 3,
              bottom: 3,
              width: '49%',
              left: leftPos
            }
          ]} />
          {[
            { key: 'daily',    label: 'Rekap Harian',  icon: 'calendar-today' },
            { key: 'sessions', label: 'Riwayat Sesi',  icon: 'history' },
          ].map(t => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={s.tabBtn}
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setActiveTab(t.key as any);
                }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name={t.icon as any} size={15} color={active ? BRAND : '#8A7A71'} />
                <Text style={[s.tabBtnText, active && s.tabBtnTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >

        {/* ─── TAB: REKAP HARIAN ─── */}
        {activeTab === 'daily' && (
          <>
            <Text style={s.sectionLabel}>Hari Ini — {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Text>

            {summaryLoading ? (
              <View style={s.centered}><ActivityIndicator color={BRAND} /></View>
            ) : !dailySummary?.branches?.length ? (
              <View style={s.emptyCard}>
                <MaterialCommunityIcons name="bank-outline" size={42} color="#CBD5E1" />
                <Text style={s.emptyText}>Tidak ada data sesi kasir hari ini.</Text>
              </View>
            ) : (
              dailySummary.branches.map((b: any) => (
                <View key={b.branch.id} style={s.branchCard}>
                  {/* Branch header */}
                  <View style={s.branchHeader}>
                    <View style={s.branchIconWrap}>
                      <MaterialCommunityIcons name="store-outline" size={20} color={BRAND} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.branchName}>{b.branch.name}</Text>
                      <Text style={s.branchSub}>{b.transaction_count} transaksi hari ini</Text>
                    </View>
                    <View style={[s.badge, b.has_open_session
                      ? { backgroundColor: '#FEF3C7' }
                      : { backgroundColor: '#ECFDF5' }
                    ]}>
                      <Text style={[s.badgeText, { color: b.has_open_session ? '#D97706' : '#10B981' }]}>
                        {b.has_open_session ? 'BUKA' : 'TUTUP'}
                      </Text>
                    </View>
                  </View>

                  <Divider style={{ backgroundColor: '#F4EAE1', marginVertical: 10 }} />

                  {/* Stats grid */}
                  <View style={s.statsGrid}>
                    <StatBox label="Total Penjualan" value={formatRp(b.total_sales)} color="#1e293b" />
                    <StatBox label="Tunai Masuk" value={formatRp(b.total_cash)} color="#22c55e" />
                    <StatBox label="Non-Tunai" value={formatRp(b.total_non_cash)} color="#3b82f6" />
                    <StatBox
                      label="Selisih Akhir"
                      value={b.total_difference === 0 ? 'BALANCE' :
                        (b.total_difference > 0 ? 'Lebih' : 'Kurang') + ' ' + formatRp(Math.abs(b.total_difference))}
                      color={b.total_difference === 0 ? '#22c55e' : b.total_difference > 0 ? '#3b82f6' : '#ef4444'}
                    />
                  </View>

                  {/* Per-session summary */}
                  {b.sessions?.length > 0 && (
                    <View style={s.sessionsMini}>
                      <Text style={s.sessionsMiniTitle}>Sesi Kasir</Text>
                      {b.sessions.map((sess: any) => (
                        <View key={sess.id} style={s.sessionMiniRow}>
                          <MaterialCommunityIcons name="account-outline" size={13} color="#8A7A71" />
                          <Text style={s.sessionMiniName}>{sess.user?.name ?? '-'}</Text>
                          <Text style={s.sessionMiniTime}>{formatDate(sess.opened_at)}</Text>
                          <View style={[s.badge, sess.status === 'open'
                            ? { backgroundColor: '#FEF3C7' } : { backgroundColor: '#ECFDF5' }
                          ]}>
                            <Text style={[s.badgeText, { color: sess.status === 'open' ? '#D97706' : '#10B981', fontSize: 9 }]}>
                              {sess.status === 'open' ? 'BUKA' : 'TUTUP'}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </>
        )}

        {/* ─── TAB: RIWAYAT SESI ─── */}
        {activeTab === 'sessions' && (
          <>
            <Text style={s.sectionLabel}>Semua Sesi Kasir</Text>

            {loading ? (
              <View style={s.centered}><ActivityIndicator color={BRAND} /></View>
            ) : sessions.length === 0 ? (
              <View style={s.emptyCard}>
                <MaterialCommunityIcons name="cash-register" size={42} color="#CBD5E1" />
                <Text style={s.emptyText}>Belum ada sesi kasir tercatat.</Text>
              </View>
            ) : (
              sessions.map((sess) => {
                const isOpen = sess.status === 'open';
                const diff = parseFloat(sess.difference ?? 0);
                const isExpanded = expanded === sess.id;
                const sessDetail = detail[sess.id];
                const loadingThis = detailLoading === sess.id;

                return (
                  <View key={sess.id} style={s.sessCard}>
                    {/* Session row */}
                    <TouchableOpacity
                      style={s.sessRow}
                      onPress={() => toggleDetail(sess.id)}
                      activeOpacity={0.75}
                    >
                      <View style={[s.sessIconWrap, { backgroundColor: isOpen ? '#FEF3C7' : '#F0FDF4' }]}>
                        <MaterialCommunityIcons
                          name={isOpen ? 'lock-open-variant-outline' : 'lock-outline'}
                          size={20}
                          color={isOpen ? '#D97706' : '#22c55e'}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={s.sessName}>{sess.branch?.name ?? '-'}</Text>
                        <Text style={s.sessSub}>Kasir: {sess.user?.name ?? '-'}</Text>
                        <Text style={s.sessSub}>{formatDate(sess.opened_at)}</Text>
                      </View>

                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <DiffBadge diff={isOpen ? null : diff} closed={!isOpen} />
                        <Text style={{ fontSize: 10, color: '#94A3B8', marginTop: 2 }}>
                          {isExpanded ? '▲ Tutup' : '▼ Detail'}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* Expanded detail */}
                    {isExpanded && (
                      <View style={s.detailBox}>
                        <Divider style={{ backgroundColor: '#F4EAE1', marginBottom: 12 }} />

                        {loadingThis ? (
                          <ActivityIndicator color={BRAND} size="small" style={{ marginVertical: 12 }} />
                        ) : sessDetail ? (
                          <>
                            {/* Cash flow */}
                            <Text style={s.detailSection}>Perhitungan Saldo Kas</Text>
                            <CashRow label="Modal Awal" value={sessDetail.summary.opening_cash} color="#475569" />
                            <CashRow label="+ Total Tunai Masuk" value={sessDetail.summary.total_cash} color="#22c55e" />
                            <CashRow label="− Total Kas Keluar" value={sessDetail.summary.total_cash_out} color="#ef4444" />
                            <View style={s.cashDivider} />
                            <CashRow label="Ekspektasi Sistem" value={sessDetail.summary.expected_cash} color="#1e293b" bold />

                            {!isOpen && sessDetail.summary.actual_cash !== null && (
                              <>
                                <CashRow label="Uang Fisik Aktual" value={sessDetail.summary.actual_cash} color="#4f46e5" bold />
                                <View style={[s.diffBox, {
                                  backgroundColor: diff === 0 ? '#F0FDF4' : diff > 0 ? '#EFF6FF' : '#FEF2F2',
                                  borderColor: diff === 0 ? '#86EFAC' : diff > 0 ? '#93C5FD' : '#FCA5A5' }]}>
                                  <Text style={s.diffLabel}>Selisih Akhir</Text>
                                  <Text style={[s.diffValue, { color: diff === 0 ? '#22c55e' : diff > 0 ? '#3b82f6' : '#ef4444' }]}>
                                    {diff === 0 ? 'BALANCE' : (diff > 0 ? 'Lebih' : 'Kurang') + ' ' + formatRp(Math.abs(diff))}
                                  </Text>
                                </View>
                              </>
                            )}

                            {/* Transactions summary */}
                            <View style={s.miniStatRow}>
                              <MiniStat label="Transaksi" value={String(sessDetail.summary.transaction_count)} color="#4f46e5" />
                              <MiniStat label="Total Penjualan" value={formatRp(sessDetail.summary.total_sales)} color="#0f172a" />
                              <MiniStat label="Diskon" value={formatRp(sessDetail.summary.total_discount)} color="#ef4444" />
                            </View>

                            {/* Payment breakdown */}
                            {sessDetail.payment_breakdown?.length > 0 && (
                              <>
                                <Text style={[s.detailSection, { marginTop: 14 }]}>Breakdown Pembayaran</Text>
                                {sessDetail.payment_breakdown.map((p: any) => (
                                  <View key={p.method} style={s.breakdownRow}>
                                    <View style={[s.methodDot, { backgroundColor: METHOD_COLORS[p.method] ?? '#64748b' }]} />
                                    <Text style={s.methodLabel}>
                                      {METHOD_LABELS[p.method] ?? p.method}
                                    </Text>
                                    <Text style={s.methodCount}>{p.count}×</Text>
                                    <Text style={[s.methodAmount, { color: METHOD_COLORS[p.method] ?? '#64748b' }]}>
                                      {formatRp(p.total)}
                                    </Text>
                                  </View>
                                ))}
                              </>
                            )}

                            {sess.closing_notes ? (
                              <View style={s.notesBox}>
                                <MaterialCommunityIcons name="note-text-outline" size={14} color="#64748b" />
                                <Text style={s.notesText}>Catatan: {sess.closing_notes}</Text>
                              </View>
                            ) : null}
                          </>
                        ) : (
                          <Text style={{ color: '#94A3B8', fontSize: 12, textAlign: 'center' }}>Gagal memuat detail.</Text>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ── Small helper components ──────────────────────────────────────────────────

function StatBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={s.statBox}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function CashRow({ label, value, color, bold = false }: { label: string; value: number; color: string; bold?: boolean }) {
  return (
    <View style={s.cashRow}>
      <Text style={[s.cashLabel, bold && { fontWeight: '800', color: '#0f172a' }]}>{label}</Text>
      <Text style={[s.cashValue, { color }, bold && { fontWeight: '800', fontSize: 13 }]}>{formatRp(value)}</Text>
    </View>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={s.miniStat}>
      <Text style={s.miniStatLabel}>{label}</Text>
      <Text style={[s.miniStatValue, { color }]}>{value}</Text>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: BG },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F4EAE1' },
  headerTitle:  { fontSize: 17, fontWeight: '900', color: BRAND, flex: 1, textAlign: 'center' },
  backBtn:      { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },

  tabBar:       { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1.2, borderBottomColor: '#F1F5F9' },
  tabBarInner:  { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 3, borderWidth: 1, borderColor: '#E2E8F0' },
  tabBtn:       { flex: 1, flexDirection: 'row', height: 34, borderRadius: 9, justifyContent: 'center', alignItems: 'center', gap: 6 },
  tabBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },
  tabBtnText:   { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  tabBtnTextActive: { color: BRAND, fontWeight: '800' },

  sectionLabel: { fontSize: 12, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12, marginTop: 4 },
  centered:     { alignItems: 'center', paddingVertical: 32 },
  emptyCard:    { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText:    { fontSize: 13, color: '#94A3B8', fontWeight: '600' },

  // Branch card
  branchCard:   { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#F4EAE1', padding: 14, marginBottom: 14 },
  branchHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  branchIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FEF0ED', justifyContent: 'center', alignItems: 'center' },
  branchName:   { fontSize: 14, fontWeight: '800', color: '#2A1C15' },
  branchSub:    { fontSize: 11, color: '#8A7A71', fontWeight: '600', marginTop: 1 },

  statsGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statBox:      { flex: 1, minWidth: '45%', backgroundColor: '#F8F3F0', borderRadius: 10, padding: 10 },
  statLabel:    { fontSize: 10, color: '#8A7A71', fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 },
  statValue:    { fontSize: 13, fontWeight: '800' },

  sessionsMini: { marginTop: 10, backgroundColor: '#F8F3F0', borderRadius: 10, padding: 10, gap: 6 },
  sessionsMiniTitle: { fontSize: 11, fontWeight: '800', color: '#8A7A71', textTransform: 'uppercase', marginBottom: 2 },
  sessionMiniRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sessionMiniName: { fontSize: 11, fontWeight: '700', color: '#2A1C15', flex: 1 },
  sessionMiniTime: { fontSize: 10, color: '#8A7A71' },

  badge:       { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  badgeText:   { fontSize: 10, fontWeight: '800' },

  // Session card
  sessCard:    { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#F4EAE1', marginBottom: 12, overflow: 'hidden' },
  sessRow:     { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  sessIconWrap: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
  sessName:    { fontSize: 13, fontWeight: '800', color: '#2A1C15' },
  sessSub:     { fontSize: 11, color: '#8A7A71', fontWeight: '600', marginTop: 1 },

  // Detail box
  detailBox:   { paddingHorizontal: 14, paddingBottom: 14 },
  detailSection: { fontSize: 12, fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  cashRow:     { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  cashLabel:   { fontSize: 12, color: '#64748b', fontWeight: '600' },
  cashValue:   { fontSize: 12, fontWeight: '700' },
  cashDivider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 8 },
  diffBox:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1, marginTop: 8 },
  diffLabel:   { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  diffValue:   { fontSize: 14, fontWeight: '900' },
  miniStatRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  miniStat:    { flex: 1, backgroundColor: '#F8F3F0', borderRadius: 10, padding: 10, alignItems: 'center' },
  miniStatLabel: { fontSize: 9, color: '#8A7A71', fontWeight: '700', textTransform: 'uppercase', textAlign: 'center' },
  miniStatValue: { fontSize: 12, fontWeight: '800', marginTop: 2, textAlign: 'center' },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F8F3F0', gap: 8 },
  methodDot:   { width: 10, height: 10, borderRadius: 5 },
  methodLabel: { flex: 1, fontSize: 12, fontWeight: '700', color: '#1e293b' },
  methodCount: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  methodAmount: { fontSize: 12, fontWeight: '800' },
  notesBox:    { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, marginTop: 12 },
  notesText:   { fontSize: 11, color: '#64748b', fontWeight: '600', flex: 1 } });
