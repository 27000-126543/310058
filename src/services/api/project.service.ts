import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  PaginatedResponse,
  ProjectFilters,
  CreateProjectRequest,
  UpdateProjectRequest,
  Project,
  RecruitmentPlan,
  ProjectStats,
} from './types';
import { mockProjects } from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class ProjectService {
  private static instance: ProjectService;

  private constructor() {}

  public static getInstance(): ProjectService {
    if (!ProjectService.instance) {
      ProjectService.instance = new ProjectService();
    }
    return ProjectService.instance;
  }

  async getProjects(filters?: ProjectFilters): Promise<PaginatedResponse<Project>> {
    if (USE_MOCK) {
      return this.mockGetProjects(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<Project>>>(
      API_ENDPOINTS.projects.list,
      { params: filters }
    );
    return response.data;
  }

  private async mockGetProjects(filters?: ProjectFilters): Promise<PaginatedResponse<Project>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    
    return {
      items: mockProjects.slice((page - 1) * pageSize, page * pageSize),
      total: mockProjects.length,
      page,
      pageSize,
      totalPages: Math.ceil(mockProjects.length / pageSize),
      hasNext: page < Math.ceil(mockProjects.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getProjectById(id: string): Promise<Project> {
    if (USE_MOCK) {
      return this.mockGetProjectById(id);
    }

    const response = await apiClient.get<ApiResponse<Project>>(API_ENDPOINTS.projects.detail(id));
    return response.data;
  }

  private async mockGetProjectById(id: string): Promise<Project> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const project = mockProjects.find((p: Project) => p.id === id);
    if (!project) {
      throw new Error('Project not found');
    }
    return project;
  }

  async createProject(data: CreateProjectRequest): Promise<Project> {
    if (USE_MOCK) {
      return this.mockCreateProject(data);
    }

    const response = await apiClient.post<ApiResponse<Project>>(API_ENDPOINTS.projects.create, data);
    return response.data;
  }

  private async mockCreateProject(data: CreateProjectRequest): Promise<Project> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const newProject: Project = {
      ...data,
      id: Date.now().toString(),
      currentEnrollment: 0,
      sites: [],
      inclusionCriteria: [],
      exclusionCriteria: [],
      budget: { total: 0, used: 0, items: [] },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as Project;
    return newProject;
  }

  async updateProject(id: string, data: UpdateProjectRequest): Promise<Project> {
    if (USE_MOCK) {
      return this.mockUpdateProject(id, data);
    }

    const response = await apiClient.put<ApiResponse<Project>>(
      API_ENDPOINTS.projects.update(id),
      data
    );
    return response.data;
  }

  private async mockUpdateProject(id: string, data: UpdateProjectRequest): Promise<Project> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const project = mockProjects.find((p: Project) => p.id === id);
    if (!project) {
      throw new Error('Project not found');
    }
    return { ...project, ...data, updatedAt: new Date().toISOString() } as Project;
  }

  async deleteProject(id: string): Promise<void> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await apiClient.delete<ApiResponse<void>>(API_ENDPOINTS.projects.delete(id));
  }

  async generateRecruitmentPlan(projectId: string): Promise<RecruitmentPlan> {
    if (USE_MOCK) {
      return this.mockGenerateRecruitmentPlan(projectId);
    }

    const response = await apiClient.post<ApiResponse<RecruitmentPlan>>(
      API_ENDPOINTS.projects.recruitmentPlan(projectId)
    );
    return response.data;
  }

  private async mockGenerateRecruitmentPlan(projectId: string): Promise<RecruitmentPlan> {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return {
      id: Date.now().toString(),
      projectId,
      generatedAt: new Date().toISOString(),
      channels: ['医院合作', '线上广告', '社交媒体', '患者组织'],
      estimatedTimeline: '6-8个月',
      budget: 500000,
      strategies: [
        '与合作医院建立患者推荐机制',
        '通过社交媒体定向推送招募信息',
        '与患者协会合作推广',
        '优化入组标准提高筛选通过率',
      ],
    };
  }

  async getProjectStats(projectId: string): Promise<ProjectStats> {
    if (USE_MOCK) {
      return this.mockGetProjectStats(projectId);
    }

    const response = await apiClient.get<ApiResponse<ProjectStats>>(
      API_ENDPOINTS.projects.stats(projectId)
    );
    return response.data;
  }

  private async mockGetProjectStats(projectId: string): Promise<ProjectStats> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      totalSubjects: 150,
      enrolledSubjects: 85,
      completedVisits: 342,
      pendingQueries: 12,
      activeAEs: 5,
      budgetUsed: 320000,
      budgetTotal: 500000,
      dataCompletionRate: 89.5,
    };
  }
}

export const projectService = ProjectService.getInstance();
export default projectService;
