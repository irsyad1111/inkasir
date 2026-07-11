import React, { useEffect, useState } from 'react';
import { Result, Button, Spin, Card } from 'antd';
import { useAuthStore } from '../store/authStore';
import axios from 'axios';

export default function PlanGuard({ planKey, children }) {
  const { user, activePlan, setActivePlan } = useAuthStore();
  const [checking, setChecking] = useState(!activePlan);

  useEffect(() => {
    if (user && user.roles?.[0] !== 'super_admin' && !activePlan) {
      axios.get('/admin/license')
        .then(res => {
          const { plan } = res.data || {};
          setActivePlan(plan);
          setChecking(false);
        })
        .catch(() => {
          setChecking(false);
        });
    } else {
      setChecking(false);
    }
  }, [user, activePlan]);

  if (checking) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '70vh' }}>
        <Spin size="large" tip="Memvalidasi lisensi..." />
      </div>
    );
  }

  // Superadmin bypasses plan checks
  if (user?.roles?.includes('super_admin')) {
    return children;
  }

  // Check if plan matches
  // special case branch verification if needed, else match exact key
  let isAllowed = false;
  if (activePlan) {
    if (planKey === 'has_multi_branch') {
      isAllowed = !!activePlan.has_multi_branch || Number(activePlan.max_branches) > 1;
    } else {
      isAllowed = !!activePlan[planKey];
    }
  }

  if (!isAllowed) {
    return (
      <Card bordered={false} style={{ margin: 24 }}>
        <Result
          status="403"
          title="🔒 Fitur Terkunci"
          subTitle="Fitur ini tidak termasuk dalam paket langganan aktif Anda saat ini. Silakan upgrade paket Anda untuk membuka akses."
          extra={
            <Button type="primary" size="large" onClick={() => window.location.href = '/admin/settings/license'}>
              Upgrade Lisensi & Paket
            </Button>
          }
        />
      </Card>
    );
  }

  return children;
}
