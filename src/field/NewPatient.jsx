import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { STAGE_KEYS, stageLabel } from '../constants';

function NewPatient({ showToast }) {
  const navigate = useNavigate();
  const facilities = useLiveQuery(() => db.facilities.toArray(), []);
  
  const [formData, setFormData] = useState({
    age: '',
    gender: 'F',
    occupationNote: '',
    homeFacilityId: '',
    contactNumber: '',
    contactRelation: 'patient'
  });

  const [phoneError, setPhoneError] = useState('');
  const [checkedStages, setCheckedStages] = useState({});

  const handleStageCheck = (stageKey) => {
    setCheckedStages(prev => {
      const next = { ...prev };
      if (next[stageKey]) {
        delete next[stageKey];
      } else {
        next[stageKey] = {
          date: new Date().toISOString().split('T')[0],
          notes: ''
        };
      }
      return next;
    });
  };

  const updateStageDetails = (stageKey, field, value) => {
    setCheckedStages(prev => ({
      ...prev,
      [stageKey]: {
        ...prev[stageKey],
        [field]: value
      }
    }));
  };

  const generateDisplayCode = async () => {
    const patients = await db.patients.toArray();
    let maxId = 0;
    
    for (const p of patients) {
      const match = p.displayCode?.match(/^P-?(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxId) maxId = num;
      }
    }
    
    return `P-${String(maxId + 1).padStart(4, '0')}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPhoneError('');

    if (!formData.age || !formData.homeFacilityId) {
      if (showToast) showToast('Please fill in required fields (Age, Home Facility).');
      return;
    }

    const trimmedPhone = formData.contactNumber.trim();
    if (!trimmedPhone) {
      setPhoneError('Contact number is required.');
      return;
    }

    // Basic format check: numbers, spaces, plus, hyphens, parentheses, minimum 10 digits
    const phoneRegex = /^\+?[0-9\s\-()]{10,20}$/;
    if (!phoneRegex.test(trimmedPhone)) {
      setPhoneError('Please enter a valid phone number (minimum 10 digits).');
      return;
    }

    try {
      const displayCode = await generateDisplayCode();
      const newPatientId = await db.patients.add({
        displayCode,
        age: parseInt(formData.age, 10),
        gender: formData.gender,
        occupationNote: formData.occupationNote,
        homeFacilityId: parseInt(formData.homeFacilityId, 10),
        registeredAt: new Date().toISOString(),
        contactNumber: trimmedPhone,
        contactRelation: formData.contactRelation
      });

      const logsToCreate = Object.entries(checkedStages).map(([stage, details]) => ({
        patientId: newPatientId,
        stage: stage,
        occurredAtApprox: details.date,
        evidenceLevel: 'patient_reported',
        notes: details.notes
      }));

      if (logsToCreate.length > 0) {
        await db.stageLogs.bulkAdd(logsToCreate);
      }

      if (showToast) showToast(`Patient ${displayCode} registered successfully.`);
      navigate(`/field/referral/${newPatientId}`);
      
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Error registering patient.');
    }
  };

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', paddingBottom: '2.5rem' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.5rem', color: 'var(--color-ink)', marginBottom: '1.5rem' }}>
        New Patient Registration
      </h1>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Demographics Card */}
        <div className="card">
          <div className="card-header" style={{ marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
            Demographics
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Age *</label>
              <input 
                type="number" 
                className="form-input" 
                value={formData.age}
                onChange={e => setFormData({...formData, age: e.target.value})}
                required
                min="0"
                max="120"
              />
            </div>
            
            <div className="form-group">
              <label className="form-label">Gender</label>
              <select 
                className="form-select"
                value={formData.gender}
                onChange={e => setFormData({...formData, gender: e.target.value})}
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginTop: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Contact number *</label>
              <input 
                type="text" 
                className="form-input" 
                value={formData.contactNumber}
                onChange={e => {
                  setFormData({...formData, contactNumber: e.target.value});
                  setPhoneError('');
                }}
                placeholder="e.g. +91 98765 43210"
                required
              />
              {phoneError && (
                <div style={{ color: 'var(--color-brick)', fontSize: '0.75rem', marginTop: 4, fontWeight: 600 }}>
                  {phoneError}
                </div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Who it reaches</label>
              <select 
                className="form-select"
                value={formData.contactRelation}
                onChange={e => setFormData({...formData, contactRelation: e.target.value})}
              >
                <option value="patient">Patient</option>
                <option value="family">Family</option>
                <option value="asha_contact">ASHA contact</option>
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label className="form-label">Home / Origin Facility *</label>
            <select 
              className="form-select"
              value={formData.homeFacilityId}
              onChange={e => setFormData({...formData, homeFacilityId: e.target.value})}
              required
            >
              <option value="">Select facility...</option>
              {facilities?.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label className="form-label">Occupation (Optional)</label>
            <input 
              type="text" 
              className="form-input" 
              value={formData.occupationNote}
              onChange={e => setFormData({...formData, occupationNote: e.target.value})}
              placeholder="e.g. Daily wage laborer, Agricultural worker"
            />
          </div>
        </div>

        {/* History Reconstruct Card */}
        <div className="card">
          <div style={{ marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
            <div className="card-header" style={{ margin: 0 }}>Patient History Reconstruct</div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', marginTop: 4 }}>
              Check off all steps completed by the patient prior to this referral.
            </p>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {STAGE_KEYS.map((stageKey) => (
              <div 
                key={stageKey} 
                className="checklist-item" 
                style={{ 
                  backgroundColor: checkedStages[stageKey] ? 'var(--color-teal-light)' : 'var(--color-paper-dark)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.75rem'
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 600 }}>
                  <input 
                    type="checkbox" 
                    className="checklist-checkbox"
                    checked={!!checkedStages[stageKey]}
                    onChange={() => handleStageCheck(stageKey)}
                  />
                  <span>{stageLabel(stageKey)}</span>
                </label>
                
                {checkedStages[stageKey] && (
                  <div style={{ marginTop: '0.75rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', paddingLeft: '1.5rem' }}>
                    <div style={{ flex: '1 1 180px' }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Approx. Date</label>
                      <input 
                        type="date" 
                        className="form-input"
                        style={{ padding: '0.375rem', fontSize: '0.875rem' }}
                        value={checkedStages[stageKey].date}
                        onChange={(e) => updateStageDetails(stageKey, 'date', e.target.value)}
                      />
                    </div>
                    <div style={{ flex: '2 1 240px' }}>
                      <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes</label>
                      <input 
                        type="text" 
                        className="form-input"
                        placeholder="Context or notes..."
                        style={{ padding: '0.375rem', fontSize: '0.875rem' }}
                        value={checkedStages[stageKey].notes}
                        onChange={(e) => updateStageDetails(stageKey, 'notes', e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
          <button 
            type="submit" 
            className="btn btn-primary"
            style={{ padding: '0.625rem 2rem' }}
          >
            Register & Continue
          </button>
        </div>
      </form>
    </div>
  );
}

export default NewPatient;
