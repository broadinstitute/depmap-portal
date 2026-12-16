import React, { createContext, useContext } from "react";

export type TermsDefinitions = Record<string, string>;

const TermsDefinitionsContext = createContext<TermsDefinitions>({});

interface TermsDefinitionsProviderProps {
  termsDefinitions: TermsDefinitions;
  children: React.ReactNode;
}

export const TermsDefinitionsProvider: React.FC<TermsDefinitionsProviderProps> = ({
  termsDefinitions,
  children,
}) => (
  <TermsDefinitionsContext.Provider value={termsDefinitions}>
    {children}
  </TermsDefinitionsContext.Provider>
);

export function useTermsDefinitions(): TermsDefinitions {
  return useContext(TermsDefinitionsContext);
}
