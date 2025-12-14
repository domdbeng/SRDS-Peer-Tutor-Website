import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import subjectsData from '../data/subjects.json';
import './TutorAnalytics.css';

function TutorAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadAnalytics();
  }, []);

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

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      // Query sessions where tutorId = user.uid and status = 'accepted'
      const sessionsQuery = query(
        collection(db, 'sessions'),
        where('tutorId', '==', user.uid),
        where('status', '==', 'accepted')
      );

      const sessionsSnapshot = await getDocs(sessionsQuery);
      const sessionsList = sessionsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Calculate analytics from sessions
      const totalCompletedSessions = sessionsList.length;
      const subjectsCount = {};

      sessionsList.forEach(session => {
        if (session.subject) {
          const subjectCategory = getSubjectFromClass(session.subject);
          if (subjectCategory) {
            subjectsCount[subjectCategory] = (subjectsCount[subjectCategory] || 0) + 1;
          }
        }
      });

      setAnalytics({
        totalCompletedSessions,
        subjectsCount
      });
    } catch (error) {
      console.error('Error loading analytics:', error);
      setError('Failed to load analytics. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Prepare chart data
  const chartData = useMemo(() => {
    if (!analytics || !analytics.subjectsCount) return [];
    
    return Object.entries(analytics.subjectsCount)
      .map(([subject, count]) => ({
        subject: subject.replace(/([A-Z])/g, ' $1').trim(), // Add spaces before capital letters
        sessions: count
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }, [analytics]);

  // Colors for the charts
  const COLORS = ['#333', '#666', '#999', '#bbb', '#ddd', '#f0f0f0'];


  if (loading) {
    return (
      <div className="tutor-analytics">
        <div className="analytics-container">
          <p>Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="tutor-analytics">
      <div className="analytics-container">
        <button onClick={() => navigate('/tutor')} className="back-button">← Back</button>
        <h1>Analytics</h1>
        <p>View your tutoring statistics and performance</p>
        {error && <div className="error-message">{error}</div>}

        {analytics && (
          <div className="analytics-content">
            <div className="analytics-card">
              <h2>Total Sessions</h2>
              <div className="stat-value">{analytics.totalCompletedSessions || 0}</div>
              <p className="stat-label">Completed Sessions</p>
            </div>

            {chartData.length > 0 ? (
              <>
                <div className="analytics-card">
                  <h2>Sessions by Subject</h2>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="subject" 
                          angle={-45}
                          textAnchor="end"
                          height={100}
                          tick={{ fontSize: 12 }}
                        />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="sessions" fill="#333" name="Sessions" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="analytics-card">
                  <h2>Subject Distribution</h2>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={chartData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ subject, sessions, percent }) => `${subject}: ${sessions} (${(percent * 100).toFixed(0)}%)`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="sessions"
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            ) : (
              <div className="analytics-card">
                <h2>Sessions by Subject</h2>
                <p className="no-data">No subject data available yet.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default TutorAnalytics;

