import React from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import OverdueQueue from './OverdueQueue';
import NewPatient from './NewPatient';
import CreateReferral from './CreateReferral';
import ConfirmArrival from './ConfirmArrival';
import FailureInterview from './FailureInterview';
import SearchPatients from './SearchPatients';

function FieldEntry({ showToast }) {
  return (
    <div style={{ minHeight: '100vh' }}>
      {/* Sub-navigation bar */}
      <nav className="field-nav">
        <NavLink
          to="/field"
          end
          className={({ isActive }) => `btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`}
        >
          Follow-up Queue
        </NavLink>
        <NavLink
          to="/field/search"
          className={({ isActive }) => `btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`}
        >
          🔍 Find Patient
        </NavLink>
        <NavLink
          to="/field/new-patient"
          className={({ isActive }) => `btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`}
        >
          + New Patient
        </NavLink>
        <NavLink
          to="/field/confirm"
          className={({ isActive }) => `btn btn-sm ${isActive ? 'btn-primary' : 'btn-secondary'}`}
        >
          Confirm Arrival
        </NavLink>
      </nav>

      {/* Main content area */}
      <div className="field-layout">
        <Routes>
          <Route path="/" element={<OverdueQueue showToast={showToast} />} />
          <Route path="/search" element={<SearchPatients showToast={showToast} />} />
          <Route path="/new-patient" element={<NewPatient showToast={showToast} />} />
          <Route path="/referral/:patientId" element={<CreateReferral showToast={showToast} />} />
          <Route path="/confirm" element={<ConfirmArrival showToast={showToast} />} />
          <Route path="/failure/:referralId" element={<FailureInterview showToast={showToast} />} />
        </Routes>
      </div>
    </div>
  );
}

export default FieldEntry;
