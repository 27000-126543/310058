import * as dotenv from 'dotenv';

dotenv.config();

export type UserRole = 'investigator' | 'monitor' | 'ethics' | 'admin';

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

export interface JWTConfig {
  secret: string;
  expiresIn: string;
  algorithm: string;
}

export interface DatabaseConfig {
  type: string;
  database: string;
  path: string;
  synchronize: boolean;
  logging: boolean;
}

export interface DrugWarningThreshold {
  quantity: number;
  expiryDays: number;
}

export interface CRFQueryThreshold {
  maxDiffPercent: number;
  responseHours: number;
}

export interface SystemSettings {
  queryRules: CRFQueryThreshold;
  drugWarningThreshold: DrugWarningThreshold;
  autoRefresh: {
    enabled: boolean;
    interval: number;
  };
  aeNotification: {
    enabled: boolean;
    severityLevels: string[];
  };
  passwordPolicy: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumber: boolean;
    requireSpecial: boolean;
    expiryDays: number;
  };
  dataRetention: {
    enabled: boolean;
    retentionYears: number;
  };
}

export interface ApiPermission {
  method: string;
  path: string;
  requiredRoles: UserRole[];
  requiredPermission?: PermissionAction;
}

export const JWT_CONFIG: JWTConfig = {
  secret: process.env.JWT_SECRET || 'your-secret-key-here-change-in-production',
  expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  algorithm: 'HS256',
};

export const DATABASE_CONFIG: DatabaseConfig = {
  type: 'sqlite',
  database: process.env.DB_PATH || './data/clinical_trial.db',
  path: process.env.DB_PATH || './data/clinical_trial.db',
  synchronize: true,
  logging: false,
};

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  investigator: 1,
  monitor: 2,
  ethics: 3,
  admin: 4,
};

