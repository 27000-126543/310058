import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK } from '../config/api';
import type { AdverseEvent, EthicsReview } from '../types';
import { mockAdverseEvents } from '../mock/data';

export interface ReportAERequest {
  subjectId: string;
  projectId: string;
  name: string;
  description: string;
  severity: 'mild' | 'moderate' | 'severe';
  startDate: string;
  endDate?: string;
  isSerious: boolean;
  isRelated: boolean;
  actionTaken: string;
  outcome: string;
  reportedBy: string;
}

export interface SubmitEthicsReviewRequest {
  adverseEventId: string;
  reviewer: string;
  comments: string;
  decision: 'approve' | 'request-more-info' | 'reject';
}

export interface RequestUnlockRequest {
  reason: string;
}

class AEService {
  async getAdverseEvents(signal?: AbortSignal): Promise<ApiResponse<AdverseEvent[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: mockAdverseEvents,
            message: '获取不良事件列表成功',
          });
        }, 300);
      });
    }
    return http.get<AdverseEvent[]>(API_ENDPOINTS.ae.base, { signal });
  }

  async getAdverseEventById(id: string, signal?: AbortSignal): Promise<ApiResponse<AdverseEvent>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const ae = mockAdverseEvents.find(ae => ae.id === id);
          if (ae) {
            resolve({
              success: true,
              data: ae,
              message: '获取不良事件详情成功',
            });
          } else {
            reject({
              success: false,
              message: '不良事件不存在',
              errorCode: 'AE_NOT_FOUND',
            });
          }
        }, 200);
      });
    }
    return http.get<AdverseEvent>(API_ENDPOINTS.ae.getById(id), { signal });
  }

  async reportAE(data: ReportAERequest): Promise<ApiResponse<AdverseEvent>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const newAE: AdverseEvent = {
            id: `ae${Date.now()}`,
            subjectId: data.subjectId,
            projectId: data.projectId,
            name: data.name,
            description: data.description,
            severity: data.severity,
            startDate: data.startDate,
            endDate: data.endDate,
            isSerious: data.isSerious,
            isRelated: data.isRelated,
            actionTaken: data.actionTaken,
            outcome: data.outcome,
            status: data.isSerious ? 'reviewing' : 'reported',
            isDataLocked: data.isSerious,
            lockedAt: data.isSerious ? new Date().toISOString() : undefined,
            reportedAt: new Date().toISOString(),
            reportedBy: data.reportedBy,
          };
          resolve({
            success: true,
            data: newAE,
            message: '上报不良事件成功',
          });
        }, 500);
      });
    }
    return http.post<AdverseEvent>(API_ENDPOINTS.ae.base, data);
  }

  async updateAdverseEvent(id: string, data: Partial<AdverseEvent>): Promise<ApiResponse<AdverseEvent>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const ae = mockAdverseEvents.find(ae => ae.id === id);
          if (ae) {
            resolve({
              success: true,
              data: { ...ae, ...data },
              message: '更新不良事件成功',
            });
          } else {
            reject({
              success: false,
              message: '不良事件不存在',
              errorCode: 'AE_NOT_FOUND',
            });
          }
        }, 300);
      });
    }
    return http.put<AdverseEvent>(API_ENDPOINTS.ae.getById(id), data);
  }

  async updateAEStatus(id: string, status: string): Promise<ApiResponse<AdverseEvent>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as AdverseEvent,
            message: '更新不良事件状态成功',
          });
        }, 300);
      });
    }
    return http.patch<AdverseEvent>(API_ENDPOINTS.ae.updateStatus(id), { status });
  }

  async lockRelatedData(aeId: string): Promise<ApiResponse<null>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: null,
            message: '锁定相关数据成功',
          });
        }, 300);
      });
    }
    return http.post<null>(API_ENDPOINTS.ae.lock(aeId));
  }

  async unlockRelatedData(aeId: string): Promise<ApiResponse<null>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: null,
            message: '解锁相关数据成功',
          });
        }, 300);
      });
    }
    return http.post<null>(API_ENDPOINTS.ae.unlock(aeId));
  }

  async getEthicsReviews(signal?: AbortSignal): Promise<ApiResponse<EthicsReview[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const reviews: EthicsReview[] = mockAdverseEvents
            .filter(ae => ae.ethicsReview)
            .map(ae => ae.ethicsReview!);
          resolve({
            success: true,
            data: reviews,
            message: '获取伦理审查列表成功',
          });
        }, 300);
      });
    }
    return http.get<EthicsReview[]>(API_ENDPOINTS.ae.ethicsReviews, { signal });
  }

  async submitEthicsReview(data: SubmitEthicsReviewRequest): Promise<ApiResponse<EthicsReview>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const review: EthicsReview = {
            id: `er${Date.now()}`,
            adverseEventId: data.adverseEventId,
            reviewer: data.reviewer,
            comments: data.comments,
            decision: data.decision,
            reviewedAt: new Date().toISOString(),
          };
          resolve({
            success: true,
            data: review,
            message: '提交伦理审查成功',
          });
        }, 500);
      });
    }
    return http.post<EthicsReview>(API_ENDPOINTS.ae.submitEthicsReview, data);
  }

  async requestUnlock(aeId: string, reason: string): Promise<ApiResponse<null>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: null,
            message: '申请解锁成功',
          });
        }, 300);
      });
    }
    return http.post<null>(API_ENDPOINTS.ae.requestUnlock(aeId), { reason });
  }

  async getSeriousAECount(): Promise<ApiResponse<number>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const count = mockAdverseEvents.filter(ae => ae.isSerious).length;
          resolve({
            success: true,
            data: count,
            message: '获取严重不良事件数量成功',
          });
        }, 200);
      });
    }
    return http.get<number>(API_ENDPOINTS.ae.seriousCount);
  }
}

export const aeService = new AEService();
