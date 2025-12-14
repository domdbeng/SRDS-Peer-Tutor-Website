import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import subjectsData from '../data/subjects.json';
import './ScheduleSession.css';

const TIME_BLOCKS = ["A", "B", "E", "C", "D", "I", "J", "K", "F", "N", "M"];

function ScheduleSession() {
  const { tutorId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const tutor = location.state?.tutor;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [date, setDate] = useState('');
  const [block, setBlock] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [description, setDescription] = useState('');
  const [availableBlocks, setAvailableBlocks] = useState([]);
  const [selectedDay, setSelectedDay] = useState('');

  // Flatten subjects data for easier selection
  const [allClasses, setAllClasses] = useState([]);
  const levels = ['CP', 'Honors', 'AP', 'Other'];

  // Map tutor subjects to subjects.json categories
  const getAvailableSubjects = () => {
    if (!tutor?.subjects || tutor.subjects.length === 0) {
      return [];
    }

    const tutorSubjects = tutor.subjects;
    const allSubjects = Object.keys(subjectsData);
    const subjectMapping = {
      'English': 'English',
      'Math': 'Math',
      'Computer Science': 'Science',
      'Science': 'Science',
      'French': 'World Languages',
      'Spanish': 'World Languages',
      'History': 'Social Sciences',
      'Study Skills': null, // Not in subjects.json
      'ESL': null // Not in subjects.json
    };

    const availableSubjects = allSubjects.filter(subject => {
      // Check if any tutor subject maps to this category
      return tutorSubjects.some(tutorSubject => {
        const mappedCategory = subjectMapping[tutorSubject];
        return mappedCategory === subject;
      });
    });

    return availableSubjects;
  };

  const subjects = getAvailableSubjects();

  useEffect(() => {
    if (!tutor) {
      navigate('/student/find-tutors');
      return;
    }
    // Set minimum date to today (use local date to avoid timezone issues)
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const todayString = `${year}-${month}-${day}`;
    setDate(todayString);
  }, [tutor, navigate]);

  // Update available blocks when date changes
  useEffect(() => {
    if (date && tutor?.dayAvailability) {
      // Get day of week from date (parse manually to avoid timezone issues)
      // Split date string and create Date object in local timezone
      const [year, month, day] = date.split('-').map(Number);
      // Create date at noon local time to avoid timezone edge cases
      const dateObj = new Date(year, month - 1, day, 12, 0, 0);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayOfWeek = days[dateObj.getDay()];
      setSelectedDay(dayOfWeek);

      console.log('Date:', date, 'Day of week:', dayOfWeek);

      // Get available blocks for this day
      const dayAvailability = tutor.dayAvailability[dayOfWeek] || [];
      setAvailableBlocks(dayAvailability);

      // If currently selected block is not available, reset it
      setBlock(prevBlock => {
        if (prevBlock && !dayAvailability.includes(prevBlock)) {
          return '';
        }
        return prevBlock;
      });
    } else {
      setAvailableBlocks([]);
      setSelectedDay('');
      setBlock('');
    }
  }, [date, tutor]);

  useEffect(() => {
    if (selectedSubject && selectedLevel) {
      const classes = subjectsData[selectedSubject]?.[selectedLevel] || [];
      setAllClasses(classes);
      setSelectedClass('');
    } else {
      setAllClasses([]);
      setSelectedClass('');
    }
  }, [selectedSubject, selectedLevel]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!date || !block || !selectedClass || !description.trim()) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const user = auth.currentUser;
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Get day of week from date (parse manually to avoid timezone issues)
      const [year, month, dayNum] = date.split('-').map(Number);
      const dateObj = new Date(year, month - 1, dayNum, 12, 0, 0); // Use noon to avoid timezone edge cases
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const day = days[dateObj.getDay()];

      // Create session document
      const sessionData = {
        studentId: user.uid,
        tutorId: tutorId,
        subject: selectedClass,
        day: day,
        block: block,
        date: date,
        description: description,
        status: 'pending',
        googleCalendarEventId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        sentBy: user.uid,
        sentTo: tutorId
      };

      console.log(day.toUpperCase())

      // Generate session ID
      const sessionId = `${user.uid}_${tutorId}_${Date.now()}`;
      
      // Save to /sessions/{sessionId}
      await setDoc(doc(db, 'sessions', sessionId), sessionData);

      console.log('Session scheduled successfully');
      navigate('/student', { state: { message: 'Session request sent successfully!' } });
    } catch (error) {
      console.error('Error scheduling session:', error);
      setError(error.message || 'Failed to schedule session. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!tutor) {
    return null;
  }

  return (
    <div className="schedule-session-page">
      <div className="schedule-session-container">
        <button onClick={() => navigate('/student/find-tutors')} className="back-button">← Back</button>
        <h1>Schedule Session</h1>
        <p>Schedule a tutoring session with {tutor.name}</p>
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit} className="schedule-form">
          <div className="form-group">
            <label htmlFor="date">Date *</label>
            <input
              type="date"
              id="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              required
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="block">Block *</label>
            {date && selectedDay ? (
              availableBlocks.length > 0 ? (
                <>
                  <select
                    id="block"
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    required
                    className="form-select"
                  >
                    <option value="">Select a block</option>
                    {availableBlocks.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                  <p className="form-help-text">Available blocks for {selectedDay}</p>
                </>
              ) : (
                <>
                  <select
                    id="block"
                    disabled
                    className="form-select"
                  >
                    <option value="">No blocks available</option>
                  </select>
                  <p className="form-help-text error-text">Tutor is not available on {selectedDay}</p>
                </>
              )
            ) : (
              <select
                id="block"
                disabled
                className="form-select"
              >
                <option value="">Select a date first</option>
              </select>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="subject">Subject *</label>
            {subjects.length > 0 ? (
              <select
                id="subject"
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setSelectedLevel('');
                  setSelectedClass('');
                }}
                required
                className="form-select"
              >
                <option value="">Select a subject</option>
                {subjects.map(subject => (
                  <option key={subject} value={subject}>{subject}</option>
                ))}
              </select>
            ) : (
              <>
                <select
                  id="subject"
                  disabled
                  className="form-select"
                >
                  <option value="">No subjects available</option>
                </select>
                <p className="form-help-text error-text">This tutor doesn't teach any available subjects.</p>
              </>
            )}
          </div>

          {selectedSubject && (
            <div className="form-group">
              <label htmlFor="level">Level *</label>
              <select
                id="level"
                value={selectedLevel}
                onChange={(e) => {
                  setSelectedLevel(e.target.value);
                  setSelectedClass('');
                }}
                required
                className="form-select"
              >
                <option value="">Select a level</option>
                {levels.map(level => {
                  const classes = subjectsData[selectedSubject]?.[level] || [];
                  if (classes.length === 0) return null;
                  return (
                    <option key={level} value={level}>{level}</option>
                  );
                })}
              </select>
            </div>
          )}

          {selectedSubject && selectedLevel && allClasses.length > 0 && (
            <div className="form-group">
              <label htmlFor="class">Class *</label>
              <select
                id="class"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                required
                className="form-select"
              >
                <option value="">Select a class</option>
                {allClasses.map(className => (
                  <option key={className} value={className}>{className}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="description">Description *</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What will you be studying in this session?"
              required
              rows={4}
              className="form-textarea"
            />
          </div>

          <button type="submit" className="submit-button" disabled={loading}>
            {loading ? 'Scheduling...' : 'Schedule Session'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ScheduleSession;

