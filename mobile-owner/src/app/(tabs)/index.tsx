import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Platform,
  ActivityIndicator,
  Alert,
  StatusBar as RNStatusBar,
  Image as RNImage,
  Linking,
  Modal,
  TextInput as RNTextInput,
  Animated,
  Switch,
  PanResponder,
  Dimensions } from 'react-native';

import { StatusBar } from 'expo-status-bar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useNavigation } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Portal, Dialog, Divider, Button } from 'react-native-paper';
import { useAuthStore } from '../../store/authStore';
import { useInventoryStore } from '../../store/inventoryStore';
import api from '../../services/api';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import * as ImageManipulator from 'expo-image-manipulator';
import { showAlert } from '../../utils/showAlert';

const BRAND = '#f06209';
const BG = '#FDFCFB';

const formatCurrency = (val: number | string) => {
  const num = Math.round(Number(val || 0));
  const formatted = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${formatted}`;
};

const formatDate = (isoString: string) => {
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return isoString;
  }
};

const formatOnlyDate = (isoString: string) => {
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return isoString;
  }
};

const renderContentWithLinks = (text: string) => {
  if (!text) return null;
  const cleanText = text.replace(/<[^>]*>/g, '');
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = cleanText.split(urlRegex);
  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      return (
        <Text
          key={index}
          style={{ color: '#0284c7', textDecorationLine: 'underline', fontWeight: 'bold' }}
          onPress={() => {
            Linking.openURL(part).catch((err) =>
              console.warn('Failed to open link:', err)
            );
          }}
        >
          {part}
        </Text>
      );
    }
    return <Text key={index}>{part}</Text>;
  });
};

const getPaymentLabel = (method: string) => {
  const labels: Record<string, string> = {
    cash: 'Tunai',
    qris_manual: 'QRIS',
    bank_transfer: 'Transfer Bank',
    ipaymu: 'Duitku / Online',
    qris: 'QRIS',
    debit: 'Debit',
    transfer: 'Transfer' };
  return labels[method] || method;
};

let popupDismissed = false;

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

const menuItems = [
  {
    icon: 'cash-register',
    label: 'POS Kasir',
    bg: '#EEE8F5',
    color: '#673AB7',
    image: require('../../../assets/images/pos-kasir.png'),
    onPress: () => router.push('/(pos)/register-check') },
  {
    icon: 'package-variant-closed',
    label: 'Produk',
    bg: '#EFF6FF',
    color: '#1E40AF',
    image: require('../../../assets/images/produk.png'),
    onPress: () => router.push('/product-management') },
  {
    icon: 'warehouse',
    label: 'Gudang & Opname',
    bg: '#ECFEFF',
    color: '#0891B2',
    image: require('../../../assets/images/gudang.png'),
    onPress: () => router.push('/warehouse') },
  {
    icon: 'account-group',
    label: 'Karyawan',
    bg: '#F0FDF4',
    color: '#166534',
    image: require('../../../assets/images/karyawan.png'),
    planKey: 'has_employee',
    onPress: () => router.push({ pathname: '/employee-management', params: { view: 'employees' } }) },
  {
    icon: 'clock-outline',
    label: 'Absensi',
    bg: '#FEF3C7',
    color: '#D97706',
    image: require('../../../assets/images/absensi.png'),
    planKey: 'has_attendance',
    onPress: () => router.push({ pathname: '/employee-management', params: { view: 'attendance' } }) },
  {
    icon: 'card-account-details-outline',
    label: 'Member',
    bg: '#FEF2F2',
    color: '#991B1B',
    image: require('../../../assets/images/member.png'),
    planKey: 'has_member',
    onPress: () => router.push('/crm') },
  {
    icon: 'account-clock',
    label: 'Kasbon',
    bg: '#FFF7ED',
    color: '#EA580C',
    planKey: 'has_kasbon',
    image: require('../../../assets/images/kasbon.png'),
    onPress: () => router.push('/debts') },
  {
    icon: 'star-circle-outline',
    label: 'Loyalty',
    bg: '#FFFBEB',
    color: '#92400E',
    image: require('../../../assets/images/loyalty.png'),
    planKey: 'has_member',
    onPress: () => router.push('/loyalty') },
  {
    icon: 'brain',
    label: 'Analisis AI',
    bg: '#FAF5FF',
    color: '#6B21A8',
    image: require('../../../assets/images/ai-analyst.png'),
    planKey: 'has_ai_analyst',
    onPress: () => router.push('/ai-analyst') },
  {
    icon: 'chart-bar',
    label: 'Laporan',
    bg: '#FDF2F8',
    color: '#9D174D',
    image: require('../../../assets/images/laporan.png'),
    onPress: () => router.push('/reports') },
  {
    icon: 'truck-delivery-outline',
    label: 'Supplier',
    bg: '#FFF1F2',
    color: '#9F1239',
    image: require('../../../assets/images/supplier.png'),
    onPress: () => router.push('/suppliers') },
  {
    icon: 'cash-multiple',
    label: 'Kas/Rekonsiliasi',
    bg: '#FFF7ED',
    color: '#C2410C',
    image: require('../../../assets/images/kas.png'),
    planKey: 'has_cash_reconciliation',
    onPress: () => router.push('/cash-reconciliation') },
  {
    icon: 'palette-outline',
    label: 'Tampilan Kasir',
    bg: '#F5F3FF',
    color: '#7C3AED',
    image: require('../../../assets/images/tampilan-kasir.png'),
    planKey: 'has_custom_layout',
    onPress: () => router.push('/cashier-customize') },
  {
    icon: 'wallet-outline',
    label: 'Keuangan Pribadi',
    bg: '#F3E8FF',
    color: '#7C3AED',
    image: require('../../../assets/images/keuangan-pribadi.png'),
    planKey: 'has_personal_finance',
    onPress: () => router.push('/personal-finance') },
  {
    icon: 'storefront-outline',
    label: 'Pengaturan Toko',
    bg: '#FAF8F5',
    color: '#475569',
    image: require('../../../assets/images/pengaturan-toko.png'),
    onPress: () => router.push('/store-settings') },
  {
    icon: 'qrcode-scan',
    label: 'F&B QR Order',
    bg: '#FFF2EB',
    color: '#f06209',
    image: require('../../../assets/images/fnb-qr-order.png'),
    planKey: 'has_fnb_features',
    onPress: () => {} },
  {
    icon: 'apps',
    label: 'Modul',
    bg: '#FFF7ED',
    color: '#EA580C',
    image: require('../../../assets/images/modul.png'),
    onPress: () => router.push('/modules' as any) },
  {
    icon: 'qrcode-scan',
    label: 'QRIS Terpusat',
    bg: '#FFF2EB',
    color: '#FF750F',
    image: require('../../../assets/images/qris-terpusat.png'),
    planKey: 'has_shared_qris',
    onPress: () => router.push('/qris-activation') },
];

// ── SkeletonBox Component (shimmer) ────────────────────────────────────────
function SkeletonBox({ width, height, borderRadius = 8, style }: {
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: any;
}) {
  const shimmer = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.75] });

  return (
    <Animated.View
      style={[{
        width,
        height,
        borderRadius,
        backgroundColor: '#E5E7EB',
        opacity,
      }, style]}
    />
  );
}

// ── FlipHeroCard Component ──────────────────────────────────────────────────
interface FlipHeroCardProps {
  totalRevenue: number;
  totalProfit: number;
  totalTransactions: number;
  growthPercent: number;
}

function FlipHeroCard({ totalRevenue, totalProfit, totalTransactions, growthPercent }: FlipHeroCardProps) {
  const [isFlipped, setIsFlipped] = React.useState(false);
  const flipAnim = React.useRef(new Animated.Value(0)).current;

  const flip = () => {
    const toValue = isFlipped ? 0 : 1;
    Animated.spring(flipAnim, {
      toValue,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();
    setIsFlipped(!isFlipped);
  };

  // Front rotation: 0° → 90° (hidden at 90°)
  const frontRotateY = flipAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '90deg', '90deg'],
  });

  // Back rotation: -90° → 0° (appears from 90°)
  const backRotateY = flipAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['-90deg', '-90deg', '0deg'],
  });

  // Opacity so content is invisible when perpendicular
  const frontOpacity = flipAnim.interpolate({
    inputRange: [0, 0.4, 0.5],
    outputRange: [1, 1, 0],
    extrapolate: 'clamp',
  });

  const backOpacity = flipAnim.interpolate({
    inputRange: [0.5, 0.6, 1],
    outputRange: [0, 1, 1],
    extrapolate: 'clamp',
  });

  const formatCurrencyLocal = (val: number) => {
    const num = Math.round(Number(val || 0));
    return `Rp ${String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
  };

  const PROFIT_COLOR = '#0D9488'; // teal-600
  const PROFIT_LIGHT = 'rgba(255,255,255,0.18)';

  return (
    <Animated.View style={{ height: 148, marginHorizontal: 0, marginBottom: 8, marginTop: 4 }}>

      {/* ─── FRONT FACE: Total Penjualan (oranye) ─── */}
      <Animated.View
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          opacity: frontOpacity,
          transform: [{ perspective: 1000 }, { rotateY: frontRotateY }],
        }}
      >
        <Animated.View
          style={{
            flex: 1,
            backgroundColor: BRAND,
            borderRadius: 16,
            padding: 20,
            shadowColor: '#f06209',
            shadowOpacity: 0.35,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <TouchableOpacity onPress={flip} activeOpacity={0.92} style={{ flex: 1 }}>
            {/* Label row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 }}>
                TOTAL PENJUALAN HARI INI
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
                <MaterialCommunityIcons name="rotate-3d-variant" size={12} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>Laba</Text>
              </View>
            </View>

            {/* Amount */}
            <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -0.5, marginBottom: 12 }}>
              {formatCurrencyLocal(totalRevenue)}
            </Text>

            {/* Divider */}
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 12 }} />

            {/* Footer row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <MaterialCommunityIcons name="receipt-text-outline" size={16} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>{totalTransactions} Transaksi</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
                <MaterialCommunityIcons name="trending-up" size={13} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>{growthPercent}%</Text>
              </View>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>

      {/* ─── BACK FACE: Total Laba Bersih (teal) ─── */}
      <Animated.View
        style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          opacity: backOpacity,
          transform: [{ perspective: 1000 }, { rotateY: backRotateY }],
        }}
      >
        <Animated.View
          style={{
            flex: 1,
            backgroundColor: PROFIT_COLOR,
            borderRadius: 16,
            padding: 20,
            shadowColor: '#0D9488',
            shadowOpacity: 0.35,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <TouchableOpacity onPress={flip} activeOpacity={0.92} style={{ flex: 1 }}>
            {/* Label row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 }}>
                TOTAL LABA BERSIH HARI INI
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 }}>
                <MaterialCommunityIcons name="rotate-3d-variant" size={12} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>Omset</Text>
              </View>
            </View>

            {/* Amount */}
            <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -0.5, marginBottom: 12 }}>
              {formatCurrencyLocal(totalProfit)}
            </Text>

            {/* Divider */}
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 12 }} />

            {/* Footer row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <MaterialCommunityIcons name="cash-multiple" size={16} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Net Profit</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: PROFIT_LIGHT, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
                <MaterialCommunityIcons name="chart-line" size={13} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>
                  {totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0}% margin
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>

    </Animated.View>
  );
}

export default function DashboardScreen() {
  const { user, logout } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [recentTx, setRecentTx] = useState<any[]>([]);
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [hasActiveSub, setHasActiveSub] = useState(true);
  const [activePlan, setActivePlan] = useState<any>(null);
  const [inabsenActive, setInabsenActive] = useState(false);
  const [allMenusOpen, setAllMenusOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [blogs, setBlogs] = useState<any[]>([]);
  const [globalQrisEnabled, setGlobalQrisEnabled] = useState(true);
  const [selectedBlog, setSelectedBlog] = useState<any>(null);
  const [blogModalVisible, setBlogModalVisible] = useState(false);

  // ─── Drag & Drop Menu States & Animations ───
  const [isEditMode, setIsEditMode] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [menuOrderKeys, setMenuOrderKeys] = useState<string[]>([]);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);

  const activeTouchIndexRef = useRef<number | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const pan = useRef(new Animated.ValueXY()).current;
  const dragOffset = useRef({ x: 0, y: 0 });
  const wiggleAnim = useRef(new Animated.Value(0)).current;

  const [menuLayout, setMenuLayout] = useState<'grid' | 'list'>('grid');
  const [isListExpanded, setIsListExpanded] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync('mobile_home_menu_layout').then((val) => {
      if (val === 'grid' || val === 'list') {
        setMenuLayout(val);
      }
    }).catch((e) => console.warn('Failed to load menu layout:', e));
  }, []);

  const toggleMenuLayout = async (layout: 'grid' | 'list') => {
    setMenuLayout(layout);
    try {
      await SecureStore.setItemAsync('mobile_home_menu_layout', layout);
    } catch (e) {
      console.warn('Failed to save menu layout:', e);
    }
  };

  useEffect(() => {
    SecureStore.getItemAsync('dashboard_menu_order').then((val) => {
      if (val) {
        try {
          setMenuOrderKeys(JSON.parse(val));
        } catch (e) {
          // ignore
        }
      }
    });
  }, []);

  useEffect(() => {
    if (isEditMode) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(wiggleAnim, { toValue: -1, duration: 90, useNativeDriver: true }),
          Animated.timing(wiggleAnim, { toValue: 1, duration: 90, useNativeDriver: true }),
        ])
      ).start();
    } else {
      wiggleAnim.setValue(0);
    }
  }, [isEditMode]);

  const rotateInterpolation = wiggleAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-1.5deg', '1.5deg'],
  });

  const sortMenuItems = (items: typeof menuItems) => {
    const hasModul = items.find(item => item.label === 'Modul');
    const rest = items.filter(item => item.label !== 'Modul');

    let sorted = [...rest];
    if (menuOrderKeys && menuOrderKeys.length > 0) {
      sorted.sort((a, b) => {
        let idxA = menuOrderKeys.indexOf(a.label);
        let idxB = menuOrderKeys.indexOf(b.label);
        if (idxA === -1) idxA = 999;
        if (idxB === -1) idxB = 999;
        return idxA - idxB;
      });
    }

    if (hasModul) {
      sorted.push(hasModul);
    }
    return sorted;
  };

  const handleSwap = (fromIndex: number, toIndex: number) => {
    const currentLabels = filteredMenuItems.map(m => m.label);
    const swappedLabels = [...currentLabels];
    const temp = swappedLabels[fromIndex];
    swappedLabels[fromIndex] = swappedLabels[toIndex];
    swappedLabels[toIndex] = temp;

    const newOrder = [...menuOrderKeys];
    menuItems.forEach(item => {
      if (!newOrder.includes(item.label)) {
        newOrder.push(item.label);
      }
    });

    const idxA = newOrder.indexOf(currentLabels[fromIndex]);
    const idxB = newOrder.indexOf(currentLabels[toIndex]);
    if (idxA !== -1 && idxB !== -1) {
      const t = newOrder[idxA];
      newOrder[idxA] = newOrder[idxB];
      newOrder[idxB] = t;
    }

    setMenuOrderKeys(newOrder);
    SecureStore.setItemAsync('dashboard_menu_order', JSON.stringify(newOrder));
  };

  const handleSwapRef = useRef(handleSwap);
  useEffect(() => {
    handleSwapRef.current = handleSwap;
  });

  const filteredMenuItemsRef = useRef<any[]>([]);

  const { width: screenWidth } = Dimensions.get('window');
  const GRID_WIDTH = screenWidth - 32;
  const W = GRID_WIDTH / 4;
  const H = 96;

  const isEditModeRef = useRef(isEditMode);
  isEditModeRef.current = isEditMode;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: () => isEditModeRef.current,
      onMoveShouldSetPanResponderCapture: () => isEditModeRef.current,
      onPanResponderGrant: (evt, gestureState) => {
        // Use activeTouchIndexRef set by each item's onTouchStart
        const startIdx = activeTouchIndexRef.current;
        const menuItemsLen = (filteredMenuItemsRef.current || []).length;

        if (startIdx === null || startIdx < 0 || startIdx >= menuItemsLen) return;

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        draggingIndexRef.current = startIdx;
        setDraggingIndex(startIdx);
        setScrollEnabled(false);
        dragOffset.current = { x: 0, y: 0 };
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (evt, gestureState) => {
        const curIndex = draggingIndexRef.current;
        if (curIndex === null) return;

        pan.setValue({ x: gestureState.dx, y: gestureState.dy });

        const col = curIndex % 4;
        const row = Math.floor(curIndex / 4);
        const curX = col * W + W/2 + gestureState.dx + dragOffset.current.x;
        const curY = row * H + H/2 + gestureState.dy + dragOffset.current.y;

        // Calculate distance to current slot center
        const curSlotX = col * W + W/2;
        const curSlotY = row * H + H/2;
        const distToCurrent = Math.sqrt(Math.pow(curSlotX - curX, 2) + Math.pow(curSlotY - curY, 2));

        const menuItemsList = filteredMenuItemsRef.current || [];
        const menuItemsLen = menuItemsList.length;

        // Find the closest slot using Euclidean distance
        let closestIndex = curIndex;
        let minDistance = 99999;

        for (let i = 0; i < menuItemsLen; i++) {
          const sCol = i % 4;
          const sRow = Math.floor(i / 4);
          const sX = sCol * W + W/2;
          const sY = sRow * H + H/2;
          const dist = Math.sqrt(Math.pow(sX - curX, 2) + Math.pow(sY - curY, 2));
          if (dist < minDistance) {
            minDistance = dist;
            closestIndex = i;
          }
        }

        // Swap only if the touch is closer to the new slot with a hysteresis threshold (e.g. 20px) to prevent jittering
        if (closestIndex !== curIndex && closestIndex >= 0 && closestIndex < menuItemsLen && minDistance < distToCurrent - 20) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

          const colA = curIndex % 4;
          const rowA = Math.floor(curIndex / 4);
          const colB = closestIndex % 4;
          const rowB = Math.floor(closestIndex / 4);

          dragOffset.current.x += (colA - colB) * W;
          dragOffset.current.y += (rowA - rowB) * H;

          draggingIndexRef.current = closestIndex;
          setDraggingIndex(closestIndex);

          handleSwapRef.current(curIndex, closestIndex);
        }
      },
      onPanResponderRelease: () => {
        setDraggingIndex(null);
        draggingIndexRef.current = null;
        activeTouchIndexRef.current = null;
        setScrollEnabled(true);
        pan.setValue({ x: 0, y: 0 });
        dragOffset.current = { x: 0, y: 0 };
      }
    })
  ).current;

  // ─── Custom Staff Dashboard States ───
  const [productStats, setProductStats] = useState({ total_products: 0, total_categories: 0 });
  const [lowStocks, setLowStocks] = useState<any[]>([]);
  const [poStats, setPoStats] = useState({ total_pos: 0, pending_pos: 0, recent: [] as any[] });
  const [opnameCount, setOpnameCount] = useState(0);
  const [pendingPOCount, setPendingPOCount] = useState(0);
  const [pendingTableOrdersCount, setPendingTableOrdersCount] = useState(0);
  const [employeeStats, setEmployeeStats] = useState({ total: 0, present_today: 0, recent_attendances: [] as any[] });
  const [crmStats, setCrmStats] = useState({ total: 0, recent: [] as any[] });
  const [ppobStats, setPpobStats] = useState({ balance: 0, total_tx: 0, recent: [] as any[] });

  // Mobile settings states
  const [popupImage, setPopupImage] = useState<string | null>(null);
  const [showPopup, setShowPopup] = useState(false);

  // ─── Dashboard Filter States ───
  const [dashPeriod, setDashPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [filterLoading, setFilterLoading] = useState(false);
  const [dashBranches, setDashBranches] = useState<any[]>([]);
  const [selectedDashBranch, setSelectedDashBranch] = useState<string>('all');
  const [branchDropOpen, setBranchDropOpen] = useState(false);

  // ─── Attendance State ───
  const [attStatus, setAttStatus] = useState<any>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [attendanceModalVisible, setAttendanceModalVisible] = useState(false);
  const [qrOrderModalVisible, setQrOrderModalVisible] = useState(false);
  const [attLoadingStatus, setAttLoadingStatus] = useState(false);
  const [attPhoto, setAttPhoto] = useState<string | null>(null);
  const [attCameraActive, setAttCameraActive] = useState(false);
  const [attSubmitting, setAttSubmitting] = useState(false);
  const attCameraRef = React.useRef<any>(null);

  const navigation = useNavigation();
  const { setLowStockCount } = useInventoryStore();

  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
  const userPerms = user?.permissions || [];
  const hasReportView = userPerms.includes('report_view') || isOwnerOrAdmin;

  const hasProductAccess = userPerms.includes('product_view') || userPerms.includes('category_manage');
  const hasInventoryAccess = userPerms.includes('inventory_view') || userPerms.includes('opname_view');
  const hasEmployeeAccess = userPerms.includes('employee_view');
  const hasCrmAccess = userPerms.includes('crm_view') || userPerms.includes('loyalty_view');
  const hasPpobAccess = userPerms.includes('ppob_view');

  const load = async () => {
    setFilterLoading(true);
    try {
      const today = new Date();
      let startDate = today.toISOString().split('T')[0];
      if (dashPeriod === 'week') {
        startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      } else if (dashPeriod === 'month') {
        startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      }
      const filterParams: any = { start_date: startDate };
      if (selectedDashBranch !== 'all') filterParams.branch_id = selectedDashBranch;

      // Single aggregated API endpoint fetch (BFF)
      const res = await api.get('/admin/reports/transactions/homescreen-summary', { params: filterParams });
      const aggregatedData = res.data || {};

      // 1. License Check
      if (user && (user as any).roles?.[0] !== 'super_admin' && isOwnerOrAdmin) {
        const { has_subscription, subscription, tenant_status, plan } = aggregatedData.license || {};
        if (!has_subscription || subscription?.status !== 'active' || subscription?.is_expired || (tenant_status !== 'active' && tenant_status !== 'trial')) {
          setHasActiveSub(false);
          setActivePlan(null);
        } else {
          setHasActiveSub(true);
          setActivePlan(plan || null);
        }

        if (aggregatedData.system_settings && aggregatedData.system_settings.qris_activation_enabled !== undefined) {
          setGlobalQrisEnabled(aggregatedData.system_settings.qris_activation_enabled !== '0');
        }

        // Fetch active modules to check inabsen
        try {
          const modRes = await api.get('/admin/modules');
          const mods = modRes.data?.modules || [];
          const inabsen = mods.find((m: any) => m.key === 'inabsen');
          setInabsenActive(inabsen?.is_active === true);
        } catch (e) {
          // silently ignore
        }
      }

      // 2. Transaction Summary & Recent Transactions
      if (hasReportView) {
        setSummary(aggregatedData.summary || {
          total_revenue: 0,
          total_profit: 0,
          total_transactions: 0,
          growth_percent: 0 });

        const list = aggregatedData.recent_transactions ?? [];
        setRecentTx(Array.isArray(list) ? list.slice(0, 3) : []);
      } else {
        setSummary({
          total_revenue: 0,
          total_profit: 0,
          total_transactions: 0,
          growth_percent: 0 });

        setRecentTx([]);

        // Fallbacks for non-reporting cashier view
        if (hasProductAccess) {
          try {
            const [prodRes, catRes] = await Promise.all([
              api.get('/admin/products', { params: { per_page: 1 } }),
              api.get('/admin/categories')
            ]);
            setProductStats({
              total_products: prodRes.data?.total || 0,
              total_categories: catRes.data?.length || 0
            });
          } catch (e) {
            console.log('Failed to load products stats', e);
          }
        }

        if (hasProductAccess || hasInventoryAccess) {
          try {
            const lowRes = await api.get('/admin/inventory/reorder-suggestions');
            setLowStocks(lowRes.data || []);
          } catch (e) {
            console.log('Failed to load low stocks', e);
          }
        }

        if (hasInventoryAccess) {
          try {
            const [poRes, opnameRes] = await Promise.all([
              api.get('/admin/purchase-orders', { params: { per_page: 5 } }),
              api.get('/admin/stock-opnames', { params: { per_page: 1 } })
            ]);
            setPoStats({
              total_pos: poRes.data?.total || 0,
              pending_pos: poRes.data?.data?.filter((po: any) => po.status === 'pending').length || 0,
              recent: poRes.data?.data || []
            });
            setOpnameCount(opnameRes.data?.total || 0);
          } catch (e) {
            console.log('Failed to load PO stats', e);
          }
        }

        if (hasEmployeeAccess) {
          try {
            const [empRes, attRes] = await Promise.all([
              api.get('/admin/employees', { params: { per_page: 1 } }),
              api.get('/admin/attendances', { params: { per_page: 5 } })
            ]);
            setEmployeeStats({
              total: empRes.data?.total || 0,
              present_today: attRes.data?.data?.filter((a: any) => {
                const todayStr = new Date().toLocaleDateString('en-CA');
                return a.date === todayStr;
              }).length || 0,
              recent_attendances: attRes.data?.data || []
            });
          } catch (e) {
            console.log('Failed to load employee stats', e);
          }
        }

        if (hasCrmAccess) {
          try {
            const crmRes = await api.get('/admin/members', { params: { per_page: 5 } });
            setCrmStats({
              total: crmRes.data?.total || 0,
              recent: crmRes.data?.data || []
            });
          } catch (e) {
            console.log('Failed to load CRM stats', e);
          }
        }

        if (hasPpobAccess) {
          try {
            const [balRes, txRes] = await Promise.all([
              api.get('/admin/ppob/balance'),
              api.get('/admin/ppob/transactions', { params: { per_page: 5 } })
            ]);
            setPpobStats({
              balance: balRes.data?.balance || 0,
              total_tx: txRes.data?.total || 0,
              recent: txRes.data?.data || []
            });
          } catch (e) {
            console.log('Failed to load PPOB stats', e);
          }
        }
      }

      // 3. Low stock count
      setLowStockCount(aggregatedData.low_stock_count || 0);

      // 3b. Pending PO count
      setPendingPOCount(aggregatedData.pending_po_count || 0);

      // 4. Notifications count
      setUnreadCount(aggregatedData.unread_notifications_count || 0);

      // 5. Public System Settings (e.g. popups)
      if (aggregatedData.system_settings) {
        const enabledPopup = aggregatedData.system_settings.home_popup_enabled ?? '0';
        const imagePopup = aggregatedData.system_settings.home_popup_image ?? null;
        setPopupImage(imagePopup);
        if (enabledPopup === '1' && imagePopup && !popupDismissed) {
          setShowPopup(true);
        }
      }

      // 6. Attendance Status
      if ((user?.role === 'employee' || user?.roles?.includes('employee')) && aggregatedData.attendance_status) {
        setAttStatus(aggregatedData.attendance_status);
      }

      // 7. Public Blogs (handled independently)

      // 3c. Pending Table Orders count
      if (activePlan?.has_fnb_features) {
        try {
          const tableOrdersRes = await api.get('/admin/table-orders');
          const pendingOrders = tableOrdersRes.data?.data || [];
          const pendingCount = pendingOrders.filter((o: any) => o.status === 'pending').length;
          setPendingTableOrdersCount(pendingCount);
        } catch (err) {
          console.log('Failed to fetch table orders count:', err);
        }
      } else {
        setPendingTableOrdersCount(0);
      }

    } catch (e: any) {
      console.log('Failed loading dashboard summary:', e);
      if (e.response?.status === 403 && isOwnerOrAdmin) {
        setHasActiveSub(false);
      }
      setSummary({
        total_revenue: 0,
        total_profit: 0,
        total_transactions: 0,
        growth_percent: 0 });
      setRecentTx([]);
    }

    setLoading(false);
    setFilterLoading(false);
    if (user?.role === 'employee' || user?.roles?.includes('employee')) {
      fetchTodayAttendanceStatus();
    }
  };

  const fetchTodayAttendanceStatus = async () => {
    setAttLoadingStatus(true);
    try {
      const res = await api.get('/employee/today-attendance');
      setAttStatus(res.data);
    } catch (e) {
      console.log('Failed fetching today attendance status:', e);
    } finally {
      setAttLoadingStatus(false);
    }
  };

  const handleClockIn = async () => {
    setAttSubmitting(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      if (attStatus?.require_location) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Izin Ditolak', 'Akses lokasi diperlukan untuk melakukan absensi.');
          setAttSubmitting(false);
          return;
        }
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = location.coords.latitude;
        lng = location.coords.longitude;
      }

      const formData = new FormData();
      if (lat !== null && lng !== null) {
        formData.append('latitude', String(lat));
        formData.append('longitude', String(lng));
      }

      if (attStatus?.require_selfie) {
        if (!attPhoto) {
          showAlert('Foto Selfie Wajib', 'Anda harus mengambil foto selfie terlebih dahulu.');
          setAttSubmitting(false);
          return;
        }
        const filename = attPhoto.split('/').pop() || 'selfie.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        formData.append('photo', {
          uri: attPhoto,
          name: filename,
          type
        } as any);
      }

      await api.post('/employee/clock-in', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      showAlert('Sukses', 'Absen masuk (Clock In) berhasil dicatat.');
      setAttPhoto(null);
      setAttCameraActive(false);
      fetchTodayAttendanceStatus();
    } catch (e: any) {
      console.log('Failed clocking in:', e);
      showAlert('Gagal', e.response?.data?.message || 'Gagal melakukan absen masuk.');
    } finally {
      setAttSubmitting(false);
    }
  };

  const handleClockOut = async () => {
    setAttSubmitting(true);
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      if (attStatus?.require_location) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Izin Ditolak', 'Akses lokasi diperlukan untuk melakukan absensi.');
          setAttSubmitting(false);
          return;
        }
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = location.coords.latitude;
        lng = location.coords.longitude;
      }

      const formData = new FormData();
      if (lat !== null && lng !== null) {
        formData.append('latitude', String(lat));
        formData.append('longitude', String(lng));
      }

      if (attStatus?.require_selfie) {
        if (!attPhoto) {
          showAlert('Foto Selfie Wajib', 'Anda harus mengambil foto selfie terlebih dahulu.');
          setAttSubmitting(false);
          return;
        }
        const filename = attPhoto.split('/').pop() || 'selfie.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        formData.append('photo', {
          uri: attPhoto,
          name: filename,
          type
        } as any);
      }

      await api.post('/employee/clock-out', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      showAlert('Sukses', 'Absen keluar (Clock Out) berhasil dicatat.');
      setAttPhoto(null);
      setAttCameraActive(false);
      fetchTodayAttendanceStatus();
    } catch (e: any) {
      console.log('Failed clocking out:', e);
      showAlert('Gagal', e.response?.data?.message || 'Gagal melakukan absen keluar.');
    } finally {
      setAttSubmitting(false);
    }
  };

  useEffect(() => {
    load();
    // Fetch branches for filter
    api.get('/admin/branches/all').then(res => setDashBranches(res.data || [])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      load();
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashPeriod, selectedDashBranch]);

  useEffect(() => {
    const fetchHomeBlogs = async () => {
      try {
        const { data } = await api.get('/public/blogs');
        setBlogs(Array.isArray(data) ? data.slice(0, 5) : []);
      } catch (err) {
        console.log('Failed to fetch blogs for home screen:', err);
      }
    };
    fetchHomeBlogs();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const isMenuLocked = (item: any): boolean => {
    if ((user as any)?.roles?.[0] === 'super_admin') return false;
    if (!item.planKey) return false;
    if (!activePlan) return false;
    // Absensi: unlocked if inabsenActive even if plan says no
    if (item.planKey === 'has_attendance') return !(activePlan.has_attendance || inabsenActive);
    return !activePlan[item.planKey];
  };

  const getFilteredMenuItems = () => {
    if ((user as any)?.roles?.[0] === 'super_admin') return sortMenuItems(menuItems);

    const roleName = user?.role?.toLowerCase() || '';
    const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';

    let filtered = menuItems;

    // For cashiers: filter by permissions (still hidden if no permission)
    if (!isOwnerOrAdmin) {
      const userPermissions = user?.permissions || [];
      filtered = filtered.filter(item => {
        if (item.label === 'POS Kasir') return userPermissions.includes('pos_access');
        if (item.label === 'Produk') return userPermissions.includes('product_view');
        if (item.label === 'Gudang & Opname') return userPermissions.includes('opname_view') || userPermissions.includes('inventory_view');
        if (item.label === 'Absensi') return attStatus?.require_attendance === true;
        if (item.label === 'Karyawan') return userPermissions.includes('employee_view');
        if (item.label === 'Member') return userPermissions.includes('crm_view');
        if (item.label === 'Loyalty') return userPermissions.includes('loyalty_view');
        if (item.label === 'PPOB') return userPermissions.includes('ppob_view');
        if (item.label === 'Laporan') return userPermissions.includes('report_view');
        if (item.label === 'Supplier') return userPermissions.includes('supplier_view');
        if (item.label === 'Kas/Rekonsiliasi') return userPermissions.includes('cash_reconciliation_view');
        if (item.label === 'Kasbon') return userPermissions.includes('crm_view') || userPermissions.includes('pos_access');
        if (item.label === 'F&B QR Order') return userPermissions.includes('pos_access');
        // Owner-only menus hidden from cashier
        if (item.label === 'Analisis AI') return false;
        if (item.label === 'Modul') return false;
        if (item.label === 'Tampilan Kasir') return false;
        if (item.label === 'Pengaturan Toko') return false;
        if (item.label === 'QRIS Terpusat') return false;
        return true;
      });
    }
    // For owners/admins: show ALL items (license-locked ones still shown with lock icon)
    if (!globalQrisEnabled) {
      filtered = filtered.filter(item => item.label !== 'QRIS Terpusat');
    }

    return sortMenuItems(filtered);
  };

  const filteredMenuItems = getFilteredMenuItems();

  useEffect(() => {
    if (filteredMenuItems) {
      filteredMenuItemsRef.current = filteredMenuItems;
    }
  }, [filteredMenuItems]);

  if (loading) {
    return (
      <View style={styles.loadWrap}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={BRAND} />
        <Text style={styles.loadText}>Memuat dashboard InKasir...</Text>
      </View>
    );
  }



  const displayedMenuItems = menuLayout === 'grid'
    ? (filteredMenuItems.length <= 8
        ? filteredMenuItems
        : [
            ...filteredMenuItems.slice(0, 7),
            {
              icon: 'dots-horizontal-circle-outline',
              label: 'Selengkapnya',
              bg: 'transparent',
              color: '#F43F5E',
              image: require('../../../assets/icons/icon-more.png'),
              onPress: () => setAllMenusOpen(true)
            },
          ])
    : (isListExpanded
        ? [
            ...filteredMenuItems,
            {
              icon: 'chevron-up',
              label: 'Sembunyikan',
              bg: '#FFF',
              color: BRAND,
              isToggleBtn: true,
              onPress: () => setIsListExpanded(false)
            }
          ]
        : (filteredMenuItems.length <= 8
            ? filteredMenuItems
            : [
                ...filteredMenuItems.slice(0, 7),
                {
                  icon: 'chevron-down',
                  label: 'Lihat Selengkapnya',
                  bg: '#FFF',
                  color: BRAND,
                  isToggleBtn: true,
                  onPress: () => setIsListExpanded(true)
                }
              ])
      );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View style={{ flex: 1, backgroundColor: BG }}>
        <StatusBar style="dark" />

      {/* ── REDESIGNED PURE WHITE HEADER ── */}
      <View style={styles.whiteHeader}>
        <View style={styles.headerLeft}>
          <Text style={styles.brandName}>InKasir</Text>
        </View>
        {isOwnerOrAdmin && (
          <TouchableOpacity style={styles.bellBtn} activeOpacity={0.8} onPress={() => router.push('/notifications')}>
            <View>
              <MaterialCommunityIcons name="bell-outline" size={24} color="#2A1C15" />
              {unreadCount > 0 && (
                <View style={styles.badgeWrap}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        scrollEnabled={scrollEnabled}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[BRAND]} tintColor={BRAND} />}
        showsVerticalScrollIndicator={false}
      >
        {hasReportView ? (
          <>
            {/* ── FLIP HERO CARD: Penjualan (depan) / Laba Bersih (belakang) ── */}
            {filterLoading ? (
              <View style={{ height: 148, marginHorizontal: 0, marginBottom: 8, marginTop: 4, backgroundColor: '#E5E7EB', borderRadius: 0, padding: 20, justifyContent: 'space-between' }}>
                <SkeletonBox width="55%" height={11} borderRadius={6} />
                <SkeletonBox width="75%" height={32} borderRadius={8} style={{ marginTop: 8 }} />
                <View style={{ height: 1, backgroundColor: 'rgba(0,0,0,0.07)', marginVertical: 12 }} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <SkeletonBox width="40%" height={14} borderRadius={6} />
                  <SkeletonBox width={70} height={24} borderRadius={12} />
                </View>
              </View>
            ) : (
              <FlipHeroCard
                totalRevenue={summary?.total_revenue ?? 0}
                totalProfit={summary?.total_profit ?? (summary?.total_revenue ?? 0) * 0.35}
                totalTransactions={summary?.total_transactions ?? 0}
                growthPercent={summary?.growth_percent ?? 0}
              />
            )}


            {/* ── FILTER CABANG & PERIODE ── */}
            <View style={{ paddingHorizontal: 0, paddingVertical: 10, gap: 10 }}>
              {/* Period pills */}
              <View style={{ flexDirection: 'row', gap: 0 }}>
                {([{ key: 'today', label: 'Hari Ini' }, { key: 'week', label: '7 Hari' }, { key: 'month', label: '30 Hari' }] as const).map((p, idx) => (
                  <TouchableOpacity
                    key={p.key}
                    onPress={() => { setDashPeriod(p.key); }}
                    style={{
                      flex: 1, paddingVertical: 10, alignItems: 'center',
                      backgroundColor: dashPeriod === p.key ? BRAND : '#F5F5F5',
                      borderTopLeftRadius: idx === 0 ? 0 : 0,
                      borderBottomLeftRadius: idx === 0 ? 0 : 0,
                      borderTopRightRadius: idx === 2 ? 0 : 0,
                      borderBottomRightRadius: idx === 2 ? 0 : 0,
                      borderRightWidth: idx < 2 ? 0.8 : 0,
                      borderRightColor: 'rgba(255,255,255,0.3)',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: dashPeriod === p.key ? '#fff' : '#6B7280' }}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Branch selector */}
              {dashBranches.length > 1 && (
                <View>
                  <TouchableOpacity
                    onPress={() => setBranchDropOpen(!branchDropOpen)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <MaterialCommunityIcons name="storefront-outline" size={16} color={BRAND} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#2A1C15' }}>
                        {selectedDashBranch === 'all' ? 'Semua Outlet' : dashBranches.find(b => String(b.id) === selectedDashBranch)?.name || 'Outlet'}
                      </Text>
                    </View>
                    <MaterialCommunityIcons name={branchDropOpen ? 'chevron-up' : 'chevron-down'} size={18} color="#8A7A71" />
                  </TouchableOpacity>

                  {branchDropOpen && (
                    <View style={{ backgroundColor: '#fff', borderWidth: 1.2, borderColor: '#F4EAE1', borderRadius: 10, marginTop: 4, overflow: 'hidden' }}>
                      {[{ id: 'all', name: 'Semua Outlet' }, ...dashBranches].map(b => (
                        <TouchableOpacity
                          key={b.id}
                          onPress={() => { setSelectedDashBranch(String(b.id)); setBranchDropOpen(false); }}
                          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 0.8, borderBottomColor: '#F4EAE1', gap: 8 }}
                        >
                          <MaterialCommunityIcons
                            name={String(b.id) === selectedDashBranch ? 'check-circle' : 'circle-outline'}
                            size={16} color={String(b.id) === selectedDashBranch ? BRAND : '#D1D5DB'} />
                          <Text style={{ fontSize: 13, fontWeight: String(b.id) === selectedDashBranch ? '800' : '600', color: String(b.id) === selectedDashBranch ? BRAND : '#2A1C15' }}>
                            {b.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          </>
        ) : (
          <>
            {/* ── CUSTOM STAFF DASHBOARD WELCOME CARD ── */}
            <View style={{
              backgroundColor: '#fff',
              borderRadius: 12,
              borderWidth: 1.2,
              borderColor: '#F4EAE1',
              padding: 16,
              marginBottom: 16 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: BRAND }}>Dashboard Karyawan</Text>
              <Text style={{ fontSize: 12, color: '#8A7A71', marginTop: 4, fontWeight: '600', lineHeight: 18 }}>
                Selamat datang, {user?.name || 'Karyawan'}. Berikut adalah ringkasan modul kerja Anda.
              </Text>
            </View>

            {/* ── CUSTOM STATISTICS GRID ── */}
            <View style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              rowGap: 12,
              marginBottom: 16 }}>
              {hasProductAccess && (
                <>
                  <View style={styles.customStatCard}>
                    <View style={[styles.customStatIconWrap, { backgroundColor: '#FEF0ED' }]}>
                      <MaterialCommunityIcons name="package-variant-closed" size={20} color={BRAND} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.customStatLabel}>Total Produk</Text>
                      <Text style={styles.customStatVal}>{productStats.total_products}</Text>
                    </View>
                  </View>
                  <View style={styles.customStatCard}>
                    <View style={[styles.customStatIconWrap, { backgroundColor: '#FFF7ED' }]}>
                      <MaterialCommunityIcons name="apps" size={20} color="#EA580C" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.customStatLabel}>Total Kategori</Text>
                      <Text style={styles.customStatVal}>{productStats.total_categories}</Text>
                    </View>
                  </View>
                </>
              )}

              {hasInventoryAccess && (
                <>
                  <View style={styles.customStatCard}>
                    <View style={[styles.customStatIconWrap, { backgroundColor: '#FEFBEB' }]}>
                      <MaterialCommunityIcons name="inbox-arrow-down" size={20} color="#D97706" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.customStatLabel}>PO Pending</Text>
                      <Text style={styles.customStatVal}>{poStats.pending_pos}</Text>
                    </View>
                  </View>
                  <View style={styles.customStatCard}>
                    <View style={[styles.customStatIconWrap, { backgroundColor: '#F0FDF4' }]}>
                      <MaterialCommunityIcons name="file-document-outline" size={20} color="#166534" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.customStatLabel}>Total Opname</Text>
                      <Text style={styles.customStatVal}>{opnameCount}</Text>
                    </View>
                  </View>
                </>
              )}

              {hasEmployeeAccess && (
                <View style={styles.customStatCard}>
                  <View style={[styles.customStatIconWrap, { backgroundColor: '#EFF6FF' }]}>
                    <MaterialCommunityIcons name="account-group" size={20} color="#1E40AF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.customStatLabel}>Total Karyawan</Text>
                    <Text style={styles.customStatVal}>{employeeStats.total}</Text>
                  </View>
                </View>
              )}

              {hasCrmAccess && (
                <View style={styles.customStatCard}>
                  <View style={[styles.customStatIconWrap, { backgroundColor: '#FAF5FF' }]}>
                    <MaterialCommunityIcons name="card-account-details-outline" size={20} color="#6B21A8" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.customStatLabel}>Pelanggan Member</Text>
                    <Text style={styles.customStatVal}>{crmStats.total}</Text>
                  </View>
                </View>
              )}

              {hasPpobAccess && (
                <View style={[styles.customStatCard, { width: '100%' }]}>
                  <View style={[styles.customStatIconWrap, { backgroundColor: '#ECFEFF' }]}>
                    <MaterialCommunityIcons name="wallet-outline" size={20} color="#0891B2" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.customStatLabel}>Saldo Deposit PPOB</Text>
                    <Text style={styles.customStatVal}>{formatCurrency(ppobStats.balance)}</Text>
                  </View>
                </View>
              )}
            </View>
          </>
        )}

        {/* Quick Attendance Card for Employee */}
        {(user?.role === 'employee' || user?.roles?.includes('employee')) && attStatus?.require_attendance && (
          <View style={{ marginHorizontal: 20, marginTop: 16, backgroundColor: '#FFFFFF', borderRadius: 12, borderColor: '#F0E5DE', borderWidth: 1, padding: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MaterialCommunityIcons name="clock-outline" size={20} color={BRAND} />
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2A1C15' }}>Quick Absensi</Text>
              </View>
              <View style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 6,
                backgroundColor: attStatus?.attendance?.clock_in && attStatus?.attendance?.clock_out ? '#DCFCE7' : attStatus?.attendance?.clock_in ? '#EFF6FF' : '#FEE2E2'
              }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: attStatus?.attendance?.clock_in && attStatus?.attendance?.clock_out ? '#166534' : attStatus?.attendance?.clock_in ? '#2563EB' : '#991B1B' }}>
                  {attStatus?.attendance?.clock_in && attStatus?.attendance?.clock_out ? 'SELESAI' : attStatus?.attendance?.clock_in ? 'AKTIF BEKERJA' : 'BELUM CLOCK IN'}
                </Text>
              </View>
            </View>
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, color: '#64748B' }}>Masuk (Clock In)</Text>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E293B', marginTop: 2 }}>
                  {attStatus?.attendance?.clock_in ? attStatus.attendance.clock_in.substring(0, 5) : '-'}
                </Text>
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 10, color: '#64748B' }}>Keluar (Clock Out)</Text>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1E293B', marginTop: 2 }}>
                  {attStatus?.attendance?.clock_out ? attStatus.attendance.clock_out.substring(0, 5) : '-'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                setAttendanceModalVisible(true);
                fetchTodayAttendanceStatus();
              }}
              style={{ backgroundColor: BRAND, paddingVertical: 10, borderRadius: 8, marginTop: 12, alignItems: 'center' }}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>Lakukan Absensi</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── REDESIGNED MENU ── */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text style={styles.sectionTitle}>
            {isEditMode ? 'Atur Letak Menu (Geser Icon)' : 'Menu'}
          </Text>
          {isEditMode ? (
            <TouchableOpacity
              onPress={() => {
                setIsEditMode(false);
                setScrollEnabled(true);
              }}
              style={{
                backgroundColor: '#F1F5F9',
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: '#E2E8F0'
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569' }}>Selesai</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 8, padding: 2, gap: 2 }}>
              <TouchableOpacity
                onPress={() => toggleMenuLayout('grid')}
                style={{
                  padding: 6,
                  borderRadius: 6,
                  backgroundColor: menuLayout === 'grid' ? '#FFF' : 'transparent',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: menuLayout === 'grid' ? 0.1 : 0,
                  shadowRadius: 1,
                  elevation: menuLayout === 'grid' ? 1 : 0,
                }}
              >
                <MaterialCommunityIcons
                  name="view-grid-outline"
                  size={16}
                  color={menuLayout === 'grid' ? BRAND : '#64748B'}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => toggleMenuLayout('list')}
                style={{
                  padding: 6,
                  borderRadius: 6,
                  backgroundColor: menuLayout === 'list' ? '#FFF' : 'transparent',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: menuLayout === 'list' ? 0.1 : 0,
                  shadowRadius: 1,
                  elevation: menuLayout === 'list' ? 1 : 0,
                }}
              >
                <MaterialCommunityIcons
                  name="view-list"
                  size={16}
                  color={menuLayout === 'list' ? BRAND : '#64748B'}
                />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {isEditMode ? (
          <View
            {...panResponder.panHandlers}
            style={[
              styles.actionsGrid,
              {
                position: 'relative',
                height: Math.ceil(filteredMenuItems.length / 4) * H,
                marginBottom: 20
              }
            ]}
          >
            {filteredMenuItems.map((item: any, index: number) => {
              const col = index % 4;
              const row = Math.floor(index / 4);
              const isDragging = index === draggingIndex;

              return (
                <Animated.View
                  key={item.label}
                  onTouchStart={() => {
                    activeTouchIndexRef.current = index;
                  }}
                  style={[
                    {
                      position: 'absolute',
                      left: col * W,
                      top: row * H,
                      width: W,
                      height: H,
                      alignItems: 'center',
                    },
                    isDragging
                      ? {
                          zIndex: 999,
                          transform: [
                            { translateX: Animated.add(pan.x, new Animated.Value(dragOffset.current.x)) },
                            { translateY: Animated.add(pan.y, new Animated.Value(dragOffset.current.y)) },
                            { scale: 1.15 }
                          ],
                          opacity: 0.95,
                          shadowColor: '#000',
                          shadowOffset: { width: 0, height: 6 },
                          shadowOpacity: 0.25,
                          shadowRadius: 8,
                          elevation: 8,
                        }
                      : {
                          zIndex: 1,
                          transform: [
                            { rotate: rotateInterpolation }
                          ]
                        }
                  ]}
                >
                  <View style={styles.actionCard}>
                    <View style={[styles.actionIconWrap, { backgroundColor: item.image ? 'transparent' : item.bg }]}>
                      {item.image ? (
                        <RNImage source={item.image} style={{ width: 46, height: 46, resizeMode: 'contain' }} />
                      ) : (
                        <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                      )}
                    </View>
                  </View>
                  <Text style={styles.actionLabel} numberOfLines={2}>{item.label}</Text>
                </Animated.View>
              );
            })}
          </View>
        ) : (
          <View style={menuLayout === 'grid' ? styles.actionsGrid : styles.actionsList}>
            {displayedMenuItems.map((item: any) => {
              const locked = isMenuLocked(item);
              
              if (menuLayout === 'list') {
                const isToggle = item.isToggleBtn;
                return (
                  <TouchableOpacity
                    key={item.label}
                    style={[styles.listItemContainer, locked && !isToggle && { opacity: 0.55 }]}
                    onLongPress={() => {
                      if (locked || isToggle) return;
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                      setIsEditMode(true);
                      setScrollEnabled(false);
                    }}
                    onPress={() => {
                      if (isToggle) {
                        item.onPress();
                        return;
                      }
                      if (locked) {
                        Alert.alert(
                          '🔒 Fitur Terkunci',
                          `Fitur "${item.label}" tidak tersedia di paket Anda saat ini.\n\nUpgrade lisensi untuk menggunakan fitur ini.`,
                          [{ text: 'OK' }]
                        );
                        return;
                      }
                      if (item.label === 'F&B QR Order') {
                        setQrOrderModalVisible(true);
                      } else if (item.label === 'Absensi' && (user?.role === 'employee' || user?.roles?.includes('employee'))) {
                        setAttendanceModalVisible(true);
                        fetchTodayAttendanceStatus();
                      } else {
                        item.onPress();
                      }
                    }}
                    activeOpacity={locked && !isToggle ? 1 : 0.8}
                  >
                    <View style={[styles.listIconWrap, { backgroundColor: isToggle ? '#FFF8F2' : (item.image ? 'transparent' : item.bg) }]}>
                      {item.image && !isToggle ? (
                        <RNImage source={item.image} style={{ width: 28, height: 28, resizeMode: 'contain' }} />
                      ) : (
                        <MaterialCommunityIcons name={item.icon as any} size={18} color={item.color || BRAND} />
                      )}
                      {!isToggle && item.label === 'Gudang & Opname' && pendingPOCount > 0 && (
                        <View style={[styles.menuBadgeWrap, { top: -4, right: -4 }]}>
                          <Text style={styles.menuBadgeText}>
                            {pendingPOCount > 99 ? '99+' : pendingPOCount}
                          </Text>
                        </View>
                      )}
                      {!isToggle && item.label === 'F&B QR Order' && pendingTableOrdersCount > 0 && (
                        <View style={[styles.menuBadgeWrap, { top: -4, right: -4 }]}>
                          <Text style={styles.menuBadgeText}>
                            {pendingTableOrdersCount > 99 ? '99+' : pendingTableOrdersCount}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.listItemLabel, isToggle && { color: BRAND }]}>{item.label}</Text>
                      {!isToggle && (
                        <Text style={styles.listItemSub}>
                          {item.label === 'POS Kasir' && 'Buka kasir & catat transaksi penjualan'}
                          {item.label === 'Produk' && 'Kelola produk, kategori, & harga jual'}
                          {item.label === 'Gudang & Opname' && 'Kontrol stok, PO, & stok opname'}
                          {item.label === 'Karyawan' && 'Kelola staf & hak akses kasir'}
                          {item.label === 'Absensi' && 'Catat kehadiran & clock-in/out staf'}
                          {item.label === 'Member' && 'Kelola data pelanggan & membership'}
                          {item.label === 'Kasbon' && 'Kelola piutang & cicilan pelanggan'}
                          {item.label === 'Loyalty' && 'Atur program poin & loyalty reward'}
                          {item.label === 'Analisis AI' && 'Analisis AI terpadu untuk bisnis Anda'}
                          {item.label === 'Laporan' && 'Laporan keuangan, sales, & laba rugi'}
                          {item.label === 'PPOB' && 'Penjualan pulsa, paket data, & tagihan'}
                          {item.label === 'Supplier' && 'Kelola pemasok & vendor PO'}
                          {item.label === 'Kas/Rekonsiliasi' && 'Rekonsiliasi kas laci kasir'}
                          {item.label === 'Tampilan Kasir' && 'Ubah layout antarmuka kasir'}
                          {item.label === 'Pengaturan Toko' && 'Kelola profil, printer, & struk'}
                          {item.label === 'Keuangan Pribadi' && 'Kelola pengeluaran, pemasukan & dompet pribadi'}
                          {item.label === 'QRIS Terpusat' && 'Aktivasi QRIS Terpusat & kelola penarikan dana'}
                        </Text>
                      )}
                    </View>
                    <MaterialCommunityIcons
                      name={isToggle ? (item.icon === 'chevron-up' ? 'chevron-up' : 'chevron-down') : (locked ? "lock" : "chevron-right")}
                      size={18}
                      color={isToggle ? BRAND : (locked ? "#EF4444" : "#A39081")}
                    />
                  </TouchableOpacity>
                );
              }

              // Default Grid View
              return (
                <TouchableOpacity
                  key={item.label}
                  style={[styles.menuItemContainer, locked && { opacity: 0.55 }]}
                  onLongPress={() => {
                    if (locked) return;
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                    setIsEditMode(true);
                    setScrollEnabled(false);
                  }}
                  onPress={() => {
                    if (locked) {
                      Alert.alert(
                        '🔒 Fitur Terkunci',
                        `Fitur "${item.label}" tidak tersedia di paket Anda saat ini.\n\nUpgrade lisensi untuk menggunakan fitur ini.`,
                        [{ text: 'OK' }]
                      );
                      return;
                    }
                    if (item.label === 'F&B QR Order') {
                      setQrOrderModalVisible(true);
                    } else if (item.label === 'Absensi' && (user?.role === 'employee' || user?.roles?.includes('employee'))) {
                      setAttendanceModalVisible(true);
                      fetchTodayAttendanceStatus();
                    } else {
                      item.onPress();
                    }
                  }}
                  activeOpacity={locked ? 1 : 0.8}
                >
                  <View style={[styles.actionCard, locked ? { position: 'relative' } : {}]}>
                    <View style={[styles.actionIconWrap, { backgroundColor: item.image ? 'transparent' : item.bg }]}>
                      {item.image ? (
                        <RNImage source={item.image} style={{ width: 46, height: 46, resizeMode: 'contain' }} />
                      ) : (
                        <MaterialCommunityIcons name={item.icon as any} size={20} color={item.color} />
                      )}
                      {item.label === 'Gudang & Opname' && pendingPOCount > 0 && (
                        <View style={styles.menuBadgeWrap}>
                          <Text style={styles.menuBadgeText}>
                            {pendingPOCount > 99 ? '99+' : pendingPOCount}
                          </Text>
                        </View>
                      )}
                      {item.label === 'F&B QR Order' && pendingTableOrdersCount > 0 && (
                        <View style={styles.menuBadgeWrap}>
                          <Text style={styles.menuBadgeText}>
                            {pendingTableOrdersCount > 99 ? '99+' : pendingTableOrdersCount}
                          </Text>
                        </View>
                      )}
                    </View>
                    {locked && (
                      <View style={{
                        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                        borderRadius: 14, justifyContent: 'center', alignItems: 'center',
                        backgroundColor: 'rgba(15,23,42,0.45)',
                      }}>
                        <MaterialCommunityIcons name="lock" size={20} color="#FBBF24" />
                      </View>
                    )}
                  </View>
                  <Text style={[styles.actionLabel, locked && { color: '#94A3B8' }]} numberOfLines={2}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {hasReportView ? (
          <>
            {/* ── REDESIGNED TRANSAKSI TERAKHIR ── */}
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Transaksi Terakhir</Text>
              <TouchableOpacity onPress={() => router.push('/reports')} style={styles.seeAllOutlineBtn}>
                <Text style={styles.seeAllOutlineText}>Lihat Semua</Text>
              </TouchableOpacity>
            </View>

            {filterLoading ? (
              /* Skeleton 3 baris transaksi */
              <View style={{ gap: 10 }}>
                {[0, 1, 2].map(i => (
                  <View key={i} style={{ backgroundColor: '#F9FAFB', borderRadius: 12, padding: 16, gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <SkeletonBox width={40} height={40} borderRadius={20} />
                      <View style={{ flex: 1, gap: 6 }}>
                        <SkeletonBox width="60%" height={12} borderRadius={6} />
                        <SkeletonBox width="40%" height={10} borderRadius={6} />
                      </View>
                      <SkeletonBox width={80} height={16} borderRadius={6} />
                    </View>
                  </View>
                ))}
              </View>
            ) : recentTx.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Belum ada transaksi hari ini.</Text>
              </View>
            ) : (
              recentTx.map((item: any) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.mockupCard}
                  onPress={() => router.push({ pathname: '/transaction-detail', params: { id: item.id } })}
                  activeOpacity={0.8}
                >
                  <View style={styles.mockupCardPressable}>
                    <View style={styles.mockupCardLeft}>
                      <View style={styles.iconCircle}>
                        <MaterialCommunityIcons name="receipt-text-outline" size={22} color={BRAND} />
                      </View>
                      <View style={styles.mockupDetails}>
                        <Text style={styles.mockupName}>{item.transaction_code}</Text>
                        <Text style={styles.mockupSku}>{formatDate(item.created_at)}</Text>
                      </View>
                    </View>

                    <View style={styles.mockupCardRight}>
                      <Text style={[styles.mockupPrice, { color: BRAND }]}>{formatCurrency(item.total)}</Text>

                      <View style={[styles.mockupStatusBadge, { backgroundColor: '#ECFDF5', marginTop: 4 }]}>
                        <Text style={[styles.mockupStatusText, { color: '#10B981', fontSize: 8, textTransform: 'uppercase' }]}>
                          SUKSES
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.cardFooterDivider} />

                  <View style={styles.cardFooterRow}>
                    <View style={styles.footerBadge}>
                      <MaterialCommunityIcons name="storefront-outline" size={13} color="#8A7A71" />
                      <Text style={styles.footerBadgeText}> {item.branch?.name || 'Cabang Utama'}</Text>
                    </View>

                    <View style={[styles.footerBadge, { backgroundColor: '#F0E5DE', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }]}>
                      <MaterialCommunityIcons name="credit-card-outline" size={13} color={BRAND} />
                      <Text style={[styles.footerBadgeText, { color: BRAND, fontWeight: '800' }]}>
                        {' '}{getPaymentLabel(item.payments?.[0]?.method || item.payment_method || 'cash')}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </>
        ) : (
          <>
            {/* ── CUSTOM DETAIL LISTS BASED ON PERMISSIONS ── */}
            {(hasProductAccess || hasInventoryAccess) && (
              <View style={{ marginBottom: 20 }}>
                <View style={[styles.sectionRow, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <MaterialCommunityIcons name="alert" size={16} color="#EF4444" />
                  <Text style={styles.sectionTitle}>Peringatan Stok Kritis</Text>
                </View>
                {lowStocks.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Stok semua produk aman.</Text>
                  </View>
                ) : (
                  lowStocks.slice(0, 5).map((item: any, idx: number) => (
                    <View key={idx} style={styles.detailListItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{item.product?.name}</Text>
                        <Text style={styles.listItemSubtitle}>{item.branch?.name || 'Cabang Utama'}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.listItemValue, { color: '#EF4444' }]}>Stok: {item.quantity}</Text>
                        <Text style={styles.listItemSubtitle}>Min: {item.min_stock}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {hasInventoryAccess && (
              <View style={{ marginBottom: 20 }}>
                <View style={[styles.sectionRow, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <MaterialCommunityIcons name="package-variant" size={16} color={BRAND} />
                  <Text style={styles.sectionTitle}>Purchase Orders Terbaru</Text>
                  <TouchableOpacity onPress={() => router.push('/warehouse')} style={styles.seeAllOutlineBtn}>
                    <Text style={styles.seeAllOutlineText}>Lihat Semua</Text>
                  </TouchableOpacity>
                </View>
                {poStats.recent.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Tidak ada Purchase Order.</Text>
                  </View>
                ) : (
                  poStats.recent.map((item: any, idx: number) => (
                    <TouchableOpacity
                      key={idx}
                      style={styles.detailListItem}
                      activeOpacity={0.8}
                      onPress={() => router.push({ pathname: '/po-detail', params: { id: item.id } })}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{item.po_number}</Text>
                        <Text style={styles.listItemSubtitle}>{formatOnlyDate(item.created_at)}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.listItemValue}>{formatCurrency(item.grand_total)}</Text>
                        <View style={{
                          backgroundColor: item.status === 'completed' || item.status === 'received' ? '#DCFCE7' : '#FEE2E2',
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 4,
                          marginTop: 4
                        }}>
                          <Text style={{ fontSize: 9, fontWeight: '700', color: item.status === 'completed' || item.status === 'received' ? '#166534' : '#991B1B' }}>
                            {item.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            )}

            {hasEmployeeAccess && (
              <View style={{ marginBottom: 20 }}>
                <View style={[styles.sectionRow, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <MaterialCommunityIcons name="calendar-clock" size={16} color={BRAND} />
                  <Text style={styles.sectionTitle}>Log Absensi Karyawan</Text>
                  <TouchableOpacity onPress={() => router.push({ pathname: '/employee-management', params: { view: 'attendance' } })} style={styles.seeAllOutlineBtn}>
                    <Text style={styles.seeAllOutlineText}>Lihat Semua</Text>
                  </TouchableOpacity>
                </View>
                {employeeStats.recent_attendances.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Belum ada absensi hari ini.</Text>
                  </View>
                ) : (
                  employeeStats.recent_attendances.map((item: any, idx: number) => (
                    <View key={idx} style={styles.detailListItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{item.employee?.name}</Text>
                        <Text style={styles.listItemSubtitle}>{formatOnlyDate(item.date)}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.listItemValue}>Masuk: {item.clock_in || '-'}</Text>
                        <View style={{
                          backgroundColor: item.status === 'present' ? '#DCFCE7' : '#FEF3C7',
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 4,
                          marginTop: 4
                        }}>
                          <Text style={{ fontSize: 9, fontWeight: '700', color: item.status === 'present' ? '#166534' : '#D97706' }}>
                            {item.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {hasCrmAccess && (
              <View style={{ marginBottom: 20 }}>
                <View style={[styles.sectionRow, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <MaterialCommunityIcons name="account-multiple" size={16} color={BRAND} />
                  <Text style={styles.sectionTitle}>Member Baru</Text>
                  <TouchableOpacity onPress={() => router.push('/crm')} style={styles.seeAllOutlineBtn}>
                    <Text style={styles.seeAllOutlineText}>Lihat Semua</Text>
                  </TouchableOpacity>
                </View>
                {crmStats.recent.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Belum ada member terdaftar.</Text>
                  </View>
                ) : (
                  crmStats.recent.map((item: any, idx: number) => (
                    <View key={idx} style={styles.detailListItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{item.name}</Text>
                        <Text style={styles.listItemSubtitle}>{item.tier || 'Regular'}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.listItemValue}>Poin: {item.total_points}</Text>
                        <Text style={styles.listItemSubtitle}>Spent: {formatCurrency(item.total_spent)}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {hasPpobAccess && (
              <View style={{ marginBottom: 20 }}>
                <View style={[styles.sectionRow, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <MaterialCommunityIcons name="cellphone-text" size={16} color={BRAND} />
                  <Text style={styles.sectionTitle}>Transaksi PPOB Terbaru</Text>
                  <TouchableOpacity onPress={() => router.push('/ppob')} style={styles.seeAllOutlineBtn}>
                    <Text style={styles.seeAllOutlineText}>Lihat Semua</Text>
                  </TouchableOpacity>
                </View>
                {ppobStats.recent.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Belum ada transaksi PPOB terbaru.</Text>
                  </View>
                ) : (
                  ppobStats.recent.map((item: any, idx: number) => (
                    <View key={idx} style={styles.detailListItem}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{item.product_name || 'Transaksi PPOB'}</Text>
                        <Text style={styles.listItemSubtitle}>Pelanggan: {item.customer_no}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.listItemValue}>{formatCurrency(item.price)}</Text>
                        <View style={{
                          backgroundColor: item.status === 'success' ? '#DCFCE7' : item.status === 'failed' ? '#FEE2E2' : '#FEF3C7',
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 4,
                          marginTop: 4
                        }}>
                          <Text style={{ fontSize: 9, fontWeight: '700', color: item.status === 'success' ? '#166534' : item.status === 'failed' ? '#991B1B' : '#D97706' }}>
                            {item.status.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </>
        )}
        {/* ── REDESIGNED BLOG & EDUKASI GRID ── */}
        {blogs && blogs.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Edukasi & Blog Bisnis</Text>
              <TouchableOpacity onPress={() => router.push('/blog')} style={styles.seeAllOutlineBtn}>
                <Text style={styles.seeAllOutlineText}>Lihat Semua</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingLeft: 16, paddingRight: 16 }}
            >
              {blogs.map((item: any) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.blogGridCard}
                  onPress={() => {
                    router.push({
                      pathname: '/blog',
                      params: { autoOpenSlug: item.slug }
                    } as any);
                  }}
                  activeOpacity={0.9}
                >
                  {item.image_url ? (
                    <RNImage source={{ uri: item.image_url }} style={styles.blogGridImage} />
                  ) : (
                    <View style={styles.blogGridImagePlaceholder}>
                      <MaterialCommunityIcons name="image-outline" size={24} color="#C4B5AC" />
                    </View>
                  )}
                  <View style={styles.blogGridContent}>
                    <Text style={styles.blogGridTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.blogGridSnippet} numberOfLines={2}>
                      {item.content ? item.content.replace(/<[^>]*>/g, '') : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Transaction Details Modal/Dialog */}
      <Portal>

        {/* ── PROMOTIONAL POPUP MODAL ── */}
        <Modal
          visible={showPopup}
          transparent={true}
          animationType="fade"
          onRequestClose={() => {
            setShowPopup(false);
            popupDismissed = true;
          }}
        >
          <View style={styles.popupOverlay}>
            <View style={styles.popupContent}>
              {popupImage && (
                <RNImage
                  source={{ uri: popupImage }}
                  style={styles.popupImage}
                  resizeMode="contain"
                />
              )}
              <TouchableOpacity
                style={styles.popupCloseButton}
                activeOpacity={0.85}
                onPress={() => {
                  setShowPopup(false);
                  popupDismissed = true;
                }}
              >
                <MaterialCommunityIcons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      </Portal>


      {/* ── PERSISTENT SUBSCRIPTION LOCK MODAL ── */}
      <Modal
        visible={!hasActiveSub && isOwnerOrAdmin}
        transparent
        animationType="fade"
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20
        }}>
          <View style={{
            width: '90%',
            backgroundColor: '#FFFFFF',
            borderRadius: 24,
            padding: 28,
            alignItems: 'center' }}>
            <View style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: '#FEE2E2',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: 20
            }}>
              <MaterialCommunityIcons name="alert-circle-outline" size={40} color="#EF4444" />
            </View>

            <Text style={{
              fontSize: 18,
              fontWeight: '900',
              color: '#1E293B',
              marginBottom: 10,
              textAlign: 'center'
            }}>
              Tidak Ada Langganan Aktif
            </Text>

            <Text style={{
              fontSize: 13,
              fontWeight: '600',
              color: '#64748B',
              textAlign: 'center',
              lineHeight: 20,
              marginBottom: 20
            }}>
              Anda belum memiliki langganan aktif. Silakan pilih paket upgrade di bawah ini.
            </Text>

            <View style={{
              backgroundColor: '#F8FAFC',
              borderRadius: 12,
              padding: 14,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              width: '100%',
              marginBottom: 24
            }}>
              <Text style={{
                fontSize: 11,
                fontWeight: '800',
                color: '#475569',
                textAlign: 'center',
                lineHeight: 16
              }}>
                Silakan lakukan perpanjangan atau upgrade paket melalui Web Panel Admin Anda.
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => Linking.openURL('https://wa.me/6282212345678')}
              activeOpacity={0.85}
              style={{
                width: '100%',
                backgroundColor: BRAND,
                borderRadius: 12,
                height: 48,
                justifyContent: 'center',
                alignItems: 'center',
                flexDirection: 'row',
                gap: 8,
                marginBottom: 12
              }}
            >
              <MaterialCommunityIcons name="whatsapp" size={20} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
                Hubungi Support
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={async () => {
                await logout();
                router.replace('/login');
              }}
              activeOpacity={0.8}
              style={{
                width: '100%',
                height: 48,
                justifyContent: 'center',
                alignItems: 'center'
              }}
            >
              <Text style={{ color: '#EF4444', fontWeight: '700', fontSize: 14 }}>
                Keluar Akun
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── BOTTOM SHEET MODAL FOR ALL MENUS ── */}
      <Modal
        visible={allMenusOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAllMenusOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setAllMenusOpen(false)}
        >
          <View style={styles.bottomSheetContainer}>
            <TouchableOpacity activeOpacity={1} style={{ width: '100%' }}>
              {/* Bottom Sheet Handle */}
              <View style={styles.bottomSheetHandle} />
              
              <View style={styles.bottomSheetHeader}>
                <Text style={styles.bottomSheetTitle}>Semua Menu</Text>
                <TouchableOpacity
                  onPress={() => setAllMenusOpen(false)}
                  style={styles.bottomSheetCloseBtn}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="close" size={20} color="#8A7A71" />
                </TouchableOpacity>
              </View>

              <Divider style={{ backgroundColor: '#FAF5F1', height: 1, marginBottom: 20 }} />

              {/* Grid of all menu items */}
              <View style={styles.bottomSheetGrid}>
                {filteredMenuItems.map((item: any) => {
                  const locked = isMenuLocked(item);
                  return (
                    <TouchableOpacity
                      key={item.label}
                      style={[styles.bottomSheetMenuItemContainer, locked && { opacity: 0.55 }]}
                      onPress={() => {
                        if (locked) {
                          Alert.alert(
                            '🔒 Fitur Terkunci',
                            `Fitur "${item.label}" tidak tersedia di paket Anda saat ini.\n\nUpgrade lisensi untuk menggunakan fitur ini.`,
                            [{ text: 'OK' }]
                          );
                          return;
                        }
                        setAllMenusOpen(false);
                        if (item.label === 'F&B QR Order') {
                          setQrOrderModalVisible(true);
                        } else if (item.label === 'Absensi' && (user?.role === 'employee' || user?.roles?.includes('employee'))) {
                          setAttendanceModalVisible(true);
                          fetchTodayAttendanceStatus();
                        } else {
                          item.onPress();
                        }
                      }}
                      activeOpacity={locked ? 1 : 0.8}
                    >
                      <View style={[styles.bottomSheetActionCard, locked ? { position: 'relative' } : {}]}>
                        <View style={[styles.actionIconWrap, { backgroundColor: item.image ? 'transparent' : item.bg }]}>
                          {item.image ? (
                            <RNImage source={item.image} style={{ width: 46, height: 46, resizeMode: 'contain' }} />
                          ) : (
                            <MaterialCommunityIcons name={item.icon as any} size={22} color={item.color} />
                          )}
                        </View>
                        {locked && (
                          <View style={{
                            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                            borderRadius: 14, justifyContent: 'center', alignItems: 'center',
                            backgroundColor: 'rgba(15,23,42,0.45)',
                          }}>
                            <MaterialCommunityIcons name="lock" size={20} color="#FBBF24" />
                          </View>
                        )}
                      </View>
                      <Text style={[styles.actionLabel, locked && { color: '#94A3B8' }]} numberOfLines={2}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── BOTTOM SHEET MODAL FOR F&B QR ORDER OPTIONS ── */}
      <Modal
        visible={qrOrderModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setQrOrderModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setQrOrderModalVisible(false)}
        >
          <View style={styles.bottomSheetContainer}>
            <TouchableOpacity activeOpacity={1} style={{ width: '100%' }}>
              {/* Bottom Sheet Handle */}
              <View style={styles.bottomSheetHandle} />
              
              <View style={styles.bottomSheetHeader}>
                <Text style={styles.bottomSheetTitle}>F&B QR Order</Text>
                <TouchableOpacity
                  onPress={() => setQrOrderModalVisible(false)}
                  style={styles.bottomSheetCloseBtn}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons name="close" size={20} color="#8A7A71" />
                </TouchableOpacity>
              </View>

              <View style={{ height: 1, backgroundColor: '#F4EAE1', marginBottom: 20 }} />

              <View style={{ gap: 12, paddingBottom: Platform.OS === 'ios' ? 40 : 24 }}>
                {/* Option 1: Monitor Order Meja */}
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: '#FFF2EB',
                    borderRadius: 12,
                    borderWidth: 1.2,
                    borderColor: '#FED7AA',
                    padding: 14,
                  }}
                  onPress={() => {
                    setQrOrderModalVisible(false);
                    router.push('/table-orders-list');
                  }}
                  activeOpacity={0.8}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: BRAND, justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                    <MaterialCommunityIcons name="receipt" size={20} color="#FFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>Daftar Pesanan Meja</Text>
                    <Text style={{ fontSize: 10, color: '#A39081', marginTop: 1, fontWeight: '600' }}>Monitor antrean pesanan aktif pelanggan dari meja</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#A39081" />
                </TouchableOpacity>

                {/* Option 2: Kelola Meja & QR */}
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: '#F0FDF4',
                    borderRadius: 12,
                    borderWidth: 1.2,
                    borderColor: '#BBF7D0',
                    padding: 14,
                  }}
                  onPress={() => {
                    setQrOrderModalVisible(false);
                    router.push('/restaurant-tables');
                  }}
                  activeOpacity={0.8}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#22C55E', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                    <MaterialCommunityIcons name="qrcode" size={20} color="#FFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>Meja & QR Code</Text>
                    <Text style={{ fontSize: 10, color: '#A39081', marginTop: 1, fontWeight: '600' }}>Daftarkan nomor meja dan unduh/cetak stiker QR Code</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#A39081" />
                </TouchableOpacity>

                {/* Option 3: Pengaturan QR Order */}
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: '#F8FAFC',
                    borderRadius: 12,
                    borderWidth: 1.2,
                    borderColor: '#E2E8F0',
                    padding: 14,
                  }}
                  onPress={() => {
                    setQrOrderModalVisible(false);
                    router.push('/qr-order-settings');
                  }}
                  activeOpacity={0.8}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#64748B', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                    <MaterialCommunityIcons name="cog" size={20} color="#FFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#2A1C15' }}>Pengaturan QR Order</Text>
                    <Text style={{ fontSize: 10, color: '#A39081', marginTop: 1, fontWeight: '600' }}>Biaya layanan (service charge), warna tema & warna header</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#A39081" />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── MODAL ABSENSI KARYAWAN ── */}
      <Modal
        visible={attendanceModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          if (!attCameraActive) {
            setAttendanceModalVisible(false);
          }
        }}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 450, backgroundColor: '#fff', borderRadius: 16, padding: 20 }}>
            
            {/* Header Modal */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#2A1C15' }}>Absensi Harian Karyawan</Text>
              <TouchableOpacity onPress={() => { setAttendanceModalVisible(false); setAttPhoto(null); setAttCameraActive(false); }}>
                <MaterialCommunityIcons name="close" size={24} color="#2A1C15" />
              </TouchableOpacity>
            </View>

            {attLoadingStatus ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={BRAND} />
                <Text style={{ marginTop: 10, color: '#8A7A71', fontSize: 13 }}>Memeriksa status absensi...</Text>
              </View>
            ) : !attStatus ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <Text style={{ color: '#EF4444', marginBottom: 12 }}>Gagal memuat status absensi.</Text>
                <TouchableOpacity onPress={fetchTodayAttendanceStatus} style={{ backgroundColor: BRAND, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 }}>
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>Coba Lagi</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }} contentContainerStyle={{ paddingBottom: 10 }}>
                {/* Status Card */}
                <View style={{ backgroundColor: '#F1F5F9', padding: 14, borderRadius: 10, marginBottom: 16 }}>
                  <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2A1C15', marginBottom: 8 }}>
                    Status Hari Ini ({new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })})
                  </Text>
                  
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                    <View>
                      <Text style={{ fontSize: 11, color: '#8A7A71' }}>Clock In</Text>
                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: attStatus?.attendance?.clock_in ? '#10B981' : '#8A7A71', marginTop: 2 }}>
                        {attStatus?.attendance?.clock_in ? attStatus.attendance.clock_in.substring(0, 5) : 'Belum Absen'}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 11, color: '#8A7A71' }}>Clock Out</Text>
                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: attStatus?.attendance?.clock_out ? '#EF4444' : '#8A7A71', marginTop: 2 }}>
                        {attStatus?.attendance?.clock_out ? attStatus.attendance.clock_out.substring(0, 5) : 'Belum Absen'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Tampilan Kondisional Berdasarkan Status Absen */}
                {attStatus?.attendance?.clock_in && attStatus?.attendance?.clock_out ? (
                  /* SUDAH SELESAI ABSEN HARI INI */
                  <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                    <MaterialCommunityIcons name="check-circle" size={64} color="#10B981" />
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#2A1C15', marginTop: 12 }}>Absensi Selesai</Text>
                    <Text style={{ fontSize: 13, color: '#8A7A71', textAlign: 'center', marginTop: 6 }}>
                      Anda telah melakukan absen masuk dan keluar hari ini. Selamat beristirahat!
                    </Text>
                  </View>
                ) : (
                  /* BUTUH CLOCK-IN ATAU CLOCK-OUT */
                  <View>
                    <Text style={{ fontSize: 13, color: '#2A1C15', marginBottom: 12, lineHeight: 18 }}>
                      {attStatus?.attendance?.clock_in 
                        ? 'Silakan lakukan absen keluar (Clock Out) untuk menyelesaikan shift kerja Anda hari ini.'
                        : 'Silakan lakukan absen masuk (Clock In) untuk memulai shift kerja Anda hari ini.'
                      }
                    </Text>

                    {/* Persyaratan GPS & Selfie Labels */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                      {attStatus?.require_location && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                          <MaterialCommunityIcons name="map-marker" size={14} color="#2563EB" />
                          <Text style={{ fontSize: 11, color: '#2563EB', fontWeight: 'bold', marginLeft: 4 }}>Wajib GPS Aktif</Text>
                        </View>
                      )}
                      {attStatus?.require_selfie && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF2F2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                          <MaterialCommunityIcons name="camera" size={14} color={BRAND} />
                          <Text style={{ fontSize: 11, color: BRAND, fontWeight: 'bold', marginLeft: 4 }}>Wajib Selfie Kamera Depan</Text>
                        </View>
                      )}
                    </View>

                    {/* Selfie Capture Section */}
                    {attStatus?.require_selfie && (
                      <View style={{ marginBottom: 16 }}>
                        {attPhoto ? (
                          <View style={{ alignItems: 'center' }}>
                            <RNImage source={{ uri: attPhoto }} style={{ width: '100%', height: 240, borderRadius: 12, backgroundColor: '#000' }} resizeMode="cover" />
                            <TouchableOpacity 
                              onPress={() => setAttPhoto(null)} 
                              style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#EF4444', borderRadius: 8 }}
                            >
                              <MaterialCommunityIcons name="refresh" size={16} color="#fff" />
                              <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold', marginLeft: 4 }}>Ambil Ulang</Text>
                            </TouchableOpacity>
                          </View>
                        ) : attCameraActive ? (
                          <View style={{ height: 300, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000', position: 'relative' }}>
                            <CameraView
                              style={StyleSheet.absoluteFillObject}
                              facing="front"
                              ref={attCameraRef}
                            />
                            {/* Capture Button Container overlay */}
                            <View style={{ position: 'absolute', bottom: 16, left: 0, right: 0, alignItems: 'center' }}>
                              <TouchableOpacity
                                onPress={async () => {
                                  if (attCameraRef.current) {
                                    try {
                                      const photo = await attCameraRef.current.takePictureAsync({ quality: 0.8 });
                                      const manipResult = await ImageManipulator.manipulateAsync(
                                        photo.uri,
                                        [{ resize: { width: 800 } }],
                                        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
                                      );
                                      setAttPhoto(manipResult.uri);
                                      setAttCameraActive(false);
                                    } catch (err) {
                                      console.log('Failed capturing photo:', err);
                                      showAlert('Error', 'Gagal mengambil gambar.');
                                    }
                                  }
                                }}
                                style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', borderWidth: 4, borderColor: BRAND, justifyContent: 'center', alignItems: 'center' }}
                              >
                                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: BRAND }} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        ) : (
                          <TouchableOpacity 
                            onPress={() => setAttCameraActive(true)}
                            style={{ height: 160, borderWidth: 1.5, borderColor: '#F4EAE1', borderStyle: 'dashed', borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' }}
                          >
                            <MaterialCommunityIcons name="camera-plus-outline" size={36} color={BRAND} />
                            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#2A1C15', marginTop: 8 }}>Buka Kamera Selfie</Text>
                            <Text style={{ fontSize: 11, color: '#8A7A71', marginTop: 2 }}>Ambil foto wajah Anda sekarang</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}

                    {/* Submit Button */}
                    <TouchableOpacity
                      onPress={attStatus?.attendance?.clock_in ? handleClockOut : handleClockIn}
                      disabled={attSubmitting || (attStatus?.require_selfie && !attPhoto)}
                      style={{
                        backgroundColor: attStatus?.attendance?.clock_in ? '#EF4444' : '#10B981',
                        paddingVertical: 14,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: (attStatus?.require_selfie && !attPhoto) ? 0.6 : 1,
                        flexDirection: 'row',
                        gap: 6
                      }}
                    >
                      {attSubmitting ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <MaterialCommunityIcons name="fingerprint" size={20} color="#fff" />
                          <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>
                            {attStatus?.attendance?.clock_in ? 'Clock Out (Absen Keluar)' : 'Clock In (Absen Masuk)'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {isEditMode && (
        <View style={styles.editModeFloatingContainer}>
          <TouchableOpacity
            style={styles.editModeFloatingButton}
            onPress={() => {
              setIsEditMode(false);
              setScrollEnabled(true);
            }}
            activeOpacity={0.9}
          >
            <MaterialCommunityIcons name="check" size={20} color="#FFFFFF" />
            <Text style={styles.editModeFloatingText}>Selesai Atur Menu</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    paddingTop: 18 },
  loadWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG },
  loadText: {
    marginTop: 12,
    color: '#8A7A71',
    fontSize: 14,
    fontWeight: '700' },

  // REDESIGNED WHITE HEADER
  whiteHeader: {
    height: 56,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1.2,
    borderBottomColor: '#F4EAE1' },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8 },
  brandName: {
    fontSize: 22,
    fontWeight: '900',
    color: BRAND,
    letterSpacing: -0.5 },
  bellBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20 },
  badgeWrap: {
    position: 'absolute',
    right: -4,
    top: -4,
    backgroundColor: BRAND,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF' },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    textAlign: 'center' },

  // REDESIGNED HERO SALES CARD
  heroCard: {
    backgroundColor: '#f06209',
    borderRadius: 10,
    padding: 22,
    marginBottom: 24 },
  heroLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 6 },
  heroAmount: {
    color: '#ffffff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginBottom: 16 },
  dividerLine: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 16 },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between' },
  heroTxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6 },
  heroTxText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800' },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 4 },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900' },

  // SECTION TILES
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#5C4A41',
    letterSpacing: 0.3,
    marginBottom: 14 },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14 },
  seeAllOutlineBtn: {
    borderWidth: 1.2,
    borderColor: BRAND,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent'
  },
  seeAllOutlineText: {
    fontSize: 11,
    fontWeight: '800',
    color: BRAND
  },

  // REDESIGNED QUICK ACTIONS — 4-column grid
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 26 },
  actionsList: {
    flexDirection: 'column',
    gap: 10,
    marginBottom: 26 },
  listItemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1' },
  listIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center' },
  listItemLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2A1C15' },
  listItemSub: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 2 },
  menuItemContainer: {
    width: '23%',
    alignItems: 'center',
    marginBottom: 14 },
  actionCard: {
    width: 56,
    height: 56,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center',
    
    marginBottom: 8 },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center' },
  menuBadgeWrap: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 10 },
  menuBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    lineHeight: 12 },
  actionLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#2A1C15',
    textAlign: 'center',
    lineHeight: 14,
    minHeight: 28 },

  // MOCKUP TRANSACTION CARD (MATCHES REPORTS.TSX)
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
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF0ED',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F4EAE1' },
  mockupDetails: {
    marginLeft: 12,
    flex: 1 },
  mockupName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15' },
  mockupSku: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2 },
  mockupCardRight: {
    alignItems: 'flex-end',
    justifyContent: 'center' },
  mockupPrice: {
    fontSize: 13,
    fontWeight: '800' },
  mockupStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6 },
  mockupStatusText: {
    fontWeight: '800' },
  cardFooterDivider: {
    height: 1,
    backgroundColor: '#FAF5F1' },
  cardFooterRow: {
    flexDirection: 'row',
    backgroundColor: '#FAF5F1',
    paddingVertical: 8,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
    alignItems: 'center' },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center' },
  footerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8A7A71' },

  // DIALOG STYLES
  dialog: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    maxHeight: '80%' },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    color: '#2A1C15' },
  dialogScroll: {
    marginVertical: 4 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6 },
  detailLabel: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600' },
  detailValue: {
    fontSize: 12,
    color: '#2A1C15',
    fontWeight: '700' },
  dialogDivider: {
    marginVertical: 12,
    backgroundColor: '#F0E5DE' },
  dialogSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 8 },
  prodItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#FAF5F1' },
  prodName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15' },
  prodPrice: {
    fontSize: 11,
    color: '#8A7A71',
    marginTop: 2,
    fontWeight: '600' },
  prodTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15' },
  emptyCard: {
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    paddingVertical: 20,
    alignItems: 'center' },
  emptyText: {
    color: '#8A7A71',
    fontSize: 13,
    fontWeight: '600' },

  // REDESIGNED TIPS CARD WITH LATTE ART IMAGE
  tipCard: {
    backgroundColor: '#FDF8F5',
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 12 },
  tipLeft: {
    flex: 1 },
  tipTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#2A1C15',
    marginBottom: 6 },
  tipBody: {
    fontSize: 12,
    color: '#8A7A71',
    lineHeight: 18,
    fontWeight: '600' },
  tipImage: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    borderColor: '#F4EAE1' },

  receiptPaper: {
    backgroundColor: '#FFFDF6', // Warm receipt paper color
    borderWidth: 1.5,
    borderColor: '#E6E4DA',
    borderRadius: 12,
    padding: 16 },
  receiptHeader: {
    alignItems: 'center',
    marginBottom: 8 },
  receiptStoreName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    textAlign: 'center' },
  receiptStoreBranch: {
    fontSize: 11,
    color: '#8A7A71',
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
    textAlign: 'center' },
  receiptTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: BRAND,
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    marginTop: 4,
    textAlign: 'center',
    letterSpacing: 1 },
  receiptDashDivider: {
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#D4D2C9',
    marginVertical: 10,
    borderRadius: 1 },
  receiptInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4 },
  receiptInfoText: {
    fontSize: 11,
    color: '#5C4A41',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  receiptInfoValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    marginBottom: 8 },
  receiptItemRow: {
    marginBottom: 8 },
  receiptItemMain: {
    flexDirection: 'row',
    justifyContent: 'space-between' },
  receiptItemName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    flex: 1 },
  receiptItemTotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace',
    marginLeft: 8 },
  receiptItemDetails: {
    fontSize: 11,
    color: '#8A7A71',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 1 },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4 },
  receiptTotalLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptTotalValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2A1C15',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptEarnedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptEarnedValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptRedeemedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptRedeemedValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
    fontFamily: Platform.OS === 'ios' ? 'Courier-Bold' : 'monospace' },
  receiptFooter: {
    alignItems: 'center',
    marginTop: 12,
    gap: 4 },
  receiptFooterText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8A7A71',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center' },
  receiptFooterSubtext: {
    fontSize: 9,
    color: '#A78B7A',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center' },
  receiptBarcodeWrap: {
    alignItems: 'center',
    marginTop: 8 },
  receiptBarcodeText: {
    fontSize: 9,
    color: '#8A7A71',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
    letterSpacing: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(42, 28, 21, 0.4)',
    justifyContent: 'flex-end' },
  bottomSheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 38 : 24,
    width: '100%' },
  bottomSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FAF5F1',
    alignSelf: 'center',
    marginBottom: 16 },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12 },
  bottomSheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2A1C15' },
  bottomSheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FAF5F1',
    justifyContent: 'center',
    alignItems: 'center' },

  bottomSheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start' },
  bottomSheetMenuItemContainer: {
    width: '22%',
    marginHorizontal: '1.5%',
    alignItems: 'center',
    marginBottom: 16 },
  bottomSheetActionCard: {
    width: 56,
    height: 56,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    justifyContent: 'center',
    alignItems: 'center',
    
    marginBottom: 8 },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24 },
  popupContent: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative' },
  popupImage: {
    width: '100%',
    height: 420,
    borderRadius: 16,
    backgroundColor: 'transparent' },
  popupCloseButton: {
    marginTop: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center' },
  customStatCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10 },
  customStatIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center' },
  customStatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8A7A71' },
  customStatVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2A1C15',
    marginTop: 2 },
  detailListItem: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8 },
  listItemTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15' },
  listItemSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8A7A71',
    marginTop: 2 },
  listItemValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2A1C15' },
  blogGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between' },
  blogGridCard: {
    width: 170,
    backgroundColor: 'transparent',
    marginRight: 16,
    marginBottom: 16 },
  blogGridImage: {
    width: '100%',
    height: 100,
    borderRadius: 12,
    resizeMode: 'cover' },
  blogGridImagePlaceholder: {
    width: '100%',
    height: 100,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#F4EAE1',
    alignItems: 'center',
    justifyContent: 'center' },
  blogGridContent: {
    paddingVertical: 8,
    paddingHorizontal: 2 },
  blogGridTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2A1C15',
    marginBottom: 4,
    lineHeight: 16 },
  blogGridSnippet: {
    fontSize: 10,
    color: '#8A7A71',
    lineHeight: 14,
    marginBottom: 6 },
  blogGridDate: {
    fontSize: 9,
    color: '#A39288',
    fontWeight: '600' },
  modalHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2EBE5',
    backgroundColor: '#FFFFFF' },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: '#FDFCFB' },
  modalHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2A1C15',
    flex: 1,
    textAlign: 'center' },
  modalScroll: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF' },
  modalImage: {
    width: '100%',
    height: 220,
    resizeMode: 'cover' },
  modalImagePlaceholder: {
    width: '100%',
    height: 220,
    backgroundColor: '#FAF8F5',
    alignItems: 'center',
    justifyContent: 'center' },
  modalBody: {
    padding: 20 },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#2A1C15',
    lineHeight: 28,
    marginBottom: 16 },
  modalMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20 },
  authorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF0E6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4 },
  authorBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#f06209' },
  modalDate: {
    fontSize: 12,
    color: '#8A7A71',
    fontWeight: '600' },
  modalContent: {
    fontSize: 15,
    color: '#473A33',
    lineHeight: 24,
    fontWeight: '500' },
  editModeFloatingContainer: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 9999
  },
  editModeFloatingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f06209',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8
  },
  editModeFloatingText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  } });
