import React, { useState, useEffect } from 'react';
import { Layout, Menu, Typography, Dropdown, Avatar, theme, Button, Drawer, Badge } from 'antd';
import {
  DashboardOutlined,
  ShopOutlined,
  WalletOutlined,
  PercentageOutlined,
  GlobalOutlined,
  LogoutOutlined,
  UserOutlined,
  TeamOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
  CloseOutlined,
  SafetyCertificateOutlined,
  NotificationOutlined,
  EnvironmentOutlined,
  CreditCardOutlined,
  CheckSquareOutlined,
  ShoppingOutlined,
  BookOutlined,
  FileTextOutlined,
  MailOutlined,
  GithubOutlined,
  RocketOutlined,
  ThunderboltOutlined,
  LineChartOutlined,
  ToolOutlined,
  AppstoreOutlined,
  MobileOutlined,
  MessageOutlined,
  FileImageOutlined,
  QrcodeOutlined,
  DeleteOutlined,
  CarOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore, getStorageURL } from '../store/authStore';
import axios from 'axios';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

const MOBILE_BREAKPOINT = 768;

export default function SuperAdminLayout() {
  const [collapsed, setCollapsed]     = useState(false);
  const [isMobile, setIsMobile]       = useState(window.innerWidth <= MOBILE_BREAKPOINT);
  const [drawerOpen, setDrawerOpen]   = useState(false);
  const { user, logout }              = useAuthStore();
  const navigate                      = useNavigate();
  const location                      = useLocation();
  const { token }                     = theme.useToken();

  const [appName, setAppName] = useState('InKasir Superadmin');
  const [appLogo, setAppLogo] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingQrisCount, setPendingQrisCount] = useState(0);
  const [pendingWithdrawCount, setPendingWithdrawCount] = useState(0);

  const fetchPendingCount = async () => {
    try {
      const { data } = await axios.get('/super-admin/subscriptions/pending-count');
      console.log('Superadmin pending approvals count:', data.total);
      setPendingCount(data.total || 0);
    } catch (e) {
      console.error('Error fetching pending count:', e);
    }
  };

  const fetchPendingQrisCount = async () => {
    try {
      const { data } = await axios.get('/super-admin/qris-verification/pending-count');
      setPendingQrisCount(data.total || 0);
    } catch (e) {
      console.error('Error fetching pending QRIS count:', e);
    }
  };

  const fetchPendingWithdrawCount = async () => {
    try {
      const { data } = await axios.get('/super-admin/qris-withdrawals/pending-count');
      setPendingWithdrawCount(data.total || 0);
    } catch (e) {
      console.error('Error fetching pending withdrawals count:', e);
    }
  };

  // Detect viewport resize
  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (!mobile) setDrawerOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Close drawer on route change (mobile)
  useEffect(() => {
    if (isMobile) setDrawerOpen(false);
  }, [location.pathname, isMobile]);

  const fetchBrandSettings = async () => {
    try {
      const { data } = await axios.get('/public/system-settings');
      if (data.app_name) setAppName(data.app_name);
      if (data.app_logo) setAppLogo(data.app_logo);
    } catch (e) {
      // silent
    }
  };

  useEffect(() => {
    fetchBrandSettings();
    const handleUpdate = () => fetchBrandSettings();
    window.addEventListener('app-settings-updated', handleUpdate);
    return () => window.removeEventListener('app-settings-updated', handleUpdate);
  }, []);

  useEffect(() => {
    fetchPendingCount();
    fetchPendingQrisCount();
    fetchPendingWithdrawCount();
    const handleUpdatePending = () => {
      fetchPendingCount();
      fetchPendingQrisCount();
      fetchPendingWithdrawCount();
    };
    window.addEventListener('pending-count-updated', handleUpdatePending);
    const interval = setInterval(() => {
      fetchPendingCount();
      fetchPendingQrisCount();
      fetchPendingWithdrawCount();
    }, 30000); // 30 seconds polling
    return () => {
      window.removeEventListener('pending-count-updated', handleUpdatePending);
      clearInterval(interval);
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const menuItems = [
    // ─── Utama ───────────────────────────────────────────
    { key: '/superadmin/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },

    // ─── Merchant & Pengguna ─────────────────────────────
    { type: 'group', label: 'Merchant & Pengguna', children: [
      {
        key: 'sub_merchant_users',
        icon: <ShopOutlined />,
        label: 'Manajemen Toko & Users',
        children: [
          { key: '/superadmin/tenants', icon: <ShopOutlined />, label: 'Manajemen Toko' },
          { key: '/superadmin/users',   icon: <TeamOutlined />, label: 'Manajemen Users' },
        ]
      },
      { key: '/superadmin/owner-map', icon: <EnvironmentOutlined />, label: 'Peta Lokasi Owner' },
      { key: '/superadmin/products',  icon: <ShoppingOutlined />,   label: 'Produk Global' },
      {
        key: '/superadmin/qris-verification',
        icon: (
          <Badge count={pendingQrisCount + pendingWithdrawCount} size="small" offset={[10, 0]} dot={collapsed}>
            <CheckSquareOutlined />
          </Badge>
        ),
        label: (
          <span>
            Verifikasi QRIS
            {!collapsed && (pendingQrisCount + pendingWithdrawCount) > 0 && (
              <Badge
                count={pendingQrisCount + pendingWithdrawCount}
                size="small"
                style={{ marginLeft: 8, backgroundColor: '#FF4D4F', color: '#fff', boxShadow: 'none' }}
              />
            )}
          </span>
        ),
      },
    ]},

    // ─── Bisnis & Monetisasi ─────────────────────────────
    { type: 'group', label: 'Bisnis & Monetisasi', children: [
      { key: '/superadmin/plans',   icon: <WalletOutlined />,     label: 'Paket Langganan' },
      { key: '/superadmin/analytics', icon: <LineChartOutlined />, label: 'Laporan & Analitik' },
      { key: '/superadmin/coupons', icon: <PercentageOutlined />, label: 'Kupon Diskon' },
      { key: '/superadmin/qris-transactions', icon: <QrcodeOutlined />, label: 'Transaksi QRIS Terpusat' },
      // { key: '/superadmin/ppob',    icon: <GlobalOutlined />,     label: 'Master PPOB' },
      { key: '/superadmin/sales',   icon: <UserOutlined />,       label: 'Kemitraan Sales' },
      { key: '/superadmin/modules', icon: <AppstoreOutlined />,   label: 'Modul Add-on' },
      {
        key: '/superadmin/approvals',
        icon: (
          <Badge count={pendingCount} size="small" offset={[10, 0]} dot={collapsed}>
            <SafetyCertificateOutlined />
          </Badge>
        ),
        label: (
          <span>
            Persetujuan Pembayaran
            {!collapsed && pendingCount > 0 && (
              <Badge
                count={pendingCount}
                size="small"
                style={{ marginLeft: 8, backgroundColor: '#FF4D4F', color: '#fff', boxShadow: 'none' }}
              />
            )}
          </span>
        ),
      },
    ]},

    // ─── Log & Monitoring ────────────────────────────────
    { type: 'group', label: 'Log & Monitoring', children: [
      { key: '/superadmin/api-transactions', icon: <LineChartOutlined />,   label: 'Log Transaksi API' },
      { key: '/superadmin/diagnostics',      icon: <ThunderboltOutlined />, label: 'Log Diagnostik ISP' },
    ]},

    // ─── Konten & Komunikasi ─────────────────────────────
    { type: 'group', label: 'Konten & Komunikasi', children: [
      { key: '/superadmin/notifications',     icon: <NotificationOutlined />, label: 'Kirim Notifikasi' },
      { key: '/superadmin/blast-email',       icon: <MailOutlined />,         label: 'Blast Email' },
      { key: '/superadmin/blogs',             icon: <FileTextOutlined />,     label: 'Manajemen Blog' },
      { key: '/superadmin/mobile-app',        icon: <MobileOutlined />,       label: 'Konten Mobile App' },
      { key: '/superadmin/whatsapp-settings', icon: <MessageOutlined />,      label: 'WhatsApp & Notifikasi' },
    ]},

    // ─── Internal Tools ──────────────────────────────────
    { type: 'group', label: 'Internal Tools', children: [
      { key: '/superadmin/competitor-analysis', icon: <LineChartOutlined />, label: 'Analisis & Rencana Lisensi' },
      { key: '/superadmin/app-review',        icon: <CheckSquareOutlined />, label: 'Review Aplikasi' },
      { key: '/superadmin/delivery-integration', icon: <CarOutlined style={{ color: '#10B981' }} />, label: <span style={{ color: '#10B981', fontWeight: 600 }}>Integrasi Delivery Online</span> },
      { key: '/superadmin/feature-guide',     icon: <BookOutlined />,        label: 'Panduan Fitur' },
      { key: '/superadmin/marketing-material',icon: <RocketOutlined />,      label: 'Bahan Marketing' },
      { key: '/superadmin/poster',            icon: <FileImageOutlined />,    label: 'Pembuat Poster Promo' },
      { key: '/superadmin/git-guide',         icon: <GithubOutlined />,      label: 'Panduan Git & Update' },
    ]},

    // ─── Sistem ──────────────────────────────────────────
    { type: 'group', label: 'Sistem', children: [
      { key: '/superadmin/settings', icon: <SettingOutlined />,  label: 'Pengaturan Sistem' },
      { key: '/superadmin/cleanup',  icon: <DeleteOutlined style={{ color: '#ff4d4f' }} />, label: <span style={{ color: '#ff4d4f', fontWeight: 600 }}>Bersih-bersih Data</span> },
    ]},
  ];

  const userMenu = {
    items: [
      {
        key: 'user-info',
        label: (
          <div style={{ padding: '4px 8px', minWidth: 160 }}>
            <Text strong style={{ display: 'block', fontSize: 14 }}>{user?.name || 'Superadmin'}</Text>
            <Text type="danger" style={{ fontSize: 12, fontWeight: 600 }}>
              Superadmin Platform
            </Text>
          </div>
        ),
        disabled: true,
      },
      { type: 'divider' },
      { key: 'profile', icon: <UserOutlined />, label: 'Profil Saya', onClick: () => navigate('/superadmin/profile') },
      { type: 'divider' },
      { key: 'logout', icon: <LogoutOutlined />, label: 'Keluar', danger: true, onClick: handleLogout },
    ],
  };

  /* ── Shared sidebar menu content ───────────────────── */
  const SidebarContent = ({ inDrawer = false }) => (
    <>
      <div style={{
        height: 72,
        display: 'flex',
        alignItems: 'center',
        justifyContent: (!inDrawer && collapsed) ? 'center' : 'flex-start',
        padding: (!inDrawer && collapsed) ? '0 8px' : '0 24px',
        gap: 10,
        borderBottom: '1px solid #f0f0f0',
      }}>
        {appLogo ? (
          <img src={appLogo} alt="Logo" style={{ width: 32, height: 32, objectFit: 'contain' }} />
        ) : (
          (!inDrawer && collapsed)
            ? <span style={{ fontSize: 18, fontWeight: 900, color: '#FF4D4F' }}>SA</span>
            : null
        )}
        {(inDrawer || !collapsed) && (
          <Title level={4} style={{ margin: 0, color: '#FF4D4F', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden' }}>
            {appName}
          </Title>
        )}
      </div>

      <Menu
        mode="inline"
        selectedKeys={[location.pathname]}
        defaultOpenKeys={['sub_merchant_users']}
        onClick={({ key }) => {
          if (key.startsWith('/')) navigate(key);
        }}
        items={menuItems}
        style={{ borderRight: 0, paddingTop: 8 }}
      />
    </>
  );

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

      <Layout>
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

          {/* Mobile: center title */}
          {isMobile && (
            <Title level={5} style={{ margin: 0, color: '#FF4D4F', fontWeight: 800 }}>
              {appName}
            </Title>
          )}

          {/* User avatar dropdown */}
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Dropdown menu={userMenu} placement="bottomRight" arrow>
              <Avatar
                src={user?.photo ? getStorageURL(user.photo) : undefined}
                style={{ backgroundColor: '#FF4D4F', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)' }}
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
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
