import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Platform, View, Text } from 'react-native';
import { useInventoryStore } from '../../store/inventoryStore';
import { useAuthStore } from '../../store/authStore';

const BRAND = '#E8472B';

function TabIcon({ icon, label, focused, badgeCount }: { icon: string; label: string; focused: boolean; badgeCount?: number }) {
  return (
    <View style={{
      alignItems: 'center',
      justifyContent: 'center',
      width: 76,
      height: 48,
      borderRadius: 16,
      backgroundColor: focused ? '#FEECE9' : 'transparent',
      paddingVertical: 4,
      marginTop: Platform.OS === 'ios' ? 18 : 12,
    }}>
      <View>
        <MaterialCommunityIcons
          name={icon as any}
          size={20}
          color={focused ? BRAND : '#8A7A71'}
        />
        {badgeCount !== undefined && badgeCount > 0 && (
          <View style={{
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
          }}>
            <Text style={{
              color: '#FFFFFF',
              fontSize: 8,
              fontWeight: '900',
              textAlign: 'center',
            }}>
              {badgeCount}
            </Text>
          </View>
        )}
      </View>
      <Text style={{
        fontSize: 10,
        fontWeight: '900',
        color: focused ? BRAND : '#8A7A71',
        marginTop: 2,
      }}>
        {label}
      </Text>
    </View>
  );
}

export default function TabLayout() {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const { lowStockCount, fetchLowStockCount } = useInventoryStore();

  useEffect(() => {
    if (token) {
      fetchLowStockCount();
    }
  }, [token]);

  // Determine if current user is owner or admin (non-cashier)
  const roleName = user?.role?.toLowerCase() || '';
  const isOwnerOrAdmin = roleName === 'owner' || roleName === 'admin' || (user as any)?.roles?.[0] === 'owner' || (user as any)?.roles?.[0] === 'admin';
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
            <TabIcon icon="store" label="Cabang" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Stok',
          href: canViewInventory ? undefined : null,
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="package-variant" label="Stok" focused={focused} badgeCount={lowStockCount} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Profil',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="account-circle" label="Profil" focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="crm"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="reports"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="branch-details"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="product-management"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="employee-management"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="suppliers"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="warehouse"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="loyalty"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="ppob"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="cash-reconciliation"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="ai-analyst"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="store-settings"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="modules"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="cashier-customize"
        options={{ href: null, headerShown: false, tabBarStyle: { display: 'none' } }}
      />
    </Tabs>
  );
}
