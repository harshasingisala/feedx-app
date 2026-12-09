export const ADMIN_ROLES = [
  'admin',
  'super_admin',
  'inst_admin',
  'college_admin',
  'campus_admin',
] as const;

export function normalizeRole(userOrRole: any): string {
  const raw = typeof userOrRole === 'string' ? userOrRole : userOrRole?.role;
  return String(raw || '').trim().toLowerCase();
}

export function isSuperAdminRole(userOrRole: any): boolean {
  return normalizeRole(userOrRole) === 'super_admin';
}

export function isAdminRole(userOrRole: any): boolean {
  return (ADMIN_ROLES as readonly string[]).includes(normalizeRole(userOrRole));
}

export function isCollegeAdminRole(userOrRole: any): boolean {
  const role = normalizeRole(userOrRole);
  return role !== 'super_admin' && (ADMIN_ROLES as readonly string[]).includes(role);
}
