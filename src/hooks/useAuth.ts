import { useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext';

/**
 * useAuth - Custom hook for consuming authentication context
 * Provides a clean interface for components to access auth state and methods
 * 
 * @returns AuthContextType - Complete authentication context
 * @throws Error if used outside of AuthProvider
 * 
 * Usage:
 * const { user, login, logout, isAuthenticated } = useAuth();
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};