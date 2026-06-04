import type { UserRole, User, Project } from '../types';

const ROLE_TEXT_MAP: Record<UserRole, string> = {
  investigator: '研究者',
  monitor: '监查员',
  ethics: '伦理委员',
  admin: '管理员',
};

export function getRoleText(role: UserRole): string {
  return ROLE_TEXT_MAP[role] || role;
}

export type PermissionAction = 
  | 'view_project'
  | 'edit_project'
  | 'delete_project'
  | 'view_subject'
  | 'edit_subject'
  | 'delete_subject'
  | 'view_data'
  | 'edit_data'
  | 'lock_data'
  | 'export_report'
  | 'manage_user'
  | 'review_ethics'
  | 'manage_drug'
  | 'view_budget'
  | 'edit_budget';

export interface RoutePermission {
  path: string;
  requiredRoles: UserRole[];
}

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  investigator: 1,
  monitor: 2,
  ethics: 3,
  admin: 4,
};

export const ROLE_PERMISSIONS: Record<UserRole, PermissionAction[]> = {
  investigator: [
    'view_project',
    'edit_project',
    'view_subject',
    'edit_subject',
    'view_data',
    'edit_data',
    'export_report',
    'manage_drug',
  ],
  monitor: [
    'view_project',
    'edit_project',
    'view_subject',
    'edit_subject',
    'view_data',
    'edit_data',
    'lock_data',
    'export_report',
    'manage_drug',
    'view_budget',
  ],
  ethics: [
    'view_project',
    'view_subject',
    'view_data',
    'export_report',
    'review_ethics',
  ],
  admin: [
    'view_project',
    'edit_project',
    'delete_project',
    'view_subject',
    'edit_subject',
    'delete_subject',
    'view_data',
    'edit_data',
    'lock_data',
    'export_report',
    'manage_user',
    'review_ethics',
    'manage_drug',
    'view_budget',
    'edit_budget',
  ],
};

export const ROUTE_PERMISSIONS: RoutePermission[] = [
  { path: '/dashboard', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/projects', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/projects/new', requiredRoles: ['investigator', 'monitor', 'admin'] },
  { path: '/projects/:id', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/projects/:id/edit', requiredRoles: ['investigator', 'monitor', 'admin'] },
  { path: '/subjects', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/subjects/new', requiredRoles: ['investigator', 'monitor', 'admin'] },
  { path: '/subjects/:id', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/data', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/data/crf', requiredRoles: ['investigator', 'monitor', 'admin'] },
  { path: '/data/queries', requiredRoles: ['investigator', 'monitor', 'admin'] },
  { path: '/adverse-events', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/adverse-events/review', requiredRoles: ['ethics', 'admin'] },
  { path: '/drugs', requiredRoles: ['investigator', 'monitor', 'admin'] },
  { path: '/budget', requiredRoles: ['monitor', 'admin'] },
  { path: '/reports', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { path: '/settings', requiredRoles: ['admin'] },
  { path: '/users', requiredRoles: ['admin'] },
];

export function hasRole(user: User | null, role: UserRole): boolean {
  if (!user) return false;
  return user.role === role;
}

export function hasAnyRole(user: User | null, roles: UserRole[]): boolean {
  if (!user) return false;
  return roles.includes(user.role);
}

export function hasMinRole(user: User | null, minRole: UserRole): boolean {
  if (!user) return false;
  return ROLE_HIERARCHY[user.role] >= ROLE_HIERARCHY[minRole];
}

export function canPerformAction(user: User | null, action: PermissionAction): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role].includes(action);
}

export function canAccessRoute(user: User | null, path: string): boolean {
  if (!user) return false;
  
  const routePermission = ROUTE_PERMISSIONS.find(r => {
    const routePattern = r.path.replace(/:[^/]+/g, '[^/]+');
    const regex = new RegExp(`^${routePattern}$`);
    return regex.test(path);
  });

  if (!routePermission) return true;
  return routePermission.requiredRoles.includes(user.role);
}

export function canViewProject(user: User | null, project: Project): boolean {
  if (!user) return false;
  if (hasMinRole(user, 'monitor')) return true;
  if (user.projectIds?.includes(project.id)) return true;
  if (user.siteIds?.some(siteId => project.sites.some(s => s.id === siteId))) return true;
  return false;
}

export function canEditProject(user: User | null, project: Project): boolean {
  if (!user) return false;
  if (!canPerformAction(user, 'edit_project')) return false;
  if (hasMinRole(user, 'monitor')) return true;
  if (user.projectIds?.includes(project.id)) return true;
  return false;
}

export function canDeleteProject(user: User | null): boolean {
  return canPerformAction(user, 'delete_project');
}

export function canViewSubject(user: User | null, projectId: string, siteId?: string): boolean {
  if (!user) return false;
  if (hasMinRole(user, 'monitor')) return true;
  if (user.projectIds?.includes(projectId)) return true;
  if (siteId && user.siteIds?.includes(siteId)) return true;
  return false;
}

export function canEditSubject(user: User | null, projectId: string, siteId?: string): boolean {
  if (!user) return false;
  if (!canPerformAction(user, 'edit_subject')) return false;
  if (hasMinRole(user, 'monitor')) return true;
  if (user.projectIds?.includes(projectId)) return true;
  if (siteId && user.siteIds?.includes(siteId)) return true;
  return false;
}

export function canDeleteSubject(user: User | null): boolean {
  return canPerformAction(user, 'delete_subject');
}

export function canViewData(user: User | null, projectId: string, siteId?: string): boolean {
  if (!user) return false;
  if (hasMinRole(user, 'ethics')) return true;
  if (user.projectIds?.includes(projectId)) return true;
  if (siteId && user.siteIds?.includes(siteId)) return true;
  return false;
}

export function canEditData(user: User | null, projectId: string, siteId?: string): boolean {
  if (!user) return false;
  if (!canPerformAction(user, 'edit_data')) return false;
  if (hasMinRole(user, 'monitor')) return true;
  if (user.projectIds?.includes(projectId)) return true;
  if (siteId && user.siteIds?.includes(siteId)) return true;
  return false;
}

export function canLockData(user: User | null): boolean {
  return canPerformAction(user, 'lock_data');
}

export function canExportReport(user: User | null): boolean {
  return canPerformAction(user, 'export_report');
}

export function canManageUser(user: User | null): boolean {
  return canPerformAction(user, 'manage_user');
}

export function canReviewEthics(user: User | null): boolean {
  return canPerformAction(user, 'review_ethics');
}

export function canManageDrug(user: User | null): boolean {
  return canPerformAction(user, 'manage_drug');
}

export function canViewBudget(user: User | null): boolean {
  return canPerformAction(user, 'view_budget');
}

export function canEditBudget(user: User | null): boolean {
  return canPerformAction(user, 'edit_budget');
}
