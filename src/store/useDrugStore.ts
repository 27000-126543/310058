import { create } from 'zustand';
import type { DrugBatch, DrugDispense, RestockRequest } from '../types';
import { drugService, StockCheckResult } from '../services/drug.service';

interface DrugState {
  drugBatches: DrugBatch[];
  drugDispenses: DrugDispense[];
  restockRequests: RestockRequest[];
  loading: boolean;
  error: string | null;
  fetchDrugBatches: (signal?: AbortSignal) => Promise<void>;
  fetchDrugDispenses: (signal?: AbortSignal) => Promise<void>;
  fetchRestockRequests: (signal?: AbortSignal) => Promise<void>;
  getDrugBatchById: (id: string) => DrugBatch | undefined;
  createDrugBatch: (batch: Omit<DrugBatch, 'id' | 'status'>) => Promise<DrugBatch | null>;
  addDrugBatch: (batch: Omit<DrugBatch, 'id' | 'status'>) => Promise<DrugBatch | null>;
  updateDrugBatch: (id: string, updates: Partial<DrugBatch>) => Promise<void>;
  dispenseDrug: (
    visitId: string,
    subjectId: string,
    drugBatchId: string,
    quantity: number,
    dispensedBy: string,
    notes?: string
  ) => Promise<{ success: boolean; message: string; dispense?: DrugDispense }>;
  checkStock: (drugBatchId: string, quantity: number) => Promise<StockCheckResult | null>;
  checkStockAndExpiry: (drugBatchId: string, quantity: number) => Promise<{ canDispense: boolean; message: string }>;
  createRestockRequest: (drugBatchId: string, requestedQuantity: number, notes?: string) => Promise<RestockRequest | null>;
  updateRestockRequest: (id: string, updates: Partial<RestockRequest>) => void;
  approveRestockRequest: (id: string) => Promise<boolean>;
  rejectRestockRequest: (id: string, reason: string) => Promise<boolean>;
  notifyPharmacy: (requestId: string) => void;
  clearError: () => void;
}

