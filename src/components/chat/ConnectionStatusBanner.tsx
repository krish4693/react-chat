import React from 'react';
import { WifiOff, AlertCircle, RefreshCw } from 'lucide-react';
import { useChat } from '../../contexts/ChatContext';

export const ConnectionStatusBanner: React.FC = () => {
  const { state, actions } = useChat();
  
  const { connectionStatus, error, reconnectAttempts, isOffline } = state;
  
  // Don't show banner when connected and no errors
  if (connectionStatus === 'connected' && !error && !isOffline) {
    return null;
  }

  const getBannerConfig = () => {
    if (isOffline) {
      return {
        bgColor: 'bg-gray-600',
        icon: <WifiOff className="w-4 h-4" />,
        text: 'You\'re offline. Check your internet connection.',
        showRetry: false,
      };
    }

    switch (connectionStatus) {
      case 'connecting':
        return {
          bgColor: 'bg-blue-600',
          icon: <RefreshCw className="w-4 h-4 animate-spin" />,
          text: 'Connecting to chat server...',
          showRetry: false,
        };
      case 'reconnecting':
        return {
          bgColor: 'bg-yellow-600',
          icon: <RefreshCw className="w-4 h-4 animate-spin" />,
          text: `Reconnecting... (Attempt ${reconnectAttempts})`,
          showRetry: false,
        };
      case 'error':
        return {
          bgColor: 'bg-red-600',
          icon: <AlertCircle className="w-4 h-4" />,
          text: error || 'Connection failed. Please try again.',
          showRetry: true,
        };
      case 'disconnected':
        return {
          bgColor: 'bg-gray-600',
          icon: <WifiOff className="w-4 h-4" />,
          text: 'Disconnected from chat server.',
          showRetry: true,
        };
      default:
        return {
          bgColor: 'bg-gray-600',
          icon: <WifiOff className="w-4 h-4" />,
          text: 'Connection status unknown.',
          showRetry: true,
        };
    }
  };

  const config = getBannerConfig();

  return (
    <div className={`${config.bgColor} text-white px-4 py-2 flex items-center justify-between text-sm`}>
      <div className="flex items-center space-x-2">
        {config.icon}
        <span>{config.text}</span>
      </div>
      
      {config.showRetry && (
        <button
          onClick={actions.reconnect}
          className="flex items-center space-x-1 px-2 py-1 bg-white bg-opacity-20 rounded hover:bg-opacity-30 transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};
