import { create } from 'zustand';
import type { DrugBatch, DrugDispense, RestockRequest } from '../types';
import { mockDrugBatches, mockDrugDispenses, mockRestockRequests } from '../mock/data';
import { checkDrugStock } from '../services/calculationService';

interface DrugState {
  drugBatches: DrugBatch[];
  drugDispenses: DrugDispense[];
  restockRequests: RestockRequest[];
  loading: boolean;
  fetchDrugBatches: () => void;
  fetchDrugDispenses: () => void;
  fetchRestockRequests: () => void;
  getDrugBatchById: (id: string) => DrugBatch | undefined;
  addDrugBatch: (batch: Omit<DrugBatch, 'id' | 'status'>) => DrugBatch;
  updateDrugBatch: (id: string, updates: Partial<DrugBatch>) => void;
  dispenseDrug: (
    visitId: string,
    subjectId: string,
    drugBatchId: string,
    quantity: number,
    dispensedBy: string
  ) => { success: boolean; message: string; dispense?: DrugDispense };
  checkStockAndExpiry: (drugBatchId: string, quantity: number) => { canDispense: boolean; message: string };
  createRestockRequest: (drugBatchId: string, requestedQuantity: number, notes?: string) => RestockRequest;
  updateRestockRequest: (id: string, updates: Partial<RestockRequest>) => void;
  notifyPharmacy: (requestId: string) => void;
}

export const useDrugStore = create<DrugState>((set, get) => ({
  drugBatches: [],
  drugDispenses: [],
  restockRequests: [],
  loading: false,

  fetchDrugBatches: () => {
    const batches = mockDrugBatches.map(batch => {
      const result = checkDrugStock(batch);
      return { ...batch, status: result.status };
    });
    set({ drugBatches: batches, loading: false });
  },

  fetchDrugDispenses: () => {
    set({ drugDispenses: mockDrugDispenses, loading: false });
  },

  fetchRestockRequests: () => {
    set({ restockRequests: mockRestockRequests, loading: false });
  },

  getDrugBatchById: (id) => {
    return get().drugBatches.find(b => b.id === id);
  },

  addDrugBatch: (batchData) => {
    const result = checkDrugStock(batchData as DrugBatch);
    const newBatch: DrugBatch = {
      ...batchData,
      id: `db${Date.now()}`,
      status: result.status,
    };
    set((state) => ({
      drugBatches: [...state.drugBatches, newBatch],
    }));
    return newBatch;
  },

  updateDrugBatch: (id, updates) => {
    set((state) => ({
      drugBatches: state.drugBatches.map((b) => {
        if (b.id === id) {
          const updated = { ...b, ...updates };
          const result = checkDrugStock(updated);
          return { ...updated, status: result.status };
        }
        return b;
      }),
    }));
  },

  checkStockAndExpiry: (drugBatchId, quantity) => {
    const batch = get().drugBatches.find(b => b.id === drugBatchId);
    if (!batch) {
      return { canDispense: false, message: '药物批次不存在' };
    }

    const result = checkDrugStock(batch);
    
    if (!result.canDispense) {
      return { canDispense: false, message: result.message };
    }

    if (batch.quantity < quantity) {
      return { canDispense: false, message: `库存不足，当前库存：${batch.quantity}，需要：${quantity}` };
    }

    return { canDispense: true, message: '可以发药' };
  },

  dispenseDrug: (visitId, subjectId, drugBatchId, quantity, dispensedBy) => {
    const checkResult = get().checkStockAndExpiry(drugBatchId, quantity);
    if (!checkResult.canDispense) {
      return { success: false, message: checkResult.message };
    }

    const batch = get().drugBatches.find(b => b.id === drugBatchId);
    if (!batch) {
      return { success: false, message: '药物批次不存在' };
    }

    const newQuantity = batch.quantity - quantity;
    const newDispense: DrugDispense = {
      id: `dd${Date.now()}`,
      visitId,
      subjectId,
      drugBatchId,
      quantity,
      dispensedAt: new Date().toISOString(),
      dispensedBy,
    };

    const updatedBatch = { ...batch, quantity: newQuantity };
    const stockCheck = checkDrugStock(updatedBatch);

    set((state) => ({
      drugBatches: state.drugBatches.map((b) =>
        b.id === drugBatchId
          ? { ...b, quantity: newQuantity, status: stockCheck.status }
          : b
      ),
      drugDispenses: [...state.drugDispenses, newDispense],
    }));

    if (stockCheck.needsRestock) {
      get().createRestockRequest(drugBatchId, batch.warningThreshold * 2, '库存低于预警值，系统自动申请补货');
    }

    return { success: true, message: '发药成功', dispense: newDispense };
  },

  createRestockRequest: (drugBatchId, requestedQuantity, notes) => {
    const newRequest: RestockRequest = {
      id: `rr${Date.now()}`,
      drugBatchId,
      requestedQuantity,
      status: 'pending',
      requestedAt: new Date().toISOString(),
      notes,
    };

    set((state) => ({
      restockRequests: [...state.restockRequests, newRequest],
    }));

    get().notifyPharmacy(newRequest.id);

    return newRequest;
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
}));
