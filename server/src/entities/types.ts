import { CriterionType, Gender } from './enums';

export interface Criterion {
  id: string;
  type: CriterionType;
  category: string;
  description: string;
  field: string;
  operator: string;
  value: any;
  weight: number;
}

export interface SiteAllocation {
  siteId: string;
  siteName: string;
  targetEnrollment: number;
  estimatedDurationDays: number;
}

export interface RecruitmentChannel {
  name: string;
  description: string;
  estimatedReach: number;
  cost: number;
}

export interface RecruitmentMilestone {
  name: string;
  date: Date;
  description: string;
}

export interface RecruitmentPlan {
  id: string;
  projectId: string;
  generatedAt: Date;
  targetEnrollment: number;
  estimatedDurationDays: number;
  startDate: Date;
  endDate: Date;
  siteAllocations: SiteAllocation[];
  channels: RecruitmentChannel[];
  milestones: RecruitmentMilestone[];
  inclusionCriteria: Criterion[];
  exclusionCriteria: Criterion[];
}

export interface PatientRecord {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  diagnosis: string;
  medicalHistory: string[];
  medicationHistory: string[];
  labResults: {
    [key: string]: number;
  };
  vitalSigns: {
    bloodPressure: string;
    heartRate: number;
    temperature: number;
    weight: number;
    height: number;
  };
  visitDate: Date;
  department: string;
  attendingPhysician: string;
  contactPhone: string;
}

export interface ProjectStats {
  projectId: string;
  projectName: string;
  enrollment: {
    target: number;
    current: number;
    percentage: number;
    projectedCompletionDate: Date | null;
  };
  dataCompletion: {
    expectedForms: number;
    completedForms: number;
    percentage: number;
    pendingQueries: number;
  };
  sitePerformance: {
    siteId: string;
    siteName: string;
    enrollmentTarget: number;
    currentEnrollment: number;
    percentage: number;
  }[];
  adverseEvents: {
    total: number;
    mild: number;
    moderate: number;
    severe: number;
    serious: number;
  };
  budget: {
    total: number;
    used: number;
    percentage: number;
  };
}

export interface BaselineDiff {
  [field: string]: {
    diff: number;
    percentChange: number;
    isAbnormal: boolean;
  };
}
