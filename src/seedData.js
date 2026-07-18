import db from './db';

// ── Helpers ────────────────────────────────────────────────────────
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(17, 0, 0, 0);
  return d.toISOString();
}

function randomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── Facilities ─────────────────────────────────────────────────────
const FACILITIES = [
  { name: 'Rampur Village',         type: 'home',                 serviceHours: null,                  landmark: null },
  { name: 'Khandwa Village',        type: 'home',                 serviceHours: null,                  landmark: null },
  { name: 'Janata Medical Store',   type: 'pharmacy',             serviceHours: '8 AM – 9 PM daily',  landmark: 'Near Rampur bus stand' },
  { name: 'ASHA Sunita Devi',       type: 'asha',                 serviceHours: '7 AM – 1 PM',        landmark: 'Ward 4, Rampur' },
  { name: 'ASHA Priya Kumari',      type: 'asha',                 serviceHours: '8 AM – 2 PM',        landmark: 'Ward 2, Khandwa' },
  { name: 'Dr. Sharma Clinic',      type: 'clinic',               serviceHours: '10 AM – 5 PM, Mon–Sat', landmark: 'Main Road, Rampur' },
  { name: 'Rampur PHC',             type: 'phc',                  serviceHours: '9 AM – 4 PM, Mon–Fri',  landmark: 'Block HQ, opposite SBI branch' },
  { name: 'Khandwa PHC',            type: 'phc',                  serviceHours: '9 AM – 3 PM, Mon–Sat',  landmark: 'Near Khandwa Market' },
  { name: 'District TB Centre',     type: 'tb_evaluation_centre', serviceHours: '9 AM – 2 PM, Mon–Fri',  landmark: 'District Hospital campus, Gate 3' },
  { name: 'Block TB Unit, Barwani', type: 'tb_evaluation_centre', serviceHours: '10 AM – 3 PM, Mon–Fri', landmark: 'CHC Barwani, 1st floor' },
];

// ── Patients ───────────────────────────────────────────────────────
const PATIENT_TEMPLATES = [
  { age: 42, gender: 'M', occupationNote: 'Daily wage labourer' },
  { age: 35, gender: 'F', occupationNote: 'Agricultural worker' },
  { age: 58, gender: 'M', occupationNote: 'Retired, small landholding' },
  { age: 27, gender: 'F', occupationNote: '' },
  { age: 63, gender: 'M', occupationNote: 'Shopkeeper' },
  { age: 45, gender: 'F', occupationNote: 'Domestic worker' },
  { age: 31, gender: 'M', occupationNote: 'Auto-rickshaw driver' },
  { age: 50, gender: 'F', occupationNote: 'Anganwadi helper' },
  { age: 38, gender: 'M', occupationNote: 'Mason' },
  { age: 29, gender: 'F', occupationNote: 'Tailoring work from home' },
  { age: 55, gender: 'M', occupationNote: 'Farm labourer' },
  { age: 22, gender: 'F', occupationNote: 'Student' },
  { age: 67, gender: 'M', occupationNote: 'Retired' },
  { age: 41, gender: 'F', occupationNote: 'Vegetable vendor' },
  { age: 33, gender: 'M', occupationNote: 'Construction worker' },
  { age: 48, gender: 'F', occupationNote: '' },
  { age: 60, gender: 'M', occupationNote: 'Watchman' },
  { age: 36, gender: 'F', occupationNote: 'Household duties' },
  { age: 25, gender: 'M', occupationNote: 'Delivery rider' },
  { age: 44, gender: 'F', occupationNote: 'Agricultural worker' },
  { age: 52, gender: 'M', occupationNote: 'Carpenter' },
  { age: 30, gender: 'F', occupationNote: '' },
  { age: 47, gender: 'M', occupationNote: 'Electrician' },
  { age: 39, gender: 'F', occupationNote: 'ASHA volunteer' },
  { age: 56, gender: 'M', occupationNote: 'Tea stall owner' },
  { age: 28, gender: 'F', occupationNote: 'Nursing aide' },
  { age: 61, gender: 'M', occupationNote: 'Retired railway' },
  { age: 34, gender: 'F', occupationNote: 'Self-employed stitching' },
  { age: 43, gender: 'M', occupationNote: 'Plumber' },
  { age: 37, gender: 'F', occupationNote: '' },
];

