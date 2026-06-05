import { create } from 'zustand';
import type { AdverseEvent, EthicsReview } from '../types';
import { aeService } from '../services/ae.service';

interface AEState {
  adverseEvents: AdverseEvent[];
  selectedAE: AdverseEvent | null;
  ethicsReviews: EthicsReview[];
  seriousAECount: number;
  loading: boolean;
  error: string | null;
  fetchAdverseEvents: (signal?: AbortSignal) => Promise<void>;
  fetchAdverseEventById: (id: string, signal?: AbortSignal) => Promise<AdverseEvent | undefined>;
  getAEById: (id: string) => AdverseEvent | undefined;
  getAEBySubjectId: (subjectId: string) => AdverseEvent[];
  getAEByProjectId: (projectId: string) => AdverseEvent[];
  setSelectedAE: (ae: AdverseEvent | null) => void;
  reportAE: (
    subjectId: string,
    projectId: string,
    name: string,
    description: string,
    severity: 'mild' | 'moderate' | 'severe',
    startDate: string,
    endDate: string | undefined,
    isSerious: boolean,
    isRelated: boolean,
    actionTaken: string,
    outcome: string,
    reportedBy?: string
  ) => Promise<AdverseEvent | null>;
  updateAE: (id: string, updates: Partial<AdverseEvent>) => Promise<void>;
  updateAdverseEvent: (id: string, updates: Partial<AdverseEvent>) => Promise<void>;
  updateAEStatus: (id: string, status: string) => Promise<boolean>;
  resolveAE: (id: string, endDate: string, outcome: string) => Promise<void>;
  lockRelatedData: (aeId: string) => Promise<boolean>;
  unlockRelatedData: (aeId: string) => Promise<boolean>;
  fetchEthicsReviews: (signal?: AbortSignal) => Promise<void>;
  submitEthicsReview: (
    aeId: string,
    reviewer: string,
    comments: string,
    decision: 'approve' | 'request-more-info' | 'reject'
  ) => Promise<EthicsReview | null>;
  requestUnlock: (aeId: string, reason: string) => Promise<boolean>;
  getSeriousAECount: () => number;
  getAEDistributionBySeverity: () => { mild: number; moderate: number; severe: number };
  clearError: () => void;
}

