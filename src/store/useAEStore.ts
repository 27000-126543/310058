import { create } from 'zustand';
import type { AdverseEvent, EthicsReview } from '../types';
import { mockAdverseEvents } from '../mock/data';

interface AEState {
  adverseEvents: AdverseEvent[];
  selectedAE: AdverseEvent | null;
  loading: boolean;
  fetchAdverseEvents: () => void;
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
    isSerious: boolean,
    isRelated: boolean,
    actionTaken: string,
    outcome: string,
    reportedBy: string
  ) => AdverseEvent;
  updateAE: (id: string, updates: Partial<AdverseEvent>) => void;
  resolveAE: (id: string, endDate: string, outcome: string) => void;
  lockRelatedData: (aeId: string) => void;
  unlockRelatedData: (aeId: string) => void;
  submitEthicsReview: (
    aeId: string,
    reviewer: string,
    comments: string,
    decision: 'approve' | 'request-more-info' | 'reject'
  ) => void;
  getSeriousAECount: () => number;
  getAEDistributionBySeverity: () => { mild: number; moderate: number; severe: number };
}

export const useAEStore = create<AEState>((set, get) => ({
  adverseEvents: [],
  selectedAE: null,
  loading: false,

  fetchAdverseEvents: () => {
    set({ adverseEvents: mockAdverseEvents, loading: false });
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

  reportAE: (
    subjectId,
    projectId,
    name,
    description,
    severity,
    startDate,
    isSerious,
    isRelated,
    actionTaken,
    outcome,
    reportedBy
  ) => {
    const newAE: AdverseEvent = {
      id: `ae${Date.now()}`,
      subjectId,
      projectId,
      name,
      description,
      severity,
      startDate,
      isSerious,
      isRelated,
      actionTaken,
      outcome,
      status: isSerious ? 'reviewing' : 'reported',
      isDataLocked: isSerious,
      lockedAt: isSerious ? new Date().toISOString() : undefined,
      reportedAt: new Date().toISOString(),
      reportedBy,
    };

    set((state) => ({
      adverseEvents: [...state.adverseEvents, newAE],
    }));

    if (isSerious) {
      get().lockRelatedData(newAE.id);
      console.log(`严重不良事件已上报伦理委员会：${name}`);
    }

    return newAE;
  },

  updateAE: (id, updates) => {
    set((state) => ({
      adverseEvents: state.adverseEvents.map((ae) =>
        ae.id === id ? { ...ae, ...updates } : ae
      ),
    }));
  },

  resolveAE: (id, endDate, outcome) => {
    set((state) => ({
      adverseEvents: state.adverseEvents.map((ae) =>
        ae.id === id
          ? { ...ae, endDate, outcome, status: 'resolved' as const }
          : ae
      ),
    }));
  },

  lockRelatedData: (aeId) => {
    const ae = get().adverseEvents.find(ae => ae.id === aeId);
    if (!ae) return;

    set((state) => ({
      adverseEvents: state.adverseEvents.map((a) =>
        a.id === aeId
          ? { ...a, isDataLocked: true, lockedAt: new Date().toISOString(), status: 'reviewing' as const }
          : a
      ),
    }));

    console.log(`已锁定受试者 ${ae.subjectId} 的相关数据，等待伦理审查`);
  },

  unlockRelatedData: (aeId) => {
    const ae = get().adverseEvents.find(ae => ae.id === aeId);
    if (!ae) return;

    set((state) => ({
      adverseEvents: state.adverseEvents.map((a) =>
        a.id === aeId
          ? { ...a, isDataLocked: false, unlockedAt: new Date().toISOString(), status: 'approved' as const }
          : a
      ),
    }));

    console.log(`已解锁受试者 ${ae.subjectId} 的相关数据`);
  },

  submitEthicsReview: (aeId, reviewer, comments, decision) => {
    const ethicsReview: EthicsReview = {
      id: `er${Date.now()}`,
      adverseEventId: aeId,
      reviewer,
      comments,
      decision,
      reviewedAt: new Date().toISOString(),
    };

    set((state) => ({
      adverseEvents: state.adverseEvents.map((ae) =>
        ae.id === aeId
          ? { ...ae, ethicsReview }
          : ae
      ),
    }));

    if (decision === 'approve') {
      get().unlockRelatedData(aeId);
    }
  },

  getSeriousAECount: () => {
    return get().adverseEvents.filter(ae => ae.isSerious).length;
  },

  getAEDistributionBySeverity: () => {
    const distribution = { mild: 0, moderate: 0, severe: 0 };
    get().adverseEvents.forEach(ae => {
      distribution[ae.severity]++;
    });
    return distribution;
  },
}));
