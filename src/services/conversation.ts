import type { Conversation, Message, PaginatedResponse, SendMessageData } from '../types/chat.ts';
import { authService } from './auth';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

class ConversationService {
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

  async getConversations(
    params?: { page?: number; limit?: number; search?: string }
  ): Promise<PaginatedResponse<Conversation>> {
    const searchParams = new URLSearchParams({
      page: (params?.page || 1).toString(),
      limit: (params?.limit || 20).toString(),
    });

    if (params?.search) {
      searchParams.append('search', params.search);
    }

    console.log(`ConversationService: Fetching ${API_URL}/conversations?${searchParams}`);

    const response = await fetch(`${API_URL}/conversations?${searchParams}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(`Rate limit exceeded. Please wait a moment before trying again.`);
      }
      throw new Error(`Failed to fetch conversations: ${response.statusText}`);
    }

    const data = await response.json();
    console.log('ConversationService: Raw API response:', data);

    // Normalize response structure - handle different possible API response formats
    if (data.success && data.data) {
      // API returns { success: true, data: { conversations: [...], pagination: {...} } }
      const conversations = data.data.conversations || data.data;
      
      return {
        data: this.normalizeConversations(conversations),
        pagination: data.data.pagination || {
          page: params?.page || 1,
          limit: params?.limit || 20,
          total: data.data.total || 0,
          hasMore: data.data.hasMore || false,
          totalPages: data.data.totalPages || 1,
        },
      };
    } else if (Array.isArray(data)) {
      // API returns array directly
      return {
        data: this.normalizeConversations(data),
        pagination: {
          page: params?.page || 1,
          limit: params?.limit || 20,
          total: data.length,
          hasMore: data.length >= (params?.limit || 20),
          totalPages: 1,
        },
      };
    } else {
      // API returns paginated response directly
      return {
        ...data,
        data: this.normalizeConversations(data.data || [])
      };
    }
  }

  async getConversationById(id: string): Promise<Conversation> {
    const response = await fetch(`${API_URL}/conversations/${id}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch conversation: ${response.statusText}`);
    }

    return response.json();
  }

  async getUnreadCount(): Promise<{ total: number }> {
    const response = await fetch(`${API_URL}/conversations/unread-count`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch unread count: ${response.statusText}`);
    }

