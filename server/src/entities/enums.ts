export enum UserRole {
  INVESTIGATOR = 'investigator',
  MONITOR = 'monitor',
  ETHICS = 'ethics',
  ADMIN = 'admin',
}

export enum UserStatus {
  ACTIVE = 'active',
  DISABLED = 'disabled',
}

export enum SiteStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export enum TrialPhase {
  I = 'I',
  II = 'II',
  III = 'III',
  IV = 'IV',
  BE = 'BE',
}

export enum ProjectStatus {
  PLANNING = 'planning',
  RECRUITING = 'recruiting',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  TERMINATED = 'terminated',
}

export enum ProjectSiteStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  COMPLETED = 'completed',
}

export enum CriterionType {
  INCLUSION = 'inclusion',
  EXCLUSION = 'exclusion',
}

export enum SubjectStatus {
  SCREENING = 'screening',
  ENROLLED = 'enrolled',
  ACTIVE = 'active',
  WITHDRAWN = 'withdrawn',
  COMPLETED = 'completed',
}

export enum Gender {
  MALE = 'male',
  FEMALE = 'female',
}

export enum TreatmentGroup {
  EXPERIMENTAL = 'experimental',
  CONTROL = 'control',
}

export enum ConsentStatus {
  PENDING = 'pending',
  SIGNED = 'signed',
  REJECTED = 'rejected',
}

export enum VisitStatus {
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  MISSED = 'missed',
  CANCELLED = 'cancelled',
}

export enum VisitType {
  SCREENING = 'screening',
  BASELINE = 'baseline',
  TREATMENT = 'treatment',
  FOLLOWUP = 'followup',
  END = 'end',
}

export enum DrugStatus {
  AVAILABLE = 'available',
  LOW_STOCK = 'low_stock',
  EXPIRED = 'expired',
  USED_UP = 'used_up',
}

export enum DispenseStatus {
  DISPENSED = 'dispensed',
  RETURNED = 'returned',
  LOST = 'lost',
}

export enum RequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  COMPLETED = 'completed',
}

export enum CRFStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  VERIFIED = 'verified',
  LOCKED = 'locked',
}

export enum QueryStatus {
  PENDING = 'pending',
  RESPONDED = 'responded',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
}

export enum AESeverity {
  MILD = 'mild',
  MODERATE = 'moderate',
  SEVERE = 'severe',
  SERIOUS = 'serious',
}

export enum AEStatus {
  ACTIVE = 'active',
  RESOLVED = 'resolved',
  ONGOING = 'ongoing',
  FATAL = 'fatal',
}

export enum ReviewDecision {
  APPROVED = 'approved',
  REJECTED = 'rejected',
  MORE_INFO = 'more_info',
}
