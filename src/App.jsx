import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { seedDatabase, resetAndReseed } from './seedData';
import FieldEntry from './field/FieldEntry';
import Dashboard from './dashboard/Dashboard';
import db from './db';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [seeded, setSeeded] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const isField = location.pathname.startsWith('/field');
  const isDashboard = location.pathname.startsWith('/dashboard');

  useEffect(() => {
    const runMigration = async () => {
      try {
        const patients = await db.patients.toArray();
        const updates = [];
        for (const p of patients) {
          if (!p.contactNumber) {
            const random10 = Math.floor(1000000000 + Math.random() * 9000000000).toString();
            const contactNumber = `+91 ${random10}`;
            const contactRelation = 'patient';
            updates.push(db.patients.update(p.id, { contactNumber, contactRelation }));
          }
        }
        if (updates.length > 0) {
          await Promise.all(updates);
          console.log(`Backfilled ${updates.length} patient records with contact numbers.`);
        }
      } catch (e) {
        console.error("Migration error:", e);
      }
    };

    runMigration()
      .then(() => seedDatabase())
      .then((didSeed) => {
        setSeeded(true);
        if (didSeed) {
          showToast('Demo data loaded');
        }
      })
      .catch((err) => {
        console.error("DB Init error:", err);
        setSeeded(true);
      });
  }, []);

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  }

  async function handleReseed() {
    await resetAndReseed();
    showToast('Database reset with fresh demo data');
    window.location.reload();
  }

  return (
    <>
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 3h10v2H3V3zm0 4h8v2H3V7zm0 4h6v2H3v-2z" fill="currentColor"/>
            </svg>
          </div>
          RASTA Sentinel
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="mode-switcher">
            <button
              className={`mode-btn ${isField ? 'active' : ''}`}
              onClick={() => navigate('/field')}
            >
              <span>⚡</span> <span className="mode-btn-text">Field Entry</span>
            </button>
            <button
              className={`mode-btn ${isDashboard ? 'active' : ''}`}
              onClick={() => navigate('/dashboard')}
            >
              <span>📊</span> <span className="mode-btn-text">Dashboard</span>
            </button>
          </div>
          <button
            className="btn btn-sm"
            style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)', border: 'none', fontSize: '0.6875rem', display: 'flex', alignItems: 'center', gap: '2px' }}
            onClick={handleReseed}
            title="Reset database with fresh demo data"
          >
            <span>↻</span> <span className="reset-btn-text">Reset</span>
          </button>
        </div>
      </header>

      {seeded && (
        <Routes>
          <Route path="/field/*" element={<FieldEntry showToast={showToast} />} />
          <Route path="/dashboard/*" element={<Dashboard />} />
          <Route path="*" element={<Navigate to="/field" replace />} />
        </Routes>
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  );
}
