import { create } from 'zustand';
import type {
  DashboardStats,
  EnrollmentProgress,
  AEHeatmapData,
  BudgetTrend,
  DataCompletionRate,
} from '../types';
import { dashboardService } from '../services/dashboard.service';

interface DashboardState {
  stats: DashboardStats;
  enrollmentProgress: EnrollmentProgress[];
  aeHeatmapData: AEHeatmapData[];
  budgetTrend: BudgetTrend[];
  dataCompletionRates: DataCompletionRate[];
  lastUpdated: string;
  autoRefresh: boolean;
  refreshInterval: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  fetchEnrollmentProgress: (signal?: AbortSignal) => Promise<void>;
  fetchCompletionRate: (signal?: AbortSignal) => Promise<void>;
  fetchAEHeatmapData: (signal?: AbortSignal) => Promise<void>;
  fetchBudgetTrend: (signal?: AbortSignal) => Promise<void>;
  toggleAutoRefresh: () => void;
  setRefreshInterval: (interval: number) => void;
  connectWebSocket: (token: string) => void;
  disconnectWebSocket: () => void;
  clearError: () => void;
}

const initialStats: DashboardStats = {
  totalProjects: 0,
  activeProjects: 0,
  totalSubjects: 0,
  enrolledSubjects: 0,
  pendingQueries: 0,
  seriousAEs: 0,
  enrollmentRate: 0,
  dataCompletionRate: 0,
};

export const useDashboardStore = create<DashboardState>((set, get) => ({
  stats: initialStats,
  enrollmentProgress: [],
  aeHeatmapData: [],
  budgetTrend: [],
  dataCompletionRates: [],
  lastUpdated: new Date().toISOString(),
  autoRefresh: true,
  refreshInterval: 10000,
  loading: false,
  error: null,

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const response = await dashboardService.refreshAllStats();
      if (response.success) {
        set((state) => ({
          stats: response.data,
          lastUpdated: new Date().toISOString(),
          loading: false,
        }));
      }
    } catch (error: any) {
      set({
        error: error.message || '刷新统计数据失败',
        loading: false,
      });
    }
  },

  fetchEnrollmentProgress: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await dashboardService.getEnrollmentProgress(signal);
      if (response.success) {
        set({ enrollmentProgress: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取入组进度失败',
        loading: false,
      });
    }
  },

  fetchCompletionRate: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await dashboardService.getCompletionRate(signal);
      if (response.success) {
        set({ dataCompletionRates: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取完成率失败',
        loading: false,
      });
    }
  },

  fetchAEHeatmapData: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await dashboardService.getAEHeatmapData(signal);
      if (response.success) {
        set({ aeHeatmapData: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取不良事件热力图数据失败',
        loading: false,
      });
    }
  },

  fetchBudgetTrend: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await dashboardService.getBudgetTrend(signal);
      if (response.success) {
        set({ budgetTrend: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取预算趋势失败',
        loading: false,
      });
    }
  },

  toggleAutoRefresh: () => {
    set((state) => ({ autoRefresh: !state.autoRefresh }));
  },

  setRefreshInterval: (interval) => {
    set({ refreshInterval: interval });
  },

  connectWebSocket: (token: string) => {
    const socket = dashboardService.connectWebSocket(token);
    
    socket.on('dashboard:update', (data: Partial<DashboardStats>) => {
      set((state) => ({
        stats: { ...state.stats, ...data },
        lastUpdated: new Date().toISOString(),
      }));
    });
  },

  disconnectWebSocket: () => {
    dashboardService.disconnectWebSocket();
  },

  clearError: () => {
    set({ error: null });
  },
}));
