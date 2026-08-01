import React, { useContext } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

import LoginPage from '../pages/auth/LoginPage';
import AdminLoginPage from '../pages/auth/AdminLoginPage';
import StudentRegisterPage from '../pages/auth/StudentRegisterPage';

import AdminDashboard from '../pages/admin/AdminDashboard';
import InstituteDashboard from '../pages/institute/InstituteDashboard';
import FacultyDashboard from '../pages/faculty/FacultyDashboard';
import QuestionBank from '../pages/faculty/QuestionBank';
import TestCreateWizard from '../pages/faculty/TestCreateWizard';
import LiveProctoring from '../pages/faculty/LiveProctoring';
import FacultyResultReview from '../pages/faculty/FacultyResultReview';
import ExamRecordings from '../pages/faculty/ExamRecordings';
import StudentAttempts from '../pages/faculty/StudentAttempts';
import CertificateApprovals from '../pages/faculty/CertificateApprovals';

import StudentDashboard from '../pages/student/StudentDashboard';
import ExamPreCheckWizard from '../pages/student/ExamPreCheckWizard';
import ExamEnvironmentCheck from '../pages/student/ExamEnvironmentCheck';
import ExamInterface from '../pages/student/ExamInterface';

import CertificateVerificationPage from '../pages/verify/CertificateVerificationPage';
import ProfilePage from '../pages/profile/ProfilePage';

import ProtectedRoute from './ProtectedRoute';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';

// Shell Layout for Authenticated Pages
const AppLayout = ({ allowedRoles, children }) => {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <div className="app-container">
        <div className="main-content full-width" style={{ marginLeft: 0, width: '100%', maxWidth: '100%' }}>
          <Header />
          {children}
        </div>
      </div>
    </ProtectedRoute>
  );
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public Auth & Verification Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/register/student" element={<StudentRegisterPage />} />
      <Route path="/verify/certificate/:verificationId" element={<CertificateVerificationPage />} />

      {/* Admin Dashboard */}
      <Route path="/admin/dashboard" element={<AppLayout allowedRoles={['ADMIN']}><AdminDashboard /></AppLayout>} />
      <Route path="/admin/institutes" element={<AppLayout allowedRoles={['ADMIN']}><AdminDashboard /></AppLayout>} />
      <Route path="/admin/audit-logs" element={<AppLayout allowedRoles={['ADMIN']}><AdminDashboard /></AppLayout>} />

      {/* Institute Dashboard */}
      <Route path="/institute/dashboard" element={<AppLayout allowedRoles={['INSTITUTE']}><InstituteDashboard /></AppLayout>} />
      <Route path="/institute/faculties" element={<AppLayout allowedRoles={['INSTITUTE']}><InstituteDashboard /></AppLayout>} />
      <Route path="/institute/students" element={<AppLayout allowedRoles={['INSTITUTE']}><InstituteDashboard /></AppLayout>} />
      <Route path="/institute/departments" element={<AppLayout allowedRoles={['INSTITUTE']}><InstituteDashboard /></AppLayout>} />
      <Route path="/institute/courses" element={<AppLayout allowedRoles={['INSTITUTE']}><InstituteDashboard /></AppLayout>} />

      {/* Faculty Dashboard */}
      <Route path="/faculty/dashboard" element={<AppLayout allowedRoles={['FACULTY']}><FacultyDashboard /></AppLayout>} />
      <Route path="/faculty/questions" element={<AppLayout allowedRoles={['FACULTY']}><QuestionBank /></AppLayout>} />
      <Route path="/faculty/tests/create" element={<AppLayout allowedRoles={['FACULTY']}><TestCreateWizard /></AppLayout>} />
      <Route path="/faculty/tests" element={<AppLayout allowedRoles={['FACULTY']}><FacultyDashboard /></AppLayout>} />
      <Route path="/faculty/attempts" element={<AppLayout allowedRoles={['FACULTY', 'INSTITUTE', 'ADMIN']}><StudentAttempts /></AppLayout>} />
      <Route path="/faculty/proctoring" element={<AppLayout allowedRoles={['FACULTY', 'INSTITUTE', 'ADMIN']}><LiveProctoring /></AppLayout>} />
      <Route path="/faculty/recordings" element={<AppLayout allowedRoles={['FACULTY', 'INSTITUTE', 'ADMIN']}><ExamRecordings /></AppLayout>} />
      <Route path="/faculty/results" element={<AppLayout allowedRoles={['FACULTY', 'INSTITUTE', 'ADMIN']}><FacultyResultReview /></AppLayout>} />
      <Route path="/faculty/certificates" element={<AppLayout allowedRoles={['FACULTY', 'INSTITUTE', 'ADMIN']}><CertificateApprovals /></AppLayout>} />

      {/* Student Dashboard & Portal (No Sidebar - Uses Top Navigation Header) */}
      <Route path="/student/dashboard" element={<AppLayout allowedRoles={['STUDENT']} hideSidebar={true}><StudentDashboard /></AppLayout>} />
      <Route path="/student/tests" element={<AppLayout allowedRoles={['STUDENT']} hideSidebar={true}><StudentDashboard /></AppLayout>} />
      <Route path="/student/results" element={<AppLayout allowedRoles={['STUDENT']} hideSidebar={true}><StudentDashboard /></AppLayout>} />
      <Route path="/student/certificates" element={<AppLayout allowedRoles={['STUDENT']} hideSidebar={true}><StudentDashboard /></AppLayout>} />
      
      {/* Profile Page (Full Width Without Sidebar) */}
      <Route path="/profile" element={<AppLayout allowedRoles={['STUDENT', 'FACULTY', 'INSTITUTE', 'ADMIN']} hideSidebar={true}><ProfilePage /></AppLayout>} />

      {/* Fullscreen Exam Setup & Room */}
      <Route path="/student/exam-precheck/:testId" element={<ProtectedRoute allowedRoles={['STUDENT']}><ExamPreCheckWizard /></ProtectedRoute>} />
      <Route path="/student/exam-check/:testId" element={<ProtectedRoute allowedRoles={['STUDENT']}><ExamPreCheckWizard /></ProtectedRoute>} />
      <Route path="/student/exam/:testId" element={<ProtectedRoute allowedRoles={['STUDENT']}><ExamInterface /></ProtectedRoute>} />

      {/* Default Fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};

export default AppRoutes;
