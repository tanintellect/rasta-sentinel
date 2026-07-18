import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';

function ConfirmArrival({ showToast }) {
  const [searchInput, setSearchInput] = useState('');
  const [selectedReferralId, setSelectedReferralId] = useState(null);

  // Load referrals that can be confirmed
  const activeReferrals = useLiveQuery(async () => {
    const refs = await db.referralEvents
      .where('status')
      .notEqual('completed')
      .toArray();
      
    // Filter out failed ones and already completed ones just in case
    const validRefs = refs.filter(r => r.status !== 'failed');

    const populated = await Promise.all(
      validRefs.map(async (ref) => {
        const patient = await db.patients.get(ref.patientId);
        const destination = await db.facilities.get(ref.destinationFacilityId);
        return {
          ...ref,
          patient,
          destination
        };
      })
    );
    return populated;
  }, []);

  const handleSearch = (e) => {
    setSearchInput(e.target.value);
  };

  const handleConfirmArrival = async (referral) => {
    try {
      await db.referralEvents.update(referral.id, {
        arrivalConfirmedAt: new Date().toISOString(),
        status: 'arrived'
      });
      if (showToast) showToast('Arrival logged and confirmed.');
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Error logging arrival.');
    }
  };

  const handleServiceReceived = async (referral, isReceived) => {
    try {
      if (isReceived) {
        await db.referralEvents.update(referral.id, {
          serviceReceivedAt: new Date().toISOString(),
          status: 'completed'
        });
        if (showToast) showToast('Service marked as completed.');
      } else {
        await db.referralEvents.update(referral.id, {
          serviceReceivedAt: null,
          status: 'arrived'
        });
        if (showToast) showToast('Service status reverted.');
      }
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Error updating status.');
    }
  };

  if (!activeReferrals) return <div className="card text-center" style={{ margin: '2rem' }}>Loading...</div>;

  let filteredReferrals = activeReferrals;
  if (searchInput.trim().length > 0) {
    const term = searchInput.trim().toLowerCase();
    filteredReferrals = activeReferrals.filter(r => 
      (r.receiptCode && r.receiptCode.includes(term)) ||
      (r.patient?.displayCode && r.patient.displayCode.toLowerCase().includes(term))
    );
  }

  const selectedReferral = activeReferrals.find(r => r.id === selectedReferralId);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2rem' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.5rem', color: 'var(--color-ink)' }}>
        Confirm Patient Arrival
      </h1>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Search Panel */}
        <div className="card">
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Search Referral Receipt Code or Patient ID</label>
            <input 
              type="text"
              className="form-input mono"
              style={{ fontSize: '1.25rem', letterSpacing: '1px' }}
              placeholder="e.g. 4821 or P-0012"
              value={searchInput}
              onChange={handleSearch}
            />
          </div>
          
          {searchInput.trim().length > 0 && (
            <div style={{ marginTop: '0.75rem', maxHeight: 200, overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem' }}>
              {filteredReferrals.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--color-ink-muted)', fontSize: '0.875rem', padding: '1rem 0' }}>No pending referrals match search.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                  {filteredReferrals.map(ref => (
                    <button
                      key={ref.id}
                      type="button"
                      onClick={() => {
                        setSelectedReferralId(ref.id);
                        setSearchInput(''); // clear search on selection
                      }}
                      className="btn btn-secondary"
                      style={{ display: 'flex', justifyContent: 'space-between', width: '100%', textAlign: 'left', padding: '0.5rem 0.75rem' }}
                    >
                      <span className="mono" style={{ fontWeight: 700 }}>Code: {ref.receiptCode || '----'}</span>
                      <span style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>ID: {ref.patient?.displayCode}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected referral display and actions */}
        {selectedReferral ? (
          <div className="card fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
              <div>
                <span className="form-label" style={{ fontSize: '0.75rem' }}>Active Referral Details</span>
                <h3 className="mono" style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: 'var(--color-teal)' }}>
                  Code {selectedReferral.receiptCode}
                </h3>
              </div>
              <button 
                onClick={() => setSelectedReferralId(null)}
                className="btn btn-secondary btn-sm"
              >
                Clear
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <div>
                <p className="form-label" style={{ fontSize: '0.75rem' }}>Patient ID</p>
                <p className="mono" style={{ fontWeight: 600 }}>{selectedReferral.patient?.displayCode}</p>
              </div>
              <div>
                <p className="form-label" style={{ fontSize: '0.75rem' }}>Destination Facility</p>
                <p style={{ fontWeight: 500 }}>{selectedReferral.destination?.name}</p>
              </div>
              <div>
                <p className="form-label" style={{ fontSize: '0.75rem' }}>Expected Arrival By</p>
                <p>{new Date(selectedReferral.expectedArrivalBy).toLocaleDateString()}</p>
              </div>
            </div>

            {/* Workflow steps */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
              {/* Step 1: Arrival */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--color-paper-dark)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                <div>
                  <h4 style={{ fontWeight: 600, margin: 0 }}>1. Confirm Physical Arrival</h4>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', margin: 0 }}>Log that the patient has checked in at the destination desk.</p>
                </div>
                {!selectedReferral.arrivalConfirmedAt ? (
                  <button 
                    onClick={() => handleConfirmArrival(selectedReferral)}
                    className="btn btn-primary"
                  >
                    Confirm Arrival
                  </button>
                ) : (
                  <div style={{ color: 'var(--color-moss)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                    ✓ Confirmed
                  </div>
                )}
              </div>

              {/* Step 2: Service */}
              <div 
                style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  backgroundColor: 'var(--color-paper-dark)', 
                  padding: '1rem', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--color-border)',
                  opacity: selectedReferral.arrivalConfirmedAt ? 1 : 0.5
                }}
              >
                <div>
                  <h4 style={{ fontWeight: 600, margin: 0 }}>2. Confirm Service Provided</h4>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', margin: 0 }}>Toggle if the patient has received the clinical service / test.</p>
                </div>
                <div>
                  <input 
                    type="checkbox"
                    disabled={!selectedReferral.arrivalConfirmedAt}
                    checked={!!selectedReferral.serviceReceivedAt}
                    onChange={(e) => handleServiceReceived(selectedReferral, e.target.checked)}
                    style={{ width: 22, height: 22, cursor: selectedReferral.arrivalConfirmedAt ? 'pointer' : 'default' }}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="card text-center" style={{ padding: '3rem 1.5rem', color: 'var(--color-ink-muted)' }}>
            <p style={{ margin: 0, fontSize: '1rem' }}>No referral selected</p>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.8125rem' }}>Type the code in the search box above to confirm arrival.</p>
          </div>
        )}
      </div>

      {/* Show full list of pending arrivals */}
      <div className="card" style={{ marginTop: '0.5rem' }}>
        <div className="card-header" style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>
          Pending / Overdue Arrivals List ({filteredReferrals.length})
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: 240, overflowY: 'auto' }}>
          {filteredReferrals.map(ref => (
            <div 
              key={ref.id}
              onClick={() => setSelectedReferralId(ref.id)}
              style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                padding: '0.625rem 0.75rem', 
                backgroundColor: selectedReferralId === ref.id ? 'var(--color-teal-light)' : 'var(--color-paper-dark)',
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer',
                border: selectedReferralId === ref.id ? '1px solid var(--color-teal)' : '1px solid transparent'
              }}
            >
              <div>
                <span className="mono" style={{ fontWeight: 700, color: 'var(--color-teal)' }}>Code: {ref.receiptCode}</span>
                <span style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', marginLeft: '1rem' }}>Patient: {ref.patient?.displayCode}</span>
              </div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>
                {ref.destination?.name}
              </div>
            </div>
          ))}
          {filteredReferrals.length === 0 && (
            <p style={{ textAlign: 'center', fontStyle: 'italic', fontSize: '0.875rem', color: 'var(--color-ink-faint)' }}>All referrals have arrived.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default ConfirmArrival;
