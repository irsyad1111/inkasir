import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import { premiumTheme } from './theme';
import { useAuthStore } from './store/authStore';
import { usePosStore } from './store/posStore';

// Layouts
import AdminLayout from './layouts/AdminLayout';
import SuperAdminLayout from './layouts/SuperAdminLayout';

// Public Pages
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';

// Admin Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import BranchList from './pages/branches/BranchList';
import ProductList from './pages/products/ProductList';
import CategoryList from './pages/products/CategoryList';
import SupplierList from './pages/suppliers/SupplierList';
import EmployeePage from './pages/employees/EmployeePage';
import AttendancePayrollPage from './pages/employees/AttendancePayrollPage';
import MemberList from './pages/members/MemberList';
import LoyaltyPoints from './pages/members/LoyaltyPoints';
import PpobList from './pages/ppob/PpobList';
import PurchaseOrders from './pages/inventory/PurchaseOrders';
import StockOpname from './pages/inventory/StockOpname';
import StockAlerts from './pages/inventory/StockAlerts';
import StoreSettings from './pages/settings/StoreSettings';
import LicensePage from './pages/settings/LicensePage';
import ModuleSettings from './pages/settings/ModuleSettings';
import ModulesList from './pages/settings/ModulesList';
import TransactionList from './pages/transactions/TransactionList';
import TransactionReport from './pages/reports/TransactionReport';
import OfflineSyncReport from './pages/reports/OfflineSyncReport';
import AiAnalyst from './pages/reports/AiAnalyst';
import CashReconciliation from './pages/cashier/CashReconciliation';
import Profile from './pages/Profile';

// SuperAdmin Pages
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import TenantManagement from './pages/superadmin/TenantManagement';
import ProductManagement from './pages/superadmin/ProductManagement';
import TenantDetail from './pages/superadmin/TenantDetail';
import PlanManagement from './pages/superadmin/PlanManagement';
import CouponManagement from './pages/superadmin/CouponManagement';
import PpobManagement from './pages/superadmin/PpobManagement';
import SuperAdminSettings from './pages/superadmin/SuperAdminSettings';
import SalesManagement from './pages/superadmin/SalesManagement';
import ApprovalManagement from './pages/superadmin/ApprovalManagement';
import AppReview from './pages/superadmin/AppReview';
import UserManagement from './pages/superadmin/UserManagement';
import NotificationManagement from './pages/superadmin/NotificationManagement';
import OwnerMap from './pages/superadmin/OwnerMap';
import ApiTransactionLogs from './pages/superadmin/ApiTransactionLogs';
import FeatureGuide from './pages/superadmin/FeatureGuide';
import BlogManagement from './pages/superadmin/BlogManagement';
import GitGuide from './pages/superadmin/GitGuide';

// Sales Pages
import SalesDashboard from './pages/sales/SalesDashboard';

// POS Pages
import PosLogin from './pages/pos/PosLogin';
import PosRegister from './pages/pos/PosRegister';
import PosCashier from './pages/pos/PosCashier';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Superadmin, admin (owner), atau staf yang memiliki permissions selain pos_access
  const hasAdminPermissions = user?.permissions?.some(p => p !== 'pos_access');
  const isAllowed = user?.roles?.includes('admin') || user?.roles?.includes('super_admin') || hasAdminPermissions;
  if (!isAllowed) {
    return <Navigate to="/pos/login" replace />;
  }
  return children;
};

// Guard untuk SuperAdmin
const SuperAdminRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user?.roles?.includes('super_admin')) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return children;
};

// Guard untuk Sales
const SalesRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!user?.roles?.includes('sales')) {
    return <Navigate to="/" replace />;
  }
  return children;
};

// Guard untuk halaman POS — harus sudah login via posStore
const PosRoute = ({ children }) => {
  const { posAuthenticated } = usePosStore();
  if (!posAuthenticated) return <Navigate to="/pos/login" replace />;
  return children;
};

