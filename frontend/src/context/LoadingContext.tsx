import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { LoadingModal } from '../components/ui/LoadingModal';

interface LoadingContextType {
  showLoading: (message?: string) => void;
  hideLoading: () => void;
  previewLoading: (message?: string, durationMs?: number) => void;
  withLoading: <T>(promise: Promise<T>, message?: string) => Promise<T>;
}

const LoadingContext = createContext<LoadingContextType | undefined>(undefined);

const SHOW_DELAY_MS = 300; // Threshold delay before showing modal (prevents modal for fast requests)
const MIN_VISIBLE_MS = 400; // Minimum time modal stays visible once displayed to avoid UI flickering

export const LoadingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [message, setMessage] = useState('Processing request...');

  const delayTimerRef = useRef<NodeJS.Timeout | null>(null);
  const shownTimeRef = useRef<number | null>(null);

  const showLoading = useCallback((msg?: string) => {
    if (msg) setMessage(msg);

    // If already visible, just update message
    if (shownTimeRef.current !== null) {
      setIsVisible(true);
      return;
    }

    // Clear any pending show timer
    if (delayTimerRef.current) {
      clearTimeout(delayTimerRef.current);
    }

    // Set threshold timer so fast operations (<300ms) do NOT pop up a modal
    delayTimerRef.current = setTimeout(() => {
      shownTimeRef.current = Date.now();
      setIsVisible(true);
    }, SHOW_DELAY_MS);
  }, []);

  const hideLoading = useCallback(() => {
    // Clear pending show timer if operation completed faster than threshold
    if (delayTimerRef.current) {
      clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }

    if (shownTimeRef.current !== null) {
      const elapsed = Date.now() - shownTimeRef.current;
      const remaining = MIN_VISIBLE_MS - elapsed;

      if (remaining > 0) {
        setTimeout(() => {
          setIsVisible(false);
          shownTimeRef.current = null;
        }, remaining);
      } else {
        setIsVisible(false);
        shownTimeRef.current = null;
      }
    } else {
      setIsVisible(false);
    }
  }, []);

  const previewLoading = useCallback((msg = 'Previewing NEXORA Loading Modal...', durationMs = 3500) => {
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    setMessage(msg);
    shownTimeRef.current = Date.now();
    setIsVisible(true);

    setTimeout(() => {
      hideLoading();
    }, durationMs);
  }, [hideLoading]);

  const withLoading = useCallback(async <T,>(promise: Promise<T>, msg?: string): Promise<T> => {
    showLoading(msg);
    try {
      const result = await promise;
      return result;
    } finally {
      hideLoading();
    }
  }, [showLoading, hideLoading]);

  return (
    <LoadingContext.Provider value={{ showLoading, hideLoading, previewLoading, withLoading }}>
      {children}
      <LoadingModal isOpen={isVisible} message={message} />
    </LoadingContext.Provider>
  );
};

export const useLoading = (): LoadingContextType => {
  const context = useContext(LoadingContext);
  if (!context) {
    throw new Error('useLoading must be used within a LoadingProvider');
  }
  return context;
};
