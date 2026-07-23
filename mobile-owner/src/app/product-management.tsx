import { showAlert } from '../utils/showAlert';
import React, { useState, useEffect, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, RefreshControl,
  TextInput as RNTextInput, Switch, TouchableOpacity,
  Image as RNImage, Platform, StatusBar as RNStatusBar, Modal as RNModal, Vibration,
  Animated, Easing
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  Text, Card, Title, Paragraph, Button, ActivityIndicator,
  Portal, Dialog, Avatar, Snackbar, Divider
} from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { loadBeepSound, playBeepSound, unloadBeepSound } from '../utils/sound-utility';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';

const BRAND = '#f06209';
const BG = '#F7F7F7';

// ─── Animated AI Scan Button (Spinning Border) ───────────────────────────────
const AIScanButton = ({
  onPress, scanning, quota
}: {
  onPress: () => void;
  scanning: boolean;
  quota: { max: number; used: number; remaining: number; reset_at: string | null; unlimited: boolean } | null;
}) => {
  const rotation = useRef(new Animated.Value(0)).current;
  const iconSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Continuously spin the border 360°
    Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    // Spin icon when scanning
    if (scanning) {
      Animated.loop(
        Animated.timing(iconSpin, {
          toValue: 1,
          duration: 900,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    }
  }, [scanning]);

  const borderSpin = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const iconSpinDeg = iconSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const isExhausted = !!(quota && !quota.unlimited && quota.remaining <= 0);

  return (
    <View style={{ paddingHorizontal: 16, marginTop: 8, marginBottom: 14 }}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.85} disabled={scanning || isExhausted}>
        {/*
          Spinning border trick:
          1. Outer clip container — borderRadius + overflow:'hidden' + padding (= border thickness)
          2. Spinning large square inside — half orange, half light, rotates forever
          3. Inner content View — has background color + slightly smaller borderRadius
        */}
        <View style={{
          borderRadius: 16,
          overflow: 'hidden',
          padding: 3,               // ← this is the visible border width
          shadowColor: '#f06209',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.3,
          shadowRadius: 12,
          elevation: 6,
        }}>

          {/* The rotating square that produces the spinning 2-tone border */}
          <Animated.View style={{
            position: 'absolute',
            width: 600,
            height: 600,
            top: '50%',
            left: '50%',
            marginTop: -300,
            marginLeft: -300,
            transform: [{ rotate: borderSpin }],
          }}>
            {/* Top half */}
            <View style={{
              position: 'absolute', top: 0, left: 0, right: 0, height: 300,
              backgroundColor: isExhausted ? '#BDBDBD' : '#f06209',
            }} />
            {/* Bottom half */}
            <View style={{
              position: 'absolute', bottom: 0, left: 0, right: 0, height: 300,
              backgroundColor: isExhausted ? '#E0E0E0' : '#FFD4B0',
            }} />
          </Animated.View>

          {/* Inner button body — sits on top of spinning element */}
          <View style={{
            backgroundColor: isExhausted ? '#F5F5F5' : '#FFF8F3',
            borderRadius: 13,
            paddingVertical: 14,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
          }}>
            {/* Icon — spins when scanning, static when idle */}
            <Animated.View style={scanning ? { transform: [{ rotate: iconSpinDeg }] } : {}}>
              <MaterialCommunityIcons
                name={scanning ? 'loading' : isExhausted ? 'robot-off-outline' : 'robot-excited-outline'}
                size={24}
                color={isExhausted ? '#9E9E9E' : '#f06209'}
              />
            </Animated.View>

            {/* Labels + quota badge */}
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: isExhausted ? '#9E9E9E' : '#f06209', letterSpacing: 0.3 }}>
                {scanning ? 'Sedang Menganalisa...' : isExhausted ? 'Kuota AI Scan Habis' : 'Analisa Produk dengan AI InKasir'}
              </Text>
              {/* Quota badge */}
              {quota && !quota.unlimited && (
                <Text style={{ fontSize: 10, fontWeight: '700', color: isExhausted ? '#EF4444' : '#ff8c42', marginTop: 1 }}>
                  {isExhausted
                    ? `Reset: ${quota.reset_at ?? '-'} · Upgrade untuk tambah kuota`
                    : `✦ ${quota.remaining} dari ${quota.max} scan tersisa bulan ini`
                  }
                </Text>
              )}
              {quota?.unlimited && (
                <Text style={{ fontSize: 10, fontWeight: '700', color: '#ff8c42', marginTop: 1 }}>✦ Kuota Unlimited</Text>
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

// Helper: ambil singkatan 2 huruf dari nama produk
const getProductAbbreviation = (name: string): string => {
  if (!name) return '??';
  const cleanName = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleanName.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
  return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
};

// Helper: warna pastel unik berdasarkan hash nama produk
const getProductPlaceholderColors = (name: string): { bg: string; text: string } => {
  if (!name) return { bg: '#F1F5F9', text: '#64748B' };
  const presets = [
    { bg: '#EFF6FF', text: '#1E40AF' },
    { bg: '#ECFDF5', text: '#065F46' },
    { bg: '#FEF2F2', text: '#991B1B' },
    { bg: '#FFFBEB', text: '#92400E' },
    { bg: '#FAF5FF', text: '#6B21A8' },
    { bg: '#F5F3FF', text: '#5B21B6' },
    { bg: '#ECFEFF', text: '#155E75' },
    { bg: '#F0FDF4', text: '#166534' },
    { bg: '#FDF2F8', text: '#9D174D' },
    { bg: '#FFF1F2', text: '#9F1239' },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return presets[Math.abs(hash) % presets.length];
};

const StableTextInput = React.forwardRef(({ value, onChangeText, style, ...props }: any, ref: any) => {
  const localRef = useRef<any>(null);
  const inputRef = ref || localRef;

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.setNativeProps({ text: value ?? '' });
    }
  }, [value]);

  return (
    <RNTextInput
      ref={inputRef}
      defaultValue={value ?? ''}
      onChangeText={onChangeText}
      style={style}
      {...props}
    />
  );
});

interface CategoryFormModalProps {
  visible: boolean;
  editingCategory: any;
  onClose: () => void;
  onSaveSuccess: (newCatId?: number | null) => void;
  showToast: (msg: string) => void;
}

const CategoryFormModal = ({
  visible,
  editingCategory,
  onClose,
  onSaveSuccess,
  showToast,
}: CategoryFormModalProps) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editingCategory) {
        setName(editingCategory.name || '');
        setSlug(editingCategory.slug || '');
        setSortOrder(String(editingCategory.sort_order ?? '0'));
        setIsActive(editingCategory.is_active !== false);
      } else {
        setName('');
        setSlug('');
        setSortOrder('0');
        setIsActive(true);
      }
    }
  }, [visible, editingCategory]);

  const handleSave = async () => {
    if (!name.trim()) {
      showToast('Nama kategori wajib diisi!');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        slug: slug || null,
        sort_order: Number(sortOrder),
        is_active: isActive,
      };

      let newCatId = null;
      if (editingCategory?.id) {
        await api.put(`/admin/categories/${editingCategory.id}`, payload);
        showToast('Kategori berhasil diperbarui!');
      } else {
        const res = await api.post('/admin/categories', payload);
        newCatId = res.data?.category?.id;
        showToast('Kategori berhasil ditambahkan!');
      }
      onSaveSuccess(newCatId);
      onClose();
    } catch (e: any) {
      console.log('Failed saving category:', e);
      showToast(e.response?.data?.message || 'Gagal menyimpan kategori ke server.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onClose} style={styles.dialog}>
        <View style={{ paddingVertical: 10 }}>
          <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
            <Text style={styles.dialogTitle}>{editingCategory ? 'Edit Kategori' : 'Tambah Kategori Baru'}</Text>
          </View>
          
          <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
            <View>
              <Text style={styles.inputLabel}>Nama Kategori *</Text>
              <StableTextInput
                value={name}
                onChangeText={setName}
                style={styles.textInput}
                placeholder="Snack Ringan..."
                placeholderTextColor="#CBD5E1"
              />

              <Text style={styles.inputLabel}>Slug / Kode Kategori (Opsional)</Text>
              <StableTextInput
                value={slug}
                onChangeText={setSlug}
                style={styles.textInput}
                placeholder="snack-ringan..."
                placeholderTextColor="#CBD5E1"
              />

              <Text style={styles.inputLabel}>Urutan Tampilan</Text>
              <StableTextInput
                value={sortOrder}
                onChangeText={setSortOrder}
                style={styles.textInput}
                placeholder="0"
                placeholderTextColor="#CBD5E1"
                keyboardType="numeric"
              />

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Kategori Aktif</Text>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: '#E2D8D0', true: '#FCDAD0' }}
                  thumbColor={isActive ? BRAND : '#C4B4A9'}
                />
              </View>
            </View>
          </View>
          
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 4 }}>
            <Button textColor="#64748B" onPress={onClose}>Batal</Button>
            <Button loading={saving} disabled={saving} textColor="#10B981" onPress={handleSave}>
              Simpan Kategori
            </Button>
          </View>
        </View>
      </Dialog>
    </Portal>
  );
};

