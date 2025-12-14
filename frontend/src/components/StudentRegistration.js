import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import './StudentRegistration.css';

function StudentRegistration({ onBack }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      setError(null);

      const user = auth.currentUser;
      if (!user) {
        throw new Error('User not authenticated');
      }

      const userData = {
        role: 'student',
        email: user.email,
        name: user.displayName || user.email.split('@')[0],
        photoURL: user.photoURL || '',
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp()
      };

      const studentData = {
        name: user.displayName || user.email.split('@')[0],
        email: user.email,
        role: 'student',
        created_at: serverTimestamp(),
        past_sessions: []
      };

      // Save to /users/{userId}
      await setDoc(doc(db, 'users', user.uid), userData);

      // Save to /students/{studentId}
      await setDoc(doc(db, 'students', user.uid), studentData);

      console.log('Student registered successfully');
      navigate('/student');
    } catch (error) {
      console.error('Error registering student:', error);
      setError(error.message || 'Failed to register. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="registration-page">
      <div className="registration-container">
        <button onClick={onBack} className="back-button">← Back</button>
        <h1>Student Registration</h1>
        <p>Complete your student profile</p>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit} className="registration-form">
          <div className="form-info">
            <p>Your profile will be created using your Google account information.</p>
          </div>
          <button type="submit" className="submit-button" disabled={loading}>
            {loading ? 'Creating Profile...' : 'Complete Registration'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default StudentRegistration;

