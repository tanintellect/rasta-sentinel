import Dexie from 'dexie';

export const db = new Dexie('RastaSentinel');

db.version(1).stores({
  facilities:               '++id, type, name',
  patients:                 '++id, displayCode, registeredAt, homeFacilityId',
  referralEvents:           '++id, patientId, destinationFacilityId, status, createdAt, expectedArrivalBy',
  stageLogs:                '++id, patientId, stage, occurredAtApprox, evidenceLevel',
  pathwayFailureSignatures: '++id, referralEventId, patientId, failureFromStage, failureToStage, primaryReasonId, createdAt',
  repairTickets:            '++id, status, ownerRole, deadline, createdAt',
});

db.version(2).stores({
  contactAttempts:          '++id, referralEventId, patientId, method, attemptedAt',
});

export default db;
