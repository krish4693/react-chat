export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  avatar?: string;
  isOnline: boolean;
  lastSeen?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export interface LoginRequest {
  phone: string;
}

export interface OTPRequest {
  phone: string;
}

export interface OTPVerifyRequest {
  phoneNumber: string;
  otpCode: string;
}

export interface AuthResponse {
  success: boolean;
  user: User;
  token: string;
  refreshToken: string;
}

export interface APIError {
  message: string;
  code?: string;
  status?: number;
}