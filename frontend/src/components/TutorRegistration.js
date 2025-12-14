import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import './TutorRegistration.css';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TIME_BLOCKS = [
        "A", 
        "B",
        "E", 
        "C",
        "D",
        "I",
        "J",
        "K",
        "F",
        "N",
        "M"
  ];

const AVAILABLE_SUBJECTS = ["English", "Math", "Computer Science", "French", "Spanish", "History", "Science", "Study Skills", "ESL"];

function TutorRegistration({ onBack }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [availability, setAvailability] = useState({
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: []
  });
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const navigate = useNavigate();

  const toggleBlock = (day, block) => {
    setAvailability(prev => {
      const dayBlocks = prev[day] || [];
      const isSelected = dayBlocks.includes(block);
      return {
        ...prev,
        [day]: isSelected
          ? dayBlocks.filter(b => b !== block)
          : [...dayBlocks, block]
      };
    });
  };

  const toggleSubject = (subject) => {
    setSelectedSubjects(prev => {
      const isSelected = prev.includes(subject);
      return isSelected
        ? prev.filter(s => s !== subject)
        : [...prev, subject];
    });
  };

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
        role: 'tutor',
        email: user.email,
        name: user.displayName || user.email.split('@')[0],
        photoURL: user.photoURL || '',
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp()
      };

      const tutorData = {
        name: user.displayName || user.email.split('@')[0],
        email: user.email,
        role: 'tutor',
        subjects: selectedSubjects,
        dayAvailability: availability,
        rating: 0,
        numReviews: 0,
        verified: false,
        createdAt: serverTimestamp()
      };

      // Save to /users/{userId}
      await setDoc(doc(db, 'users', user.uid), userData);

      // Save to /tutors/{tutorId}
      await setDoc(doc(db, 'tutors', user.uid), tutorData);

      console.log('Tutor registered successfully');
      navigate('/tutor');
    } catch (error) {
      console.error('Error registering tutor:', error);
      setError(error.message || 'Failed to register. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="registration-page">
      <div className="registration-container">
        <button onClick={onBack} className="back-button">← Back</button>
        <h1>Tutor Registration</h1>
        <p>Set up your tutor profile</p>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit} className="registration-form">
          <div className="form-section">
            <h2>Availability</h2>
            <p className="section-description">Select time blocks for each day (can be empty for now)</p>
            <div className="availability-grid">
              {DAYS_OF_WEEK.map(day => (
                <div key={day} className="day-section">
                  <h3>{day}</h3>
                  <div className="blocks-grid">
                    {TIME_BLOCKS.map(block => {
                      const isSelected = availability[day]?.includes(block);
                      return (
                        <button
                          key={block}
                          type="button"
                          className={`block-button ${isSelected ? 'selected' : ''}`}
                          onClick={() => toggleBlock(day, block)}
                        >
                          {block}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="form-section">
            <h2>Subjects</h2>
            <p className="section-description">Select the subjects you can tutor</p>
            <div className="subjects-grid">
              {AVAILABLE_SUBJECTS.map(subject => {
                const isSelected = selectedSubjects.includes(subject);
                return (
                  <button
                    key={subject}
                    type="button"
                    className={`subject-button ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleSubject(subject)}
                  >
                    {subject}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="submit-button" disabled={loading}>
            {loading ? 'Creating Profile...' : 'Complete Registration'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default TutorRegistration;

