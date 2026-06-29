import { showAlert } from '../../utils/showAlert';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Platform,
  ActivityIndicator,
  TextInput,
  
  Modal,
  Linking,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Portal, Dialog, Divider, Button } from 'react-native-paper';
import api from '../../services/api';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

export default function SuppliersScreen() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Modals & detail states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Form input states
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSuppliers = async (searchVal = searchText) => {
    setLoading(true);
    try {
      const response = await api.get('/admin/suppliers', {
        params: { search: searchVal },
      });
      // Handle array payload directly or nested in pagination
      const data = response.data?.data ?? response.data ?? [];
      setSuppliers(Array.isArray(data) ? data : []);
    } catch (err) {
      // Mock Fallback matching mockup
      setSuppliers([
        {
          id: 1,
          name: 'Kripik Tempe Bu Tejo',
          contact_name: 'Ibu Tejo',
          phone: '081234567890',
          balance: 450000,
          address: 'Jl. Dago No. 12, Bandung',
          products: [
            { sku: 'KRP-TMP-01', name: 'Kripik Tempe Original', sell_price: 15000, track_stock: true, stocks: [{ quantity: 45 }] },
            { sku: 'KRP-TMP-02', name: 'Kripik Tempe Pedas', sell_price: 16000, track_stock: true, stocks: [{ quantity: 12 }] },
          ],
        },
        {
          id: 2,
          name: 'Roti Bakar Madu Barokah',
          contact_name: 'Pak Barokah',
          phone: '082198765432',
          balance: 0,
          address: 'Jl. Cihampelas No. 85, Bandung',
          products: [
            { sku: 'ROT-BKR-01', name: 'Roti Bakar Cokelat', sell_price: 20000, track_stock: true, stocks: [{ quantity: 5 }] },
          ],
        },
        {
          id: 3,
          name: 'CV Kopi Nusantara',
          contact_name: 'Andi Wijaya',
          phone: '085712345678',
          balance: 1200000,
          address: 'Kawasan Industri Kopo, Bandung',
          products: [
            { sku: 'KOP-GAY-01', name: 'Arabica Gayo 250g', sell_price: 85000, track_stock: true, stocks: [{ quantity: 24 }] },
            { sku: 'KOP-WEN-02', name: 'Robusta Temanggung 250g', sell_price: 45000, track_stock: true, stocks: [{ quantity: 0 }] },
          ],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSuppliers();
    setRefreshing(false);
  };

  const handleSearch = (val: string) => {
    setSearchText(val);
    fetchSuppliers(val);
  };

  const handleOpenForm = (item: any = null) => {
    setEditingItem(item);
    if (item) {
      setName(item.name || '');
      setContactName(item.contact_name || '');
      setPhone(item.phone || '');
      setAddress(item.address || '');
    } else {
      setName('');
      setContactName('');
      setPhone('');
      setAddress('');
    }
    setIsFormOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showAlert('Peringatan', 'Nama Pemasok / UMKM wajib diisi.');
      return;
    }

    setSaving(true);
    const payload = {
      name: name.trim(),
      contact_name: contactName.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
    };

    try {
      if (editingItem) {
        await api.put(`/admin/suppliers/${editingItem.id}`, payload);
        showAlert('Sukses', 'Data Pemasok berhasil diperbarui.');
      } else {
        await api.post('/admin/suppliers', payload);
        showAlert('Sukses', 'Pemasok / UMKM baru berhasil ditambahkan.');
      }
      setIsFormOpen(false);
      fetchSuppliers();
    } catch (error: any) {
      showAlert('Error', error.response?.data?.message || 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: number) => {
    showAlert(
      'Hapus Pemasok / UMKM',
      'Apakah Anda yakin ingin menghapus pemasok ini? Produk yang terikat dengannya mungkin akan terpengaruh.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/suppliers/${id}`);
              showAlert('Sukses', 'Pemasok berhasil dihapus.');
              fetchSuppliers();
            } catch {
              showAlert('Error', 'Gagal menghapus data pemasok.');
            }
          },
        },
      ]
    );
  };

  const handleViewDetail = async (item: any) => {
    setDetailLoading(true);
    setIsDetailOpen(true);
    setDetailData(item); // Load initial list representation
    try {
      const response = await api.get(`/admin/suppliers/${item.id}`);
      setDetailData(response.data);
    } catch {
      // Keep using the local item fallback which already includes products
    } finally {
      setDetailLoading(false);
    }
  };

  const handleWhatsApp = (phoneStr: string) => {
    if (!phoneStr) return;
    let cleaned = phoneStr.replace(/[^0-9]/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.substring(1);
    }
    const url = `whatsapp://send?phone=${cleaned}`;
    Linking.canOpenURL(url).then((supported) => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Linking.openURL(`https://wa.me/${cleaned}`);
      }
    }).catch(() => {
      Linking.openURL(`https://wa.me/${cleaned}`);
    });
  };

  // Metrics calculations
  const totalVendors = suppliers.length;
  const totalLiabilities = suppliers.reduce((sum, item) => sum + Number(item.balance || 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="dark" />

      {/* ── REDESIGNED WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
          Pemasok & UMKM
        </Text>
        <TouchableOpacity style={styles.plusBtn} onPress={() => handleOpenForm()} activeOpacity={0.8}>
          <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── PASTEL CREAM HERO SUMMARY CARD ── */}
        <View style={styles.heroCard}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroLabel}>RANGKUMAN KONSINYASI & MITRA</Text>
            <Text style={styles.heroTitle}>{totalVendors} Mitra UMKM Aktif</Text>
            <Text style={styles.heroSubtitle}>
              Total kewajiban hutang konsinyasi: <Text style={{ color: BRAND, fontWeight: '900' }}>{formatCurrency(totalLiabilities)}</Text>
            </Text>
          </View>
          <View style={[styles.heroIconWrap, { backgroundColor: '#FEEECE' }]}>
            <MaterialCommunityIcons name="hand-heart" size={26} color="#D97706" />
          </View>
        </View>

        {/* ── SEARCH BAR ── */}
        <View style={styles.searchContainer}>
          <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama toko, pemilik, no. wa..."
            placeholderTextColor="#8A7A71"
            value={searchText}
            onChangeText={handleSearch}
          />
          {searchText ? (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* ── SUPPLIERS LIST ── */}
        {loading && suppliers.length === 0 ? (
          <View style={styles.centerWrap}>
            <ActivityIndicator size="large" color={BRAND} />
            <Text style={styles.loadingText}>Mengunduh data mitra UMKM...</Text>
          </View>
        ) : suppliers.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="store-off-outline" size={48} color="#8A7A71" />
            <Text style={styles.emptyTitle}>Mitra Tidak Ditemukan</Text>
            <Text style={styles.emptyText}>Mulai daftarkan mitra pemasok atau titipan UMKM baru.</Text>
          </View>
        ) : (
          suppliers.map((item) => (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <View style={styles.avatarPill}>
                    <MaterialCommunityIcons name="storefront" size={18} color={BRAND} />
                  </View>
                  <View>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemMeta}>Pemilik: {item.contact_name || '-'}</Text>
                  </View>
                </View>

                {Number(item.balance || 0) > 0 && (
                  <View style={styles.debtBadge}>
                    <Text style={styles.debtBadgeText}>HUTANG KONSINYASI</Text>
                  </View>
                )}
              </View>

              <View style={styles.cardFooterDivider} />

              {/* Metrics table */}
              <View style={styles.metricsBox}>
                <View style={styles.metricRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.metricLabel}>WhatsApp Mitra</Text>
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}
                      onPress={() => handleWhatsApp(item.phone)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.metricValue, { color: '#25D366' }]}>{item.phone || '-'}</Text>
                      {item.phone ? (
                        <MaterialCommunityIcons name="whatsapp" size={14} color="#25D366" />
                      ) : null}
                    </TouchableOpacity>
                  </View>
                  <View style={{ width: 1.2, height: 28, backgroundColor: '#FAF5F1' }} />
                  <View style={{ flex: 1, paddingLeft: 16 }}>
                    <Text style={styles.metricLabel}>Saldo Hutang Konsinyasi</Text>
                    <Text style={[styles.metricValue, { color: Number(item.balance || 0) > 0 ? BRAND : '#10B981', fontWeight: '800' }]}>
                      {formatCurrency(item.balance)}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardFooterDivider} />

              {/* Action Buttons */}
              <View style={styles.cardActionsRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#EFF6FF' }]}
                  onPress={() => handleViewDetail(item)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="eye-outline" size={15} color="#2563EB" />
                  <Text style={[styles.actionBtnText, { color: '#2563EB' }]}>Detail</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#FAF5F1' }]}
                  onPress={() => handleOpenForm(item)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="pencil-outline" size={15} color="#5C4A41" />
                  <Text style={[styles.actionBtnText, { color: '#5C4A41' }]}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#FFF5EB' }]}
                  onPress={() => handleDelete(item.id)}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="trash-can-outline" size={15} color={BRAND} />
                  <Text style={[styles.actionBtnText, { color: BRAND }]}>Hapus</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── MODAL: ADD / EDIT SUPPLIER ── */}
      <Portal>
        <Dialog visible={isFormOpen} onDismiss={() => setIsFormOpen(false)} style={styles.dialog}>
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>
                {editingItem ? 'Edit Mitra Pemasok / UMKM' : 'Tambah Mitra Pemasok Baru'}
              </Text>
            </View>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: 380 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Nama Pemasok / UMKM (Toko) *</Text>
              <TextInput
                style={styles.textInput}
                value={name}
                onChangeText={setName}
                placeholder="Contoh: Kripik Tempe Bu Tejo"
                placeholderTextColor="#A39081"
              />

              <Text style={styles.inputLabel}>Nama Pemilik / Kontak</Text>
              <TextInput
                style={styles.textInput}
                value={contactName}
                onChangeText={setContactName}
                placeholder="Contoh: Ibu Tejo"
                placeholderTextColor="#A39081"
              />

              <Text style={styles.inputLabel}>No. WhatsApp</Text>
              <TextInput
                style={styles.textInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="Format: 0812xxx atau 62812xxx"
                placeholderTextColor="#A39081"
                keyboardType="phone-pad"
              />

              <Text style={styles.inputLabel}>Alamat Pemasok</Text>
              <TextInput
                style={[styles.textInput, { height: 72, textAlignVertical: 'top', paddingTop: 10 }]}
                value={address}
                onChangeText={setAddress}
                placeholder="Masukkan alamat lengkap..."
                placeholderTextColor="#A39081"
                multiline
              />
            </ScrollView>

            <View style={styles.btnRow}>
              <Button mode="outlined" textColor="#5C4A41" onPress={() => setIsFormOpen(false)} style={styles.cancelBtn}>
                Batal
              </Button>
              <Button mode="contained" buttonColor={BRAND} onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : 'Simpan'}
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>

      {/* ── MODAL: SUPPLIER DETAILS & PRODUCTS ── */}
      <Portal>
        <Dialog visible={isDetailOpen} onDismiss={() => setIsDetailOpen(false)} style={styles.dialog}>
          {detailData && (
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Rincian Profil Mitra UMKM</Text>
              </View>

              <ScrollView style={{ paddingHorizontal: 20, maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {detailLoading ? (
                  <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                    <ActivityIndicator size="small" color={BRAND} />
                    <Text style={{ marginTop: 8, fontSize: 12, color: '#8A7A71', fontWeight: '600' }}>
                      Mengunduh rincian titipan...
                    </Text>
                  </View>
                ) : (
                  <View>
                    <View style={styles.detailInfoBox}>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Nama Pemasok</Text>
                        <Text style={styles.detailValue}>{detailData.name}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Pemilik</Text>
                        <Text style={styles.detailValue}>{detailData.contact_name || '-'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>No. WhatsApp</Text>
                        <Text style={[styles.detailValue, { color: '#25D366' }]}>{detailData.phone || '-'}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Alamat</Text>
                        <Text style={[styles.detailValue, { maxWidth: '60%', textAlign: 'right' }]}>
                          {detailData.address || '-'}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Saldo Hutang</Text>
                        <Text style={[styles.detailValue, { color: BRAND, fontWeight: '900' }]}>
                          {formatCurrency(detailData.balance)}
                        </Text>
                      </View>
                    </View>

                    <Divider style={styles.dialogDivider} />
                    <Text style={styles.dialogSectionTitle}>
                      Daftar Produk Titipan ({detailData.products?.length || 0})
                    </Text>

                    {(!detailData.products || detailData.products.length === 0) ? (
                      <View style={styles.emptyProductsBox}>
                        <MaterialCommunityIcons name="cookie-outline" size={32} color="#8A7A71" />
                        <Text style={styles.emptyProductsText}>Belum ada produk terikat dengan pemasok ini.</Text>
                      </View>
                    ) : (
                      detailData.products.map((prod: any, idx: number) => {
                        const qty = prod.track_stock ? Number(prod.stocks?.[0]?.quantity || 0) : null;
                        return (
                          <View key={idx} style={styles.prodItemRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.prodName}>{prod.name}</Text>
                              <Text style={styles.prodPrice}>
                                SKU: {prod.sku || '-'} • Jual: {formatCurrency(prod.sell_price)}
                              </Text>
                            </View>
                            {qty !== null ? (
                              <View
                                style={[
                                  styles.stockBadge,
                                  { backgroundColor: qty > 0 ? '#ECFDF5' : '#FFF5EB' },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.stockBadgeText,
                                    { color: qty > 0 ? '#10B981' : BRAND },
                                  ]}
                                >
                                  {qty} Pcs
                                </Text>
                              </View>
                            ) : (
                              <Text style={styles.prodPrice}>Jasa/Konsinyasi</Text>
                            )}
                          </View>
                        );
                      })
                    )}
                  </View>
                )}
              </ScrollView>

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 4 }}>
                <Button textColor={BRAND} onPress={() => setIsDetailOpen(false)}>
                  Tutup Rincian
                </Button>
              </View>
            </View>
          )}
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  // PREMIUM WHITE HEADER WITH FLOATING SHADOW
  whiteHeader: {
    height:
      Platform.OS === 'ios'
        ? 100
        : RNStatusBar.currentHeight
          ? RNStatusBar.currentHeight + 56
          : 80,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop:
      Platform.OS === 'ios'
        ? 44
        : RNStatusBar.currentHeight
          ? RNStatusBar.currentHeight + 4
          : 28,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1',
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.01,
    shadowRadius: 10,
    elevation: 1,
  },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center',
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    marginRight: 4,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2A1C15',
    letterSpacing: -0.5,
  },
  plusBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
  },

  scroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },

  // PASTEL CREAM HERO SUMMARY CARD
  heroCard: {
    backgroundColor: '#FDF0EA',
    borderRadius: 10,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F9E6DE',
  },
  heroLeft: {
    flex: 1,
    marginRight: 12,
  },
  heroLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#5C4A41',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600',
    lineHeight: 16,
  },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // SEARCH BAR
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15',
    height: '100%',
  },

  // FLOATING MITRA CARDS
  itemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 16,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 20,
    elevation: 1,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF0ED',
    borderWidth: 1,
    borderColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15',
  },
  itemMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2,
  },
  debtBadge: {
    backgroundColor: '#FFF5EB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  debtBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: 0.3,
  },
  cardFooterDivider: {
    height: 1.2,
    backgroundColor: '#F4EAE1',
  },
  metricsBox: {
    backgroundColor: '#FDF8F5',
    padding: 14,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#8A7A71',
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2A1C15',
  },

  // CARD ACTIONS
  cardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },

  // STATE LOADER / EMPTY WRAPS
  centerWrap: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8A7A71',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 36,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#2A1C15',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 20,
    elevation: 1,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2A1C15',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#8A7A71',
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },

  // DIALOG / SHEET POPUPS
  dialog: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    maxHeight: '82%',
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    color: '#2A1C15',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#5C4A41',
    marginBottom: 6,
    marginTop: 10,
    letterSpacing: 0.5,
  },
  textInput: {
    height: 44,
    backgroundColor: '#FDFCFB',
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#2A1C15',
    marginBottom: 12,
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 12,
  },
  cancelBtn: {
    borderRadius: 8,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
  },
  saveBtn: {
    borderRadius: 8,
  },

  // DETAIL POPUP SPECS
  detailInfoBox: {
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 12,
    color: '#2A1C15',
    fontWeight: '800',
  },
  dialogDivider: {
    marginVertical: 14,
    backgroundColor: '#F0E5DE',
  },
  dialogSectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 10,
  },
  emptyProductsBox: {
    paddingVertical: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyProductsText: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '600',
    textAlign: 'center',
  },
  prodItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FAF5F1',
  },
  prodName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
  },
  prodPrice: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 2,
    fontWeight: '600',
  },
  stockBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stockBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },
});
