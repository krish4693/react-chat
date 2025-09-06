import React from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { useChat } from '../../contexts/ChatContext';
import type { Message } from '../../types/chat';

interface MessageRetryButtonProps {
  message: Message;
  onRetry?: () => void;
}

export const MessageRetryButton: React.FC<MessageRetryButtonProps> = ({ 
  message, 
  onRetry 
}) => {
  const { actions } = useChat();

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      actions.retryMessage(message.id);
    }
  };

  if (message.status !== 'failed') {
    return null;
  }

  return (
    <div className="flex items-center space-x-2 text-red-500 text-xs">
      <AlertCircle className="w-3 h-3" />
      <span>Failed to send</span>
      <button
        onClick={handleRetry}
        className="flex items-center space-x-1 px-2 py-1 bg-red-100 hover:bg-red-200 rounded transition-colors"
        title="Retry sending message"
      >
        <RefreshCw className="w-3 h-3" />
        <span>Retry</span>
      </button>
    </div>
  );
};
