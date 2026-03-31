import axios from 'axios';
import type {
  CleanerAuthState,
  CleanerProgressResponse,
  CleanerRunPayload,
  CleanerRunResponse,
  CleanerStateResponse,
} from '@/types';

const CLEANER_API_BASE = (import.meta.env.VITE_CLEANER_API_BASE as string | undefined)?.trim() || '';

const cleanerClient = axios.create({
  baseURL: CLEANER_API_BASE || undefined,
  timeout: 120000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: unknown; message?: unknown } | undefined;
    const errorMessage =
      (typeof data?.error === 'string' && data.error) ||
      (typeof data?.message === 'string' && data.message) ||
      error.message;
    const wrapped = new Error(errorMessage || 'Cleaner request failed') as Error & { status?: number };
    wrapped.status = error.response?.status;
    return wrapped;
  }
  return error instanceof Error ? error : new Error(String(error || 'Cleaner request failed'));
};

export const cleanerApi = {
  async getAuthState() {
    try {
      const { data } = await cleanerClient.get<CleanerAuthState>('/api/auth/state');
      return data;
    } catch (error) {
      throw getErrorMessage(error);
    }
  },
  async login(username: string, password: string) {
    try {
      const { data } = await cleanerClient.post<CleanerAuthState>('/api/auth/login', {
        username,
        password,
      });
      return data;
    } catch (error) {
      throw getErrorMessage(error);
    }
  },
  async logout() {
    try {
      const { data } = await cleanerClient.post('/api/auth/logout', {});
      return data;
    } catch (error) {
      throw getErrorMessage(error);
    }
  },
  async getState() {
    try {
      const { data } = await cleanerClient.get<CleanerStateResponse>('/api/state');
      return data;
    } catch (error) {
      throw getErrorMessage(error);
    }
  },
  async getProgress() {
    try {
      const { data } = await cleanerClient.get<CleanerProgressResponse>('/api/progress');
      return data;
    } catch (error) {
      throw getErrorMessage(error);
    }
  },
  async run(payload: CleanerRunPayload) {
    try {
      const { data } = await cleanerClient.post<CleanerRunResponse>('/api/run', payload);
      return data;
    } catch (error) {
      throw getErrorMessage(error);
    }
  },
};
