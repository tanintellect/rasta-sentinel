import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { STAGES, stageLabel, FAILURE_TAXONOMY } from '../constants';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';

const BAR_COLORS = ['#1B4B66', '#C97A2B', '#3F7D4F', '#A8402F', '#4A5D54', '#8B5418', '#064E46'];

const PathwayConduitExplorer = () => {
  const signatures = useLiveQuery(() => db.pathwayFailureSignatures.toArray(), []);
  const patients = useLiveQuery(() => db.patients.toArray(), []);
  const [selectedJoint, setSelectedJoint] = useState(null);

  // Build joint data: count signatures per stage-to-stage transition
  const jointData = useMemo(() => {
    if (!signatures) return {};
    const data = {};
    for (let i = 0; i < STAGES.length - 1; i++) {
      const fromKey = STAGES[i].key;
      const toKey = STAGES[i + 1].key;
      const jointKey = `${fromKey}→${toKey}`;
      const jointSigs = signatures.filter(s => s.failureFromStage === fromKey && s.failureToStage === toKey);
      data[jointKey] = {
        fromKey,
        toKey,
        count: jointSigs.length,
        signatures: jointSigs,
      };
    }
    return data;
  }, [signatures]);

  const patientMap = useMemo(() => {
    if (!patients) return {};
    return Object.fromEntries(patients.map(p => [p.id, p]));
  }, [patients]);

  const handleJointClick = (key) => {
    setSelectedJoint(prev => prev === key ? null : key);
  };

  const renderDetailPanel = () => {
    if (!selectedJoint || !jointData[selectedJoint]) return null;
    const { count, signatures: sigs, fromKey, toKey } = jointData[selectedJoint];

    if (count === 0) {
      return (
        <div className="card fade-in" style={{ marginTop: '1.5rem', textAlign: 'center', color: 'var(--color-ink-muted)' }}>
          No failure signatures recorded between {stageLabel(fromKey)} and {stageLabel(toKey)}.
        </div>
      );
    }

    // Build breakdown by taxonomy category
    const taxonomyCounts = {};
    sigs.forEach(s => {
      const cat = FAILURE_TAXONOMY.find(c => c.id === s.primaryReasonId);
      const label = cat ? cat.label : s.primaryReasonId;
      taxonomyCounts[label] = (taxonomyCounts[label] || 0) + 1;
    });

    const chartData = Object.entries(taxonomyCounts).map(([name, count]) => ({ name, count }));

    return (
      <div className="fade-in" style={{ marginTop: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <div className="card">
          <div className="card-header">Failure reasons: {stageLabel(fromKey)} → {stageLabel(toKey)}</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" width={120} tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(11, 110, 100, 0.06)' }}
                  contentStyle={{ background: 'white', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 13 }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card" style={{ maxHeight: 280, overflowY: 'auto' }}>
          <div className="card-header">Signatures ({count})</div>
          {sigs.map(sig => {
            const patient = patientMap[sig.patientId];
            return (
              <div key={sig.id} style={{ padding: '0.625rem 0', borderBottom: '1px solid var(--color-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span className="mono" style={{ fontWeight: 600, color: 'var(--color-teal)' }}>
                    {patient?.displayCode || `#${sig.patientId}`}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)' }}>
                    {new Date(sig.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink)' }}>{sig.primaryReasonDetail}</div>
                <div style={{ marginTop: 4 }}>
                  <span className="badge badge-pending" style={{ fontSize: '0.625rem' }}>{sig.evidenceLevel?.replace(/_/g, ' ')}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (!signatures) return null;

  return (
    <div className="conduit-explorer" style={{ marginTop: '1.5rem' }}>
      <div className="card-header" style={{ fontSize: '1.125rem', marginBottom: '1rem' }}>
        Pathway Conduit — Failure Pattern Explorer
      </div>

      <div className="conduit-scroll-container">
        <div className="conduit-pipeline">
          {STAGES.map((stage, idx) => {
            const nextStage = idx < STAGES.length - 1 ? STAGES[idx + 1] : null;
            const jointKey = nextStage ? `${stage.key}→${nextStage.key}` : null;
            const joint = jointKey ? jointData[jointKey] : null;

            return (
              <React.Fragment key={stage.key}>
                {/* Stage node */}
                <div className="conduit-stage">
                  <div className="conduit-stage-node" title={stage.label}>
                    {stage.shortLabel}
                  </div>
                  <div className="conduit-stage-label">{stage.label}</div>
                </div>

                {/* Joint between stages */}
                {joint && (
                  <div
                    className={`conduit-joint ${
                      joint.count === 0 ? '' :
                      joint.count < 3 ? 'conduit-joint-active' :
                      'conduit-joint-hot'
                    } ${selectedJoint === jointKey ? 'ring-2 ring-teal/30' : ''}`}
                    onClick={() => handleJointClick(jointKey)}
                    style={{ cursor: 'pointer' }}
                    title={`${joint.count} failure${joint.count !== 1 ? 's' : ''} at this transition`}
                  >
                    {joint.count > 0 && (
                      <div className="conduit-joint-count">
                        {joint.count} leak{joint.count !== 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {renderDetailPanel()}
    </div>
  );
};

export default PathwayConduitExplorer;
