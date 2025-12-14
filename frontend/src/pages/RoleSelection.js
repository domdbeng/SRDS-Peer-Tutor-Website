import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '../firebase/config';
import StudentRegistration from '../components/StudentRegistration';
import TutorRegistration from '../components/TutorRegistration';
import './RoleSelection.css';

function RoleSelection() {
  const [selectedRole, setSelectedRole] = useState(null);
  const navigate = useNavigate();

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
  };

  const handleBack = () => {
    setSelectedRole(null);
  };

  if (selectedRole === 'student') {
    return <StudentRegistration onBack={handleBack} />;
  }

  if (selectedRole === 'tutor') {
    return <TutorRegistration onBack={handleBack} />;
  }

  return (
    <div className="role-selection">
      <div className="role-selection-container">
        <h1>Choose Your Role</h1>
        <p>Select whether you're a student or tutor</p>
        <div className="role-carousel">
          <div 
            className={`role-card ${selectedRole === 'student' ? 'selected' : ''}`}
            onClick={() => handleRoleSelect('student')}
          >
            <div className="role-icon">📚</div>
            <h2>Student</h2>
            <p>Find tutors and schedule sessions</p>
          </div>
          <div 
            className={`role-card ${selectedRole === 'tutor' ? 'selected' : ''}`}
            onClick={() => handleRoleSelect('tutor')}
          >
            <div className="role-icon">👨‍🏫</div>
            <h2>Tutor</h2>
            <p>Help students and manage availability</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RoleSelection;

