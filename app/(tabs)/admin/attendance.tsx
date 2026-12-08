import React from 'react';
import { Redirect } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { isAdminRole } from '@/utils/roles';

export default function AdminAttendanceRoute() {
  const { user, booting } = useUser();
  if (booting) return null;
  if (!user || !isAdminRole(user)) return <Redirect href="/login" />;
  return <Redirect href="/verify-qr" />;
}

