import React, { useEffect } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import axios from 'axios';
import Storefront from './pages/Storefront.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Dashboard from './pages/Dashboard.jsx';
import OrderSuccess from './pages/OrderSuccess.jsx';
import Auth from './pages/Auth.jsx';
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard.jsx';
import LandingPage from './pages/LandingPage.jsx';

function HomeRoute() {
  const getTenantParam = () => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('tenant')) return searchParams.get('tenant');
    const hash = window.location.hash;
    const qIndex = hash.indexOf('?');
    if (qIndex !== -1) {
      const hashParams = new URLSearchParams(hash.slice(qIndex));
      if (hashParams.get('tenant')) return hashParams.get('tenant');
    }
    return null;
  };

  const tenantParam = getTenantParam();
  const hostParts = window.location.host.split('.');
  
  const hasSubdomain = hostParts.length > 2 && hostParts[0] !== 'www' && hostParts[0] !== 'inmarketplace';
  
  if (tenantParam || hasSubdomain) {
    return <Storefront page="home" />;
  }
  
  return <LandingPage />;
}

function App() {
  // Restore default authorization headers from localStorage immediately during render
  const token = localStorage.getItem('inmarketplace_token');
  if (token) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  useEffect(() => {
    // Register a global response interceptor to redirect to login on 401/403
    const interceptor = axios.interceptors.response.use(
      response => response,
      error => {
        if (error.response && (error.response.status === 401 || error.response.status === 403)) {
          // Clear credentials
          localStorage.removeItem('inmarketplace_token');
          delete axios.defaults.headers.common['Authorization'];
          
          // Redirect to login (avoid redirecting if we are already on public storefront or success page)
          const currentPath = window.location.hash;
          const isPublicPage = !currentPath || currentPath === '#/' || currentPath.startsWith('#/order-success');
          if (!isPublicPage) {
            window.location.hash = '#/login';
          }
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/products" element={<Storefront page="product_list" />} />
        <Route path="/product/:productId" element={<ProductDetail />} />
        <Route path="/order-success" element={<OrderSuccess />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth />} />
        <Route path="/superadmin" element={<SuperAdminDashboard />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
