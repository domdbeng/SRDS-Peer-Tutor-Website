import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { collection, query, where, getDocs, updateDoc, doc, deleteDoc, getDoc, setDoc, increment, serverTimestamp, or } from 'firebase/firestore';
import RescheduleModal from '../components/RescheduleModal';
import subjectsData from '../data/subjects.json';
import { useAuth } from '../contexts/AuthContext';
import './TutorSessions.css';



function TutorSessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const [rescheduleSession, setRescheduleSession] = useState(null);
  const [tutorData, setTutorData] = useState(null);
  const [calendarLinks, setCalendarLinks] = useState([]);
  const [csvData, setCsvData] = useState({});
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  
  useEffect(() => {
    if (accessToken) {
      console.log('Access token available in TutorSessions:', accessToken);
    }
  }, [accessToken]);

  useEffect(() => {
    loadSessions();
    loadTutorData();
  }, []);

  const loadTutorData = async () => {
    try {
      const user = auth.currentUser;
      if (user) {
        const tutorDoc = await getDoc(doc(db, 'tutors', user.uid));
        if (tutorDoc.exists()) {
          setTutorData(tutorDoc.data());
        }
      }
    } catch (error) {
      console.error('Error loading tutor data:', error);
    }
  };

  const loadSessions = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      // Get all sessions for this tutor (either as sender or recipient)
      const sessionsQuery = query(
        collection(db, 'sessions'),
        or(
          where('tutorId', '==', user.uid),
          where('sentTo', '==', user.uid)
        )
      );

      const sessionsSnapshot = await getDocs(sessionsQuery);
      const sessionsList = sessionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Sort by date descending (client-side to avoid index requirement)
      sessionsList.sort((a, b) => {
        if (!a.date || !b.date) return 0;
        return b.date.localeCompare(a.date);
      });
      
      // Load JSON data for each unique day
      const uniqueDays = [...new Set(sessionsList.map(s => s.day).filter(Boolean))];
      const csvDataMap = {};
      
      await Promise.all(
        uniqueDays.map(async (day) => {
          try {
            // Ensure day name matches file name (capitalize first letter)
            const capitalizedDay = day.charAt(0).toUpperCase() + day.slice(1).toLowerCase();
            const filePath = `/data/${capitalizedDay}.json`;
            
            const response = await fetch(filePath);
            if (!response.ok) {
              console.warn(`JSON file not found for ${day} at ${filePath}`);
              csvDataMap[day] = [];
              return;
            }
            
            const data = await response.json();
            csvDataMap[day] = data;
          } catch (error) {
            console.error(`Error loading JSON for ${day}:`, error);
            csvDataMap[day] = [];
          }
        })
      );

      // Log the CSV data (now JSON data)
      console.log('CSV Data:', csvDataMap);
      setCsvData(csvDataMap);
      
      // Check and update expired sessions
      const updatedSessions = await checkAndUpdateExpiredSessions(sessionsList, csvDataMap);
      setSessions(updatedSessions);
    } catch (error) {
      console.error('Error loading sessions:', error);
      setError('Failed to load sessions. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Helper function to map class name to subject category
  const getSubjectFromClass = (className) => {
    if (!className) return null;
    
    // Check if it's a Computer Science class first
    const csKeywords = ['Computer Science', 'Computer Science I', 'Computer Science Principles', 'AP Computer Science'];
    if (csKeywords.some(keyword => className.includes(keyword))) {
      return 'ComputerScience';
    }
    
    // Search through subjects.json to find which category this class belongs to
    for (const [subject, levels] of Object.entries(subjectsData)) {
      for (const classes of Object.values(levels)) {
        if (classes.includes(className)) {
          // Map subject names to match analytics format
          const subjectMap = {
            'English': 'English',
            'Math': 'Math',
            'Science': 'Science',
            'Social Sciences': 'SocialSciences',
            'World Languages': 'WorldLanguages',
            'Visual Arts': 'VisualArts',
            'Performing Arts': 'PerformingArts'
          };
          return subjectMap[subject] || subject.replace(/\s+/g, ''); // Remove spaces as fallback
        }
      }
    }
    return null;
  };

  // Update tutor analytics when accepting a session
  const updateTutorAnalytics = async (tutorId, subject) => {
    try {
      const analyticsRef = doc(db, 'tutors', tutorId, 'analytics', 'summary');
      const analyticsDoc = await getDoc(analyticsRef);
      
      const subjectCategory = getSubjectFromClass(subject);
      
      if (analyticsDoc.exists()) {
        const currentData = analyticsDoc.data();
        const subjectsCount = currentData.subjectsCount || {};
        
        // Increment totalCompletedSessions
        await updateDoc(analyticsRef, {
          totalCompletedSessions: increment(1),
          subjectsCount: {
            ...subjectsCount,
            [subjectCategory]: (subjectsCount[subjectCategory] || 0) + 1
          },
          lastUpdated: serverTimestamp()
        });
      } else {
        // Create new analytics document
        const subjectsCount = {};
        if (subjectCategory) {
          subjectsCount[subjectCategory] = 1;
        }
        
        await setDoc(analyticsRef, {
          totalCompletedSessions: 1,
          subjectsCount: subjectsCount,
          lastUpdated: serverTimestamp()
        });
      }
    } catch (error) {
      console.error('Error updating tutor analytics:', error);
      // Don't throw - analytics update failure shouldn't block session acceptance
    }
  };

  const handleAccept = async (sessionId) => {
    try {
      setProcessingId(sessionId);
      const user = auth.currentUser;
      
      // Get session data to update analytics
      const sessionDoc = await getDoc(doc(db, 'sessions', sessionId));
      const sessionData = { ...sessionDoc.data(), id: sessionId };
      
      // Update session status
      await updateDoc(doc(db, 'sessions', sessionId), {
        status: 'accepted',
        updatedAt: serverTimestamp()
      });
      
      // Update tutor analytics
      if (user && sessionData.subject) {
        await updateTutorAnalytics(user.uid, sessionData.subject);
      }

      // Automatically add to Google Calendar
      try {
        await addSessionToCalendar(sessionData);
      } catch (calendarError) {
        console.error('Error adding to calendar:', calendarError);
        // Don't fail the accept if calendar fails
      }
      
      await loadSessions();
    } catch (error) {
      console.error('Error accepting session:', error);
      setError('Failed to accept session. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const addSessionToCalendar = async (session) => {
    // Try to get token from localStorage if not in context
    const token = accessToken || localStorage.getItem('googleAccessToken');
    
    if (!token) {
      console.warn('Access token not available for calendar. Session accepted but not added to calendar.');
      return;
    }

    // Get time from JSON data
    const timeData = getTimeFromBlock(session.day, session.block);
    if (!timeData) {
      console.warn('Could not find time information for calendar event.');
      return;
    }

    // Parse date and time
    const [year, month, day] = session.date.split('-').map(Number);
    const [startHour, startMin] = timeData.start.split(':').map(Number);
    const [endHour, endMin] = timeData.end.split(':').map(Number);

    const startDateTime = new Date(year, month - 1, day, startHour, startMin);
    const endDateTime = new Date(year, month - 1, day, endHour, endMin);

    // Get student email
    let studentEmail = '';
    if (session.studentId) {
      try {
        const studentDoc = await getDoc(doc(db, 'users', session.studentId));
        if (studentDoc.exists()) {
          studentEmail = studentDoc.data().email || '';
        }
      } catch (err) {
        console.error('Error fetching student email:', err);
      }
    }

    // Create calendar event with reminders
    const event = {
      summary: `peer tutor - ${session.subject}`,
      description: session.description || '',
      start: {
        dateTime: startDateTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      end: {
        dateTime: endDateTime.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      attendees: studentEmail ? [{ email: studentEmail }] : [],
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 }, // Email reminder 1 day before
          { method: 'email', minutes: 60 },       // Email reminder 1 hour before
          { method: 'popup', minutes: 15 }       // Popup reminder 15 minutes before
        ]
      },
      guestsCanModify: false,
      guestsCanInviteOthers: false,
      guestsCanSeeOtherGuests: true,
    };

    // Add event to Google Calendar with sendUpdates parameter to ensure email invitations are sent
    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to add event to calendar');
    }

    const eventData = await response.json();
    console.log('Event added to calendar:', eventData);
    
    // Store the calendar event ID in the session
    if (session.id) {
      await updateDoc(doc(db, 'sessions', session.id), {
        googleCalendarEventId: eventData.id,
        updatedAt: serverTimestamp()
      });
    }
  };

  const handleDecline = async (sessionId) => {
    try {
      setProcessingId(sessionId);
      // Delete session if declined (as per backend template: "if cancelled, delete session")
      await deleteDoc(doc(db, 'sessions', sessionId));
      await loadSessions();
    } catch (error) {
      console.error('Error declining session:', error);
      setError('Failed to decline session. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReschedule = (session) => {
    setRescheduleSession(session);
  };

  const handleRescheduleSuccess = () => {
    loadSessions();
  };

  const handleCancel = async (sessionId) => {
    if (!window.confirm('Are you sure you want to cancel this session?')) {
      return;
    }
    try {
      setProcessingId(sessionId);
      // Delete session if cancelled (as per backend template: "if cancelled, delete session")
      await deleteDoc(doc(db, 'sessions', sessionId));
      await loadSessions();
    } catch (error) {
      console.error('Error cancelling session:', error);
      setError('Failed to cancel session. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const getTimeFromBlock = (day, block) => {
    if (!csvData || !csvData[day]) return null;
    const dayData = csvData[day];
    const blockData = dayData.find(b => b.block === block);
    return blockData ? { start: blockData.start, end: blockData.end } : null;
  };

  const checkAndUpdateExpiredSessions = async (sessions, csvDataMap) => {
    const now = new Date();
    const updatedSessions = [];
    
    for (const session of sessions) {
      // Only check accepted sessions
      if (session.status === 'accepted') {
        const timeData = getTimeFromBlock(session.day, session.block);
        if (timeData && session.date) {
          // Parse date and time
          const [year, month, day] = session.date.split('-').map(Number);
          const [endHour, endMin] = timeData.end.split(':').map(Number);
          const endDateTime = new Date(year, month - 1, day, endHour, endMin);
          
          // Check if session has ended
          if (endDateTime < now) {
            // Update session status to completed
            try {
              await updateDoc(doc(db, 'sessions', session.id), {
                status: 'completed',
                updatedAt: serverTimestamp()
              });
              updatedSessions.push({ ...session, status: 'completed' });
            } catch (error) {
              console.error(`Error updating session ${session.id}:`, error);
              updatedSessions.push(session);
            }
          } else {
            updatedSessions.push(session);
          }
        } else {
          updatedSessions.push(session);
        }
      } else {
        updatedSessions.push(session);
      }
    }
    
    return updatedSessions;
  };


  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return '#ff9800';
      case 'accepted':
        return '#4caf50';
      case 'cancelled':
        return '#f44336';
      case 'completed':
        return '#9e9e9e'; // Gray for completed/ended sessions
      default:
        return '#666';
    }
  };

  const isSessionExpired = (session) => {
    if (!session.date || !session.day || !session.block) return false;
    const timeData = getTimeFromBlock(session.day, session.block);
    if (!timeData) return false;
    
    const [year, month, day] = session.date.split('-').map(Number);
    const [endHour, endMin] = timeData.end.split(':').map(Number);
    const endDateTime = new Date(year, month - 1, day, endHour, endMin);
    const now = new Date();
    
    return endDateTime < now;
  };

  if (loading) {
    return (
      <div className="sessions-page">
        <div className="sessions-container">
          <p>Loading sessions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="sessions-page">
      <div className="sessions-container">
        <button onClick={() => navigate('/tutor')} className="back-button">← Back</button>
        <h1>My Sessions</h1>
        <p>View and manage your tutoring sessions</p>
        {error && <div className="error-message">{error}</div>}

        {sessions.length === 0 ? (
          <div className="no-sessions">
            <p>You don't have any sessions yet.</p>
          </div>
        ) : (
          <div className="sessions-list">
            {sessions.map(session => (
              <div key={session.id} className="session-card">
                <div className="session-header">
                  <h3>{session.subject || 'Session'}</h3>
                  <span 
                    className="status-badge" 
                    style={{ backgroundColor: getStatusColor(session.status) }}
                  >
                    {session.status}
                  </span>
                </div>
                <div className="session-details">
                  <p><strong>Date:</strong> {session.date}</p>
                  <p><strong>Day:</strong> {session.day}</p>
                  <p><strong>Block:</strong> {session.block}</p>
                  {session.description && (
                    <p><strong>Description:</strong> {session.description}</p>
                  )}
                  {isSessionExpired(session) && session.status === 'accepted' && (
                    <p className="expired-notice">⚠️ This session has ended</p>
                  )}
                </div>
                {/* Accept/Decline buttons for pending sessions where tutor is recipient */}
                {session.status === 'pending' && session.sentTo === auth.currentUser?.uid && !session.rescheduleRequest && (
                  <div className="session-actions">
                    <button
                      onClick={() => handleAccept(session.id)}
                      className="action-button accept-button"
                      disabled={processingId === session.id}
                    >
                      {processingId === session.id ? 'Processing...' : 'Accept'}
                    </button>
                    <button
                      onClick={() => handleDecline(session.id)}
                      className="action-button decline-button"
                      disabled={processingId === session.id}
                    >
                      {processingId === session.id ? 'Processing...' : 'Decline'}
                    </button>
                  </div>
                )}
                
                {/* Always show Reschedule and Cancel buttons for all sessions */}
                {!session.rescheduleRequest || session.rescheduleRequest.status !== 'pending' ? (
                  <div className="session-actions">
                    <button
                      onClick={() => handleReschedule(session)}
                      className="action-button reschedule-button"
                      disabled={processingId === session.id}
                    >
                      Reschedule
                    </button>
                    <button
                      onClick={() => handleCancel(session.id)}
                      className="action-button cancel-button"
                      disabled={processingId === session.id}
                    >
                      {processingId === session.id ? 'Processing...' : 'Cancel'}
                    </button>
                  </div>
                ) : null}
                
                {/* Show reschedule request status if pending */}
                {session.rescheduleRequest && session.rescheduleRequest.status === 'pending' && (
                  <div className="reschedule-pending-notice">
                    <p>Reschedule request pending student approval</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {rescheduleSession && tutorData && (
        <RescheduleModal
          session={rescheduleSession}
          tutor={tutorData}
          onClose={() => setRescheduleSession(null)}
          onSuccess={handleRescheduleSuccess}
        />
      )}
    </div>
  );
}

export default TutorSessions;

