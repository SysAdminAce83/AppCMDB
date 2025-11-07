import React, { useState, useEffect } from 'react';
import { Notification } from '../types';

interface NotificationToastProps {
  notification: Notification;
  onDismiss: (id: string) => void;
  timeout?: number; // in milliseconds
}

const NotificationToast: React.FC<NotificationToastProps> = ({ notification, onDismiss, timeout = 5000 }) => {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(false);
      onDismiss(notification.id);
    }, timeout);

    return () => clearTimeout(timer);
  }, [notification.id, onDismiss, timeout]);

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss(notification.id);
  };

  if (!isVisible) return null;

  let bgColor = 'bg-blue-500';
  let borderColor = 'border-blue-700';
  switch (notification.type) {
    case 'warning':
      bgColor = 'bg-yellow-500';
      borderColor = 'border-yellow-700';
      break;
    case 'critical':
      bgColor = 'bg-red-500';
      borderColor = 'border-red-700';
      break;
    case 'info':
    default:
      bgColor = 'bg-blue-500';
      borderColor = 'border-blue-700';
      break;
  }

  return (
    <div
      className={`fixed right-4 bottom-4 w-80 p-4 rounded-lg shadow-lg text-white transform transition-transform duration-300 ease-out z-[999] ${
        isVisible ? 'translate-x-0' : 'translate-x-full'
      } ${bgColor} border-l-4 ${borderColor}`}
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div className="flex justify-between items-start">
        <p className="font-semibold text-sm">{notification.message}</p>
        <button
          onClick={handleDismiss}
          className="ml-4 text-white hover:text-gray-100 opacity-80 hover:opacity-100 transition-opacity"
          aria-label="Dismiss notification"
        >
          &times;
        </button>
      </div>
    </div>
  );
};

export default NotificationToast;