import React from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { useChat } from '../../contexts/ChatContext';

export const OfflineIndicator: React.FC = () => {
  const { state } = useChat();
  
  const { isOffline, connectionStatus } = state;
  
  // Don't show if online and connected
  if (!isOffline && connectionStatus === 'connected') {
    return null;
  }

  const getIndicatorConfig = () => {
    if (isOffline) {
      return {
        icon: <WifiOff className="w-4 h-4" />,
        text: 'You\'re offline',
        bgColor: 'bg-gray-600',
        showReconnect: false,
      };
    }

    switch (connectionStatus) {
      case 'connecting':
        return {
          icon: <Wifi className="w-4 h-4 animate-pulse" />,
          text: 'Connecting...',
          bgColor: 'bg-blue-600',
          showReconnect: false,
        };
      case 'reconnecting':
        return {
          icon: <Wifi className="w-4 h-4 animate-pulse" />,
          text: 'Reconnecting...',
          bgColor: 'bg-yellow-600',
          showReconnect: false,
        };
      case 'error':
        return {
          icon: <WifiOff className="w-4 h-4" />,
          text: 'Connection error',
          bgColor: 'bg-red-600',
          showReconnect: true,
        };
      default:
        return {
          icon: <WifiOff className="w-4 h-4" />,
          text: 'Disconnected',
          bgColor: 'bg-gray-600',
          showReconnect: true,
        };
    }
  };

  const config = getIndicatorConfig();

  return (
    <div className={`${config.bgColor} text-white px-3 py-2 flex items-center justify-center text-sm`}>
      <div className="flex items-center space-x-2">
        {config.icon}
        <span>{config.text}</span>
      </div>
    </div>
  );
};
