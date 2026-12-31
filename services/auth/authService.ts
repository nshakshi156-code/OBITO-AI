import { apiRequest } from '@/services/api/client';

export interface AuthUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  dateOfBirth: string | null;
  avatar: string | null;
  accountStatus: string;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  shinobiRank: string;
  xp: number;
  learningStreak: number;
  onboardingCompleted: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  profile: UserProfile;
}

export interface MeResponse {
  user: AuthUser;
  profile: UserProfile;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface RegisterPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  dateOfBirth?: string;
  termsAccepted: boolean;
}

export interface ForgotPasswordResponse {
  emailConfigured: boolean;
  message: string;
}

export const authService = {
  checkUsername(username: string): Promise<{ available: boolean; message?: string }> {
    return apiRequest<{ available: boolean; message?: string }>(
      `/auth/check-username?username=${encodeURIComponent(username)}`
    );
  },

  login(payload: LoginPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: payload,
    });
  },

  register(payload: RegisterPayload): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
    });
  },

  logout(): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },

  me(): Promise<MeResponse> {
    return apiRequest<MeResponse>('/auth/me');
  },

  forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    return apiRequest<ForgotPasswordResponse>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  },

  resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
    });
  },

  getProfile(): Promise<MeResponse> {
    return apiRequest<MeResponse>('/profile');
  },
};
