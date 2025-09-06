import { authService } from './auth';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  avatar?: string;
  isOnline?: boolean;
}

export interface UserSearchResponse {
  data: User[];
}

class UserService {
  private getAuthHeaders() {
    const token = authService.getToken();
    
    if (!token) {
      throw new Error('Authentication token not found. Please log in again.');
    }
    
    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  async getAllUsers(): Promise<UserSearchResponse> {
    console.log(`UserService: Fetching all users from ${API_URL}/users`);

    const response = await fetch(`${API_URL}/users`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch users: ${response.statusText}`);
    }

    const data = await response.json();
    console.log('UserService: Raw API response:', data);

    // Handle the expected backend response structure
    if (data.success && data.data) {
      const users = data.data.users || [];
      
      return {
        data: this.normalizeUsers(users),
      };
    } else {
      // Fallback for unexpected response structure
      return {
        data: [],
      };
    }
  }

  // Keep the old method for backward compatibility but use the new endpoint
  async searchUsers(): Promise<UserSearchResponse> {
    return this.getAllUsers();
  }

  private normalizeUsers(users: any[]): User[] {
    return users.map(user => this.normalizeUser(user));
  }

  private normalizeUser(user: any): User {
    return {
      id: user._id || user.id,
      name: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || 'Unknown User',
      phone: user.phone || user.phoneNumber || '',
      email: user.email,
      avatar: user.avatar || user.profilePicture,
      isOnline: user.isOnline || false,
    };
  }
}

export const userService = new UserService();
export default userService;
