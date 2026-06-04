import { create } from 'zustand';
import type { Project, RecruitmentPlan, Criterion } from '../types';
import { mockProjects } from '../mock/data';

interface ProjectState {
  projects: Project[];
  selectedProject: Project | null;
  loading: boolean;
  fetchProjects: () => void;
  fetchProjectById: (id: string) => Project | undefined;
  setSelectedProject: (project: Project | null) => void;
  createProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Project;
  updateProject: (id: string, updates: Partial<Project>) => void;
  generateRecruitmentPlan: (projectId: string) => RecruitmentPlan;
  addInclusionCriterion: (projectId: string, criterion: Omit<Criterion, 'id'>) => void;
  addExclusionCriterion: (projectId: string, criterion: Omit<Criterion, 'id'>) => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  selectedProject: null,
  loading: false,

  fetchProjects: () => {
    set({ projects: mockProjects, loading: false });
  },

  fetchProjectById: (id: string) => {
    return get().projects.find(p => p.id === id);
  },

  setSelectedProject: (project) => {
    set({ selectedProject: project });
  },

  createProject: (projectData) => {
    const newProject: Project = {
      ...projectData,
      id: `p${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      projects: [...state.projects, newProject],
    }));
    return newProject;
  },

  updateProject: (id, updates) => {
    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
      ),
    }));
  },

  generateRecruitmentPlan: (projectId) => {
    const project = get().projects.find(p => p.id === projectId);
    if (!project) throw new Error('Project not found');

    const plan: RecruitmentPlan = {
      id: `rp${Date.now()}`,
      projectId,
      generatedAt: new Date().toISOString(),
      channels: ['医院门诊', '专科协作网络', '患者社群', '新媒体平台'],
      estimatedTimeline: `预计${Math.ceil(project.targetEnrollment / 20)}个月完成招募`,
      budget: project.targetEnrollment * 2500,
      strategies: [
        '各中心设立专职招募专员',
        '与相关专科医院建立转诊合作',
        '建立患者数据库精准推送',
        '开展线上线下患者教育活动',
        '优化入排标准减少筛查失败率',
      ],
    };

    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === projectId
          ? { ...p, recruitmentPlan: plan, updatedAt: new Date().toISOString() }
          : p
      ),
    }));

    return plan;
  },

  addInclusionCriterion: (projectId, criterion) => {
    const newCriterion: Criterion = {
      ...criterion,
      id: `ic${Date.now()}`,
    };
    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              inclusionCriteria: [...p.inclusionCriteria, newCriterion],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  },

  addExclusionCriterion: (projectId, criterion) => {
    const newCriterion: Criterion = {
      ...criterion,
      id: `ec${Date.now()}`,
    };
    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              exclusionCriteria: [...p.exclusionCriteria, newCriterion],
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  },
}));
