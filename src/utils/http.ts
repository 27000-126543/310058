import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../config/api';

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message: string;
  errorCode?: string;
  errors?: Record<string, string[]>;
}

class HttpClient {
  private instance: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.instance = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    this.instance.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        if (this.token) {
          config.headers.Authorization = `Bearer ${this.token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error) => {
        if (error.response?.status === 401) {
          this.token = null;
          localStorage.removeItem('token');
        }
        return Promise.reject(error);
      }
    );
  }

  setToken(token: string | null) {
    this.token = token;
  }

  getToken(): string | null {
    return this.token;
  }

  async request<T = any>(config: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response: AxiosResponse<ApiResponse<T>> = await this.instance.request(config);
      return response.data;
    } catch (error: any) {
      if (error.response?.data) {
        throw error.response.data;
      }
      throw {
        success: false,
        message: error.message || '网络请求失败',
        errorCode: 'NETWORK_ERROR',
      };
    }
  }

  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>({ ...config, method: 'GET', url });
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>({ ...config, method: 'POST', url, data });
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>({ ...config, method: 'PUT', url, data });
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>({ ...config, method: 'PATCH', url, data });
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>({ ...config, method: 'DELETE', url });
  }

  createAbortController(): AbortController {
    return new AbortController();
  }

  withRetry<T>(
    fn: (signal?: AbortSignal) => Promise<T>,
    maxRetries: number = 3,
    delay: number = 1000
  ): (signal?: AbortSignal) => Promise<T> {
    return async (signal?: AbortSignal) => {
      let lastError: any;
      for (let i = 0; i < maxRetries; i++) {
        try {
          return await fn(signal);
        } catch (error: any) {
          lastError = error;
          if (i < maxRetries - 1 && !error.errorCode?.includes('VALIDATION')) {
            await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)));
          } else {
            throw error;
          }
        }
      }
      throw lastError;
    };
  }
}

export const http = new HttpClient();
