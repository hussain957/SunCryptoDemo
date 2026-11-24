import React, { createContext, useContext, useState } from 'react';

interface AuthContextType {
  isLoggedIn: boolean;
  setIsLoggedIn: (val: boolean) => void;
  hideBalance: boolean;
  setHideBalance: React.Dispatch<React.SetStateAction<boolean>>;
  user: {
    name: string;
    email: string;
    uid: string;
    initials: string;
    balance: string;
    marginMode: string;
  };
  login: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: true,
  setIsLoggedIn: () => {},
  hideBalance: false,
  setHideBalance: () => {},
  user: {
    name: 'Trader',
    email: 'trader@email.com',
    uid: '391790',
    initials: 'TR',
    balance: '₹32,16,000',
    marginMode: 'Cross',
  },
  login: () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);

  const user = {
    name: 'Trader',
    email: 'trader@email.com',
    uid: '391790',
    initials: 'TR',
    balance: '₹32,16,000',
    marginMode: 'Cross',
  };

  const login = () => setIsLoggedIn(true);
  const logout = () => setIsLoggedIn(false);

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        setIsLoggedIn,
        hideBalance,
        setHideBalance,
        user,
        login,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

