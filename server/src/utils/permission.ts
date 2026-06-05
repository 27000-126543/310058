import { UserRole } from '../entities/enums';
import { ROLE_HIERARCHY } from '../config';

export function hasRole(userRole: UserRole, requiredRoles: UserRole[]): boolean {
  return requiredRoles.includes(userRole);
}

export function isInvestigator(role: UserRole): boolean {
  return role === UserRole.INVESTIGATOR;
}

export function isMonitor(role: UserRole): boolean {
  return role === UserRole.MONITOR;
}

export function isEthics(role: UserRole): boolean {
  return role === UserRole.ETHICS;
}

export function isAdmin(role: UserRole): boolean {
  return role === UserRole.ADMIN;
}

export function canViewAllProjects(user: { role: UserRole }): boolean {
  return isAdmin(user.role) || isMonitor(user.role) || isEthics(user.role);
}

export function canViewAllSubjects(user: { role: UserRole }): boolean {
  return isAdmin(user.role) || isMonitor(user.role) || isEthics(user.role);
}

export function canViewAllSites(user: { role: UserRole }): boolean {
  return isAdmin(user.role) || isMonitor(user.role) || isEthics(user.role);
}

export function getAccessibleProjects(user: {
  role: UserRole;
  projectIds?: string[];
}): string[] | 'all' {
  if (canViewAllProjects(user)) {
    return 'all';
  }
  return user.projectIds || [];
}

export function getAccessibleSites(user: {
  role: UserRole;
  siteIds?: string[];
}): string[] | 'all' {
  if (canViewAllSites(user)) {
    return 'all';
  }
  return user.siteIds || [];
}

export function canAccessProject(
  user: { role: UserRole; projectIds?: string[] },
  projectId: string
): boolean {
  if (canViewAllProjects(user)) {
    return true;
  }
  return user.projectIds?.includes(projectId) || false;
}

export function canAccessSite(
  user: { role: UserRole; siteIds?: string[] },
  siteId: string
): boolean {
  if (canViewAllSites(user)) {
    return true;
  }
  return user.siteIds?.includes(siteId) || false;
}

export function canAccessSubject(
  user: { role: UserRole; projectIds?: string[]; siteIds?: string[] },
  subject: { projectId: string; siteId: string }
): boolean {
  if (canViewAllSubjects(user)) {
    return true;
  }
  if (user.projectIds?.includes(subject.projectId)) {
    return true;
  }
  if (user.siteIds?.includes(subject.siteId)) {
    return true;
  }
  return false;
}

export function canModifyProject(
  user: { role: UserRole; projectIds?: string[] },
  projectId: string
): boolean {
  if (isAdmin(user.role) || isMonitor(user.role)) {
    return true;
  }
  if (isInvestigator(user.role)) {
    return user.projectIds?.includes(projectId) || false;
  }
  return false;
}

export function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}
