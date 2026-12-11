import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, ToastProvider } from '@mp/dying';
import { ErrorBoundary } from './components/ErrorBoundary';
import App from './App';
import './app.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5 * 60 * 1000, retry: 1, refetchOnWindowFocus: false },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider defaultTheme="oled" enableSystem storageKey="dying-theme">
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ErrorBoundary onGoHome={() => window.location.reload()}>
            <App />
          </ErrorBoundary>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
