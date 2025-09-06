import React, { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react';
import { Socket } from 'socket.io-client';
import ConversationService from '../services/conversation';
import { chatService } from '../services/chat';
import type { Conversation, Message, TypingIndicator, SendMessageData } from '../types/chat.ts';
import { useAuth } from '../hooks/useAuth';

// Types
interface UserStatus {
  status: 'online' | 'offline' | 'away' | 'busy';
  lastSeen: Date;
}

type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'error' | 'reconnecting';

interface ChatState {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  messages: Message[];
  loading: {
    conversations: boolean;
    messages: boolean;
    sending: boolean;
  };
  pagination: {
    conversations: {
      page: number;
      limit: number;
      hasMore: boolean;
    };
    messages: {
      page: number;
      limit: number;
      hasMore: boolean;
    };
  };
  typingIndicators: TypingIndicator[];
  socket: Socket | null;
  connectionStatus: ConnectionStatus;
  error: string | null;
  onlineUsers: Set<string>;
  userStatuses: Map<string, UserStatus>;
  reconnectAttempts: number;
  isNetworkOffline: boolean;
}

type ChatAction = 
  | { type: 'SET_LOADING'; payload: { key: keyof ChatState['loading']; value: boolean } }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_CONVERSATIONS'; payload: Conversation[] }
  | { type: 'ADD_CONVERSATIONS'; payload: Conversation[] }
  | { type: 'SET_CURRENT_CONVERSATION'; payload: Conversation | null }
  | { type: 'SET_MESSAGES'; payload: Message[] }
  | { type: 'ADD_MESSAGES'; payload: Message[] }
  | { type: 'ADD_MESSAGE'; payload: Message }
  | { type: 'UPDATE_MESSAGE'; payload: Message }
  | { type: 'SET_TYPING_INDICATORS'; payload: TypingIndicator[] }
  | { type: 'ADD_TYPING_INDICATOR'; payload: TypingIndicator }
  | { type: 'REMOVE_TYPING_INDICATOR'; payload: { userId: string; conversationId: string } }
  | { type: 'SET_SOCKET'; payload: Socket | null }
  | { type: 'UPDATE_CONVERSATION_LAST_MESSAGE'; payload: { conversationId: string; message: Message } }
  | { type: 'INCREMENT_CONVERSATION_UNREAD'; payload: string }
  | { type: 'CLEAR_CONVERSATION_UNREAD'; payload: string }
  | { type: 'UPDATE_CONVERSATIONS_PAGINATION'; payload: { page: number; hasMore: boolean } }
  | { type: 'UPDATE_MESSAGES_PAGINATION'; payload: { page: number; hasMore: boolean } }
  | { type: 'UPDATE_MESSAGE_STATUS'; payload: { messageId?: string; tempId?: string; realId?: string; status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' } }
  | { type: 'SET_ONLINE_USERS'; payload: string[] }
  | { type: 'UPDATE_USER_STATUS'; payload: { userId: string; status: UserStatus } }
  | { type: 'USER_ONLINE'; payload: string }
  | { type: 'USER_OFFLINE'; payload: string }
  | { type: 'SET_CONNECTION_STATUS'; payload: ConnectionStatus }
  | { type: 'SET_RECONNECT_ATTEMPTS'; payload: number }
  | { type: 'SET_NETWORK_OFFLINE_STATUS'; payload: boolean }
  | { type: 'RETRY_MESSAGE'; payload: string }
  | { type: 'QUEUE_MESSAGE'; payload: SendMessageData }
  | { type: 'CLEAR_QUEUED_MESSAGES' };

// Initial state
const initialState: ChatState = {
  conversations: [],
  currentConversation: null,
  messages: [],
  loading: {
    conversations: false,
    messages: false,
    sending: false,
  },
  pagination: {
    conversations: {
      page: 1,
      limit: 20,
      hasMore: true,
    },
    messages: {
      page: 1,
      limit: 50,
      hasMore: true,
    },
  },
  typingIndicators: [],
  socket: null,
  connectionStatus: 'disconnected',
  error: null,
  onlineUsers: new Set<string>(),
  userStatuses: new Map<string, UserStatus>(),
  reconnectAttempts: 0,
  isNetworkOffline: false,
};

// Debug: Log initial state
console.log('Initial ChatState:', initialState);

// Reducer
function chatReducer(state: ChatState, action: ChatAction): ChatState {
  // Debug: Log all actions that affect messages
  if (action.type.includes('MESSAGE') || action.type === 'SET_MESSAGES') {
    console.log('Reducer action:', action.type, 'Current messages:', state.messages, 'Type:', typeof state.messages);
  }
  
  switch (action.type) {
    case 'SET_LOADING':
      return {
        ...state,
        loading: {
          ...state.loading,
          [action.payload.key]: action.payload.value,
        },
      };
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
      };
    case 'SET_CONVERSATIONS':
      return {
        ...state,
        conversations: action.payload,
      };
    case 'ADD_CONVERSATIONS':
      return {
        ...state,
        conversations: [...state.conversations, ...action.payload],
      };
    case 'SET_CURRENT_CONVERSATION':
      return {
        ...state,
        currentConversation: action.payload,
      };
    case 'SET_MESSAGES':
      // Debug: Log when messages are being set
      console.log('SET_MESSAGES:', action.payload);
      return {
        ...state,
        messages: action.payload,
      };
    case 'ADD_MESSAGES':
      // Ensure messages is always an array
      const messagesArrayForAdd = Array.isArray(state.messages) ? state.messages : [];
      return {
        ...state,
        messages: [...action.payload, ...messagesArrayForAdd],
      };
    case 'ADD_MESSAGE':
      // Debug: Log if messages is not an array
      if (!Array.isArray(state.messages)) {
        console.warn('ADD_MESSAGE: state.messages is not an array:', state.messages, 'Type:', typeof state.messages);
        console.warn('Full state:', state);
      }
      // Ensure messages is always an array
      const messagesArray = Array.isArray(state.messages) ? state.messages : [];
      return {
        ...state,
        messages: [...messagesArray, action.payload],
      };
    case 'UPDATE_MESSAGE':
      // Ensure messages is always an array
      const messagesArrayForUpdate = Array.isArray(state.messages) ? state.messages : [];
      return {
        ...state,
        messages: messagesArrayForUpdate.map(msg => 
          msg.id === action.payload.id ? action.payload : msg
        ),
      };
    case 'SET_TYPING_INDICATORS':
      return {
        ...state,
        typingIndicators: action.payload,
      };
    case 'ADD_TYPING_INDICATOR':
      return {
        ...state,
        typingIndicators: [...state.typingIndicators, action.payload],
      };
    case 'REMOVE_TYPING_INDICATOR':
      return {
        ...state,
        typingIndicators: state.typingIndicators.filter(
          indicator => 
            !(indicator.userId === action.payload.userId && 
              indicator.conversationId === action.payload.conversationId)
        ),
      };
    case 'SET_SOCKET':
      return {
        ...state,
        socket: action.payload,
      };
    case 'SET_CONNECTION_STATUS':
      return {
        ...state,
        connectionStatus: action.payload,
      };
    case 'UPDATE_CONVERSATION_LAST_MESSAGE':
      return {
        ...state,
        conversations: state.conversations.map(conv => 
          conv.id === action.payload.conversationId
            ? { ...conv, lastMessage: action.payload.message }
            : conv
        ),
      };
    case 'INCREMENT_CONVERSATION_UNREAD':
      return {
        ...state,
        conversations: state.conversations.map(conv => 
          conv.id === action.payload
            ? { ...conv, unreadCount: (conv.unreadCount || 0) + 1 }
            : conv
        ),
      };
    case 'CLEAR_CONVERSATION_UNREAD':
      return {
        ...state,
        conversations: state.conversations.map(conv => 
          conv.id === action.payload
            ? { ...conv, unreadCount: 0 }
            : conv
        ),
      };
    case 'UPDATE_CONVERSATIONS_PAGINATION':
      return {
        ...state,
        pagination: {
          ...state.pagination,
          conversations: {
            ...state.pagination.conversations,
            page: action.payload.page,
            hasMore: action.payload.hasMore,
          },
        },
      };
    case 'UPDATE_MESSAGES_PAGINATION':
      return {
        ...state,
        pagination: {
          ...state.pagination,
          messages: {
            ...state.pagination.messages,
            page: action.payload.page,
            hasMore: action.payload.hasMore,
          },
        },
      };
    case 'UPDATE_MESSAGE_STATUS':
      // Ensure messages is always an array
      const messagesArrayForStatus = Array.isArray(state.messages) ? state.messages : [];
      return {
        ...state,
        messages: messagesArrayForStatus.map(msg => {
          // Update by messageId if provided
          if (action.payload.messageId && msg.id === action.payload.messageId) {
            return { ...msg, status: action.payload.status };
          }
          // Update by tempId if provided (for optimistic updates)
          if (action.payload.tempId && msg.id === action.payload.tempId) {
            return { 
              ...msg, 
              id: action.payload.realId || msg.id, 
              status: action.payload.status 
            };
          }
          return msg;
        }),
      };
    case 'SET_ONLINE_USERS':
      return {
        ...state,
        onlineUsers: new Set(action.payload),
      };
    case 'UPDATE_USER_STATUS':
      const newUserStatuses = new Map(state.userStatuses);
      newUserStatuses.set(action.payload.userId, action.payload.status);
      return {
        ...state,
        userStatuses: newUserStatuses,
      };
    case 'USER_ONLINE':
      const onlineUsersSet = new Set(state.onlineUsers);
      onlineUsersSet.add(action.payload);
      return {
        ...state,
        onlineUsers: onlineUsersSet,
      };
    case 'USER_OFFLINE':
      const offlineUsersSet = new Set(state.onlineUsers);
      offlineUsersSet.delete(action.payload);
      return {
        ...state,
        onlineUsers: offlineUsersSet,
      };
    case 'SET_RECONNECT_ATTEMPTS':
      return {
        ...state,
        reconnectAttempts: action.payload,
      };
    case 'SET_NETWORK_OFFLINE_STATUS':
      return {
        ...state,
        isNetworkOffline: action.payload,
      };
    case 'RETRY_MESSAGE':
      const messagesArrayForRetry = Array.isArray(state.messages) ? state.messages : [];
      return {
        ...state,
        messages: messagesArrayForRetry.map(msg => 
          msg.id === action.payload 
            ? { ...msg, status: 'sending' as const }
            : msg
        ),
      };
    case 'QUEUE_MESSAGE':
      // For now, we'll handle queued messages in the sendMessage function
      // This action is prepared for future implementation
      return state;
    case 'CLEAR_QUEUED_MESSAGES':
      // For now, we'll handle this in the sendMessage function
      // This action is prepared for future implementation
      return state;
    default:
      return state;
  }
}

// Context
const ChatContext = createContext<{
  state: ChatState;
  actions: {
    fetchConversations: (search?: string, reset?: boolean) => Promise<void>;
    fetchMessages: (conversationId: string, reset?: boolean) => Promise<void>;
    sendMessage: (data: SendMessageData) => Promise<void>;
    setCurrentConversation: (conversation: Conversation | null) => void;
    startTyping: (conversationId: string) => void;
    stopTyping: (conversationId: string) => void;
    markAsRead: (conversationId: string) => void;
    createConversation: (participantIds: string[], name?: string) => Promise<Conversation | null>;
    isUserOnline: (userId: string) => boolean;
    getUserStatus: (userId: string) => UserStatus | undefined;
    getOnlineUsers: () => string[];
    retryMessage: (messageId: string) => void;
    reconnect: () => void;
    getConnectionStatus: () => ConnectionStatus;
  };
} | null>(null);

// Provider
export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(chatReducer, initialState);
  const { user, token } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const currentConversationRef = useRef<Conversation | null>(null);

  // Update ref whenever current conversation changes
  useEffect(() => {
    currentConversationRef.current = state.currentConversation;
    console.log('Current conversation ref updated:', state.currentConversation?.id);
  }, [state.currentConversation]);

  // Socket connection using ChatService
  useEffect(() => {
    if (!token || !user) return;

    // Set initial connection status
    dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'connecting' });

    // Connect using ChatService
    chatService.connect(token);
    
    // Get the socket instance from ChatService
    const socket = chatService.getSocket();
    socketRef.current = socket;
    dispatch({ type: 'SET_SOCKET', payload: socket });

    // Set up enhanced connection event handlers
    if (!socket) {
      console.error('ChatContext: Socket is null after connection attempt');
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'error' });
      dispatch({ type: 'SET_ERROR', payload: 'Failed to create socket connection' });
      return;
    }

    socket.on('connect', () => {
      console.log('Connected to chat server');
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'connected' });
      dispatch({ type: 'SET_RECONNECT_ATTEMPTS', payload: 0 });
      dispatch({ type: 'SET_NETWORK_OFFLINE_STATUS', payload: false });
      
      // Join current conversation room if one is selected
      if (currentConversationRef.current) {
        console.log('ChatContext: Socket connected, joining current conversation room:', currentConversationRef.current.id);
        socket.emit('join-conversation', { conversationId: currentConversationRef.current.id });
      }
    });

    socket.on('disconnect', (reason: string) => {
      console.log('Disconnected from chat server:', reason);
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'disconnected' });
      
      // Check if it's a server-initiated disconnect
      if (reason === 'io server disconnect') {
        dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'reconnecting' });
      }
    });

    socket.on('connect_error', (error: Error) => {
      console.error('Connection error:', error);
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'error' });
      dispatch({ type: 'SET_ERROR', payload: `Connection failed: ${error.message}` });
    });

    socket.on('reconnect', (attemptNumber: number) => {
      console.log('Reconnected to chat server after', attemptNumber, 'attempts');
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'connected' });
      dispatch({ type: 'SET_RECONNECT_ATTEMPTS', payload: 0 });
      dispatch({ type: 'SET_ERROR', payload: null });
    });

    socket.on('reconnect_attempt', (attemptNumber: number) => {
      console.log('Reconnection attempt:', attemptNumber);
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'reconnecting' });
      dispatch({ type: 'SET_RECONNECT_ATTEMPTS', payload: attemptNumber });
    });

    socket.on('reconnect_failed', () => {
      console.error('Failed to reconnect to chat server');
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'error' });
      dispatch({ type: 'SET_ERROR', payload: 'Failed to reconnect. Please check your connection.' });
    });

    socket.on('new-message', (data: { message: any; conversationId: string; timestamp: Date }) => {
      console.log('New message received:', data);
      console.log('Current conversation ID (from ref):', currentConversationRef.current?.id);
      console.log('Message conversation ID:', data.conversationId);
      
      const { message: rawMessage, conversationId } = data;
      
      // Normalize the message from backend format to frontend format
      const normalizedMessage = ConversationService.normalizeMessage(rawMessage);
      console.log('Normalized message:', normalizedMessage);
      
      // Add message to current conversation if it matches (using ref to avoid stale closure)
      if (currentConversationRef.current?.id === conversationId) {
        console.log('✅ Adding message to current conversation:', conversationId);
        dispatch({ type: 'ADD_MESSAGE', payload: normalizedMessage });
      } else {
        console.log('❌ Message for different conversation, incrementing unread count');
        console.log('Expected:', currentConversationRef.current?.id, 'Got:', conversationId);
        // Increment unread count for other conversations
        dispatch({ type: 'INCREMENT_CONVERSATION_UNREAD', payload: conversationId });
      }

      // Update last message in conversation list
      dispatch({ type: 'UPDATE_CONVERSATION_LAST_MESSAGE', payload: { conversationId, message: normalizedMessage } });
    });

    socket.on('user-typing', (data: { userId: string; conversationId: string; isTyping: boolean; timestamp: Date }) => {
      console.log('User typing:', data);
      if (data.isTyping) {
        dispatch({ type: 'ADD_TYPING_INDICATOR', payload: { userId: data.userId, conversationId: data.conversationId, userName: data.userId, isTyping: true } });
      } else {
        dispatch({ type: 'REMOVE_TYPING_INDICATOR', payload: { userId: data.userId, conversationId: data.conversationId } });
      }
    });

    // Handle message sent confirmation
    socket.on('message-sent', (data: { messageId: string; conversationId: string; timestamp: Date }) => {
      console.log('Message sent confirmation:', data);
      
      // Find the most recent temp message that's still in "sending" status
      const messagesArray = Array.isArray(state.messages) ? state.messages : [];
      const tempMessage = messagesArray
        .filter(msg => msg.id.startsWith('temp-') && msg.status === 'sending')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      
      if (tempMessage) {
        console.log('Updating temp message:', tempMessage.id, 'to real ID:', data.messageId);
        dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { tempId: tempMessage.id, realId: data.messageId, status: 'sent' } });
        
        // Clear any timeout for this message
        if ((tempMessage as any).timeoutId) {
          clearTimeout((tempMessage as any).timeoutId);
        }
      } else {
        console.warn('No temp message found for confirmation:', data.messageId);
      }
    });

    // Handle message delivery confirmation
    socket.on('message-delivered', (data: { messageId: string; conversationId: string; deliveredTo: string; timestamp: Date }) => {
      console.log('Message delivered:', data);
      dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { messageId: data.messageId, status: 'delivered' } });
    });

    // Handle user status changes
    socket.on('user-status-changed', (data: { userId: string; status: string; lastSeen: Date }) => {
      console.log('User status changed:', data);
      dispatch({ 
        type: 'UPDATE_USER_STATUS', 
        payload: { 
          userId: data.userId, 
          status: { 
            status: data.status as 'online' | 'offline' | 'away' | 'busy', 
            lastSeen: new Date(data.lastSeen) 
          } 
        } 
      });
      
      // Update online users set
      if (data.status === 'online') {
        dispatch({ type: 'USER_ONLINE', payload: data.userId });
      } else {
        dispatch({ type: 'USER_OFFLINE', payload: data.userId });
      }
    });

    // Handle initial online users list
    socket.on('online-users', (data: { users: string[]; count: number; timestamp?: Date }) => {
      console.log('Online users received:', data);
      dispatch({ type: 'SET_ONLINE_USERS', payload: data.users });
    });

    socket.on('error', (error: unknown) => {
      console.error('Socket error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Socket error';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
    });

    return () => {
      chatService.disconnect();
      socketRef.current = null;
      dispatch({ type: 'SET_SOCKET', payload: null });
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'disconnected' });
    };
  }, [token, user]);

  // Error handling and reconnection actions
  const reconnect = useCallback(() => {
    if (token) {
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'connecting' });
      dispatch({ type: 'SET_ERROR', payload: null });
      chatService.reconnect();
    }
  }, [token]);

  // Offline detection
  useEffect(() => {
    const handleOnline = () => {
      dispatch({ type: 'SET_NETWORK_OFFLINE_STATUS', payload: false });
      if (state.connectionStatus === 'error') {
        reconnect();
      }
    };

    const handleOffline = () => {
      dispatch({ type: 'SET_NETWORK_OFFLINE_STATUS', payload: true });
      dispatch({ type: 'SET_CONNECTION_STATUS', payload: 'disconnected' });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [state.connectionStatus, reconnect]);

  // Fetch conversations
  const fetchConversations = useCallback(async (search?: string, reset = false) => {
    if (!token) return;

    // Prevent rapid successive calls
    if (state.loading.conversations) {
      console.log('Skipping fetchConversations - already loading');
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: { key: 'conversations', value: true } });
    
    try {
      const page = reset ? 1 : state.pagination.conversations.page + 1;
      console.log(`Fetching conversations - page: ${page}, search: "${search || ''}", reset: ${reset}`);
      
      const response = await ConversationService.getConversations({
        page,
        limit: state.pagination.conversations.limit,
        search,
      });

      console.log('Conversations response:', response);

      if (reset) {
        dispatch({ type: 'SET_CONVERSATIONS', payload: response.data || [] });
      } else {
        dispatch({ type: 'ADD_CONVERSATIONS', payload: response.data || [] });
      }

      // Update pagination state
      const hasMore = response.pagination?.hasMore !== undefined 
        ? response.pagination.hasMore 
        : (response.data?.length || 0) >= state.pagination.conversations.limit;

      dispatch({
        type: 'UPDATE_CONVERSATIONS_PAGINATION',
        payload: { page, hasMore },
      });

      dispatch({
        type: 'SET_LOADING',
        payload: { key: 'conversations', value: false },
      });
    } catch (error: unknown) {
      console.error('Error fetching conversations:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch conversations';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      dispatch({ type: 'SET_LOADING', payload: { key: 'conversations', value: false } });
    }
  }, [token, state.pagination.conversations]);

  // Fetch messages
  const fetchMessages = useCallback(async (conversationId: string, reset = false) => {
    if (!token) return;

    dispatch({ type: 'SET_LOADING', payload: { key: 'messages', value: true } });
    
    try {
      const page = reset ? 1 : state.pagination.messages.page + 1;
      const response = await ConversationService.getMessages(conversationId, {
        page,
        limit: state.pagination.messages.limit,
      });

      console.log('Messages API response:', response);

      // Messages are now normalized in the service
      const messages = response.data || [];
      const pagination = response.pagination;

      console.log('Extracted messages:', messages);
      console.log('Extracted pagination:', pagination);

      if (reset) {
        dispatch({ type: 'SET_MESSAGES', payload: messages });
      } else {
        dispatch({ type: 'ADD_MESSAGES', payload: messages });
      }

      // Update pagination state
      if (pagination) {
        dispatch({
          type: 'UPDATE_MESSAGES_PAGINATION',
          payload: { page: pagination.page, hasMore: pagination.hasMore },
        });
      }

      dispatch({ type: 'SET_LOADING', payload: { key: 'messages', value: false } });
    } catch (error: unknown) {
      console.error('Error fetching messages:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch messages';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      dispatch({ type: 'SET_LOADING', payload: { key: 'messages', value: false } });
    }
  }, [token, state.pagination.messages]);

  // Send message
  const sendMessage = useCallback(async (data: SendMessageData) => {
    if (!token || !state.socket || !state.currentConversation) return;

    dispatch({ type: 'SET_LOADING', payload: { key: 'sending', value: true } });
    
    // Create optimistic message for immediate UI feedback
    const tempId = `temp-${Date.now()}`;
    const optimisticMessage: Message = {
      id: tempId,
      conversationId: state.currentConversation.id,
      sender: {
        id: user?.id || '',
        name: user?.name || 'You',
        avatar: user?.avatar || undefined
      },
      content: data.content,
      messageType: data.messageType || 'text',
      createdAt: new Date(),
      updatedAt: new Date(),
      status: 'sending',
      readBy: [],
      isEdited: false,
      isDeleted: false,
      replyTo: data.replyTo ? { id: data.replyTo } as Message : undefined
    };

    // Add optimistic message to local state immediately
    dispatch({ type: 'ADD_MESSAGE', payload: optimisticMessage });
    dispatch({ type: 'UPDATE_CONVERSATION_LAST_MESSAGE', payload: { conversationId: state.currentConversation.id, message: optimisticMessage } });
    
    try {
      // Send via WebSocket for real-time delivery
      state.socket.emit('send-message', {
        conversationId: state.currentConversation.id,
        text: data.content.text,
        type: data.messageType || 'text',
        replyTo: data.replyTo,
        attachments: data.attachments || []
      });

      // Set a timeout to mark message as failed if no confirmation received
      const timeoutId = setTimeout(() => {
        // Check if message still exists and is still in "sending" status before marking as failed
        const currentMessages = Array.isArray(state.messages) ? state.messages : [];
        const currentMessage = currentMessages.find(msg => msg.id === tempId);
        if (currentMessage && currentMessage.status === 'sending') {
          console.log('Message timeout - marking as failed:', tempId);
          dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { tempId, status: 'failed' } });
        }
      }, 10000); // 10 second timeout

      // Store timeout ID for cleanup (this would need to be managed in a more sophisticated way in production)
      (optimisticMessage as any).timeoutId = timeoutId;
      
      dispatch({ type: 'SET_LOADING', payload: { key: 'sending', value: false } });
    } catch (error: unknown) {
      console.error('Error sending message:', error);
      // Mark message as failed immediately
      dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { tempId, status: 'failed' } });
      dispatch({ type: 'SET_LOADING', payload: { key: 'sending', value: false } });
    }
  }, [token, state.socket, state.currentConversation, user]);

  // Set current conversation
  const setCurrentConversation = useCallback((conversation: Conversation | null) => {
    console.log('ChatContext: Setting current conversation:', conversation?.id);
    
    // Leave previous conversation room if any
    if (currentConversationRef.current && state.socket) {
      console.log('ChatContext: Leaving previous conversation room:', currentConversationRef.current.id);
      state.socket.emit('leave-conversation', { conversationId: currentConversationRef.current.id });
    }
    
    dispatch({ type: 'SET_CURRENT_CONVERSATION', payload: conversation });
    
    if (conversation) {
      // Reset messages to empty array when switching conversations
      dispatch({ type: 'SET_MESSAGES', payload: [] });
      
      // Join new conversation room
      if (state.socket && state.socket.connected) {
        console.log('ChatContext: Joining conversation room:', conversation.id);
        state.socket.emit('join-conversation', { conversationId: conversation.id });
      } else {
        console.warn('ChatContext: Cannot join conversation room - socket not connected');
      }
      
      // Fetch messages for the new conversation
      fetchMessages(conversation.id, true);
    }
  }, [fetchMessages, state.socket]);

  // Start typing
  const startTyping = useCallback((conversationId: string) => {
    if (!state.socket || !user) return;
    
    state.socket.emit('typing-start', { conversationId });
  }, [state.socket, user]);

  // Stop typing
  const stopTyping = useCallback((conversationId: string) => {
    if (!state.socket || !user) return;
    
    state.socket.emit('typing-stop', { conversationId });
  }, [state.socket, user]);

  // Mark as read
  const markAsRead = useCallback(async (conversationId: string) => {
    if (!token) return;
    
    try {
      await ConversationService.markAsRead(conversationId);
      dispatch({ type: 'CLEAR_CONVERSATION_UNREAD', payload: conversationId });
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  }, [token]);

  // Create conversation
  const createConversation = useCallback(async (participantIds: string[], name?: string) => {
    if (!token) return null;

    try {
       console.log('Creating conversation with participants:', participantIds);
      const rawConversation = await ConversationService.createConversation({
        participantIds,
        name,
      });
      
      console.log('Raw conversation response:', rawConversation);
      
      // Normalize the conversation response
      const normalizedConversation = ConversationService.normalizeConversation ? 
        ConversationService.normalizeConversation(rawConversation) : 
        rawConversation;
      
      console.log('Normalized conversation:', normalizedConversation);
      
      // Add to conversations list at the beginning
      dispatch({ type: 'SET_CONVERSATIONS', payload: [normalizedConversation, ...state.conversations] });
      
      // Auto-select the new conversation
      dispatch({ type: 'SET_CURRENT_CONVERSATION', payload: normalizedConversation });
      
      return normalizedConversation;
    } catch (error: unknown) {
      console.error('Error creating conversation:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to create conversation';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      return null;
    }
  }, [token, state.conversations]);

  // Online status actions
  const isUserOnline = useCallback((userId: string) => {
    return state.onlineUsers.has(userId);
  }, [state.onlineUsers]);

  const getUserStatus = useCallback((userId: string) => {
    return state.userStatuses.get(userId);
  }, [state.userStatuses]);

  const getOnlineUsers = useCallback(() => {
    return Array.from(state.onlineUsers);
  }, [state.onlineUsers]);

  // Error handling and reconnection actions
  const retryMessage = useCallback((messageId: string) => {
    // Find the failed message
    const failedMessage = state.messages.find(msg => msg.id === messageId);
    if (!failedMessage || failedMessage.status !== 'failed') return;

    // Mark as sending again
    dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { messageId, status: 'sending' } });

    // Retry sending the message
    if (state.socket && state.currentConversation) {
      try {
        state.socket.emit('send-message', {
          conversationId: state.currentConversation.id,
          text: failedMessage.content.text,
          type: failedMessage.messageType,
          replyTo: failedMessage.replyTo?.id,
          attachments: []
        });

        // Set timeout again
        const timeoutId = setTimeout(() => {
          dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { messageId, status: 'failed' } });
        }, 10000);

        // Store timeout ID
        (failedMessage as any).timeoutId = timeoutId;
      } catch (error) {
        console.error('Error retrying message:', error);
        dispatch({ type: 'UPDATE_MESSAGE_STATUS', payload: { messageId, status: 'failed' } });
      }
    }
  }, [state.messages, state.socket, state.currentConversation]);

  const getConnectionStatus = useCallback(() => {
    return state.connectionStatus;
  }, [state.connectionStatus]);

  const actions = {
    fetchConversations,
    fetchMessages,
    sendMessage,
    setCurrentConversation,
    startTyping,
    stopTyping,
    markAsRead,
    createConversation,
    isUserOnline,
    getUserStatus,
    getOnlineUsers,
    retryMessage,
    reconnect,
    getConnectionStatus,
  };

  return (
    <ChatContext.Provider value={{ state, actions }}>
      {children}
    </ChatContext.Provider>
  );
};

// Hook - moved inside the component to avoid fast refresh issues
export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};