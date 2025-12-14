import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { collection, query, where, getDocs, updateDoc, doc, deleteDoc, getDoc, serverTimestamp, or } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import './StudentSessions.css';

function StudentSessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [processingId, setProcessingId] = useState(null);
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  
  useEffect(() => {
    if (accessToken) {
      console.log('Access token available in StudentSessions:', accessToken);
    }
  }, [accessToken]);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      // Get all sessions for this student (either as sender or recipient)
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

      // Sort by date descending (client-side to avoid index requirement)
      sessionsList.sort((a, b) => {
        if (!a.date || !b.date) return 0;
        return b.date.localeCompare(a.date);
      });

      // Check and update expired sessions
      const updatedSessions = await checkAndUpdateExpiredSessions(sessionsList);
      setSessions(updatedSessions);
    } catch (error) {
      console.error('Error loading sessions:', error);
      setError('Failed to load sessions. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (sessionId) => {
    try {
      setProcessingId(sessionId);
      await updateDoc(doc(db, 'sessions', sessionId), {
        status: 'accepted',
        updatedAt: serverTimestamp()
      });
      await loadSessions();
    } catch (error) {
      console.error('Error accepting session:', error);
      setError('Failed to accept session. Please try again.');
    } finally {
      setProcessingId(null);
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

  const handleRescheduleAccept = async (sessionId) => {
    try {
      setProcessingId(sessionId);
      const sessionDoc = await getDoc(doc(db, 'sessions', sessionId));
      const sessionData = sessionDoc.data();
      
      if (sessionData.rescheduleRequest) {
        // Update session with new date/time from reschedule request
        // Also update session status to accepted if it was pending
        await updateDoc(doc(db, 'sessions', sessionId), {
          date: sessionData.rescheduleRequest.newDate,
          day: sessionData.rescheduleRequest.newDay,
          block: sessionData.rescheduleRequest.newBlock,
          status: sessionData.status === 'pending' ? 'accepted' : sessionData.status,
          rescheduleRequest: {
            ...sessionData.rescheduleRequest,
            status: 'accepted'
          },
          updatedAt: serverTimestamp()
        });
        await loadSessions();
      }
    } catch (error) {
      console.error('Error accepting reschedule:', error);
      setError('Failed to accept reschedule. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRescheduleDecline = async (sessionId) => {
    try {
      setProcessingId(sessionId);
      // Remove reschedule request, keep original session
      await updateDoc(doc(db, 'sessions', sessionId), {
        rescheduleRequest: null,
        updatedAt: serverTimestamp()
      });
      await loadSessions();
    } catch (error) {
      console.error('Error declining reschedule:', error);
      setError('Failed to decline reschedule. Please try again.');
    } finally {
      setProcessingId(null);
    }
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

  const handleReschedule = async (sessionId) => {
    // For now, just show an alert - you can implement a reschedule modal for students later
    alert('Reschedule functionality for students coming soon!');
  };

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

  const checkAndUpdateExpiredSessions = async (sessions) => {
    const now = new Date();
    const updatedSessions = [];
    
    for (const session of sessions) {
      // Only check accepted sessions
      if (session.status === 'accepted') {
        const timeData = await getTimeFromBlock(session.day, session.block);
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
        <button onClick={() => navigate('/student')} className="back-button">← Back</button>
        <h1>My Sessions</h1>
        <p>View all your tutoring sessions</p>
        {error && <div className="error-message">{error}</div>}

        {sessions.length === 0 ? (
          <div className="no-sessions">
            <p>You don't have any sessions yet.</p>
            <button onClick={() => navigate('/student/find-tutors')} className="action-button">
              Find a Tutor
            </button>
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
                  {session.status === 'completed' && (
                    <p className="expired-notice">✓ This session has ended</p>
                  )}
                </div>
                
                {/* Reschedule Request Section */}
                {session.rescheduleRequest && session.rescheduleRequest.status === 'pending' && (
                  <div className="reschedule-request">
                    <div className="reschedule-header">
                      <strong>Reschedule Request</strong>
                    </div>
                    <div className="reschedule-details">
                      <p><strong>Reason:</strong> {session.rescheduleRequest.reason}</p>
                      <p><strong>New Date:</strong> {session.rescheduleRequest.newDate}</p>
                      <p><strong>New Day:</strong> {session.rescheduleRequest.newDay}</p>
                      <p><strong>New Block:</strong> {session.rescheduleRequest.newBlock}</p>
                    </div>
                    <div className="reschedule-actions">
                      <button
                        onClick={() => handleRescheduleAccept(session.id)}
                        className="action-button accept-button"
                        disabled={processingId === session.id}
                      >
                        {processingId === session.id ? 'Processing...' : 'Accept Reschedule'}
                      </button>
                      <button
                        onClick={() => handleRescheduleDecline(session.id)}
                        className="action-button decline-button"
                        disabled={processingId === session.id}
                      >
                        {processingId === session.id ? 'Processing...' : 'Decline Reschedule'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Regular Accept/Decline for pending sessions */}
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
                      onClick={() => handleReschedule(session.id)}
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
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default StudentSessions;

