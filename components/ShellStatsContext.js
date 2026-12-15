'use client';

import React, { createContext, useContext, useState } from 'react';

const ShellStatsContext = createContext({
  stats: null,
  setStats: () => {},
});

export function ShellStatsProvider({ children }) {
  const [stats, setStats] = useState(null);
  return (
    <ShellStatsContext.Provider value={{ stats, setStats }}>
      {children}
    </ShellStatsContext.Provider>
  );
}

export function useShellStats() {
  return useContext(ShellStatsContext);
}
