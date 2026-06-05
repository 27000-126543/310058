import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type { ReportFilters } from './types';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class ReportService {
  private static instance: ReportService;

  private constructor() {}

  public static getInstance(): ReportService {
    if (!ReportService.instance) {
      ReportService.instance = new ReportService();
    }
    return ReportService.instance;
  }

  async getProjectProgressReport(filters?: ReportFilters, signal?: AbortSignal): Promise<Blob> {
    if (USE_MOCK) {
      return this.mockGetProjectProgressReport();
    }

    const response = await apiClient.getAxiosInstance().get(
      API_ENDPOINTS.reports.projectProgress,
      {
        params: filters,
        responseType: 'blob',
        signal,
      }
    );
    return response.data;
  }

  private async mockGetProjectProgressReport(): Promise<Blob> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const content = [
      ['项目名称', '状态', '目标入组', '当前入组', '完成率'],
      ['新型抗肿瘤药物III期临床试验', '进行中', '200', '156', '78%'],
      ['糖尿病新药II期临床试验', '招募中', '150', '45', '30%'],
      ['高血压复方制剂BE研究', '已完成', '48', '48', '100%'],
    ];
    const csvContent = content.map(row => row.join(',')).join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }

  async getBudgetReport(filters?: ReportFilters, signal?: AbortSignal): Promise<Blob> {
    if (USE_MOCK) {
      return this.mockGetBudgetReport();
    }

    const response = await apiClient.getAxiosInstance().get(
      API_ENDPOINTS.reports.budget,
      {
        params: filters,
        responseType: 'blob',
        signal,
      }
    );
    return response.data;
  }

  private async mockGetBudgetReport(): Promise<Blob> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const content = [
      ['项目名称', '总预算', '已使用', '剩余', '使用率'],
      ['新型抗肿瘤药物III期临床试验', '5000000', '3250000', '1750000', '65%'],
      ['糖尿病新药II期临床试验', '3000000', '750000', '2250000', '25%'],
      ['高血压复方制剂BE研究', '1200000', '1200000', '0', '100%'],
    ];
    const csvContent = content.map(row => row.join(',')).join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }

  async getDataQualityReport(filters?: ReportFilters, signal?: AbortSignal): Promise<Blob> {
    if (USE_MOCK) {
      return this.mockGetDataQualityReport();
    }

    const response = await apiClient.getAxiosInstance().get(
      API_ENDPOINTS.reports.dataQuality,
      {
        params: filters,
        responseType: 'blob',
        signal,
      }
    );
    return response.data;
  }

  private async mockGetDataQualityReport(): Promise<Blob> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const content = [
      ['项目名称', '预期表单数', '已完成', '待核查query数', '数据完整率'],
      ['新型抗肿瘤药物III期临床试验', '320', '278', '2', '86.9%'],
      ['糖尿病新药II期临床试验', '150', '72', '0', '48.0%'],
      ['高血压复方制剂BE研究', '96', '96', '0', '100.0%'],
    ];
    const csvContent = content.map(row => row.join(',')).join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }

  async getAEReport(filters?: ReportFilters, signal?: AbortSignal): Promise<Blob> {
    if (USE_MOCK) {
      return this.mockGetAEReport();
    }

    const response = await apiClient.getAxiosInstance().get(
      API_ENDPOINTS.reports.adverseEvents,
      {
        params: filters,
        responseType: 'blob',
        signal,
      }
    );
    return response.data;
  }

  private async mockGetAEReport(): Promise<Blob> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const content = [
      ['受试者ID', '不良事件名称', '严重程度', '发生日期', '与药物相关性', '状态'],
      ['sub001', '恶心', '轻度', '2024-04-15', '相关', '已解决'],
      ['sub001', '肝功能异常', '中度', '2024-05-05', '相关', '审查中'],
      ['sub003', '过敏性休克', '严重', '2024-03-20', '相关', '已批准'],
      ['sub005', '注射部位反应', '轻度', '2024-05-16', '相关', '已解决'],
    ];
    const csvContent = content.map(row => row.join(',')).join('\n');
    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }

  downloadReport(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}

export const reportService = ReportService.getInstance();
export default reportService;
