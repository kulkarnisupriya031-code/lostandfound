import { RoleKey } from '../types.ts';

export const SELF_REGISTER_ROLES: Array<{ key: Exclude<RoleKey, 'administrator'>; label: string }> = [
  { key: 'student', label: 'Student' },
  { key: 'teacher_staff', label: 'Teacher / Staff' },
  { key: 'security_guard', label: 'Security Guard' },
  { key: 'library_staff', label: 'Library Staff' },
  { key: 'shopkeeper', label: 'Shopkeeper' },
  { key: 'general_user', label: 'General User / Visitor' },
];

export function getLandingRouteForRole(roleKey?: RoleKey | string | null): string {
  switch (roleKey) {
    case 'administrator':
      return '/admin';
    case 'security_guard':
      return '/security';
    case 'library_staff':
      return '/library';
    case 'shopkeeper':
      return '/shopkeeper';
    default:
      return '/dashboard';
  }
}

export function isCustodianRole(roleKey?: RoleKey | string | null): boolean {
  return (
    roleKey === 'security_guard' ||
    roleKey === 'library_staff' ||
    roleKey === 'shopkeeper' ||
    roleKey === 'administrator'
  );
}
