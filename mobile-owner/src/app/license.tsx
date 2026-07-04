import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import api from '../services/api';
import { showAlert } from '../utils/showAlert';

const BRAND = '#f06209';
const BG = '#FCFCFC';

export default function LicenseScreen() {
  const router = useRouter();
  const [licenseData, setLicenseData] = useState<any>(null);
  const [loadingLicense, setLoadingLicense] = useState(false);

  const fetchLicense = async () => {
    setLoadingLicense(true);
    try {
      const { data } = await api.get('/admin/license');
      setLicenseData(data);
    } catch (e) {
      console.log('Failed fetching license:', e);
      showAlert('Gagal', 'Gagal memuat data lisensi.');
    } finally {
      setLoadingLicense(false);
    }
  };

  useEffect(() => {
    fetchLicense();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, backgroundColor: BG }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={BRAND} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Lisensi & Langganan</Text>
          <View style={{ width: 40 }} />
        </View>

        {loadingLicense ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#8B5CF6" />
            <Text style={{ marginTop: 12, color: '#8A7A71', fontSize: 14, fontWeight: '600' }}>Memuat info lisensi...</Text>
          </View>
        ) : licenseData && licenseData.has_subscription ? (() => {
          const sub = licenseData.subscription || {};
          const plan = licenseData.plan || {};
          const isExpiring = sub.days_remaining != null && sub.days_remaining <= 14 && sub.days_remaining > 0;
          const isExpired = sub.status === 'expired' || sub.is_expired || sub.days_remaining <= 0;
          const bannerBg = isExpired ? '#FEF2F2' : isExpiring ? '#FFFBEB' : '#ECFDF5';
          const bannerBorder = isExpired ? '#FECACA' : isExpiring ? '#FDE68A' : '#A7F3D0';
          const bannerIcon = isExpired ? 'close-circle' : isExpiring ? 'alert-circle' : 'check-circle';
          const bannerColor = isExpired ? '#EF4444' : isExpiring ? '#F59E0B' : '#10B981';
          const bannerText = isExpired ? 'Lisensi Telah Kadaluarsa' : isExpiring ? `Lisensi habis dalam ${sub.days_remaining} hari` : 'Lisensi Aktif & Valid';

          return (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
              {/* Status Banner */}
              <View style={[styles.banner, { backgroundColor: bannerBg, borderColor: bannerBorder }]}>
                <MaterialCommunityIcons name={bannerIcon as any} size={24} color={bannerColor} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: bannerColor }}>{bannerText}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Status berlangganan Anda saat ini</Text>
                </View>
              </View>

              {/* Plan Card */}
              <View style={styles.planCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                  <MaterialCommunityIcons name="crown" size={26} color="#8B5CF6" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#5B21B6' }}>
                      {plan.name || 'Basic Plan'}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#7C3AED', fontWeight: '600' }}>Paket Berlangganan Aktif</Text>
                  </View>
                </View>

                {/* Dates */}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={styles.dateBox}>
                    <Text style={styles.dateLabel}>TANGGAL MULAI</Text>
                    <Text style={styles.dateValue}>{sub.start_date || '-'}</Text>
                  </View>
                  <View style={styles.dateBox}>
                    <Text style={styles.dateLabel}>TANGGAL BERAKHIR</Text>
                    <Text style={styles.dateValue}>{sub.end_date || 'Selamanya'}</Text>
                  </View>
                </View>
              </View>

              {/* Feature list */}
              {plan.features && (
                <View style={styles.featuresContainer}>
                  <Text style={styles.featuresTitle}>FITUR YANG TERSEDIA</Text>
                  {Array.isArray(plan.features) ? (
                    plan.features.map((feat: string, idx: number) => (
                      <View key={idx} style={styles.featureItem}>
                        <MaterialCommunityIcons name="check-circle" size={20} color="#10B981" />
                        <Text style={styles.featureText}>{feat}</Text>
                      </View>
                    ))
                  ) : (
                    Object.entries(plan.features as Record<string, boolean>).map(([key, val]) => (
                      <View key={key} style={styles.featureItem}>
                        <MaterialCommunityIcons name={val ? 'check-circle' : 'close-circle'} size={20} color={val ? '#10B981' : '#D1D5DB'} />
                        <Text style={[styles.featureText, !val && { color: '#9CA3AF' }]}>
                          {key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              )}
            </ScrollView>
          );
        })() : licenseData && !licenseData.has_subscription ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="alert-decagram-outline" size={54} color="#D97706" />
            <Text style={styles.emptyTitle}>Belum Ada Langganan Aktif</Text>
            <Text style={styles.emptyDesc}>
              Tenant Anda belum memiliki paket langganan aktif. Silakan hubungi administrator atau aktifkan paket di web panel.
            </Text>
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="shield-off-outline" size={54} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Tidak Ada Data Lisensi</Text>
            <Text style={styles.emptyDesc}>Gagal memuat informasi lisensi. Coba lagi nanti.</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EFE8E3' },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center' },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: BRAND },
  scroll: {
    padding: 20 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.2,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20 },
  planCard: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1.2,
    borderColor: '#DDD6FE',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24 },
  dateBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDE9FE' },
  dateLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#8B5CF6',
    letterSpacing: 0.5,
    marginBottom: 4 },
  dateValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15' },
  featuresContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 16,
    padding: 20,
    
    marginBottom: 24 },
  featuresTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#6B7280',
    letterSpacing: 0.8,
    marginBottom: 16 },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6' },
  featureText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#2A1C15' },
  emptyContainer: {
    flex: 1,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center' },
  emptyTitle: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '800',
    color: '#374151' },
  emptyDesc: {
    marginTop: 8,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20 } });
