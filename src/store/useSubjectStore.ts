import { create } from 'zustand';
import type {
  Subject,
  InformedConsent,
  Randomization,
  Visit,
  BaselineData,
} from '../types';
import { mockSubjects, mockPatientPool } from '../mock/data';

interface SubjectState {
  subjects: Subject[];
  selectedSubject: Subject | null;
  patientPool: typeof mockPatientPool;
  loading: boolean;
  fetchSubjects: () => void;
  fetchSubjectById: (id: string) => Subject | undefined;
  setSelectedSubject: (subject: Subject | null) => void;
  getRecommendedSubjects: (projectId: string) => typeof mockPatientPool;
  addSubject: (subject: Omit<Subject, 'id' | 'createdAt'>) => Subject;
  updateSubject: (id: string, updates: Partial<Subject>) => void;
  signInformedConsent: (
    subjectId: string,
    consent: Omit<InformedConsent, 'id' | 'subjectId'>
  ) => void;
  enrollSubject: (subjectId: string, siteId: string) => Randomization;
  addVisit: (subjectId: string, visit: Omit<Visit, 'id' | 'subjectId'>) => void;
  updateVisit: (subjectId: string, visitId: string, updates: Partial<Visit>) => void;
  updateBaselineData: (subjectId: string, data: Partial<BaselineData>) => void;
}

export const useSubjectStore = create<SubjectState>((set, get) => ({
  subjects: [],
  selectedSubject: null,
  patientPool: mockPatientPool,
  loading: false,

  fetchSubjects: () => {
    set({ subjects: mockSubjects, loading: false });
  },

  fetchSubjectById: (id) => {
    return get().subjects.find(s => s.id === id);
  },

  setSelectedSubject: (subject) => {
    set({ selectedSubject: subject });
  },

  getRecommendedSubjects: (projectId) => {
    const projectStore = useProjectStore.getState();
    const project = projectStore.projects.find(p => p.id === projectId);
    if (!project) return [];

    return mockPatientPool
      .map(patient => {
        let score = 0;
        const age = patient.age;
        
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

        if (patient.matchScore) {
          score = patient.matchScore;
        }

        return { ...patient, matchScore: score };
      })
      .sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0))
      .filter(p => (p.matchScore || 0) >= 60);
  },

  addSubject: (subjectData) => {
    const newSubject: Subject = {
      ...subjectData,
      id: `sub${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    set((state) => ({
      subjects: [...state.subjects, newSubject],
    }));
    return newSubject;
  },

  updateSubject: (id, updates) => {
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === id ? { ...s, ...updates } : s
      ),
    }));
  },

  signInformedConsent: (subjectId, consentData) => {
    const consent: InformedConsent = {
      ...consentData,
      id: `ic${Date.now()}`,
      subjectId,
    };
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === subjectId ? { ...s, informedConsent: consent } : s
      ),
    }));
  },

  enrollSubject: (subjectId, siteId) => {
    const randomization: Randomization = {
      id: `r${Date.now()}`,
      subjectId,
      randomNumber: `RND-${Date.now().toString().slice(-6)}`,
      group: Math.random() > 0.5 ? 'experimental' : 'control',
      assignedAt: new Date().toISOString(),
    };

    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === subjectId
          ? {
              ...s,
              status: 'enrolled',
              enrollmentDate: new Date().toISOString().split('T')[0],
              siteId,
              randomization,
            }
          : s
      ),
    }));

    return randomization;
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
    }));
  },

  updateBaselineData: (subjectId, data) => {
    set((state) => ({
      subjects: state.subjects.map((s) =>
        s.id === subjectId
          ? { ...s, baselineData: { ...s.baselineData, ...data } }
          : s
      ),
    }));
  },
}));

import { useProjectStore } from './useProjectStore';