let seedPromise = null;

export async function seedDatabase() {
  if (seedPromise) return seedPromise;
  
  seedPromise = (async () => {
    // Check if already seeded
    const existingCount = await db.facilities.count();
    if (existingCount > 0) return false;

  // 1. Facilities
  const facilityIds = await db.facilities.bulkAdd(FACILITIES, { allKeys: true });

  // Index helpers
  const phcId     = facilityIds[6]; // Rampur PHC
  const phcId2    = facilityIds[7]; // Khandwa PHC
  const tbCentreId = facilityIds[8]; // District TB Centre
  const tbCentre2Id = facilityIds[9]; // Block TB Unit
  const homeIds   = [facilityIds[0], facilityIds[1]];
  const clinicId  = facilityIds[5];
  const ashaIds   = [facilityIds[3], facilityIds[4]];

  // 2. Patients
  const patients = PATIENT_TEMPLATES.map((p, i) => {
    const contactNumber = `+91 98765 000${String(i + 1).padStart(2, '0')}`;
    const contactRelation = pick(['patient', 'family', 'asha_contact']);
    return {
      ...p,
      displayCode: `P-${String(i + 1).padStart(4, '0')}`,
      registeredAt: daysAgo(Math.floor(Math.random() * 55) + 5),
      homeFacilityId: pick(homeIds),
      contactNumber,
      contactRelation,
    };
  });
  const patientIds = await db.patients.bulkAdd(patients, { allKeys: true });

  // 3. Stage logs — give every patient at least first_contact
  const stageLogs = [];
  for (let i = 0; i < patientIds.length; i++) {
    const pid = patientIds[i];
    const regDay = 60 - i * 2;
    stageLogs.push({
      patientId: pid,
      stage: 'home',
      occurredAtApprox: daysAgo(regDay),
      evidenceLevel: 'patient_reported',
      notes: '',
    });
    stageLogs.push({
      patientId: pid,
      stage: 'first_contact',
      occurredAtApprox: daysAgo(regDay - 1),
      evidenceLevel: 'patient_reported',
      notes: '',
    });
    // Most get clinical assessment
    if (i < 25) {
      stageLogs.push({
        patientId: pid,
        stage: 'clinical_assessment',
        occurredAtApprox: daysAgo(regDay - 2),
        evidenceLevel: 'patient_reported',
        notes: '',
      });
    }
    // Some get referral handoff
    if (i < 20) {
      stageLogs.push({
        patientId: pid,
        stage: 'referral_handoff',
        occurredAtApprox: daysAgo(regDay - 3),
        evidenceLevel: i < 10 ? 'document_supported' : 'patient_reported',
        notes: '',
      });
    }
    // A few completed the whole pathway
    if (i < 8) {
      stageLogs.push({
        patientId: pid,
        stage: 'tb_evaluation',
        occurredAtApprox: daysAgo(regDay - 5),
        evidenceLevel: 'facility_confirmed',
        notes: '',
      });
    }
    if (i < 4) {
      stageLogs.push({
        patientId: pid,
        stage: 'result_next_step',
        occurredAtApprox: daysAgo(regDay - 7),
        evidenceLevel: 'facility_confirmed',
        notes: '',
      });
    }
  }
  await db.stageLogs.bulkAdd(stageLogs);

  // 4. Referral events — mix of statuses
  const referralEvents = [];

  // Completed referrals (patients 0-3)
  for (let i = 0; i < 4; i++) {
    const createdDay = 55 - i * 5;
    referralEvents.push({
      patientId: patientIds[i],
      originFacilityId: phcId,
      destinationFacilityId: tbCentreId,
      createdAt: daysAgo(createdDay),
      expectedArrivalBy: daysAgo(createdDay - 3),
      receiptCode: randomCode(),
      serviceHoursNote: '9 AM – 2 PM, Mon–Fri',
      landmarkNote: 'District Hospital campus, Gate 3',
      status: 'completed',
      arrivalConfirmedAt: daysAgo(createdDay - 2),
      serviceReceivedAt: daysAgo(createdDay - 2),
    });
  }

  // Arrived but not yet completed (patients 4-7)
  for (let i = 4; i < 8; i++) {
    const createdDay = 30 - (i - 4) * 3;
    referralEvents.push({
      patientId: patientIds[i],
      originFacilityId: phcId,
      destinationFacilityId: tbCentreId,
      createdAt: daysAgo(createdDay),
      expectedArrivalBy: daysAgo(createdDay - 3),
      receiptCode: randomCode(),
      serviceHoursNote: '9 AM – 2 PM, Mon–Fri',
      landmarkNote: 'District Hospital campus, Gate 3',
      status: 'arrived',
      arrivalConfirmedAt: daysAgo(createdDay - 1),
      serviceReceivedAt: null,
    });
  }

  // ★ CLUSTER: Failed at PHC → TB evaluation (patients 8-12)
  // These 5 all failed with "arrived after service hours"
  for (let i = 8; i < 13; i++) {
    const createdDay = 25 - (i - 8) * 3;
    referralEvents.push({
      patientId: patientIds[i],
      originFacilityId: phcId,
      destinationFacilityId: tbCentreId,
      createdAt: daysAgo(createdDay),
      expectedArrivalBy: daysAgo(createdDay - 3),
      receiptCode: randomCode(),
      serviceHoursNote: '9 AM – 2 PM, Mon–Fri',
      landmarkNote: 'District Hospital campus, Gate 3',
      status: 'failed',
      arrivalConfirmedAt: null,
      serviceReceivedAt: null,
    });
  }

  // Overdue referrals (patients 13-18)
  for (let i = 13; i < 19; i++) {
    const createdDay = (i - 13) * 2 + 4;
    referralEvents.push({
      patientId: patientIds[i],
      originFacilityId: i < 16 ? phcId : phcId2,
      destinationFacilityId: i < 16 ? tbCentreId : tbCentre2Id,
      createdAt: daysAgo(createdDay),
      expectedArrivalBy: daysAgo(createdDay - 3),
      receiptCode: randomCode(),
      serviceHoursNote: i < 16 ? '9 AM – 2 PM, Mon–Fri' : '10 AM – 3 PM, Mon–Fri',
      landmarkNote: i < 16 ? 'District Hospital campus, Gate 3' : 'CHC Barwani, 1st floor',
      status: 'pending', // will show as overdue when computed
      arrivalConfirmedAt: null,
      serviceReceivedAt: null,
    });
  }

  // Pending within window (patients 19-24)
  for (let i = 19; i < 25; i++) {
    referralEvents.push({
      patientId: patientIds[i],
      originFacilityId: pick([phcId, phcId2]),
      destinationFacilityId: pick([tbCentreId, tbCentre2Id]),
      createdAt: daysAgo(1),
      expectedArrivalBy: daysFromNow((i - 19) + 1),
      receiptCode: randomCode(),
      serviceHoursNote: '9 AM – 2 PM, Mon–Fri',
      landmarkNote: 'District Hospital campus, Gate 3',
      status: 'pending',
      arrivalConfirmedAt: null,
      serviceReceivedAt: null,
    });
  }

  // Scattered failures with different reasons (patients 25-29)
  for (let i = 25; i < 30; i++) {
    const createdDay = 35 - (i - 25) * 4;
    referralEvents.push({
      patientId: patientIds[i],
      originFacilityId: pick([clinicId, phcId, ...ashaIds]),
      destinationFacilityId: pick([tbCentreId, phcId]),
      createdAt: daysAgo(createdDay),
      expectedArrivalBy: daysAgo(createdDay - 3),
      receiptCode: randomCode(),
      serviceHoursNote: '9 AM – 4 PM, Mon–Fri',
      landmarkNote: 'Block HQ, opposite SBI branch',
      status: 'failed',
      arrivalConfirmedAt: null,
      serviceReceivedAt: null,
    });
  }

  const referralIds = await db.referralEvents.bulkAdd(referralEvents, { allKeys: true });

  // 5. Failure signatures
  const signatures = [];

  // ★ 5 clustered failures: PHC → TB evaluation, facility_availability
  for (let i = 0; i < 5; i++) {
    signatures.push({
      referralEventId: referralIds[i + 4 + 4], // indices 8-12 from referralEvents
      patientId: patientIds[i + 8],
      failureFromStage: 'referral_handoff',
      failureToStage: 'tb_evaluation',
      primaryReasonId: 'facility_availability',
      primaryReasonDetail: 'Arrived after service hours',
      secondaryReasonId: null,
      secondaryReasonDetail: null,
      arrivalConfirmed: false,
      evidenceLevel: 'patient_reported',
      createdAt: daysAgo(20 - i * 3),
    });
  }

  // Scattered failures across other categories
  const scatteredReasons = [
    { from: 'home', to: 'first_contact', cat: 'economic', reason: 'Lost wages / cannot afford time off' },
    { from: 'first_contact', to: 'clinical_assessment', cat: 'provider_behavior', reason: 'Symptomatic treatment given instead of referral' },
    { from: 'clinical_assessment', to: 'referral_handoff', cat: 'referral_quality', reason: 'Referral was verbal only, no slip given' },
    { from: 'referral_handoff', to: 'tb_evaluation', cat: 'navigation', reason: 'No transport available' },
    { from: 'home', to: 'first_contact', cat: 'social_psychological', reason: 'Stigma or fear of diagnosis' },
  ];
  for (let i = 0; i < 5; i++) {
    const r = scatteredReasons[i];
    signatures.push({
      referralEventId: referralIds[referralIds.length - 5 + i], // last 5 referrals
      patientId: patientIds[25 + i],
      failureFromStage: r.from,
      failureToStage: r.to,
      primaryReasonId: r.cat,
      primaryReasonDetail: r.reason,
      secondaryReasonId: null,
      secondaryReasonDetail: null,
      arrivalConfirmed: false,
      evidenceLevel: 'patient_reported',
      createdAt: daysAgo(30 - i * 4),
    });
  }

  await db.pathwayFailureSignatures.bulkAdd(signatures);

  // 6. Repair tickets
  const repairTickets = [
    {
      title: 'Extend TB Centre service hours to match referral patterns',
      relatedSignatureIds: [1, 2, 3, 4, 5],
      ownerRole: 'facility_nodal_officer',
      ownerName: 'Dr. Rajesh Verma',
      action: 'Coordinate with District TB Centre to extend service hours from 9 AM–2 PM to 9 AM–4 PM and add Saturday availability',
      deadline: daysAgo(5),
      outcomeMetric: 'First-attempt referral completion rate for PHC → TB Centre',
      status: 'closed',
      baselineValue: 58,
      afterValue: 82,
      createdAt: daysAgo(30),
      updatedAt: daysAgo(3),
    },
    {
      title: 'Ensure referral slips include service hours and landmark',
      relatedSignatureIds: [8],
      ownerRole: 'phc_medical_officer',
      ownerName: 'Dr. Anita Patel',
      action: 'Distribute updated referral slip template with mandatory service hours and landmark fields to all PHC staff',
      deadline: daysFromNow(7),
      outcomeMetric: '% of referral slips with complete information',
      status: 'assigned',
      baselineValue: 40,
      afterValue: null,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(10),
    },
    {
      title: 'ASHA worker follow-up protocol for first-contact no-shows',
      relatedSignatureIds: [6, 10],
      ownerRole: 'programme_coordinator',
      ownerName: 'Sunita Mishra',
      action: 'Establish 48-hour follow-up protocol: ASHA visits patient if no first-contact within 2 days of registration',
      deadline: daysFromNow(14),
      outcomeMetric: 'Home → First Contact transition rate',
      status: 'implemented',
      baselineValue: 72,
      afterValue: null,
      createdAt: daysAgo(15),
      updatedAt: daysAgo(5),
    },
    {
      title: 'Transport support scheme for remote villages',
      relatedSignatureIds: [9],
      ownerRole: 'district_tb_officer',
      ownerName: 'Dr. Mohan Singh',
      action: 'Activate district transport reimbursement for patients traveling >20 km to TB evaluation',
      deadline: daysFromNow(21),
      outcomeMetric: 'Navigation-related failure rate',
      status: 'measuring',
      baselineValue: 25,
      afterValue: null,
      createdAt: daysAgo(20),
      updatedAt: daysAgo(2),
    },
  ];

  await db.repairTickets.bulkAdd(repairTickets);

    return true;
  })();
  
  return seedPromise;
}

export async function resetAndReseed() {
  seedPromise = null;
  await Promise.all([
    db.facilities.clear(),
    db.patients.clear(),
    db.referralEvents.clear(),
    db.stageLogs.clear(),
    db.pathwayFailureSignatures.clear(),
    db.repairTickets.clear(),
    db.contactAttempts.clear(),
  ]);
  return seedDatabase();
}
