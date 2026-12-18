import React, { createContext, useContext, useMemo } from "react";

export interface DataPageConfig {
  termsDefinitions: Record<string, string>;
  dataUsageUrl: string;
}

const DataPageConfigContext = createContext<DataPageConfig | undefined>(
  undefined
);

interface DataPageConfigProviderProps {
  termsDefinitions: Record<string, string>;
  dataUsageUrl: string;
  children: React.ReactNode;
}

export const DataPageConfigProvider: React.FC<DataPageConfigProviderProps> = ({
  termsDefinitions,
  dataUsageUrl,
  children,
}) => {
  const value = useMemo(() => ({ termsDefinitions, dataUsageUrl }), [
    termsDefinitions,
    dataUsageUrl,
  ]);

  return (
    <DataPageConfigContext.Provider value={value}>
      {children}
    </DataPageConfigContext.Provider>
  );
};

export function useDataPageConfig(): DataPageConfig {
  const context = useContext(DataPageConfigContext);
  if (!context) {
    throw new Error(
      "useDataPageConfig must be used within a DataPageConfigProvider"
    );
  }
  return context;
}
