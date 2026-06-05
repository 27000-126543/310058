import type {
  User,
  Project,
  Subject,
  DrugBatch,
  DrugDispense,
  RestockRequest,
  CRFData,
  AdverseEvent,
  Visit,
  InformedConsent,
  RecruitmentPlan,
  DashboardStats,
  EnrollmentProgress,
  AEHeatmapData,
  BudgetTrend,
  DataCompletionRate,
  DataQuery,
  EthicsReview,
} from '../../types';

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message: string;
  code?: string | number;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  refreshToken?: string;
  user: User;
  expiresIn?: number;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

export interface ProjectFilters extends PaginationParams {
  status?: string;
  phase?: string;
  search?: string;
  siteId?: string;
}

export interface CreateProjectRequest {
  name: string;
  code: string;
  phase: string;
  status: string;
  startDate: string;
  endDate: string;
  targetEnrollment: number;
  description: string;
  sites: string[];
  inclusionCriteria: any[];
  exclusionCriteria: any[];
}

export interface UpdateProjectRequest extends Partial<CreateProjectRequest> {}

export interface ProjectStats {
  totalSubjects: number;
  enrolledSubjects: number;
  completedVisits: number;
  pendingQueries: number;
  activeAEs: number;
  budgetUsed: number;
  budgetTotal: number;
  dataCompletionRate: number;
}

export interface SubjectFilters extends PaginationParams {
  projectId?: string;
  siteId?: string;
  status?: string;
  search?: string;
}

export interface RecommendedSubject {
  id: string;
  name: string;
  matchScore: number;
  gender: string;
  age: number;
  medicalRecordNo: string;
  matchReasons: string[];
}

export interface EnrollSubjectRequest {
  projectId: string;
  siteId: string;
  name: string;
  gender: string;
  age: number;
  phone: string;
  medicalRecordNo: string;
  baselineData: any;
}

export interface UpdateSubjectRequest extends Partial<EnrollSubjectRequest> {}

export interface UpdateSubjectStatusRequest {
  status: string;
  reason?: string;
}

export interface SignConsentRequest {
  version: string;
  signedBy: string;
  witness?: string;
  signatureData?: string;
}

export interface DrugBatchFilters extends PaginationParams {
  projectId?: string;
  status?: string;
  search?: string;
}

export interface CreateDrugBatchRequest {
  projectId: string;
  drugName: string;
  batchNo: string;
  quantity: number;
  warningThreshold: number;
  expiryDate: string;
  manufacturer: string;
  storageCondition: string;
}

export interface UpdateDrugBatchRequest extends Partial<CreateDrugBatchRequest> {}

export interface DispenseDrugRequest {
  visitId: string;
  subjectId: string;
  drugBatchId: string;
  quantity: number;
  notes?: string;
}

export interface StockCheckResult {
  drugBatchId: string;
  currentStock: number;
  requestedQuantity: number;
  isSufficient: boolean;
  warningThreshold: number;
  isLowStock: boolean;
}

export interface DrugDispenseFilters extends PaginationParams {
  subjectId?: string;
  drugBatchId?: string;
  startDate?: string;
  endDate?: string;
}

export interface RestockRequestFilters extends PaginationParams {
  status?: string;
  drugBatchId?: string;
}

export interface CreateRestockRequestRequest {
  drugBatchId: string;
  requestedQuantity: number;
  notes?: string;
}

export interface RejectRestockRequestRequest {
  reason: string;
}

export interface CRFFilters extends PaginationParams {
  subjectId?: string;
  visitId?: string;
  formName?: string;
  isLocked?: boolean;
  search?: string;
}

export interface CreateCRFDataRequest {
  subjectId: string;
  visitId: string;
  formName: string;
  formData: Record<string, any>;
}

export interface UpdateCRFDataRequest extends Partial<CreateCRFDataRequest> {}

export interface QueryFilters extends PaginationParams {
  crfDataId?: string;
  status?: string;
  search?: string;
}

export interface CreateQueryRequest {
  crfDataId: string;
  fieldName: string;
  question: string;
  deadline?: string;
}

export interface AEFilters extends PaginationParams {
  subjectId?: string;
  projectId?: string;
  siteId?: string;
  severity?: string;
  status?: string;
  isSerious?: boolean;
  search?: string;
}

export interface ReportAERequest {
  subjectId: string;
  projectId: string;
  siteId: string;
  eventName: string;
  eventDate: string;
  severity: string;
  description: string;
  actionTaken: string;
  outcome: string;
  relatedToStudyDrug: boolean;
}

export interface UpdateAERequest extends Partial<ReportAERequest> {}

export interface EthicsReviewFilters extends PaginationParams {
  aeId?: string;
  decision?: string;
  search?: string;
}

export interface SubmitReviewRequest {
  aeId: string;
  comments: string;
  decision: string;
  unlockRequest?: boolean;
}

export interface AEBySeverity {
  mild: number;
  moderate: number;
  severe: number;
}

export interface EnrollmentTrendData {
  month: string;
  enrolled: number;
  cumulative: number;
}

export interface BudgetTrendData {
  month: string;
  budget: number;
  actual: number;
  variance: number;
}

export interface ReportFilters {
  projectId?: string;
  siteId?: string;
  startDate?: string;
  endDate?: string;
  format?: 'excel' | 'pdf' | 'csv';
}

export interface UserFilters extends PaginationParams {
  role?: string;
  status?: string;
  siteId?: string;
  projectId?: string;
  search?: string;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  role: string;
  password: string;
  siteIds?: string[];
  projectIds?: string[];
}

export interface UpdateUserRequest extends Partial<CreateUserRequest> {}

export interface SystemSettings {
  id: string;
  autoLockDays: number;
  queryDeadlineDays: number;
  aeNotificationEnabled: boolean;
  dataRetentionMonths: number;
  updatedAt: string;
}

export interface SystemLogFilters extends PaginationParams {
  userId?: string;
  action?: string;
  startDate?: string;
  endDate?: string;
}

export interface SystemLog {
  id: string;
  userId: string;
  userName: string;
  action: string;
  details: Record<string, any>;
  ipAddress?: string;
  createdAt: string;
}

export interface ApiError {
  message: string;
  code: string;
  details?: any;
}

export {
  User,
  Project,
  Subject,
  DrugBatch,
  DrugDispense,
  RestockRequest,
  CRFData,
  AdverseEvent,
  Visit,
  InformedConsent,
  RecruitmentPlan,
  DashboardStats,
  EnrollmentProgress,
  AEHeatmapData,
  BudgetTrend,
  DataCompletionRate,
  DataQuery,
  EthicsReview,
};
