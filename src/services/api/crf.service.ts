import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  PaginatedResponse,
  CRFFilters,
  QueryFilters,
  CreateCRFDataRequest,
  UpdateCRFDataRequest,
  CreateQueryRequest,
  CRFData,
  DataQuery,
} from './types';
import { mockCRFData } from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class CRFService {
  private static instance: CRFService;

  private constructor() {}

  public static getInstance(): CRFService {
    if (!CRFService.instance) {
      CRFService.instance = new CRFService();
    }
    return CRFService.instance;
  }

  async getCRFData(filters?: CRFFilters, signal?: AbortSignal): Promise<PaginatedResponse<CRFData>> {
    if (USE_MOCK) {
      return this.mockGetCRFData(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<CRFData>>>(
      API_ENDPOINTS.crf.list,
      { params: filters, signal }
    );
    return response.data;
  }

  private async mockGetCRFData(filters?: CRFFilters): Promise<PaginatedResponse<CRFData>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let filteredData = [...mockCRFData];

    if (filters?.subjectId) {
      filteredData = filteredData.filter((d: CRFData) => d.subjectId === filters.subjectId);
    }
    if (filters?.visitId) {
      filteredData = filteredData.filter((d: CRFData) => d.visitId === filters.visitId);
    }
    if (filters?.isLocked !== undefined) {
      filteredData = filteredData.filter((d: CRFData) => d.isLocked === filters.isLocked);
    }
    if (filters?.search) {
      const searchLower = filters.search.toLowerCase();
      filteredData = filteredData.filter((d: CRFData) =>
        d.formName.toLowerCase().includes(searchLower)
      );
    }

    return {
      items: filteredData.slice((page - 1) * pageSize, page * pageSize),
      total: filteredData.length,
      page,
      pageSize,
      totalPages: Math.ceil(filteredData.length / pageSize),
      hasNext: page < Math.ceil(filteredData.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getCRFDataById(id: string, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockGetCRFDataById(id);
    }

    const response = await apiClient.get<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.detail(id),
      { signal }
    );
    return response.data;
  }

  private async mockGetCRFDataById(id: string): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const data = mockCRFData.find((d: CRFData) => d.id === id);
    if (!data) {
      throw new Error('CRF data not found');
    }
    return data;
  }

  async createCRFData(data: CreateCRFDataRequest, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockCreateCRFData(data);
    }

    const response = await apiClient.post<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.create,
      data,
      { signal }
    );
    return response.data;
  }

  private async mockCreateCRFData(data: CreateCRFDataRequest): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      formId: `f${Date.now()}`,
      baselineDiff: {},
      queries: [],
      submittedAt: new Date().toISOString(),
      submittedBy: 'Current User',
      isLocked: false,
    } as CRFData;
  }

  async updateCRFData(id: string, data: UpdateCRFDataRequest, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockUpdateCRFData(id, data);
    }

    const response = await apiClient.put<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.update(id),
      data,
      { signal }
    );
    return response.data;
  }

  private async mockUpdateCRFData(id: string, data: UpdateCRFDataRequest): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const crfData = mockCRFData.find((d: CRFData) => d.id === id);
    if (!crfData) {
      throw new Error('CRF data not found');
    }
    return { ...crfData, ...data } as CRFData;
  }

  async submitCRFData(id: string, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockSubmitCRFData(id);
    }

    const response = await apiClient.post<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.submit(id),
      {},
      { signal }
    );
    return response.data;
  }

  private async mockSubmitCRFData(id: string): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const crfData = mockCRFData.find((d: CRFData) => d.id === id);
    if (!crfData) {
      throw new Error('CRF data not found');
    }
    return { ...crfData, submittedAt: new Date().toISOString() };
  }

  async verifyCRFData(id: string, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockVerifyCRFData(id);
    }

    const response = await apiClient.post<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.verify(id),
      {},
      { signal }
    );
    return response.data;
  }

  private async mockVerifyCRFData(id: string): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const crfData = mockCRFData.find((d: CRFData) => d.id === id);
    if (!crfData) {
      throw new Error('CRF data not found');
    }
    return { ...crfData };
  }

  async lockCRFData(id: string, reason: string, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockLockCRFData(id);
    }

    const response = await apiClient.post<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.lock(id),
      { reason },
      { signal }
    );
    return response.data;
  }

  private async mockLockCRFData(id: string): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const crfData = mockCRFData.find((d: CRFData) => d.id === id);
    if (!crfData) {
      throw new Error('CRF data not found');
    }
    return { ...crfData, isLocked: true, lockedAt: new Date().toISOString() };
  }

  async unlockCRFData(id: string, signal?: AbortSignal): Promise<CRFData> {
    if (USE_MOCK) {
      return this.mockUnlockCRFData(id);
    }

    const response = await apiClient.post<ApiResponse<CRFData>>(
      API_ENDPOINTS.crf.unlock(id),
      {},
      { signal }
    );
    return response.data;
  }

  private async mockUnlockCRFData(id: string): Promise<CRFData> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const crfData = mockCRFData.find((d: CRFData) => d.id === id);
    if (!crfData) {
      throw new Error('CRF data not found');
    }
    return { ...crfData, isLocked: false, lockedAt: undefined };
  }

  async getQueries(filters?: QueryFilters, signal?: AbortSignal): Promise<PaginatedResponse<DataQuery>> {
    if (USE_MOCK) {
      return this.mockGetQueries(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<DataQuery>>>(
      API_ENDPOINTS.crf.queries,
      { params: filters, signal }
    );
    return response.data;
  }

  private async mockGetQueries(filters?: QueryFilters): Promise<PaginatedResponse<DataQuery>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let allQueries: DataQuery[] = [];
    
    mockCRFData.forEach((d: CRFData) => {
      if (d.queries && d.queries.length > 0) {
        allQueries = [...allQueries, ...d.queries];
      }
    });

    if (filters?.crfDataId) {
      allQueries = allQueries.filter((q: DataQuery) => q.crfDataId === filters.crfDataId);
    }
    if (filters?.status) {
      allQueries = allQueries.filter((q: DataQuery) => q.status === filters.status);
    }

    return {
      items: allQueries.slice((page - 1) * pageSize, page * pageSize),
      total: allQueries.length,
      page,
      pageSize,
      totalPages: Math.ceil(allQueries.length / pageSize),
      hasNext: page < Math.ceil(allQueries.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getQueryById(id: string, signal?: AbortSignal): Promise<DataQuery> {
    if (USE_MOCK) {
      return this.mockGetQueryById(id);
    }

    const response = await apiClient.get<ApiResponse<DataQuery>>(
      API_ENDPOINTS.crf.queryDetail(id),
      { signal }
    );
    return response.data;
  }

  private async mockGetQueryById(id: string): Promise<DataQuery> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    let query: DataQuery | undefined;
    mockCRFData.forEach((d: CRFData) => {
      if (d.queries) {
        const found = d.queries.find((q: DataQuery) => q.id === id);
        if (found) query = found;
      }
    });
    if (!query) {
      throw new Error('Query not found');
    }
    return query;
  }

  async createQuery(data: CreateQueryRequest, signal?: AbortSignal): Promise<DataQuery> {
    if (USE_MOCK) {
      return this.mockCreateQuery(data);
    }

    const response = await apiClient.post<ApiResponse<DataQuery>>(
      API_ENDPOINTS.crf.createQuery,
      data,
      { signal }
    );
    return response.data;
  }

  private async mockCreateQuery(data: CreateQueryRequest): Promise<DataQuery> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      status: 'open',
      createdAt: new Date().toISOString(),
      deadline: data.deadline || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    } as DataQuery;
  }

  async respondToQuery(id: string, response: string, signal?: AbortSignal): Promise<DataQuery> {
    if (USE_MOCK) {
      return this.mockRespondToQuery(id, response);
    }

    const res = await apiClient.post<ApiResponse<DataQuery>>(
      API_ENDPOINTS.crf.respondQuery(id),
      { response },
      { signal }
    );
    return res.data;
  }

  private async mockRespondToQuery(id: string, response: string): Promise<DataQuery> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    let query: DataQuery | undefined;
    mockCRFData.forEach((d: CRFData) => {
      if (d.queries) {
        const found = d.queries.find((q: DataQuery) => q.id === id);
        if (found) query = { ...found, response, status: 'responded', respondedAt: new Date().toISOString() };
      }
    });
    if (!query) {
      throw new Error('Query not found');
    }
    return query;
  }

  async resolveQuery(id: string, signal?: AbortSignal): Promise<DataQuery> {
    if (USE_MOCK) {
      return this.mockResolveQuery(id);
    }

    const response = await apiClient.post<ApiResponse<DataQuery>>(
      API_ENDPOINTS.crf.resolveQuery(id),
      {},
      { signal }
    );
    return response.data;
  }

  private async mockResolveQuery(id: string): Promise<DataQuery> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    let query: DataQuery | undefined;
    mockCRFData.forEach((d: CRFData) => {
      if (d.queries) {
        const found = d.queries.find((q: DataQuery) => q.id === id);
        if (found) query = { ...found, status: 'resolved' };
      }
    });
    if (!query) {
      throw new Error('Query not found');
    }
    return query;
  }

  async closeQuery(id: string, signal?: AbortSignal): Promise<DataQuery> {
    if (USE_MOCK) {
      return this.mockCloseQuery(id);
    }

    const response = await apiClient.post<ApiResponse<DataQuery>>(
      API_ENDPOINTS.crf.closeQuery(id),
      {},
      { signal }
    );
    return response.data;
  }

  private async mockCloseQuery(id: string): Promise<DataQuery> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    let query: DataQuery | undefined;
    mockCRFData.forEach((d: CRFData) => {
      if (d.queries) {
        const found = d.queries.find((q: DataQuery) => q.id === id);
        if (found) query = { ...found, status: 'closed' };
      }
    });
    if (!query) {
      throw new Error('Query not found');
    }
    return query;
  }

  async getPendingQueriesCount(signal?: AbortSignal): Promise<{ count: number }> {
    if (USE_MOCK) {
      return this.mockGetPendingQueriesCount();
    }

    const response = await apiClient.get<ApiResponse<{ count: number }>>(
      API_ENDPOINTS.crf.pendingQueriesCount,
      { signal }
    );
    return response.data;
  }

  private async mockGetPendingQueriesCount(): Promise<{ count: number }> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    let count = 0;
    mockCRFData.forEach((d: CRFData) => {
      if (d.queries) {
        count += d.queries.filter((q: DataQuery) => q.status === 'open').length;
      }
    });
    return { count };
  }
}

export const crfService = CRFService.getInstance();
export default crfService;
