import type { Permission, User } from '../types';

export function hasPermission(user: User | null | undefined, permission: Permission): boolean {
  if (!user || !user.active) return false;
  if (user.role === 'admin') return true;
  return user.permissions[permission] === true;
}

export function cashiersDefaultPermissions(): Partial<Record<Permission, boolean>> {
  return { pos: true };
}

export function canManageUsers(user: User | null | undefined): boolean {
  return !!user && user.active && user.role === 'admin';
}
