import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

const TOKEN_KEY = 'auth_token';
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

class ApiClient {
  private static instance: ApiClient;
  private axiosInstance: AxiosInstance;
  private pendingRequests: Map<string, AbortController> = new Map();

  private constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  public static getInstance(): ApiClient {
    if (!ApiClient.instance) {
      ApiClient.instance = new ApiClient();
    }
    return ApiClient.instance;
  }

  private setupInterceptors(): void {
    this.axiosInstance.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = this.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        const requestKey = this.generateRequestKey(config);
        if (this.pendingRequests.has(requestKey)) {
          const controller = this.pendingRequests.get(requestKey);
          controller?.abort();
        }

        const abortController = new AbortController();
        config.signal = abortController.signal;
        this.pendingRequests.set(requestKey, abortController);

        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    this.axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => {
        const requestKey = this.generateRequestKey(response.config);
        this.pendingRequests.delete(requestKey);

        return this.handleResponse(response);
      },
      (error) => {
        if (error.config) {
          const requestKey = this.generateRequestKey(error.config);
          this.pendingRequests.delete(requestKey);
        }

        return this.handleError(error);
      }
    );
  }

  private generateRequestKey(config: InternalAxiosRequestConfig): string {
    return `${config.method}-${config.url}-${JSON.stringify(config.params || {})}`;
  }

  private handleResponse(response: AxiosResponse) {
    return response.data;
  }

  private handleError(error: any): Promise<never> {
    if (axios.isCancel(error)) {
      return Promise.reject({ message: 'Request cancelled', code: 'CANCELLED' });
    }

    const status = error.response?.status;
    const message = error.response?.data?.message || error.message || 'Unknown error';

    if (status === 401) {
      this.clearToken();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      return Promise.reject({ message: 'Token expired, please login again', code: 'TOKEN_EXPIRED' });
    }

    if (status === 403) {
      return Promise.reject({ message: 'Permission denied', code: 'FORBIDDEN' });
    }

    if (status === 404) {
      return Promise.reject({ message: 'Resource not found', code: 'NOT_FOUND' });
    }

    if (status >= 500) {
      return Promise.reject({ message: 'Server error', code: 'SERVER_ERROR' });
    }

    return Promise.reject({ message, code: status?.toString() || 'UNKNOWN_ERROR' });
  }

  private getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  }

  public saveToken(token: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token);
    }
  }

  public clearToken(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  public cancelAllRequests(): void {
    this.pendingRequests.forEach((controller) => {
      controller.abort();
    });
    this.pendingRequests.clear();
  }

  public cancelRequest(url: string, method: string = 'get'): void {
    const requestKey = `${method}-${url}`;
    const controller = this.pendingRequests.get(requestKey);
    if (controller) {
      controller.abort();
      this.pendingRequests.delete(requestKey);
    }
  }

  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.axiosInstance.get(url, config);
  }

  public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.axiosInstance.post(url, data, config);
  }

  public async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.axiosInstance.put(url, data, config);
  }

  public async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.axiosInstance.patch(url, data, config);
  }

  public async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.axiosInstance.delete(url, config);
  }

  public getAxiosInstance(): AxiosInstance {
    return this.axiosInstance;
  }
}

export const apiClient = ApiClient.getInstance();
export default apiClient;
