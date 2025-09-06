import axios from 'axios';
import type { User, AuthResponse, OTPVerifyRequest, APIError } from '../types/auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

class AuthService {
  private api = axios.create({
    baseURL: `${API_BASE_URL}/auth`,
    headers: {
      'Content-Type': 'application/json',
    },
    withCredentials: true,
  });

  constructor() {
    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor to add token
    this.api.interceptors.request.use(
      (config) => {
        const token = this.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor to handle errors
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        // Don't automatically logout on 401 - let the calling code handle it
        return Promise.reject(error);
      }
    );
  }

  async sendOTP(phone: string): Promise<{ success: boolean; message: string }> {
    try {
      console.log('=== AUTH SERVICE - SEND OTP ===');
      console.log('Input phone:', phone);
      
      const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
      console.log('Formatted phone:', formattedPhone);
      console.log('Request URL:', `${API_BASE_URL}/auth/otp/request`);
      console.log('Request payload:', { phoneNumber: formattedPhone });

      const response = await this.api.post('/otp/request', { phoneNumber: formattedPhone });
      
      console.log('Send OTP response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Send OTP error:', error);
      throw this.handleError(error);
    }
  }

  async verifyOTP(data: OTPVerifyRequest): Promise<AuthResponse> {
    try {
      console.log('=== AUTH SERVICE - VERIFY OTP ===');
      console.log('Input data:', data);
      
      const formattedData = {
        ...data,
        phoneNumber: data.phoneNumber.startsWith('+') ? data.phoneNumber : `+91${data.phoneNumber}`,
        otpCode: data.otpCode
      };

      console.log('Formatted phoneNumber:', formattedData.phoneNumber);
      console.log('OTP code:', formattedData.otpCode);
      console.log('Request payload:', formattedData);
      console.log('Request URL:', `${API_BASE_URL}/auth/otp/verify`);
      
      const response = await this.api.post('/otp/verify', formattedData);
      const { user, tokens } = response.data.data;
      const { accessToken: token, refreshToken } = tokens;
      console.log("user",user)
      console.log("token",token)      
      console.log('Verify OTP response status:', response.status);
      console.log('Verify OTP response data:', response.data);
      
      this.setToken(token);
      this.setUser(this.normalizeUser(user));
      
      // Return the properly structured AuthResponse
      return {
        success: true,
        user: this.normalizeUser(user),
        token: token,
        refreshToken: refreshToken
      };
    } catch (error) {
      console.error('Verify OTP error:', error);
      if (axios.isAxiosError(error) && error.response) {
        console.error('Error response data:', error.response.data);
        console.error('Error response status:', error.response.status);
        console.error('Error response headers:', error.response.headers);
      }
      throw this.handleError(error);
    }
  }

  async register(userData: { name: string; phone: string }): Promise<AuthResponse> {
    try {
      const response = await this.api.post('/register', userData);
      const { user, tokens } = response.data.data;
      const { accessToken: token, refreshToken } = tokens;
      
      this.setToken(token);
      this.setUser(this.normalizeUser(user));
      
      // Return the properly structured AuthResponse
      return {
        success: true,
        user: this.normalizeUser(user),
        token: token,
        refreshToken: refreshToken
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async refreshAccessToken(): Promise<string> {
    try {
      const response = await this.api.post('/refresh-token');
      // Backend returns { accessToken: string }
      const token = response.data?.accessToken;
      
      if (!token) {
        throw new Error('No access token returned from refresh endpoint');
      }
      this.setToken(token);
      return token;
    } catch (error) {
      // Only logout if refresh token fails (not on other errors)
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        this.logout();
      }
      throw this.handleError(error);
    }
  }

  async getCurrentUser(): Promise<User> {
    try {
      // Resolve userId from stored user or token's sub claim
      const storedUser = this.getUser();
      const token = this.getToken();
      let userId: string | null = storedUser?.id || null;
      
      if (!userId && token) {
        userId = this.decodeJwtSub(token);
      }
      
      if (!userId) {
        throw new Error('Unable to resolve user id for current user fetch');
      }
      
      // Call users endpoint directly (not /auth base)
      const response = await axios.get(`${API_BASE_URL}/users/${userId}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        withCredentials: true,
      });
      const apiUser = response.data?.data;
      const normalized = this.normalizeUser(apiUser);
      this.setUser(normalized);
      return normalized;
    } catch (error) {
      // Don't logout on 401 - let AuthContext handle it
      throw this.handleError(error);
    }
  }

  async updateProfile(userData: Partial<User>): Promise<User> {
    try {
      const response = await this.api.put('/profile', userData);
      const user = response.data.data.user;
      this.setUser(user);
      return user;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  // Token management
  setToken(token: string): void {
    localStorage.setItem('auth_token', token);
  }

  getToken(): string | null {
    return localStorage.getItem('auth_token');
  }



  setUser(user: User): void {
    localStorage.setItem('user', JSON.stringify(user));
  }

  getUser(): User | null {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  }

  logout(): void {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    this.api.post('/logout').catch(() => {}); // Fire and forget - backend will clear refresh token cookie
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  private handleError(error: unknown): APIError {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        return {
          message: error.response.data?.message || 'An error occurred',
          code: error.response.data?.code,
          status: error.response.status,
        };
      } else if (error.request) {
        return {
          message: 'Network error. Please check your connection.',
        };
      } else {
        return {
          message: error.message || 'An unexpected error occurred',
        };
      }
    } else if (error instanceof Error) {
      return {
        message: error.message || 'An unexpected error occurred',
      };
    } else {
      return {
        message: 'An unexpected error occurred',
      };
    }
  }

  // Helpers
  private decodeJwtSub(token: string): string | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(atob(base64).split('').map(c => {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      const payload = JSON.parse(json);
      return payload?.sub || null;
    } catch {
      return null;
    }
  }

  private normalizeUser(raw: any): User {
    if (!raw) return raw as User;
    const firstName = raw.firstName || '';
    const lastName = raw.lastName || '';
    const derivedName = `${firstName} ${lastName}`.trim();
    const phoneNumber = raw.phone ?? raw.phoneNumber ?? '';
    return {
      id: raw.id ?? raw._id ?? '',
      name: derivedName || phoneNumber || 'User',
      phone: phoneNumber,
      email: raw.email,
      avatar: raw.avatar ?? raw.profilePicture,
      isOnline: Boolean(raw.isOnline),
      lastSeen: raw.lastSeen ? new Date(raw.lastSeen) : undefined,
      createdAt: raw.createdAt ? new Date(raw.createdAt) : new Date(),
      updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : new Date(),
    } as User;
  }
}

export const authService = new AuthService();