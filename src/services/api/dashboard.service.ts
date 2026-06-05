import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  DashboardStats,
  EnrollmentProgress,
  DataCompletionRate,
  AEHeatmapData,
  BudgetTrend,
  AEBySeverity,
  EnrollmentTrendData,
  BudgetTrendData,
} from './types';
import {
  mockDashboardStats,
  mockEnrollmentProgress,
  mockDataCompletionRates,
  mockAEHeatmapData,
  mockBudgetTrend,
} from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class DashboardService {
  private static instance: DashboardService;

  private constructor() {}

  public static getInstance(): DashboardService {
    if (!DashboardService.instance) {
      DashboardService.instance = new DashboardService();
    }
    return DashboardService.instance;
  }

  async getDashboardStats(signal?: AbortSignal): Promise<DashboardStats> {
    if (USE_MOCK) {
      return this.mockGetDashboardStats();
    }

    const response = await apiClient.get<ApiResponse<DashboardStats>>(
      API_ENDPOINTS.dashboard.stats,
      { signal }
    );
    return response.data;
  }

  private async mockGetDashboardStats(): Promise<DashboardStats> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return mockDashboardStats;
  }

  async getEnrollmentProgress(signal?: AbortSignal): Promise<EnrollmentProgress[]> {
    if (USE_MOCK) {
      return this.mockGetEnrollmentProgress();
    }

    const response = await apiClient.get<ApiResponse<EnrollmentProgress[]>>(
      API_ENDPOINTS.dashboard.enrollmentProgress,
      { signal }
    );
    return response.data;
  }

  private async mockGetEnrollmentProgress(): Promise<EnrollmentProgress[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return mockEnrollmentProgress;
  }

  async getCompletionRate(signal?: AbortSignal): Promise<DataCompletionRate[]> {
    if (USE_MOCK) {
      return this.mockGetCompletionRate();
    }

    const response = await apiClient.get<ApiResponse<DataCompletionRate[]>>(
      API_ENDPOINTS.dashboard.dataCompletionRate,
      { signal }
    );
    return response.data;
  }

  private async mockGetCompletionRate(): Promise<DataCompletionRate[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return mockDataCompletionRates;
  }

  async getAEHeatmapData(signal?: AbortSignal): Promise<AEHeatmapData[]> {
    if (USE_MOCK) {
      return this.mockGetAEHeatmapData();
    }

    const response = await apiClient.get<ApiResponse<AEHeatmapData[]>>(
      API_ENDPOINTS.dashboard.aeHeatmap,
      { signal }
    );
    return response.data;
  }

  private async mockGetAEHeatmapData(): Promise<AEHeatmapData[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return mockAEHeatmapData;
  }

  async getBudgetTrend(signal?: AbortSignal): Promise<BudgetTrendData[]> {
    if (USE_MOCK) {
      return this.mockGetBudgetTrend();
    }

    const response = await apiClient.get<ApiResponse<BudgetTrendData[]>>(
      API_ENDPOINTS.dashboard.budgetTrend,
      { signal }
    );
    return response.data;
  }

  private async mockGetBudgetTrend(): Promise<BudgetTrendData[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return mockBudgetTrend.map((item: BudgetTrend) => ({
      month: item.month,
      budget: item.budget,
      actual: item.actual,
      variance: item.budget - item.actual,
    }));
  }

  async getAEBySeverity(signal?: AbortSignal): Promise<AEBySeverity> {
    if (USE_MOCK) {
      return this.mockGetAEBySeverity();
    }

    const response = await apiClient.get<ApiResponse<AEBySeverity>>(
      API_ENDPOINTS.dashboard.aeBySeverity,
      { signal }
    );
    return response.data;
  }

  private async mockGetAEBySeverity(): Promise<AEBySeverity> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      mild: 36,
      moderate: 12,
      severe: 1,
    };
  }

  async getEnrollmentTrend(signal?: AbortSignal): Promise<EnrollmentTrendData[]> {
    if (USE_MOCK) {
      return this.mockGetEnrollmentTrend();
    }

    const response = await apiClient.get<ApiResponse<EnrollmentTrendData[]>>(
      API_ENDPOINTS.dashboard.enrollmentTrend,
      { signal }
    );
    return response.data;
  }

  private async mockGetEnrollmentTrend(): Promise<EnrollmentTrendData[]> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return [
      { month: '2024-01', enrolled: 12, cumulative: 12 },
      { month: '2024-02', enrolled: 18, cumulative: 30 },
      { month: '2024-03', enrolled: 25, cumulative: 55 },
      { month: '2024-04', enrolled: 22, cumulative: 77 },
      { month: '2024-05', enrolled: 28, cumulative: 105 },
      { month: '2024-06', enrolled: 32, cumulative: 137 },
      { month: '2024-07', enrolled: 0, cumulative: 137 },
    ];
  }

  async refreshStats(signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockRefreshStats();
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.dashboard.refreshStats,
      {},
      { signal }
    );
  }

  private async mockRefreshStats(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

export const dashboardService = DashboardService.getInstance();
export default dashboardService;
