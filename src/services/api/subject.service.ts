import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  PaginatedResponse,
  SubjectFilters,
  RecommendedSubject,
  EnrollSubjectRequest,
  UpdateSubjectRequest,
  UpdateSubjectStatusRequest,
  SignConsentRequest,
  Subject,
  Visit,
  CRFData,
  AdverseEvent,
  InformedConsent,
} from './types';
import { mockSubjects, mockAdverseEvents } from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class SubjectService {
  private static instance: SubjectService;

  private constructor() {}

  public static getInstance(): SubjectService {
    if (!SubjectService.instance) {
      SubjectService.instance = new SubjectService();
    }
    return SubjectService.instance;
  }

  async getSubjects(filters?: SubjectFilters): Promise<PaginatedResponse<Subject>> {
    if (USE_MOCK) {
      return this.mockGetSubjects(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<Subject>>>(
      API_ENDPOINTS.subjects.list,
      { params: filters }
    );
    return response.data;
  }

  private async mockGetSubjects(filters?: SubjectFilters): Promise<PaginatedResponse<Subject>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let filteredSubjects = [...mockSubjects];

    if (filters?.projectId) {
      filteredSubjects = filteredSubjects.filter((s: Subject) => s.projectId === filters.projectId);
    }
    if (filters?.status) {
      filteredSubjects = filteredSubjects.filter((s: Subject) => s.status === filters.status);
    }
    if (filters?.search) {
      const searchLower = filters.search.toLowerCase();
      filteredSubjects = filteredSubjects.filter(
        (s: Subject) =>
          s.name.toLowerCase().includes(searchLower) ||
          s.medicalRecordNo.toLowerCase().includes(searchLower)
      );
    }

    return {
      items: filteredSubjects.slice((page - 1) * pageSize, page * pageSize),
      total: filteredSubjects.length,
      page,
      pageSize,
      totalPages: Math.ceil(filteredSubjects.length / pageSize),
      hasNext: page < Math.ceil(filteredSubjects.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getSubjectById(id: string): Promise<Subject> {
    if (USE_MOCK) {
      return this.mockGetSubjectById(id);
    }

    const response = await apiClient.get<ApiResponse<Subject>>(API_ENDPOINTS.subjects.detail(id));
    return response.data;
  }

  private async mockGetSubjectById(id: string): Promise<Subject> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const subject = mockSubjects.find((s: Subject) => s.id === id);
    if (!subject) {
      throw new Error('Subject not found');
    }
    return subject;
  }

  async getRecommendedSubjects(projectId: string): Promise<RecommendedSubject[]> {
    if (USE_MOCK) {
      return this.mockGetRecommendedSubjects(projectId);
    }

    const response = await apiClient.get<ApiResponse<RecommendedSubject[]>>(
      API_ENDPOINTS.subjects.recommended(projectId)
    );
    return response.data;
  }

  private async mockGetRecommendedSubjects(projectId: string): Promise<RecommendedSubject[]> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return [
      {
        id: 'rec-1',
        name: '张三',
        matchScore: 95,
        gender: 'male',
        age: 45,
        medicalRecordNo: 'MR-2024-001',
        matchReasons: ['年龄符合要求', '无排除病史', '实验室指标正常'],
      },
      {
        id: 'rec-2',
        name: '李四',
        matchScore: 88,
        gender: 'female',
        age: 38,
        medicalRecordNo: 'MR-2024-002',
        matchReasons: ['年龄符合要求', 'BMI在范围内', '肝肾功能正常'],
      },
      {
        id: 'rec-3',
        name: '王五',
        matchScore: 82,
        gender: 'male',
        age: 52,
        medicalRecordNo: 'MR-2024-003',
        matchReasons: ['年龄符合要求', '无药物过敏史', '心电图正常'],
      },
    ];
  }

  async enrollSubject(data: EnrollSubjectRequest): Promise<Subject> {
    if (USE_MOCK) {
      return this.mockEnrollSubject(data);
    }

    const response = await apiClient.post<ApiResponse<Subject>>(
      API_ENDPOINTS.subjects.enroll,
      data
    );
    return response.data;
  }

  private async mockEnrollSubject(data: EnrollSubjectRequest): Promise<Subject> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      status: 'enrolled',
      screeningDate: new Date().toISOString(),
      enrollmentDate: new Date().toISOString(),
      baselineData: data.baselineData || {
        weight: 70,
        height: 170,
        bloodPressure: '120/80',
        heartRate: 70,
        temperature: 36.5,
        labTests: {},
        medicalHistory: '',
      },
      visits: [],
      createdAt: new Date().toISOString(),
    } as Subject;
  }

  async updateSubject(id: string, data: UpdateSubjectRequest): Promise<Subject> {
    if (USE_MOCK) {
      return this.mockUpdateSubject(id, data);
    }

    const response = await apiClient.put<ApiResponse<Subject>>(
      API_ENDPOINTS.subjects.update(id),
      data
    );
    return response.data;
  }

  private async mockUpdateSubject(id: string, data: UpdateSubjectRequest): Promise<Subject> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const subject = mockSubjects.find((s: Subject) => s.id === id);
    if (!subject) {
      throw new Error('Subject not found');
    }
    return { ...subject, ...data } as Subject;
  }

  async updateSubjectStatus(id: string, status: string): Promise<Subject> {
    if (USE_MOCK) {
      return this.mockUpdateSubjectStatus(id, status);
    }

    const response = await apiClient.patch<ApiResponse<Subject>>(
      API_ENDPOINTS.subjects.updateStatus(id),
      { status } as UpdateSubjectStatusRequest
    );
    return response.data;
  }

  private async mockUpdateSubjectStatus(id: string, status: string): Promise<Subject> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const subject = mockSubjects.find((s: Subject) => s.id === id);
    if (!subject) {
      throw new Error('Subject not found');
    }
    return { ...subject, status: status as any };
  }

  async getSubjectVisits(subjectId: string): Promise<Visit[]> {
    if (USE_MOCK) {
      return this.mockGetSubjectVisits(subjectId);
    }

    const response = await apiClient.get<ApiResponse<Visit[]>>(
      API_ENDPOINTS.subjects.visits(subjectId)
    );
    return response.data;
  }

  private async mockGetSubjectVisits(subjectId: string): Promise<Visit[]> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return [
      {
        id: 'v1',
        subjectId,
        visitNumber: 1,
        visitType: 'screening',
        plannedDate: '2024-01-15',
        actualDate: '2024-01-15',
        status: 'completed',
      },
      {
        id: 'v2',
        subjectId,
        visitNumber: 2,
        visitType: 'baseline',
        plannedDate: '2024-01-22',
        actualDate: '2024-01-22',
        status: 'completed',
      },
      {
        id: 'v3',
        subjectId,
        visitNumber: 3,
        visitType: 'follow-up',
        plannedDate: '2024-02-05',
        status: 'scheduled',
      },
    ];
  }

  async getSubjectCRFData(subjectId: string): Promise<CRFData[]> {
    if (USE_MOCK) {
      return this.mockGetSubjectCRFData(subjectId);
    }

    const response = await apiClient.get<ApiResponse<CRFData[]>>(
      API_ENDPOINTS.subjects.crfData(subjectId)
    );
    return response.data;
  }

  private async mockGetSubjectCRFData(subjectId: string): Promise<CRFData[]> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return [
      {
        id: 'crf1',
        visitId: 'v1',
        subjectId,
        formId: 'vitals',
        formName: '生命体征',
        formData: { temperature: 36.5, bloodPressure: '120/80', heartRate: 72 },
        baselineDiff: {},
        queries: [],
        submittedAt: '2024-01-15T10:00:00Z',
        submittedBy: 'Dr. Wang',
        isLocked: true,
        lockedAt: '2024-01-15T11:00:00Z',
      },
      {
        id: 'crf2',
        visitId: 'v2',
        subjectId,
        formId: 'lab',
        formName: '实验室检查',
        formData: { wbc: 6.5, rbc: 4.8, hemoglobin: 14.5 },
        baselineDiff: {},
        queries: [],
        submittedAt: '2024-01-22T14:00:00Z',
        submittedBy: 'Dr. Wang',
        isLocked: false,
      },
    ];
  }

  async getSubjectAdverseEvents(subjectId: string): Promise<AdverseEvent[]> {
    if (USE_MOCK) {
      return this.mockGetSubjectAdverseEvents(subjectId);
    }

    const response = await apiClient.get<ApiResponse<AdverseEvent[]>>(
      API_ENDPOINTS.subjects.adverseEvents(subjectId)
    );
    return response.data;
  }

  private async mockGetSubjectAdverseEvents(subjectId: string): Promise<AdverseEvent[]> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return mockAdverseEvents.filter((ae: AdverseEvent) => ae.subjectId === subjectId);
  }

  async pushInformedConsentTemplate(subjectId: string): Promise<InformedConsent> {
    if (USE_MOCK) {
      return this.mockPushInformedConsentTemplate(subjectId);
    }

    const response = await apiClient.post<ApiResponse<InformedConsent>>(
      API_ENDPOINTS.subjects.pushConsentTemplate(subjectId)
    );
    return response.data;
  }

  private async mockPushInformedConsentTemplate(subjectId: string): Promise<InformedConsent> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id: Date.now().toString(),
      subjectId,
      version: 'v1.0',
      signedAt: '',
      signedBy: '',
      documentUrl: '/templates/consent-v1.0.pdf',
    };
  }

  async signInformedConsent(subjectId: string, data: SignConsentRequest): Promise<InformedConsent> {
    if (USE_MOCK) {
      return this.mockSignInformedConsent(subjectId, data);
    }

    const response = await apiClient.post<ApiResponse<InformedConsent>>(
      API_ENDPOINTS.subjects.signConsent(subjectId),
      data
    );
    return response.data;
  }

  private async mockSignInformedConsent(
    subjectId: string,
    data: SignConsentRequest
  ): Promise<InformedConsent> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id: Date.now().toString(),
      subjectId,
      version: data.version,
      signedAt: new Date().toISOString(),
      signedBy: data.signedBy,
      witness: data.witness,
    };
  }
}

export const subjectService = SubjectService.getInstance();
export default subjectService;
