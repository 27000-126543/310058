import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK, WS_BASE_URL } from '../config/api';
import type {
  DashboardStats,
  EnrollmentProgress,
  AEHeatmapData,
  BudgetTrend,
  DataCompletionRate,
} from '../types';
import {
  mockDashboardStats,
  mockEnrollmentProgress,
  mockAEHeatmapData,
  mockBudgetTrend,
  mockDataCompletionRates,
} from '../mock/data';
import { io, Socket } from 'socket.io-client';

class DashboardService {
  private socket: Socket | null = null;

  async getDashboardStats(signal?: AbortSignal): Promise<ApiResponse<DashboardStats>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: { ...mockDashboardStats },
            message: '获取统计数据成功',
          });
        }, 300);
      });
    }
    return http.get<DashboardStats>(API_ENDPOINTS.dashboard.stats, { signal });
  }

  async getEnrollmentProgress(signal?: AbortSignal): Promise<ApiResponse<EnrollmentProgress[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: [...mockEnrollmentProgress],
            message: '获取入组进度成功',
          });
        }, 300);
      });
    }
    return http.get<EnrollmentProgress[]>(API_ENDPOINTS.dashboard.enrollmentProgress, { signal });
  }

  async getCompletionRate(signal?: AbortSignal): Promise<ApiResponse<DataCompletionRate[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: [...mockDataCompletionRates],
            message: '获取完成率成功',
          });
        }, 300);
      });
    }
    return http.get<DataCompletionRate[]>(API_ENDPOINTS.dashboard.completionRate, { signal });
  }

  async getAEHeatmapData(signal?: AbortSignal): Promise<ApiResponse<AEHeatmapData[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: [...mockAEHeatmapData],
            message: '获取不良事件热力图数据成功',
          });
        }, 300);
      });
    }
    return http.get<AEHeatmapData[]>(API_ENDPOINTS.dashboard.aeHeatmap, { signal });
  }

  async getBudgetTrend(signal?: AbortSignal): Promise<ApiResponse<BudgetTrend[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: [...mockBudgetTrend],
            message: '获取预算趋势成功',
          });
        }, 300);
      });
    }
    return http.get<BudgetTrend[]>(API_ENDPOINTS.dashboard.budgetTrend, { signal });
  }

  async refreshAllStats(): Promise<ApiResponse<DashboardStats>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const randomFluctuation = (value: number, range: number = 2) => {
            const change = (Math.random() - 0.5) * range;
            return Math.max(0, Math.round((value + change) * 10) / 10);
          };
          
          resolve({
            success: true,
            data: {
              ...mockDashboardStats,
              enrollmentRate: randomFluctuation(mockDashboardStats.enrollmentRate, 0.5),
              dataCompletionRate: randomFluctuation(mockDashboardStats.dataCompletionRate, 0.5),
              pendingQueries: Math.max(0, mockDashboardStats.pendingQueries + Math.floor(Math.random() * 3) - 1),
            },
            message: '刷新统计数据成功',
          });
        }, 500);
      });
    }
    return http.post<DashboardStats>(API_ENDPOINTS.dashboard.refresh);
  }

  connectWebSocket(token: string): Socket {
    if (this.socket) {
      return this.socket;
    }

    this.socket = io(WS_BASE_URL, {
      auth: {
        token: `Bearer ${token}`,
      },
      transports: ['websocket'],
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
    });

    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
    });

    return this.socket;
  }

  disconnectWebSocket() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  subscribeToDashboardUpdates(callback: (data: Partial<DashboardStats>) => void) {
    if (!this.socket) return;

    this.socket.on('dashboard:update', callback);
  }

  unsubscribeFromDashboardUpdates(callback: (data: Partial<DashboardStats>) => void) {
    if (!this.socket) return;

    this.socket.off('dashboard:update', callback);
  }
}

export const dashboardService = new DashboardService();
