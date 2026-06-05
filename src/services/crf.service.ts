import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK } from '../config/api';
import type { CRFData, DataQuery } from '../types';
import { mockCRFData } from '../mock/data';
import { calculateBaselineDiff } from './calculationService';

export interface CreateCRFDataRequest {
  visitId: string;
  subjectId: string;
  formId: string;
  formName: string;
  formData: Record<string, any>;
  baselineData: Record<string, any>;
  submittedBy: string;
}

export interface UpdateCRFDataRequest {
  formData: Record<string, any>;
  baselineData: Record<string, any>;
}

export interface CreateQueryRequest {
  crfDataId: string;
  fieldName: string;
  question: string;
}

class CRFService {
  async getCRFData(signal?: AbortSignal): Promise<ApiResponse<CRFData[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: mockCRFData,
            message: '获取CRF数据成功',
          });
        }, 300);
      });
    }
    return http.get<CRFData[]>(API_ENDPOINTS.crf.base, { signal });
  }

  async getCRFDataById(id: string, signal?: AbortSignal): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const crf = mockCRFData.find(c => c.id === id);
          if (crf) {
            resolve({
              success: true,
              data: crf,
              message: '获取CRF数据详情成功',
            });
          } else {
            reject({
              success: false,
              message: 'CRF数据不存在',
              errorCode: 'CRF_NOT_FOUND',
            });
          }
        }, 200);
      });
    }
    return http.get<CRFData>(API_ENDPOINTS.crf.getById(id), { signal });
  }

  async createCRFData(data: CreateCRFDataRequest): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const baselineDiff = calculateBaselineDiff(data.formData, data.baselineData);
          
          const queries: DataQuery[] = [];
          Object.entries(baselineDiff).forEach(([field, diff]) => {
            if (diff.isAbnormal) {
              queries.push({
                id: `q${Date.now()}-${field}`,
                crfDataId: '',
                fieldName: field,
                question: `${field}较基线${diff.percentChange > 0 ? '升高' : '降低'}${Math.abs(diff.percentChange).toFixed(2)}%，请确认数值并解释原因`,
                status: 'open',
                createdAt: new Date().toISOString(),
                deadline: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
              });
            }
          });

          const newCRFData: CRFData = {
            id: `crf${Date.now()}`,
            visitId: data.visitId,
            subjectId: data.subjectId,
            formId: data.formId,
            formName: data.formName,
            formData: data.formData,
            baselineDiff,
            queries: queries.map(q => ({ ...q, crfDataId: `crf${Date.now()}` })),
            submittedAt: new Date().toISOString(),
            submittedBy: data.submittedBy,
            isLocked: false,
          };
          resolve({
            success: true,
            data: newCRFData,
            message: '创建CRF数据成功',
          });
        }, 500);
      });
    }
    return http.post<CRFData>(API_ENDPOINTS.crf.base, data);
  }

  async updateCRFData(id: string, data: UpdateCRFDataRequest): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const crf = mockCRFData.find(c => c.id === id);
          if (crf) {
            const baselineDiff = calculateBaselineDiff(data.formData, data.baselineData);
            resolve({
              success: true,
              data: { ...crf, formData: data.formData, baselineDiff },
              message: '更新CRF数据成功',
            });
          } else {
            reject({
              success: false,
              message: 'CRF数据不存在',
              errorCode: 'CRF_NOT_FOUND',
            });
          }
        }, 300);
      });
    }
    return http.put<CRFData>(API_ENDPOINTS.crf.getById(id), data);
  }

  async submitCRFData(id: string): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as CRFData,
            message: '提交CRF数据成功',
          });
        }, 300);
      });
    }
    return http.put<CRFData>(API_ENDPOINTS.crf.submit(id));
  }

  async verifyCRFData(id: string): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as CRFData,
            message: '验证CRF数据成功',
          });
        }, 300);
      });
    }
    return http.put<CRFData>(API_ENDPOINTS.crf.verify(id));
  }

  async lockCRFData(id: string, reason: string): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as CRFData,
            message: '锁定CRF数据成功',
          });
        }, 300);
      });
    }
    return http.put<CRFData>(API_ENDPOINTS.crf.lock(id), { reason });
  }

  async unlockCRFData(id: string): Promise<ApiResponse<CRFData>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as CRFData,
            message: '解锁CRF数据成功',
          });
        }, 300);
      });
    }
    return http.put<CRFData>(API_ENDPOINTS.crf.unlock(id));
  }

  async getQueries(signal?: AbortSignal): Promise<ApiResponse<DataQuery[]>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const queries: DataQuery[] = [];
          mockCRFData.forEach(crf => {
            queries.push(...crf.queries);
          });
          resolve({
            success: true,
            data: queries,
            message: '获取Query列表成功',
          });
        }, 300);
      });
    }
    return http.get<DataQuery[]>(API_ENDPOINTS.crf.queries, { signal });
  }

  async createQuery(data: CreateQueryRequest): Promise<ApiResponse<DataQuery>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const newQuery: DataQuery = {
            id: `q${Date.now()}`,
            crfDataId: data.crfDataId,
            fieldName: data.fieldName,
            question: data.question,
            status: 'open',
            createdAt: new Date().toISOString(),
            deadline: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          };
          resolve({
            success: true,
            data: newQuery,
            message: '创建Query成功',
          });
        }, 500);
      });
    }
    return http.post<DataQuery>(API_ENDPOINTS.crf.queries, data);
  }

  async respondToQuery(id: string, response: string): Promise<ApiResponse<DataQuery>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as DataQuery,
            message: '回复Query成功',
          });
        }, 300);
      });
    }
    return http.put<DataQuery>(API_ENDPOINTS.crf.respondToQuery(id), { response });
  }

  async resolveQuery(id: string): Promise<ApiResponse<DataQuery>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as DataQuery,
            message: '解决Query成功',
          });
        }, 300);
      });
    }
    return http.put<DataQuery>(API_ENDPOINTS.crf.resolveQuery(id));
  }

  async closeQuery(id: string): Promise<ApiResponse<DataQuery>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: {} as DataQuery,
            message: '关闭Query成功',
          });
        }, 300);
      });
    }
    return http.put<DataQuery>(API_ENDPOINTS.crf.closeQuery(id));
  }

  async getPendingQueriesCount(): Promise<ApiResponse<number>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          let count = 0;
          mockCRFData.forEach(crf => {
            count += crf.queries.filter(q => q.status === 'open').length;
          });
          resolve({
            success: true,
            data: count,
            message: '获取待处理Query数量成功',
          });
        }, 200);
      });
    }
    return http.get<number>(API_ENDPOINTS.crf.pendingQueriesCount);
  }
}

export const crfService = new CRFService();
