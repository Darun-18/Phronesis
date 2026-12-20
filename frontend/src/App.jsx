
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import EmailVerificationPage from './pages/EmailVerificationPage';
import DashboardPage from './pages/DashboardPage';
import MyNotebookPage from './pages/MyNotebookPage';
import MyFoldersPage from './pages/MyFoldersPage';
import UploadResourcePage from './pages/UploadResourcePage';
import SharedLibraryPage from './pages/SharedLibraryPage';
import ResourceDetailsPage from './pages/ResourceDetailsPage';
import PdfViewerPage from './pages/PdfViewerPage';
import AiAssistantPage from './pages/AiAssistantPage';
import FlashcardsPage from './pages/FlashcardsPage';
import ExamPrepPage from './pages/ExamPrepPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import SubscriptionPage from './pages/SubscriptionPage';
import PaymentHistoryPage from './pages/PaymentHistoryPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ModerationDashboardPage from './pages/ModerationDashboardPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Authentication */}
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ForgotPasswordPage />} />
        <Route path="/verify-email" element={<EmailVerificationPage />} />

        {/* Student pages */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/notebook" element={<ProtectedRoute><MyNotebookPage /></ProtectedRoute>} />
        <Route path="/folders" element={<ProtectedRoute><MyFoldersPage /></ProtectedRoute>} />
        <Route path="/upload" element={<ProtectedRoute><UploadResourcePage /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute><SharedLibraryPage /></ProtectedRoute>} />
        <Route path="/resources/:id" element={<ProtectedRoute><ResourceDetailsPage /></ProtectedRoute>} />
        <Route path="/resources/:id/view" element={<ProtectedRoute><PdfViewerPage /></ProtectedRoute>} />
        <Route path="/ai-assistant" element={<ProtectedRoute><AiAssistantPage /></ProtectedRoute>} />
        <Route path="/flashcards" element={<ProtectedRoute><FlashcardsPage /></ProtectedRoute>} />
        <Route path="/exam-prep" element={<ProtectedRoute><ExamPrepPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/subscription" element={<ProtectedRoute><SubscriptionPage /></ProtectedRoute>} />
        <Route path="/pricing" element={<ProtectedRoute><SubscriptionPage /></ProtectedRoute>} />
        <Route path="/payments" element={<ProtectedRoute><PaymentHistoryPage /></ProtectedRoute>} />

        {/* Admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Moderation */}
        <Route
          path="/moderation"
          element={
            <ProtectedRoute roles={['MODERATOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN']}>
              <ModerationDashboardPage />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
