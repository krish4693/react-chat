import React, { createContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { User, AuthState } from '../types/auth';
import { authService } from '../services/auth';

/**
 * AuthContextType - Extended authentication context interface
 * Provides authentication state and methods for managing user authentication
 * This interface is consumed by components using the useAuth() hook
 */
interface AuthContextType extends AuthState {
  login: (phone: string, otp: string) => Promise<void>;
  sendOTP: (phone: string) => Promise<{ success: boolean; message: string }>;
  register: (name: string, phone: string) => Promise<void>;
  logout: () => void;
  updateUser: (userData: Partial<User>) => Promise<User>;
  refreshUser: () => Promise<void>;
}

// Create the authentication context with undefined initial value
// This context will be provided by AuthProvider and consumed by useAuth() hook
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

/**
 * AuthProvider - Main authentication context provider
 * Wraps the entire application to provide authentication state and methods
 * Manages user authentication state, token validation, and session lifecycle
 */
export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  // Initialize authentication state with default values
  // isLoading: true indicates app is checking for existing session on startup
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    token: null,
    isLoading: true,
    isAuthenticated: false,
  });

  /**
   * useEffect - Runs once on app initialization
   * Checks for existing authentication session in localStorage
   * Validates any existing token and sets up initial auth state
   */
  useEffect(() => {
    initializeAuth();
  }, []);

  /**
   * initializeAuth - Initial authentication setup
   * Runs on app startup to check for existing session
   * 
   * Flow:
   * 1. Check localStorage for existing token and user data
   * 2. If token exists, validate it by fetching current user
   * 3. If token is valid, set authenticated state
   * 4. If token is invalid or missing, clear storage and set unauthenticated state
   */
  const initializeAuth = async () => {
    try {
      console.log('=== INITIALIZING AUTH ===');
      
      // Check if we have stored token and user
      const storedToken = authService.getToken();
      const storedUser = authService.getUser();
      
      console.log('Stored token:', storedToken ? 'Present' : 'Not found');
      console.log('Stored user:', storedUser ? storedUser.name : 'Not found');
      
      if (storedToken && storedUser) {
        // We have stored credentials, validate them
        try {
          const currentUser = await authService.getCurrentUser();
          console.log('Token validation successful, user:', currentUser.name);
          
          setAuthState({
            user: currentUser,
            token: storedToken,
            isLoading: false,
            isAuthenticated: true,
          });
        } catch (error) {
          console.log('Token validation failed, attempting refresh...');
          // Token might be expired, try refresh
          try {
            const newToken = await authService.refreshAccessToken();
            const refreshedUser = await authService.getCurrentUser();
            console.log('Token refresh successful');
            
            setAuthState({
              user: refreshedUser,
              token: newToken,
              isLoading: false,
              isAuthenticated: true,
            });
          } catch (refreshError) {
            console.log('Token refresh failed, clearing auth state');
            authService.logout();
            setAuthState({
              user: null,
              token: null,
              isLoading: false,
              isAuthenticated: false,
            });
          }
        }
      } else {
        console.log('No stored credentials found');
        // No stored credentials
        setAuthState({
          user: null,
          token: null,
          isLoading: false,
          isAuthenticated: false,
        });
      }
    } catch (error) {
      console.error('Auth initialization failed:', error);
      // Authentication failed - clear any invalid data
      authService.logout();
      setAuthState({
        user: null,
        token: null,
        isLoading: false,
        isAuthenticated: false,
      });
    }
  };

  /**
   * login - Complete OTP-based login flow
   * Verifies OTP code and establishes authenticated session
   * 
   * @param phone - User's phone number
   * @param otp - One-time password received via SMS
   * 
   * Flow:
   * 1. Set loading state
   * 2. Call authService.verifyOTP() to validate OTP
   * 3. On success: store tokens, set user state, mark as authenticated
   * 4. On failure: reset loading state and throw error
   */
  const login = async (phone: string, otp: string) => {
    console.log('=== AUTH CONTEXT - LOGIN ===');
    console.log('Phone received in login:', phone);
    console.log('OTP received in login:', otp);
    
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      const response = await authService.verifyOTP({ phoneNumber: phone, otpCode: otp });
      console.log('Auth service verifyOTP response:', response);
      
      setAuthState({
        user: response.user,
        token: response.token,
        isLoading: false,
        isAuthenticated: true,
      });
      
      console.log('Login successful, user set:', response.user);
    } catch (error) {
      console.error('Login failed in AuthContext:', error);
      setAuthState(prev => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  /**
   * sendOTP - Request OTP for phone number verification
   * Initiates the OTP flow by requesting SMS code
   * 
   * @param phone - User's phone number to send OTP to
   * @returns Promise with success status and message
   * 
   * Flow:
   * 1. Call authService.sendOTP() to request OTP via SMS
   * 2. Return response from service
   * 3. Handle and propagate any errors
   */
  const sendOTP = async (phone: string) => {
    console.log('=== AUTH CONTEXT - SEND OTP ===');
    console.log('Phone received in sendOTP:', phone);
    
    try {
      const response = await authService.sendOTP(phone);
      console.log('Send OTP successful:', response);
      return response;
    } catch (error) {
      console.error('Send OTP failed in AuthContext:', error);
      throw error;
    }
  };

  /**
   * register - User registration with name and phone
   * Creates new user account and auto-logs them in
   * 
   * @param name - User's full name
   * @param phone - User's phone number
   * 
   * Flow:
   * 1. Set loading state
   * 2. Call authService.register() to create account
   * 3. On success: auto-login user, store tokens, set authenticated state
   * 4. On failure: reset loading state and throw error
   */
  const register = async (name: string, phone: string) => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      const response = await authService.register({ name, phone });
      setAuthState({
        user: response.user,
        token: response.token,
        isLoading: false,
        isAuthenticated: true,
      });
    } catch (error) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  /**
   * logout - Complete logout flow
   * Clears all authentication data and resets state
   * 
   * Flow:
   * 1. Call authService.logout() to clear tokens from storage
   * 2. Reset all auth state to initial values
   * 3. This will trigger re-render of all consuming components
   */
  const logout = () => {
    authService.logout();
    setAuthState({
      user: null,
      token: null,
      isLoading: false,
      isAuthenticated: false,
    });
  };

  /**
   * updateUser - Update user profile information
   * Sends updated user data to API and updates local state
   * 
   * @param userData - Partial user object with fields to update
   * @returns Promise with updated user object
   * 
   * Flow:
   * 1. Call authService.updateProfile() with new data
   * 2. Update local state with returned user data
   * 3. Return updated user object for immediate use
   */
  const updateUser = async (userData: Partial<User>) => {
    const updatedUser = await authService.updateProfile(userData);
    setAuthState(prev => ({ ...prev, user: updatedUser }));
    return updatedUser;
  };

  /**
   * refreshUser - Fetch latest user data from API
   * Useful for ensuring user data is up-to-date
   * 
   * Flow:
   * 1. Call authService.getCurrentUser() to fetch fresh data
   * 2. Update local state with latest user information
   * 3. Handle any errors gracefully (logs to console)
   */
  const refreshUser = async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      setAuthState(prev => ({ ...prev, user: currentUser }));
    } catch (_error) {
      // Handle refresh error - typically logs user out if token expired
      console.error('Failed to refresh user:', _error);
    }
  };

  /**
   * AuthContext Value - Complete context value object
   * Combines auth state with all authentication methods
   * This object is provided to all child components via context
   */
  const value: AuthContextType = {
    ...authState,
    login,
    sendOTP,
    register,
    logout,
    updateUser,
    refreshUser,
  };

  // Provide authentication context to all child components
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// End of AuthProvider component