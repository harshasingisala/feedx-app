import { Redirect, Stack } from 'expo-router';
import { useUser } from '@/context/UserContext';
import { isAdminRole } from '@/utils/roles';
import React from 'react';

export default function AdminRootLayout() {
  const { user, booting, mustChangePassword } = useUser();
  const isAdmin = isAdminRole(user);

  if (booting) return null;
  if (!user || !user.id) return <Redirect href="/login" />;
  if (mustChangePassword) return <Redirect href="/change-password" />;
  if (user.is_active === false) return <Redirect href="/login" />;
  if (!isAdmin) return <Redirect href="/(tabs)" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
