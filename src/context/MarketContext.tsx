import React, { createContext, useContext, useState } from 'react';

interface MarketContextType {
  activeSymbol: string;
  setActiveSymbol: (symbol: string) => void;
}

const MarketContext = createContext<MarketContextType>({
  activeSymbol: 'BTCUSDT',
  setActiveSymbol: () => {},
});

export const MarketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSymbol, setActiveSymbol] = useState<string>('BTCUSDT');

  return (
    <MarketContext.Provider value={{ activeSymbol, setActiveSymbol }}>
      {children}
    </MarketContext.Provider>
  );
};

export const useMarket = () => useContext(MarketContext);
