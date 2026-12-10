import type { Permission, Role } from './types';

export const PERMISSIONS: { key: Permission; label: string; group: string }[] = [
  { key: 'tasks.pick', label: 'Use the picker app', group: 'Picking' },
  { key: 'tasks.flag', label: 'Flag shortages and issues', group: 'Picking' },
  { key: 'ubd.enter', label: 'Enter use-by dates', group: 'Picking' },
  { key: 'dashboard.view', label: 'View live dashboard', group: 'Supervision' },
  { key: 'tasks.assign', label: 'Allocate, reassign, prioritise', group: 'Supervision' },
  { key: 'tasks.check', label: 'Check and approve tasks', group: 'Supervision' },
  { key: 'discrepancies.review', label: 'Review discrepancies', group: 'Supervision' },
  { key: 'sync.manage', label: 'Offline sync and task locks', group: 'Supervision' },
  { key: 'shifts.manage', label: 'Roster shifts and view attendance', group: 'Supervision' },
  { key: 'rollout.manage', label: 'Rollout plan, pilot, feedback and training', group: 'Supervision' },
  { key: 'reports.view', label: 'View productivity reports', group: 'Reporting' },
  { key: 'reports.export', label: 'Export Excel / PDF', group: 'Reporting' },
  { key: 'audit.view', label: 'View audit trail', group: 'Reporting' },
  { key: 'erp.view', label: 'View ERP orders and stock', group: 'ERP' },
  { key: 'erp.manage', label: 'Edit ERP records', group: 'ERP' },
  { key: 'integration.manage', label: 'Run and configure ERP sync', group: 'ERP' },
  { key: 'picking.configure', label: 'Choose picking method', group: 'Administration' },
  { key: 'settings.manage', label: 'Locations, benchmarks, settings', group: 'Administration' },
  { key: 'users.manage', label: 'Create and edit users', group: 'Administration' },
  { key: 'roles.manage', label: 'Edit roles and permissions', group: 'Administration' },
];

export const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.key);

export const DEFAULT_ROLES: Record<Role, Permission[]> = {
  Picker: ['tasks.pick', 'tasks.flag', 'ubd.enter'],
  Supervisor: [
    'dashboard.view', 'tasks.assign', 'tasks.check', 'discrepancies.review', 'sync.manage', 'shifts.manage', 'rollout.manage',
    'reports.view', 'audit.view', 'erp.view',
  ],
  Admin: [...ALL_PERMISSIONS],
};

/** Roles that can't be deleted, and permissions the Admin role always keeps. */
export const BUILT_IN_ROLES = ['Picker', 'Supervisor', 'Admin'];
export const ADMIN_LOCKED: Permission[] = ['users.manage', 'roles.manage'];

export const ROUTE_PERMS: Record<string, Permission> = {
  '/dashboard': 'dashboard.view',
  '/picking': 'dashboard.view',
  '/shifts': 'shifts.manage',
  '/rollout': 'rollout.manage',
  '/feedback': 'rollout.manage',
  '/erp': 'erp.view',
  '/integration': 'integration.manage',
  '/reports': 'reports.view',
  '/audit': 'audit.view',
  '/sync': 'sync.manage',
  '/users': 'users.manage',
  '/settings': 'settings.manage',
  '/picker': 'tasks.pick',
};

export const can = (roles: Record<Role, Permission[]>, role: Role | undefined, perm: Permission) =>
  !!role && (roles[role] ?? []).includes(perm);

/** Where a staff member lands after signing in to the admin panel. */
export const homeFor = (roles: Record<Role, Permission[]>, role: Role) => {
  const first = (['/dashboard', '/erp', '/reports', '/integration', '/users', '/settings', '/audit', '/sync'] as const).find((r) => can(roles, role, ROUTE_PERMS[r]));
  return first ?? '/dashboard';
};
