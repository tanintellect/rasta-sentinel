import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '../db';
import { Link } from 'react-router-dom';

function SearchPatients() {
  const [searchInput, setSearchInput] = useState('');
  
  const patients = useLiveQuery(async () => {
    return await db.patients.toArray();
  }, []);

  const handleSearch = (e) => {
    setSearchInput(e.target.value);
  };

  if (!patients) return <div className="card text-center" style={{ margin: '2rem' }}>Loading...</div>;

  let filtered = [];
  if (searchInput.trim().length > 0) {
    const term = searchInput.trim().toLowerCase();
    filtered = patients.filter(p => 
      (p.displayCode && p.displayCode.toLowerCase().includes(term)) ||
      (p.occupationNote && p.occupationNote.toLowerCase().includes(term))
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', paddingBottom: '2.5rem' }}>
      <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.5rem', color: 'var(--color-ink)', marginBottom: '1.5rem' }}>
        Find Patient
      </h1>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="form-group">
          <label className="form-label" style={{ fontWeight: 600 }}>Search by Patient ID / Code</label>
          <input 
            type="text"
            className="form-input mono"
            style={{ fontSize: '1.25rem' }}
            placeholder="e.g. P-0012"
            value={searchInput}
            onChange={handleSearch}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {searchInput.trim().length > 0 ? (
          filtered.length === 0 ? (
            <div className="card text-center" style={{ padding: '2rem', color: 'var(--color-ink-muted)' }}>
              No registered patients found matching "{searchInput}".
            </div>
          ) : (
            filtered.map(p => (
              <div key={p.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: '1.125rem', color: 'var(--color-teal)' }}>
                    {p.displayCode}
                  </div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', marginTop: 4 }}>
                    Age: {p.age} • Gender: {p.gender} {p.occupationNote ? `• ${p.occupationNote}` : ''}
                  </div>
                  {p.contactNumber && (
                    <div style={{ fontSize: '0.8125rem', color: 'var(--color-ink-muted)', marginTop: 2 }}>
                      📞 {p.contactNumber} ({p.contactRelation})
                    </div>
                  )}
                </div>
                <div>
                  <Link
                    to={`/field/referral/${p.id}`}
                    className="btn btn-primary btn-sm"
                  >
                    Issue Referral
                  </Link>
                </div>
              </div>
            ))
          )
        ) : (
          <div className="card text-center" style={{ padding: '3rem 1.5rem', color: 'var(--color-ink-muted)' }}>
            <p style={{ margin: 0 }}>Enter a patient ID code above to lookup their record.</p>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.8125rem' }}>You can then view details or issue a new referral slip directly.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default SearchPatients;
