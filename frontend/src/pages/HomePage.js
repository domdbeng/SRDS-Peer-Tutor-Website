import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import './HomePage.css';

function HomePage() {
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            // Redirect authenticated users to their dashboard
            if (userData.role === 'student') {
              navigate('/student', { replace: true });
            } else if (userData.role === 'tutor') {
              navigate('/tutor', { replace: true });
            }
          }
        } catch (error) {
          console.error('Error checking user role:', error);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="homepage">
        <div className="homepage-content">
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="homepage">
      <div className="homepage-content">
        <h1>Tutoring Platform</h1>
        <p>Connect students with tutors</p>
        <Link to="/login" className="btn">
          Get Started
        </Link>
      </div>
    </div>
  );
}

export default HomePage;

