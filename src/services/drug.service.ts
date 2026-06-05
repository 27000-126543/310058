import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK } from '../config/api';
import type { DrugBatch, DrugDispense, RestockRequest } from '../types';
import { mockDrugBatches, mockDrugDispenses, mockRestockRequests } from '../mock/data';
import { checkDrugStock } from './calculationService';

export interface DispenseDrugRequest {
  visitId: string;
  subjectId: string;
  drugBatchId: string;
  quantity: number;
  dispensedBy: string;
  notes?: string;
}

export interface CreateRestockRequest {
  drugBatchId: string;
  requestedQuantity: number;
  notes?: string;
}

export interface StockCheckResult {
  canDispense: boolean;
  message: string;
  currentQuantity: number;
  warningThreshold: number;
  needsRestock: boolean;
}

class DrugService {
  async getDrugBatches(signal?: AbortSignal): Promise<ApiResponse<DrugBatch[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const batches = mockDrugBatches.map(batch => {
            const result = checkDrugStock(batch);
            return { ...batch, status: result.status };
          });
          resolve({
            success: true,
            data: batches,
            message: '获取药物批次成功',
          });
        }, 300);
      });
    }
    return http.get<DrugBatch[]>(API_ENDPOINTS.drugs.batches, { signal });
  }

  async getDrugBatchById(id: string, signal?: AbortSignal): Promise<ApiResponse<DrugBatch>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const batch = mockDrugBatches.find(b => b.id === id);
          if (batch) {
            const result = checkDrugStock(batch);
            resolve({
              success: true,
              data: { ...batch, status: result.status },
              message: '获取药物批次详情成功',
            });
          } else {
            reject({
              success: false,
              message: '药物批次不存在',
              errorCode: 'BATCH_NOT_FOUND',
            });
          }
        }, 200);
      });
    }
    return http.get<DrugBatch>(API_ENDPOINTS.drugs.getBatchById(id), { signal });
  }

  async createDrugBatch(data: Omit<DrugBatch, 'id' | 'status'>): Promise<ApiResponse<DrugBatch>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const result = checkDrugStock(data as DrugBatch);
          const newBatch: DrugBatch = {
            ...data,
            id: `db${Date.now()}`,
            status: result.status,
          };
          resolve({
            success: true,
            data: newBatch,
            message: '创建药物批次成功',
          });
        }, 500);
      });
    }
    return http.post<DrugBatch>(API_ENDPOINTS.drugs.batches, data);
  }

  async updateDrugBatch(id: string, data: Partial<DrugBatch>): Promise<ApiResponse<DrugBatch>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const batch = mockDrugBatches.find(b => b.id === id);
          if (batch) {
            const updated = { ...batch, ...data };
            const result = checkDrugStock(updated);
            resolve({
              success: true,
              data: { ...updated, status: result.status },
              message: '更新药物批次成功',
            });
          } else {
            reject({
              success: false,
              message: '药物批次不存在',
              errorCode: 'BATCH_NOT_FOUND',
            });
          }
        }, 300);
      });
    }
    return http.put<DrugBatch>(API_ENDPOINTS.drugs.getBatchById(id), data);
  }

  async checkStock(drugBatchId: string, quantity: number): Promise<ApiResponse<StockCheckResult>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const batch = mockDrugBatches.find(b => b.id === drugBatchId);
          if (!batch) {
            resolve({
              success: true,
              data: {
                canDispense: false,
                message: '药物批次不存在',
                currentQuantity: 0,
                warningThreshold: 0,
                needsRestock: false,
              },
              message: '检查库存成功',
            });
            return;
          }

          const result = checkDrugStock(batch);
          
          if (!result.canDispense) {
            resolve({
              success: true,
              data: {
                canDispense: false,
                message: result.message,
                currentQuantity: batch.quantity,
                warningThreshold: batch.warningThreshold,
                needsRestock: result.needsRestock,
              },
              message: '检查库存成功',
            });
            return;
          }

          if (batch.quantity < quantity) {
            resolve({
              success: true,
              data: {
                canDispense: false,
                message: `库存不足，当前库存：${batch.quantity}，需要：${quantity}`,
                currentQuantity: batch.quantity,
                warningThreshold: batch.warningThreshold,
                needsRestock: result.needsRestock,
              },
              message: '检查库存成功',
            });
            return;
          }

          resolve({
            success: true,
            data: {
              canDispense: true,
              message: '可以发药',
              currentQuantity: batch.quantity,
              warningThreshold: batch.warningThreshold,
              needsRestock: result.needsRestock,
            },
            message: '检查库存成功',
          });
        }, 200);
      });
    }
    return http.post<StockCheckResult>(API_ENDPOINTS.drugs.checkStock(drugBatchId), { quantity });
  }

  async dispenseDrug(data: DispenseDrugRequest): Promise<ApiResponse<DrugDispense>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const newDispense: DrugDispense = {
            id: `dd${Date.now()}`,
            visitId: data.visitId,
            subjectId: data.subjectId,
            drugBatchId: data.drugBatchId,
            quantity: data.quantity,
            dispensedAt: new Date().toISOString(),
            dispensedBy: data.dispensedBy,
            notes: data.notes,
          };
          resolve({
            success: true,
            data: newDispense,
            message: '发药成功',
          });
        }, 500);
      });
    }
    return http.post<DrugDispense>(API_ENDPOINTS.drugs.dispense, data);
  }

  async getDrugDispenses(signal?: AbortSignal): Promise<ApiResponse<DrugDispense[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: mockDrugDispenses,
            message: '获取发药记录成功',
          });
        }, 300);
      });
    }
    return http.get<DrugDispense[]>(API_ENDPOINTS.drugs.dispenses, { signal });
  }

  async getRestockRequests(signal?: AbortSignal): Promise<ApiResponse<RestockRequest[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: mockRestockRequests,
            message: '获取补货申请成功',
          });
        }, 300);
      });
    }
    return http.get<RestockRequest[]>(API_ENDPOINTS.drugs.restockRequests, { signal });
  }

  async createRestockRequest(data: CreateRestockRequest): Promise<ApiResponse<RestockRequest>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const newRequest: RestockRequest = {
            id: `rr${Date.now()}`,
            drugBatchId: data.drugBatchId,
            requestedQuantity: data.requestedQuantity,
            status: 'pending',
            requestedAt: new Date().toISOString(),
            notes: data.notes,
          };
          resolve({
            success: true,
            data: newRequest,
            message: '创建补货申请成功',
          });
        }, 500);
      });
    }
    return http.post<RestockRequest>(API_ENDPOINTS.drugs.restockRequests, data);
  }

  async approveRestockRequest(id: string): Promise<ApiResponse<RestockRequest>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as RestockRequest,
            message: '批准补货申请成功',
          });
        }, 300);
      });
    }
    return http.put<RestockRequest>(API_ENDPOINTS.drugs.approveRestock(id));
  }

  async rejectRestockRequest(id: string, reason: string): Promise<ApiResponse<RestockRequest>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as RestockRequest,
            message: '拒绝补货申请成功',
          });
        }, 300);
      });
    }
    return http.put<RestockRequest>(API_ENDPOINTS.drugs.rejectRestock(id), { reason });
  }
}

export const drugService = new DrugService();
