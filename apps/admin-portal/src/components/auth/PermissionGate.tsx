// apps/admin-portal/src/components/auth/PermissionGate.tsx
'use client';

import React from 'react';
import { useAuth } from '@/context/AdminAuthContext';
import type { StaffRole } from '@/lib/auth-api';

interface PermissionGateProps {
  roles?: StaffRole[];
  permissions?: string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  roles,
  permissions,
  fallback = null,
  children,
}) => {
  const { hasRole, hasPermission } = useAuth();

  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return <>{fallback}</>;
  }
  if (permissions && permissions.length > 0 && !hasPermission(...permissions)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
};