import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RoleSelection from './pages/RoleSelection';
import TutorDashboard from './pages/TutorDashboard';
import TutorEditProfile from './pages/TutorEditProfile';
import TutorAnalytics from './pages/TutorAnalytics';
import TutorSessions from './pages/TutorSessions';
import StudentDashboard from './pages/StudentDashboard';
import StudentSessions from './pages/StudentSessions';
import FindTutors from './pages/FindTutors';
import ScheduleSession from './pages/ScheduleSession';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Navbar />
          <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route 
            path="/role-selection" 
            element={
              <ProtectedRoute>
                <RoleSelection />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/tutor" 
            element={
              <ProtectedRoute requiredRole="tutor">
                <TutorDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/tutor/profile" 
            element={
              <ProtectedRoute requiredRole="tutor">
                <TutorEditProfile />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/tutor/sessions" 
            element={
              <ProtectedRoute requiredRole="tutor">
                <TutorSessions />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/tutor/analytics" 
            element={
              <ProtectedRoute requiredRole="tutor">
                <TutorAnalytics />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/student" 
            element={
              <ProtectedRoute requiredRole="student">
                <StudentDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/student/find-tutors" 
            element={
              <ProtectedRoute requiredRole="student">
                <FindTutors />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/student/sessions" 
            element={
              <ProtectedRoute requiredRole="student">
                <StudentSessions />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/student/schedule/:tutorId" 
            element={
              <ProtectedRoute requiredRole="student">
                <ScheduleSession />
              </ProtectedRoute>
            } 
          />
        </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
