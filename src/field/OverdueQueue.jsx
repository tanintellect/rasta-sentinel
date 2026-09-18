import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { Link, useNavigate } from 'react-router-dom';
import PathwayStrip from '../components/PathwayStrip';

function OverdueQueue({ showToast }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overdue');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [daysFilter, setDaysFilter] = useState('all');

  // Expanded call outcome panel state
  const [expandedCallRefId, setExpandedCallRefId] = useState(null);
  const [agreedToVisit, setAgreedToVisit] = useState(null); // null | true | false
  const [agreedDays, setAgreedDays] = useState(3);

  // Load all pending and overdue referrals
  const referralsQuery = useLiveQuery(async () => {
    const allReferrals = await db.referralEvents
      .where('status')
      .notEqual('completed')
      .toArray();

    // Filter out ones that are failed as well
    const activeReferrals = allReferrals.filter(r => r.status !== 'failed' && r.status !== 'completed' && !r.arrivalConfirmedAt);

    // Join with patient, destination facility, stage logs, and contact attempts
    const populated = await Promise.all(
      activeReferrals.map(async (ref) => {
        const patient = await db.patients.get(ref.patientId);
        const destination = await db.facilities.get(ref.destinationFacilityId);
        const stageLogs = await db.stageLogs
          .where('patientId')
          .equals(ref.patientId)
          .toArray();
        
        const completedStages = stageLogs.map(log => log.stage);
        
        // Find most recent contact attempt for this referral
        const attempts = await db.contactAttempts
          .where('referralEventId')
          .equals(ref.id)
          .toArray();
        
        let lastCalledText = '';
        if (attempts.length > 0) {
          attempts.sort((a, b) => new Date(b.attemptedAt) - new Date(a.attemptedAt));
          const latestAttempt = attempts[0];
          const today = new Date();
          const attemptDate = new Date(latestAttempt.attemptedAt);
          const diffMs = today - attemptDate;
          const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
          
          if (diffDays === 0) {
            lastCalledText = 'today';
          } else if (diffDays === 1) {
            lastCalledText = '1 day ago';
          } else {
            lastCalledText = `${diffDays} days ago`;
          }
        }
        
        const today = new Date();
        const expected = new Date(ref.expectedArrivalBy);
        const msPerDay = 1000 * 60 * 60 * 24;
        const daysDiff = (today - expected) / msPerDay;
        
        let daysOverdue = 0;
        if (daysDiff > 0) {
          daysOverdue = Math.floor(daysDiff);
        }

        return {
          ...ref,
          patient,
          destination,
          completedStages,
          daysOverdue,
          lastCalledText
        };
      })
    );

    return populated;
  }, []);

  const facilities = useLiveQuery(() => db.facilities.toArray(), []);

  const handleSaveAgreedOutcome = async (ref) => {
    try {
      const newExpected = new Date();
      newExpected.setDate(newExpected.getDate() + agreedDays);
      const newExpectedStr = newExpected.toISOString().split('T')[0];

      // Update referral expected date
      await db.referralEvents.update(ref.id, {
        expectedArrivalBy: newExpectedStr
      });

      // Log contact attempt
      await db.contactAttempts.add({
        referralEventId: ref.id,
        patientId: ref.patient?.id || ref.patientId,
        method: 'call',
        attemptedAt: new Date().toISOString(),
        notes: `Patient contacted and agreed to visit in ${agreedDays} days.`
      });

      // Clear state and close
      setExpandedCallRefId(null);
      setAgreedToVisit(null);
      setAgreedDays(3);
      
      if (showToast) showToast(`Rescheduled referral for ${agreedDays} days from now.`);
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Failed to save call outcome.');
    }
  };

  const handleDeclineRedirect = async (ref) => {
    try {
      await db.contactAttempts.add({
        referralEventId: ref.id,
        patientId: ref.patient?.id || ref.patientId,
        method: 'call',
        attemptedAt: new Date().toISOString(),
        notes: 'Patient contacted but unable or declined to visit.'
      });
      
      setExpandedCallRefId(null);
      setAgreedToVisit(null);
      navigate(`/field/failure/${ref.id}`);
    } catch (err) {
      console.error(err);
      navigate(`/field/failure/${ref.id}`);
    }
  };

  if (!referralsQuery) return <div className="card text-center" style={{ margin: '2rem' }}>Loading queue...</div>;

  const overdueReferrals = referralsQuery.filter(r => r.daysOverdue > 0);
  const pendingReferrals = referralsQuery.filter(r => r.daysOverdue === 0);

  // Apply filters
  let filteredList = activeTab === 'overdue' ? overdueReferrals : pendingReferrals;

  if (facilityFilter !== 'all') {
    filteredList = filteredList.filter(r => r.destinationFacilityId === parseInt(facilityFilter, 10));
  }

  if (activeTab === 'overdue' && daysFilter !== 'all') {
    filteredList = filteredList.filter(r => {
      if (daysFilter === '1-3') return r.daysOverdue >= 1 && r.daysOverdue <= 3;
      if (daysFilter === '4-7') return r.daysOverdue >= 4 && r.daysOverdue <= 7;
      if (daysFilter === '8+') return r.daysOverdue >= 8;
      return true;
    });
  }

  // Sort by days overdue descending
  filteredList.sort((a, b) => b.daysOverdue - a.daysOverdue);

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', paddingBottom: '2.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.5rem', color: 'var(--color-ink)' }}>Follow-up Queue</h1>
        {overdueReferrals.length > 0 && (
          <span className="badge badge-failed" style={{ fontSize: '0.8125rem' }}>
            {overdueReferrals.length} Overdue
          </span>
        )}
      </div>

      <div className="tab-strip" style={{ marginBottom: '1rem' }}>
        <button
          className={`tab-btn ${activeTab === 'overdue' ? 'active' : ''}`}
          onClick={() => setActiveTab('overdue')}
          style={{ 
            color: activeTab === 'overdue' ? 'var(--color-brick)' : 'var(--color-ink-muted)',
            borderBottomColor: activeTab === 'overdue' ? 'var(--color-brick)' : 'transparent' 
          }}
        >
          Overdue ({overdueReferrals.length})
        </button>
        <button
          className={`tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
          onClick={() => setActiveTab('pending')}
          style={{ 
            color: activeTab === 'pending' ? 'var(--color-teal)' : 'var(--color-ink-muted)',
            borderBottomColor: activeTab === 'pending' ? 'var(--color-teal)' : 'transparent' 
          }}
        >
          Pending ({pendingReferrals.length})
        </button>
      </div>

      <div className="filter-controls-container" style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <select 
          className="form-select chip filter-dropdown"
          value={facilityFilter}
          onChange={e => setFacilityFilter(e.target.value)}
          style={{ width: 'auto', minWidth: 150 }}
        >
          <option value="all">All Facilities</option>
          {facilities?.map(f => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>

        {activeTab === 'overdue' && (
          <select 
            className="form-select chip filter-dropdown"
            value={daysFilter}
            onChange={e => setDaysFilter(e.target.value)}
            style={{ width: 'auto', minWidth: 130 }}
          >
            <option value="all">All Overdue</option>
            <option value="1-3">1–3 Days</option>
            <option value="4-7">4–7 Days</option>
            <option value="8+">8+ Days</option>
          </select>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {filteredList.length === 0 ? (
          <div className="card text-center" style={{ padding: '3rem 1.5rem', color: 'var(--color-ink-muted)' }}>
            <p style={{ fontSize: '1rem', margin: 0 }}>All referrals are on track.</p>
            <p style={{ fontSize: '0.8125rem', margin: '4px 0 0 0', color: 'var(--color-ink-faint)' }}>No {activeTab} referrals match your filters.</p>
          </div>
        ) : (
          filteredList.map(ref => {
            const isSevere = ref.daysOverdue >= 4;
            const relationLabel = ref.patient?.contactRelation === 'asha_contact' ? 'ASHA contact' : ref.patient?.contactRelation;
            const isCallOutcomeOpen = expandedCallRefId === ref.id;

            return (
              <div 
                key={ref.id} 
                className={`overdue-item ${isSevere ? 'severe' : ''}`}
                style={{ paddingBottom: isCallOutcomeOpen ? '1.5rem' : '1rem' }}
              >
                <div className="overdue-item-header">
                  <div>
                    <div className="overdue-item-code">
                      {ref.patient?.displayCode || 'Unknown'}
                    </div>
                    <div className="overdue-item-meta" style={{ marginTop: 2, display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span>To: {ref.destination?.name || 'Unknown Facility'}</span>
                      {ref.lastCalledText && (
                        <span style={{ color: 'var(--color-moss)', fontWeight: 600 }}>
                          • Last called: {ref.lastCalledText}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {ref.daysOverdue > 0 ? (
                    <div className="overdue-item-days" style={{ 
                      backgroundColor: isSevere ? 'var(--color-brick-light)' : 'var(--color-amber-light)',
                      color: isSevere ? 'var(--color-brick)' : 'var(--color-amber-dark)',
                      borderColor: isSevere ? 'var(--color-brick)' : 'var(--color-amber)',
                      borderWidth: 1,
                      borderStyle: 'solid',
                      padding: '4px 8px',
                      borderRadius: 4,
                      fontSize: '0.8125rem',
                      fontWeight: 600
                    }}>
                      {ref.daysOverdue} day{ref.daysOverdue !== 1 ? 's' : ''} overdue
                    </div>
                  ) : (
                    <span className="badge badge-pending">
                      On track
                    </span>
                  )}
                </div>

                <div style={{ marginBottom: '1.25rem' }}>
                  <p style={{ fontSize: '0.6875rem', color: 'var(--color-ink-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6, fontWeight: 600 }}>Patient Progress</p>
                  <PathwayStrip completedStages={ref.completedStages} activeStage={null} failedAtStage={null} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--color-border)', paddingTop: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {/* Left Side: Call action */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <a 
                      href={`tel:${ref.patient?.contactNumber}`}
                      onClick={() => {
                        if (expandedCallRefId !== ref.id) {
                          setExpandedCallRefId(ref.id);
                          setAgreedToVisit(null);
                          setAgreedDays(3);
                        }
                      }}
                      className="btn btn-sm btn-primary"
                      style={{ fontWeight: 600 }}
                    >
                      📞 Call Patient {relationLabel ? `(${relationLabel})` : ''}
                    </a>
                  </div>

                  {/* Right Side: Primary failure interview action */}
                  <div>
                    <Link
                      to={`/field/failure/${ref.id}`}
                      className="btn btn-sm btn-secondary"
                    >
                      Start failure interview
                    </Link>
                  </div>
                </div>

                {/* Inline Call Outcome Panel */}
                {isCallOutcomeOpen && (
                  <div className="fade-in" style={{ marginTop: '1.25rem', padding: '1.25rem', backgroundColor: 'var(--color-paper-dark)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-ink)', margin: 0 }}>
                        Call Outcome
                      </h4>
                      <button 
                        type="button" 
                        onClick={() => {
                          setExpandedCallRefId(null);
                          setAgreedToVisit(null);
                        }} 
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: 'var(--color-ink-muted)' }}
                      >
                        ✕
                      </button>
                    </div>

                    <p style={{ fontSize: '0.875rem', color: 'var(--color-ink)', marginBottom: '1rem', lineHeight: 1.4 }}>
                      Did the patient agree to visit the evaluation centre (<strong>{ref.destination?.name || 'the facility'}</strong>)?
                    </p>

                    <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${agreedToVisit === true ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setAgreedToVisit(true)}
                        style={{ flex: 1 }}
                      >
                        Yes, agreed to visit
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${agreedToVisit === false ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setAgreedToVisit(false)}
                        style={{ flex: 1 }}
                      >
                        No, denies/cannot visit
                      </button>
                    </div>

                    {agreedToVisit === true && (
                      <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: '0.8125rem' }}>In how many days will they visit? *</label>
                          <input
                            type="number"
                            min="1"
                            max="30"
                            value={agreedDays}
                            onChange={e => setAgreedDays(parseInt(e.target.value, 10) || 1)}
                            className="form-input"
                            style={{ padding: '0.375rem', fontSize: '0.8125rem', background: 'white' }}
                          />
                        </div>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', margin: 0 }}>
                          Saving will reset the expected arrival date to {agreedDays} day{agreedDays !== 1 ? 's' : ''} from now and return them to the Pending queue.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSaveAgreedOutcome(ref)}
                          className="btn btn-primary"
                          style={{ width: '100%', justifyContent: 'center' }}
                        >
                          Save Outcome
                        </button>
                      </div>
                    )}

                    {agreedToVisit === false && (
                      <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--color-brick)', margin: 0, fontWeight: 500 }}>
                          Please proceed to document the reason for the breakdown in the failure interview.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDeclineRedirect(ref)}
                          className="btn btn-primary"
                          style={{ width: '100%', justifyContent: 'center', backgroundColor: 'var(--color-brick)', borderColor: 'var(--color-brick)' }}
                        >
                          Continue to failure interview
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default OverdueQueue;
