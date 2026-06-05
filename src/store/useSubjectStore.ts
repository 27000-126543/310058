import { create } from 'zustand';
import type {
  Subject,
  InformedConsent,
  Randomization,
  Visit,
  BaselineData,
  CRFData,
  AdverseEvent,
} from '../types';
import { subjectService, PatientPoolItem } from '../services/subject.service';

interface SubjectState {
  subjects: Subject[];
  selectedSubject: Subject | null;
  patientPool: PatientPoolItem[];
  subjectVisits: Visit[];
  subjectCRFData: CRFData[];
  subjectAdverseEvents: AdverseEvent[];
  loading: boolean;
  error: string | null;
  fetchSubjects: (signal?: AbortSignal | any) => Promise<void>;
  fetchSubjectById: (id: string, signal?: AbortSignal) => Promise<Subject | undefined>;
  setSelectedSubject: (subject: Subject | null) => void;
  getRecommendedSubjects: (projectId: string, signal?: AbortSignal) => Promise<PatientPoolItem[]>;
  enrollSubject: (subjectId: string, siteId: string, projectId?: string) => Promise<Randomization | null>;
  updateSubject: (id: string, updates: Partial<Subject>) => Promise<void>;
  signInformedConsent: (
    subjectId: string,
    consent: Omit<InformedConsent, 'id' | 'subjectId'>
  ) => Promise<void>;
  pushInformedConsentTemplate: (subjectId: string) => Promise<string | null>;
  fetchVisits: (subjectId: string, signal?: AbortSignal) => Promise<void>;
  fetchCRFData: (subjectId: string, signal?: AbortSignal) => Promise<void>;
  fetchAdverseEvents: (subjectId: string, signal?: AbortSignal) => Promise<void>;
  addVisit: (subjectId: string, visit: Omit<Visit, 'id' | 'subjectId'>) => void;
  updateVisit: (subjectId: string, visitId: string, updates: Partial<Visit>) => void;
  updateBaselineData: (subjectId: string, data: Partial<BaselineData>) => void;
  clearError: () => void;
}