export const ROLE_TEXT_MAP: Record<UserRole, string> = {
  investigator: '研究者',
  monitor: '监查员',
  ethics: '伦理委员',
  admin: '管理员',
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

export const API_PERMISSIONS: ApiPermission[] = [
  { method: 'GET', path: '/api/auth/login', requiredRoles: [] },
  { method: 'POST', path: '/api/auth/login', requiredRoles: [] },

  { method: 'GET', path: '/api/projects', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_project' },
  { method: 'POST', path: '/api/projects', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_project' },
  { method: 'GET', path: '/api/projects/:id', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_project' },
  { method: 'PUT', path: '/api/projects/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_project' },
  { method: 'DELETE', path: '/api/projects/:id', requiredRoles: ['admin'], requiredPermission: 'delete_project' },

  { method: 'GET', path: '/api/subjects', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_subject' },
  { method: 'POST', path: '/api/subjects', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_subject' },
  { method: 'GET', path: '/api/subjects/:id', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_subject' },
  { method: 'PUT', path: '/api/subjects/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_subject' },
  { method: 'DELETE', path: '/api/subjects/:id', requiredRoles: ['admin'], requiredPermission: 'delete_subject' },

  { method: 'GET', path: '/api/crf', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'POST', path: '/api/crf', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },
  { method: 'GET', path: '/api/crf/:id', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'PUT', path: '/api/crf/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },
  { method: 'PUT', path: '/api/crf/:id/lock', requiredRoles: ['monitor', 'admin'], requiredPermission: 'lock_data' },

  { method: 'GET', path: '/api/queries', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'POST', path: '/api/queries', requiredRoles: ['monitor', 'admin'], requiredPermission: 'edit_data' },
  { method: 'PUT', path: '/api/queries/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },

  { method: 'GET', path: '/api/adverse-events', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'GET', path: '/api/adverse-events/serious-count', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'GET', path: '/api/adverse-events/ethics-reviews', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'GET', path: '/api/adverse-events/ethics-reviews/pending-count', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'POST', path: '/api/adverse-events/ethics-reviews', requiredRoles: ['ethics', 'admin'], requiredPermission: 'review_ethics' },
  { method: 'GET', path: '/api/adverse-events/:id', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'view_data' },
  { method: 'POST', path: '/api/adverse-events', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },
  { method: 'POST', path: '/api/adverse-events/:id/request-unlock', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },
  { method: 'POST', path: '/api/adverse-events/:id/lock', requiredRoles: ['monitor', 'ethics', 'admin'], requiredPermission: 'lock_data' },
  { method: 'POST', path: '/api/adverse-events/:id/unlock', requiredRoles: ['ethics', 'admin'], requiredPermission: 'lock_data' },
  { method: 'PUT', path: '/api/adverse-events/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },
  { method: 'PATCH', path: '/api/adverse-events/:id/status', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'edit_data' },

  { method: 'GET', path: '/api/drugs', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'POST', path: '/api/drugs', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'GET', path: '/api/drugs/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'PUT', path: '/api/drugs/:id', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'GET', path: '/api/drugs/dispense', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'POST', path: '/api/drugs/dispense', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'GET', path: '/api/drugs/restock', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },
  { method: 'POST', path: '/api/drugs/restock', requiredRoles: ['investigator', 'monitor', 'admin'], requiredPermission: 'manage_drug' },

  { method: 'GET', path: '/api/budget', requiredRoles: ['monitor', 'admin'], requiredPermission: 'view_budget' },
  { method: 'POST', path: '/api/budget', requiredRoles: ['admin'], requiredPermission: 'edit_budget' },

  { method: 'GET', path: '/api/dashboard', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { method: 'GET', path: '/api/dashboard/stats', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { method: 'GET', path: '/api/dashboard/enrollment', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { method: 'GET', path: '/api/dashboard/ae-heatmap', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { method: 'GET', path: '/api/dashboard/budget-trend', requiredRoles: ['monitor', 'admin'], requiredPermission: 'view_budget' },
  { method: 'GET', path: '/api/dashboard/completion-rate', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },

  { method: 'GET', path: '/api/reports', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'export_report' },
  { method: 'POST', path: '/api/reports/export', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'], requiredPermission: 'export_report' },

  { method: 'GET', path: '/api/users', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'POST', path: '/api/users', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'GET', path: '/api/users/:id', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'PUT', path: '/api/users/:id', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'DELETE', path: '/api/users/:id', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'PATCH', path: '/api/users/:id/status', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'POST', path: '/api/users/:id/reset-password', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'POST', path: '/api/users/change-password', requiredRoles: ['investigator', 'monitor', 'ethics', 'admin'] },
  { method: 'POST', path: '/api/users/:id/projects/:projectId', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'DELETE', path: '/api/users/:id/projects/:projectId', requiredRoles: ['admin'], requiredPermission: 'manage_user' },

  { method: 'GET', path: '/api/system/settings', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'PUT', path: '/api/system/settings', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'GET', path: '/api/system/logs', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
  { method: 'GET', path: '/api/system/logs/export', requiredRoles: ['admin'], requiredPermission: 'manage_user' },
];

export const DRUG_WARNING_THRESHOLD: DrugWarningThreshold = {
  quantity: 50,
  expiryDays: 90,
};

export const CRF_QUERY_THRESHOLD: CRFQueryThreshold = {
  maxDiffPercent: 20,
  responseHours: 48,
};

export const REFRESH_INTERVAL = 10000;

export const SOCKET_EVENTS = {
  DASHBOARD_UPDATE: 'dashboard:update',
  AE_ALERT: 'ae:alert',
  ETHICS_REVIEW: 'ethics:review',
  DRUG_ALERT: 'drug:alert',
  QUERY_ALERT: 'query:alert',
  ENROLLMENT_UPDATE: 'enrollment:update',
  CONNECTION: 'connection',
  DISCONNECT: 'disconnect',
};

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  queryRules: {
    maxDiffPercent: 20,
    responseHours: 48,
  },
  drugWarningThreshold: {
    quantity: 50,
    expiryDays: 90,
  },
  autoRefresh: {
    enabled: true,
    interval: 10000,
  },
  aeNotification: {
    enabled: true,
    severityLevels: ['severe', 'serious'],
  },
  passwordPolicy: {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumber: true,
    requireSpecial: false,
    expiryDays: 90,
  },
  dataRetention: {
    enabled: true,
    retentionYears: 15,
  },
};

export const PORT = Number(process.env.PORT) || 3001;
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
