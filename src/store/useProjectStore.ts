import { create } from 'zustand';
import type { Project, RecruitmentPlan, Criterion } from '../types';
import { projectService, ProjectStats } from '../services/project.service';

interface ProjectState {
  projects: Project[];
  selectedProject: Project | null;
  projectStats: ProjectStats | null;
  loading: boolean;
  error: string | null;
  fetchProjects: (signal?: AbortSignal) => Promise<void>;
  fetchProjectById: (id: string, signal?: AbortSignal) => Promise<Project | undefined>;
  setSelectedProject: (project: Project | null) => void;
  createProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Project | null>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<boolean>;
  generateRecruitmentPlan: (projectId: string) => Promise<RecruitmentPlan | null>;
  getProjectStats: (projectId: string, signal?: AbortSignal) => Promise<void>;
  addInclusionCriterion: (projectId: string, criterion: Omit<Criterion, 'id'>) => void;
  addExclusionCriterion: (projectId: string, criterion: Omit<Criterion, 'id'>) => void;
  clearError: () => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  selectedProject: null,
  projectStats: null,
  loading: false,
  error: null,

  fetchProjects: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await projectService.getProjects(signal);
      if (response.success) {
        set({ projects: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取项目列表失败',
        loading: false,
      });
    }
  },

  fetchProjectById: async (id: string, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await projectService.getProjectById(id, signal);
      if (response.success) {
        set({ selectedProject: response.data, loading: false });
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '获取项目详情失败',
        loading: false,
      });
    }
    return undefined;
  },

  setSelectedProject: (project) => {
    set({ selectedProject: project });
  },

  createProject: async (projectData) => {
    set({ loading: true, error: null });
    try {
      const response = await projectService.createProject(projectData);
      if (response.success) {
        set((state) => ({
          projects: [...state.projects, response.data],
          loading: false,
        }));
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '创建项目失败',
        loading: false,
      });
    }
    return null;
  },

  updateProject: async (id, updates) => {
    const originalProjects = get().projects;
    const optimisticUpdate = originalProjects.map((p) =>
      p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
    );
    
    set((state) => ({
      projects: optimisticUpdate,
      selectedProject: state.selectedProject?.id === id
        ? { ...state.selectedProject, ...updates, updatedAt: new Date().toISOString() }
        : state.selectedProject,
    }));

    try {
      const response = await projectService.updateProject(id, updates);
      if (response.success) {
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === id ? response.data : p
          ),
          selectedProject: state.selectedProject?.id === id
            ? response.data
            : state.selectedProject,
        }));
      }
    } catch (error: any) {
      set({
        projects: originalProjects,
        selectedProject: originalProjects.find(p => p.id === id) || null,
        error: error.message || '更新项目失败',
      });
    }
  },

  deleteProject: async (id) => {
    const originalProjects = get().projects;
    set((state) => ({
      projects: state.projects.filter(p => p.id !== id),
      selectedProject: state.selectedProject?.id === id ? null : state.selectedProject,
    }));

    try {
      const response = await projectService.deleteProject(id);
      return response.success;
    } catch (error: any) {
      set({
        projects: originalProjects,
        error: error.message || '删除项目失败',
      });
      return false;
    }
  },

  generateRecruitmentPlan: async (projectId) => {
    set({ loading: true, error: null });
    try {
      const response = await projectService.generateRecruitmentPlan(projectId);
      if (response.success) {
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId
              ? { ...p, recruitmentPlan: response.data, updatedAt: new Date().toISOString() }
              : p
          ),
          selectedProject: state.selectedProject?.id === projectId
            ? { ...state.selectedProject, recruitmentPlan: response.data, updatedAt: new Date().toISOString() }
            : state.selectedProject,
          loading: false,
        }));
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '生成招募计划失败',
        loading: false,
      });
    }
    return null;
  },

  getProjectStats: async (projectId, signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await projectService.getProjectStats(projectId, signal);
      if (response.success) {
        set({ projectStats: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取项目统计失败',
        loading: false,
      });
    }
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
      selectedProject: state.selectedProject?.id === projectId
        ? {
            ...state.selectedProject,
            inclusionCriteria: [...state.selectedProject.inclusionCriteria, newCriterion],
            updatedAt: new Date().toISOString(),
          }
        : state.selectedProject,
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
      selectedProject: state.selectedProject?.id === projectId
        ? {
            ...state.selectedProject,
            exclusionCriteria: [...state.selectedProject.exclusionCriteria, newCriterion],
            updatedAt: new Date().toISOString(),
          }
        : state.selectedProject,
    }));
  },

  clearError: () => {
    set({ error: null });
  },
}));