// Redirect dinamis saat mengakses root
const RootRedirect = () => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <LandingPage />;
  if (user?.roles?.includes('super_admin')) {
    return <Navigate to="/superadmin/dashboard" replace />;
  }
  const hasAdminPermissions = user?.permissions?.some(p => p !== 'pos_access');
  if (user?.roles?.includes('admin') || hasAdminPermissions) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (user?.roles?.includes('sales')) {
    return <Navigate to="/sales/dashboard" replace />;
  }
  return <Navigate to="/pos/login" replace />;
};

function App() {
  return (
    <ConfigProvider theme={premiumTheme}>
      <AntApp>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/daftar" element={<RegisterPage />} />
          <Route path="/login" element={<Login />} />

          {/* Admin Routes */}
          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="branches" element={<BranchList />} />
            <Route path="products" element={<ProductList />} />
            <Route path="categories" element={<CategoryList />} />
            <Route path="suppliers" element={<SupplierList />} />
            <Route path="employees" element={<EmployeePage />} />
            <Route path="attendance-payroll" element={<AttendancePayrollPage />} />
            <Route path="members" element={<MemberList />} />
            <Route path="loyalty" element={<LoyaltyPoints />} />
            <Route path="ppob" element={<PpobList />} />
            {/* Inventory Module */}
            <Route path="inventory/purchase-orders" element={<PurchaseOrders />} />
            <Route path="inventory/opname" element={<StockOpname />} />
            <Route path="inventory/alerts" element={<StockAlerts />} />
            <Route path="settings" element={<StoreSettings />} />
            <Route path="settings/license" element={<LicensePage />} />
            <Route path="settings/modules" element={<ModuleSettings />} />
            <Route path="modules" element={<ModulesList />} />
            <Route path="transactions" element={<TransactionList />} />
            <Route path="reports/transactions" element={<TransactionReport />} />
            <Route path="reports/offline-sync" element={<OfflineSyncReport />} />
            <Route path="ai-analyst" element={<AiAnalyst />} />
            <Route path="cash-reconciliation" element={<CashReconciliation />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          {/* SuperAdmin Routes */}
          <Route path="/superadmin" element={
            <SuperAdminRoute>
              <SuperAdminLayout />
            </SuperAdminRoute>
          }>
            <Route path="dashboard" element={<SuperAdminDashboard />} />
            <Route path="tenants" element={<TenantManagement />} />
            <Route path="tenants/:id" element={<TenantDetail />} />
            <Route path="products" element={<ProductManagement />} />
            <Route path="owner-map" element={<OwnerMap />} />
            <Route path="api-transactions" element={<ApiTransactionLogs />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="plans" element={<PlanManagement />} />
            <Route path="coupons" element={<CouponManagement />} />
            <Route path="ppob" element={<PpobManagement />} />
            <Route path="sales" element={<SalesManagement />} />
            <Route path="approvals" element={<ApprovalManagement />} />
            <Route path="app-review" element={<AppReview />} />
            <Route path="feature-guide" element={<FeatureGuide />} />
            <Route path="notifications" element={<NotificationManagement />} />
            <Route path="blogs" element={<BlogManagement />} />
            <Route path="git-guide" element={<GitGuide />} />
            <Route path="settings" element={<SuperAdminSettings />} />
            <Route path="profile" element={<Profile />} />
          </Route>

          {/* Sales Routes */}
          <Route path="/sales/dashboard" element={
            <SalesRoute>
              <SalesDashboard />
            </SalesRoute>
          } />

          {/* POS Routes — fullscreen, no admin layout */}
          <Route path="/pos/login" element={<PosLogin />} />
          <Route path="/pos/register" element={<PosRoute><PosRegister /></PosRoute>} />
          <Route path="/pos/cashier" element={<PosRoute><PosCashier /></PosRoute>} />
        </Routes>
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  );
}

export default App;
