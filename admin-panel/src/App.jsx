import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import { premiumTheme } from './theme';
import { useAuthStore, getDefaultRoute } from './store/authStore';
import { usePosStore } from './store/posStore';

// Layouts
import AdminLayout from './layouts/AdminLayout';
import SuperAdminLayout from './layouts/SuperAdminLayout';

// Public Pages
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import ManualPaymentPage from './pages/ManualPaymentPage';
import ChoosePaymentPage from './pages/ChoosePaymentPage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import AboutPage from './pages/AboutPage';
import PrivacyPage from './pages/PrivacyPage';
import TermsPage from './pages/TermsPage';
import ContactPage from './pages/ContactPage';
import DeleteAccountPage from './pages/DeleteAccountPage';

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
import StockAdjustmentPage from './pages/inventory/StockAdjustmentPage';
import StockAlerts from './pages/inventory/StockAlerts';
import StoreSettings from './pages/settings/StoreSettings';
import QrOrderSettings from './pages/settings/QrOrderSettings';
import LicensePage from './pages/settings/LicensePage';
import ModuleSettings from './pages/settings/ModuleSettings';
import ModulesList from './pages/settings/ModulesList';
import QrisActivationPage from './pages/settings/QrisActivationPage';
import TransactionList from './pages/transactions/TransactionList';
import DebtList from './pages/transactions/DebtList';
import TransactionReport from './pages/reports/TransactionReport';
import OfflineSyncReport from './pages/reports/OfflineSyncReport';
import PersonalFinance from './pages/reports/PersonalFinance';
import AiAnalyst from './pages/reports/AiAnalyst';
import CashReconciliation from './pages/cashier/CashReconciliation';
import Profile from './pages/Profile';
import PlanGuard from './components/PlanGuard';
import RestaurantTableList from './pages/tables/RestaurantTableList';
import PublicTableOrder from './pages/tables/PublicTableOrder';

// SuperAdmin Pages
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard';
import SuperAdminAnalytics from './pages/superadmin/SuperAdminAnalytics';
import TenantManagement from './pages/superadmin/TenantManagement';
import ProductManagement from './pages/superadmin/ProductManagement';
import TenantDetail from './pages/superadmin/TenantDetail';
import PlanManagement from './pages/superadmin/PlanManagement';
import CouponManagement from './pages/superadmin/CouponManagement';
import PpobManagement from './pages/superadmin/PpobManagement';
import SuperAdminSettings from './pages/superadmin/SuperAdminSettings';
import DataCleanup from './pages/superadmin/DataCleanup';
import SuperAdminModules from './pages/superadmin/SuperAdminModules';
import SuperAdminQrisVerification from './pages/superadmin/SuperAdminQrisVerification';
import SuperAdminQrisTransactions from './pages/superadmin/SuperAdminQrisTransactions';
import SuperAdminMobileApp from './pages/superadmin/SuperAdminMobileApp';
import SuperAdminWhatsappSettings from './pages/superadmin/SuperAdminWhatsappSettings';
import SuperAdminPoster from './pages/superadmin/SuperAdminPoster';
import MarketingMaterial from './pages/superadmin/MarketingMaterial';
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
import DiagnosticLogs from './pages/superadmin/DiagnosticLogs';
import BlastEmail from './pages/superadmin/BlastEmail';
import CompetitorAnalysis from './pages/superadmin/CompetitorAnalysis';
import DeliveryIntegrationGuide from './pages/superadmin/DeliveryIntegrationGuide';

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

