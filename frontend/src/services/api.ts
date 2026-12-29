import type {
  ChatResponse,
  ConversationDetail,
  ConversationSummary,
  FileAttachmentPayload,
  HealthRecord,
  HealthStatus,
  PatientProfile,
  TokenResponse,
  User,
} from '../types/api';

const TOKEN_KEY = 'medimate_token';
// On Vercel set VITE_API_URL=https://your-backend.onrender.com (no trailing slash).
// Locally Vite proxies relative /api/* requests to FastAPI automatically.
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !(options.body instanceof URLSearchParams) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } catch {
      // ignore non-json errors
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthStatus>('/api/health'),

  register: (payload: { username: string; password: string; email?: string }) =>
    request<TokenResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (username: string, password: string) => {
    const form = new URLSearchParams();
    form.set('username', username);
    form.set('password', password);
    return request<TokenResponse>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
  },

  me: () => request<User>('/api/auth/me'),

  getProfile: () => request<PatientProfile>('/api/profile'),

  updateProfile: (payload: Omit<PatientProfile, 'updated_at'>) =>
    request<PatientProfile>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  sendMessage: (payload: {
    message: string;
    conversation_id?: number | null;
    files?: FileAttachmentPayload[];
    new_conversation?: boolean;
  }) =>
    request<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listConversations: () => request<ConversationSummary[]>('/api/conversations'),

  getConversation: (id: number) => request<ConversationDetail>(`/api/conversations/${id}`),

  deleteConversation: (id: number) =>
    request<void>(`/api/conversations/${id}`, { method: 'DELETE' }),

  listRecords: () => request<HealthRecord[]>('/api/records'),

  deleteRecord: (id: number) =>
    request<void>(`/api/records/${id}`, { method: 'DELETE' }),
};
