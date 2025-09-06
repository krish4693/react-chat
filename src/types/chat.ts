// Force rebuild - export types
export interface Message {
  id: string;
  conversationId: string;
  sender: {
    id: string;
    name: string;
    avatar?: string;
  };
  content: {
    text?: string;
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
    fileSize?: number;
  };
  messageType: 'text' | 'file' | 'image' | 'audio' | 'video';
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  readBy: Array<{
    userId: string;
    readAt: Date;
  }>;
  isEdited: boolean;
  editedAt?: Date;
  replyTo?: Message;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Conversation {
  id: string;
  participants: Array<{
    id: string;
    name: string;
    avatar?: string;
    isOnline?: boolean;
  }>;
  type: 'individual' | 'group';
  name?: string;
  description?: string;
  avatar?: string;
  jobId?: string;
  lastMessage?: Message;
  unreadCount: number;
  createdBy: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TypingIndicator {
  conversationId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

export interface SocketEvents {
  'connect': () => void;
  'disconnect': () => void;
  'user-online': (userId: string) => void;
  'user-offline': (userId: string) => void;
  'typing-start': (data: TypingIndicator) => void;
  'typing-stop': (data: TypingIndicator) => void;
  'new-message': (message: Message) => void;
  'message-delivered': (data: { messageId: string; userId: string }) => void;
  'message-read': (data: { messageId: string; userId: string }) => void;
  'conversation-updated': (conversation: Conversation) => void;
}

export interface SendMessageData {
  conversationId: string;
  content: {
    text?: string;
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
    fileSize?: number;
  };
  messageType: 'text' | 'file' | 'image' | 'audio' | 'video';
  replyTo?: string;
  attachments?: Array<{
    url: string;
    name: string;
    type: string;
    size: number;
  }>;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
    totalPages: number;
  };
}

// User search types for conversation creation
export interface SearchUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  avatar?: string;
  isOnline?: boolean;
}

export interface CreateConversationRequest {
  participantIds: string[];
  name?: string;
}

export interface CreateConversationApiRequest {
  participants: string[];
  type: 'individual' | 'group';
  name?: string;
}