import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { QRCodeSVG } from 'qrcode.react';
import db from '../db';
import PathwayStrip from '../components/PathwayStrip';

function CreateReferral({ showToast }) {
  const { patientId } = useParams();
  const navigate = useNavigate();
  
  const patient = useLiveQuery(() => db.patients.get(parseInt(patientId, 10)), [patientId]);
  const facilities = useLiveQuery(() => db.facilities.toArray(), []);
  const stageLogs = useLiveQuery(() => db.stageLogs.where('patientId').equals(parseInt(patientId, 10)).toArray(), [patientId]);

  const [formData, setFormData] = useState({
    destinationFacilityId: '',
    expectedArrivalBy: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 3);
      return d.toISOString().split('T')[0];
    })()
  });

  const [receiptData, setReceiptData] = useState(null);

  const completedStages = stageLogs ? stageLogs.map(log => log.stage) : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.destinationFacilityId) {
      if (showToast) showToast('Please select a destination facility.');
      return;
    }

    const destFacility = facilities.find(f => f.id === parseInt(formData.destinationFacilityId, 10));
    const receiptCode = Math.floor(1000 + Math.random() * 9000).toString();

    try {
      const referralId = await db.referralEvents.add({
        patientId: parseInt(patientId, 10),
        originFacilityId: patient?.homeFacilityId || null,
        destinationFacilityId: destFacility.id,
        createdAt: new Date().toISOString(),
        expectedArrivalBy: formData.expectedArrivalBy,
        receiptCode: receiptCode,
        serviceHoursNote: destFacility.serviceHours || '',
        landmarkNote: destFacility.landmark || '',
        status: 'pending'
      });

      setReceiptData({
        referralId,
        receiptCode,
        destinationName: destFacility.name,
        expectedArrivalBy: formData.expectedArrivalBy,
        serviceHours: destFacility.serviceHours,
        landmark: destFacility.landmark
      });

      if (showToast) showToast('Referral created successfully.');
      
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Failed to create referral.');
    }
  };

  if (!patient || !facilities) return <div className="card text-center" style={{ margin: '2rem' }}>Loading...</div>;

  const phcFacilities = facilities.filter(f => f.type === 'phc' || f.type === 'tb_evaluation_centre');

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', paddingBottom: '2.5rem' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.5rem', color: 'var(--color-ink)', marginBottom: '1.5rem' }}>
        Create Referral
      </h1>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <p className="form-label" style={{ fontSize: '0.75rem', marginBottom: 2 }}>Patient ID</p>
          <p className="mono" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-teal)' }}>{patient.displayCode}</p>
        </div>
        <div style={{ flex: 1, maxWidth: 300, minWidth: 200 }}>
          <PathwayStrip completedStages={completedStages} failedAtStage={null} activeStage={null} />
        </div>
      </div>

      {!receiptData ? (
        <form onSubmit={handleSubmit} className="card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Destination Facility *</label>
              <select 
                className="form-select"
                value={formData.destinationFacilityId}
                onChange={e => setFormData({...formData, destinationFacilityId: e.target.value})}
                required
              >
                <option value="">Select destination...</option>
                {phcFacilities.map(f => (
                  <option key={f.id} value={f.id}>{f.name} ({f.type === 'phc' ? 'PHC' : 'TB Centre'})</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Expected Arrival By</label>
              <input 
                type="date" 
                className="form-input"
                value={formData.expectedArrivalBy}
                onChange={e => setFormData({...formData, expectedArrivalBy: e.target.value})}
                required
              />
            </div>

            {formData.destinationFacilityId && (
              <div style={{ backgroundColor: 'var(--color-teal-light)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem', marginTop: '0.5rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-teal-dark)', marginBottom: 6 }}>Facility logistics info</h4>
                <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <p><strong>Hours:</strong> {facilities.find(f => f.id === parseInt(formData.destinationFacilityId))?.serviceHours || 'Not specified'}</p>
                  <p><strong>Landmark:</strong> {facilities.find(f => f.id === parseInt(formData.destinationFacilityId))?.landmark || 'Not specified'}</p>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', borderTop: '1px solid var(--color-border)', paddingTop: '1rem' }}>
            <button 
              type="button" 
              onClick={() => navigate('/field')}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
            >
              Issue Referral
            </button>
          </div>
        </form>
      ) : (
        <div className="receipt-view card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ backgroundColor: 'var(--color-moss-light)', borderBottom: '1px solid var(--color-border)', padding: '1.5rem', textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-moss)' }}>✓ Referral Slip Issued</h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-ink-muted)', marginTop: 4 }}>Provide this 4-digit code and logistics slip to the patient.</p>
          </div>
          
          <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
            <div style={{ textAlign: 'center' }}>
              <p className="form-label" style={{ fontSize: '0.75rem', marginBottom: '0.5rem' }}>Patient Code</p>
              <div className="receipt-code">
                {receiptData.receiptCode}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <QRCodeSVG value={receiptData.receiptCode} size={140} level="M" />
            </div>

            <div style={{ width: '100%', backgroundColor: 'var(--color-paper-dark)', padding: '1rem', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <p><strong>Destination:</strong> {receiptData.destinationName}</p>
              <p><strong>Expected By:</strong> {new Date(receiptData.expectedArrivalBy).toLocaleDateString()}</p>
              {receiptData.serviceHours && <p><strong>Hours:</strong> {receiptData.serviceHours}</p>}
              {receiptData.landmark && <p><strong>Landmark:</strong> {receiptData.landmark}</p>}
            </div>
          </div>

          <div style={{ padding: '1rem 2rem', borderTop: '1px solid var(--color-border)', backgroundColor: 'var(--color-paper-dark)', display: 'flex', justifyContent: 'center' }}>
            <button 
              onClick={() => navigate('/field')}
              className="btn btn-primary"
              style={{ width: '100%', maxWidth: 200 }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default CreateReferral;
