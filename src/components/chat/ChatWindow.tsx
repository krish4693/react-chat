import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Paperclip, Smile, MessageSquare } from 'lucide-react';
import { useChat } from '../../contexts/ChatContext';
import { useAuth } from '../../hooks/useAuth';
import { MessageItem } from './MessageItem';
import { OnlineStatusIndicator } from './OnlineStatusIndicator';

interface ChatWindowProps {
  conversationId: string;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({ conversationId }) => {
  const [message, setMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { state, actions } = useChat();
  const { user: currentUser } = useAuth();

  const { messages = [], currentConversation, loading, typingIndicators, connectionStatus, isNetworkOffline } = state;

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    if (!isTyping) {
      setIsTyping(true);
      actions.startTyping(conversationId);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      actions.stopTyping(conversationId);
    }, 1000);
  }, [isTyping, actions, conversationId]);

  // Handle send message
  const handleSendMessage = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!message.trim() || !currentConversation) return;

    try {
      await actions.sendMessage({
        conversationId: conversationId,
        content: {
          text: message.trim(),
        },
        messageType: 'text',
      });
      setMessage('');
      setIsTyping(false);
      
      // Clear typing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      
      actions.stopTyping(conversationId);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  }, [message, currentConversation, actions, conversationId]);

  // Handle file upload
  const handleFileUpload = useCallback(async (files: FileList) => {
    // TODO: Implement file upload
    console.log('File upload not implemented yet:', files);
  }, []);

  // Get typing users for current conversation
  const getTypingUsers = useCallback(() => {
    return typingIndicators.filter(
      indicator => indicator.conversationId === conversationId
    );
  }, [typingIndicators, conversationId]);

  const typingUsers = getTypingUsers();

  if (!currentConversation) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Select a conversation</h3>
          <p className="text-sm text-gray-500">Choose a conversation to start messaging</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-white">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center">
          <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center mr-3">
            <span className="text-white font-medium">
              {currentConversation.name?.charAt(0).toUpperCase() || 
               (currentConversation.type === 'individual' 
                 ? currentConversation.participants.find(p => p.id !== currentUser?.id)?.name.charAt(0).toUpperCase() || '?'
                 : currentConversation.participants[0]?.name.charAt(0).toUpperCase() || '?')}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {currentConversation.name || 
               (currentConversation.type === 'individual' 
                 ? currentConversation.participants.find(p => p.id !== currentUser?.id)?.name || 'Unknown User'
                 : currentConversation.participants.map(p => p.name).join(', '))}
            </h2>
            {/* Show online status for individual conversations */}
            {currentConversation.type === 'individual' && currentConversation.participants.length > 0 ? (
              <OnlineStatusIndicator 
                userId={currentConversation.participants.find(p => p.id !== currentUser?.id)?.id || currentConversation.participants[0].id}
                showText={true}
                size="sm"
                className="text-sm"
              />
            ) : (
              <div className="flex items-center text-sm text-gray-500">
                <div className={`w-2 h-2 rounded-full mr-2 ${
                  connectionStatus === 'connected' ? 'bg-green-500' : 
                  connectionStatus === 'connecting' || connectionStatus === 'reconnecting' ? 'bg-yellow-500' : 
                  'bg-red-500'
                }`} />
                {connectionStatus === 'connected' ? 'Connected' : 
                 connectionStatus === 'connecting' ? 'Connecting...' :
                 connectionStatus === 'reconnecting' ? 'Reconnecting...' :
                 connectionStatus === 'error' ? 'Connection Error' :
                 'Disconnected'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loading.messages && (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        )}

        {messages.length === 0 && !loading.messages && (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <MessageSquare className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No messages yet</h3>
            <p className="text-sm text-gray-500">Start a conversation by sending a message</p>
          </div>
        )}

        {Array.isArray(messages) && messages.map((message) => (
          <MessageItem key={message.id} message={message} isOwn={message.sender.id === currentUser?.id} />
        ))}
        
        {typingUsers.length > 0 && (
          <div className="flex items-center space-x-2 text-sm text-gray-500 py-2">
            <div className="flex space-x-1">
              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
            </div>
            <span>
              {typingUsers.length === 1 
                ? `${typingUsers[0].userName} is typing...`
                : `${typingUsers.length} people are typing...`}
            </span>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="px-4 py-4 border-t border-gray-200">
        {/* Network offline indicator */}
        {isNetworkOffline && (
          <div className="mb-2 p-2 bg-gray-100 rounded-lg text-sm text-gray-600 text-center">
            You're offline. Messages will be sent when connection is restored.
          </div>
        )}
        
        <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => document.getElementById('file-upload')?.click()}
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
            disabled={isNetworkOffline || connectionStatus !== 'connected'}
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <input
            id="file-upload"
            type="file"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
            disabled={isNetworkOffline || connectionStatus !== 'connected'}
          />
          
          <div className="flex-1">
            <input
              type="text"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (!isNetworkOffline && connectionStatus === 'connected') {
                  handleTyping();
                }
              }}
              onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage(e)}
              placeholder={isNetworkOffline ? "You're offline..." : "Type a message..."}
              className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                isNetworkOffline || connectionStatus !== 'connected' ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
              disabled={loading.sending || isNetworkOffline || connectionStatus !== 'connected'}
            />
          </div>

          <button
            type="button"
            className="p-2 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
            disabled={isNetworkOffline || connectionStatus !== 'connected'}
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            type="submit"
            disabled={!message.trim() || loading.sending || isNetworkOffline || connectionStatus !== 'connected'}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {loading.sending ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};