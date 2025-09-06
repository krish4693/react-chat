import React from 'react';
import { Check, CheckCheck, Clock, AlertCircle } from 'lucide-react';
import type { Message } from '../../types/chat.ts';
import { MessageRetryButton } from './MessageRetryButton';

interface MessageItemProps {
  message: Message;
  isOwn: boolean;
  showAvatar?: boolean;
}

export const MessageItem: React.FC<MessageItemProps> = ({ message, isOwn, showAvatar = true }) => {
  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const getStatusIcon = () => {
    if (!isOwn) return null;
    
    switch (message.status) {
      case 'sending':
        return <Clock className="w-3 h-3 text-gray-400" />;
      case 'sent':
        return <Check className="w-3 h-3 text-gray-400" />;
      case 'delivered':
        return <CheckCheck className="w-3 h-3 text-gray-400" />;
      case 'read':
        return <CheckCheck className="w-3 h-3 text-blue-500" />;
      case 'failed':
        return <AlertCircle className="w-3 h-3 text-red-500" />;
      default:
        return null;
    }
  };

  const getMessageBgColor = () => {
    if (message.status === 'failed') {
      return isOwn ? 'bg-red-500 text-white' : 'bg-red-100 text-red-900';
    }
    return isOwn ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-900';
  };

  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`flex max-w-xs lg:max-w-md xl:max-w-lg ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isOwn && showAvatar && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-300 mr-2" />
        )}
        <div className="flex flex-col">
          <div className={`rounded-lg px-4 py-2 ${getMessageBgColor()}`}>
            <p className="text-sm">{message.content.text || 'File message'}</p>
            <div className={`flex items-center justify-between mt-1 ${isOwn ? 'text-blue-100' : 'text-gray-500'}`}>
              <p className="text-xs">
                {formatTime(message.createdAt)}
              </p>
              {getStatusIcon()}
            </div>
          </div>
          {/* Retry button for failed messages */}
          {isOwn && message.status === 'failed' && (
            <div className="mt-1 flex justify-end">
              <MessageRetryButton message={message} />
            </div>
          )}
        </div>
        {isOwn && showAvatar && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-300 ml-2" />
        )}
      </div>
    </div>
  );
};