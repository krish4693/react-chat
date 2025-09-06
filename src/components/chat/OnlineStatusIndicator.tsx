import React from 'react';
import { useChat } from '../../contexts/ChatContext';

interface OnlineStatusIndicatorProps {
  userId: string;
  showText?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const OnlineStatusIndicator: React.FC<OnlineStatusIndicatorProps> = ({
  userId,
  showText = false,
  size = 'md',
  className = ''
}) => {
  const { actions } = useChat();
  
  const isOnline = actions.isUserOnline(userId);
  const userStatus = actions.getUserStatus(userId);
  
  const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4'
  };
  
  const getStatusColor = () => {
    if (!isOnline) return 'bg-gray-400';
    
    switch (userStatus?.status) {
      case 'online':
        return 'bg-green-500';
      case 'away':
        return 'bg-yellow-500';
      case 'busy':
        return 'bg-red-500';
      default:
        return 'bg-green-500';
    }
  };
  
  const getStatusText = () => {
    if (!isOnline) return 'Offline';
    
    switch (userStatus?.status) {
      case 'online':
        return 'Online';
      case 'away':
        return 'Away';
      case 'busy':
        return 'Busy';
      default:
        return 'Online';
    }
  };
  
  const getLastSeenText = () => {
    // Only show last seen if user is actually offline
    if (isOnline || !userStatus?.lastSeen) return '';
    
    const now = new Date();
    const lastSeen = new Date(userStatus.lastSeen);
    const diffInMinutes = Math.floor((now.getTime() - lastSeen.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays}d ago`;
  };

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <div className={`${sizeClasses[size]} ${getStatusColor()} rounded-full border-2 border-white shadow-sm`} />
      {showText && (
        <span className="text-sm text-gray-600">
          {isOnline ? getStatusText() : `Last seen ${getLastSeenText()}`}
        </span>
      )}
    </div>
  );
};
