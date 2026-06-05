import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  PaginatedResponse,
  UserFilters,
  SystemLogFilters,
  CreateUserRequest,
  UpdateUserRequest,
  SystemSettings,
  SystemLog,
  User,
} from './types';
import { mockUsers } from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class UserService {
  private static instance: UserService;

  private constructor() {}

  public static getInstance(): UserService {
    if (!UserService.instance) {
      UserService.instance = new UserService();
    }
    return UserService.instance;
  }

  async getUsers(filters?: UserFilters, signal?: AbortSignal): Promise<PaginatedResponse<User>> {
    if (USE_MOCK) {
      return this.mockGetUsers(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<User>>>(
      API_ENDPOINTS.users.list,
      { params: filters, signal }
    );
    return response.data;
  }

  private async mockGetUsers(filters?: UserFilters): Promise<PaginatedResponse<User>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let filteredUsers = [...mockUsers];

    if (filters?.role) {
      filteredUsers = filteredUsers.filter((u: User) => u.role === filters.role);
    }
    if (filters?.status) {
      filteredUsers = filteredUsers.filter((u: User) => u.status === filters.status);
    }
    if (filters?.siteId) {
      filteredUsers = filteredUsers.filter((u: User) => u.siteIds?.includes(filters.siteId!));
    }
    if (filters?.projectId) {
      filteredUsers = filteredUsers.filter((u: User) => u.projectIds?.includes(filters.projectId!));
    }
    if (filters?.search) {
      const searchLower = filters.search.toLowerCase();
      filteredUsers = filteredUsers.filter(
        (u: User) =>
          u.name.toLowerCase().includes(searchLower) ||
          u.email.toLowerCase().includes(searchLower)
      );
    }

    return {
      items: filteredUsers.slice((page - 1) * pageSize, page * pageSize),
      total: filteredUsers.length,
      page,
      pageSize,
      totalPages: Math.ceil(filteredUsers.length / pageSize),
      hasNext: page < Math.ceil(filteredUsers.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getUserById(id: string, signal?: AbortSignal): Promise<User> {
    if (USE_MOCK) {
      return this.mockGetUserById(id);
    }

    const response = await apiClient.get<ApiResponse<User>>(
      API_ENDPOINTS.users.detail(id),
      { signal }
    );
    return response.data;
  }

  private async mockGetUserById(id: string): Promise<User> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const user = mockUsers.find((u: User) => u.id === id);
    if (!user) {
      throw new Error('User not found');
    }
    return user;
  }

  async createUser(data: CreateUserRequest, signal?: AbortSignal): Promise<User> {
    if (USE_MOCK) {
      return this.mockCreateUser(data);
    }

    const response = await apiClient.post<ApiResponse<User>>(
      API_ENDPOINTS.users.create,
      data,
      { signal }
    );
    return response.data;
  }

  private async mockCreateUser(data: CreateUserRequest): Promise<User> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      status: 'active',
      createdAt: new Date().toISOString(),
    } as User;
  }

  async updateUser(id: string, data: UpdateUserRequest, signal?: AbortSignal): Promise<User> {
    if (USE_MOCK) {
      return this.mockUpdateUser(id, data);
    }

    const response = await apiClient.put<ApiResponse<User>>(
      API_ENDPOINTS.users.update(id),
      data,
      { signal }
    );
    return response.data;
  }

  private async mockUpdateUser(id: string, data: UpdateUserRequest): Promise<User> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const user = mockUsers.find((u: User) => u.id === id);
    if (!user) {
      throw new Error('User not found');
    }
    return { ...user, ...data } as User;
  }

  async deleteUser(id: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockDeleteUser(id);
      return;
    }

    await apiClient.delete(API_ENDPOINTS.users.delete(id), { signal });
  }

  private async mockDeleteUser(id: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const index = mockUsers.findIndex((u: User) => u.id === id);
    if (index === -1) {
      throw new Error('User not found');
    }
  }

  async updateUserStatus(id: string, status: 'active' | 'disabled', signal?: AbortSignal): Promise<User> {
    if (USE_MOCK) {
      return this.mockUpdateUserStatus(id, status);
    }

    const response = await apiClient.patch<ApiResponse<User>>(
      API_ENDPOINTS.users.updateStatus(id),
      { status },
      { signal }
    );
    return response.data;
  }

  private async mockUpdateUserStatus(id: string, status: 'active' | 'disabled'): Promise<User> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const user = mockUsers.find((u: User) => u.id === id);
    if (!user) {
      throw new Error('User not found');
    }
    return { ...user, status };
  }

  async resetPassword(id: string, newPassword: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockResetPassword(id, newPassword);
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.users.resetPassword(id),
      { newPassword },
      { signal }
    );
  }

  private async mockResetPassword(id: string, newPassword: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const user = mockUsers.find((u: User) => u.id === id);
    if (!user) {
      throw new Error('User not found');
    }
  }

  async changePassword(oldPassword: string, newPassword: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockChangePassword(oldPassword, newPassword);
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.users.changePassword,
      { oldPassword, newPassword },
      { signal }
    );
  }

  private async mockChangePassword(oldPassword: string, newPassword: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  async assignProject(userId: string, projectId: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockAssignProject(userId, projectId);
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.users.assignProject(userId),
      { projectId },
      { signal }
    );
  }

  private async mockAssignProject(userId: string, projectId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const user = mockUsers.find((u: User) => u.id === userId);
    if (!user) {
      throw new Error('User not found');
    }
    if (!user.projectIds) {
      user.projectIds = [];
    }
    if (!user.projectIds.includes(projectId)) {
      user.projectIds.push(projectId);
    }
  }

  async removeProject(userId: string, projectId: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockRemoveProject(userId, projectId);
      return;
    }

    await apiClient.delete(
      API_ENDPOINTS.users.removeProject(userId, projectId),
      { signal }
    );
  }

  private async mockRemoveProject(userId: string, projectId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const user = mockUsers.find((u: User) => u.id === userId);
    if (!user) {
      throw new Error('User not found');
    }
    if (user.projectIds) {
      user.projectIds = user.projectIds.filter((id: string) => id !== projectId);
    }
  }

  async getSystemSettings(signal?: AbortSignal): Promise<SystemSettings> {
    if (USE_MOCK) {
      return this.mockGetSystemSettings();
    }

    const response = await apiClient.get<ApiResponse<SystemSettings>>(
      API_ENDPOINTS.system.settings,
      { signal }
    );
    return response.data;
  }

  private async mockGetSystemSettings(): Promise<SystemSettings> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      id: 'settings-1',
      autoLockDays: 7,
      queryDeadlineDays: 3,
      aeNotificationEnabled: true,
      dataRetentionMonths: 60,
      updatedAt: new Date().toISOString(),
    };
  }

  async updateSystemSettings(settings: Partial<SystemSettings>, signal?: AbortSignal): Promise<SystemSettings> {
    if (USE_MOCK) {
      return this.mockUpdateSystemSettings(settings);
    }

    const response = await apiClient.put<ApiResponse<SystemSettings>>(
      API_ENDPOINTS.system.updateSettings,
      settings,
      { signal }
    );
    return response.data;
  }

  private async mockUpdateSystemSettings(settings: Partial<SystemSettings>): Promise<SystemSettings> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id: 'settings-1',
      autoLockDays: settings.autoLockDays ?? 7,
      queryDeadlineDays: settings.queryDeadlineDays ?? 3,
      aeNotificationEnabled: settings.aeNotificationEnabled ?? true,
      dataRetentionMonths: settings.dataRetentionMonths ?? 60,
      updatedAt: new Date().toISOString(),
    };
  }

  async getSystemLogs(filters?: SystemLogFilters, signal?: AbortSignal): Promise<PaginatedResponse<SystemLog>> {
    if (USE_MOCK) {
      return this.mockGetSystemLogs(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<SystemLog>>>(
      API_ENDPOINTS.system.logs,
      { params: filters, signal }
    );
    return response.data;
  }

  private async mockGetSystemLogs(filters?: SystemLogFilters): Promise<PaginatedResponse<SystemLog>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    
    const mockLogs: SystemLog[] = [
      {
        id: 'log-1',
        userId: 'u001',
        userName: '张医生',
        action: 'login',
        details: { ip: '192.168.1.100' },
        ipAddress: '192.168.1.100',
        createdAt: '2024-06-04T08:30:00Z',
      },
      {
        id: 'log-2',
        userId: 'u001',
        userName: '张医生',
        action: 'update_crf',
        details: { crfId: 'crf001', subjectId: 'sub001' },
        createdAt: '2024-06-04T09:15:00Z',
      },
      {
        id: 'log-3',
        userId: 'u002',
        userName: '李监查员',
        action: 'create_query',
        details: { queryId: 'q001', crfId: 'crf002' },
        createdAt: '2024-06-04T10:00:00Z',
      },
      {
        id: 'log-4',
        userId: 'u003',
        userName: '王伦理委员',
        action: 'review_ae',
        details: { aeId: 'ae003', decision: 'approve' },
        createdAt: '2024-06-04T14:30:00Z',
      },
    ];

    return {
      items: mockLogs.slice((page - 1) * pageSize, page * pageSize),
      total: mockLogs.length,
      page,
      pageSize,
      totalPages: Math.ceil(mockLogs.length / pageSize),
      hasNext: page < Math.ceil(mockLogs.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async exportSystemLogs(filters?: SystemLogFilters, signal?: AbortSignal): Promise<Blob> {
    if (USE_MOCK) {
      return this.mockExportSystemLogs();
    }

    const response = await apiClient.getAxiosInstance().get(
      API_ENDPOINTS.system.exportLogs,
      {
        params: filters,
        responseType: 'blob',
        signal,
      }
    );
    return response.data;
  }

  private async mockExportSystemLogs(): Promise<Blob> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const content = [
      ['时间', '用户', '操作', '详情', 'IP地址'],
      ['2024-06-04 08:30:00', '张医生', '登录', '', '192.168.1.100'],
      ['2024-06-04 09:15:00', '张医生', '更新CRF', 'CRF ID: crf001', ''],
      ['2024-06-04 10:00:00', '李监查员', '创建Query', 'Query ID: q001', ''],
      ['2024-06-04 14:30:00', '王伦理委员', 'AE审查', 'AE ID: ae003, 决定: 通过', ''],
    ];
    const csvContent = content.map(row => row.join(',')).join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }
}

export const userService = UserService.getInstance();
export default userService;
