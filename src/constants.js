// ── Stage definitions ──────────────────────────────────────────────
export const STAGES = [
  { key: 'home',                label: 'Home',               shortLabel: 'HM' },
  { key: 'first_contact',      label: 'First Contact',      shortLabel: 'FC' },
  { key: 'clinical_assessment', label: 'Clinical Assessment', shortLabel: 'CA' },
  { key: 'referral_handoff',   label: 'Referral Hand-off',  shortLabel: 'RH' },
  { key: 'tb_evaluation',      label: 'TB Evaluation',      shortLabel: 'TE' },
  { key: 'result_next_step',   label: 'Result & Next Step', shortLabel: 'RN' },
];

export const STAGE_KEYS = STAGES.map(s => s.key);

export function stageLabel(key) {
  return STAGES.find(s => s.key === key)?.label ?? key;
}

export function stageIndex(key) {
  return STAGE_KEYS.indexOf(key);
}

// ── Referral statuses ──────────────────────────────────────────────
export const REFERRAL_STATUSES = ['pending', 'arrived', 'overdue', 'failed', 'completed'];

// ── Evidence levels ────────────────────────────────────────────────
export const EVIDENCE_LEVELS = [
  { key: 'patient_reported',   label: 'Patient reported' },
  { key: 'document_supported', label: 'Document supported' },
  { key: 'facility_confirmed', label: 'Facility confirmed' },
  { key: 'worker_reviewed',    label: 'Worker reviewed' },
];

// ── Owner roles for repair tickets ────────────────────────────────
export const OWNER_ROLES = [
  { key: 'phc_medical_officer',     label: 'PHC Medical Officer' },
  { key: 'facility_nodal_officer',  label: 'Facility Nodal Officer' },
  { key: 'district_tb_officer',     label: 'District TB Officer' },
  { key: 'programme_coordinator',   label: 'Programme Coordinator' },
];

export function ownerRoleLabel(key) {
  return OWNER_ROLES.find(r => r.key === key)?.label ?? key;
}

// ── Repair ticket statuses ─────────────────────────────────────────
export const TICKET_STATUSES = ['assigned', 'implemented', 'measuring', 'closed'];

// ── Facility types ─────────────────────────────────────────────────
export const FACILITY_TYPES = [
  { key: 'home',                  label: 'Home / Community' },
  { key: 'pharmacy',              label: 'Pharmacy' },
  { key: 'asha',                  label: 'ASHA Worker' },
  { key: 'clinic',                label: 'Clinic' },
  { key: 'phc',                   label: 'Primary Health Centre' },
  { key: 'tb_evaluation_centre',  label: 'TB Evaluation Centre' },
];

export function facilityTypeLabel(key) {
  return FACILITY_TYPES.find(f => f.key === key)?.label ?? key;
}

// ── Failure taxonomy ───────────────────────────────────────────────
export const FAILURE_TAXONOMY = [
  {
    id: 'economic',
    label: 'Economic / livelihood',
    typicalStages: ['home', 'referral_handoff'],
    reasons: [
      'Lost wages / cannot afford time off',
      'Cannot afford repeat visit or travel',
      'Household prioritized other costs',
    ],
  },
  {
    id: 'referral_quality',
    label: 'Referral quality',
    typicalStages: ['clinical_assessment'],
    reasons: [
      'Referral was verbal only, no slip given',
      'Referral slip missing service hours',
      'Referral slip missing landmark or location',
    ],
  },
  {
    id: 'facility_availability',
    label: 'Facility availability',
    typicalStages: ['tb_evaluation'],
    reasons: [
      'Arrived after service hours',
      'Staff absent on arrival',
      'Service not running that day',
    ],
  },
  {
    id: 'navigation',
    label: 'Navigation / logistics',
    typicalStages: ['referral_handoff'],
    reasons: [
      'Did not know the route',
      'No transport available',
      'Distance too far to travel same day',
    ],
  },
  {
    id: 'social_psychological',
    label: 'Social / psychological',
    typicalStages: ['home', 'first_contact'],
    reasons: [
      'Stigma or fear of diagnosis',
      'Low literacy, could not follow instructions',
      'Family or social pressure not to seek care',
    ],
  },
  {
    id: 'provider_behavior',
    label: 'Provider behavior',
    typicalStages: ['first_contact'],
    reasons: [
      'Symptomatic treatment given instead of referral',
      'No referral offered at first contact',
    ],
  },
  {
    id: 'continuity',
    label: 'Continuity / follow-up',
    typicalStages: ['result_next_step'],
    reasons: [
      'Result never communicated to patient',
      'No next step assigned after result',
    ],
  },
];
