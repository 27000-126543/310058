import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK } from '../config/api';
import type { Project, RecruitmentPlan } from '../types';
import { mockProjects } from '../mock/data';

export interface ProjectStats {
  totalSubjects: number;
  enrolledSubjects: number;
  completedVisits: number;
  pendingQueries: number;
  adverseEvents: number;
  seriousAEs: number;
  budgetUsed: number;
  budgetRemaining: number;
}

class ProjectService {
  async getProjects(signal?: AbortSignal): Promise<ApiResponse<Project[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: mockProjects,
            message: '获取项目列表成功',
          });
        }, 300);
      });
    }
    return http.get<Project[]>(API_ENDPOINTS.projects.base, { signal });
  }

  async getProjectById(id: string, signal?: AbortSignal): Promise<ApiResponse<Project>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const project = mockProjects.find(p => p.id === id);
          if (project) {
            resolve({
              success: true,
              data: project,
              message: '获取项目详情成功',
            });
          } else {
            reject({
              success: false,
              message: '项目不存在',
              errorCode: 'PROJECT_NOT_FOUND',
            });
          }
        }, 200);
      });
    }
    return http.get<Project>(API_ENDPOINTS.projects.getById(id), { signal });
  }

  async createProject(data: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApiResponse<Project>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const newProject: Project = {
            ...data,
            id: `p${Date.now()}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          resolve({
            success: true,
            data: newProject,
            message: '创建项目成功',
          });
        }, 500);
      });
    }
    return http.post<Project>(API_ENDPOINTS.projects.base, data);
  }

  async updateProject(id: string, data: Partial<Project>): Promise<ApiResponse<Project>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const project = mockProjects.find(p => p.id === id);
          if (project) {
            resolve({
              success: true,
              data: { ...project, ...data, updatedAt: new Date().toISOString() },
              message: '更新项目成功',
            });
          } else {
            reject({
              success: false,
              message: '项目不存在',
              errorCode: 'PROJECT_NOT_FOUND',
            });
          }
        }, 300);
      });
    }
    return http.put<Project>(API_ENDPOINTS.projects.getById(id), data);
  }

  async deleteProject(id: string): Promise<ApiResponse<null>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: null,
            message: '删除项目成功',
          });
        }, 300);
      });
    }
    return http.delete<null>(API_ENDPOINTS.projects.getById(id));
  }

  async generateRecruitmentPlan(projectId: string): Promise<ApiResponse<RecruitmentPlan>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const plan: RecruitmentPlan = {
            id: `rp${Date.now()}`,
            projectId,
            generatedAt: new Date().toISOString(),
            channels: ['医院门诊', '专科协作网络', '患者社群', '新媒体平台'],
            estimatedTimeline: '预计12个月完成招募',
            budget: 500000,
            strategies: [
              '各中心设立专职招募专员',
              '与相关专科医院建立转诊合作',
              '建立患者数据库精准推送',
              '开展线上线下患者教育活动',
            ],
          };
          resolve({
            success: true,
            data: plan,
            message: '生成招募计划成功',
          });
        }, 800);
      });
    }
    return http.post<RecruitmentPlan>(API_ENDPOINTS.projects.generateRecruitmentPlan(projectId));
  }

  async getProjectStats(projectId: string, signal?: AbortSignal): Promise<ApiResponse<ProjectStats>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {
              totalSubjects: 200,
              enrolledSubjects: 156,
              completedVisits: 892,
              pendingQueries: 12,
              adverseEvents: 18,
              seriousAEs: 1,
              budgetUsed: 3250000,
              budgetRemaining: 1750000,
            },
            message: '获取项目统计成功',
          });
        }, 300);
      });
    }
    return http.get<ProjectStats>(API_ENDPOINTS.projects.getStats(projectId), { signal });
  }
}

export const projectService = new ProjectService();
