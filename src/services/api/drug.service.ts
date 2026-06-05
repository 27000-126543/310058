import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  PaginatedResponse,
  DrugBatchFilters,
  CreateDrugBatchRequest,
  UpdateDrugBatchRequest,
  DispenseDrugRequest,
  DrugDispenseFilters,
  RestockRequestFilters,
  CreateRestockRequestRequest,
  RejectRestockRequestRequest,
  DrugBatch,
  DrugDispense,
  RestockRequest,
  StockCheckResult,
} from './types';
import { mockDrugBatches } from '../../mock/data';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

class DrugService {
  private static instance: DrugService;

  private constructor() {}

  public static getInstance(): DrugService {
    if (!DrugService.instance) {
      DrugService.instance = new DrugService();
    }
    return DrugService.instance;
  }

  async getDrugBatches(filters?: DrugBatchFilters): Promise<PaginatedResponse<DrugBatch>> {
    if (USE_MOCK) {
      return this.mockGetDrugBatches(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<DrugBatch>>>(
      API_ENDPOINTS.drugs.batches,
      { params: filters }
    );
    return response.data;
  }

  private async mockGetDrugBatches(filters?: DrugBatchFilters): Promise<PaginatedResponse<DrugBatch>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    let filteredBatches = [...mockDrugBatches];

    if (filters?.projectId) {
      filteredBatches = filteredBatches.filter((d: DrugBatch) => d.projectId === filters.projectId);
    }
    if (filters?.status) {
      filteredBatches = filteredBatches.filter((d: DrugBatch) => d.status === filters.status);
    }

    return {
      items: filteredBatches.slice((page - 1) * pageSize, page * pageSize),
      total: filteredBatches.length,
      page,
      pageSize,
      totalPages: Math.ceil(filteredBatches.length / pageSize),
      hasNext: page < Math.ceil(filteredBatches.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getDrugBatchById(id: string): Promise<DrugBatch> {
    if (USE_MOCK) {
      return this.mockGetDrugBatchById(id);
    }

    const response = await apiClient.get<ApiResponse<DrugBatch>>(API_ENDPOINTS.drugs.batchDetail(id));
    return response.data;
  }

  private async mockGetDrugBatchById(id: string): Promise<DrugBatch> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const batch = mockDrugBatches.find((d: DrugBatch) => d.id === id);
    if (!batch) {
      throw new Error('Drug batch not found');
    }
    return batch;
  }

  async createDrugBatch(data: CreateDrugBatchRequest): Promise<DrugBatch> {
    if (USE_MOCK) {
      return this.mockCreateDrugBatch(data);
    }

    const response = await apiClient.post<ApiResponse<DrugBatch>>(
      API_ENDPOINTS.drugs.createBatch,
      data
    );
    return response.data;
  }

  private async mockCreateDrugBatch(data: CreateDrugBatchRequest): Promise<DrugBatch> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      status: 'normal',
      receivedDate: new Date().toISOString(),
    } as DrugBatch;
  }

  async updateDrugBatch(id: string, data: UpdateDrugBatchRequest): Promise<DrugBatch> {
    if (USE_MOCK) {
      return this.mockUpdateDrugBatch(id, data);
    }

    const response = await apiClient.put<ApiResponse<DrugBatch>>(
      API_ENDPOINTS.drugs.updateBatch(id),
      data
    );
    return response.data;
  }

  private async mockUpdateDrugBatch(id: string, data: UpdateDrugBatchRequest): Promise<DrugBatch> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const batch = mockDrugBatches.find((d: DrugBatch) => d.id === id);
    if (!batch) {
      throw new Error('Drug batch not found');
    }
    return { ...batch, ...data };
  }

  async dispenseDrug(data: DispenseDrugRequest): Promise<DrugDispense> {
    if (USE_MOCK) {
      return this.mockDispenseDrug(data);
    }

    const response = await apiClient.post<ApiResponse<DrugDispense>>(
      API_ENDPOINTS.drugs.dispense,
      data
    );
    return response.data;
  }

