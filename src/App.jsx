import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

// Public & Anonymous Citizen Pages (No Registration Required)
import LandingPage from './pages/LandingPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import HowItWorksPage from './pages/HowItWorksPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import TrackComplaintPage from './pages/TrackComplaintPage.jsx';
import CitizenDashboardPage from './pages/citizen/CitizenDashboardPage.jsx';
import ReportComplaintPage from './pages/citizen/ReportComplaintPage.jsx';

// Authority / Admin Pages (Strictly Protected)
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage.jsx';
import AdminComplaintDetailPage from './pages/admin/AdminComplaintDetailPage.jsx';
import AdminManageQueuePage from './pages/admin/AdminManageQueuePage.jsx';
import AdminDuplicatesPage from './pages/admin/AdminDuplicatesPage.jsx';
import AdminMapPage from './pages/admin/AdminMapPage.jsx';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage.jsx';
import AdminDepartmentsPage from './pages/admin/AdminDepartmentsPage.jsx';
import AdminSettingsPage from './pages/admin/AdminSettingsPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public & Anonymous Citizen Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Anonymous Reporting & Dual-Token Tracking (Zero Account Required) */}
          <Route path="/report" element={<ReportComplaintPage />} />
          <Route path="/citizen/report" element={<ReportComplaintPage />} />
          <Route path="/track" element={<TrackComplaintPage />} />
          <Route path="/track/:trackingId" element={<TrackComplaintPage />} />

          {/* Device-Local Citizen Receipt Vault (Zero Server Account) */}
          <Route path="/my-reports" element={<CitizenDashboardPage />} />
          <Route path="/citizen/dashboard" element={<CitizenDashboardPage />} />
          <Route path="/citizen/complaints" element={<CitizenDashboardPage />} />

          {/* Legacy Citizen Auth Routes Redirect Cleanly to Anonymous Flow */}
          <Route path="/register" element={<Navigate to="/report" replace />} />

          {/* Authority / Admin Portal Routes (Strictly Admin Role) */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/complaints"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminComplaintsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/complaints/:id"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminComplaintDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/manage"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminManageQueuePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/duplicates"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDuplicatesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/map"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminMapPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminAnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/departments"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDepartmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