export const useDrugStore = create<DrugState>((set, get) => ({
  drugBatches: [],
  drugDispenses: [],
  restockRequests: [],
  loading: false,
  error: null,

  fetchDrugBatches: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await drugService.getDrugBatches(signal);
      if (response.success) {
        set({ drugBatches: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取药物批次失败',
        loading: false,
      });
    }
  },

  fetchDrugDispenses: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await drugService.getDrugDispenses(signal);
      if (response.success) {
        set({ drugDispenses: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取发药记录失败',
        loading: false,
      });
    }
  },

  fetchRestockRequests: async (signal?: AbortSignal) => {
    set({ loading: true, error: null });
    try {
      const response = await drugService.getRestockRequests(signal);
      if (response.success) {
        set({ restockRequests: response.data, loading: false });
      }
    } catch (error: any) {
      set({
        error: error.message || '获取补货申请失败',
        loading: false,
      });
    }
  },

  getDrugBatchById: (id) => {
    return get().drugBatches.find(b => b.id === id);
  },

  createDrugBatch: async (batchData) => {
    set({ loading: true, error: null });
    try {
      const response = await drugService.createDrugBatch(batchData);
      if (response.success) {
        set((state) => ({
          drugBatches: [...state.drugBatches, response.data],
          loading: false,
        }));
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '创建药物批次失败',
        loading: false,
      });
    }
    return null;
  },

  addDrugBatch: async (batchData) => {
    return get().createDrugBatch(batchData);
  },

  updateDrugBatch: async (id, updates) => {
    const originalBatches = get().drugBatches;
    
    set((state) => ({
      drugBatches: state.drugBatches.map((b) =>
        b.id === id ? { ...b, ...updates } : b
      ),
    }));

    try {
      const response = await drugService.updateDrugBatch(id, updates);
      if (response.success) {
        set((state) => ({
          drugBatches: state.drugBatches.map((b) =>
            b.id === id ? response.data : b
          ),
        }));
      }
    } catch (error: any) {
      set({
        drugBatches: originalBatches,
        error: error.message || '更新药物批次失败',
      });
    }
  },

  checkStock: async (drugBatchId, quantity) => {
    try {
      const response = await drugService.checkStock(drugBatchId, quantity);
      if (response.success) {
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '检查库存失败',
      });
    }
    return null;
  },

  checkStockAndExpiry: async (drugBatchId, quantity) => {
    const result = await get().checkStock(drugBatchId, quantity);
    if (result) {
      return { canDispense: result.canDispense, message: result.message };
    }
    return { canDispense: false, message: '检查库存失败' };
  },

  dispenseDrug: async (visitId, subjectId, drugBatchId, quantity, dispensedBy, notes) => {
    const checkResult = await get().checkStock(drugBatchId, quantity);
    if (!checkResult || !checkResult.canDispense) {
      return { success: false, message: checkResult?.message || '无法发药' };
    }

    set({ loading: true, error: null });
    try {
      const response = await drugService.dispenseDrug({
        visitId,
        subjectId,
        drugBatchId,
        quantity,
        dispensedBy,
        notes,
      });
      if (response.success) {
        const batch = get().drugBatches.find(b => b.id === drugBatchId);
        const newQuantity = batch ? batch.quantity - quantity : 0;
        
        set((state) => ({
          drugBatches: state.drugBatches.map((b) =>
            b.id === drugBatchId
              ? { ...b, quantity: newQuantity }
              : b
          ),
          drugDispenses: [...state.drugDispenses, response.data],
          loading: false,
        }));

        if (checkResult.needsRestock) {
          await get().createRestockRequest(drugBatchId, (batch?.warningThreshold || 50) * 2, '库存低于预警值，系统自动申请补货');
        }

        return { success: true, message: '发药成功', dispense: response.data };
      }
    } catch (error: any) {
      set({
        error: error.message || '发药失败',
        loading: false,
      });
    }
    return { success: false, message: '发药失败' };
  },

  createRestockRequest: async (drugBatchId, requestedQuantity, notes) => {
    try {
      const response = await drugService.createRestockRequest({ drugBatchId, requestedQuantity, notes });
      if (response.success) {
        set((state) => ({
          restockRequests: [...state.restockRequests, response.data],
        }));
        get().notifyPharmacy(response.data.id);
        return response.data;
      }
    } catch (error: any) {
      set({
        error: error.message || '创建补货申请失败',
      });
    }
    return null;
  },

  approveRestockRequest: async (id) => {
    try {
      const response = await drugService.approveRestockRequest(id);
      if (response.success) {
        set((state) => ({
          restockRequests: state.restockRequests.map((r) =>
            r.id === id
              ? { ...r, status: 'approved' as const, approvedAt: new Date().toISOString() }
              : r
          ),
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '批准补货申请失败',
      });
    }
    return false;
  },

  rejectRestockRequest: async (id, reason) => {
    try {
      const response = await drugService.rejectRestockRequest(id, reason);
      if (response.success) {
        set((state) => ({
          restockRequests: state.restockRequests.map((r) =>
            r.id === id
              ? { ...r, status: 'rejected' as const }
              : r
          ),
        }));
        return true;
      }
    } catch (error: any) {
      set({
        error: error.message || '拒绝补货申请失败',
      });
    }
    return false;
  },

  updateRestockRequest: (id, updates) => {
    set((state) => ({
      restockRequests: state.restockRequests.map((r) =>
        r.id === id
          ? {
              ...r,
              ...updates,
              approvedAt: updates.status === 'approved' ? new Date().toISOString() : r.approvedAt,
            }
          : r
      ),
    }));
  },

  notifyPharmacy: (requestId) => {
    const request = get().restockRequests.find(r => r.id === requestId);
    if (request) {
      const batch = get().drugBatches.find(b => b.id === request.drugBatchId);
      console.log(`通知药房：${batch?.drugName || '药物'} 需要补货 ${request.requestedQuantity} 单位`);
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));
