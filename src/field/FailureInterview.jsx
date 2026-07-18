import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { STAGE_KEYS, stageLabel, FAILURE_TAXONOMY, EVIDENCE_LEVELS } from '../constants';
import PathwayStrip from '../components/PathwayStrip';

function FailureInterview({ showToast }) {
  const { referralId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const referral = useLiveQuery(() => db.referralEvents.get(parseInt(referralId, 10)), [referralId]);
  const patient = useLiveQuery(() => referral ? db.patients.get(referral.patientId) : null, [referral]);
  const stageLogs = useLiveQuery(() => referral ? db.stageLogs.where('patientId').equals(referral.patientId).toArray() : [], [referral]);

  const [failureFromStage, setFailureFromStage] = useState('');
  const [failureToStage, setFailureToStage] = useState('');
  
  // Track selected category + reason string in form format: "categoryId|reasonString"
  const [selectedPrimary, setSelectedPrimary] = useState('');
  const [primaryCustomText, setPrimaryCustomText] = useState('');
  
  const [selectedSecondary, setSelectedSecondary] = useState('');
  const [secondaryCustomText, setSecondaryCustomText] = useState('');
  
  const [evidenceLevel, setEvidenceLevel] = useState('patient_reported');
  const [showAllReasons, setShowAllReasons] = useState(false);

  const prefilledCategoryId = location.state?.prefilledCategoryId;

  // Initialize failure boundary based on last confirmed stage
  useEffect(() => {
    if (stageLogs && stageLogs.length > 0 && !failureFromStage) {
      const completedStageKeys = stageLogs.map(l => l.stage);
      let lastStageIdx = -1;
      let lastStage = '';
      
      completedStageKeys.forEach(stage => {
        const idx = STAGE_KEYS.indexOf(stage);
        if (idx > lastStageIdx) {
          lastStageIdx = idx;
          lastStage = stage;
        }
      });

      if (lastStageIdx >= 0 && lastStageIdx < STAGE_KEYS.length - 1) {
        setFailureFromStage(lastStage);
        setFailureToStage(STAGE_KEYS[lastStageIdx + 1]);
      } else if (lastStageIdx === -1) {
        setFailureFromStage('none');
        setFailureToStage(STAGE_KEYS[0]);
      }
    } else if (stageLogs && stageLogs.length === 0 && !failureFromStage) {
      setFailureFromStage('none');
      setFailureToStage(STAGE_KEYS[0]);
    }
  }, [stageLogs, failureFromStage]);

  // Pre-fill primary reason if redirected from Call notes
  useEffect(() => {
    if (prefilledCategoryId) {
      setShowAllReasons(true);
      const category = FAILURE_TAXONOMY.find(c => c.id === prefilledCategoryId);
      if (category && category.reasons.length > 0) {
        setSelectedPrimary(`${prefilledCategoryId}|${category.reasons[0]}`);
      }
    }
  }, [prefilledCategoryId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPrimary || !failureFromStage || !failureToStage) {
      if (showToast) showToast('Please complete required fields.');
      return;
    }

    const [priCatId, priReasonText] = selectedPrimary.split('|');
    const primaryDetail = priReasonText + (primaryCustomText.trim() ? ` — ${primaryCustomText.trim()}` : '');

    let secCatId = null;
    let secondaryDetail = '';
    if (selectedSecondary) {
      const [secId, secReasonText] = selectedSecondary.split('|');
      secCatId = secId;
      secondaryDetail = secReasonText + (secondaryCustomText.trim() ? ` — ${secondaryCustomText.trim()}` : '');
    }

    try {
      await db.pathwayFailureSignatures.add({
        referralEventId: referral.id,
        patientId: referral.patientId,
        failureFromStage: failureFromStage === 'none' ? null : failureFromStage,
        failureToStage: failureToStage,
        primaryReasonId: priCatId,
        primaryReasonDetail: primaryDetail,
        secondaryReasonId: secCatId,
        secondaryReasonDetail: secondaryDetail || null,
        arrivalConfirmed: !!referral.arrivalConfirmedAt,
        evidenceLevel: evidenceLevel,
        createdAt: new Date().toISOString()
      });

      await db.referralEvents.update(referral.id, {
        status: 'failed'
      });

      if (showToast) showToast('Failure logged successfully.');
      navigate('/field');
      
    } catch (err) {
      console.error(err);
      if (showToast) showToast('Error logging failure.');
    }
  };

  if (!referral || !patient) return <div className="card text-center" style={{ margin: '2rem' }}>Loading...</div>;

  const completedStages = stageLogs ? stageLogs.map(log => log.stage) : [];

  // Filter taxonomy categories based on the selected failure boundary (failureToStage)
  const availableReasons = FAILURE_TAXONOMY.filter(category => {
    if (showAllReasons) return true;
    return category.typicalStages.includes(failureToStage);
  });

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', paddingBottom: '2.5rem' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.5rem', color: 'var(--color-ink)', marginBottom: 4 }}>
          Log why this referral did not complete
        </h1>
        <p style={{ color: 'var(--color-ink-muted)', fontSize: '0.875rem' }}>
          Patient: <span className="mono" style={{ fontWeight: 600 }}>{patient.displayCode}</span>
        </p>
      </div>

      <div style={{ marginBottom: '1.5rem' }}>
        <PathwayStrip completedStages={completedStages} activeStage={null} failedAtStage={failureToStage} />
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Step 1: Boundary */}
        <div className="card">
          <div className="card-header" style={{ marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
            1. Where did the pathway break?
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="form-label">Last successful step</label>
              <select 
                className="form-select"
                value={failureFromStage}
                onChange={e => {
                  setFailureFromStage(e.target.value);
                  setSelectedPrimary(''); // Reset reason when stage changes
                }}
              >
                <option value="none">None (Started failing immediately)</option>
                {STAGE_KEYS.map(key => (
                  <option key={key} value={key}>{stageLabel(key)}</option>
                ))}
              </select>
            </div>
            
            <div style={{ color: 'var(--color-ink-faint)', marginTop: '1rem', display: 'flex', alignItems: 'center' }}>
              ➔
            </div>
            
            <div style={{ flex: 1, minWidth: 200 }}>
              <label className="form-label" style={{ color: 'var(--color-brick)' }}>Failed to reach</label>
              <select 
                className="form-select"
                value={failureToStage}
                onChange={e => {
                  setFailureToStage(e.target.value);
                  setSelectedPrimary(''); // Reset reason when stage changes
                }}
                required
                style={{ borderColor: 'var(--color-brick)' }}
              >
                <option value="">Select failure point...</option>
                {STAGE_KEYS.map(key => (
                  <option key={key} value={key}>{stageLabel(key)}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Step 2: Primary Reason */}
        <div className="card">
          <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
            <span className="card-header" style={{ margin: 0 }}>2. Primary Reason</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.8125rem', color: 'var(--color-ink-muted)', cursor: 'pointer' }}>
              <input 
                type="checkbox"
                checked={showAllReasons}
                onChange={e => {
                  setShowAllReasons(e.target.checked);
                  setSelectedPrimary('');
                }}
              />
              Show all reasons
            </label>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <select 
                className="form-select"
                value={selectedPrimary}
                onChange={e => setSelectedPrimary(e.target.value)}
                required
                size="6"
                style={{ minHeight: 140 }}
              >
                <option value="" disabled>Select the main reason...</option>
                {availableReasons.map(category => (
                  <optgroup key={category.id} label={category.label}>
                    {category.reasons.map(reason => (
                      <option key={reason} value={`${category.id}|${reason}`}>
                        {reason}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">More details (Optional)</label>
              <textarea 
                className="form-textarea"
                rows="2"
                placeholder="Specific context, patient comments, etc."
                value={primaryCustomText}
                onChange={e => setPrimaryCustomText(e.target.value)}
              ></textarea>
            </div>
          </div>
        </div>

        {/* Step 3 & 4: Secondary Reason & Evidence */}
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div className="card" style={{ flex: '1 1 300px' }}>
            <div className="card-header" style={{ marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
              3. Secondary Reason (Optional)
            </div>
            <select 
              className="form-select"
              value={selectedSecondary}
              onChange={e => setSelectedSecondary(e.target.value)}
              style={{ marginBottom: '0.75rem' }}
            >
              <option value="">None</option>
              {FAILURE_TAXONOMY.map(category => (
                <optgroup key={category.id} label={category.label}>
                  {category.reasons.map(reason => (
                    <option key={reason} value={`${category.id}|${reason}`}>
                      {reason}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {selectedSecondary && (
              <textarea 
                className="form-textarea"
                rows="2"
                placeholder="Secondary details..."
                value={secondaryCustomText}
                onChange={e => setSecondaryCustomText(e.target.value)}
              ></textarea>
            )}
          </div>

          <div className="card" style={{ flex: '1 1 300px' }}>
            <div className="card-header" style={{ marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>
              4. Source of Truth
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {EVIDENCE_LEVELS.map(({ key, label }) => (
                <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', cursor: 'pointer', color: 'var(--color-ink)' }}>
                  <input 
                    type="radio" 
                    name="evidenceLevel"
                    value={key}
                    checked={evidenceLevel === key}
                    onChange={e => setEvidenceLevel(e.target.value)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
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
            style={{ backgroundColor: 'var(--color-brick)', borderColor: 'var(--color-brick)' }}
          >
            Log Failure & End
          </button>
        </div>
      </form>
    </div>
  );
}

export default FailureInterview;
