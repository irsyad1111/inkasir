import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Platform, View, Text, Image, StyleSheet } from 'react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { useAuthStore } from '../../store/authStore';

const BRAND = '#f06209';
const GRAY = '#8A7A71';

// Pre-bundled PNG icons (work in Expo Go without any font loading)
const TAB_ICONS = {
  home:       require('../../../assets/icons/tab-home.png'),
  shop:       require('../../../assets/icons/tab-shop.png'),
  boxes:      require('../../../assets/icons/tab-boxes.png'),
  profile:    require('../../../assets/icons/tab-profile.png'),
};

type TabKey = keyof typeof TAB_ICONS;

function TabIcon({
  icon,
  label,
  focused,
  badgeCount,
}: {
  icon: TabKey;
  label: string;
  focused: boolean;
  badgeCount?: number;
}) {
  return (
    <View style={[styles.tabItem, focused && styles.tabItemFocused]}>
      <View>
        <Image
          source={TAB_ICONS[icon]}
          style={[styles.icon, { tintColor: focused ? BRAND : GRAY }]}
          resizeMode="contain"
        />
        {badgeCount !== undefined && badgeCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeCount}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.label, { color: focused ? BRAND : GRAY }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 76,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'transparent',
    paddingVertical: 4,
    marginTop: Platform.OS === 'ios' ? 18 : 12,
  },
  tabItemFocused: {
    backgroundColor: '#FFF5EB',
  },
  icon: {
    width: 22,
    height: 22,
  },
  badge: {
    position: 'absolute',
    right: -6,
    top: -6,
    backgroundColor: '#FF750F',
    borderRadius: 7,
    minWidth: 14,
    height: 14,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
    textAlign: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    marginTop: 2,
  },
});

export default function TabLayout() {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const { lowStockCount, fetchLowStockCount } = useInventoryStore();

  useEffect(() => {
    if (token) {
      fetchLowStockCount();
    }
  }, [token]);

  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin =
    roleName === 'owner' ||
    roleName === 'admin' ||
    (user as any)?.roles?.[0] === 'owner' ||
    (user as any)?.roles?.[0] === 'admin';
  const userPermissions = user?.permissions || [];

  const canViewBranches = isOwnerOrAdmin || userPermissions.includes('branches_view');
  const canViewInventory = isOwnerOrAdmin || userPermissions.includes('inventory_view');

  return (
    <Tabs
      screenOptions={{
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#F4EAE1',
          height: Platform.OS === 'ios' ? 92 : 74,
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.03,
          shadowRadius: 12,
        },
        tabBarIconStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          alignSelf: 'center',
          width: '100%',
          height: '100%',
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 6,
        },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="home" label="Home" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="branches"
        options={{
          title: 'Cabang',
          href: canViewBranches ? undefined : null,
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="shop" label="Cabang" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Inventori',
          href: canViewInventory ? undefined : null,
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="boxes" label="Inventori" focused={focused} badgeCount={lowStockCount} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Profil',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="profile" label="Profil" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen name="crm" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="reports" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="branch-details" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="product-management" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="employee-management" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="suppliers" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="warehouse" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="loyalty" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="ppob" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="cash-reconciliation" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="ai-analyst" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="store-settings" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="modules" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
      <Tabs.Screen name="cashier-customize" options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }} />
    </Tabs>
  );
}