    return response.json();
  }

  async createConversation(data: { participantIds: string[]; name?: string }): Promise<Conversation> {
    // Transform the data to match the backend API expectations
    const requestData = {
      participants: data.participantIds,
      type: 'individual', // For now, only support individual conversations
      name: data.name,
    };

    console.log('Creating conversation with data:', requestData);

    const response = await fetch(`${API_URL}/conversations`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(requestData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Create conversation failed:', response.status, errorText);
      throw new Error(`Failed to create conversation: ${response.statusText}`);
    }

    const result = await response.json();
    console.log('Conversation created successfully:', result);

    // Return the normalized conversation
    return this.normalizeConversation(result.data || result);
  }

  async getMessages(conversationId: string, options?: { page?: number; limit?: number }): Promise<PaginatedResponse<Message>> {
    const params = new URLSearchParams({
      page: (options?.page || 1).toString(),
      limit: (options?.limit || 20).toString(),
    });

    console.log('ConversationService: Fetching messages for conversation:', conversationId, 'with params:', params.toString());

    const response = await fetch(`${API_URL}/conversations/${conversationId}/messages?${params}`, {
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch messages: ${response.statusText}`);
    }

    const data = await response.json();
    console.log('ConversationService: Raw messages API response:', data);

    // Normalize the response structure
    if (data.success && data.data) {
      return {
        data: this.normalizeMessages(data.data.messages || []),
        pagination: data.data.pagination || { page: 1, limit: 20, hasMore: false }
      };
    } else {
      // Fallback for different response structures
      return {
        data: this.normalizeMessages(data.messages || data.data || []),
        pagination: data.pagination || { page: 1, limit: 20, hasMore: false }
      };
    }
  }

  async sendMessage(conversationId: string, data: SendMessageData): Promise<Message> {
    const response = await fetch(`${API_URL}/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`Failed to send message: ${response.statusText}`);
    }

    return response.json();
  }

  async markAsRead(conversationId: string): Promise<void> {
    const response = await fetch(`${API_URL}/conversations/${conversationId}/read`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to mark as read: ${response.statusText}`);
    }
  }

  private normalizeConversations(conversations: any[]): Conversation[] {
    return conversations.map(conv => this.normalizeConversation(conv));
  }

  normalizeConversation(conv: any): Conversation {
    return {
      id: conv._id || conv.id,
      participants: (conv.participants || []).map((p: any) => ({
        id: p._id || p.id,
        name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.name || 'Unknown User',
        avatar: p.profilePicture || p.avatar,
        isOnline: p.isOnline || false,
      })),
      type: conv.type || 'individual',
      name: conv.name,
      description: conv.description,
      avatar: conv.avatar,
      jobId: conv.jobId,
      lastMessage: conv.lastMessage ? {
        id: conv.lastMessage._id || conv.lastMessage.id || 'temp-id',
        conversationId: conv._id || conv.id,
        sender: {
          id: conv.lastMessage.sender?._id || conv.lastMessage.sender?.id || '',
          name: conv.lastMessage.sender ? 
            `${conv.lastMessage.sender.firstName || ''} ${conv.lastMessage.sender.lastName || ''}`.trim() ||
            conv.lastMessage.sender.name || 'Unknown' : 'Unknown',
          avatar: conv.lastMessage.sender?.profilePicture || conv.lastMessage.sender?.avatar,
        },
        content: {
          text: conv.lastMessage.text || conv.lastMessage.content?.text,
          fileUrl: conv.lastMessage.content?.fileUrl,
          fileName: conv.lastMessage.content?.fileName,
          fileType: conv.lastMessage.content?.fileType,
          fileSize: conv.lastMessage.content?.fileSize,
        },
        messageType: conv.lastMessage.messageType || 'text',
        status: conv.lastMessage.status || 'sent',
        readBy: conv.lastMessage.readBy || [],
        isEdited: conv.lastMessage.isEdited || false,
        editedAt: conv.lastMessage.editedAt ? new Date(conv.lastMessage.editedAt) : undefined,
        replyTo: conv.lastMessage.replyTo,
        isDeleted: conv.lastMessage.isDeleted || false,
        deletedAt: conv.lastMessage.deletedAt ? new Date(conv.lastMessage.deletedAt) : undefined,
        createdAt: new Date(conv.lastMessage.timestamp || conv.lastMessage.createdAt || Date.now()),
        updatedAt: new Date(conv.lastMessage.updatedAt || conv.lastMessage.timestamp || Date.now()),
      } : undefined,
      unreadCount: conv.unreadCount || 0,
      createdBy: conv.createdBy,
      isActive: conv.isActive !== false,
      createdAt: new Date(conv.createdAt || Date.now()),
      updatedAt: new Date(conv.updatedAt || Date.now()),
    };
  }

  private normalizeMessages(messages: any[]): Message[] {
    return messages.map(msg => this.normalizeMessage(msg));
  }

  normalizeMessage(msg: any): Message {
    return {
      id: msg._id || msg.id,
      conversationId: msg.conversationId,
      sender: {
        id: msg.sender?._id || msg.sender?.id || msg.senderId,
        name: msg.sender ? 
          `${msg.sender.firstName || ''} ${msg.sender.lastName || ''}`.trim() || 
          msg.sender.name || msg.sender.username || 'Unknown User' : 
          'Unknown User',
        avatar: msg.sender?.profilePicture || msg.sender?.avatar,
      },
      content: {
        text: msg.content?.text || msg.text,
        fileUrl: msg.content?.fileUrl,
        fileName: msg.content?.fileName,
        fileType: msg.content?.fileType,
        fileSize: msg.content?.fileSize,
      },
      messageType: msg.messageType || 'text',
      status: msg.status || 'sent',
      readBy: msg.readBy || [],
      isEdited: msg.isEdited || false,
      editedAt: msg.editedAt ? new Date(msg.editedAt) : undefined,
      replyTo: msg.replyTo,
      isDeleted: msg.isDeleted || false,
      deletedAt: msg.deletedAt ? new Date(msg.deletedAt) : undefined,
      createdAt: new Date(msg.createdAt || msg.timestamp || Date.now()),
      updatedAt: new Date(msg.updatedAt || msg.timestamp || Date.now()),
    };
  }
}

export default new ConversationService();