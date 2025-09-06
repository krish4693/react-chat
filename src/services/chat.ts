import { io, type Socket } from 'socket.io-client';
import type { Message, Conversation, SendMessageData, TypingIndicator } from '../types/chat.ts';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:8000';

class ChatService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private currentToken: string | null = null;

  // Public getter for socket instance
  getSocket(): Socket | null {
    return this.socket;
  }

  connect(token: string): void {
    console.log('ChatService: Attempting to connect to:', SOCKET_URL, 'with token:', token ? 'present' : 'missing');
    
    if (this.socket?.connected && this.currentToken === token) {
      console.log('ChatService: Already connected with same token');
      return;
    }

    // Disconnect existing connection if token changed
    if (this.socket?.connected && this.currentToken !== token) {
      console.log('ChatService: Token changed, disconnecting existing connection');
      this.disconnect();
    }

    this.currentToken = token;
    
    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
      forceNew: true, // Force new connection
    });

    console.log('ChatService: Socket instance created:', this.socket.id);
    this.setupSocketListeners();
  }

  disconnect(): void {
    if (this.socket) {
      console.log('ChatService: Disconnecting socket');
      this.socket.disconnect();
      this.socket = null;
      this.currentToken = null;
    }
  }

  reconnect(): void {
    console.log('ChatService: Manual reconnect requested');
    if (this.currentToken) {
      this.disconnect();
      setTimeout(() => {
        this.connect(this.currentToken!);
      }, 1000);
    }
  }


  getConnectionStatus(): 'connected' | 'connecting' | 'disconnected' | 'error' {
    if (!this.socket) return 'disconnected';
    if (this.socket.connected) return 'connected';
    if ((this.socket as any).connecting) return 'connecting';
    return 'error';
  }

  private setupSocketListeners() {
    if (!this.socket) {
      console.error('ChatService: Cannot setup listeners - socket is null');
      return;
    }

    console.log('ChatService: Setting up socket listeners');

    this.socket.on('connect', () => {
      console.log('ChatService: Connected to chat server with ID:', this.socket?.id);
      this.reconnectAttempts = 0;
      
      // Emit authentication event after successful connection
      if (this.currentToken) {
        console.log('ChatService: Emitting authenticate event');
        this.socket?.emit('authenticate', { token: this.currentToken });
      }
    });

    this.socket.on('disconnect', (reason: string) => {
      console.log('ChatService: Disconnected from chat server. Reason:', reason);
      if (reason === 'io server disconnect') {
        console.log('ChatService: Server initiated disconnect, attempting reconnection');
        // Server initiated disconnect, attempt reconnection
        this.socket?.connect();
      }
    });

    this.socket.on('connect_error', (error: Error) => {
      console.error('ChatService: Connection error:', error);
      console.error('ChatService: Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('ChatService: Max reconnection attempts reached');
      }
    });

    this.socket.on('unauthorized', (error: string) => {
      console.error('ChatService: Authentication failed:', error);
      this.disconnect();
      this.currentToken = null;
    });

    this.socket.on('authenticated', () => {
      console.log('ChatService: Successfully authenticated with chat server');
    });

    this.socket.on('reconnect', (attemptNumber: number) => {
      console.log('ChatService: Reconnected to chat server after', attemptNumber, 'attempts');
    });

    this.socket.on('reconnect_failed', () => {
      console.error('ChatService: Failed to reconnect to chat server');
    });

    // Add error handler for any unhandled errors
    this.socket.on('error', (error: Error) => {
      console.error('ChatService: Socket error:', error);
    });
  }

  // Conversation methods
  joinConversation(conversationId: string): void {
    if (this.socket) {
      this.socket.emit('join-conversation', conversationId);
    }
  }

  leaveConversation(conversationId: string): void {
    if (this.socket) {
      this.socket.emit('leave-conversation', conversationId);
    }
  }

  // Message methods
  sendMessage(data: SendMessageData): void {
    if (this.socket) {
      this.socket.emit('send-message', data);
    }
  }

  markMessagesRead(conversationId: string, messageIds: string[]): void {
    if (this.socket) {
      this.socket.emit('mark-messages-read', { conversationId, messageIds });
    }
  }

  // Typing indicators
  startTyping(conversationId: string): void {
    if (this.socket) {
      this.socket.emit('typing-start', conversationId);
    }
  }

  stopTyping(conversationId: string): void {
    if (this.socket) {
      this.socket.emit('typing-stop', conversationId);
    }
  }

  // Event listeners
  onNewMessage(callback: (message: Message) => void): void {
    if (this.socket) {
      this.socket.on('new-message', callback);
    }
  }

  onMessageDelivered(callback: (data: { messageId: string; userId: string }) => void): void {
    if (this.socket) {
      this.socket.on('message-delivered', callback);
    }
  }

  onMessageRead(callback: (data: { messageId: string; userId: string }) => void): void {
    if (this.socket) {
      this.socket.on('message-read', callback);
    }
  }

  onTypingStart(callback: (data: TypingIndicator) => void): void {
    if (this.socket) {
      this.socket.on('typing-start', callback);
    }
  }

  onTypingStop(callback: (data: TypingIndicator) => void): void {
    if (this.socket) {
      this.socket.on('typing-stop', callback);
    }
  }

  onUserOnline(callback: (userId: string) => void): void {
    if (this.socket) {
      this.socket.on('user-online', callback);
    }
  }

  onUserOffline(callback: (userId: string) => void): void {
    if (this.socket) {
      this.socket.on('user-offline', callback);
    }
  }

  onConversationUpdated(callback: (conversation: Conversation) => void): void {
    if (this.socket) {
      this.socket.on('conversation-updated', callback);
    }
  }

  // Remove listeners
  off(event: string, callback?: (...args: unknown[]) => void): void {
    if (this.socket) {
      if (callback) {
        this.socket.off(event, callback);
      } else {
        this.socket.off(event);
      }
    }
  }

  // Connection status
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getSocketId(): string | undefined {
    return this.socket?.id;
  }
}

export const chatService = new ChatService();