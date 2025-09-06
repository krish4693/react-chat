import React, { useState, useEffect } from 'react';
import ConversationSidebar from '../components/chat/ConversationSidebar';
import { ChatWindow } from '../components/chat/ChatWindow';
import { ConnectionStatusBanner } from '../components/chat/ConnectionStatusBanner';
import { ChatErrorBoundary } from '../components/chat/ChatErrorBoundary';
import { useChat } from '../contexts/ChatContext';

const ChatPage: React.FC = () => {
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const { state, actions } = useChat();

  const { conversations } = state;

  // Initial fetch conversations on page mount
  useEffect(() => {
    console.log('ChatPage mounted - fetching conversations');
    // Only fetch if we don't already have conversations
    if (conversations.length === 0) {
      actions.fetchConversations('', true);
    }
  }, []); // Empty dependency array - only run once on mount

  // Auto-select first conversation on load
  useEffect(() => {
    if (conversations.length > 0 && !activeConversationId) {
      setActiveConversationId(conversations[0].id);
      actions.setCurrentConversation(conversations[0]);
    }
  }, [conversations, activeConversationId, actions]);

  const handleConversationSelect = (conversationId: string | null) => {
    setActiveConversationId(conversationId);
    if (conversationId) {
      const conversation = conversations.find(c => c.id === conversationId);
      if (conversation) {
        actions.setCurrentConversation(conversation);
      }
    } else {
      actions.setCurrentConversation(null);
    }
  };

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Sidebar */}
      <div className="w-80 border-r border-gray-200">
        <ChatErrorBoundary>
          <ConversationSidebar
            activeConversationId={activeConversationId}
            onConversationSelect={handleConversationSelect}
          />
        </ChatErrorBoundary>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Connection Status Banner */}
        <ConnectionStatusBanner />
        
        <ChatErrorBoundary>
          {activeConversationId ? (
            <ChatWindow conversationId={activeConversationId} />
          ) : (
            <div className="flex-1 flex items-center justify-center bg-gray-50">
              <div className="text-center">
                <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Welcome to Chat</h3>
                <p className="text-sm text-gray-500">Select a conversation to start messaging</p>
              </div>
            </div>
          )}
        </ChatErrorBoundary>
      </div>
    </div>
  );
};

export default ChatPage;