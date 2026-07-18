import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { ownerRoleLabel } from '../constants';
import StatusBadge from '../components/StatusBadge';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';

const COLUMNS = [
  { id: 'assigned',    title: 'Assigned' },
  { id: 'implemented', title: 'Implemented' },
  { id: 'measuring',   title: 'Measuring' },
  { id: 'closed',      title: 'Closed' },
];

const NEXT_STATUS = {
  assigned: 'implemented',
  implemented: 'measuring',
  measuring: 'closed',
};

const RepairTicketBoard = () => {
  const tickets = useLiveQuery(() => db.repairTickets.toArray(), []);
  const [selectedTicket, setSelectedTicket] = useState(null);

  if (!tickets) {
    return <div className="kanban-board" style={{ minHeight: 300 }} />;
  }

  const handleStatusChange = async (id, newStatus) => {
    await db.repairTickets.update(id, { status: newStatus, updatedAt: new Date().toISOString() });
    if (selectedTicket && selectedTicket.id === id) {
      setSelectedTicket({ ...selectedTicket, status: newStatus });
    }
  };

  const renderModal = () => {
    if (!selectedTicket) return null;
    const now = new Date();
    const isPastDeadline = new Date(selectedTicket.deadline) < now && selectedTicket.status !== 'closed';

    const chartData = [
      { name: 'Baseline', value: selectedTicket.baselineValue || 0 },
      { name: 'After',    value: selectedTicket.afterValue || 0 },
    ];

    const nextStatus = NEXT_STATUS[selectedTicket.status];

    return (
      <div className="modal-overlay" onClick={() => setSelectedTicket(null)}>
        <div className="modal-content" onClick={e => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.25rem', marginBottom: 8 }}>
                {selectedTicket.title}
              </h3>
              <StatusBadge status={selectedTicket.status} />
            </div>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => setSelectedTicket(null)}
              style={{ flexShrink: 0 }}
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <div className="form-label">Owner</div>
              <div style={{ fontWeight: 500 }}>{selectedTicket.ownerName}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)' }}>
                {ownerRoleLabel(selectedTicket.ownerRole)}
              </div>
            </div>
            <div>
              <div className="form-label">Deadline</div>
              <div className="mono" style={{ color: isPastDeadline ? 'var(--color-brick)' : 'var(--color-ink)', fontWeight: isPastDeadline ? 700 : 400 }}>
                {new Date(selectedTicket.deadline).toLocaleDateString()}
                {isPastDeadline && ' — past due'}
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <div className="form-label">Action plan</div>
            <div className="card" style={{ fontSize: '0.9375rem' }}>
              {selectedTicket.action}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <div className="form-label">{selectedTicket.outcomeMetric}</div>
              <div style={{ height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" tick={{ fill: 'var(--color-ink-muted)', fontSize: 12 }} />
                    <YAxis tick={{ fill: 'var(--color-ink-muted)', fontSize: 12 }} />
                    <Tooltip contentStyle={{ background: 'white', border: '1px solid var(--color-border)', borderRadius: 8 }} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      <Cell fill="var(--color-ink-faint)" />
                      <Cell fill="var(--color-teal)" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <div className="form-label">Update status</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {nextStatus && (
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={() => handleStatusChange(selectedTicket.id, nextStatus)}
                    style={{ width: '100%' }}
                  >
                    Move to {COLUMNS.find(c => c.id === nextStatus)?.title}
                  </button>
                )}
                {COLUMNS.map(col => (
                  <button
                    key={col.id}
                    className={`btn btn-sm ${selectedTicket.status === col.id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleStatusChange(selectedTicket.id, col.id)}
                    disabled={selectedTicket.status === col.id}
                    style={{ width: '100%' }}
                  >
                    {col.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="section-header">Repair Tickets</div>
      <div className="kanban-board">
        {COLUMNS.map(col => {
          const colTickets = tickets.filter(t => t.status === col.id);
          return (
            <div key={col.id} className="kanban-column">
              <div className="kanban-column-header">
                <span>{col.title}</span>
                <span className="kanban-count">{colTickets.length}</span>
              </div>
              {colTickets.map(ticket => {
                const isPastDeadline = new Date(ticket.deadline) < new Date() && ticket.status !== 'closed';
                return (
                  <div
                    key={ticket.id}
                    className="kanban-card"
                    onClick={() => setSelectedTicket(ticket)}
                  >
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: '0.8125rem', marginBottom: 8 }}>
                      {ticket.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', marginBottom: 6 }}>
                      <StatusBadge status={ticket.status} />
                      {ticket.relatedSignatureIds?.length > 0 && (
                        <span style={{ fontSize: '0.6875rem', color: 'var(--color-ink-muted)' }}>
                          🔗 {ticket.relatedSignatureIds.length}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginTop: 8 }}>
                      <span style={{ color: 'var(--color-ink-muted)' }}>{ticket.ownerName}</span>
                      <span
                        className="mono"
                        style={{ color: isPastDeadline ? 'var(--color-brick)' : 'var(--color-ink-muted)', fontWeight: isPastDeadline ? 700 : 400 }}
                      >
                        {new Date(ticket.deadline).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                );
              })}
              {colTickets.length === 0 && (
                <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem', fontSize: '0.8125rem', color: 'var(--color-ink-faint)', fontStyle: 'italic' }}>
                  No tickets
                </div>
              )}
            </div>
          );
        })}
      </div>
      {renderModal()}
    </div>
  );
};

export default RepairTicketBoard;
