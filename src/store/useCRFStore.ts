import { create } from 'zustand';
import type { CRFData, DataQuery } from '../types';
import { crfService } from '../services/crf.service';

interface CRFState {
  crfDataList: CRFData[];
  selectedCRF: CRFData | null;
  queries: DataQuery[];
  pendingQueriesCount: number;
  loading: boolean;
  error: string | null;
  fetchCRFData: (signal?: AbortSignal) => Promise<void>;
  fetchCRFDataById: (id: string, signal?: AbortSignal) => Promise<CRFData | undefined>;
  getCRFById: (id: string) => CRFData | undefined;
  getCRFByVisitId: (visitId: string) => CRFData | undefined;
  getCRFBySubjectId: (subjectId: string) => CRFData[];
  setSelectedCRF: (crf: CRFData | null) => void;
  createCRFData: (
    visitId: string,
    subjectId: string,
    formId: string,
    formName: string,
    formData: Record<string, any>,
    baselineData: Record<string, any>,
    submittedBy: string
  ) => Promise<CRFData | null>;
  updateCRFData: (id: string, formData: Record<string, any>, baselineData: Record<string, any>) => Promise<void>;
  submitCRFData: (id: string) => Promise<boolean>;
  verifyCRFData: (id: string) => Promise<boolean>;
  lockCRFData: (id: string, reason?: string) => Promise<boolean>;
  unlockCRFData: (id: string) => Promise<boolean>;
  fetchQueries: (signal?: AbortSignal) => Promise<void>;
  createQuery: (
    crfDataId: string,
    fieldName: string,
    question: string
  ) => Promise<DataQuery | null>;
  respondToQuery: (
    crfDataId: string,
    queryId: string,
    response: string
  ) => Promise<boolean>;
  resolveQuery: (crfDataId: string, queryId: string) => Promise<boolean>;
  closeQuery: (queryId: string) => Promise<boolean>;
  getPendingQueriesCount: () => number;
  getOverdueQueries: () => DataQuery[];
  clearError: () => void;
}