export default function ProductManagementScreen() {
  const { user } = useAuthStore();
  
  // Determine if current user is owner or admin (non-cashier)
  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];
  
  const canCreateProduct = isOwnerOrAdmin || userPermissions.includes('product_create');
  const canEditProduct = isOwnerOrAdmin || userPermissions.includes('product_edit');
  const canDeleteProduct = isOwnerOrAdmin || userPermissions.includes('product_delete');
  const canManageCategory = isOwnerOrAdmin || userPermissions.includes('category_manage');

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'products' | 'categories'>('products');

  const [hideExpiredAlert, setHideExpiredAlert] = useState(false);
  const [hideNearExpiryAlert, setHideNearExpiryAlert] = useState(false);

  // Dynamic Base URL Resolver for Storage Images
  const [baseUrl, setBaseUrl] = useState('https://backend.inkasir.com');

  // Lists
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);

  // Snackbar
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Navigation & View Mode
  const [viewMode, setViewMode] = useState<'list' | 'add_product' | 'edit_product'>('list');
  const [selectedListCategoryId, setSelectedListCategoryId] = useState<number | null>(null);
  const [activeActionProductId, setActiveActionProductId] = useState<number | null>(null);

  // Add Product Dialog State (Deprecated for viewMode, but kept for compatibility)
  const [prodDialogVisible, setProdDialogVisible] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodBarcode, setProdBarcode] = useState('');
  const [prodBasePrice, setProdBasePrice] = useState('');
  const [prodSellPrice, setProdSellPrice] = useState('');
  const [prodWholesalePrice, setProdWholesalePrice] = useState('');
  const [prodWholesaleMinQty, setProdWholesaleMinQty] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState<number | null>(null);
  const [prodUnitId, setProdUnitId] = useState<number | null>(null);
  const [prodTrackStock, setProdTrackStock] = useState(true);
  const [prodInitialStock, setProdInitialStock] = useState('0');
  const [prodMinStockAlert, setProdMinStockAlert] = useState('5');
  const [prodExpiryDate, setProdExpiryDate] = useState(''); // YYYY-MM-DD
  const [prodIsActive, setProdIsActive] = useState(true);
  const [prodBranchId, setProdBranchId] = useState<number | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // Selected Image URI
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);

  // AI scanner states
  const [aiScanning, setAiScanning] = useState(false);
  const [aiScanQuota, setAiScanQuota] = useState<{ max: number; used: number; remaining: number; reset_at: string | null; unlimited: boolean } | null>(null);

  // Dynamic Product Variants List
  const [prodVariants, setProdVariants] = useState<any[]>([]);
  const [allProductsForBundle, setAllProductsForBundle] = useState<any[]>([]);
  const [prodIsBundle, setProdIsBundle] = useState(false);
  const [prodBundleItems, setProdBundleItems] = useState<any[]>([]);
  const [activeBundleItemIndex, setActiveBundleItemIndex] = useState<number | null>(null);
  const [bundleProductPickerVisible, setBundleProductPickerVisible] = useState(false);
  const [bundleVariantPickerVisible, setBundleVariantPickerVisible] = useState(false);
  const [activeBundleItemVariants, setActiveBundleItemVariants] = useState<any[]>([]);
  const [licensePlan, setLicensePlan] = useState<any>(null);

  // SKU duplicate check + camera scanner
  const [skuScannerOpen, setSkuScannerOpen] = useState(false);
  const [skuCheckResult, setSkuCheckResult] = useState<null | { available: boolean; product?: any }>(null);
  const [skuChecking, setSkuChecking] = useState(false);
  const skuDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Global suggestions auto-fill
  const [nameSuggestions, setNameSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const nameDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchGlobalSuggestions = (text: string) => {
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    if (!text || text.trim().length < 2) {
      setNameSuggestions([]);
      return;
    }
    nameDebounceRef.current = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await api.get('/admin/products/global-suggestions', {
          params: { search: text.trim() }
        });
        setNameSuggestions(res.data || []);
      } catch (err) {
        console.error('Error fetching global suggestions', err);
        setNameSuggestions([]);
      } finally {
        setLoadingSuggestions(false);
      }
    }, 300);
  };

  const handleSelectSuggestion = (item: any) => {
    setProdName(item.name);
    setNameSuggestions([]);

    if (item.sku) {
      setProdSku(item.sku);
      checkSkuDuplicate(item.sku, editingProduct?.id);
    }
    if (item.barcode) setProdBarcode(item.barcode);
    if (item.base_price) setProdBasePrice(String(Math.round(parseFloat(item.base_price))));
    if (item.sell_price) setProdSellPrice(String(Math.round(parseFloat(item.sell_price))));
    if (item.wholesale_price) setProdWholesalePrice(String(Math.round(parseFloat(item.wholesale_price))));
    if (item.wholesale_min_qty) setProdWholesaleMinQty(String(item.wholesale_min_qty));

    // Match category by name
    if (item.category && item.category.name) {
      const match = categories.find((c: any) => c.name.toLowerCase() === item.category.name.toLowerCase());
      if (match) setProdCategoryId(match.id);
    }

    // Match unit by name
    if (item.unit && item.unit.name) {
      const match = units.find((u: any) => u.name.toLowerCase() === item.unit.name.toLowerCase());
      if (match) setProdUnitId(match.id);
    }
  };
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [skuCameraFacing, setSkuCameraFacing] = useState<'back' | 'front'>('back');

  const handleAddVariant = () => {
    setProdVariants(prev => [
      ...prev,
      {
        id: undefined,
        name: '',
        value: '',
        base_price: '0',
        sell_price: '0',
        track_stock: false,
        initial_stock: '0'
      }
    ]);
  };

  const handleRemoveVariant = (index: number) => {
    setProdVariants(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateVariant = (index: number, key: string, val: any) => {
    setProdVariants(prev => prev.map((v, i) => i === index ? { ...v, [key]: val } : v));
  };

  // Product Detail Modal State
  const [detailDialogVisible, setDetailDialogVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  // Edit Product State
  const [editingProduct, setEditingProduct] = useState<any | null>(null);

  // Flash / Torch toggle state
  const [skuTorchEnabled, setSkuTorchEnabled] = useState(false);

  // Search & Filter Lengkap States
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterStock, setFilterStock] = useState<'all' | 'tracked' | 'untracked'>('all');
  const [filterSort, setFilterSort] = useState<'name_asc' | 'name_desc' | 'price_asc' | 'price_desc' | 'stock_asc'>('name_asc');
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [categorySelectVisible, setCategorySelectVisible] = useState(false);
  const [formCategorySelectVisible, setFormCategorySelectVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState('');

  // Add/Edit Category Dialog State
  const [catDialogVisible, setCatDialogVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('0');
  const [catIsActive, setCatIsActive] = useState(true);
  const [savingCategory, setSavingCategory] = useState(false);
  const [openedCategoryFromProductForm, setOpenedCategoryFromProductForm] = useState(false);
  // Unit Dialog State
  const [unitDialogVisible, setUnitDialogVisible] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitAbbreviation, setNewUnitAbbreviation] = useState('');
  const [savingUnit, setSavingUnit] = useState(false);
  // Expiry Date picker states
  const [customDatePickerOpen, setCustomDatePickerOpen] = useState(false);
  const [selDay, setSelDay] = useState('01');
  const [selMonth, setSelMonth] = useState('01');
  const [selYear, setSelYear] = useState('2026');

  const confirmDateSelection = () => {
    const formatted = `${selYear}-${selMonth}-${selDay}`;
    setProdExpiryDate(formatted);
    setCustomDatePickerOpen(false);
  };

  const openDatePicker = () => {
    if (prodExpiryDate) {
      const parts = prodExpiryDate.split('-');
      if (parts.length === 3) {
        setSelYear(parts[0]);
        setSelMonth(parts[1]);
        setSelDay(parts[2]);
      }
    } else {
      const today = new Date();
      setSelYear(String(today.getFullYear()));
      setSelMonth(String(today.getMonth() + 1).padStart(2, '0'));
      setSelDay(String(today.getDate()).padStart(2, '0'));
    }
    setCustomDatePickerOpen(true);
  };

  const handleDateChangeText = (text: string) => {
    const clean = text.replace(/[^0-9]/g, '');
    let formatted = clean;
    if (clean.length > 4) {
      formatted = `${clean.slice(0, 4)}-${clean.slice(4)}`;
    }
    if (clean.length > 6) {
      formatted = `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`;
    }
    setProdExpiryDate(formatted);
  };

  const showToast = (msg: string) => {
    setSnackbarMessage(msg);
    setSnackbarVisible(true);
  };

  const handleDeleteCategory = (cat: any) => {
    showAlert(
      'Hapus Kategori',
      `Apakah Anda yakin ingin menghapus kategori "${cat.name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/categories/${cat.id}`);
              showToast('Kategori berhasil dihapus!');
              loadData();
            } catch (err: any) {
              showToast(err.response?.data?.message || 'Gagal menghapus kategori.');
            }
          }
        }
      ]
    );
  };

  const handleUpdateCategoryOrder = async (cat: any, newOrder: number) => {
    try {
      await api.put(`/admin/categories/${cat.id}`, {
        name: cat.name,
        slug: cat.slug || null,
        sort_order: Math.max(0, newOrder),
        is_active: cat.is_active !== false,
      });
      showToast(`Urutan "${cat.name}" diubah ke #${Math.max(0, newOrder)}`);
      loadData();
    } catch (err: any) {
      showToast('Gagal mengubah urutan kategori');
    }
  };

  const handleOpenEditCategory = (cat: any) => {
    setEditingCategory(cat);
    setCatDialogVisible(true);
  };

  const getImageUrl = (imagePath: string) => {
    if (!imagePath) return '';
    if (imagePath.startsWith('http') || imagePath.startsWith('file://')) return imagePath;
    return `${baseUrl}/storage/${imagePath}`;
  };

  // ── Image Compression Helper ────────────────────────────────────────────────
  // Resize to max 800×800px and quality 0.5 → target ~50-80KB
  const compressImage = async (uri: string, maxSize = 800, quality = 0.5): Promise<string> => {
    try {
      const result = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: maxSize } }],
        { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
      );
      return result.uri;
    } catch (e) {
      console.warn('Compression failed, using original:', e);
      return uri; // fallback to original if compression fails
    }
  };

  const takePhoto = async () => {
    const camPerm = await ImagePicker.requestCameraPermissionsAsync();
    if (!camPerm.granted) {
      showToast('Izin kamera diperlukan untuk mengambil foto!');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1.0 }); // compress manually below
    if (!result.canceled && result.assets && result.assets.length > 0) {
      const compressed = await compressImage(result.assets[0].uri);
      setSelectedImageUri(compressed);
    }
  };

  const pickFromGallery = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      showToast('Izin akses galeri foto diperlukan!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1.0 }); // compress manually below
    if (!result.canceled && result.assets && result.assets.length > 0) {
      const compressed = await compressImage(result.assets[0].uri);
      setSelectedImageUri(compressed);
    }
  };

  const handleAIScanProduct = async () => {
    if (!selectedImageUri) {
      showAlert('Scan AI', 'Silakan ambil foto produk atau pilih foto dari galeri terlebih dahulu.');
      return;
    }
    
    setAiScanning(true);
    try {
      const formData = new FormData();

      // Compress further before sending to AI (max 600px, quality 0.45 → ~30-50KB)
      const compressedUri = await compressImage(selectedImageUri, 600, 0.45);
      const uriParts = compressedUri.split('.');
      const fileType = 'jpg'; // always JPEG after compression

      formData.append('image', {
        uri: compressedUri,
        name: `photo.${fileType}`,
        type: `image/jpeg`,
      } as any);

      // Send multipart form-data to backend with 60s timeout for Gemini AI analysis
      const response = await api.post('/admin/products/ai-scan', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000, // Memberikan jendela waktu 60 detik agar analisis Gemini AI dapat selesai sempurna
      });

      let parsed = response.data?.data || response.data;
      if (parsed?.raw && typeof parsed.raw === 'string') {
        try {
          let str = parsed.raw.trim();
          const first = str.indexOf('{');
          const last = str.lastIndexOf('}');
          if (first !== -1 && last !== -1 && last > first) {
            str = str.substring(first, last + 1);
          }
          parsed = JSON.parse(str);
        } catch (e) {
          console.warn('[AI SCAN] Raw string fallback parsing error:', e);
        }
      }
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch (e) {
          console.warn('[AI SCAN] String parsing warning:', e);
        }
      }

      if (!parsed || (typeof parsed === 'object' && !parsed.name && !parsed.base_price && !parsed.cannot_identify)) {
        throw new Error('Data analisis kosong.');
      }

      if (parsed.name) setProdName(parsed.name);
      if (parsed.base_price) setProdBasePrice(String(parsed.base_price));
      if (parsed.sell_price) setProdSellPrice(String(parsed.sell_price));

      // Debug: log parsed response to see exact keys returned by Gemini
      console.log('[AI SCAN] Parsed response from Gemini:', JSON.stringify(parsed));

      // Match or auto-create category
      if (parsed.category) {
        const catName: string = parsed.category;
        let currentCategories = categories;

        // Try fuzzy match
        const matchedCat = currentCategories.find(
          (c: any) => c.name?.toLowerCase().includes(catName.toLowerCase()) || 
                      catName.toLowerCase().includes(c.name?.toLowerCase())
        );

        if (matchedCat) {
          setProdCategoryId(matchedCat.id);
        } else {
          // Auto-create the category
          try {
            const newCatRes = await api.post('/admin/categories', { name: catName, is_active: true });
            // Backend returns { message: '...', category: {...} }
            const newCat = newCatRes.data?.category ?? newCatRes.data;
            if (newCat?.id) {
              const updatedCategories = [...currentCategories, newCat];
              setCategories(updatedCategories);
              setProdCategoryId(newCat.id);
            }
          } catch (catErr) {
            console.warn('Gagal membuat kategori baru:', catErr);
          }
        }
      }

      // Match or auto-create unit
      if (parsed.unit) {
        const unitName: string = parsed.unit;
        let currentUnits = units;

        // Try exact or abbreviation match
        const matchedUnit = currentUnits.find(
          (u: any) => u.name?.toLowerCase() === unitName.toLowerCase() || 
                      u.abbreviation?.toLowerCase() === unitName.toLowerCase()
        );

        if (matchedUnit) {
          setProdUnitId(matchedUnit.id);
        } else {
          // Auto-create the unit
          try {
            const newUnitRes = await api.post('/admin/units', {
              name: unitName,
              abbreviation: unitName.slice(0, 10),
            });
            const newUnit = newUnitRes.data;
            if (newUnit?.id) {
              const updatedUnits = [...currentUnits, newUnit];
              setUnits(updatedUnits);
              setProdUnitId(newUnit.id);
            }
          } catch (unitErr) {
            console.warn('Gagal membuat satuan baru:', unitErr);
          }
        }
      }

      // Update quota badge from response
      if (response.data?.quota) {
        setAiScanQuota((prev: any) => prev ? { ...prev, ...response.data.quota } : response.data.quota);
      }

      showToast('AI InKasir berhasil menganalisis produk!');
    } catch (err: any) {
      console.error('Scan AI Exception:', err);
      const errMsg = err.response?.data?.message || err.message || 'Terjadi kesalahan saat memproses gambar.';
      showAlert('Scan AI Gagal', errMsg);
    } finally {
      setAiScanning(false);
    }
  };

  const handleOpenProductDetail = async (prod: any) => {
    setSelectedProduct(prod);
    setDetailDialogVisible(true);
    try {
      const { data } = await api.get(`/admin/products/${prod.id}`);
      setSelectedProduct(data);
    } catch (err) {
      console.warn('Gagal memuat detail produk untuk modal:', err);
    }
  };

  const handleOpenEditProduct = async (prod: any) => {
    setEditingProduct(prod);
    setProdName(prod.name || '');
    setProdSku(prod.sku || '');
    setProdBarcode(prod.barcode || '');
    setProdBasePrice(String(prod.base_price || ''));
    setProdSellPrice(String(prod.sell_price || ''));
    setProdWholesalePrice(prod.wholesale_price ? String(Math.round(parseFloat(prod.wholesale_price))) : '');
    setProdWholesaleMinQty(prod.wholesale_min_qty ? String(prod.wholesale_min_qty) : '');
    setProdCategoryId(prod.category_id || prod.category?.id || null);
    setProdUnitId(prod.unit_id || prod.unit?.id || null);
    setProdTrackStock(!!prod.track_stock);
    setProdInitialStock('0');
    setProdMinStockAlert(String(prod.min_stock_alert || '5'));
    setProdExpiryDate(prod.expiry_date ? prod.expiry_date.substring(0, 10) : '');
    setProdIsActive(!!prod.is_active);
    setProdVariants(prod.variants || []);
    setSelectedImageUri(null);
    setActiveActionProductId(null);
    setNameSuggestions([]);
    setLoadingSuggestions(false);
    // SKU of existing product is valid for itself
    setSkuCheckResult(prod.sku ? { available: true } : null);
    setSkuChecking(false);
    
    // Set bundle default states
    setProdIsBundle(!!prod.is_bundle);
    setProdBundleItems([]);

    setViewMode('edit_product');

    // Fetch full detailed product details to get bundle components
    try {
      const { data } = await api.get(`/admin/products/${prod.id}`);
      setProdIsBundle(!!data.is_bundle);
      const mappedBundleItems = (data.bundle_components || []).map((comp: any) => {
        const childProd = allProductsForBundle.find(p => p.id === comp.child_product_id);
        return {
          child_product_id: comp.child_product_id,
          child_product_name: childProd ? childProd.name : `Produk #${comp.child_product_id}`,
          child_product_variants: childProd ? childProd.variants : [],
          child_variant_id: comp.child_variant_id,
          child_variant_label: comp.child_variant ? `${comp.child_variant.name} ${comp.child_variant.value}` : '',
          quantity: String(parseFloat(comp.quantity)),
        };
      });
      setProdBundleItems(mappedBundleItems);
    } catch (err) {
      console.warn('Gagal memuat detail produk untuk bundling:', err);
    }
  };

  const handleDeleteProduct = (prod: any) => {
    // Use Alert for confirmation
    const { } = require('react-native');
    showAlert(
      'Hapus Produk?',
      `Produk "${prod.name}" akan dihapus secara permanen.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus', style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/products/${prod.id}`);
              showToast('Produk berhasil dihapus!');
              loadData();
            } catch (e: any) {
              showToast('Gagal menghapus produk dari server.');
            }
          }
        }
      ]
    );
  };

  const handleOpenEditCategory = (cat: any) => {
    setEditingCategory(cat);
    setCatName(cat.name || '');
    setCatSlug(cat.slug || '');
    setCatSortOrder(String(cat.sort_order || '0'));
    setCatIsActive(!!cat.is_active);
    setCatDialogVisible(true);
  };

  const handleDeleteCategory = (cat: any) => {
    const { } = require('react-native');
    showAlert(
      'Hapus Kategori?',
      `Kategori "${cat.name}" akan dihapus secara permanen.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus', style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/admin/categories/${cat.id}`);
              showToast('Kategori berhasil dihapus!');
              loadData();
            } catch (e: any) {
              showToast('Gagal menghapus kategori dari server.');
            }
          }
        }
      ]
    );
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const customUrl = await SecureStore.getItemAsync('custom_api_url');
      if (customUrl) {
        const cleanUrl = customUrl.replace('/api', '');
        setBaseUrl(cleanUrl);
      }

      const catRes = await api.get('/admin/categories');
      const catArr = catRes.data.data ? catRes.data.data : catRes.data;
      setCategories(catArr || []);

      try {
        const licRes = await api.get('/admin/license');
        const plan = licRes.data?.plan;
        setLicensePlan(plan || null);
        // Load AI scan quota
        if (licRes.data?.ai_scan) {
          setAiScanQuota(licRes.data.ai_scan);
        }
      } catch (err) {
        console.warn('Gagal memuat info lisensi untuk bundling:', err);
      }

      const prodRes = await api.get('/admin/products?with_stock=1');
      const prodArr = prodRes.data.data ? prodRes.data.data : prodRes.data;
      setProducts(prodArr || []);

      const allProdRes = await api.get('/admin/products?per_page=1000');
      const allProdArr = allProdRes.data.data ? allProdRes.data.data : allProdRes.data;
      setAllProductsForBundle(allProdArr || []);

      const branchRes = await api.get('/admin/branches/all');
      setBranches(branchRes.data || []);
      if (branchRes.data && branchRes.data.length > 0) {
        setProdBranchId(branchRes.data[0].id);
      }

      const unitRes = await api.get('/admin/units/all');
      const loadedUnits = unitRes.data || [];
      loadedUnits.sort((a: any, b: any) => (a.sort_order || 99) - (b.sort_order || 99));
      setUnits(loadedUnits);
    } catch (e: any) {
      console.log('Error loading products or categories:', e);
      setCategories([]);
      setProducts([]);
      setBranches([]);
      setProdBranchId(null);
      setUnits([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    loadBeepSound();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleCreateProduct = async () => {
    if (!prodName || !prodBasePrice || !prodSellPrice) {
      showToast('Mohon lengkapi kolom yang wajib diisi (*)');
      return;
    }
    if (skuCheckResult && !skuCheckResult.available) {
      showToast(`SKU sudah digunakan oleh produk: "${skuCheckResult.product?.name}"`);
      return;
    }
    // Use PUT if editing
    const isEditing = !!editingProduct;

    setSavingProduct(true);
    try {
      const formData = new FormData();
      formData.append('name', prodName);
      if (prodSku) formData.append('sku', prodSku);
      if (prodBarcode) formData.append('barcode', prodBarcode);
      if (prodCategoryId) formData.append('category_id', String(prodCategoryId));
      if (prodUnitId) formData.append('unit_id', String(prodUnitId));
      formData.append('base_price', String(prodBasePrice));
      formData.append('sell_price', String(prodSellPrice));
      if (prodWholesalePrice) formData.append('wholesale_price', String(prodWholesalePrice));
      if (prodWholesaleMinQty) formData.append('wholesale_min_qty', String(prodWholesaleMinQty));
      formData.append('track_stock', prodTrackStock ? '1' : '0');
      formData.append('initial_stock', String(prodInitialStock));
      formData.append('min_stock_alert', String(prodMinStockAlert));
      formData.append('is_active', prodIsActive ? '1' : '0');
      if (prodExpiryDate) formData.append('expiry_date', prodExpiryDate);
      if (prodBranchId) formData.append('branch_id', String(prodBranchId));
      
      formData.append('is_bundle', prodIsBundle ? '1' : '0');
      if (prodIsBundle && prodBundleItems.length > 0) {
        prodBundleItems.forEach((item, index) => {
          if (item.child_product_id) {
            formData.append(`bundle_items[${index}][child_product_id]`, String(item.child_product_id));
            if (item.child_variant_id) {
              formData.append(`bundle_items[${index}][child_variant_id]`, String(item.child_variant_id));
            }
            formData.append(`bundle_items[${index}][quantity]`, String(item.quantity || 1));
          }
        });
      }

      if (prodVariants.length > 0 && !prodIsBundle) {
        prodVariants.forEach((v, index) => {
          if (v.id) {
            formData.append(`variants[${index}][id]`, String(v.id));
          }
          formData.append(`variants[${index}][name]`, v.name);
          formData.append(`variants[${index}][value]`, v.value);
          formData.append(`variants[${index}][base_price]`, String(v.base_price || 0));
          formData.append(`variants[${index}][sell_price]`, String(v.sell_price || 0));
          formData.append(`variants[${index}][track_stock]`, v.track_stock ? '1' : '0');
          formData.append(`variants[${index}][initial_stock]`, String(v.initial_stock || 0));
        });
      }

      if (selectedImageUri) {
        const uriParts = selectedImageUri.split('.');
        const fileType = uriParts[uriParts.length - 1];
        formData.append('image', {
          uri: selectedImageUri,
          name: `product_${Date.now()}.${fileType}`,
          type: `image/${fileType === 'jpg' ? 'jpeg' : fileType}` } as any);
      }

      if (isEditing) {
        formData.append('_method', 'PUT');
        await api.post(`/admin/products/${editingProduct.id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
        showToast('Produk berhasil diperbarui!');
      } else {
        await api.post('/admin/products', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
        showToast('Produk berhasil ditambahkan!');
      }
      setViewMode('list');
      setEditingProduct(null);
      
      // Reset Form
      setProdName('');
      setProdSku('');
      setProdBarcode('');
      setProdBasePrice('');
      setProdSellPrice('');
      setProdWholesalePrice('');
      setProdWholesaleMinQty('');
      setProdCategoryId(null);
      setProdUnitId(null);
      setProdTrackStock(true);
      setProdInitialStock('0');
      setProdMinStockAlert('5');
      setProdExpiryDate('');
      setProdIsActive(true);
      setProdVariants([]);
      setSelectedImageUri(null);
      setSkuCheckResult(null);
      setProdIsBundle(false);
      setProdBundleItems([]);

      loadData();
    } catch (e: any) {
      console.log('Failed saving product:', e);
      showToast(e.response?.data?.message || 'Gagal menyimpan produk ke server.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleCreateCategory = async () => {
    const isEditing = !!editingCategory;
    if (!catName) {
      showToast('Nama kategori wajib diisi!');
      return;
    }

    setSavingCategory(true);
    try {
      const payload = {
        name: catName,
        slug: catSlug || null,
        sort_order: Number(catSortOrder),
        is_active: catIsActive
      };

      let newCatId = null;
      if (isEditing) {
        await api.put(`/admin/categories/${editingCategory.id}`, payload);
        showToast('Kategori berhasil diperbarui!');
      } else {
        const res = await api.post('/admin/categories', payload);
        newCatId = res.data?.category?.id;
        showToast('Kategori berhasil ditambahkan!');
      }
      setCatDialogVisible(false);
      setEditingCategory(null);
      
      setCatName('');
      setCatSlug('');
      setCatSortOrder('0');
      setCatIsActive(true);

      if (newCatId && openedCategoryFromProductForm) {
        setProdCategoryId(newCatId);
        setOpenedCategoryFromProductForm(false);
      }

      loadData();
    } catch (e: any) {
      console.log('Failed saving category:', e);
      showToast(e.response?.data?.message || 'Gagal menyimpan kategori ke server.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleCreateUnit = async () => {
    if (!newUnitName || !newUnitAbbreviation) {
      showToast('Nama dan singkatan satuan wajib diisi!');
      return;
    }
    setSavingUnit(true);
    try {
      const res = await api.post('/admin/units', {
        name: newUnitName,
        abbreviation: newUnitAbbreviation,
        sort_order: 0
      });
      const newUnitId = res.data?.id;
      showToast('Satuan berhasil ditambahkan!');
      setUnitDialogVisible(false);
      setNewUnitName('');
      setNewUnitAbbreviation('');
      await loadData();
      if (newUnitId) setProdUnitId(newUnitId);
    } catch (e: any) {
      console.log('Failed saving unit:', e);
      showToast(e.response?.data?.message || 'Gagal menyimpan satuan.');
    } finally {
      setSavingUnit(false);
    }
  };

  const formatCurrency = (val: any) => {
    if (val === undefined || val === null || val === '') return 'Rp 0';
    const num = Math.round(Number(val));
    if (isNaN(num)) return 'Rp 0';
    const str = String(num).replace(/[^0-9]/g, '');
    const formatted = str.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `Rp ${formatted}`;
  };

  // Format raw number string to thousands separator format (e.g. "15000" -> "15.000")
  const formatInputMoney = (val: string | number) => {
    if (val === undefined || val === null || val === '') return '';
    
    // Convert to string and clean up
    let str = String(val);
    
    // If it has decimal point (e.g. "5000.00"), split by dot and take the integer part
    if (str.includes('.')) {
      str = str.split('.')[0];
    }
    
    // Remove all non-digits
    const cleanStr = str.replace(/[^0-9]/g, '');
    if (!cleanStr) return '';
    
    // Pure regex to add dot thousands separators (Indonesian style)
    return cleanStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  // Convert formatted input value back to clean digit string for sending to backend (e.g. "15.000" -> "15000")
  const parseInputMoney = (val: string) => {
    return val.replace(/[^0-9]/g, '');
  };

  if (loading && products.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadingText}>Memuat produk & kategori...</Text>
      </View>
    );
  }

  const generateSku = () => {
    const generated = 'PRD-' + Math.floor(100000 + Math.random() * 900000);
    setProdSku(generated);
    checkSkuDuplicate(generated, editingProduct?.id);
  };

  const checkSkuDuplicate = (sku: string, excludeId?: number | null) => {
    if (skuDebounceRef.current) clearTimeout(skuDebounceRef.current);
    if (!sku || !sku.trim()) { setSkuCheckResult(null); return; }
    skuDebounceRef.current = setTimeout(async () => {
      setSkuChecking(true);
      try {
        const params: any = { sku: sku.trim() };
        if (excludeId) params.exclude_id = excludeId;
        const res = await api.get('/admin/products/check-sku', { params });
        setSkuCheckResult(res.data);
      } catch { setSkuCheckResult(null); }
      finally { setSkuChecking(false); }
    }, 400);
  };

  const handleSkuScan = () => {
    setSkuScannerOpen(true);
  };

  const calculateMargin = () => {
    const sell = Number(prodSellPrice) || 0;
    const base = Number(prodBasePrice) || 0;
    if (base <= 0) return 0;
    return Math.round(((sell - base) / base) * 100);
  };

  if (loading && products.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadingText}>Memuat produk & kategori...</Text>
      </View>
    );
  }

  // --- VIEW MODE: ADD OR EDIT PRODUCT (100% CUSTOM PAGE RENDER) ---
  if (viewMode === 'add_product' || viewMode === 'edit_product') {
    const margin = calculateMargin();

    return (
      <View style={[styles.container, { backgroundColor: '#FCFBF9' }]}>
        <StatusBar style="dark" />
        
        {/* White Custom Header */}
        <View style={styles.whiteHeader}>
          <TouchableOpacity onPress={() => setViewMode('list')} style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
          </TouchableOpacity>
          <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
            {viewMode === 'edit_product' ? 'Ubah Produk' : 'Tambah Produk Baru'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          {nameSuggestions.length > 0 && (
            <TouchableOpacity
              activeOpacity={1}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 9,
                backgroundColor: 'transparent'
              }}
              onPress={() => setNameSuggestions([])}
            />
          )}
          {/* Info Banner on Required Fields */}
          <View style={{
            marginHorizontal: 16,
            marginTop: 16,
            backgroundColor: '#EFF6FF',
            borderColor: '#BFDBFE',
            borderWidth: 1,
            borderRadius: 12,
            padding: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8
          }}>
            <MaterialCommunityIcons name="information" size={20} color="#1E40AF" />
            <Text style={{
              fontSize: 12,
              fontWeight: '700',
              color: '#1E40AF',
              flex: 1
            }}>
              Keterangan: Kolom dengan tanda bintang (*) wajib diisi (Nama Produk, Harga Modal, Harga Jual).
            </Text>
          </View>
          {/* Photo Picker Custom Dashed Box */}
          <View style={styles.photoPickerContainer}>
            {selectedImageUri ? (
              <View style={{ alignItems: 'center' }}>
                <RNImage source={{ uri: selectedImageUri }} style={styles.dashedPhotoPreview} />
                <View style={styles.photoActionRow}>
                  <TouchableOpacity onPress={takePhoto} style={styles.photoActionBtn} activeOpacity={0.8}>
                    <MaterialCommunityIcons name="camera-retake-outline" size={18} color="#fff" />
                    <Text style={styles.photoActionBtnText}>Ambil Ulang</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setSelectedImageUri(null)} style={[styles.photoActionBtn, { backgroundColor: '#EF4444' }]} activeOpacity={0.8}>
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color="#fff" />
                    <Text style={styles.photoActionBtnText}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.dashedPhotoBox}>
                <Text style={[styles.photoPickerLabel, { marginBottom: 16, fontSize: 13, color: '#8A7A71' }]}>Foto Produk</Text>
                <View style={styles.photoActionRow}>
                  <TouchableOpacity onPress={takePhoto} style={styles.photoActionBtn} activeOpacity={0.8}>
                    <MaterialCommunityIcons name="camera-outline" size={20} color="#fff" />
                    <Text style={styles.photoActionBtnText}>Kamera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={pickFromGallery} style={[styles.photoActionBtn, { backgroundColor: '#6366F1' }]} activeOpacity={0.8}>
                    <MaterialCommunityIcons name="image-outline" size={20} color="#fff" />
                    <Text style={styles.photoActionBtnText}>Galeri</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* AI Scan Trigger Button */}
          <AIScanButton onPress={handleAIScanProduct} scanning={aiScanning} quota={aiScanQuota} />

          {/* Divider sebelum form fields */}
          <View style={{ marginHorizontal: 16, marginTop: 4, marginBottom: 4, height: 1, backgroundColor: '#F0EBE6' }} />

          {/* Form Fields */}
          <View style={[styles.formField, { zIndex: 10, position: 'relative' }]}>
            <Text style={styles.customLabel}>Nama Produk *</Text>
            <RNTextInput
              value={prodName}
              onChangeText={(text) => {
                setProdName(text);
                fetchGlobalSuggestions(text);
              }}
              style={styles.customInput}
              placeholder="Contoh: Kopi Susu Gula Aren"
              placeholderTextColor="#A78B7A"
            />
            {nameSuggestions.length > 0 && (
              <View style={styles.suggestionsContainer}>
                {/* Header Rekomendasi dengan Tombol Tutup */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F2ECE7', backgroundColor: '#FAF7F5', borderTopLeftRadius: 7, borderTopRightRadius: 7 }}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#8A7A71', letterSpacing: 0.5 }}>REKOMENDASI PRODUK GLOBAL</Text>
                  <TouchableOpacity onPress={() => setNameSuggestions([])} style={{ padding: 4 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#f06209' }}>TUTUP</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView nestedScrollEnabled style={{ maxHeight: 200 }}>
                  {nameSuggestions.map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.suggestionItem}
                      onPress={() => handleSelectSuggestion(item)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.suggestionTextRow}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={styles.suggestionName} numberOfLines={1}>{item.name}</Text>
                          {item.sku ? <Text style={styles.suggestionSku}>SKU: {item.sku}</Text> : null}
                        </View>
                        {item.sell_price ? (
                          <Text style={styles.suggestionPrice}>
                            Rp {Math.round(parseFloat(item.sell_price)).toLocaleString('id-ID')}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          {/* SKU Field with Generate & Scan Button */}
          <View style={styles.formField}>
            <Text style={styles.customLabel}>SKU (Stock Keeping Unit)</Text>
            <View style={styles.skuInputRow}>
              <RNTextInput
                value={prodSku}
                onChangeText={(val) => {
                  setProdSku(val);
                  checkSkuDuplicate(val, editingProduct?.id);
                }}
                style={[styles.customInput, { flex: 1, marginRight: 8, marginBottom: 0 }]}
                placeholder="Masukkan atau scan SKU"
                placeholderTextColor="#A78B7A"
              />
              <TouchableOpacity onPress={handleSkuScan} style={[styles.generateBtn, { marginRight: 6 }]} activeOpacity={0.8}>
                <MaterialCommunityIcons name="barcode-scan" size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={generateSku} style={styles.generateBtn} activeOpacity={0.8}>
                <Text style={styles.generateBtnText}>Auto</Text>
              </TouchableOpacity>
            </View>
            {skuChecking && (
              <Text style={{ fontSize: 11, color: '#888', marginTop: 4 }}>⏳ Memeriksa SKU...</Text>
            )}
            {!skuChecking && skuCheckResult && !skuCheckResult.available && (
              <View style={styles.skuErrorBox}>
                <MaterialCommunityIcons name="alert-circle" size={14} color="#EF4444" />
                <Text style={styles.skuErrorText}>
                  SKU sudah dipakai produk{' '}
                  <Text style={{ fontWeight: '700' }}>{`"${skuCheckResult.product?.name}"`}</Text>.
                  Gunakan SKU lain.
                </Text>
              </View>
            )}
          </View>

          {/* Harga Modal & Harga Jual Row */}
          <View style={styles.priceInputRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.customLabel}>Harga Modal *</Text>
              <View style={styles.currencyInputWrapper}>
                <Text style={styles.currencyPrefix}>Rp</Text>
                <RNTextInput
                  value={formatInputMoney(prodBasePrice)}
                  onChangeText={(val) => setProdBasePrice(parseInputMoney(val))}
                  style={styles.currencyInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#A78B7A"
                />
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.customLabel}>Harga Jual *</Text>
              <View style={styles.currencyInputWrapper}>
                <Text style={styles.currencyPrefix}>Rp</Text>
                <RNTextInput
                  value={formatInputMoney(prodSellPrice)}
                  onChangeText={(val) => setProdSellPrice(parseInputMoney(val))}
                  style={styles.currencyInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#A78B7A"
                />
              </View>
            </View>
          </View>

          {/* Harga Grosir */}
          <View style={{ flexDirection: 'row', gap: 12, marginBottom: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customLabel}>Harga Grosir (Opsional)</Text>
              <View style={styles.currencyInputWrapper}>
                <Text style={styles.currencyPrefix}>Rp</Text>
                <RNTextInput
                  value={formatInputMoney(prodWholesalePrice)}
                  onChangeText={(val) => setProdWholesalePrice(parseInputMoney(val))}
                  style={styles.currencyInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#A78B7A"
                />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.customLabel}>Min. Qty Grosir (Opsional)</Text>
              <View style={styles.currencyInputWrapper}>
                <RNTextInput
                  value={prodWholesaleMinQty}
                  onChangeText={(val) => setProdWholesaleMinQty(val.replace(/[^0-9]/g, ''))}
                  style={[styles.currencyInput, { paddingLeft: 12 }]}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#A78B7A"
                />
              </View>
            </View>
          </View>

          {/* Estimasi Margin Profit Box */}
          <View style={styles.marginProfitBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.marginTitle}>Estimasi Margin Profit</Text>
              <Text style={styles.marginSubtitle}>Berdasarkan selisih modal & jual</Text>
            </View>
            <Text style={styles.marginPercentage}>{margin}%</Text>
          </View>

          {/* Kategori Select (Dropdown style) */}
          <View style={styles.selectorSection}>
            <Text style={styles.customLabel}>Kategori Produk</Text>
            <TouchableOpacity
              onPress={() => setFormCategorySelectVisible(true)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#FFF',
                borderWidth: 1.2,
                borderColor: '#F4EAE1',
                borderRadius: 10,
                paddingHorizontal: 14,
                paddingVertical: 12,
                marginBottom: 8 }}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: prodCategoryId === null ? '#A78B7A' : '#2A1C15' }}>
                {prodCategoryId === null
                  ? 'Pilih Kategori Produk'
                  : categories.find(c => c.id === prodCategoryId)?.name || 'Pilih Kategori Produk'}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={18} color="#8A7A71" />
            </TouchableOpacity>
          </View>

          {/* Satuan Horizontal Selector */}
          <View style={styles.selectorSection}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={styles.customLabel}>Satuan</Text>
              <TouchableOpacity
                onPress={() => setUnitDialogVisible(true)}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF5EB', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#F4EAE1' }}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="plus" size={14} color="#f06209" />
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#f06209', marginLeft: 3 }}>Tambah</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScrollContainer}>
              <TouchableOpacity
                style={[styles.formChip, prodUnitId === null && styles.formChipActive]}
                onPress={() => setProdUnitId(null)}
                activeOpacity={0.8}
              >
                <Text style={[styles.formChipText, prodUnitId === null && styles.formChipTextActive]}>
                  Tanpa Satuan
                </Text>
              </TouchableOpacity>
              {units.map((u) => (
                <TouchableOpacity
                  key={u.id}
                  style={[styles.formChip, prodUnitId === u.id && styles.formChipActive]}
                  onPress={() => setProdUnitId(u.id)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.formChipText, prodUnitId === u.id && styles.formChipTextActive]}>
                    {u.abbreviation}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {units.length === 0 && (
              <Text style={{ fontSize: 11, color: '#A78B7A', marginTop: 4, fontStyle: 'italic' }}>
                Belum ada satuan. Klik "+Tambah" untuk membuat satuan baru.
              </Text>
            )}
          </View>

          {/* Produk Bundling / Paket Toggle Switch */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleLeft}>
              <MaterialCommunityIcons name="gift-outline" size={22} color="#D34106" style={{ marginRight: 10 }} />
              <Text style={styles.toggleText}>Produk Bundling / Paket</Text>
            </View>
            <Switch
              value={prodIsBundle}
              onValueChange={(val) => {
                setProdIsBundle(val);
                if (val) {
                  setProdTrackStock(false);
                }
              }}
              disabled={licensePlan && !licensePlan.has_product_bundling}
              trackColor={{ false: '#E2D8D0', true: '#F9D1C5' }}
              thumbColor={prodIsBundle ? '#D34106' : '#C4B4A9'}
            />
          </View>

          {licensePlan && !licensePlan.has_product_bundling && (
            <Text style={{ fontSize: 11, color: '#EF4444', marginTop: -8, marginBottom: 12, paddingLeft: 32, fontStyle: 'italic' }}>
              Fitur produk bundling tidak tersedia pada paket lisensi Anda. Silakan upgrade lisensi Anda.
            </Text>
          )}

          {!prodIsBundle && (
            <View style={styles.toggleRow}>
              <View style={styles.toggleLeft}>
                <MaterialCommunityIcons name="package-variant-closed" size={22} color="#D34106" style={{ marginRight: 10 }} />
                <Text style={styles.toggleText}>Lacak Stok Produk</Text>
              </View>
              <Switch
                value={prodTrackStock}
                onValueChange={setProdTrackStock}
                trackColor={{ false: '#E2D8D0', true: '#F9D1C5' }}
                thumbColor={prodTrackStock ? '#D34106' : '#C4B4A9'}
              />
            </View>
          )}

          {prodTrackStock && !prodIsBundle && (
            <View style={[styles.priceInputRow, { marginTop: 10 }]}>
              {editingProduct ? (
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.customLabel}>Pembaruan Stok</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setProdDialogVisible(false);
                      router.push({
                        pathname: '/(tabs)/inventory',
                        params: { adjustProductId: String(editingProduct?.id ?? '') }
                      });
                    }}
                    style={{
                      height: 44,
                      backgroundColor: '#FEF0ED',
                      borderRadius: 8,
                      borderWidth: 1.2,
                      borderColor: '#F9D1C5',
                      justifyContent: 'center',
                      alignItems: 'center',
                      flexDirection: 'row',
                      gap: 6
                    }}
                  >
                    <MaterialCommunityIcons name="dolly" size={16} color={BRAND} />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: BRAND }}>Kelola Stok</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.customLabel}>Stok Awal Cabang</Text>
                  <RNTextInput
                    value={prodInitialStock}
                    onChangeText={setProdInitialStock}
                    style={styles.customInput}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#A78B7A"
                  />
                </View>
              )}

              <View style={{ flex: 1 }}>
                <Text style={styles.customLabel}>Stok Minimum Alert</Text>
                <RNTextInput
                  value={prodMinStockAlert}
                  onChangeText={setProdMinStockAlert}
                  style={styles.customInput}
                  keyboardType="numeric"
                  placeholder="5"
                  placeholderTextColor="#A78B7A"
                />
              </View>
            </View>
          )}

          {/* Tanggal Kadaluarsa */}
          <View style={{ marginBottom: 12 }}>
            <Text style={styles.customLabel}>Tanggal Kadaluarsa</Text>
            <TouchableOpacity onPress={() => setShowDatePicker(true)} activeOpacity={0.8}>
              <View pointerEvents="none">
                <RNTextInput
                  value={prodExpiryDate}
                  style={styles.customInput}
                  placeholder="Pilih tanggal kadaluarsa"
                  placeholderTextColor="#A78B7A"
                  editable={false}
                />
              </View>
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={prodExpiryDate ? new Date(prodExpiryDate) : new Date()}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) {
                    const yyyy = selectedDate.getFullYear();
                    const mm = String(selectedDate.getMonth() + 1).padStart(2, '0');
                    const dd = String(selectedDate.getDate()).padStart(2, '0');
                    setProdExpiryDate(`${yyyy}-${mm}-${dd}`);
                  }
                }}
              />
            )}

            {prodExpiryDate ? (
              <TouchableOpacity onPress={() => setProdExpiryDate('')} style={{ marginTop: 4, alignSelf: 'flex-end' }}>
                <Text style={{ fontSize: 12, color: '#9CA3AF' }}>Hapus tanggal</Text>
              </TouchableOpacity>
            ) : null}
            {prodExpiryDate && (() => {
              const d = new Date(prodExpiryDate);
              const today = new Date();
              const daysLeft = Math.floor((d.getTime() - today.getTime()) / (1000*60*60*24));
              const fmt = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
              if (!isNaN(d.getTime())) {
                if (daysLeft < 0) {
                  return (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                      <MaterialCommunityIcons name="alert-circle" size={14} color="#EF4444" />
                      <Text style={{ fontSize: 12, color: '#EF4444', fontWeight: '600' }}>Produk ini sudah kadaluarsa ({fmt})</Text>
                    </View>
                  );
                }
                if (daysLeft <= 30) {
                  return (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                      <MaterialCommunityIcons name="clock-alert-outline" size={14} color="#F59E0B" />
                      <Text style={{ fontSize: 12, color: '#F59E0B', fontWeight: '600' }}>Akan kadaluarsa dalam {daysLeft} hari ({fmt})</Text>
                    </View>
                  );
                }
                return (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <MaterialCommunityIcons name="check-circle-outline" size={14} color="#10B981" />
                    <Text style={{ fontSize: 12, color: '#10B981', fontWeight: '600' }}>Kadaluarsa: {fmt}</Text>
                  </View>
                );
              }
              return null;
            })()}
          </View>

          {/* Status Produk Aktif Toggle Switch */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleLeft}>
              <MaterialCommunityIcons name="check-circle-outline" size={22} color="#D34106" style={{ marginRight: 10 }} />
              <Text style={styles.toggleText}>Status Produk Aktif</Text>
            </View>
            <Switch
              value={prodIsActive}
              onValueChange={setProdIsActive}
              trackColor={{ false: '#E2D8D0', true: '#F9D1C5' }}
              thumbColor={prodIsActive ? '#D34106' : '#C4B4A9'}
            />
          </View>

          {/* ── SECTION BUNDLING PRODUK (PAKET) ── */}
          {prodIsBundle && (
            <View>
              <View style={styles.variantSectionHeader}>
                <Text style={styles.variantSectionTitle}>Komponen Paket / Bundling</Text>
                <Text style={styles.variantSectionSubtitle}>
                  Tentukan produk-produk fisik penyusun paket bundling ini.
                </Text>
              </View>

              {prodBundleItems.map((item, index) => (
                <View key={index} style={styles.variantCard}>
                  <View style={styles.variantCardHeader}>
                    <Text style={styles.variantCardNumber}>Komponen #{index + 1}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        const updated = prodBundleItems.filter((_, idx) => idx !== index);
                        setProdBundleItems(updated);
                      }}
                      style={styles.variantRemoveBtn}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>

                  <View style={{ gap: 10 }}>
                    {/* Select Product Trigger */}
                    <View>
                      <Text style={styles.customLabel}>Pilih Produk *</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setActiveBundleItemIndex(index);
                          setBundleProductPickerVisible(true);
                        }}
                        style={[styles.customInput, { justifyContent: 'center' }]}
                      >
                        <Text style={{ color: item.child_product_id ? '#1E293B' : '#A78B7A', fontWeight: '600' }}>
                          {item.child_product_name || 'Ketuk untuk memilih produk...'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Select Variant Trigger (if product has variants) */}
                    {item.child_product_variants && item.child_product_variants.length > 0 && (
                      <View>
                        <Text style={styles.customLabel}>Pilih Varian (Jika Ada)</Text>
                        <TouchableOpacity
                          onPress={() => {
                            setActiveBundleItemIndex(index);
                            setActiveBundleItemVariants(item.child_product_variants || []);
                            setBundleVariantPickerVisible(true);
                          }}
                          style={[styles.customInput, { justifyContent: 'center' }]}
                        >
                          <Text style={{ color: item.child_variant_id ? '#1E293B' : '#A78B7A', fontWeight: '600' }}>
                            {item.child_variant_label || 'Pilih varian...'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Quantity Input */}
                    <View>
                      <Text style={styles.customLabel}>Jumlah *</Text>
                      <RNTextInput
                        value={item.quantity}
                        onChangeText={(val) => {
                          const updated = [...prodBundleItems];
                          updated[index] = { ...updated[index], quantity: val };
                          setProdBundleItems(updated);
                        }}
                        style={styles.customInput}
                        keyboardType="numeric"
                        placeholder="1"
                        placeholderTextColor="#A78B7A"
                      />
                    </View>
                  </View>
                </View>
              ))}

              <TouchableOpacity
                onPress={() => {
                  setProdBundleItems([
                    ...prodBundleItems,
                    {
                      child_product_id: null,
                      child_product_name: '',
                      child_product_variants: [],
                      child_variant_id: null,
                      child_variant_label: '',
                      quantity: '1',
                    }
                  ]);
                }}
                style={styles.variantAddBtn}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="plus" size={20} color="#f06209" style={{ marginRight: 6 }} />
                <Text style={styles.variantAddBtnText}>Tambah Produk Penyusun</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── SECTION VARIAN PRODUK (OPSIONAL) ── */}
          {!prodIsBundle && (
            <View>
              <View style={styles.variantSectionHeader}>
                <Text style={styles.variantSectionTitle}>Varian / Variasi Produk</Text>
                <Text style={styles.variantSectionSubtitle}>
                  Opsional - untuk produk yang memiliki ukuran, warna, rasa, dsb.
                </Text>
              </View>

              {prodVariants.map((v, index) => (
                <View key={index} style={styles.variantCard}>
                  <View style={styles.variantCardHeader}>
                    <Text style={styles.variantCardNumber}>Varian #{index + 1}</Text>
                    <TouchableOpacity onPress={() => handleRemoveVariant(index)} style={styles.variantRemoveBtn}>
                      <MaterialCommunityIcons name="trash-can-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.priceInputRow}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={styles.customLabel}>Nama Varian *</Text>
                      <RNTextInput
                        value={v.name}
                        onChangeText={(val) => handleUpdateVariant(index, 'name', val)}
                        style={styles.customInput}
                        placeholder="Cth: Ukuran"
                        placeholderTextColor="#A78B7A"
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.customLabel}>Nilai Varian *</Text>
                      <RNTextInput
                        value={v.value}
                        onChangeText={(val) => handleUpdateVariant(index, 'value', val)}
                        style={styles.customInput}
                        placeholder="Cth: L, XL, M"
                        placeholderTextColor="#A78B7A"
                      />
                    </View>
                  </View>

                  <View style={styles.priceInputRow}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={styles.customLabel}>Harga Modal Tambahan</Text>
                      <View style={styles.currencyInputWrapper}>
                        <Text style={styles.currencyPrefix}>Rp</Text>
                        <RNTextInput
                          value={formatInputMoney(v.base_price)}
                          onChangeText={(val) => handleUpdateVariant(index, 'base_price', parseInputMoney(val))}
                          style={styles.currencyInput}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor="#A78B7A"
                        />
                      </View>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.customLabel}>Harga Jual Tambahan</Text>
                      <View style={styles.currencyInputWrapper}>
                        <Text style={styles.currencyPrefix}>Rp</Text>
                        <RNTextInput
                          value={formatInputMoney(v.sell_price)}
                          onChangeText={(val) => handleUpdateVariant(index, 'sell_price', parseInputMoney(val))}
                          style={styles.currencyInput}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor="#A78B7A"
                        />
                      </View>
                    </View>
                  </View>

                  <View style={styles.variantSwitchRow}>
                    <Text style={styles.variantSwitchLabel}>Lacak Stok Varian ini</Text>
                    <Switch
                      value={!!v.track_stock}
                      onValueChange={(val) => handleUpdateVariant(index, 'track_stock', val)}
                      trackColor={{ false: '#E2D8D0', true: '#F9D1C5' }}
                      thumbColor={v.track_stock ? '#D34106' : '#C4B4A9'}
                    />
                  </View>

                  {/* Tampilkan Stok Awal Varian hanya jika Lacak Stok aktif DAN sedang membuat produk baru */}
                  {!!v.track_stock && !editingProduct && (
                    <View style={{ marginTop: 8 }}>
                      <Text style={styles.customLabel}>Stok Awal Varian</Text>
                      <RNTextInput
                        value={String(v.initial_stock || '0')}
                        onChangeText={(val) => handleUpdateVariant(index, 'initial_stock', val)}
                        style={styles.customInput}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#A78B7A"
                      />
                    </View>
                  )}
                </View>
              ))}

              <TouchableOpacity onPress={handleAddVariant} style={styles.variantAddBtn} activeOpacity={0.8}>
                <MaterialCommunityIcons name="plus" size={20} color="#f06209" style={{ marginRight: 6 }} />
                <Text style={styles.variantAddBtnText}>Tambah Varian Baru</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Sticky Action Footer */}
        <View style={styles.stickyFooter}>
          <TouchableOpacity onPress={() => setViewMode('list')} style={styles.footerCancelBtn} activeOpacity={0.8}>
            <Text style={styles.footerCancelBtnText}>Batal</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleCreateProduct} style={styles.footerSaveBtn} activeOpacity={0.8} disabled={savingProduct}>
            {savingProduct ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.footerSaveBtnText}>Simpan Produk</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Camera scanner modal for SKU barcode scan */}
        <RNModal
          visible={skuScannerOpen}
          animationType="slide"
          onRequestClose={() => setSkuScannerOpen(false)}
        >
          <View style={styles.scannerModalContainer}>
            {!cameraPermission ? (
              <View style={styles.permissionFallback}>
                <ActivityIndicator size="large" color="#f06209" />
                <Text style={[styles.permissionDesc, { marginTop: 12, color: '#A78B7A' }]}>Memuat status kamera...</Text>
              </View>
            ) : cameraPermission.granted ? (
              <>
                <CameraView
                  style={StyleSheet.absoluteFillObject}
                  facing={skuCameraFacing}
                  enableTorch={skuTorchEnabled}
                  barcodeScannerSettings={{
                    barcodeTypes: ['qr', 'ean13', 'ean8', 'code128', 'code39', 'upc_a', 'upc_e'] }}
                  onBarcodeScanned={({ data }) => {
                    if (data) {
                      Vibration.vibrate(100);
                      playBeepSound();
                      setProdSku(data);
                      checkSkuDuplicate(data, editingProduct?.id);
                      setTimeout(() => {
                        setSkuScannerOpen(false);
                      }, 150);
                      showToast(`Barcode terdeteksi: ${data}`);
                    }
                  }}
                />
                <View style={styles.scannerOverlay}>
                  <View style={styles.scannerTargetBox}>
                    <View style={styles.scannerTargetLine} />
                  </View>
                  <Text style={styles.scannerInstructionText}>
                    Arahkan kamera ke barcode produk
                  </Text>
                  
                  {/* Action buttons row */}
                  <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: 20 }}>
                    {/* Flip Camera Button */}
                    <TouchableOpacity
                      style={[styles.scannerFlipButton, { flex: 1, marginTop: 0 }]}
                      onPress={() => setSkuCameraFacing(f => f === 'back' ? 'front' : 'back')}
                    >
                      <MaterialCommunityIcons name="camera-flip-outline" size={20} color="#ffffff" />
                      <Text style={[styles.scannerFlipButtonText, { fontSize: 11 }]}>
                        {skuCameraFacing === 'back' ? 'Kamera Depan' : 'Kamera Belakang'}
                      </Text>
                    </TouchableOpacity>

                    {/* Toggle Flash/Torch Button */}
                    <TouchableOpacity
                      style={[styles.scannerFlipButton, { flex: 1, marginTop: 0, backgroundColor: skuTorchEnabled ? BRAND : '#374151' }]}
                      onPress={() => setSkuTorchEnabled(t => !t)}
                    >
                      <MaterialCommunityIcons name={skuTorchEnabled ? "flash" : "flash-off"} size={20} color="#ffffff" />
                      <Text style={[styles.scannerFlipButtonText, { fontSize: 11 }]}>
                        {skuTorchEnabled ? 'Flash ON' : 'Flash OFF'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.scannerCloseButton}
                    onPress={() => {
                      setSkuScannerOpen(false);
                      setSkuTorchEnabled(false); // reset
                    }}
                  >
                    <Text style={styles.scannerCloseButtonText}>Batal</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <View style={styles.permissionFallback}>
                <MaterialCommunityIcons name="camera-off" size={64} color="#f06209" style={{ marginBottom: 16 }} />
                <Text style={styles.permissionTitle}>Akses Kamera Diperlukan</Text>
                <Text style={styles.permissionDesc}>
                  Aplikasi membutuhkan izin akses kamera untuk memindai barcode produk. Silakan aktifkan izin kamera.
                </Text>
                <TouchableOpacity style={styles.permissionBtn} onPress={requestCameraPermission}>
                  <Text style={styles.permissionBtnText}>Izinkan Kamera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.scannerCloseButton, { marginTop: 20 }]}
                  onPress={() => setSkuScannerOpen(false)}
                >
                  <Text style={styles.scannerCloseButtonText}>Batal</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </RNModal>

        {/* dialog for Add Category (when in Add Product view mode) */}
        <CategoryFormModal
          visible={catDialogVisible}
          editingCategory={editingCategory}
          onClose={() => setCatDialogVisible(false)}
          onSaveSuccess={(newCatId) => {
            if (newCatId && openedCategoryFromProductForm) {
              setProdCategoryId(newCatId);
              setOpenedCategoryFromProductForm(false);
            }
            loadData();
          }}
          showToast={showToast}
        />

          {/* AI Scanning Modal Overlay */}
          <Portal>
            <Dialog visible={aiScanning} dismissable={false} style={[styles.dialog, { paddingVertical: 20 }]}>
              <Dialog.Content style={{ alignItems: 'center', gap: 14 }}>
                <ActivityIndicator size="large" color={BRAND} />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#2A1C15', textAlign: 'center' }}>
                  AI InKasir sedang menganalisis foto produk...
                </Text>
                <Text style={{ fontSize: 12, color: '#8A7A71', textAlign: 'center' }}>
                  Harap tunggu sebentar
                </Text>
              </Dialog.Content>
            </Dialog>
          </Portal>

        {/* ── UNIT DIALOG ── */}
        <Portal>
          <Dialog visible={unitDialogVisible} onDismiss={() => setUnitDialogVisible(false)} style={styles.dialog}>
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Tambah Satuan Baru</Text>
              </View>
              <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
                <Text style={styles.inputLabel}>Nama Satuan * (contoh: Kilogram)</Text>
                <RNTextInput
                  value={newUnitName}
                  onChangeText={setNewUnitName}
                  style={styles.textInput}
                  placeholder="Kilogram, Karton, Lusin..."
                  placeholderTextColor="#CBD5E1"
                />
                <Text style={styles.inputLabel}>Singkatan * (contoh: kg)</Text>
                <RNTextInput
                  value={newUnitAbbreviation}
                  onChangeText={setNewUnitAbbreviation}
                  style={styles.textInput}
                  placeholder="kg, pcs, lsn..."
                  placeholderTextColor="#CBD5E1"
                  autoCapitalize="none"
                />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 4 }}>
                <Button textColor="#64748B" onPress={() => setUnitDialogVisible(false)}>Batal</Button>
                <Button loading={savingUnit} disabled={savingUnit} textColor="#10B981" onPress={handleCreateUnit}>
                  Simpan Satuan
                </Button>
              </View>
            </View>
          </Dialog>
        </Portal>

        {/* ── CUSTOM PREMIUM DATE PICKER FOR PRODUCT EXPIRY ── */}
        <Portal>
          <Dialog visible={customDatePickerOpen} onDismiss={() => setCustomDatePickerOpen(false)} style={styles.dialog}>
            <View style={{ paddingVertical: 12 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
                <Text style={styles.dialogTitle}>Pilih Tanggal Kadaluarsa</Text>
              </View>

              <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
                {/* Day selection */}
                <Text style={styles.inputLabel}>Tanggal (Hari)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                  {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => (
                    <TouchableOpacity
                      key={d}
                      style={[styles.pickerItem, selDay === d && styles.pickerItemActive]}
                      onPress={() => setSelDay(d)}
                    >
                      <Text style={[styles.pickerItemText, selDay === d && styles.pickerItemTextActive]}>{d}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Month selection */}
                <Text style={styles.inputLabel}>Bulan</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                  {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => {
                    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[styles.pickerItem, selMonth === m && styles.pickerItemActive]}
                        onPress={() => setSelMonth(m)}
                      >
                        <Text style={[styles.pickerItemText, selMonth === m && styles.pickerItemTextActive]}>
                          {monthNames[parseInt(m, 10) - 1]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* Year selection */}
                <Text style={styles.inputLabel}>Tahun</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                  {['2025', '2026', '2027', '2028', '2029', '2030', '2031', '2032', '2033', '2034', '2035'].map((y) => (
                    <TouchableOpacity
                      key={y}
                      style={[styles.pickerItem, selYear === y && styles.pickerItemActive]}
                      onPress={() => setSelYear(y)}
                    >
                      <Text style={[styles.pickerItemText, selYear === y && styles.pickerItemTextActive]}>{y}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 4 }}>
                <Button textColor="#64748B" onPress={() => setCustomDatePickerOpen(false)}>Batal</Button>
                <Button textColor={BRAND} onPress={confirmDateSelection}>Pilih</Button>
              </View>
            </View>
          </Dialog>
        </Portal>

        {/* dialog for Select Bundle Component Product */}
        <Portal>
          <Dialog
            visible={bundleProductPickerVisible}
            onDismiss={() => {
              setBundleProductPickerVisible(false);
              setCategorySearchQuery('');
            }}
            style={styles.dialog}
          >
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Pilih Produk Komponen</Text>
              </View>

              <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#F1F5F9',
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  height: 40
                }}>
                  <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
                  <RNTextInput
                    placeholder="Cari produk..."
                    value={categorySearchQuery}
                    onChangeText={setCategorySearchQuery}
                    style={{ flex: 1, marginLeft: 8, fontSize: 13, color: '#1E293B', fontWeight: '600' }}
                    placeholderTextColor="#A78B7A"
                  />
                </View>
              </View>

              <ScrollView style={{ maxHeight: 300 }}>
                {allProductsForBundle
                  .filter(p => p.id !== editingProduct?.id)
                  .filter(p => p.name.toLowerCase().includes(categorySearchQuery.toLowerCase()))
                  .map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={{
                        paddingVertical: 12,
                        paddingHorizontal: 20,
                        borderBottomWidth: 1,
                        borderBottomColor: '#F1F5F9',
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                      onPress={() => {
                        if (activeBundleItemIndex !== null) {
                          const updated = [...prodBundleItems];
                          updated[activeBundleItemIndex] = {
                            ...updated[activeBundleItemIndex],
                            child_product_id: p.id,
                            child_product_name: p.name,
                            child_product_variants: p.variants || [],
                            child_variant_id: null,
                            child_variant_label: '',
                          };
                          setProdBundleItems(updated);
                        }
                        setBundleProductPickerVisible(false);
                        setCategorySearchQuery('');
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155' }}>
                        {p.name}
                      </Text>
                      {p.sku ? (
                        <Text style={{ fontSize: 11, color: '#64748B' }}>
                          {p.sku}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          </Dialog>
        </Portal>

        {/* dialog for Select Bundle Component Variant */}
        <Portal>
          <Dialog
            visible={bundleVariantPickerVisible}
            onDismiss={() => setBundleVariantPickerVisible(false)}
            style={styles.dialog}
          >
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Pilih Varian Komponen</Text>
              </View>

              <ScrollView style={{ maxHeight: 300 }}>
                {activeBundleItemVariants.map((v) => (
                  <TouchableOpacity
                    key={v.id}
                    style={{
                      paddingVertical: 12,
                      paddingHorizontal: 20,
                      borderBottomWidth: 1,
                      borderBottomColor: '#F1F5F9',
                    }}
                    onPress={() => {
                      if (activeBundleItemIndex !== null) {
                        const updated = [...prodBundleItems];
                        updated[activeBundleItemIndex] = {
                          ...updated[activeBundleItemIndex],
                          child_variant_id: v.id,
                          child_variant_label: `${v.name} ${v.value}`,
                        };
                        setProdBundleItems(updated);
                      }
                      setBundleVariantPickerVisible(false);
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155' }}>
                      {v.name} {v.value}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </Dialog>
        </Portal>

        {/* dialog for Select Category in Add/Edit Form */}
        <Portal>
          <Dialog
            visible={formCategorySelectVisible}
            onDismiss={() => {
              setFormCategorySelectVisible(false);
              setCategorySearchQuery('');
            }}
            style={styles.dialog}
          >
            <View style={{ paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Pilih Kategori Produk</Text>
              </View>

              {/* Search bar dalam modal kategori */}
              <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: '#F1F5F9',
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  height: 40
                }}>
                  <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
                  <StableTextInput
                    placeholder="Cari kategori..."
                    value={categorySearchQuery}
                    onChangeText={setCategorySearchQuery}
                    style={{ flex: 1, marginLeft: 8, fontSize: 13, color: '#1E293B', fontWeight: '600' }}
                    placeholderTextColor="#A78B7A"
                  />
                  {categorySearchQuery ? (
                    <TouchableOpacity onPress={() => setCategorySearchQuery('')}>
                      <MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
                <ScrollView style={{ maxHeight: 260 }}>
                  {/* Opsi tambah kategori baru langsung */}
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingVertical: 12,
                      borderBottomWidth: 0.8,
                      borderBottomColor: '#F1F5F9' }}
                    onPress={() => {
                      setFormCategorySelectVisible(false);
                      setCategorySearchQuery('');
                      setEditingCategory(null);
                      setCatName('');
                      setCatSlug('');
                      setCatSortOrder('0');
                      setCatIsActive(true);
                      setOpenedCategoryFromProductForm(true);
                      setCatDialogVisible(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="plus" size={18} color="#10B981" />
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#10B981' }}>
                      + Buat Kategori Baru
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 12,
                      borderBottomWidth: 0.8,
                      borderBottomColor: '#F1F5F9' }}
                    onPress={() => {
                      setProdCategoryId(null);
                      setFormCategorySelectVisible(false);
                      setCategorySearchQuery('');
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: 13, fontWeight: prodCategoryId === null ? '900' : '600', color: prodCategoryId === null ? BRAND : '#475569' }}>
                      Tanpa Kategori (Umum)
                    </Text>
                    {prodCategoryId === null && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                  </TouchableOpacity>

                  {categories
                    .filter((c: any) =>
                      !categorySearchQuery ||
                      c.name.toLowerCase().includes(categorySearchQuery.toLowerCase())
                    )
                    .map((c) => {
                      const active = prodCategoryId === c.id;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingVertical: 12,
                            borderBottomWidth: 0.8,
                            borderBottomColor: '#F1F5F9' }}
                          onPress={() => {
                            setProdCategoryId(c.id);
                            setFormCategorySelectVisible(false);
                            setCategorySearchQuery('');
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={{ fontSize: 13, fontWeight: active ? '900' : '600', color: active ? BRAND : '#475569' }}>
                            {c.name}
                          </Text>
                          {active && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12 }}>
                <Button
                  textColor={BRAND}
                  onPress={() => {
                    setFormCategorySelectVisible(false);
                    setCategorySearchQuery('');
                  }}
                >
                  Tutup
                </Button>
              </View>
            </View>
          </Dialog>
        </Portal>
      </View>
    );
  }

  // --- VIEW MODE: LIST PRODUCT & CATEGORY (100% MATCHING USER MOCKUP) ---
  return (
    <View style={[styles.container, { backgroundColor: '#FDFCFB' }]}>
      <StatusBar style="dark" />

      {/* Premium White Header */}
      <View style={styles.whiteHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#f06209" />
        </TouchableOpacity>
        <Text style={[styles.whiteHeaderTitle, { color: '#f06209', fontWeight: '900' }]}>
          Kelola Produk
        </Text>
        <TouchableOpacity
          onPress={() => router.push('/poster-generator' as any)}
          style={{
            width: 40, height: 40,
            borderRadius: 12,
            backgroundColor: '#FAF5FF',
            borderWidth: 1.2,
            borderColor: '#E9D5FF',
            justifyContent: 'center',
            alignItems: 'center',
          }}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="auto-fix" size={20} color="#7c3aed" />
        </TouchableOpacity>
      </View>


      {/* Top Segmented Tab Switcher: Produk vs Kategori */}
      <View style={{
        flexDirection: 'row',
        backgroundColor: '#FFF',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#F4EAE1',
        gap: 10,
      }}>
        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: activeTab === 'products' ? BRAND : '#F7F7F7',
            alignItems: 'center',
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 6,
          }}
          onPress={() => setActiveTab('products')}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="package-variant-closed"
            size={18}
            color={activeTab === 'products' ? '#FFF' : '#64748B'}
          />
          <Text style={{
            fontSize: 13,
            fontWeight: '800',
            color: activeTab === 'products' ? '#FFF' : '#64748B',
          }}>
            Daftar Produk ({products.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: activeTab === 'categories' ? BRAND : '#F7F7F7',
            alignItems: 'center',
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 6,
          }}
          onPress={() => setActiveTab('categories')}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="shape-outline"
            size={18}
            color={activeTab === 'categories' ? '#FFF' : '#64748B'}
          />
          <Text style={{
            fontSize: 13,
            fontWeight: '800',
            color: activeTab === 'categories' ? '#FFF' : '#64748B',
          }}>
            Kategori ({categories.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'products' && (
        <View style={styles.listSubHeader}>
          {/* Customized Search Input & Filter Button */}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <View style={[styles.customSearchContainer, { flex: 1 }]}>
              <MaterialCommunityIcons name="magnify" size={22} color="#8A7A71" />
              <RNTextInput
                placeholder="Cari nama produk atau SKU..."
                value={searchText}
                onChangeText={setSearchText}
                style={styles.customSearchInput}
                placeholderTextColor="#A78B7A"
              />
              {searchText ? (
                <TouchableOpacity onPress={() => setSearchText('')}>
                  <MaterialCommunityIcons name="close-circle" size={18} color="#8A7A71" />
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => setFilterModalVisible(true)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: '#FFF',
                borderWidth: 1.2,
                borderColor: '#F4EAE1',
                justifyContent: 'center',
                alignItems: 'center' }}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="tune"
                size={20}
                color={
                  filterStatus !== 'all' || filterStock !== 'all' || filterSort !== 'name_asc'
                    ? BRAND
                    : '#8A7A71'
                }
              />
              {(filterStatus !== 'all' || filterStock !== 'all' || filterSort !== 'name_asc') && (
                <View
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 2,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: BRAND }}
                />
              )}
            </TouchableOpacity>
          </View>

          {/* Kategori Selector - Select Dropdown Style */}
          <TouchableOpacity
            onPress={() => setCategorySelectVisible(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#FFF',
              borderWidth: 1.2,
              borderColor: '#F4EAE1',
              borderRadius: 10,
              paddingHorizontal: 14,
              paddingVertical: 10,
              marginBottom: 4 }}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="folder-outline" size={18} color={BRAND} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A1C15' }}>
                Kategori: {selectedListCategoryId === null
                  ? 'Semua Kategori'
                  : categories.find(c => c.id === selectedListCategoryId)?.name || 'Kategori'}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-down" size={18} color="#8A7A71" />
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#f06209']} tintColor="#f06209" />}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'products' ? (
          <View style={{ paddingTop: 8, paddingBottom: 100 }}>
            {/* Expiry Alert Banners */}
            {(() => {
              const today = new Date();
              const expired = products.filter((p: any) => p.expiry_date && new Date(p.expiry_date) < today);
              const nearExpiry = products.filter((p: any) => {
                if (!p.expiry_date) return false;
                const d = Math.floor((new Date(p.expiry_date).getTime() - today.getTime()) / (1000*60*60*24));
                return d >= 0 && d <= 30;
              });
              return (
                <>
                  {expired.length > 0 && !hideExpiredAlert && (
                    <View style={{
                      backgroundColor: '#FEE2E2',
                      borderColor: '#FCA5A5',
                      borderWidth: 1.2,
                      borderRadius: 12,
                      padding: 14,
                      marginBottom: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      position: 'relative'
                    }}>
                      <MaterialCommunityIcons name="alert-outline" size={22} color="#EF4444" />
                      <View style={{ flex: 1, paddingRight: 20 }}>
                        <Text style={{ color: '#991B1B', fontWeight: 'bold', fontSize: 13, lineHeight: 18 }}>Kadaluarsa</Text>
                        <Text style={{ color: '#7F1D1D', fontSize: 12, marginTop: 2, lineHeight: 16 }}>
                          {expired.length} Produk telah kadaluarsa. Segera tarik dari rak.
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => setHideExpiredAlert(true)} style={{ position: 'absolute', right: 12, top: 14 }}>
                        <MaterialCommunityIcons name="close" size={18} color="#991B1B" />
                      </TouchableOpacity>
                    </View>
                  )}
                  {nearExpiry.length > 0 && !hideNearExpiryAlert && (
                    <View style={{
                      backgroundColor: '#FFF7ED',
                      borderColor: '#FFD8A8',
                      borderWidth: 1.2,
                      borderRadius: 12,
                      padding: 14,
                      marginBottom: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      position: 'relative'
                    }}>
                      <MaterialCommunityIcons name="alert-circle-outline" size={22} color="#F59E0B" />
                      <View style={{ flex: 1, paddingRight: 20 }}>
                        <Text style={{ color: '#C2410C', fontWeight: 'bold', fontSize: 13, lineHeight: 18 }}>Akan Kadaluarsa</Text>
                        <Text style={{ color: '#7C2D12', fontSize: 12, marginTop: 2, lineHeight: 16 }}>
                          {nearExpiry.length} Produk akan kadaluarsa dalam 30 hari ke depan.
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => setHideNearExpiryAlert(true)} style={{ position: 'absolute', right: 12, top: 14 }}>
                        <MaterialCommunityIcons name="close" size={18} color="#C2410C" />
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              );
            })()}
            {products
              .filter(p =>
                (!searchText ||
                  p.name.toLowerCase().includes(searchText.toLowerCase()) ||
                  (p.sku || '').toLowerCase().includes(searchText.toLowerCase())) &&
                (selectedListCategoryId === null ||
                  p.category_id === selectedListCategoryId ||
                  p.category?.id === selectedListCategoryId) &&
                (filterStatus === 'all' ||
                  (filterStatus === 'active' && p.is_active) ||
                  (filterStatus === 'inactive' && !p.is_active)) &&
                (filterStock === 'all' ||
                  (filterStock === 'tracked' && p.track_stock) ||
                  (filterStock === 'untracked' && !p.track_stock))
              )
              .sort((a, b) => {
                if (filterSort === 'name_asc') return a.name.localeCompare(b.name);
                if (filterSort === 'name_desc') return b.name.localeCompare(a.name);
                if (filterSort === 'price_asc') return Number(a.sell_price || 0) - Number(b.sell_price || 0);
                if (filterSort === 'price_desc') return Number(b.sell_price || 0) - Number(a.sell_price || 0);
                if (filterSort === 'stock_asc') {
                  const stockA = a.track_stock ? (a.stocks || []).reduce((sum: number, s: any) => sum + Number(s.quantity || 0), 0) : 99999;
                  const stockB = b.track_stock ? (b.stocks || []).reduce((sum: number, s: any) => sum + Number(s.quantity || 0), 0) : 99999;
                  return stockA - stockB;
                }
                return 0;
              })
              .map((prod) => (
                <View key={prod.id} style={styles.mockupCard}>
                  <TouchableOpacity onPress={() => handleOpenProductDetail(prod)} activeOpacity={0.8} style={styles.mockupCardPressable}>
                    <View style={styles.mockupCardLeft}>
                      {prod.image ? (
                        <RNImage source={{ uri: getImageUrl(prod.image) }} style={styles.mockupThumbnail} />
                      ) : (() => {
                        const colors = getProductPlaceholderColors(prod.name);
                        return (
                          <View style={[styles.mockupThumbnail, { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }]}>
                            <Text style={{ fontSize: 18, fontWeight: '900', color: colors.text, letterSpacing: 1 }}>
                              {getProductAbbreviation(prod.name)}
                            </Text>
                          </View>
                        );
                      })()}
                      
                      <View style={styles.mockupDetails}>
                        <Text style={styles.mockupName}>{prod.name}</Text>
                        <Text style={styles.mockupSku}>SKU: {prod.sku || '-'} • Stok: {prod.track_stock ? Number((prod.stocks || []).reduce((sum: number, s: any) => sum + Number(s.quantity || 0), 0)) : '∞'}</Text>
                        <Text style={styles.mockupPrice}>{formatCurrency(prod.sell_price)}</Text>
                        {prod.expiry_date && (() => {
                          const today = new Date();
                          const expiry = new Date(prod.expiry_date);
                          const daysLeft = Math.floor((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                          const fmt = expiry.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
                          if (daysLeft < 0) return <Text style={{ fontSize: 11, color: '#EF4444', fontWeight: '700', marginTop: 2 }}>Kadaluarsa: {fmt}</Text>;
                          if (daysLeft <= 30) return <Text style={{ fontSize: 11, color: '#F59E0B', fontWeight: '700', marginTop: 2 }}>Exp: {fmt} ({daysLeft}h lagi)</Text>;
                          return <Text style={{ fontSize: 11, color: '#10B981', fontWeight: '600', marginTop: 2 }}>Exp: {fmt}</Text>;
                        })()}
                      </View>
                    </View>

                    <View style={styles.mockupCardRight}>
                      <View style={[styles.mockupStatusBadge, { backgroundColor: prod.is_active ? '#E8F8F0' : '#FEE2E2' }]}>
                        <Text style={[styles.mockupStatusText, { color: prod.is_active ? '#10B981' : '#EF4444' }]}>
                          {prod.is_active ? 'ACTIVE' : 'INACTIVE'}
                        </Text>
                      </View>

                      {(canEditProduct || canDeleteProduct) && (
                        <TouchableOpacity
                          onPress={() => setActiveActionProductId(activeActionProductId === prod.id ? null : prod.id)}
                          style={styles.mockupThreeDots}
                        >
                          <MaterialCommunityIcons name="dots-vertical" size={24} color="#8A7A71" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </TouchableOpacity>

                  {/* Expandable beautiful Action Drawer */}
                  {activeActionProductId === prod.id && (
                    <View style={styles.drawerActionBar}>
                      {canEditProduct && (
                        <TouchableOpacity
                          onPress={() => handleOpenEditProduct(prod)}
                          style={styles.drawerBtnEdit}
                        >
                          <MaterialCommunityIcons name="pencil-outline" size={16} color="#3B82F6" />
                          <Text style={styles.drawerBtnTextEdit}>Ubah Produk</Text>
                        </TouchableOpacity>
                      )}
                      {canDeleteProduct && (
                        <TouchableOpacity
                          onPress={() => handleDeleteProduct(prod)}
                          style={styles.drawerBtnDelete}
                        >
                          <MaterialCommunityIcons name="trash-can-outline" size={16} color="#EF4444" />
                          <Text style={styles.drawerBtnTextDelete}>Hapus</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              ))}
          </View>
        ) : (
          <View style={{ paddingTop: 12, paddingBottom: 100 }}>
            {/* Header info card */}
            <View style={{
              backgroundColor: '#FFF',
              borderRadius: 16,
              padding: 16,
              marginBottom: 14,
              borderWidth: 1.2,
              borderColor: '#F4EAE1',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              shadowColor: '#2A1C15',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.04,
              shadowRadius: 6,
              elevation: 2,
            }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: '#2A1C15' }}>
                  Kelola & Urutkan Kategori
                </Text>
                <Text style={{ fontSize: 12, color: '#8A7A71', marginTop: 2, lineHeight: 16 }}>
                  Atur urutan tampilan kategori untuk Kasir & QR Order Pelanggan
                </Text>
              </View>

              {canManageCategory && (
                <TouchableOpacity
                  style={{
                    backgroundColor: BRAND,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  }}
                  onPress={() => {
                    setEditingCategory(null);
                    setCatDialogVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="plus" size={18} color="#FFF" />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: '#FFF' }}>
                    Tambah
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* List of Categories */}
            {categories.length === 0 ? (
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 40 }}>
                <MaterialCommunityIcons name="shape-outline" size={48} color="#CBD5E1" />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#64748B', marginTop: 12 }}>
                  Belum Ada Kategori
                </Text>
                <Text style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
                  Tekan "+ Tambah" untuk membuat kategori produk pertama Anda
                </Text>
              </View>
            ) : (
              [...categories]
                .sort((a, b) => {
                  const orderA = (!a.sort_order || Number(a.sort_order) === 0) ? 999999 : Number(a.sort_order);
                  const orderB = (!b.sort_order || Number(b.sort_order) === 0) ? 999999 : Number(b.sort_order);
                  if (orderA !== orderB) return orderA - orderB;
                  return (a.name || '').localeCompare(b.name || '');
                })
                .map((c: any) => {
                  const productCount = products.filter((p: any) => p.category_id === c.id).length;
                  const currentSort = Number(c.sort_order ?? 0);

                  return (
                    <View
                      key={c.id}
                      style={{
                        backgroundColor: '#FFF',
                        borderRadius: 16,
                        padding: 14,
                        marginBottom: 10,
                        borderWidth: 1.2,
                        borderColor: '#F4EAE1',
                        shadowColor: '#2A1C15',
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.04,
                        shadowRadius: 6,
                        elevation: 2,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                          {/* Color Badge / Icon */}
                          <View style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            backgroundColor: c.color || '#FFF3EB',
                            borderWidth: 1,
                            borderColor: c.color ? c.color : '#FCDAD0',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}>
                            <MaterialCommunityIcons name="folder" size={20} color={c.color ? '#FFF' : BRAND} />
                          </View>

                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Text style={{ fontSize: 14, fontWeight: '800', color: '#2A1C15' }}>
                                {c.name}
                              </Text>
                              {c.is_active === false && (
                                <View style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#EF4444' }}>Non-aktif</Text>
                                </View>
                              )}
                            </View>
                            <Text style={{ fontSize: 11, color: '#8A7A71', marginTop: 2 }}>
                              {productCount} Produk • Slug: {c.slug || '-'}
                            </Text>
                          </View>
                        </View>

                        {/* Urutan Badge */}
                        <View style={{
                          backgroundColor: '#FFF5EB',
                          borderWidth: 1,
                          borderColor: '#FCDAD0',
                          borderRadius: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          alignItems: 'center',
                        }}>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: '#8A7A71', textTransform: 'uppercase' }}>
                            Urutan
                          </Text>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: BRAND }}>
                            #{currentSort}
                          </Text>
                        </View>
                      </View>

                      {/* Action buttons bar for each category */}
                      <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 12,
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: '#F8FAFC',
                      }}>
                        {/* Quick Order adjustment buttons */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#94A3B8' }}>Ubah Urutan:</Text>
                          <TouchableOpacity
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 6,
                              backgroundColor: '#F1F5F9',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            onPress={() => handleUpdateCategoryOrder(c, currentSort - 1)}
                            activeOpacity={0.7}
                          >
                            <MaterialCommunityIcons name="arrow-up" size={16} color="#475569" />
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 6,
                              backgroundColor: '#F1F5F9',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            onPress={() => handleUpdateCategoryOrder(c, currentSort + 1)}
                            activeOpacity={0.7}
                          >
                            <MaterialCommunityIcons name="arrow-down" size={16} color="#475569" />
                          </TouchableOpacity>
                        </View>

                        {/* Edit & Delete Buttons */}
                        {canManageCategory && (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                backgroundColor: '#FFF5EB',
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                              }}
                              onPress={() => handleOpenEditCategory(c)}
                              activeOpacity={0.7}
                            >
                              <MaterialCommunityIcons name="pencil-outline" size={14} color={BRAND} />
                              <Text style={{ fontSize: 12, fontWeight: '800', color: BRAND }}>Edit</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                backgroundColor: '#FEF2F2',
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                              }}
                              onPress={() => handleDeleteCategory(c)}
                              activeOpacity={0.7}
                            >
                              <MaterialCommunityIcons name="trash-can-outline" size={14} color="#EF4444" />
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#EF4444' }}>Hapus</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })
            )}
          </View>
        )}
      </ScrollView>

      {/* FAB Floating Plus Button for Add Product / Add Category */}
      {activeTab === 'products' && canCreateProduct && (
        <TouchableOpacity
          style={styles.mockupFAB}
          onPress={() => {
            setEditingProduct(null);
            setProdName(''); setProdSku(''); setProdBarcode('');
            setProdBasePrice(''); setProdSellPrice('');
            setProdCategoryId(null); setProdUnitId(null); setProdTrackStock(true);
            setProdInitialStock('0'); setProdMinStockAlert('5');
            setProdIsActive(true); setProdVariants([]);
            setSelectedImageUri(null);
            setNameSuggestions([]);
            setLoadingSuggestions(false);
            setProdIsBundle(false);
            setProdBundleItems([]);
            setViewMode('add_product');
          }}
          activeOpacity={0.9}
        >
          <MaterialCommunityIcons name="plus" size={32} color="#FFF" />
        </TouchableOpacity>
      )}

      {activeTab === 'categories' && canManageCategory && (
        <TouchableOpacity
          style={styles.mockupFAB}
          onPress={() => {
            setEditingCategory(null);
            setCatDialogVisible(true);
          }}
          activeOpacity={0.9}
        >
          <MaterialCommunityIcons name="plus" size={32} color="#FFF" />
        </TouchableOpacity>
      )}
      )}

      {/* Product Detail Modal */}
      <Portal>
        <Dialog visible={detailDialogVisible} onDismiss={() => setDetailDialogVisible(false)} style={styles.detailDialog}>
          {selectedProduct && (
            <View style={{ flex: 1, paddingVertical: 10 }}>
              <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
                <Text style={styles.dialogTitle}>Detail Menu Produk</Text>
              </View>
              
              <View style={{ flex: 1, paddingHorizontal: 20 }}>
                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                  <View style={styles.detailAvatarSection}>
                    {selectedProduct.image ? (
                      <RNImage
                        source={{ uri: getImageUrl(selectedProduct.image) }}
                        style={styles.detailAvatarImage}
                      />
                    ) : (() => {
                      const colors = getProductPlaceholderColors(selectedProduct.name);
                      return (
                        <View style={[styles.detailAvatarImage, { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', borderRadius: 40 }]}>
                          <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, letterSpacing: 2 }}>
                            {getProductAbbreviation(selectedProduct.name)}
                          </Text>
                        </View>
                      );
                    })()}
                    <Text style={styles.detailProductName}>{selectedProduct.name}</Text>
                    <Text style={styles.detailProductSku}>
                      SKU: {selectedProduct.sku || '-'} • Barcode: {selectedProduct.barcode || '-'}
                    </Text>
                    
                    <View style={styles.detailTagRow}>
                      <View style={styles.detailCategoryTag}>
                        <Text style={styles.detailCategoryTagText}>
                          {selectedProduct.category?.name || 'Umum'}
                        </Text>
                      </View>
                      <View style={[styles.detailStatusTag, { backgroundColor: selectedProduct.is_active ? '#ECFDF5' : '#FEE2E2' }]}>
                        <Text style={[styles.detailStatusTagText, { color: selectedProduct.is_active ? '#10B981' : '#EF4444' }]}>
                          {selectedProduct.is_active ? 'Aktif & Dijual' : 'Non-aktif'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Divider style={{ marginVertical: 14 }} />

                  {/* Financial Metrics */}
                  <Text style={styles.detailSectionTitle}>Analisis Finansial</Text>
                  <Card style={styles.detailMetricCard} mode="contained">
                    <Card.Content style={{ padding: 12 }}>
                      <View style={styles.detailMetricRow}>
                        <Text style={styles.detailMetricLabel}>Harga Modal (Beli)</Text>
                        <Text style={styles.detailMetricValueBase}>{formatCurrency(selectedProduct.base_price)}</Text>
                      </View>
                      <View style={styles.detailMetricRow}>
                        <Text style={styles.detailMetricLabel}>Harga Jual Utama</Text>
                        <Text style={styles.detailMetricValueSell}>{formatCurrency(selectedProduct.sell_price)}</Text>
                      </View>
                      <Divider style={{ marginVertical: 8 }} />
                      <View style={styles.detailMetricRow}>
                        <Text style={[styles.detailMetricLabel, { fontWeight: '800', color: '#1E293B' }]}>Margin Bersih (Profit)</Text>
                        <Text style={styles.detailMetricValueProfit}>
                          {formatCurrency(selectedProduct.sell_price - selectedProduct.base_price)} ({selectedProduct.sell_price > 0 ? Math.round(((selectedProduct.sell_price - selectedProduct.base_price) / selectedProduct.sell_price) * 100) : 0}%)
                        </Text>
                      </View>
                    </Card.Content>
                  </Card>
                  <Text style={styles.detailSectionTitle}>Kontrol Inventori & Stok</Text>
                  <Card style={styles.detailMetricCard} mode="contained">
                    <Card.Content style={{ padding: 12 }}>
                      <View style={styles.detailMetricRow}>
                        <Text style={styles.detailMetricLabel}>Sistem Lacak Stok</Text>
                        <Text style={[styles.detailMetricLabel, { color: selectedProduct.is_bundle ? '#7E22CE' : (selectedProduct.track_stock ? '#10B981' : '#64748B') }]}>
                          {selectedProduct.is_bundle ? 'Paket Bundling' : (selectedProduct.track_stock ? 'Ya (Aktif)' : 'Tidak (Non-Fisik)')}
                        </Text>
                      </View>
                      {selectedProduct.is_bundle ? (
                        <View style={styles.detailMetricRow}>
                          <Text style={[styles.detailMetricLabel, { fontWeight: '800', color: '#1E293B' }]}>Stok Virtual (Dihitung)</Text>
                          <Text style={styles.detailMetricValueStock}>
                            {selectedProduct.stock_quantity ?? 0} Unit
                          </Text>
                        </View>
                      ) : selectedProduct.track_stock ? (
                        <>
                          <View style={styles.detailMetricRow}>
                            <Text style={styles.detailMetricLabel}>Batas Stok Minimum</Text>
                            <Text style={styles.detailMetricValueMinAlert}>{selectedProduct.min_stock_alert ?? 5} Unit</Text>
                          </View>
                          <View style={styles.detailMetricRow}>
                            <Text style={[styles.detailMetricLabel, { fontWeight: '800', color: '#1E293B' }]}>Stok Saat Ini</Text>
                            <Text style={styles.detailMetricValueStock}>
                              {(selectedProduct.stocks || []).reduce((sum: number, s: any) => sum + Number(s.quantity || 0), 0)} Unit
                            </Text>
                          </View>
                        </>
                      ) : null}
                    </Card.Content>
                  </Card>

                  {/* Bundle Components list */}
                  {selectedProduct.is_bundle && selectedProduct.bundle_components && selectedProduct.bundle_components.length > 0 && (
                    <>
                      <Text style={styles.detailSectionTitle}>Komponen Paket ({selectedProduct.bundle_components.length})</Text>
                      {selectedProduct.bundle_components.map((comp: any, i: number) => (
                        <Card key={i} style={styles.detailVariantCard} mode="contained">
                          <View style={styles.detailVariantCardContent}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.detailVariantTitle}>
                                {comp.child_product?.name || `Produk #${comp.child_product_id}`}
                              </Text>
                              {comp.child_variant && (
                                <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                                  Varian: {comp.child_variant.name} {comp.child_variant.value}
                                </Text>
                              )}
                            </View>
                            <View style={styles.detailVariantBadge}>
                              <Text style={styles.detailVariantBadgeText}>
                                Qty: {parseFloat(comp.quantity)}
                              </Text>
                            </View>
                          </View>
                        </Card>
                      ))}
                    </>
                  )}
                </ScrollView>
              </View>
              
              <View style={{ paddingHorizontal: 20, paddingBottom: 10, paddingTop: 10 }}>
                <TouchableOpacity
                  style={styles.dialogCloseBtn}
                  onPress={() => setDetailDialogVisible(false)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dialogCloseBtnText}>Tutup Detail</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </Dialog>
      </Portal>

      {/* dialog for Select Category (List view filter) */}
      <Portal>
        <Dialog
          visible={categorySelectVisible}
          onDismiss={() => {
            setCategorySelectVisible(false);
            setCategorySearchQuery('');
          }}
          style={styles.dialog}
        >
          <View style={{ paddingVertical: 10 }}>
            <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={styles.dialogTitle}>Pilih Kategori Produk</Text>
            </View>

            {/* Search bar dalam modal kategori */}
            <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F1F5F9',
                borderRadius: 10,
                paddingHorizontal: 12,
                height: 40
              }}>
                <MaterialCommunityIcons name="magnify" size={20} color="#8A7A71" />
                <StableTextInput
                  placeholder="Cari kategori..."
                  value={categorySearchQuery}
                  onChangeText={setCategorySearchQuery}
                  style={{ flex: 1, marginLeft: 8, fontSize: 13, color: '#1E293B', fontWeight: '600' }}
                  placeholderTextColor="#A78B7A"
                />
                {categorySearchQuery ? (
                  <TouchableOpacity onPress={() => setCategorySearchQuery('')}>
                    <MaterialCommunityIcons name="close-circle" size={16} color="#8A7A71" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
              <ScrollView style={{ maxHeight: 260 }}>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingVertical: 12,
                    borderBottomWidth: 0.8,
                    borderBottomColor: '#F1F5F9' }}
                  onPress={() => {
                    setSelectedListCategoryId(null);
                    setCategorySelectVisible(false);
                    setCategorySearchQuery('');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 13, fontWeight: selectedListCategoryId === null ? '900' : '600', color: selectedListCategoryId === null ? BRAND : '#475569' }}>
                    Semua Kategori
                  </Text>
                  {selectedListCategoryId === null && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                </TouchableOpacity>

                {categories
                  .filter((c: any) =>
                    !categorySearchQuery ||
                    c.name.toLowerCase().includes(categorySearchQuery.toLowerCase())
                  )
                  .map((c) => {
                    const active = selectedListCategoryId === c.id;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 12,
                          borderBottomWidth: 0.8,
                          borderBottomColor: '#F1F5F9' }}
                        onPress={() => {
                          setSelectedListCategoryId(c.id);
                          setCategorySelectVisible(false);
                          setCategorySearchQuery('');
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ fontSize: 13, fontWeight: active ? '900' : '600', color: active ? BRAND : '#475569' }}>
                          {c.name}
                        </Text>
                        {active && <MaterialCommunityIcons name="check" size={18} color={BRAND} />}
                      </TouchableOpacity>
                    );
                  })}
              </ScrollView>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12 }}>
              {canManageCategory && (
                <Button
                  textColor={BRAND}
                  icon="cog-outline"
                  onPress={() => {
                    setCategorySelectVisible(false);
                    setCategorySearchQuery('');
                    setActiveTab('categories');
                  }}
                >
                  Kelola Kategori
                </Button>
              )}
              <Button
                textColor={BRAND}
                onPress={() => {
                  setCategorySelectVisible(false);
                  setCategorySearchQuery('');
                }}
              >
                Tutup
              </Button>
            </View>
          </View>
        </Dialog>
      </Portal>

      {/* dialog for Filter Lengkap */}
      <RNModal
        visible={filterModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setFilterModalVisible(false)}
          />
          <View style={styles.bottomSheetContent}>
            <View style={styles.bottomSheetHandle} />
            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>Filter Lengkap Produk</Text>
              <TouchableOpacity
                onPress={() => {
                  setFilterStatus('all');
                  setFilterStock('all');
                  setFilterSort('name_asc');
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: BRAND }}>Reset</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.bottomSheetBody} showsVerticalScrollIndicator={false}>
              {/* Filter Status */}
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#64748B', marginBottom: 8, marginTop: 4, textTransform: 'uppercase' }}>
                Status Penjualan
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16 }}>
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'active', label: 'Aktif' },
                  { key: 'inactive', label: 'Non-aktif' }
                ].map((item) => {
                  const active = filterStatus === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: 1.2,
                        borderColor: active ? BRAND : '#E2E8F0',
                        backgroundColor: active ? '#FFF5EB' : '#FFF',
                        alignItems: 'center'
                      }}
                      onPress={() => setFilterStatus(item.key as any)}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? BRAND : '#64748B' }}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Filter Track Stock */}
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#64748B', marginBottom: 8, textTransform: 'uppercase' }}>
                Pelacakan Stok
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 16 }}>
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'tracked', label: 'Lacak Stok' },
                  { key: 'untracked', label: 'Tanpa Stok' }
                ].map((item) => {
                  const active = filterStock === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: 1.2,
                        borderColor: active ? BRAND : '#E2E8F0',
                        backgroundColor: active ? '#FFF5EB' : '#FFF',
                        alignItems: 'center'
                      }}
                      onPress={() => setFilterStock(item.key as any)}
                      activeOpacity={0.8}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? BRAND : '#64748B' }}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Filter Sort */}
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#64748B', marginBottom: 8, textTransform: 'uppercase' }}>
                Urutkan Berdasarkan
              </Text>
              <View style={{ gap: 6, marginBottom: 16 }}>
                {[
                  { key: 'name_asc', label: 'Nama A - Z', icon: 'sort-alphabetical-ascending' },
                  { key: 'name_desc', label: 'Nama Z - A', icon: 'sort-alphabetical-descending' },
                  { key: 'price_asc', label: 'Harga Terendah', icon: 'sort-numeric-ascending' },
                  { key: 'price_desc', label: 'Harga Tertinggi', icon: 'sort-numeric-descending' },
                  { key: 'stock_asc', label: 'Stok Tersedikit', icon: 'sort-variant' }
                ].map((item) => {
                  const active = filterSort === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 8,
                        borderWidth: 1.2,
                        borderColor: active ? BRAND : '#E2E8F0',
                        backgroundColor: active ? '#FFF5EB' : '#FFF' }}
                      onPress={() => setFilterSort(item.key as any)}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name={item.icon as any} size={18} color={active ? BRAND : '#64748B'} />
                      <Text style={{ fontSize: 13, fontWeight: '700', color: active ? BRAND : '#475569', flex: 1 }}>{item.label}</Text>
                      {active && <MaterialCommunityIcons name="check-circle" size={16} color={BRAND} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.bottomSheetFooter}>
              <TouchableOpacity
                style={styles.bottomSheetSubmitBtn}
                onPress={() => setFilterModalVisible(false)}
              >
                <Text style={styles.bottomSheetSubmitText}>Terapkan Filter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </RNModal>

      {/* dialog for Add Category */}
      <CategoryFormModal
        visible={catDialogVisible}
        editingCategory={editingCategory}
        onClose={() => setCatDialogVisible(false)}
        onSaveSuccess={(newCatId) => {
          if (newCatId && openedCategoryFromProductForm) {
            setProdCategoryId(newCatId);
            setOpenedCategoryFromProductForm(false);
          }
          loadData();
        }}
        showToast={showToast}
      />

      {/* Toast Notification */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        style={styles.snackbar}
      >
        {snackbarMessage}
      </Snackbar>

      {/* Camera scanner modal for SKU barcode scan */}
      <RNModal
        visible={skuScannerOpen}
        animationType="slide"
        onRequestClose={() => setSkuScannerOpen(false)}
      >
        <View style={styles.scannerModalContainer}>
          {!cameraPermission ? (
            <View style={styles.permissionFallback}>
              <ActivityIndicator size="large" color="#f06209" />
              <Text style={[styles.permissionDesc, { marginTop: 12, color: '#A78B7A' }]}>Memuat status kamera...</Text>
            </View>
          ) : cameraPermission.granted ? (
            <>
              <CameraView
                style={StyleSheet.absoluteFillObject}
                facing={skuCameraFacing}
                barcodeScannerSettings={{
                  barcodeTypes: ['qr', 'ean13', 'ean8', 'code128', 'code39', 'upc_a', 'upc_e'] }}
                 onBarcodeScanned={({ data }) => {
                  if (data) {
                    Vibration.vibrate(100);
                    playBeepSound();
                    setProdSku(data);
                    checkSkuDuplicate(data, editingProduct?.id);
                    setTimeout(() => {
                      setSkuScannerOpen(false);
                    }, 150);
                    showToast(`Barcode terdeteksi: ${data}`);
                  }
                }}
              />
              <View style={styles.scannerOverlay}>
                <View style={styles.scannerTargetBox}>
                  <View style={styles.scannerTargetLine} />
                </View>
                <Text style={styles.scannerInstructionText}>
                  Arahkan kamera ke barcode produk
                </Text>
                {/* Flip Camera Button */}
                <TouchableOpacity
                  style={styles.scannerFlipButton}
                  onPress={() => setSkuCameraFacing(f => f === 'back' ? 'front' : 'back')}
                >
                  <MaterialCommunityIcons name="camera-flip-outline" size={24} color="#ffffff" />
                  <Text style={styles.scannerFlipButtonText}>
                    {skuCameraFacing === 'back' ? 'Kamera Depan' : 'Kamera Belakang'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.scannerCloseButton}
                  onPress={() => setSkuScannerOpen(false)}
                >
                  <Text style={styles.scannerCloseButtonText}>Batal</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.permissionFallback}>
              <MaterialCommunityIcons name="camera-off" size={64} color="#f06209" style={{ marginBottom: 16 }} />
              <Text style={styles.permissionTitle}>Akses Kamera Diperlukan</Text>
              <Text style={styles.permissionDesc}>
                Aplikasi membutuhkan izin akses kamera untuk memindai barcode produk. Silakan aktifkan izin kamera.
              </Text>
              <TouchableOpacity style={styles.permissionBtn} onPress={requestCameraPermission}>
                <Text style={styles.permissionBtnText}>Izinkan Kamera</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.scannerCloseButton, { marginTop: 20 }]}
                onPress={() => setSkuScannerOpen(false)}
              >
                <Text style={styles.scannerCloseButtonText}>Batal</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </RNModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG },
  customDateSelectorBtn: {
    height: 44,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between' },
  customDateSelectorText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2A1C15' },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8 },
  pickerItem: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    backgroundColor: '#FDFCFB' },
  pickerItemActive: {
    backgroundColor: '#FFF5EB',
    borderColor: BRAND },
  pickerItemText: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '700' },
  pickerItemTextActive: {
    color: BRAND,
    fontWeight: '800' },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG },
  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontWeight: '600' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 24) + 12 : 54,
    paddingBottom: 18,
    paddingHorizontal: 8,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4 },
  backBtn: {
    padding: 10 },
  headerCenter: {
    flex: 1 },
  headerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800' },
  headerSubtitle: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    marginTop: 1,
    fontWeight: '500' },
  content: {
    flex: 1,
    padding: 16 },
  // Switch tab container styling
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8 },
  tabButtonActive: {
    backgroundColor: BRAND },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B' },
  tabTextActive: {
    color: '#fff' },
  tabSection: {
    flex: 1 },
  actionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B' },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BRAND,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8 },
  addButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fff' },
  itemCard: {
    borderRadius: 16,
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 10 },
  productContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  productLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1 },
  productThumbnail: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  productDetails: {
    marginLeft: 12,
    flex: 1 },
  productName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B' },
  productSub: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2 },
  priceRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4 },
  basePriceText: {
    fontSize: 11,
    color: '#D97706',
    fontWeight: '700' },
  sellPriceText: {
    fontSize: 11,
    color: BRAND,
    fontWeight: '800' },
  statusCol: {
    alignItems: 'flex-end' },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6 },
  statusLabel: {
    fontSize: 10,
    fontWeight: '800' },
  categoryContent: {
    paddingVertical: 4 },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center' },
  categoryName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1E293B' },
  categorySlug: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2 },
  dialog: {
    borderRadius: 20,
    backgroundColor: '#ffffff' },
  bottomSheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end' },
  bottomSheetContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '85%' },
  bottomSheetHandle: {
    width: 40,
    height: 5,
    backgroundColor: '#E4D5C9',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 10 },
  bottomSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F4EAE1' },
  bottomSheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15' },
  bottomSheetBody: {
    paddingHorizontal: 20,
    paddingTop: 16 },
  bottomSheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F4EAE1',
    marginTop: 10 },
  bottomSheetSubmitBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%' },
  bottomSheetSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800' },
  detailDialog: {
    height: '90%',
    borderRadius: 20,
    backgroundColor: '#ffffff' },
  dialogCloseBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: BRAND,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%' },
  dialogCloseBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF' },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    color: '#1E293B' },
  detailAvatarSection: {
    alignItems: 'center',
    marginVertical: 10 },
  detailAvatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: BRAND },
  detailProductName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1E293B',
    marginTop: 10,
    textAlign: 'center' },
  detailProductSku: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center' },
  detailTagRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    justifyContent: 'center' },
  detailCategoryTag: {
    backgroundColor: '#FEF0ED',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12 },
  detailCategoryTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: BRAND },
  detailStatusTag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12 },
  detailStatusTagText: {
    fontSize: 10,
    fontWeight: '800' },
  detailSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#475569',
    marginTop: 8,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5 },
  detailMetricCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12 },
  detailMetricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4 },
  detailMetricLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700' },
  detailMetricValueBase: {
    fontSize: 12,
    color: '#D97706',
    fontWeight: '800' },
  detailMetricValueSell: {
    fontSize: 12,
    color: BRAND,
    fontWeight: '800' },
  detailMetricValueProfit: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '800' },
  detailMetricValueMinAlert: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '800' },
  detailMetricValueStock: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '800' },
  detailVariantCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0' },
  detailVariantCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 8 },
  detailVariantTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1E293B' },
  detailVariantSub: {
    fontSize: 9,
    color: '#64748B',
    fontWeight: '700',
    marginTop: 2 },
  detailVariantBadge: {
    backgroundColor: '#CBD5E1',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6 },
  detailVariantBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#334155' },
  imagePickerSection: {
    alignItems: 'center',
    marginVertical: 10 },
  imagePickerButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    overflow: 'hidden' },
  pickedImage: {
    width: '100%',
    height: '100%',
    borderRadius: 45 },
  imagePickerPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8 },
  imagePickerText: {
    fontSize: 9,
    fontWeight: '800',
    color: BRAND,
    marginTop: 2,
    textAlign: 'center' },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    marginTop: 10,
    marginBottom: 4 },
  textInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 40,
    color: '#1E293B',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: '#F8FAFC',
    marginBottom: 6 },
  livePricePreview: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10B981',
    marginTop: -4,
    marginBottom: 6,
    paddingLeft: 2 },
  rowInputs: {
    flexDirection: 'row' },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
    marginBottom: 8 },
  // Custom beautiful chip buttons
  customChip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFF' },
  customChipActive: {
    backgroundColor: BRAND,
    borderColor: BRAND },
  customChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B' },
  customChipTextActive: {
    color: '#FFF' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9' },
  switchLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569' },
  variantHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center' },
  snackbar: {
    backgroundColor: '#334155',
    borderRadius: 8 },
  // --- MOCKUP HIGH-FIDELITY PREMIUM STYLES ---
  whiteHeader: {
    height: Platform.OS === 'ios' ? 100 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 56 : 80),
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 44 : (RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 4 : 28),
    borderBottomWidth: 1,
    borderBottomColor: '#F0E5DE' },
  whiteHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    textAlign: 'center' },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20 },
  formScroll: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 16 },
  photoPickerContainer: {
    alignItems: 'center',
    marginBottom: 6,
    marginTop: 8 },
  dashedPhotoBox: {
    width: '100%',
    paddingVertical: 24,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#D7C7BD',
    borderStyle: 'dashed',
    backgroundColor: '#FAF5F0',
    justifyContent: 'center',
    alignItems: 'center' },
  dashedPhotoPreview: {
    width: 110,
    height: 110,
    borderRadius: 14,
    marginBottom: 12 },
  photoPickerLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8A7163',
    marginTop: 4 },
  removePhotoBtn: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 4 },
  removePhotoText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444' },
  photoActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4 },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f06209',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 24 },
  photoActionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700' },
  formField: {
    marginBottom: 16 },
  customLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41',
    marginBottom: 6 },
  customInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '600',
    color: '#2D1910' },
  skuInputRow: {
    flexDirection: 'row',
    alignItems: 'center' },
  generateBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#f06209',
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center' },
  generateBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff' },
  skuErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 10,
    marginTop: 8 },
  skuErrorText: {
    flex: 1,
    fontSize: 12,
    color: '#EF4444',
    marginLeft: 6,
    lineHeight: 16 },
  scannerModalContainer: {
    flex: 1,
    backgroundColor: '#000000' },
  scannerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center' },
  scannerTargetBox: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#f06209',
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16 },
  scannerTargetLine: {
    width: '90%',
    height: 2,
    backgroundColor: '#EF4444' },
  scannerInstructionText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 24,
    textAlign: 'center' },
  scannerCloseButton: {
    marginTop: 40,
    paddingHorizontal: 28,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 24 },
  scannerCloseButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700' },
  scannerFlipButton: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)' },
  scannerFlipButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700' },
  permissionFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
    padding: 24 },
  permissionTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center' },
  permissionDesc: {
    color: '#E6D8CE',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24 },
  permissionBtn: {
    backgroundColor: '#f06209',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24 },
  permissionBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700' },
  priceInputRow: {
    flexDirection: 'row',
    marginBottom: 16 },
  currencyInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden' },
  currencyPrefix: {
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '800',
    color: '#8A7A71',
    backgroundColor: '#FAF5F1',
    height: '100%',
    lineHeight: 44,
    borderRightWidth: 1.2,
    borderRightColor: '#E6D8CE' },
  currencyInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#2D1910' },
  marginProfitBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF3ED',
    borderRadius: 12,
    padding: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#F3E5DA' },
  marginTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#5C4A41' },
  marginSubtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2 },
  marginPercentage: {
    fontSize: 20,
    fontWeight: '900',
    color: '#f06209' },
  selectorSection: {
    marginBottom: 16 },
  chipsScrollContainer: {
    paddingVertical: 4,
    gap: 8 },
  formChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E6D8CE',
    backgroundColor: '#FFFFFF',
    marginRight: 6 },
  formChipActive: {
    backgroundColor: '#f06209',
    borderColor: '#f06209' },
  formChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5C4A41' },
  formChipTextActive: {
    color: '#FFFFFF' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F0E5DE' },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center' },
  toggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2D1910' },
  stickyFooter: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopWidth: 1.5,
    borderTopColor: '#F0E5DE',
    gap: 12 },
  footerCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D7C7BD',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF' },
  footerCancelBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5C4A41' },
  footerSaveBtn: {
    flex: 1.5,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f06209',
    justifyContent: 'center',
    alignItems: 'center' },
  footerSaveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF' },
  listSubHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F0E5DE' },
  customSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#E6D8CE',
    paddingHorizontal: 12,
    height: 44 },
  customSearchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#2D1910' },
  categoryChipsScroll: {
    gap: 8,
    paddingRight: 16 },
  catFilterChip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F5EFEB',
    marginRight: 6,
    justifyContent: 'center',
    alignItems: 'center' },
  catFilterChipActive: {
    backgroundColor: '#f06209' },
  catFilterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6E584E' },
  catFilterChipTextActive: {
    color: '#FFFFFF' },
  mockupCard: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    marginBottom: 12,
    overflow: 'hidden' },
  mockupCardPressable: {
    flexDirection: 'row',
    padding: 14,
    justifyContent: 'space-between',
    alignItems: 'center' },
  mockupCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1 },
  mockupThumbnail: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.2,
    borderColor: '#E6D8CE' },
  mockupDetails: {
    marginLeft: 14,
    flex: 1 },
  mockupName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15' },
  mockupSku: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2 },
  mockupPrice: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f06209',
    marginTop: 4 },
  mockupCardRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 56 },
  mockupStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6 },
  mockupStatusText: {
    fontSize: 9,
    fontWeight: '800' },
  mockupThreeDots: {
    padding: 4 },
  drawerActionBar: {
    flexDirection: 'row',
    backgroundColor: '#FAF5F1',
    borderTopWidth: 1,
    borderTopColor: '#F0E5DE',
    height: 40 },
  drawerBtnEdit: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    borderRightWidth: 1,
    borderRightColor: '#F0E5DE' },
  drawerBtnTextEdit: {
    fontSize: 11,
    fontWeight: '800',
    color: '#3B82F6' },
  drawerBtnDelete: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6 },
  drawerBtnTextDelete: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EF4444' },
  mockupFAB: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#f06209',
    justifyContent: 'center',
    alignItems: 'center' },
  variantSectionHeader: {
    marginTop: 24,
    marginBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0E5DE',
    paddingTop: 16 },
  variantSectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#f06209' },
  variantSectionSubtitle: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '600',
    marginTop: 2 },
  variantCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12 },
  variantCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8F1EC',
    paddingBottom: 8 },
  variantCardNumber: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6E584E' },
  variantRemoveBtn: {
    padding: 4 },
  variantSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: '#FAF7F5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10 },
  variantSwitchLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4A3525' },
  variantAddBtn: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: '#f06209',
    borderStyle: 'dashed',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 30,
    backgroundColor: '#FFF7F5' },
  variantAddBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#f06209' },
  suggestionsContainer: {
    position: 'absolute',
    top: 72,
    left: 0,
    right: 0,
    backgroundColor: '#FFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8DED7',
    
    zIndex: 999,
    maxHeight: 250 },
  suggestionItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2ECE7' },
  suggestionTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between' },
  suggestionName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4A3E3D' },
  suggestionSku: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 2 },
  suggestionPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f06209' } });
