import React, { useState, useEffect, useCallback } from 'react';
import { Layout, Menu, Typography, Dropdown, Avatar, theme, Button, Drawer, Modal, Card, Badge } from 'antd';
import {
  DashboardOutlined,
  ShoppingOutlined,
  TeamOutlined,
  SettingOutlined,
  LogoutOutlined,
  UserOutlined,
  WalletOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  ShopOutlined,
  IdcardOutlined,
  InboxOutlined,
  WarningOutlined,
  AuditOutlined,
  DesktopOutlined,
  LineChartOutlined,
  SafetyCertificateOutlined,
  CloseOutlined,
  GiftOutlined,
  SyncOutlined,
  BulbOutlined,
  ClockCircleOutlined,
  AppstoreOutlined,
  SolutionOutlined,
  QrcodeOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore, getStorageURL } from '../store/authStore';
import axios from 'axios';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

// Responsive breakpoint
const MOBILE_BREAKPOINT = 768;

export default function AdminLayout() {
  const [collapsed, setCollapsed]       = useState(false);
  const [isMobile, setIsMobile]         = useState(window.innerWidth <= MOBILE_BREAKPOINT);
  const [drawerOpen, setDrawerOpen]     = useState(false);
  const { user, logout, activePlan, setActivePlan } = useAuthStore();
  const navigate                        = useNavigate();
  const location                        = useLocation();
  const { token }                       = theme.useToken();

  const [appName, setAppName] = useState('InKasir');
  const [appLogo, setAppLogo] = useState(null);
  const [hasActiveSub, setHasActiveSub] = useState(true);
  const [pendingPoCount, setPendingPoCount] = useState(0);
  const [businessType, setBusinessType] = useState('retail');
  const [qrisEnabled, setQrisEnabled] = useState(true);

  useEffect(() => {
    if (user && user.roles?.[0] !== 'super_admin') {
      axios.get('/admin/store-settings')
        .then(res => {
          setBusinessType(res.data?.settings?.business_type || 'retail');
        })
        .catch(() => {});
    }
  }, [user, location.pathname]);

  // Detect viewport resize
  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (!mobile) setDrawerOpen(false); // close drawer when going to desktop
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Close drawer on route change (mobile)
  useEffect(() => {
    if (isMobile) setDrawerOpen(false);
  }, [location.pathname, isMobile]);

  useEffect(() => {
    axios.get('/public/system-settings')
      .then(res => {
        if (res.data?.app_name) {
          setAppName(res.data.app_name);
          document.title = res.data.app_name;
        }
        if (res.data?.app_logo) setAppLogo(res.data.app_logo);
        if (res.data && res.data.qris_activation_enabled !== undefined) {
          setQrisEnabled(res.data.qris_activation_enabled !== '0');
        }
      })
      .catch(() => {});
  }, []);

  // Fetch pending PO count for badge
  useEffect(() => {
    if (user && user.roles?.[0] !== 'super_admin') {
      axios.get('/admin/purchase-orders', { params: { per_page: 200 } })
        .then(res => {
          const orders = res.data?.data || [];
          const count = orders.filter(o => ['draft', 'ordered', 'partial'].includes(o.status)).length;
          setPendingPoCount(count);
        })
        .catch(() => {});
    }
  }, [user, location.pathname]);

  // Real-time subscription validator
  useEffect(() => {
    if (user && user.roles?.[0] !== 'super_admin') {
      axios.get('/admin/license')
        .then(res => {
          const { has_subscription, subscription, tenant_status, plan } = res.data || {};
          if (!has_subscription || subscription?.status !== 'active' || subscription?.is_expired || (tenant_status !== 'active' && tenant_status !== 'trial')) {
            setHasActiveSub(false);
            setActivePlan(null);
          } else {
            setHasActiveSub(true);
            setActivePlan(plan);
          }
        })
        .catch(err => {
          if (err.response?.status === 403) {
            setHasActiveSub(false);
            setActivePlan(null);
          }
        });
    }
  }, [location.pathname, user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const menuItems = [
    { key: '/admin/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    {
      key: '__pos__',
      icon: <DesktopOutlined />,
      label: <span style={{ color: '#22c55e', fontWeight: 700 }}>Buka Kasir (POS)</span>,
    },
    { key: '/admin/branches', icon: <ShopOutlined />, label: 'Daftar Toko / Outlet' },
    {
      key: 'fnb_qr_order_parent',
      icon: <QrcodeOutlined />,
      label: 'F&B QR Order',
      children: [
        { key: '/admin/tables', label: 'Meja & QR Code' },
        { key: '/admin/qr-order/settings', label: 'Pengaturan QR Order' },
      ],
    },
    {
      key: 'products_parent',
      icon: <ShoppingOutlined />,
      label: 'Produk & Stok',
      children: [
        { key: '/admin/products', label: 'Daftar Produk' },
        { key: '/admin/categories', label: 'Kategori Produk' },
      ],
    },
    { key: '/admin/suppliers', icon: <ShopOutlined />, label: 'Pemasok & UMKM' },
    {
      key: 'inventory',
      icon: (
        <Badge count={pendingPoCount} overflowCount={99} offset={[4, -2]}
          styles={{ indicator: { backgroundColor: '#f06209', fontSize: 9, lineHeight: '14px', height: 14, minWidth: 14, padding: '0 3px' } }}>
          <InboxOutlined />
        </Badge>
      ),
      label: 'Manajemen Gudang',
      children: [
        {
          key: '/admin/inventory/purchase-orders',
          label: (
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              Purchase Order
              {pendingPoCount > 0 && (
                <Badge
                  count={pendingPoCount}
                  overflowCount={99}
                  style={{ backgroundColor: '#f06209', fontSize: 10, lineHeight: '16px', height: 16, minWidth: 16, padding: '0 4px' }}
                />
              )}
            </span>
          )
        },
        { key: '/admin/inventory/opname', label: 'Stock Opname' },
        { key: '/admin/inventory/adjustments', label: 'Penyesuaian Stok' },
      ],
    },
    { key: '/admin/employees', icon: <IdcardOutlined />, label: 'Data Karyawan' },
    { key: '/admin/attendance-payroll', icon: <ClockCircleOutlined />, label: 'Absensi' },
    { key: '/admin/members',   icon: <TeamOutlined />,   label: 'Member' },
    { key: '/admin/loyalty',   icon: <GiftOutlined />,   label: 'Loyalty & Poin' },
    { key: '/admin/debts',     icon: <SolutionOutlined />, label: 'Kasbon & Piutang' },
    { key: '/admin/personal-finance', icon: <WalletOutlined style={{ color: '#7C3AED' }} />, label: <span style={{ color: '#7C3AED', fontWeight: 600 }}>Keuangan Pribadi</span> },
    // { key: '/admin/ppob',      icon: <WalletOutlined />, label: 'PPOB & Tagihan' },
    { key: '/admin/ai-analyst', icon: <BulbOutlined style={{ color: '#722ed1' }} />, label: <span style={{ fontWeight: 700 }}>InKasir AI Analyst</span> },
    {
      key: 'reports_parent',
      icon: <LineChartOutlined />,
      label: 'Laporan & Analisis',
      children: [
        { key: '/admin/reports/transactions',  label: 'Laporan Master & Analisis' },
        { key: '/admin/inventory/alerts',      label: 'Analisis & Peringatan Stok' },
      ],
    },
    { key: '/admin/reports/offline-sync',  icon: <SyncOutlined />,   label: 'Sinkronisasi Offline' },
    { key: '/admin/cash-reconciliation',   icon: <AuditOutlined />,  label: 'Rekap Kas Harian (EOD)' },
    {
      key: '/admin/modules',
      icon: <AppstoreOutlined />,
      label: 'Modul',
    },
    {
      key: 'settings_parent',
      icon: <SettingOutlined />,
      label: 'Pengaturan',
      children: [
        { key: '/admin/settings',         label: 'Pengaturan Toko' },
        { key: '/admin/settings/license', icon: <SafetyCertificateOutlined />, label: '🔐 Lisensi & Paket' },
        { key: '/admin/settings/qris',    icon: <WalletOutlined />, label: '⚡ Aktivasi QRIS InKasir' },
      ],
    },
  ];

  const userMenu = {
    items: [
      {
        key: 'user-info',
        label: (
          <div style={{ padding: '4px 8px', minWidth: 160 }}>
            <Text strong style={{ display: 'block', fontSize: 14 }}>{user?.name || 'Admin User'}</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {user?.roles?.[0] === 'super_admin' ? 'Superadmin' :
               user?.roles?.[0] === 'admin'       ? 'Owner / Admin' :
               user?.roles?.[0] === 'cashier'     ? 'Staff Kasir' :
               (user?.roles?.[0] || 'Administrator')}
            </Text>
          </div>
        ),
        disabled: true,
      },
      { type: 'divider' },
      { key: 'profile', icon: <UserOutlined />, label: 'Profil Saya', onClick: () => navigate('/admin/profile') },
      { type: 'divider' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Keluar', danger: true, onClick: handleLogout },
    ],
  };

  const getCollapsedLabel = () => {
    if (appLogo) return null;
    const words = appName.trim().split(/\s+/);
    return words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : appName[0].toUpperCase();
  };

  const getLockedMenuItems = () => {
    if (hasActiveSub) return menuItems;

    return menuItems.map(item => {
      if (item.key === 'settings_parent') {
        return {
          ...item,
          children: (item.children || []).map(child => {
            if (child.key === '/admin/settings/license') {
              return child;
            }
            return { ...child, disabled: true };
          })
        };
      }
      return { ...item, disabled: true };
    });
  };

  const getFilteredMenuItems = () => {
    const items = getLockedMenuItems();
    // Superadmin & Admin (Owner) always have full access
    const isOwnerOrSuper = user?.roles?.includes('super_admin') || user?.roles?.includes('admin');
    
    let filtered = items;
    if (!qrisEnabled) {
      filtered = filtered.map(item => {
        if (item.key === 'settings_parent') {
          return {
            ...item,
            children: (item.children || []).filter(child => child.key !== '/admin/settings/qris')
          };
        }
        return item;
      });
    }

    if (!isOwnerOrSuper) {
      const userPerms = user?.permissions || [];
      
      // Clone parent items and filter children, then remove parents with empty children
      filtered = items.map(item => {
        if (item.children) {
          const children = item.children.filter(child => {
            if (child.key === '/admin/products') return userPerms.includes('product_view');
            if (child.key === '/admin/categories') return userPerms.includes('category_manage');
            if (child.key === '/admin/inventory/purchase-orders') return userPerms.includes('inventory_view');
            if (child.key === '/admin/inventory/opname') return userPerms.includes('opname_view');
            if (child.key === '/admin/inventory/adjustments') return userPerms.includes('inventory_view');
            if (child.key === '/admin/reports/transactions') return userPerms.includes('report_view');
            if (child.key === '/admin/inventory/alerts') return userPerms.includes('inventory_view');
            if (child.key === '/admin/tables') return userPerms.includes('pos_access');
            if (child.key === '/admin/qr-order/settings' || child.key === '/admin/settings') return true;
            return false;
          });
          return { ...item, children };
        }
        return item;
      }).filter(item => {
        if (item.key === '__pos__') return userPerms.includes('pos_access');
        if (item.key === '/admin/branches') return userPerms.includes('branches_view');
        if (item.key === '/admin/tables') return userPerms.includes('pos_access');
        if (item.key === 'fnb_qr_order_parent') return userPerms.includes('pos_access');
        if (item.key === '/admin/suppliers') return userPerms.includes('supplier_view');
        if (item.key === '/admin/employees') return userPerms.includes('employee_view');
        if (item.key === '/admin/attendance-payroll') return userPerms.includes('employee_view');
        if (item.key === '/admin/members') return userPerms.includes('crm_view');
        if (item.key === '/admin/loyalty') return userPerms.includes('loyalty_view');
        if (item.key === '/admin/debts') return userPerms.includes('report_view');
        if (item.key === '/admin/personal-finance') return true;
        if (item.key === '/admin/ppob') return userPerms.includes('ppob_view');
        if (item.key === '/admin/ai-analyst') return userPerms.includes('report_view');
        if (item.key === '/admin/reports/offline-sync') return userPerms.includes('report_view');
        if (item.key === '/admin/cash-reconciliation') return userPerms.includes('cash_reconciliation_view');
        
        // Modules and settings are Admin only
        if (item.key === '/admin/modules') return false;
        if (item.key === 'settings_parent') return false;
        
        // Hide parent items with zero children
        if (item.children && item.children.length === 0) return false;
        
        return true;
      });
    }

    if (user?.roles?.[0] === 'super_admin') return filtered;
    if (!activePlan) return filtered;

    return filtered.map(item => {
      let isLocked = false;
      if (item.key === '/admin/ppob' && !activePlan.has_ppob) isLocked = true;
      if (item.key === '/admin/employees' && !activePlan.has_employee) isLocked = true;
      if (item.key === '/admin/attendance-payroll' && !(activePlan.has_attendance && activePlan.has_employee)) isLocked = true;
      if ((item.key === '/admin/members' || item.key === '/admin/loyalty') && !activePlan.has_member) isLocked = true;
      if (item.key === '/admin/debts' && !activePlan.has_kasbon) isLocked = true;
      if (item.key === '/admin/personal-finance' && !activePlan.has_personal_finance) isLocked = true;
      if (item.key === '/admin/ai-analyst' && !activePlan.has_ai_analyst) isLocked = true;
      if (item.key === '/admin/branches' && !(activePlan.has_multi_branch || activePlan.max_branches > 1)) isLocked = true;
      if (item.key === '/admin/tables' && !activePlan.has_fnb_features) isLocked = true;

      if (isLocked) {
        const originalLabel = typeof item.label === 'string' ? item.label : (item.label?.props?.children || 'Fitur');
        return {
          ...item,
          label: <span style={{ opacity: 0.65 }}>🔒 {originalLabel}</span>,
        };
      }
      return item;
    });
  };

  /* ── Group filtered items for display ───────────────── */
  const getGroupedMenuItems = (filtered) => {
    const find = (key) => filtered.find(i => i.key === key);

    const groups = [
      {
        type: 'group',
        label: 'UTAMA',
        keys: ['/admin/dashboard', '__pos__'],
      },
      {
        type: 'group',
        label: 'TOKO & PRODUK',
        keys: ['/admin/branches', '/admin/tables', 'fnb_qr_order_parent', 'products_parent', '/admin/suppliers'],
      },
      {
        type: 'group',
        label: 'GUDANG & INVENTORI',
        keys: ['inventory'],
      },
      {
        type: 'group',
        label: 'SDM & KEHADIRAN',
        keys: ['/admin/employees', '/admin/attendance-payroll'],
      },
      {
        type: 'group',
        label: 'CRM & LOYALTY',
        keys: ['/admin/members', '/admin/loyalty', '/admin/debts', '/admin/ppob'],
      },
      {
        type: 'group',
        label: 'LAPORAN & KEUANGAN',
        keys: ['reports_parent', '/admin/ai-analyst', '/admin/personal-finance', '/admin/cash-reconciliation', '/admin/reports/offline-sync'],
      },
      {
        type: 'group',
        label: 'SISTEM',
        keys: ['/admin/modules', 'settings_parent'],
      },
    ];

    return groups
      .map(group => ({
        type: 'group',
        label: group.label,
        children: group.keys.map(key => find(key)).filter(Boolean),
      }))
      .filter(group => group.children.length > 0);
  };

  /* ── Shared sidebar content ─────────────────────────── */
  const SidebarContent = ({ inDrawer = false }) => {
    const isPlanFeatureLocked = (key) => {
      if (user?.roles?.[0] === 'super_admin') return false;
      if (!activePlan) return false;

      if (key === '/admin/ppob' && !activePlan.has_ppob) return true;
      if (key === '/admin/employees' && !activePlan.has_employee) return true;
      if (key === '/admin/attendance-payroll' && !(activePlan.has_attendance && activePlan.has_employee)) return true;
      if ((key === '/admin/members' || key === '/admin/loyalty') && !activePlan.has_member) return true;
      if (key === '/admin/debts' && !activePlan.has_kasbon) return true;
      if (key === '/admin/personal-finance' && !activePlan.has_personal_finance) return true;
      if (key === '/admin/ai-analyst' && !activePlan.has_ai_analyst) return true;
      if (key === '/admin/branches' && !(activePlan.has_multi_branch || activePlan.max_branches > 1)) return true;
      if (key === '/admin/tables' && !activePlan.has_fnb_features) return true;

      return false;
    };

    return (
      <>
        {/* Brand / Logo area */}
        <div style={{
          height: 72,
          display: 'flex',
          alignItems: 'center',
          justifyContent: (!inDrawer && collapsed) ? 'center' : 'flex-start',
          padding: (!inDrawer && collapsed) ? '0 8px' : '0 20px',
          overflow: 'hidden',
          borderBottom: '1px solid #f0f0f0',
        }}>
          {appLogo ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
              <img
                src={appLogo}
                alt="logo"
                style={{ height: 36, width: 36, objectFit: 'contain', borderRadius: 6, flexShrink: 0 }}
              />
              {(inDrawer || !collapsed) && (
                <Title
                  level={5}
                  style={{
                    margin: 0,
                    color: token.colorPrimary,
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: 180,
                    lineHeight: '1.2',
                  }}
                >
                  {appName}
                </Title>
              )}
            </div>
          ) : (
            <Title
              level={(!inDrawer && collapsed) ? 5 : 4}
              style={{
                margin: 0,
                color: token.colorPrimary,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: (!inDrawer && collapsed) ? 40 : 210,
              }}
            >
              {(!inDrawer && collapsed) ? getCollapsedLabel() : appName}
            </Title>
          )}
        </div>

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          onClick={({ key }) => {
            if (key === '__pos__') {
              try { sessionStorage.removeItem('pos_manual_logout'); } catch (e) {}
              window.open('/pos/login', '_blank');
              return;
            }
            if (isPlanFeatureLocked(key)) {
              Modal.warning({
                title: '🔒 Fitur Terkunci',
                content: 'Fitur ini tidak tersedia dalam paket langganan Anda saat ini. Silakan upgrade lisensi Anda di menu Pengaturan > Lisensi.',
                okText: 'Upgrade Sekarang',
                closable: true,
                maskClosable: true,
                onOk: () => {
                  navigate('/admin/settings/license');
                }
              });
              return;
            }
            if (key.startsWith('/')) navigate(key);
          }}
          items={getGroupedMenuItems(getFilteredMenuItems())}
          style={{ borderRight: 0, paddingTop: 8 }}
        />
      </>
    );
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>

      {/* ── Desktop Sidebar ─────────────────────────────── */}
      {!isMobile && (
        <Sider
          trigger={null}
          collapsible
          collapsed={collapsed}
          theme="light"
          width={260}
          collapsedWidth={72}
          style={{
            boxShadow: '2px 0 8px 0 rgba(29,35,41,.05)',
            zIndex: 10,
            position: 'sticky',
            top: 0,
            height: '100vh',
            overflow: 'auto',
          }}
        >
          <SidebarContent />
        </Sider>
      )}

      {/* ── Mobile Sidebar Drawer ────────────────────────── */}
      {isMobile && (
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          placement="left"
          width={260}
          styles={{
            header: { display: 'none' },
            body: { padding: 0 },
          }}
          style={{ zIndex: 1000 }}
        >
          <SidebarContent inDrawer />
        </Drawer>
      )}

      <Layout style={{ transition: 'all 0.2s' }}>
        {/* ── Header ──────────────────────────────────────── */}
        <Header
          style={{
            padding: '0 16px',
            background: token.colorBgContainer,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 1px 4px rgba(0,21,41,.08)',
            zIndex: 9,
            position: 'sticky',
            top: 0,
          }}
        >
          {/* Hamburger / collapse button */}
          <Button
            type="text"
            icon={
              isMobile
                ? (drawerOpen ? <CloseOutlined /> : <MenuUnfoldOutlined />)
                : (collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />)
            }
            onClick={() =>
              isMobile ? setDrawerOpen(v => !v) : setCollapsed(v => !v)
            }
            style={{ fontSize: '16px', width: 40, height: 40 }}
          />

          {/* Mobile: show app name in center */}
          {isMobile && (
            <Title
              level={5}
              style={{ margin: 0, color: token.colorPrimary, fontWeight: 800 }}
            >
              {appName}
            </Title>
          )}

          {/* User avatar dropdown */}
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Dropdown menu={userMenu} placement="bottomRight" arrow>
              <Avatar
                src={user?.photo ? getStorageURL(user.photo) : undefined}
                style={{ backgroundColor: token.colorPrimary, cursor: 'pointer', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)' }}
                icon={!user?.photo ? <UserOutlined /> : undefined}
              />
            </Dropdown>
          </div>
        </Header>

        {/* ── Page Content ─────────────────────────────────── */}
        <Content
          style={{
            margin: isMobile ? '12px' : '24px',
            padding: 0,
            minHeight: 280,
          }}
        >
          {(!hasActiveSub && location.pathname !== '/admin/settings/license') ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
              <Card style={{ maxWidth: 500, width: '100%', borderRadius: 20, textAlign: 'center', padding: '36px 24px', boxShadow: '0 8px 32px rgba(0,0,0,0.05)', border: '1px solid #E2E8F0' }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', backgroundColor: '#FEE2E2', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
                  <WarningOutlined style={{ fontSize: 36, color: '#EF4444' }} />
                </div>
                <Title level={3} style={{ margin: '0 0 12px', color: '#1E293B', fontWeight: 800 }}>Tidak Ada Langganan Aktif</Title>
                <Text style={{ display: 'block', fontSize: 14, color: '#64748B', lineHeight: '22px', marginBottom: 32 }}>
                  Anda belum memiliki langganan aktif. Silakan pilih paket upgrade di bawah ini.
                </Text>
                <Button
                  type="primary"
                  size="large"
                  icon={<SafetyCertificateOutlined />}
                  onClick={() => navigate('/admin/settings/license')}
                  style={{ backgroundColor: '#FF4F18', borderColor: '#FF4F18', height: 48, borderRadius: 12, fontWeight: 700, fontSize: 14, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  Pilih &amp; Aktifkan Paket Langganan
                </Button>
              </Card>
            </div>
          ) : (
            <Outlet />
          )}
        </Content>
      </Layout>

      {/* ── PERSISTENT SUBSCRIPTION LOCK MODAL ── */}
      <Modal
        open={!hasActiveSub && location.pathname !== '/admin/settings/license'}
        closable={false}
        maskClosable={false}
        keyboard={false}
        footer={null}
        centered
        width={450}
        style={{ borderRadius: 20, overflow: 'hidden' }}
      >
        <div style={{ textAlign: 'center', padding: '24px 12px' }}>
          <div style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            backgroundColor: '#FEE2E2',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 20
          }}>
            <WarningOutlined style={{ fontSize: 36, color: '#EF4444' }} />
          </div>
          
          <Title level={4} style={{ margin: '0 0 10px', color: '#1E293B', fontWeight: 800 }}>
            Tidak Ada Langganan Aktif
          </Title>
          
          <Text style={{ display: 'block', fontSize: 14, color: '#64748B', lineHeight: '22px', marginBottom: 28 }}>
            Anda belum memiliki langganan aktif. Silakan pilih paket upgrade di bawah ini.
          </Text>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Button
              type="primary"
              size="large"
              icon={<SafetyCertificateOutlined />}
              onClick={() => navigate('/admin/settings/license')}
              style={{
                backgroundColor: '#FF4F18',
                borderColor: '#FF4F18',
                height: 48,
                borderRadius: 12,
                fontWeight: 700,
                fontSize: 14
              }}
            >
              Pilih & Aktifkan Paket Langganan
            </Button>
            
            <Button
              type="text"
              size="large"
              icon={<LogoutOutlined />}
              onClick={handleLogout}
              style={{
                height: 48,
                color: '#EF4444',
                fontWeight: 600,
                fontSize: 14
              }}
            >
              Keluar Akun
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}