export const useCRFStore = create<CRFState>((set, get) => ({
  crfDataList: [],
  selectedCRF: null,
  queries: [],
  pendingQueriesCount: 0,
  loading: false,
  error: null,

  fetchCRFData: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await crfService.getCRFData(signal);
      if (response.success) {
        set({ crfDataList: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取CRF数据失败',
        loading: false,
      });
    }
  },

  fetchCRFDataById: async (id: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await crfService.getCRFDataById(id, signal);
      if (response.success) {
        set({ selectedCRF: response.data, loading: false });
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '获取CRF数据详情失败',
        loading: false,
      });
    }
    return undefined;
  },

  getCRFById: (id) => {
    return get().crfDataList.find(c => c.id === id);
  },

  getCRFByVisitId: (visitId) => {
    return get().crfDataList.find(c => c.visitId === visitId);
  },

  getCRFBySubjectId: (subjectId) => {
    return get().crfDataList.filter(c => c.subjectId === subjectId);
  },

  setSelectedCRF: (crf) => {
    set({ selectedCRF: crf });
  },

  createCRFData: async (visitId, subjectId, formId, formName, formData, baselineData, submittedBy) => {
    set({ loading: true, error: null });
    try {
      const response = await crfService.createCRFData({
        visitId,
        subjectId,
        formId,
        formName,
        formData,
        baselineData,
        submittedBy,
      });
      if (response.success) {
        set((state) => ({
          crfDataList: [...state.crfDataList, response.data],
          loading: false,
        }));
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '创建CRF数据失败',
        loading: false,
      });
    }
    return null;
  },

  updateCRFData: async (id, formData, baselineData) => {
    const originalCRFList = get().crfDataList;
    
    try {
      const response = await crfService.updateCRFData(id, { formData, baselineData });
      if (response.success) {
        set((state) => ({
          crfDataList: state.crfDataList.map((c) =>
            c.id === id ? response.data : c
          ),
          selectedCRF: state.selectedCRF?.id === id
            ? response.data
            : state.selectedCRF,
        }));
      }
    } catch (error: any) {
      set({
        crfDataList: originalCRFList,
        error: error.message || '更新CRF数据失败',
      });
    }
  },

  submitCRFData: async (id) => {
    try {
      const response = await crfService.submitCRFData(id);
      return response.success;
    } catch (error: any) {
      set({
        error: error.message || '提交CRF数据失败',
      });
    }
    return false;
  },

  verifyCRFData: async (id) => {
    try {
      const response = await crfService.verifyCRFData(id);
      return response.success;
    } catch (error: any) {
      set({
        error: error.message || '验证CRF数据失败',
      });
    }
    return false;
  },

  lockCRFData: async (id, reason) => {
    try {
      const response = await crfService.lockCRFData(id, reason);
      if (response.success) {
        set((state) => ({
          crfDataList: state.crfDataList.map((c) =>
            c.id === id
              ? { ...c, isLocked: true, lockedAt: new Date().toISOString() }
              : c
          ),
          selectedCRF: state.selectedCRF?.id === id
            ? { ...state.selectedCRF, isLocked: true, lockedAt: new Date().toISOString() }
            : state.selectedCRF,
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '锁定CRF数据失败',
      });
    }
    return false;
  },

  unlockCRFData: async (id) => {
    try {
      const response = await crfService.unlockCRFData(id);
      if (response.success) {
        set((state) => ({
          crfDataList: state.crfDataList.map((c) =>
            c.id === id
              ? { ...c, isLocked: false, lockedAt: undefined }
              : c
          ),
          selectedCRF: state.selectedCRF?.id === id
            ? { ...state.selectedCRF, isLocked: false, lockedAt: undefined }
            : state.selectedCRF,
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '解锁CRF数据失败',
      });
    }
    return false;
  },

  fetchQueries: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await crfService.getQueries(signal);
      if (response.success) {
        set({ queries: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取Query列表失败',
        loading: false,
      });
    }
  },

  createQuery: async (crfDataId, fieldName, question) => {
    try {
      const response = await crfService.createQuery({ crfDataId, fieldName, question });
      if (response.success) {
        set((state) => ({
          queries: [...state.queries, response.data],
        }));
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '创建Query失败',
      });
    }
    return null;
  },

  respondToQuery: async (_crfDataId, queryId, response) => {
    try {
      const result = await crfService.respondToQuery(queryId, response);
      if (result.success) {
        set((state) => ({
          queries: state.queries.map((q) =>
            q.id === queryId
              ? { ...q, response, status: 'responded' as const, respondedAt: new Date().toISOString() }
              : q
          ),
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '回复Query失败',
      });
    }
    return false;
  },

  resolveQuery: async (_crfDataId, queryId) => {
    try {
      const response = await crfService.resolveQuery(queryId);
      if (response.success) {
        set((state) => ({
          queries: state.queries.map((q) =>
            q.id === queryId ? { ...q, status: 'resolved' as const } : q
          ),
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '解决Query失败',
      });
    }
    return false;
  },

  closeQuery: async (queryId) => {
    try {
      const response = await crfService.closeQuery(queryId);
      if (response.success) {
        set((state) => ({
          queries: state.queries.map((q) =>
            q.id === queryId ? { ...q, status: 'closed' as const } : q
          ),
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '关闭Query失败',
      });
    }
    return false;
  },

  getPendingQueriesCount: () => {
    return get().queries.filter(q => q.status === 'open').length;
  },

  getOverdueQueries: () => {
    const now = new Date();
    const overdue: DataQuery[] = [];
    
    get().queries.forEach(q => {
      if (q.status === 'open' && new Date(q.deadline) < now) {
        overdue.push(q);
      }
    });
    
    return overdue;
  },

  clearError: () => {
    set({ error: null });
  },
}));
