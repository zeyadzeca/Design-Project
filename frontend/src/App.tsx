import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/auth';
import { DashboardPage } from './pages/Dashboard';
import { ResourceAdminPage, ResourceCatalogPage, ResourceDetailPage } from './pages/resources';
import { ReservationsPage } from './pages/Reservations';
import { ApprovalsPage } from './pages/Approvals';
import { WaitlistPage } from './pages/Waitlist';
import { CalendarPage } from './pages/Calendar';
import { ReportsPage } from './pages/Reports';
import { AdminPage } from './pages/Admin';
import { ProfilePage } from './pages/Profile';
import { CheckInPage } from './pages/CheckIn';
import { NotificationsPage } from './pages/Notifications';

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminOnly({ children }: { children: JSX.Element }) {
  const { hasPermission } = useAuth();
  if (!hasPermission('users.view', 'trainings.manage', 'eligibility.manage')) return <Navigate to="/dashboard" replace />;
  return children;
}

function ReportsOnly({ children }: { children: JSX.Element }) {
  const { hasPermission } = useAuth();
  if (!hasPermission('reports.view')) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/resources" element={<ResourceCatalogPage />} />
        <Route path="/resources/manage" element={<ResourceAdminPage />} />
        <Route path="/resources/:id" element={<ResourceDetailPage />} />
        <Route path="/reservations" element={<ReservationsPage />} />
        <Route path="/waitlist" element={<WaitlistPage />} />
        <Route path="/checkin" element={<CheckInPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/reports" element={<ReportsOnly><ReportsPage /></ReportsOnly>} />
        <Route path="/approvals" element={<Protected><ApprovalsPage /></Protected>} />
        <Route path="/admin" element={<AdminOnly><AdminPage /></AdminOnly>} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
