import type { Server as SocketIOServer } from 'socket.io';
import type { UserRole } from '../entities/enums';
import type { AuthService } from '../services/authService';
import type { ProjectService } from '../services/projectService';
import type { RecruitmentService } from '../services/recruitmentService';
import type { PatientPoolService } from '../services/patientPoolService';
import type { DrugService } from '../services/drugService';
import type { QueryService } from '../services/queryService';
import type { CRFService } from '../services/crfService';
import type { SubjectService } from '../services/subjectService';
import type { SubjectController } from '../controllers/subjectController';
import type { CalculationService } from '../services/calculationService';
import type { RandomizationService } from '../services/randomizationService';
import type { InformedConsentService } from '../services/informedConsentService';
import type { DashboardService } from '../services/dashboardService';
import type { ReportService } from '../services/reportService';
import type { RealtimeService } from '../services/realtimeService';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: UserRole;
        siteId?: string;
        siteIds?: string[];
        projectIds?: string[];
      };
      io: SocketIOServer;
    }

    interface Application {
      get(name: 'authService'): AuthService;
      set(name: 'authService', value: AuthService): void;
      get(name: 'projectService'): ProjectService;
      set(name: 'projectService', value: ProjectService): void;
      get(name: 'recruitmentService'): RecruitmentService;
      set(name: 'recruitmentService', value: RecruitmentService): void;
      get(name: 'patientPoolService'): PatientPoolService;
      set(name: 'patientPoolService', value: PatientPoolService): void;
      get(name: 'drugService'): DrugService;
      set(name: 'drugService', value: DrugService): void;
      get(name: 'queryService'): QueryService;
      set(name: 'queryService', value: QueryService): void;
      get(name: 'crfService'): CRFService;
      set(name: 'crfService', value: CRFService): void;
      get(name: 'subjectService'): SubjectService;
      set(name: 'subjectService', value: SubjectService): void;
      get(name: 'subjectController'): SubjectController;
      set(name: 'subjectController', value: SubjectController): void;
      get(name: 'calculationService'): CalculationService;
      set(name: 'calculationService', value: CalculationService): void;
      get(name: 'randomizationService'): RandomizationService;
      set(name: 'randomizationService', value: RandomizationService): void;
      get(name: 'informedConsentService'): InformedConsentService;
      set(name: 'informedConsentService', value: InformedConsentService): void;
      get(name: 'dashboardService'): DashboardService;
      set(name: 'dashboardService', value: DashboardService): void;
      get(name: 'reportService'): ReportService;
      set(name: 'reportService', value: ReportService): void;
      get(name: 'realtimeService'): RealtimeService;
      set(name: 'realtimeService', value: RealtimeService): void;
    }
  }
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
