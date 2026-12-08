import { Redirect } from 'expo-router';
import HomeScreen from '@/screens/HomeScreen';
import { useUser } from '@/context/UserContext';
import { isAdminRole, isSuperAdminRole } from '@/utils/roles';

export default function Index() {
  const { user, booting, mustChangePassword } = useUser();
  const isSuperAdmin = isSuperAdminRole(user);
  const isAdmin = isAdminRole(user);

  if (booting) return null;

  if (!user || !user.id) {
    return <Redirect href="/login" />;
  }

  if (mustChangePassword) {
    return <Redirect href="/change-password" />;
  }

  if (isSuperAdmin) {
    return <Redirect href="/super-admin" />;
  }

  if (isAdmin) {
    return <Redirect href="/(tabs)/admin" />;
  }

  return <HomeScreen />;
}

