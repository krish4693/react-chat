import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { useChat } from '../../contexts/ChatContext';
import { useAuth } from '../../hooks/useAuth';
import { NewConversationModal } from './NewConversationModal';
import { OnlineStatusIndicator } from './OnlineStatusIndicator';
import type { Conversation } from '../../types/chat.ts';

interface ConversationSidebarProps {
  activeConversationId: string | null;
  onConversationSelect: (conversationId: string | null) => void;
}

const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  activeConversationId,
  onConversationSelect,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [hasInitialized, setHasInitialized] = useState(false);
  const [isNewConversationModalOpen, setIsNewConversationModalOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { state, actions } = useChat();

  const { conversations, loading, pagination } = state;

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Mark as initialized after first render
  useEffect(() => {
    setHasInitialized(true);
  }, []);

  // Fetch conversations on search change (only after initialization and only for actual searches)
  useEffect(() => {
    if (hasInitialized && debouncedSearchTerm.trim()) {
      console.log('ConversationSidebar: Searching for:', debouncedSearchTerm);
      actions.fetchConversations(debouncedSearchTerm, true);
    }
  }, [debouncedSearchTerm, hasInitialized]); // Removed actions.fetchConversations to prevent re-runs

  // Handle infinite scroll
  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current) return;

    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isNearBottom = scrollTop + clientHeight >= scrollHeight - 10;

    if (isNearBottom && !loading.conversations && pagination.conversations.hasMore) {
      actions.fetchConversations(debouncedSearchTerm);
    }
  }, [loading.conversations, pagination.conversations.hasMore, debouncedSearchTerm, actions]);

  const filteredConversations = useMemo(() => {
    return conversations;
  }, [conversations]);

  const formatLastMessageTime = (timestamp: Date) => {
    const now = new Date();
    const messageTime = new Date(timestamp);
    const diffInHours = (now.getTime() - messageTime.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return messageTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 168) {
      return messageTime.toLocaleDateString('en-US', { weekday: 'short' });
    } else {
      return messageTime.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  const getConversationName = (conversation: Conversation) => {
    if (conversation.name) return conversation.name;
    
    // For individual conversations, show only the other person's name
    if (conversation.type === 'individual') {
      const { user } = useAuth();
      const otherParticipant = conversation.participants.find(p => p.id !== user?.id);
      return otherParticipant?.name || 'Unknown User';
    }
    
    // For group conversations, show all participant names
    return conversation.participants
      .map(p => p.name)
      .join(', ');
  };



  return (
    <>
      <div className="flex flex-col h-full bg-white border-r border-gray-200">
        {/* Header with New Chat Button */}
        <div className="p-4 border-b border-gray-200">
          {/* New Chat Button */}
          <button
            onClick={() => setIsNewConversationModalOpen(true)}
            className="w-full mb-4 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 flex items-center justify-center transition-colors"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Chat
          </button>

          {/* Search Input */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search conversations..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <svg
              className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
        </div>

      {/* Conversations List */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto"
        onScroll={handleScroll}
      >
        {loading.conversations && conversations.length === 0 && (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        )}

        {filteredConversations.length === 0 && !loading.conversations && (
          <div className="text-center py-8 text-gray-500">
            {searchTerm ? 'No conversations found' : 'No conversations yet'}
          </div>
        )}

        {filteredConversations.map((conversation) => {

          const isActive = activeConversationId === conversation.id;

          return (
            <div
              key={conversation.id}
              onClick={() => onConversationSelect(conversation.id)}
              className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors ${
                isActive ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
              }`}
            >
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0 relative">
                  <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
                    <span className="text-sm font-medium text-gray-700">
                      {getConversationName(conversation).charAt(0).toUpperCase()}
                    </span>
                  </div>
                  {/* Online status indicator for individual conversations */}
                  {conversation.type === 'individual' && conversation.participants.length > 0 && (
                    <div className="absolute -bottom-1 -right-1">
                      <OnlineStatusIndicator 
                        userId={conversation.participants[0].id} 
                        size="sm"
                      />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-medium text-gray-900 truncate">
                      {getConversationName(conversation)}
                    </h3>
                    {conversation.lastMessage?.createdAt && (
                      <span className="text-xs text-gray-500">
                        {formatLastMessageTime(conversation.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>
                  {conversation.lastMessage && (
                    <p className="text-sm text-gray-600 truncate mt-1">
                      {conversation.lastMessage.content.text || 'File message'}
                    </p>
                  )}
                </div>
                {conversation.unreadCount && conversation.unreadCount > 0 && (
                  <div className="flex-shrink-0">
                    <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-blue-500 rounded-full">
                      {conversation.unreadCount}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading.conversations && conversations.length > 0 && (
          <div className="flex justify-center items-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        )}
      </div>
    </div>

    {/* New Conversation Modal */}
    <NewConversationModal
      isOpen={isNewConversationModalOpen}
      onClose={() => setIsNewConversationModalOpen(false)}
    />
    </>
  );
};

export default ConversationSidebar;