export const useSubjectStore = create<SubjectState>((set, get) => ({
  subjects: [],
  selectedSubject: null,
  patientPool: [],
  subjectVisits: [],
  subjectCRFData: [],
  subjectAdverseEvents: [],
  loading: false,
  error: null,

  fetchSubjects: async (signal?: AbortSignal | any) => {
    set({ loading: true, error: null });
    try {
      const actualSignal = signal instanceof AbortSignal ? signal : undefined;
      const response = await subjectService.getSubjects(actualSignal);
      if (response.success) {
        set({ subjects: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取受试者列表失败',
        loading: false,
      });
    }
  },

  fetchSubjectById: async (id: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.getSubjectById(id, signal);
      if (response.success) {
        set({ selectedSubject: response.data, loading: false });
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '获取受试者详情失败',
        loading: false,
      });
    }
    return undefined;
  },

  setSelectedSubject: (subject) => {
    set({ selectedSubject: subject });
  },

  getRecommendedSubjects: async (projectId: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.getRecommendedSubjects(projectId, signal);
      if (response.success) {
        set({ patientPool: response.data, loading: false });
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '获取推荐受试者失败',
        loading: false,
      });
    }
    return [];
  },

  enrollSubject: async (subjectId: string, siteId: string, projectId?: string) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.enrollSubject({ 
        subjectId, 
        siteId, 
        projectId: projectId || 'default' 
      });
      if (response.success) {
        set((state) => ({
          subjects: state.subjects.map((s) =>
            s.id === subjectId
              ? {
                  ...s,
                  status: 'enrolled',
                  enrollmentDate: new Date().toISOString().split('T')[0],
                  siteId,
                  randomization: response.data,
                }
              : s
          ),
          selectedSubject: state.selectedSubject?.id === subjectId
            ? {
                ...state.selectedSubject,
                status: 'enrolled',
                enrollmentDate: new Date().toISOString().split('T')[0],
                siteId,
                randomization: response.data,
              }
            : state.selectedSubject,
          loading: false,
        }));
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '入组失败',
        loading: false,
      });
    }
    return null;
  },

  updateSubject: async (id: string, updates: Partial<Subject>) => {
    const originalSubjects = get().subjects;
    const originalSelected = get().selectedSubject;
    
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === id ? { ...s, ...updates } : s
      ),
      selectedSubject: state.selectedSubject?.id === id
        ? { ...state.selectedSubject, ...updates }
        : state.selectedSubject,
    }));

    try {
      const response = await subjectService.updateSubject(id, updates);
      if (response.success) {
        set((state) => ({
          subjects: state.subjects.map((s) =>
            s.id === id ? response.data : s
          ),
          selectedSubject: state.selectedSubject?.id === id
            ? response.data
            : state.selectedSubject,
        }));
      }
    } catch (error: any) {
      set({
        subjects: originalSubjects,
        selectedSubject: originalSelected,
        error: error.message || '更新受试者失败',
      });
    }
  },

  signInformedConsent: async (subjectId, consentData) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.signInformedConsent(subjectId, consentData);
      if (response.success) {
        set((state) => ({
          subjects: state.subjects.map((s) =>
            s.id === subjectId ? { ...s, informedConsent: response.data } : s
          ),
          selectedSubject: state.selectedSubject?.id === subjectId
            ? { ...state.selectedSubject, informedConsent: response.data }
            : state.selectedSubject,
          loading: false,
        }));
      }
    } catch (error: any) {
      set({
        error: error.message || '签署知情同意书失败',
        loading: false,
      });
    }
  },

  pushInformedConsentTemplate: async (subjectId) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.pushInformedConsentTemplate(subjectId);
      if (response.success) {
        set({ loading: false });
        return response.data.templateUrl;
      }
    } catch (error: any) {
      set({
        error: error.message || '推送知情同意书模板失败',
        loading: false,
      });
    }
    return null;
  },

  fetchVisits: async (subjectId: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.getSubjectVisits(subjectId, signal);
      if (response.success) {
        set({ subjectVisits: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取访视记录失败',
        loading: false,
      });
    }
  },

  fetchCRFData: async (subjectId: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.getSubjectCRFData(subjectId, signal);
      if (response.success) {
        set({ subjectCRFData: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取CRF数据失败',
        loading: false,
      });
    }
  },

  fetchAdverseEvents: async (subjectId: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await subjectService.getSubjectAdverseEvents(subjectId, signal);
      if (response.success) {
        set({ subjectAdverseEvents: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取不良事件失败',
        loading: false,
      });
    }
  },

  addVisit: (subjectId, visitData) => {
    const visit: Visit = {
      ...visitData,
      id: `v${subjectId}-${Date.now()}`,
      subjectId,
    };
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === subjectId ? { ...s, visits: [...s.visits, visit] } : s
      ),
      selectedSubject: state.selectedSubject?.id === subjectId
        ? { ...state.selectedSubject, visits: [...state.selectedSubject.visits, visit] }
        : state.selectedSubject,
      subjectVisits: [...state.subjectVisits, visit],
    }));
  },

  updateVisit: (subjectId, visitId, updates) => {
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === subjectId
          ? {
              ...s,
              visits: s.visits.map((v) =>
                v.id === visitId ? { ...v, ...updates } : v
              ),
            }
          : s
      ),
      selectedSubject: state.selectedSubject?.id === subjectId
        ? {
            ...state.selectedSubject,
            visits: state.selectedSubject.visits.map((v) =>
              v.id === visitId ? { ...v, ...updates } : v
            ),
          }
        : state.selectedSubject,
      subjectVisits: state.subjectVisits.map((v) =>
        v.id === visitId ? { ...v, ...updates } : v
      ),
    }));
  },

  updateBaselineData: (subjectId, data) => {
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === subjectId
          ? { ...s, baselineData: { ...s.baselineData, ...data } }
          : s
      ),
      selectedSubject: state.selectedSubject?.id === subjectId
        ? { ...state.selectedSubject, baselineData: { ...state.selectedSubject.baselineData, ...data } }
        : state.selectedSubject,
    }));
  },

  clearError: () => {
    set({ error: null });
  },
}));
