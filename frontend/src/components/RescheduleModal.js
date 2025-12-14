import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase/config';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import './RescheduleModal.css';

const TIME_BLOCKS = ["A", "B", "E", "C", "D", "I", "J", "K", "F", "N", "M"];

function RescheduleModal({ session, tutor, onClose, onSuccess }) {
  const [newDate, setNewDate] = useState('');
  const [newBlock, setNewBlock] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [availableBlocks, setAvailableBlocks] = useState([]);
  const [selectedDay, setSelectedDay] = useState('');

  useEffect(() => {
    if (newDate && tutor?.dayAvailability) {
      // Get day of week from date (parse manually to avoid timezone issues)
      const [year, month, dayNum] = newDate.split('-').map(Number);
      const dateObj = new Date(year, month - 1, dayNum, 12, 0, 0);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayOfWeek = days[dateObj.getDay()];
      setSelectedDay(dayOfWeek);

      // Get available blocks for this day
      const dayAvailability = tutor.dayAvailability[dayOfWeek] || [];
      setAvailableBlocks(dayAvailability);

      // Reset block if not available
      if (newBlock && !dayAvailability.includes(newBlock)) {
        setNewBlock('');
      }
    } else {
      setAvailableBlocks([]);
      setSelectedDay('');
      setNewBlock('');
    }
  }, [newDate, tutor, newBlock]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!newDate || !newBlock || !reason.trim()) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Get day of week from date
      const [year, month, dayNum] = newDate.split('-').map(Number);
      const dateObj = new Date(year, month - 1, dayNum, 12, 0, 0);
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const newDay = days[dateObj.getDay()];

      // Update session with reschedule request
      await updateDoc(doc(db, 'sessions', session.id), {
        rescheduleRequest: {
          newDate: newDate,
          newDay: newDay,
          newBlock: newBlock,
          reason: reason,
          requestedBy: auth.currentUser.uid,
          requestedAt: serverTimestamp(),
          status: 'pending'
        },
        updatedAt: serverTimestamp()
      });

      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error requesting reschedule:', error);
      setError(error.message || 'Failed to request reschedule. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Reschedule Session</h2>
          <button onClick={onClose} className="modal-close">×</button>
        </div>
        <form onSubmit={handleSubmit} className="reschedule-form">
          {error && <div className="error-message">{error}</div>}
          
          <div className="form-group">
            <label htmlFor="newDate">New Date *</label>
            <input
              type="date"
              id="newDate"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              required
              className="form-input"
            />
          </div>

          <div className="form-group">
            <label htmlFor="newBlock">New Block *</label>
            {newDate && selectedDay ? (
              availableBlocks.length > 0 ? (
                <>
                  <select
                    id="newBlock"
                    value={newBlock}
                    onChange={(e) => setNewBlock(e.target.value)}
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
                    id="newBlock"
                    disabled
                    className="form-select"
                  >
                    <option value="">No blocks available</option>
                  </select>
                  <p className="form-help-text error-text">Not available on {selectedDay}</p>
                </>
              )
            ) : (
              <select
                id="newBlock"
                disabled
                className="form-select"
              >
                <option value="">Select a date first</option>
              </select>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="reason">Reason for Reschedule *</label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please explain why you need to reschedule this session..."
              required
              rows={4}
              className="form-textarea"
            />
          </div>

          <div className="modal-actions">
            <button type="button" onClick={onClose} className="cancel-button">
              Cancel
            </button>
            <button type="submit" className="submit-button" disabled={loading}>
              {loading ? 'Submitting...' : 'Request Reschedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default RescheduleModal;

