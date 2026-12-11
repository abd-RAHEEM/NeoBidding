import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Header } from './components/common/Header';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SessionGuardModals } from './components/common/SessionGuardModals';
import { SessionGuardProvider, useSessionGuard } from './context/SessionGuardContext';
import { AuctionsListPage } from './pages/AuctionsListPage';
import { CreateRfqPage } from './pages/CreateRfqPage';
import { AuctionDetailPage } from './pages/AuctionDetailPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2000,
      retry: 1,
    },
  },
});

const AppShell: React.FC = () => {
  const { isBlurred } = useSessionGuard();

  return (
    <>
      <div
        className={`min-h-screen flex flex-col bg-bg text-ink transition-all duration-300 ${
          isBlurred ? 'blur-sm pointer-events-none select-none' : ''
        }`}
      >
        <Header />
        <main className="flex-1">
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<AuctionsListPage />} />
              <Route path="/rfqs/new" element={<CreateRfqPage />} />
              <Route path="/rfqs/:id" element={<AuctionDetailPage />} />
            </Routes>
          </ErrorBoundary>
        </main>
        <footer className="border-t border-hairline py-4 px-4 bg-surface text-center text-xs font-mono text-muted">
          NeoBidding: British Auction RFQ System • Developed by Abdul Raheem
        </footer>
      </div>
      <SessionGuardModals />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SessionGuardProvider>
          <AppShell />
        </SessionGuardProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;

