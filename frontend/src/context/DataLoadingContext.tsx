import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { DataLoadingModal } from '../components/ui/DataLoadingModal';
import { subscribeApiLoading } from '../utils/api';

interface DataLoadingContextType {
  isLoading: boolean;
  title?: string;
  subtitle?: string;
  showLoading: (title?: string, subtitle?: string) => void;
  hideLoading: () => void;
}

const DataLoadingContext = createContext<DataLoadingContextType | undefined>(undefined);

export const DataLoadingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRequests, setActiveRequests] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [customTitle, setCustomTitle] = useState<string | undefined>(undefined);
  const [customSubtitle, setCustomSubtitle] = useState<string | undefined>(undefined);

  // Lag threshold: Only show modal if request takes longer than 450ms
  useEffect(() => {
    let timer: NodeJS.Timeout | undefined;

    if (activeRequests > 0) {
      timer = setTimeout(() => {
        setShowModal(true);
      }, 450);
    } else {
      setShowModal(false);
      setCustomTitle(undefined);
      setCustomSubtitle(undefined);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [activeRequests]);

  useEffect(() => {
    const unsubscribe = subscribeApiLoading((loading) => {
      if (loading) {
        setActiveRequests((prev) => prev + 1);
      } else {
        setActiveRequests((prev) => Math.max(0, prev - 1));
      }
    });
    return unsubscribe;
  }, []);

  const showLoading = useCallback((title?: string, subtitle?: string) => {
    if (title) setCustomTitle(title);
    if (subtitle) setCustomSubtitle(subtitle);
    setActiveRequests((prev) => prev + 1);
  }, []);

  const hideLoading = useCallback(() => {
    setActiveRequests((prev) => {
      const next = Math.max(0, prev - 1);
      if (next === 0) {
        setCustomTitle(undefined);
        setCustomSubtitle(undefined);
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      isLoading: showModal,
      title: customTitle,
      subtitle: customSubtitle,
      showLoading,
      hideLoading,
    }),
    [showModal, customTitle, customSubtitle, showLoading, hideLoading]
  );

  return (
    <DataLoadingContext.Provider value={value}>
      {children}
      <DataLoadingModal
        isOpen={value.isLoading}
        title={value.title || 'Data Fetch Lag Detected'}
        subtitle={value.subtitle || 'Streaming NEXORA data payload from cloud server...'}
      />
    </DataLoadingContext.Provider>
  );
};

export const useDataLoading = () => {
  const context = useContext(DataLoadingContext);
  if (!context) {
    throw new Error('useDataLoading must be used within a DataLoadingProvider');
  }
  return context;
};
