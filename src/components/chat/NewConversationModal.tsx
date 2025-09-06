import React, { useState, useEffect, useCallback } from 'react';
import { X, UserX, AlertCircle, Plus, MessageCircle } from 'lucide-react';
import { userService } from '../../services/user';
import { useChat } from '../../contexts/ChatContext';
import { useAuth } from '../../hooks/useAuth';
import type { SearchUser } from '../../types/chat';

interface NewConversationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NewConversationModal: React.FC<NewConversationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');
  const { state, actions } = useChat();
  const { user: currentUser } = useAuth();

  const loadAllUsers = useCallback(async () => {
    setIsLoading(true);
    setError('');
    
    try {
      console.log('Loading all users for conversation creation...');
      const response = await userService.getAllUsers();
      console.log('Users loaded:', response.data.length);
      
      // Filter out the current user from the list
      const filteredUsers = response.data.filter(user => {
        if (!currentUser) return true;
        return user.id !== currentUser.id;
      });
      
      console.log('Users after filtering out current user:', filteredUsers.length);
      setUsers(filteredUsers);
    } catch (err) {
      console.error('Error loading users:', err);
      setError(err instanceof Error ? err.message : 'Failed to load users');
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  // Load all users when modal opens
  useEffect(() => {
    if (isOpen && currentUser) {
      loadAllUsers();
    }
  }, [isOpen, loadAllUsers]);

  // Check if a conversation already exists with this user
  const findExistingConversation = useCallback((userId: string) => {
    if (!currentUser) return null;
    
    return state.conversations.find(conversation => {
      // Check if it's an individual conversation
      if (conversation.type !== 'individual') return false;
      
      // Check if the conversation has exactly 2 participants (current user + target user)
      if (conversation.participants.length !== 2) return false;
      
      // Check if both current user and target user are participants
      const participantIds = conversation.participants.map(p => p.id);
      return participantIds.includes(currentUser.id) && participantIds.includes(userId);
    });
  }, [state.conversations, currentUser]);

  const handleUserSelect = async (user: SearchUser) => {
    // First check if conversation already exists
    const existingConversation = findExistingConversation(user.id);
    
    if (existingConversation) {
      console.log('Conversation already exists with user:', user.name);
      // Select the existing conversation and close modal
      actions.setCurrentConversation(existingConversation);
      onClose();
      return;
    }

    setIsCreating(true);
    setError('');

    try {
      console.log('Creating new conversation with user:', user);
      const conversation = await actions.createConversation([user.id]);
      
      if (conversation) {
        console.log('Conversation created successfully:', conversation);
        onClose();
        // Reset modal state
        setUsers([]);
      }
    } catch (err) {
      console.error('Error creating conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to create conversation');
    } finally {
      setIsCreating(false);
    }
  };

  const handleClose = () => {
    if (!isCreating) {
      onClose();
      // Reset state
      setUsers([]);
      setError('');
    }
  };

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isCreating) {
        handleClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, isCreating]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[600px] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Start New Chat</h2>
            <p className="text-sm text-gray-500 mt-1">Choose someone to start a conversation with</p>
          </div>
          <button
            onClick={handleClose}
            disabled={isCreating}
            className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mx-4 mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 text-red-600 mr-2 flex-shrink-0" />
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          </div>
        )}

        {/* User List */}
        <div className="flex-1 overflow-y-auto">
          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2 text-gray-600">Loading people...</span>
            </div>
          )}

          {/* Empty State - No Users */}
          {!isLoading && users.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500">
              <UserX className="w-12 h-12 mb-2" />
              <p className="text-lg font-medium">No people available</p>
              <p className="text-sm">There are currently no other users to start a chat with</p>
            </div>
          )}

          {/* User Results */}
          {!isLoading && users.length > 0 && (
            <div className="py-2">
              {users.map((user) => {
                const existingConversation = findExistingConversation(user.id);
                const hasExistingChat = !!existingConversation;
                
                return (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-3 hover:bg-gray-50 mx-2 rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-medium text-gray-700">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900 truncate">{user.name}</p>
                        <p className="text-sm text-gray-500 truncate">{user.phone}</p>
                        {hasExistingChat && (
                          <p className="text-xs text-blue-600 truncate">Already chatting</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleUserSelect(user)}
                      disabled={isCreating}
                      className={`px-3 py-1.5 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1 text-sm transition-colors ${
                        hasExistingChat
                          ? 'bg-green-600 text-white hover:bg-green-700'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      {isCreating ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          <span>Creating...</span>
                        </>
                      ) : hasExistingChat ? (
                        <>
                          <MessageCircle className="w-4 h-4" />
                          <span>Open Chat</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>Start Chat</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center p-4 border-t bg-gray-50">
          <p className="text-sm text-gray-500">
            {users.length > 0 ? `${users.length} people available` : ''}
          </p>
          <button
            onClick={handleClose}
            disabled={isCreating}
            className="px-4 py-2 text-gray-600 hover:text-gray-800 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
