import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./store/AuthContext";

// Layouts
import AuthLayout from "./layouts/AuthLayout";
import DashboardLayout from "./layouts/DashboardLayout";

// Protected Route Component
import ProtectedRoute from "./components/common/ProtectedRoute";

// Auth Pages
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import CreateNewPassword from "./pages/auth/CreateNewPassword";

// Admin Pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import CreateExam from "./pages/admin/CreateExam";
import EditExam from "./pages/admin/EditExam";
import ExamDetails from "./pages/admin/ExamDetails";
import AddAdmin from "./pages/admin/AddAdmin";

// Student Pages
import AvailableExams from "./pages/student/AvailableExams";
import ExamInstructions from "./pages/student/ExamInstructions";
import LiveExamInterface from "./pages/student/LiveExamInterface";
import ViewResult from "./pages/student/ViewResult";
import SubmissionHistory from "./pages/student/SubmissionHistory";
import StudentProfile from "./pages/student/StudentProfile";
import SubmissionSuccess from "./pages/student/SubmissionSuccess";

// Proctor Pages
import LiveMonitoring from "./pages/proctor/LiveMonitoring";
import StudentDetailView from "./pages/proctor/StudentDetailView";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/" element={<Navigate to="/login" replace />} />
          </Route>

          {/* First Login Change Password Route */}
          <Route element={<ProtectedRoute allowedRoles={["admin", "proctor", "student"]} />}>
            <Route path="/change-password" element={<CreateNewPassword />} />
          </Route>

          {/* Student Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
            {/* The Live Exam screen is full screen and does NOT render the sidebar layout */}
            <Route path="/student/exam/:examId" element={<LiveExamInterface />} />
            
            <Route element={<DashboardLayout />}>
              <Route path="/student" element={<AvailableExams />} />
              <Route path="/student/instructions/:examId" element={<ExamInstructions />} />
              <Route path="/student/history" element={<SubmissionHistory />} />
              <Route path="/student/profile" element={<StudentProfile />} />
              <Route path="/student/submission-success/:submissionId" element={<SubmissionSuccess />} />
            </Route>
          </Route>

          {/* Shared Graded Result Sheet Route (Accessible by both Candidate & Proctor/Admin) */}
          <Route element={<ProtectedRoute allowedRoles={["student", "admin", "proctor"]} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/student/result/:submissionId" element={<ViewResult />} />
            </Route>
          </Route>

          {/* Admin & Proctor Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={["admin", "proctor"]} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/analytics" element={<AdminAnalytics />} />
              <Route path="/admin/exam/:examId" element={<ExamDetails />} />
              <Route path="/proctor/live-monitor" element={<LiveMonitoring />} />
              <Route path="/proctor/student-details/:studentId" element={<StudentDetailView />} />
            </Route>
          </Route>

          {/* Admin-Only Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin/create-exam" element={<CreateExam />} />
              <Route path="/admin/edit-exam/:examId" element={<EditExam />} />
              <Route path="/admin/add-admin" element={<AddAdmin />} />
            </Route>
          </Route>

          {/* Fallback Catch-All */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
