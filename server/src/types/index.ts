export type UserRole = 'investigator' | 'monitor' | 'ethics' | 'admin';

export type ProjectPhase = 'I' | 'II' | 'III' | 'IV';
export type ProjectStatus = 'draft' | 'recruiting' | 'active' | 'completed' | 'suspended';

export type SubjectStatus = 'screening' | 'enrolled' | 'active' | 'withdrawn' | 'completed';

export type DrugStatus = 'normal' | 'warning' | 'expired';

export type AESeverity = 'mild' | 'moderate' | 'severe';
export type AEStatus = 'reported' | 'reviewing' | 'approved' | 'resolved';

export type ExpenseCategory = 'personnel' | 'drugs' | 'equipment' | 'laboratory' | 'travel' | 'other';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  password?: string;
  avatar?: string;
  siteIds?: string[];
  projectIds?: string[];
  status: 'active' | 'disabled';
  createdAt: string;
}

export interface Site {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  principalInvestigator: string;
  targetEnrollment: number;
  currentEnrollment: number;
}

export interface Criterion {
  id: string;
  description: string;
  field: string;
  operator: 'eq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains' | 'between';
  value: string | number | [number, number];
}

export interface RecruitmentPlan {
  id: string;
  projectId: string;
  generatedAt: string;
  channels: string[];
  estimatedTimeline: string;
  budget: number;
  strategies: string[];
}

export interface Budget {
  total: number;
  used: number;
  items: BudgetItem[];
}

export interface BudgetItem {
  id: string;
  category: string;
  amount: number;
  used: number;
  date: string;
  description: string;
}

export interface Project {
  id: string;
  name: string;
  code: string;
  phase: ProjectPhase;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  targetEnrollment: number;
  currentEnrollment: number;
  description: string;
  sites: Site[];
  inclusionCriteria: Criterion[];
  exclusionCriteria: Criterion[];
  recruitmentPlan?: RecruitmentPlan;
  budget: Budget;
  createdAt: string;
  updatedAt: string;
}

export interface InformedConsent {
  id: string;
  subjectId: string;
  version: string;
  signedAt: string;
  signedBy: string;
  witness?: string;
  documentUrl?: string;
}

export interface Randomization {
  id: string;
  subjectId: string;
  randomNumber: string;
  group: 'experimental' | 'control';
  assignedAt: string;
  drugBatchId?: string;
}

export interface BaselineData {
  weight: number;
  height: number;
  bloodPressure: string;
  heartRate: number;
  temperature: number;
  labTests: Record<string, number>;
  ecg?: string;
  medicalHistory: string;
}

export interface Visit {
  id: string;
  subjectId: string;
  visitNumber: number;
  visitType: 'screening' | 'baseline' | 'follow-up' | 'end-of-study';
  plannedDate: string;
  actualDate?: string;
  status: 'scheduled' | 'completed' | 'missed' | 'cancelled';
  notes?: string;
}

export interface Subject {
  id: string;
  projectId: string;
  siteId: string;
  name: string;
  gender: 'male' | 'female';
  age: number;
  phone: string;
  medicalRecordNo: string;
  status: SubjectStatus;
  screeningDate: string;
  enrollmentDate?: string;
  matchScore?: number;
  randomization?: Randomization;
  informedConsent?: InformedConsent;
  baselineData: BaselineData;
  visits: Visit[];
  createdAt: string;
}

export interface DrugBatch {
  id: string;
  projectId: string;
  drugName: string;
  batchNo: string;
  quantity: number;
  warningThreshold: number;
  expiryDate: string;
  manufacturer: string;
  status: DrugStatus;
  receivedDate: string;
  storageCondition: string;
}

export interface DrugDispense {
  id: string;
  visitId: string;
  subjectId: string;
  drugBatchId: string;
  quantity: number;
  dispensedAt: string;
  dispensedBy: string;
  notes?: string;
}

export interface RestockRequest {
  id: string;
  drugBatchId: string;
  requestedQuantity: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  requestedAt: string;
  approvedAt?: string;
  notes?: string;
}

export interface DataQuery {
  id: string;
  crfDataId: string;
  fieldName: string;
  question: string;
  response?: string;
  status: 'open' | 'responded' | 'resolved' | 'closed';
  createdAt: string;
  respondedAt?: string;
  deadline: string;
}

export interface CRFData {
  id: string;
  visitId: string;
  subjectId: string;
  formId: string;
  formName: string;
  formData: Record<string, any>;
  baselineDiff: Record<string, { diff: number; percentChange: number; isAbnormal: boolean }>;
  queries: DataQuery[];
  submittedAt: string;
  submittedBy: string;
  isLocked: boolean;
  lockedAt?: string;
}

export interface EthicsReview {
  id: string;
  adverseEventId: string;
  reviewer: string;
  comments: string;
  decision: 'approve' | 'request-more-info' | 'reject';
  reviewedAt: string;
}

export interface AdverseEvent {
  id: string;
  subjectId: string;
  projectId: string;
  name: string;
  description: string;
  severity: AESeverity;
  startDate: string;
  endDate?: string;
  isSerious: boolean;
  isRelated: boolean;
  actionTaken: string;
  outcome: string;
  status: AEStatus;
  isDataLocked: boolean;
  lockedAt?: string;
  unlockedAt?: string;
  ethicsReview?: EthicsReview;
  reportedAt: string;
  reportedBy: string;
}

export interface Expense {
  id: string;
  projectId: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  description: string;
  approvedBy: string;
}

export interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  totalSubjects: number;
  enrolledSubjects: number;
  pendingQueries: number;
  seriousAEs: number;
  enrollmentRate: number;
  dataCompletionRate: number;
}

export interface EnrollmentProgress {
  siteId: string;
  siteName: string;
  target: number;
  enrolled: number;
  percentage: number;
}

export interface AEHeatmapData {
  siteId: string;
  siteName: string;
  mild: number;
  moderate: number;
  severe: number;
  total: number;
}

export interface BudgetTrend {
  month: string;
  budget: number;
  actual: number;
}

export interface DataCompletionRate {
  projectId: string;
  projectName: string;
  expected: number;
  completed: number;
  percentage: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: Omit<User, 'password'>;
  expiresIn: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface JwtPayload {
  id: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