const PermissionRoute = ({ permission, children, ownerOnly = false }) => {
  const { user } = useAuthStore();
  
  // Superadmin & Admin (Owner) always have full access
  const isOwnerOrSuper = user?.roles?.includes('super_admin') || user?.roles?.includes('admin');
  
  if (ownerOnly) {
    if (!isOwnerOrSuper) {
      return <Navigate to={getDefaultRoute(user)} replace />;
    }
    return children;
  }
  
  if (isOwnerOrSuper) {
    return children;
  }

  const userPerms = user?.permissions || [];
  if (!userPerms.includes(permission)) {
    return <Navigate to={getDefaultRoute(user)} replace />;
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

// Guard untuk halaman POS — harus sudah login via posStore dan memiliki izin pos_access
const PosRoute = ({ children }) => {
  const { posAuthenticated, posUser } = usePosStore();
  if (!posAuthenticated) return <Navigate to="/pos/login" replace />;

  const isSuperOrAdmin = posUser?.roles?.includes('super_admin') || posUser?.roles?.includes('admin');
  const hasPosAccess = posUser?.permissions?.includes('pos_access');
  
  if (!isSuperOrAdmin && !hasPosAccess) {
    // Force logout invalid session
    usePosStore.getState().logoutPos();
    return <Navigate to="/pos/login" replace state={{ error: 'Anda tidak memiliki izin Akses Kasir (POS).' }} />;
  }
  return children;
};

// Redirect dinamis saat mengakses root
const RootRedirect = () => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <LandingPage />;
  return <Navigate to={getDefaultRoute(user)} replace />;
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
          <Route path="/payment/manual" element={<ManualPaymentPage />} />
          <Route path="/payment/choose" element={<ChoosePaymentPage />} />
          <Route path="/payment/success" element={<PaymentSuccessPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/delete-account" element={<DeleteAccountPage />} />
          <Route path="/order/:token" element={<PublicTableOrder />} />

          {/* Admin Routes */}
          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="branches" element={<PermissionRoute permission="branches_view"><PlanGuard planKey="has_multi_branch"><BranchList /></PlanGuard></PermissionRoute>} />
            <Route path="products" element={<PermissionRoute permission="product_view"><ProductList /></PermissionRoute>} />
            <Route path="categories" element={<PermissionRoute permission="category_manage"><CategoryList /></PermissionRoute>} />
            <Route path="suppliers" element={<PermissionRoute permission="supplier_view"><SupplierList /></PermissionRoute>} />
            <Route path="employees" element={<PermissionRoute permission="employee_view"><PlanGuard planKey="has_employee"><EmployeePage /></PlanGuard></PermissionRoute>} />
            <Route path="attendance-payroll" element={<PermissionRoute permission="employee_view"><PlanGuard planKey="has_attendance"><AttendancePayrollPage /></PlanGuard></PermissionRoute>} />
            <Route path="members" element={<PermissionRoute permission="crm_view"><PlanGuard planKey="has_member"><MemberList /></PlanGuard></PermissionRoute>} />
            <Route path="loyalty" element={<PermissionRoute permission="loyalty_view"><PlanGuard planKey="has_member"><LoyaltyPoints /></PlanGuard></PermissionRoute>} />
            {/* <Route path="ppob" element={<PermissionRoute permission="ppob_view"><PpobList /></PermissionRoute>} /> */}
            {/* Inventory Module */}
            <Route path="inventory/purchase-orders" element={<PermissionRoute permission="inventory_view"><PurchaseOrders /></PermissionRoute>} />
            <Route path="inventory/opname" element={<PermissionRoute permission="opname_view"><StockOpname /></PermissionRoute>} />
            <Route path="inventory/adjustments" element={<PermissionRoute permission="inventory_view"><StockAdjustmentPage /></PermissionRoute>} />
            <Route path="inventory/alerts" element={<PermissionRoute permission="inventory_view"><StockAlerts /></PermissionRoute>} />
            <Route path="settings" element={<PermissionRoute ownerOnly><StoreSettings /></PermissionRoute>} />
            <Route path="qr-order/settings" element={<PermissionRoute ownerOnly><PlanGuard planKey="has_fnb_features"><QrOrderSettings /></PlanGuard></PermissionRoute>} />
            <Route path="settings/license" element={<PermissionRoute ownerOnly><LicensePage /></PermissionRoute>} />
            <Route path="settings/modules" element={<PermissionRoute ownerOnly><ModuleSettings /></PermissionRoute>} />
            <Route path="settings/qris" element={<PermissionRoute ownerOnly><QrisActivationPage /></PermissionRoute>} />
            <Route path="modules" element={<PermissionRoute ownerOnly><ModulesList /></PermissionRoute>} />
            <Route path="transactions" element={<PermissionRoute permission="report_view"><TransactionList /></PermissionRoute>} />
            <Route path="debts" element={<PermissionRoute permission="report_view"><PlanGuard planKey="has_kasbon"><DebtList /></PlanGuard></PermissionRoute>} />
            <Route path="reports/transactions" element={<PermissionRoute permission="report_view"><TransactionReport /></PermissionRoute>} />
            <Route path="reports/offline-sync" element={<PermissionRoute permission="report_view"><OfflineSyncReport /></PermissionRoute>} />
            <Route path="personal-finance" element={<PermissionRoute ownerOnly><PlanGuard planKey="has_personal_finance"><PersonalFinance /></PlanGuard></PermissionRoute>} />
            <Route path="ai-analyst" element={<PermissionRoute permission="report_view"><PlanGuard planKey="has_ai_analyst"><AiAnalyst /></PlanGuard></PermissionRoute>} />
            <Route path="cash-reconciliation" element={<PermissionRoute permission="cash_reconciliation_view"><PlanGuard planKey="has_cash_reconciliation"><CashReconciliation /></PlanGuard></PermissionRoute>} />
            <Route path="tables" element={<PermissionRoute permission="pos_access"><PlanGuard planKey="has_fnb_features"><RestaurantTableList /></PlanGuard></PermissionRoute>} />
            <Route path="profile" element={<Profile />} />
          </Route>

          {/* SuperAdmin Routes */}
          <Route path="/superadmin" element={
            <SuperAdminRoute>
              <SuperAdminLayout />
            </SuperAdminRoute>
          }>
            <Route path="dashboard" element={<SuperAdminDashboard />} />
            <Route path="analytics" element={<SuperAdminAnalytics />} />
            <Route path="tenants" element={<TenantManagement />} />
            <Route path="tenants/:id" element={<TenantDetail />} />
            <Route path="products" element={<ProductManagement />} />
            <Route path="owner-map" element={<OwnerMap />} />
            <Route path="api-transactions" element={<ApiTransactionLogs />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="plans" element={<PlanManagement />} />
            <Route path="coupons" element={<CouponManagement />} />
            {/* <Route path="ppob" element={<PpobManagement />} /> */}
            <Route path="sales" element={<SalesManagement />} />
            <Route path="approvals" element={<ApprovalManagement />} />
            <Route path="app-review" element={<AppReview />} />
            <Route path="competitor-analysis" element={<CompetitorAnalysis />} />
            <Route path="feature-guide" element={<FeatureGuide />} />
            <Route path="delivery-integration" element={<DeliveryIntegrationGuide />} />
            <Route path="marketing-material" element={<MarketingMaterial />} />
            <Route path="poster" element={<SuperAdminPoster />} />
            <Route path="notifications" element={<NotificationManagement />} />
            <Route path="blast-email" element={<BlastEmail />} />
            <Route path="blogs" element={<BlogManagement />} />
            <Route path="git-guide" element={<GitGuide />} />
            <Route path="modules" element={<SuperAdminModules />} />
            <Route path="mobile-app" element={<SuperAdminMobileApp />} />
            <Route path="whatsapp-settings" element={<SuperAdminWhatsappSettings />} />
            <Route path="settings" element={<SuperAdminSettings />} />
            <Route path="cleanup" element={<DataCleanup />} />
            <Route path="qris-verification" element={<SuperAdminQrisVerification />} />
            <Route path="qris-transactions" element={<SuperAdminQrisTransactions />} />
            <Route path="diagnostics" element={<DiagnosticLogs />} />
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
