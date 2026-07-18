import React from 'react';

const STATUS_CONFIG = {
  pending:     { className: 'badge-pending',     label: 'Pending' },
  arrived:     { className: 'badge-arrived',     label: 'Arrived' },
  overdue:     { className: 'badge-overdue',     label: 'Overdue' },
  failed:      { className: 'badge-failed',      label: 'Failed' },
  completed:   { className: 'badge-completed',   label: 'Completed' },
  assigned:    { className: 'badge-assigned',    label: 'Assigned' },
  implemented: { className: 'badge-implemented', label: 'Implemented' },
  measuring:   { className: 'badge-measuring',   label: 'Measuring' },
  closed:      { className: 'badge-closed',      label: 'Closed' },
};

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || { className: '', label: status };
  return (
    <span className={`badge ${config.className}`}>
      {config.label}
    </span>
  );
}
