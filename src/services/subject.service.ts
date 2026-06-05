import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK } from '../config/api';
import type { Subject, Visit, CRFData, AdverseEvent, InformedConsent, Randomization } from '../types';
import { mockSubjects, mockPatientPool } from '../mock/data';
import { useProjectStore } from '../store/useProjectStore';

export interface PatientPoolItem {
  id: string;
  name: string;
  age: number;
  gender: 'male' | 'female';
  diagnosis: string;
  medicalRecordNo: string;
  matchScore?: number;
  [key: string]: any;
}

export interface EnrollSubjectRequest {
  subjectId: string;
  siteId: string;
  projectId: string;
}

export interface SignInformedConsentRequest {
  version: string;
  signedBy: string;
  witness?: string;
  documentUrl?: string;
}

class SubjectService {
  async getSubjects(signal?: AbortSignal): Promise<ApiResponse<Subject[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: mockSubjects,
            message: '获取受试者列表成功',
          });
        }, 300);
      });
    }
    return http.get<Subject[]>(API_ENDPOINTS.subjects.base, { signal });
  }

  async getSubjectById(id: string, signal?: AbortSignal): Promise<ApiResponse<Subject>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const subject = mockSubjects.find(s => s.id === id);
          if (subject) {
            resolve({
              success: true,
              data: subject,
              message: '获取受试者详情成功',
            });
          } else {
            reject({
              success: false,
              message: '受试者不存在',
              errorCode: 'SUBJECT_NOT_FOUND',
            });
          }
        }, 200);
      });
    }
    return http.get<Subject>(API_ENDPOINTS.subjects.getById(id), { signal });
  }

  async getRecommendedSubjects(projectId: string, signal?: AbortSignal): Promise<ApiResponse<PatientPoolItem[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const projectStore = useProjectStore.getState();
          const project = projectStore.projects.find(p => p.id === projectId);
          
          const result = mockPatientPool
            .map(patient => {
              let score = 0;
              const age = patient.age;
              
              if (project) {
                project.inclusionCriteria.forEach(criterion => {
                  if (criterion.field === 'age' && criterion.operator === 'between' && Array.isArray(criterion.value)) {
                    if (age >= criterion.value[0] && age <= criterion.value[1]) score += 30;
                  }
                  if (criterion.field === 'ecogScore' && criterion.operator === 'lte' && typeof criterion.value === 'number') {
                    if ((patient as any).ecogScore !== undefined && (patient as any).ecogScore <= criterion.value) score += 25;
                  }
                  if (criterion.field === 'hba1c' && criterion.operator === 'between' && Array.isArray(criterion.value)) {
                    if ((patient as any).hba1c !== undefined && (patient as any).hba1c >= criterion.value[0] && (patient as any).hba1c <= criterion.value[1]) score += 25;
                  }
                });
              }

              if (patient.matchScore) {
                score = patient.matchScore;
              }

              return { ...patient, gender: patient.gender as 'male' | 'female', matchScore: score };
            })
            .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0))
            .filter(p => (p.matchScore || 0) >= 60);

          resolve({
            success: true,
            data: result,
            message: '获取推荐受试者成功',
          });
        }, 500);
      });
    }
    return http.get<PatientPoolItem[]>(API_ENDPOINTS.subjects.recommended(projectId), { signal });
  }

  async enrollSubject(data: EnrollSubjectRequest): Promise<ApiResponse<Randomization>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const randomization: Randomization = {
            id: `r${Date.now()}`,
            subjectId: data.subjectId,
            randomNumber: `RND-${Date.now().toString().slice(-6)}`,
            group: Math.random() > 0.5 ? 'experimental' : 'control',
            assignedAt: new Date().toISOString(),
          };
          resolve({
            success: true,
            data: randomization,
            message: '入组成功',
          });
        }, 500);
      });
    }
    return http.post<Randomization>(API_ENDPOINTS.subjects.enroll, data);
  }

  async updateSubject(id: string, data: Partial<Subject>): Promise<ApiResponse<Subject>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const subject = mockSubjects.find(s => s.id === id);
          if (subject) {
            resolve({
              success: true,
              data: { ...subject, ...data },
              message: '更新受试者成功',
            });
          } else {
            reject({
              success: false,
              message: '受试者不存在',
              errorCode: 'SUBJECT_NOT_FOUND',
            });
          }
        }, 300);
      });
    }
    return http.put<Subject>(API_ENDPOINTS.subjects.getById(id), data);
  }

  async getSubjectVisits(subjectId: string, signal?: AbortSignal): Promise<ApiResponse<Visit[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const subject = mockSubjects.find(s => s.id === subjectId);
          resolve({
            success: true,
            data: subject?.visits || [],
            message: '获取访视记录成功',
          });
        }, 200);
      });
    }
    return http.get<Visit[]>(API_ENDPOINTS.subjects.getVisits(subjectId), { signal });
  }

  async getSubjectCRFData(subjectId: string, signal?: AbortSignal): Promise<ApiResponse<CRFData[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: [],
            message: '获取CRF数据成功',
          });
        }, 200);
      });
    }
    return http.get<CRFData[]>(API_ENDPOINTS.subjects.getCRFData(subjectId), { signal });
  }

  async getSubjectAdverseEvents(subjectId: string, signal?: AbortSignal): Promise<ApiResponse<AdverseEvent[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: [],
            message: '获取不良事件成功',
          });
        }, 200);
      });
    }
    return http.get<AdverseEvent[]>(API_ENDPOINTS.subjects.getAdverseEvents(subjectId), { signal });
  }

  async signInformedConsent(subjectId: string, data: SignInformedConsentRequest): Promise<ApiResponse<InformedConsent>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const consent: InformedConsent = {
            id: `ic${Date.now()}`,
            subjectId,
            version: data.version,
            signedAt: new Date().toISOString(),
            signedBy: data.signedBy,
            witness: data.witness,
            documentUrl: data.documentUrl,
          };
          resolve({
            success: true,
            data: consent,
            message: '签署知情同意书成功',
          });
        }, 500);
      });
    }
    return http.post<InformedConsent>(API_ENDPOINTS.subjects.signInformedConsent(subjectId), data);
  }

  async pushInformedConsentTemplate(subjectId: string): Promise<ApiResponse<{ templateUrl: string }>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: { templateUrl: '/templates/informed-consent-v1.0.pdf' },
            message: '推送知情同意书模板成功',
          });
        }, 300);
      });
    }
    return http.post<{ templateUrl: string }>(API_ENDPOINTS.subjects.pushInformedConsentTemplate(subjectId));
  }
}

export const subjectService = new SubjectService();
