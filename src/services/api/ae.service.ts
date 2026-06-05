import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  PaginatedResponse,
  AEFilters,
  EthicsReviewFilters,
  ReportAERequest,
  UpdateAERequest,
  SubmitReviewRequest,
  AdverseEvent,
  EthicsReview,
} from './types';
import { mockAdverseEvents } from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class AEService {
  private static instance: AEService;

  private constructor() {}

  public static getInstance(): AEService {
    if (!AEService.instance) {
      AEService.instance = new AEService();
    }
    return AEService.instance;
  }

  async getAdverseEvents(filters?: AEFilters, signal?: AbortSignal): Promise<PaginatedResponse<AdverseEvent>> {
    if (USE_MOCK) {
      return this.mockGetAdverseEvents(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<AdverseEvent>>>(
      API_ENDPOINTS.adverseEvents.list,
      { params: filters, signal }
    );
    return response.data;
  }

  private async mockGetAdverseEvents(filters?: AEFilters): Promise<PaginatedResponse<AdverseEvent>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let filteredAEs = [...mockAdverseEvents];

    if (filters?.subjectId) {
      filteredAEs = filteredAEs.filter((ae: AdverseEvent) => ae.subjectId === filters.subjectId);
    }
    if (filters?.projectId) {
      filteredAEs = filteredAEs.filter((ae: AdverseEvent) => ae.projectId === filters.projectId);
    }
    if (filters?.severity) {
      filteredAEs = filteredAEs.filter((ae: AdverseEvent) => ae.severity === filters.severity);
    }
    if (filters?.status) {
      filteredAEs = filteredAEs.filter((ae: AdverseEvent) => ae.status === filters.status);
    }
    if (filters?.isSerious !== undefined) {
      filteredAEs = filteredAEs.filter((ae: AdverseEvent) => ae.isSerious === filters.isSerious);
    }
    if (filters?.search) {
      const searchLower = filters.search.toLowerCase();
      filteredAEs = filteredAEs.filter(
        (ae: AdverseEvent) =>
          ae.name.toLowerCase().includes(searchLower) ||
          ae.description.toLowerCase().includes(searchLower)
      );
    }

    return {
      items: filteredAEs.slice((page - 1) * pageSize, page * pageSize),
      total: filteredAEs.length,
      page,
      pageSize,
      totalPages: Math.ceil(filteredAEs.length / pageSize),
      hasNext: page < Math.ceil(filteredAEs.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getAdverseEventById(id: string, signal?: AbortSignal): Promise<AdverseEvent> {
    if (USE_MOCK) {
      return this.mockGetAdverseEventById(id);
    }

    const response = await apiClient.get<ApiResponse<AdverseEvent>>(
      API_ENDPOINTS.adverseEvents.detail(id),
      { signal }
    );
    return response.data;
  }

  private async mockGetAdverseEventById(id: string): Promise<AdverseEvent> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const ae = mockAdverseEvents.find((ae: AdverseEvent) => ae.id === id);
    if (!ae) {
      throw new Error('Adverse event not found');
    }
    return ae;
  }

  async reportAE(data: ReportAERequest, signal?: AbortSignal): Promise<AdverseEvent> {
    if (USE_MOCK) {
      return this.mockReportAE(data);
    }

    const response = await apiClient.post<ApiResponse<AdverseEvent>>(
      API_ENDPOINTS.adverseEvents.create,
      data,
      { signal }
    );
    return response.data;
  }

  private async mockReportAE(data: ReportAERequest): Promise<AdverseEvent> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id: Date.now().toString(),
      subjectId: data.subjectId,
      projectId: data.projectId,
      name: data.eventName,
      description: data.description,
      severity: data.severity as any,
      startDate: data.eventDate,
      isSerious: data.severity === 'severe',
      isRelated: data.relatedToStudyDrug,
      actionTaken: data.actionTaken,
      outcome: data.outcome,
      status: 'reported',
      isDataLocked: false,
      reportedAt: new Date().toISOString(),
      reportedBy: 'Current User',
    } as AdverseEvent;
  }

  async updateAdverseEvent(id: string, data: UpdateAERequest, signal?: AbortSignal): Promise<AdverseEvent> {
    if (USE_MOCK) {
      return this.mockUpdateAdverseEvent(id, data);
    }

    const response = await apiClient.put<ApiResponse<AdverseEvent>>(
      API_ENDPOINTS.adverseEvents.update(id),
      data,
      { signal }
    );
    return response.data;
  }

  private async mockUpdateAdverseEvent(id: string, data: UpdateAERequest): Promise<AdverseEvent> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const ae = mockAdverseEvents.find((ae: AdverseEvent) => ae.id === id);
    if (!ae) {
      throw new Error('Adverse event not found');
    }
    return {
      ...ae,
      ...(data.eventName && { name: data.eventName }),
      ...(data.eventDate && { startDate: data.eventDate }),
      ...(data.severity && { severity: data.severity as any }),
      ...(data.description && { description: data.description }),
      ...(data.actionTaken && { actionTaken: data.actionTaken }),
      ...(data.outcome && { outcome: data.outcome }),
      ...(data.relatedToStudyDrug !== undefined && { isRelated: data.relatedToStudyDrug }),
    } as AdverseEvent;
  }

  async updateAEStatus(id: string, status: string, signal?: AbortSignal): Promise<AdverseEvent> {
    if (USE_MOCK) {
      return this.mockUpdateAEStatus(id, status);
    }

    const response = await apiClient.patch<ApiResponse<AdverseEvent>>(
      API_ENDPOINTS.adverseEvents.updateStatus(id),
      { status },
      { signal }
    );
    return response.data;
  }

  private async mockUpdateAEStatus(id: string, status: string): Promise<AdverseEvent> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const ae = mockAdverseEvents.find((ae: AdverseEvent) => ae.id === id);
    if (!ae) {
      throw new Error('Adverse event not found');
    }
    return { ...ae, status: status as any };
  }

  async lockRelatedData(aeId: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockLockRelatedData(aeId);
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.adverseEvents.lockRelatedData(aeId),
      {},
      { signal }
    );
  }

  private async mockLockRelatedData(aeId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const ae = mockAdverseEvents.find((ae: AdverseEvent) => ae.id === aeId);
    if (!ae) {
      throw new Error('Adverse event not found');
    }
    ae.isDataLocked = true;
    ae.lockedAt = new Date().toISOString();
  }

  async unlockRelatedData(aeId: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockUnlockRelatedData(aeId);
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.adverseEvents.unlockRelatedData(aeId),
      {},
      { signal }
    );
  }

  private async mockUnlockRelatedData(aeId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const ae = mockAdverseEvents.find((ae: AdverseEvent) => ae.id === aeId);
    if (!ae) {
      throw new Error('Adverse event not found');
    }
    ae.isDataLocked = false;
    ae.unlockedAt = new Date().toISOString();
  }

  async getEthicsReviews(filters?: EthicsReviewFilters, signal?: AbortSignal): Promise<PaginatedResponse<EthicsReview>> {
    if (USE_MOCK) {
      return this.mockGetEthicsReviews(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<EthicsReview>>>(
      API_ENDPOINTS.adverseEvents.ethicsReviews,
      { params: filters, signal }
    );
    return response.data;
  }

  private async mockGetEthicsReviews(filters?: EthicsReviewFilters): Promise<PaginatedResponse<EthicsReview>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let allReviews: EthicsReview[] = [];

    mockAdverseEvents.forEach((ae: AdverseEvent) => {
      if (ae.ethicsReview) {
        allReviews.push(ae.ethicsReview);
      }
    });

    if (filters?.aeId) {
      allReviews = allReviews.filter((r: EthicsReview) => r.adverseEventId === filters.aeId);
    }
    if (filters?.decision) {
      allReviews = allReviews.filter((r: EthicsReview) => r.decision === filters.decision);
    }

    return {
      items: allReviews.slice((page - 1) * pageSize, page * pageSize),
      total: allReviews.length,
      page,
      pageSize,
      totalPages: Math.ceil(allReviews.length / pageSize),
      hasNext: page < Math.ceil(allReviews.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async submitEthicsReview(data: SubmitReviewRequest, signal?: AbortSignal): Promise<EthicsReview> {
    if (USE_MOCK) {
      return this.mockSubmitEthicsReview(data);
    }

    const response = await apiClient.post<ApiResponse<EthicsReview>>(
      API_ENDPOINTS.adverseEvents.submitEthicsReview,
      data,
      { signal }
    );
    return response.data;
  }

  private async mockSubmitEthicsReview(data: SubmitReviewRequest): Promise<EthicsReview> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id: Date.now().toString(),
      adverseEventId: data.aeId,
      reviewer: 'Current User',
      comments: data.comments,
      decision: data.decision as any,
      reviewedAt: new Date().toISOString(),
    } as EthicsReview;
  }

  async requestUnlock(aeId: string, reason: string, signal?: AbortSignal): Promise<void> {
    if (USE_MOCK) {
      await this.mockRequestUnlock(aeId, reason);
      return;
    }

    await apiClient.post(
      API_ENDPOINTS.adverseEvents.requestUnlock(aeId),
      { reason },
      { signal }
    );
  }

  private async mockRequestUnlock(aeId: string, reason: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const ae = mockAdverseEvents.find((ae: AdverseEvent) => ae.id === aeId);
    if (!ae) {
      throw new Error('Adverse event not found');
    }
  }

  async getSeriousAECount(signal?: AbortSignal): Promise<{ count: number }> {
    if (USE_MOCK) {
      return this.mockGetSeriousAECount();
    }

    const response = await apiClient.get<ApiResponse<{ count: number }>>(
      API_ENDPOINTS.adverseEvents.seriousAECount,
      { signal }
    );
    return response.data;
  }

  private async mockGetSeriousAECount(): Promise<{ count: number }> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const count = mockAdverseEvents.filter((ae: AdverseEvent) => ae.isSerious).length;
    return { count };
  }
}

export const aeService = AEService.getInstance();
export default aeService;
