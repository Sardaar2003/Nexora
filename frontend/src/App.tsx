import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LoadingProvider } from './context/LoadingContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { DashboardPage } from './features/dashboard/DashboardPage';

/**
 * Resilient lazy loader helper that automatically handles post-deployment stale chunk cache mismatches
 */
function lazyWithRetry<T extends React.ComponentType<any>>(
  componentImport: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const hasRefreshed = window.sessionStorage.getItem('nexora_chunk_refresh');
    try {
      const component = await componentImport();
      window.sessionStorage.removeItem('nexora_chunk_refresh');
      return component;
    } catch (error) {
      // If a new deployment replaced chunk hashes on Render, auto-reload once to fetch fresh assets
      if (!hasRefreshed) {
        window.sessionStorage.setItem('nexora_chunk_refresh', 'true');
        window.location.reload();
      }
      throw error;
    }
  });
}

// Code-split secondary pages with resilient auto-retry lazy loading
const OrderSubmitPage = lazyWithRetry(() => import('./features/orders/OrderSubmitPage').then(m => ({ default: m.OrderSubmitPage })));
const OrderHistoryPage = lazyWithRetry(() => import('./features/orders/OrderHistoryPage').then(m => ({ default: m.OrderHistoryPage })));
const AnalyticsPage = lazyWithRetry(() => import('./features/analytics/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const UserManagementPage = lazyWithRetry(() => import('./features/users/UserManagementPage').then(m => ({ default: m.UserManagementPage })));
const GroupManagementPage = lazyWithRetry(() => import('./features/groups/GroupManagementPage').then(m => ({ default: m.GroupManagementPage })));
const ApiLogsPage = lazyWithRetry(() => import('./features/logs/ApiLogsPage').then(m => ({ default: m.ApiLogsPage })));
const FailureAnalysisPage = lazyWithRetry(() => import('./features/analytics/FailureAnalysisDashboard').then(m => ({ default: m.FailureAnalysisDashboard })));
const ProfilePage = lazyWithRetry(() => import('./features/profile/ProfilePage').then(m => ({ default: m.ProfilePage })));

const LoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-xs font-mono">
    Loading NEXORA Module...
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode; permission?: string }> = ({ children, permission }) => {
  const { user, token, loading, hasPermission } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-xs font-mono">
        Authenticating NEXORA Session...
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (permission && !hasPermission(permission)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
};

const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-xs font-mono">
        Authenticating NEXORA Session...
      </div>
    );
  }

  if (token && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export const AppContent: React.FC = () => {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <RegisterPage />
            </PublicOnlyRoute>
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute permission="dashboard:view:self">
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/submit-order"
          element={
            <ProtectedRoute permission="orders:create">
              <OrderSubmitPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/orders"
          element={
            <ProtectedRoute permission="orders:view:self">
              <OrderHistoryPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/analytics"
          element={
            <ProtectedRoute permission="analytics:view">
              <AnalyticsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/failure-analysis"
          element={
            <ProtectedRoute permission="analytics:view">
              <FailureAnalysisPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/users"
          element={
            <ProtectedRoute permission="users:manage">
              <UserManagementPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/groups"
          element={
            <ProtectedRoute permission="groups:manage">
              <GroupManagementPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/api-logs"
          element={
            <ProtectedRoute permission="api_logs:view">
              <ApiLogsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <LoadingProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        </AuthProvider>
      </LoadingProvider>
    </ThemeProvider>
  );
}
