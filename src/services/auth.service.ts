import { http, ApiResponse } from '../utils/http';
import { API_ENDPOINTS, USE_MOCK } from '../config/api';
import type { User } from '../types';
import { mockUsers } from '../mock/data';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: Omit<User, 'password'>;
}

class AuthService {
  async login(data: LoginRequest): Promise<ApiResponse<LoginResponse>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const user = mockUsers.find(u => u.email === data.email);
          if (user) {
            resolve({
              success: true,
              data: {
                token: `mock-token-${Date.now()}`,
                user: user as Omit<User, 'password'>,
              },
              message: '登录成功',
            });
          } else {
            reject({
              success: false,
              message: '邮箱或密码错误',
              errorCode: 'INVALID_CREDENTIALS',
            });
          }
        }, 500);
      });
    }
    return http.post<LoginResponse>(API_ENDPOINTS.auth.login, data);
  }

  async logout(): Promise<ApiResponse<null>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            success: true,
            data: null,
            message: '登出成功',
          });
        }, 200);
      });
    }
    return http.post<null>(API_ENDPOINTS.auth.logout);
  }

  async getCurrentUser(): Promise<ApiResponse<Omit<User, 'password'>>> {
    if (USE_MOCK) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          const token = localStorage.getItem('token');
          if (token) {
            const user = JSON.parse(localStorage.getItem('user') || 'null');
            if (user) {
              resolve({
                success: true,
                data: user,
                message: '获取用户信息成功',
              });
            } else {
              reject({
                success: false,
                message: '用户未认证',
                errorCode: 'UNAUTHORIZED',
              });
            }
          } else {
            reject({
              success: false,
              message: '用户未认证',
              errorCode: 'UNAUTHORIZED',
            });
          }
        }, 200);
      });
    }
    return http.get<Omit<User, 'password'>>(API_ENDPOINTS.auth.me);
  }

  async register(data: { name: string; email: string; password: string; role: string }): Promise<ApiResponse<User>> {
    if (USE_MOCK) {
      return new Promise((resolve) => {
        setTimeout(() => {
          const newUser: User = {
            id: `u${Date.now()}`,
            name: data.name,
            email: data.email,
            role: data.role as any,
            status: 'active',
            createdAt: new Date().toISOString(),
          };
          resolve({
            success: true,
            data: newUser,
            message: '注册成功',
          });
        }, 500);
      });
    }
    return http.post<User>(API_ENDPOINTS.auth.register, data);
  }
}

export const authService = new AuthService();
