import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { collection, query, where, getDocs, or } from 'firebase/firestore';
import './TutorDashboard.css';

function TutorDashboard() {
  const [upcomingSessions, setUpcomingSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [csvData, setCsvData] = useState({});
  const navigate = useNavigate();

  useEffect(() => {
    loadUpcomingSessions();
  }, []);

  const getTimeFromBlock = (day, block) => {
    if (!csvData || !csvData[day]) return null;
    const dayData = csvData[day];
    const blockData = dayData.find(b => b.block === block);
    return blockData ? { start: blockData.start, end: blockData.end } : null;
  };

  const loadUpcomingSessions = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      // Get all sessions for this tutor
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

      // Load JSON data for days
      const uniqueDays = [...new Set(sessionsList.map(s => s.day).filter(Boolean))];
      const csvDataMap = {};
      
      await Promise.all(
        uniqueDays.map(async (day) => {
          try {
            const capitalizedDay = day.charAt(0).toUpperCase() + day.slice(1).toLowerCase();
            const filePath = `/data/${capitalizedDay}.json`;
            const response = await fetch(filePath);
            if (response.ok) {
              const data = await response.json();
              csvDataMap[day] = data;
            }
          } catch (error) {
            console.error(`Error loading JSON for ${day}:`, error);
          }
        })
      );

      setCsvData(csvDataMap);

      console.log('Sessions list:', sessionsList);
      console.log('CSV Data Map:', csvDataMap);

      // Filter for upcoming accepted sessions
      const now = new Date();
      const upcoming = [];

      // Helper function to get time from block using the loaded csvDataMap
      const getTimeFromBlockLocal = (day, block) => {
        if (!csvDataMap || !csvDataMap[day]) {
          console.log(`No CSV data for day: ${day}`);
          return null;
        }
        const dayData = csvDataMap[day];
        const blockData = dayData.find(b => b.block === block);
        if (!blockData) {
          console.log(`No block data for day: ${day}, block: ${block}`);
        }
        return blockData ? { start: blockData.start, end: blockData.end } : null;
      };

      for (const session of sessionsList) {
        console.log('Checking session:', session.id, 'Status:', session.status, 'Date:', session.date);
        if (session.status === 'accepted' && session.date && session.day && session.block) {
          const timeData = getTimeFromBlockLocal(session.day, session.block);
          console.log(`Session ${session.id} time data:`, timeData);
          if (timeData) {
            const [year, month, day] = session.date.split('-').map(Number);
            const [startHour, startMin] = timeData.start.split(':').map(Number);
            const startDateTime = new Date(year, month - 1, day, startHour, startMin);
            console.log(`Session ${session.id} startDateTime:`, startDateTime, 'Now:', now, 'Is future:', startDateTime > now);
            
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
      console.log('Upcoming sessions for tutor:', upcoming);
      setUpcomingSessions(upcoming.slice(0, 5));
    } catch (error) {
      console.error('Error loading upcoming sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tutor-dashboard">
      <div className="dashboard-container">
        <h1>Tutor Dashboard</h1>
        <p>Welcome to your tutor dashboard</p>
        <div className="dashboard-actions">
          <Link to="/tutor/profile" className="action-button">
            Edit Profile
          </Link>
          <Link to="/tutor/sessions" className="action-button">
            My Sessions
          </Link>
          <Link to="/tutor/analytics" className="action-button">
            View Analytics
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
              <Link to="/tutor/sessions" className="view-more-button">
                View More
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default TutorDashboard;

