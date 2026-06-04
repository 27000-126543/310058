import { create } from 'zustand';
import type { CRFData, DataQuery } from '../types';
import { mockCRFData } from '../mock/data';
import { calculateBaselineDiff } from '../services/calculationService';

interface CRFState {
  crfDataList: CRFData[];
  selectedCRF: CRFData | null;
  loading: boolean;
  fetchCRFData: () => void;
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
  ) => CRFData;
  updateCRFData: (id: string, formData: Record<string, any>, baselineData: Record<string, any>) => void;
  addQuery: (
    crfDataId: string,
    fieldName: string,
    question: string
  ) => DataQuery;
  respondToQuery: (
    crfDataId: string,
    queryId: string,
    response: string
  ) => void;
  resolveQuery: (crfDataId: string, queryId: string) => void;
  lockCRFData: (id: string) => void;
  unlockCRFData: (id: string) => void;
  getPendingQueriesCount: () => number;
  getOverdueQueries: () => DataQuery[];
}

export const useCRFStore = create<CRFState>((set, get) => ({
  crfDataList: [],
  selectedCRF: null,
  loading: false,

  fetchCRFData: () => {
    set({ crfDataList: mockCRFData, loading: false });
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

  createCRFData: (visitId, subjectId, formId, formName, formData, baselineData, submittedBy) => {
    const baselineDiff = calculateBaselineDiff(formData, baselineData);
    
    const queries: DataQuery[] = [];
    Object.entries(baselineDiff).forEach(([field, diff]) => {
      if (diff.isAbnormal) {
        queries.push({
          id: `q${Date.now()}-${field}`,
          crfDataId: '',
          fieldName: field,
          question: `${field}较基线${diff.percentChange > 0 ? '升高' : '降低'}${Math.abs(diff.percentChange).toFixed(2)}%，请确认数值并解释原因`,
          status: 'open',
          createdAt: new Date().toISOString(),
          deadline: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        });
      }
    });

    const newCRFData: CRFData = {
      id: `crf${Date.now()}`,
      visitId,
      subjectId,
      formId,
      formName,
      formData,
      baselineDiff,
      queries: queries.map(q => ({ ...q, crfDataId: `crf${Date.now()}` })),
      submittedAt: new Date().toISOString(),
      submittedBy,
      isLocked: false,
    };

    set((state) => ({
      crfDataList: [...state.crfDataList, newCRFData],
    }));

    return newCRFData;
  },

  updateCRFData: (id, formData, baselineData) => {
    const baselineDiff = calculateBaselineDiff(formData, baselineData);
    
    set((state) => ({
      crfDataList: state.crfDataList.map((c) =>
        c.id === id ? { ...c, formData, baselineDiff } : c
      ),
    }));
  },

  addQuery: (crfDataId, fieldName, question) => {
    const newQuery: DataQuery = {
      id: `q${Date.now()}`,
      crfDataId,
      fieldName,
      question,
      status: 'open',
      createdAt: new Date().toISOString(),
      deadline: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    };

    set((state) => ({
      crfDataList: state.crfDataList.map((c) =>
        c.id === crfDataId
          ? { ...c, queries: [...c.queries, newQuery] }
          : c
      ),
    }));

    return newQuery;
  },

  respondToQuery: (crfDataId, queryId, response) => {
    set((state) => ({
      crfDataList: state.crfDataList.map((c) =>
        c.id === crfDataId
          ? {
              ...c,
              queries: c.queries.map((q) =>
                q.id === queryId
                  ? {
                      ...q,
                      response,
                      status: 'responded',
                      respondedAt: new Date().toISOString(),
                    }
                  : q
              ),
            }
          : c
      ),
    }));
  },

  resolveQuery: (crfDataId, queryId) => {
    set((state) => ({
      crfDataList: state.crfDataList.map((c) =>
        c.id === crfDataId
          ? {
              ...c,
              queries: c.queries.map((q) =>
                q.id === queryId ? { ...q, status: 'resolved' } : q
              ),
            }
          : c
      ),
    }));
  },

  lockCRFData: (id) => {
    set((state) => ({
      crfDataList: state.crfDataList.map((c) =>
        c.id === id
          ? { ...c, isLocked: true, lockedAt: new Date().toISOString() }
          : c
      ),
    }));
  },

  unlockCRFData: (id) => {
    set((state) => ({
      crfDataList: state.crfDataList.map((c) =>
        c.id === id
          ? { ...c, isLocked: false, lockedAt: undefined }
          : c
      ),
    }));
  },

  getPendingQueriesCount: () => {
    return get().crfDataList.reduce((count, crf) => {
      return count + crf.queries.filter(q => q.status === 'open').length;
    }, 0);
  },

  getOverdueQueries: () => {
    const now = new Date();
    const overdue: DataQuery[] = [];
    
    get().crfDataList.forEach(crf => {
      crf.queries.forEach(q => {
        if (q.status === 'open' && new Date(q.deadline) < now) {
          overdue.push(q);
        }
      });
    });
    
    return overdue;
  },
}));
