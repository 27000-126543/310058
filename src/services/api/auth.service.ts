import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiResponse,
  LoginRequest,
  LoginResponse,
  ChangePasswordRequest,
  User,
} from './types';


const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const TOKEN_KEY = 'auth_token';

class AuthService {
  private static instance: AuthService;

  private constructor() {}

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    if (USE_MOCK) {
      return this.mockLogin(email, password);
    }

    const response = await apiClient.post<ApiResponse<LoginResponse>>(
      API_ENDPOINTS.auth.login,
      { email, password } as LoginRequest
    );
    return response.data;
  }

  private async mockLogin(email: string, password: string): Promise<LoginResponse> {
    await new Promise((resolve) => setTimeout(resolve, 500));

    if (email === 'admin@example.com' && password === 'admin123') {
      const mockUser: User = {
        id: '1',
        name: 'Admin User',
        role: 'admin',
        email: 'admin@example.com',
        status: 'active',
        createdAt: '2024-01-01T00:00:00Z',
      };
      return {
        token: 'mock-token-' + Date.now(),
        user: mockUser,
      };
    }

    throw new Error('Invalid credentials');
  }

  logout(): void {
    this.clearToken();
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }

  async getCurrentUser(): Promise<User> {
    if (USE_MOCK) {
      return this.mockGetCurrentUser();
    }

    const response = await apiClient.get<ApiResponse<User>>(API_ENDPOINTS.auth.currentUser);
    return response.data;
  }

  private async mockGetCurrentUser(): Promise<User> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return {
      id: '1',
      name: 'Admin User',
      role: 'admin',
      email: 'admin@example.com',
      status: 'active',
      createdAt: '2024-01-01T00:00:00Z',
    };
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return;
    }

    await apiClient.post<ApiResponse<void>>(API_ENDPOINTS.auth.changePassword, {
      oldPassword,
      newPassword,
    } as ChangePasswordRequest);
  }

  saveToken(token: string): void {
    apiClient.saveToken(token);
  }

  getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
  }

  clearToken(): void {
    apiClient.clearToken();
  }
}

export const authService = AuthService.getInstance();
export default authService;
