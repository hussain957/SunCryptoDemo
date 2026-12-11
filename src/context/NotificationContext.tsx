import React, { createContext, useContext, useState, useMemo } from 'react';

export type NotificationCategory = 'Account' | 'Trading' | 'Price alerts' | 'Offers';
export type NotificationTone = 'accent' | 'pos' | 'warn' | 'info';
export type NotificationIconName = 'pin' | 'circle-check' | 'bell-ring' | 'landmark';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  tag: string;
  text: string;
  time: string;
  icon: NotificationIconName;
  tone: NotificationTone;
  unread: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    category: 'Offers',
    tag: 'PINNED · OFFERS',
    text: 'Welcome to your inbox — learn how to organise notifications',
    time: '4h',
    icon: 'pin',
    tone: 'accent',
    unread: true,
  },
  {
    id: 'n2',
    category: 'Trading',
    tag: 'TRADING',
    text: 'Order filled · Buy 0.020 BTCUSD @ 81,950.00',
    time: '1h',
    icon: 'circle-check',
    tone: 'pos',
    unread: true,
  },
  {
    id: 'n3',
    category: 'Price alerts',
    tag: 'PRICE ALERT',
    text: 'BTCUSD crossed 82,500.00',
    time: '2h',
    icon: 'bell-ring',
    tone: 'warn',
    unread: true,
  },
  {
    id: 'n4',
    category: 'Account',
    tag: 'ACCOUNT',
    text: 'Deposit of ₹50,000 credited',
    time: '1d',
    icon: 'landmark',
    tone: 'info',
    unread: false,
  },
];

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: INITIAL_NOTIFICATIONS,
  unreadCount: 3,
  markAsRead: () => {},
  markAllRead: () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  const unreadCount = useMemo(
    () => notifications.filter((item) => item.unread).length,
    [notifications]
  );

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    );
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        markAsRead,
        markAllRead,
      }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);