export const useAEStore = create<AEState>((set, get) => ({
  adverseEvents: [],
  selectedAE: null,
  ethicsReviews: [],
  seriousAECount: 0,
  loading: false,
  error: null,

  fetchAdverseEvents: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await aeService.getAdverseEvents(signal);
      if (response.success) {
        set({ adverseEvents: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取不良事件列表失败',
        loading: false,
      });
    }
  },

  fetchAdverseEventById: async (id: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await aeService.getAdverseEventById(id, signal);
      if (response.success) {
        set({ selectedAE: response.data, loading: false });
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '获取不良事件详情失败',
        loading: false,
      });
    }
    return undefined;
  },

  getAEById: (id) => {
    return get().adverseEvents.find(ae => ae.id === id);
  },

  getAEBySubjectId: (subjectId) => {
    return get().adverseEvents.filter(ae => ae.subjectId === subjectId);
  },

  getAEByProjectId: (projectId) => {
    return get().adverseEvents.filter(ae => ae.projectId === projectId);
  },

  setSelectedAE: (ae) => {
    set({ selectedAE: ae });
  },

  reportAE: async (
    subjectId,
    projectId,
    name,
    description,
    severity,
    startDate,
    endDate,
    isSerious,
    isRelated,
    actionTaken,
    outcome,
    reportedBy
  ) => {
    set({ loading: true, error: null });
    try {
      const response = await aeService.reportAE({
        subjectId,
        projectId,
        name,
        description,
        severity,
        startDate,
        endDate,
        isSerious,
        isRelated,
        actionTaken,
        outcome,
        reportedBy,
      });
      if (response.success) {
        set((state) => ({
          adverseEvents: [...state.adverseEvents, response.data],
          loading: false,
        }));

        if (isSerious) {
          await get().lockRelatedData(response.data.id);
        }

        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '上报不良事件失败',
        loading: false,
      });
    }
    return null;
  },

  updateAE: async (id, updates) => {
    return get().updateAdverseEvent(id, updates);
  },

  updateAdverseEvent: async (id, updates) => {
    const originalAEList = get().adverseEvents;
    
    set((state) => ({
      adverseEvents: state.adverseEvents.map((ae) =>
        ae.id === id ? { ...ae, ...updates } : ae
      ),
      selectedAE: state.selectedAE?.id === id
        ? { ...state.selectedAE, ...updates }
        : state.selectedAE,
    }));

    try {
      const response = await aeService.updateAdverseEvent(id, updates);
      if (response.success) {
        set((state) => ({
          adverseEvents: state.adverseEvents.map((ae) =>
            ae.id === id ? response.data : ae
          ),
          selectedAE: state.selectedAE?.id === id
            ? response.data
            : state.selectedAE,
        }));
      }
    } catch (error: any) {
      set({
        adverseEvents: originalAEList,
        selectedAE: originalAEList.find(ae => ae.id === id) || null,
        error: error.message || '更新不良事件失败',
      });
    }
  },

  updateAEStatus: async (id, status) => {
    try {
      const response = await aeService.updateAEStatus(id, status);
      if (response.success) {
        set((state) => ({
          adverseEvents: state.adverseEvents.map((ae) =>
            ae.id === id ? response.data : ae
          ),
          selectedAE: state.selectedAE?.id === id
            ? response.data
            : state.selectedAE,
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '更新不良事件状态失败',
      });
    }
    return false;
  },

  resolveAE: async (id, endDate, outcome) => {
    set((state) => ({
      adverseEvents: state.adverseEvents.map((ae) =>
        ae.id === id
          ? { ...ae, endDate, outcome, status: 'resolved' as const }
          : ae
      ),
      selectedAE: state.selectedAE?.id === id
        ? { ...state.selectedAE, endDate, outcome, status: 'resolved' as const }
        : state.selectedAE,
    }));
  },

  lockRelatedData: async (aeId) => {
    try {
      const response = await aeService.lockRelatedData(aeId);
      if (response.success) {
        set((state) => ({
          adverseEvents: state.adverseEvents.map((a) =>
            a.id === aeId
              ? { ...a, isDataLocked: true, lockedAt: new Date().toISOString(), status: 'reviewing' as const }
              : a
          ),
          selectedAE: state.selectedAE?.id === aeId
            ? { ...state.selectedAE, isDataLocked: true, lockedAt: new Date().toISOString(), status: 'reviewing' as const }
            : state.selectedAE,
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '锁定相关数据失败',
      });
    }
    return false;
  },

  unlockRelatedData: async (aeId) => {
    try {
      const response = await aeService.unlockRelatedData(aeId);
      if (response.success) {
        set((state) => ({
          adverseEvents: state.adverseEvents.map((a) =>
            a.id === aeId
              ? { ...a, isDataLocked: false, unlockedAt: new Date().toISOString(), status: 'approved' as const }
              : a
          ),
          selectedAE: state.selectedAE?.id === aeId
            ? { ...state.selectedAE, isDataLocked: false, unlockedAt: new Date().toISOString(), status: 'approved' as const }
            : state.selectedAE,
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '解锁相关数据失败',
      });
    }
    return false;
  },

  fetchEthicsReviews: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await aeService.getEthicsReviews(signal);
      if (response.success) {
        set({ ethicsReviews: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取伦理审查列表失败',
        loading: false,
      });
    }
  },

  submitEthicsReview: async (aeId, reviewer, comments, decision) => {
    try {
      const response = await aeService.submitEthicsReview({
        adverseEventId: aeId,
        reviewer,
        comments,
        decision,
      });
      if (response.success) {
        set((state) => ({
          adverseEvents: state.adverseEvents.map((ae) =>
            ae.id === aeId
              ? { ...ae, ethicsReview: response.data }
              : ae
          ),
          selectedAE: state.selectedAE?.id === aeId
            ? { ...state.selectedAE, ethicsReview: response.data }
            : state.selectedAE,
          ethicsReviews: [...state.ethicsReviews, response.data],
        }));

        if (decision === 'approve') {
          await get().unlockRelatedData(aeId);
        }

        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '提交伦理审查失败',
      });
    }
    return null;
  },

  requestUnlock: async (aeId, reason) => {
    try {
      const response = await aeService.requestUnlock(aeId, reason);
      return response.success;
    } catch (error: any) {
      set({
        error: error.message || '申请解锁失败',
      });
    }
    return false;
  },

  getSeriousAECount: () => {
    return get().adverseEvents.filter(ae => ae.severity === 'severe').length;
  },

  getAEDistributionBySeverity: () => {
    const distribution = { mild: 0, moderate: 0, severe: 0 };
    get().adverseEvents.forEach(ae => {
      distribution[ae.severity]++;
    });
    return distribution;
  },

  clearError: () => {
    set({ error: null });
  },
}));
