import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserRole } from '../types';
import { authService } from '../services/auth.service';
import { http } from '../utils/http';

interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
  token: string | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  hasPermission: (requiredRoles: UserRole[]) => boolean;
  initializeAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isAuthenticated: false,
      token: null,
      loading: false,
      error: null,

      login: async (email: string, password: string) => {
        set({ loading: true, error: null });
        try {
          const response = await authService.login({ email, password });
          if (response.success) {
            const { token, user } = response.data;
            http.setToken(token);
            localStorage.setItem('token', token);
            set({
              currentUser: user as User,
              isAuthenticated: true,
              token,
              loading: false,
            });
            return true;
          }
          return false;
        } catch (error: any) {
          set({
            error: error.message || '登录失败',
            loading: false,
          });
          return false;
        }
      },

      logout: async () => {
        set({ loading: true });
        try {
          await authService.logout();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          http.setToken(null);
          localStorage.removeItem('token');
          set({
            currentUser: null,
            isAuthenticated: false,
            token: null,
            loading: false,
            error: null,
          });
        }
      },

      hasPermission: (requiredRoles: UserRole[]) => {
        const { currentUser } = get();
        if (!currentUser) return false;
        return requiredRoles.includes(currentUser.role);
      },

      initializeAuth: async () => {
        const token = localStorage.getItem('token');
        if (token) {
          http.setToken(token);
          set({ token });
          try {
            const response = await authService.getCurrentUser();
            if (response.success) {
              set({
                currentUser: response.data as User,
                isAuthenticated: true,
              });
            }
          } catch (error) {
            http.setToken(null);
            localStorage.removeItem('token');
            set({
              token: null,
              currentUser: null,
              isAuthenticated: false,
            });
          }
        }
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        currentUser: state.currentUser,
        isAuthenticated: state.isAuthenticated,
        token: state.token,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          http.setToken(state.token);
        }
      },
    }
  )
);
