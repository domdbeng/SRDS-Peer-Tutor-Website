import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { collection, query, where, getDocs, or } from 'firebase/firestore';
import './StudentDashboard.css';

function StudentDashboard() {
  const [upcomingSessions, setUpcomingSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadUpcomingSessions();
  }, []);

  const getTimeFromBlock = async (day, block) => {
    try {
      const capitalizedDay = day.charAt(0).toUpperCase() + day.slice(1).toLowerCase();
      const filePath = `/data/${capitalizedDay}.json`;
      const response = await fetch(filePath);
      if (!response.ok) return null;
      const dayData = await response.json();
      const blockData = dayData.find(b => b.block === block);
      return blockData ? { start: blockData.start, end: blockData.end } : null;
    } catch (error) {
      console.error('Error loading time data:', error);
      return null;
    }
  };

  const loadUpcomingSessions = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      // Get all sessions for this student
      const sessionsQuery = query(
        collection(db, 'sessions'),
        or(
          where('studentId', '==', user.uid),
          where('sentTo', '==', user.uid)
        )
      );

      const sessionsSnapshot = await getDocs(sessionsQuery);
      const sessionsList = sessionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Filter for upcoming accepted sessions
      const now = new Date();
      const upcoming = [];

      for (const session of sessionsList) {
        if (session.status === 'accepted' && session.date && session.day && session.block) {
          const timeData = await getTimeFromBlock(session.day, session.block);
          if (timeData) {
            const [year, month, day] = session.date.split('-').map(Number);
            const [startHour, startMin] = timeData.start.split(':').map(Number);
            const startDateTime = new Date(year, month - 1, day, startHour, startMin);
            
            if (startDateTime > now) {
              upcoming.push({
                ...session,
                startDateTime,
                timeData
              });
            }
          }
        }
      }

      // Sort by date ascending (earliest first) and take first 5
      upcoming.sort((a, b) => a.startDateTime - b.startDateTime);
      setUpcomingSessions(upcoming.slice(0, 5));
    } catch (error) {
      console.error('Error loading upcoming sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="student-dashboard">
      <div className="dashboard-container">
        <h1>Student Dashboard</h1>
        <p>Welcome to your student dashboard</p>
        <div className="dashboard-actions">
          <Link to="/student/find-tutors" className="action-button">
            Find Tutors
          </Link>
          <Link to="/student/sessions" className="action-button">
            My Sessions
          </Link>
        </div>

        <div className="sessions-preview">
          <h2>My Sessions</h2>
          {loading ? (
            <p>Loading sessions...</p>
          ) : upcomingSessions.length === 0 ? (
            <p className="no-sessions-message">No upcoming sessions</p>
          ) : (
            <>
              <div className="sessions-list-preview">
                {upcomingSessions.map(session => (
                  <div key={session.id} className="session-preview-card">
                    <div className="session-preview-header">
                      <h3>{session.subject || 'Session'}</h3>
                    </div>
                    <div className="session-preview-details">
                      <p><strong>Date:</strong> {session.date}</p>
                      <p><strong>Time:</strong> {session.timeData?.start} - {session.timeData?.end}</p>
                      {session.description && (
                        <p className="session-preview-description">{session.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <Link to="/student/sessions" className="view-more-button">
                View More
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentDashboard;

