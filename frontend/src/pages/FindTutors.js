import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase/config';
import { collection, getDocs } from 'firebase/firestore';
import './FindTutors.css';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TIME_BLOCKS = ["A", "B", "E", "C", "D", "I", "J", "K", "F", "N", "M"];
const AVAILABLE_SUBJECTS = ["English", "Math", "Computer Science", "French", "Spanish", "History", "Science", "Study Skills", "ESL"];

function FindTutors() {
  const [allTutors, setAllTutors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDay, setSelectedDay] = useState('');
  const [selectedBlock, setSelectedBlock] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    loadTutors();
  }, []);

  const loadTutors = async () => {
    try {
      setLoading(true);
      const tutorsSnapshot = await getDocs(collection(db, 'tutors'));
      const tutorsList = tutorsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAllTutors(tutorsList);
    } catch (error) {
      console.error('Error loading tutors:', error);
      setError('Failed to load tutors. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const filteredTutors = useMemo(() => {
    return allTutors.filter(tutor => {
      // Filter by day and block availability
      if (selectedDay && selectedBlock) {
        const dayAvailability = tutor.dayAvailability?.[selectedDay] || [];
        if (!dayAvailability.includes(selectedBlock)) {
          return false;
        }
      }

      // Filter by subjects
      if (selectedSubjects.length > 0) {
        const tutorSubjects = tutor.subjects || [];
        const hasMatchingSubject = selectedSubjects.some(subject => 
          tutorSubjects.includes(subject)
        );
        if (!hasMatchingSubject) {
          return false;
        }
      }

      return true;
    });
  }, [allTutors, selectedDay, selectedBlock, selectedSubjects]);

  const toggleSubject = (subject) => {
    setSelectedSubjects(prev => {
      const isSelected = prev.includes(subject);
      return isSelected
        ? prev.filter(s => s !== subject)
        : [...prev, subject];
    });
  };

  const clearFilters = () => {
    setSelectedDay('');
    setSelectedBlock('');
    setSelectedSubjects([]);
  };

  if (loading) {
    return (
      <div className="find-tutors-page">
        <div className="find-tutors-container">
          <p>Loading tutors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="find-tutors-page">
      <div className="find-tutors-container">
        <button onClick={() => navigate('/student')} className="back-button">← Back</button>
        <h1>Find Tutors</h1>
        <p>Browse available tutors</p>
        {error && <div className="error-message">{error}</div>}
        
        <div className="filters-section">
          <h2>Filters</h2>
          <div className="filters-grid">
            <div className="filter-group">
              <label>Day</label>
              <select 
                value={selectedDay} 
                onChange={(e) => setSelectedDay(e.target.value)}
                className="filter-select"
              >
                <option value="">All Days</option>
                {DAYS_OF_WEEK.map(day => (
                  <option key={day} value={day}>{day}</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>Block</label>
              <select 
                value={selectedBlock} 
                onChange={(e) => setSelectedBlock(e.target.value)}
                className="filter-select"
                disabled={!selectedDay}
              >
                <option value="">All Blocks</option>
                {TIME_BLOCKS.map(block => (
                  <option key={block} value={block}>{block}</option>
                ))}
              </select>
            </div>

            <div className="filter-group filter-subjects">
              <label>Subjects</label>
              <div className="subjects-filter-grid">
                {AVAILABLE_SUBJECTS.map(subject => {
                  const isSelected = selectedSubjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      className={`subject-filter-button ${isSelected ? 'selected' : ''}`}
                      onClick={() => toggleSubject(subject)}
                    >
                      {subject}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {(selectedDay || selectedBlock || selectedSubjects.length > 0) && (
            <button onClick={clearFilters} className="clear-filters-button">
              Clear Filters
            </button>
          )}
        </div>

        <div className="results-header">
          <h2>Results ({filteredTutors.length})</h2>
        </div>

        <div className="tutors-grid">
          {filteredTutors.length === 0 ? (
            <p className="no-tutors">No tutors match your filters.</p>
          ) : (
            filteredTutors.map(tutor => (
              <div key={tutor.id} className="tutor-card">
                <h3>{tutor.name}</h3>
                <p className="tutor-email">{tutor.email}</p>
                {tutor.subjects && tutor.subjects.length > 0 && (
                  <div className="tutor-subjects">
                    <strong>Subjects:</strong>
                    <div className="subjects-list">
                      {tutor.subjects.map((subject, index) => (
                        <span key={index} className="subject-tag">{subject}</span>
                      ))}
                    </div>
                  </div>
                )}
                {tutor.dayAvailability && (
                  <div className="tutor-availability">
                    <strong>Availability:</strong>
                    <div className="availability-summary">
                      {Object.entries(tutor.dayAvailability)
                        .filter(([day, blocks]) => blocks && blocks.length > 0)
                        .map(([day, blocks]) => (
                          <span key={day} className="availability-tag">
                            {day}: {blocks.join(', ')}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
                {tutor.rating !== undefined && (
                  <div className="tutor-rating">
                    <strong>Rating:</strong> {tutor.rating > 0 ? `${tutor.rating.toFixed(1)} ⭐` : 'No ratings yet'}
                  </div>
                )}
                <button 
                  onClick={() => navigate(`/student/schedule/${tutor.id}`, { state: { tutor } })}
                  className="schedule-button"
                >
                  Schedule Tutor Session
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default FindTutors;

