import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';

const KPIHeader = () => {
  const referrals = useLiveQuery(() => db.referralEvents.toArray(), []);
  const signatures = useLiveQuery(() => db.pathwayFailureSignatures.toArray(), []);
  const tickets = useLiveQuery(() => db.repairTickets.toArray(), []);

  const stats = useMemo(() => {
    if (!referrals || !signatures || !tickets) return null;

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const getCompletionRate = (refs) => {
      if (refs.length === 0) return 0;
      const completed = refs.filter(r => r.status === 'completed' || r.status === 'arrived');
      return (completed.length / refs.length) * 100;
    };

    const recentRefs = referrals.filter(r => new Date(r.createdAt) >= thirtyDaysAgo);
    const priorRefs = referrals.filter(r => new Date(r.createdAt) >= sixtyDaysAgo && new Date(r.createdAt) < thirtyDaysAgo);
    
    const completionRate = getCompletionRate(referrals);
    const recentRate = getCompletionRate(recentRefs);
    const priorRate = getCompletionRate(priorRefs);
    const completionTrend = recentRate - priorRate;

    // Median referral-to-arrival time
    const arrivedRefs = referrals.filter(r => (r.status === 'completed' || r.status === 'arrived') && r.arrivalConfirmedAt);
    let medianTime = 0;
    if (arrivedRefs.length > 0) {
      const times = arrivedRefs
        .map(r => (new Date(r.arrivalConfirmedAt) - new Date(r.createdAt)) / (1000 * 60 * 60 * 24))
        .sort((a, b) => a - b);
      const mid = Math.floor(times.length / 2);
      medianTime = times.length % 2 !== 0 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
    }

    // Documented failure rate
    const overdueRefs = referrals.filter(r => {
      if (r.status === 'failed') return true;
      if (!r.arrivalConfirmedAt && r.status !== 'completed' && r.status !== 'arrived') {
        return new Date(r.expectedArrivalBy) < now;
      }
      return false;
    });
    let documentedRate = 0;
    if (overdueRefs.length > 0) {
      const documented = overdueRefs.filter(r => signatures.some(s => s.referralEventId === r.id));
      documentedRate = (documented.length / overdueRefs.length) * 100;
    }

    // Tickets
    const openTickets = tickets.filter(t => t.status !== 'closed');
    const pastDeadline = openTickets.filter(t => new Date(t.deadline) < now);

    return { completionRate, completionTrend, medianTime, documentedRate, openTickets: openTickets.length, pastDeadline: pastDeadline.length };
  }, [referrals, signatures, tickets]);

  if (!stats) {
    return (
      <div className="dashboard-grid">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="kpi-card" style={{ minHeight: 120 }}>
            <div style={{ height: 16, width: '60%', background: 'var(--color-paper-dark)', borderRadius: 4, marginBottom: 12 }} />
            <div style={{ height: 32, width: '40%', background: 'var(--color-paper-dark)', borderRadius: 4 }} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="dashboard-grid">
      <div className="kpi-card">
        <div className="kpi-label">Completion Rate</div>
        <div className="kpi-value">{stats.completionRate.toFixed(0)}%</div>
        <div className={`kpi-trend ${stats.completionTrend >= 0 ? 'up' : 'down'}`}>
          {stats.completionTrend >= 0 ? '▲' : '▼'} {Math.abs(stats.completionTrend).toFixed(1)}% vs prior 30d
        </div>
      </div>
      <div className="kpi-card">
        <div className="kpi-label">Median Arrival Time</div>
        <div className="kpi-value">{stats.medianTime.toFixed(1)} <span style={{ fontSize: '1rem', fontWeight: 400 }}>days</span></div>
      </div>
      <div className="kpi-card">
        <div className="kpi-label">Documented Failures</div>
        <div className="kpi-value">{stats.documentedRate.toFixed(0)}%</div>
        <div className="kpi-trend" style={{ color: 'var(--color-ink-muted)' }}>Target: 100%</div>
      </div>
      <div className="kpi-card">
        <div className="kpi-label">Open Repair Tickets</div>
        <div className="kpi-value" style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
          {stats.openTickets}
          {stats.pastDeadline > 0 && (
            <span className="badge badge-failed" style={{ fontSize: '0.75rem' }}>
              {stats.pastDeadline} past due
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default KPIHeader;
