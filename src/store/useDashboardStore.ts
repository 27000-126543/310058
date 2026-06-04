import { create } from 'zustand';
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

interface DashboardState {
  stats: DashboardStats;
  enrollmentProgress: EnrollmentProgress[];
  aeHeatmapData: AEHeatmapData[];
  budgetTrend: BudgetTrend[];
  dataCompletionRates: DataCompletionRate[];
  lastUpdated: string;
  autoRefresh: boolean;
  refreshInterval: number;
  refresh: () => void;
  toggleAutoRefresh: () => void;
  setRefreshInterval: (interval: number) => void;
}

const randomFluctuation = (value: number, range: number = 2) => {
  const change = (Math.random() - 0.5) * range;
  return Math.max(0, Math.round((value + change) * 10) / 10);
};

export const useDashboardStore = create<DashboardState>((set, get) => ({
  stats: mockDashboardStats,
  enrollmentProgress: mockEnrollmentProgress,
  aeHeatmapData: mockAEHeatmapData,
  budgetTrend: mockBudgetTrend,
  dataCompletionRates: mockDataCompletionRates,
  lastUpdated: new Date().toISOString(),
  autoRefresh: true,
  refreshInterval: 10000,

  refresh: () => {
    set((state) => ({
      stats: {
        ...state.stats,
        enrollmentRate: randomFluctuation(state.stats.enrollmentRate, 0.5),
        dataCompletionRate: randomFluctuation(state.stats.dataCompletionRate, 0.5),
        pendingQueries: Math.max(0, state.stats.pendingQueries + Math.floor(Math.random() * 3) - 1),
      },
      enrollmentProgress: state.enrollmentProgress.map((ep) => ({
        ...ep,
        enrolled: Math.min(ep.target, ep.enrolled + (Math.random() > 0.7 ? 1 : 0)),
        percentage: Math.min(100, randomFluctuation(ep.percentage, 1)),
      })),
      aeHeatmapData: state.aeHeatmapData.map((hd) => ({
        ...hd,
        mild: hd.mild + (Math.random() > 0.9 ? 1 : 0),
        moderate: hd.moderate + (Math.random() > 0.95 ? 1 : 0),
        total: hd.total + (Math.random() > 0.9 ? 1 : 0),
      })),
      lastUpdated: new Date().toISOString(),
    }));
  },

  toggleAutoRefresh: () => {
    set((state) => ({ autoRefresh: !state.autoRefresh }));
  },

  setRefreshInterval: (interval) => {
    set({ refreshInterval: interval });
  },
}));