  private async mockDispenseDrug(data: DispenseDrugRequest): Promise<DrugDispense> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      dispensedAt: new Date().toISOString(),
      dispensedBy: 'current-user',
    };
  }

  async checkStock(drugBatchId: string, quantity: number): Promise<StockCheckResult> {
    if (USE_MOCK) {
      return this.mockCheckStock(drugBatchId, quantity);
    }

    const response = await apiClient.get<ApiResponse<StockCheckResult>>(
      API_ENDPOINTS.drugs.checkStock(drugBatchId),
      { params: { quantity } }
    );
    return response.data;
  }

  private async mockCheckStock(drugBatchId: string, quantity: number): Promise<StockCheckResult> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const batch = mockDrugBatches.find((d: DrugBatch) => d.id === drugBatchId);
    const currentStock = batch?.quantity || 100;
    const warningThreshold = batch?.warningThreshold || 20;

    return {
      drugBatchId,
      currentStock,
      requestedQuantity: quantity,
      isSufficient: currentStock >= quantity,
      warningThreshold,
      isLowStock: currentStock <= warningThreshold,
    };
  }

  async getDrugDispenses(filters?: DrugDispenseFilters): Promise<PaginatedResponse<DrugDispense>> {
    if (USE_MOCK) {
      return this.mockGetDrugDispenses(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<DrugDispense>>>(
      API_ENDPOINTS.drugs.dispenses,
      { params: filters }
    );
    return response.data;
  }

  private async mockGetDrugDispenses(
    filters?: DrugDispenseFilters
  ): Promise<PaginatedResponse<DrugDispense>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;

    const mockDispenses: DrugDispense[] = [
      {
        id: 'd1',
        visitId: 'v1',
        subjectId: 's1',
        drugBatchId: 'db1',
        quantity: 10,
        dispensedAt: '2024-01-15T10:00:00Z',
        dispensedBy: 'Dr. Wang',
      },
      {
        id: 'd2',
        visitId: 'v2',
        subjectId: 's2',
        drugBatchId: 'db1',
        quantity: 10,
        dispensedAt: '2024-01-16T11:00:00Z',
        dispensedBy: 'Dr. Li',
      },
    ];

    return {
      items: mockDispenses.slice((page - 1) * pageSize, page * pageSize),
      total: mockDispenses.length,
      page,
      pageSize,
      totalPages: Math.ceil(mockDispenses.length / pageSize),
      hasNext: page < Math.ceil(mockDispenses.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async getRestockRequests(filters?: RestockRequestFilters): Promise<PaginatedResponse<RestockRequest>> {
    if (USE_MOCK) {
      return this.mockGetRestockRequests(filters);
    }

    const response = await apiClient.get<ApiResponse<PaginatedResponse<RestockRequest>>>(
      API_ENDPOINTS.drugs.restockRequests,
      { params: filters }
    );
    return response.data;
  }

  private async mockGetRestockRequests(
    filters?: RestockRequestFilters
  ): Promise<PaginatedResponse<RestockRequest>> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;

    const mockRequests: RestockRequest[] = [
      {
        id: 'rr1',
        drugBatchId: 'db1',
        requestedQuantity: 100,
        status: 'pending',
        requestedAt: '2024-01-20T09:00:00Z',
        notes: '库存不足，请尽快补货',
      },
      {
        id: 'rr2',
        drugBatchId: 'db2',
        requestedQuantity: 200,
        status: 'approved',
        requestedAt: '2024-01-18T14:00:00Z',
        approvedAt: '2024-01-19T10:00:00Z',
      },
    ];

    return {
      items: mockRequests.slice((page - 1) * pageSize, page * pageSize),
      total: mockRequests.length,
      page,
      pageSize,
      totalPages: Math.ceil(mockRequests.length / pageSize),
      hasNext: page < Math.ceil(mockRequests.length / pageSize),
      hasPrev: page > 1,
    };
  }

  async createRestockRequest(data: CreateRestockRequestRequest): Promise<RestockRequest> {
    if (USE_MOCK) {
      return this.mockCreateRestockRequest(data);
    }

    const response = await apiClient.post<ApiResponse<RestockRequest>>(
      API_ENDPOINTS.drugs.createRestockRequest,
      data
    );
    return response.data;
  }

  private async mockCreateRestockRequest(
    data: CreateRestockRequestRequest
  ): Promise<RestockRequest> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      ...data,
      id: Date.now().toString(),
      status: 'pending',
      requestedAt: new Date().toISOString(),
    };
  }

  async approveRestockRequest(id: string): Promise<RestockRequest> {
    if (USE_MOCK) {
      return this.mockApproveRestockRequest(id);
    }

    const response = await apiClient.post<ApiResponse<RestockRequest>>(
      API_ENDPOINTS.drugs.approveRestockRequest(id)
    );
    return response.data;
  }

  private async mockApproveRestockRequest(id: string): Promise<RestockRequest> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id,
      drugBatchId: 'db1',
      requestedQuantity: 100,
      status: 'approved',
      requestedAt: '2024-01-20T09:00:00Z',
      approvedAt: new Date().toISOString(),
    };
  }

  async rejectRestockRequest(id: string, reason: string): Promise<RestockRequest> {
    if (USE_MOCK) {
      return this.mockRejectRestockRequest(id, reason);
    }

    const response = await apiClient.post<ApiResponse<RestockRequest>>(
      API_ENDPOINTS.drugs.rejectRestockRequest(id),
      { reason } as RejectRestockRequestRequest
    );
    return response.data;
  }

  private async mockRejectRestockRequest(id: string, reason: string): Promise<RestockRequest> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      id,
      drugBatchId: 'db1',
      requestedQuantity: 100,
      status: 'rejected',
      requestedAt: '2024-01-20T09:00:00Z',
      notes: reason,
    };
  }
}

export const drugService = DrugService.getInstance();
export default drugService;
