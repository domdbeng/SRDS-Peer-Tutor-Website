import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import './TutorEditProfile.css';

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

function TutorEditProfile() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  useEffect(() => {
    loadTutorData();
  }, []);

  const loadTutorData = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      const tutorDoc = await getDoc(doc(db, 'tutors', user.uid));
      if (tutorDoc.exists()) {
        const data = tutorDoc.data();
        setAvailability(data.dayAvailability || {
          Monday: [],
          Tuesday: [],
          Wednesday: [],
          Thursday: [],
          Friday: []
        });
        setSelectedSubjects(data.subjects || []);
      }
    } catch (error) {
      console.error('Error loading tutor data:', error);
      setError('Failed to load profile data.');
    } finally {
      setLoading(false);
    }
  };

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
      setSaving(true);
      setError(null);

      const user = auth.currentUser;
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Update tutor data with only blocks and subjects
      await updateDoc(doc(db, 'tutors', user.uid), {
        subjects: selectedSubjects,
        dayAvailability: availability
      });

      console.log('Profile updated successfully');
      navigate('/tutor');
    } catch (error) {
      console.error('Error updating profile:', error);
      setError(error.message || 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="edit-profile-page">
        <div className="edit-profile-container">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="edit-profile-page">
      <div className="edit-profile-container">
        <button onClick={() => navigate('/tutor')} className="back-button">← Back</button>
        <h1>Edit Profile</h1>
        <p>Update your availability and subjects</p>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit} className="edit-profile-form">
          <div className="form-section">
            <h2>Availability</h2>
            <p className="section-description">Select time blocks for each day</p>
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

          <button type="submit" className="submit-button" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default TutorEditProfile;

