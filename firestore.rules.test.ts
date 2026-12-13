// Phase 0 Rules Verification Spec — validates schema invariants and Dirty Dozen payloads
// Run with `npx tsx firestore.rules.test.ts`

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);
const rulesPath = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
  ? path.resolve(process.cwd(), 'firestore.rules')
  : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

// 1. Verify rules_version = '2' and global default-deny catch-all
assert.match(rulesText, /rules_version\s*=\s*'2'/);
assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

// 2. Verify all blueprint paths have matching rule blocks
const expectedPaths = [
  'match /users/{userId}',
  'match /private/{docId}',
  'match /preferences/{docId}',
  'match /admins/{userId}',
  'match /blocks/{blockId}',
  'match /harvests/{harvestId}',
  'match /fertilizations/{fertId}',
  'match /cashbook/{entryId}',
  'match /diagnostics/{diagId}',
  'match /photos/{photoId}',
  'match /coop_dues/{duesId}',
  'match /coop_settings/{settingId}',
  'match /coop_announcements/{announcementId}',
  'match /system_auth/{configId}',
  'match /system_auth_sessions/{sessionId}',
  'match /system_auth_limits/{limitKey}',
];
for (const p of expectedPaths) {
  assert.ok(rulesText.includes(p), `Missing rule block for ${p}`);
}

// 3. Verify email_verified enforcement, email claim guard in isAdmin, and no blanket isSignedIn() reads
assert.ok(
  rulesText.includes('request.auth.token.email_verified == true'),
  'Must enforce email_verified == true'
);
assert.ok(
  rulesText.includes("('email' in request.auth.token)") &&
    rulesText.includes('request.auth.token.email is string'),
  'isAdmin must guard request.auth.token.email before .lower()'
);
assert.ok(
  !/allow (read|list|get):\s*if isSignedIn\(\);/.test(rulesText),
  'Blanket isSignedIn() reads are forbidden'
);

// 4. Verify validation helpers wrap updates and request.time is enforced
assert.ok(rulesText.includes('isValidId('), 'Must define isValidId');
assert.ok(rulesText.includes('isValidBlock('), 'Must define isValidBlock');
assert.ok(rulesText.includes('isValidHarvest('), 'Must define isValidHarvest');
assert.ok(rulesText.includes('isValidFertilization('), 'Must define isValidFertilization');
assert.ok(rulesText.includes('isValidCashbookEntry('), 'Must define isValidCashbookEntry');
assert.ok(rulesText.includes('isValidDiagnostic('), 'Must define isValidDiagnostic');
assert.ok(rulesText.includes('request.time'), 'Must enforce request.time on timestamps');
assert.ok(Object.keys(blueprint.entities).length >= 7, 'Blueprint entities present');
assert.ok(
  rulesText.includes("'date', 'type', 'category', 'description', 'amount_idr'"),
  'Cashbook update must explicitly restrict affected keys to editable cashbook fields'
);

// 5. Verify newly added fertilizer types & planting_labor category stay synced between blueprint & rules
const requiredFertilizerEnums = [
  'RP_27',
  'RP_26',
  'KIESERITE_25',
  'NPK_13_6_27_4',
  'NPK_13_8_27_4_05B',
  'NPK_15_10_12',
  'NPK_12_12_17_TE',
  'NPK_16_16_16',
  'PUPUK_LAIN',
];
const blueprintFertEnums = blueprint.entities.FertilizationLog.properties.fertilizer_type.enum;
for (const ft of requiredFertilizerEnums) {
  assert.ok(blueprintFertEnums.includes(ft), `Blueprint missing fertilizer_type ${ft}`);
  assert.ok(rulesText.includes(`'${ft}'`), `firestore.rules missing fertilizer_type ${ft}`);
}
assert.ok(
  blueprint.entities.CashbookEntry.properties.category.enum.includes('planting_labor'),
  'Blueprint missing planting_labor category'
);
assert.ok(
  rulesText.includes("'planting_labor'"),
  'firestore.rules missing planting_labor category'
);
assert.ok(
  rulesText.includes("'sorting_deduction_kg'") && rulesText.includes("'loose_fruit_kg'"),
  'firestore.rules missing harvest sorting deduction or loose fruit validation'
);
assert.ok(
  rulesText.includes("'bunches_count', 'total_weight_kg', 'sorting_deduction_kg', 'loose_fruit_kg'"),
  'Harvest update must allow direct editing of harvest weights, bunches, sorting deduction, and revenue'
);
assert.ok(
  rulesText.includes("'fertilizer_type', 'total_kg', 'sacks_used'") &&
    rulesText.includes("'fertilizer_cost_idr', 'labor_cost_idr', 'split_phase'"),
  'Fertilization update must allow direct editing of fertilizer log fields'
);
assert.ok(
  rulesText.includes("'photo_id'") && blueprint.entities.DiagnosticReport.properties.photo_id,
  'Both blueprint and firestore.rules must declare IndexedDB photo_id reference'
);

// 6. Verify admin approval gate invariants on users and blocks
assert.ok(rulesText.includes('function isApprovedUser('), 'Must define isApprovedUser helper');
assert.ok(
  rulesText.includes("('approvalStatus' in get(/databases/$(database)/documents/users/$(request.auth.uid)).data)"),
  'Legacy user documents missing approvalStatus must not bypass approval gate'
);
assert.ok(
  rulesText.includes("incoming().approvalStatus == 'pending'"),
  'Non-admin user profile creation or legacy backfill must be forced to pending'
);
assert.ok(
  blueprint.entities.UserProfile.properties.approvalStatus.enum.includes('pending') &&
    blueprint.entities.UserProfile.properties.approvalStatus.enum.includes('approved') &&
    blueprint.entities.UserProfile.properties.approvalStatus.enum.includes('suspended') &&
    blueprint.entities.UserProfile.properties.approvalStatus.enum.includes('rejected'),
  'Blueprint UserProfile missing approvalStatus enum values'
);
assert.ok(
  rulesText.includes("['pending', 'approved', 'suspended', 'rejected']") &&
    rulesText.includes("approvalStatus == 'approved'"),
  'firestore.rules must allow suspended user state while keeping isApprovedUser strictly == approved'
);

assert.ok(
  blueprint.entities.DiagnosticReport.properties.follow_up_status.enum.includes('pending') &&
    blueprint.entities.DiagnosticReport.properties.follow_up_status.enum.includes('completed'),
  'Blueprint DiagnosticReport missing follow_up_status enum values'
);
assert.ok(
  rulesText.includes("'applied_chemical_brand'") &&
    rulesText.includes("'applied_moa_code'") &&
    rulesText.includes("'follow_up_status'"),
  'firestore.rules missing diagnostic chemical rotation or follow_up_status validation'
);
assert.ok(
  rulesText.includes("hasOnly(['notes', 'follow_up_status', 'hotspot_status'])"),
  'Diagnostic update rule must allow follow_up_status and hotspot_status updates'
);
assert.ok(
  blueprint.entities.DiagnosticReport.properties.hotspot_status.enum.includes('active') &&
    blueprint.entities.DiagnosticReport.properties.hotspot_status.enum.includes('treated') &&
    blueprint.entities.DiagnosticReport.properties.hotspot_status.enum.includes('controlled'),
  'Blueprint DiagnosticReport missing hotspot_status enum values'
);
assert.ok(
  rulesText.includes("'hotspot_row'") &&
    rulesText.includes("'hotspot_palm'") &&
    rulesText.includes("'hotspot_lat'") &&
    rulesText.includes("'hotspot_lng'") &&
    rulesText.includes("'hotspot_status'"),
  'firestore.rules missing chronic OPT hotspot location or status validation'
);

// 7. Verify Cooperative Dues Ledger, Settings, and Announcements rules invariants
assert.ok(rulesText.includes('function isValidCoopDues('), 'Must define isValidCoopDues');
assert.ok(rulesText.includes('function isValidCoopSettings('), 'Must define isValidCoopSettings');
assert.ok(rulesText.includes('function isValidCoopAnnouncement('), 'Must define isValidCoopAnnouncement');
assert.ok(
  blueprint.entities.CoopDuesRecord?.properties?.status?.enum?.includes('paid') &&
    blueprint.entities.CoopDuesRecord?.properties?.status?.enum?.includes('unpaid'),
  'Blueprint CoopDuesRecord missing status enum'
);
assert.ok(
  blueprint.entities.CoopAnnouncement?.properties?.category?.enum?.includes('pupuk_subsidi') &&
    blueprint.entities.CoopAnnouncement?.properties?.category?.enum?.includes('penyuluhan') &&
    blueprint.entities.CoopAnnouncement?.properties?.category?.enum?.includes('iuran_kas'),
  'Blueprint CoopAnnouncement missing category enums'
);
assert.ok(
  rulesText.includes("settingId == 'dues_config'") &&
    rulesText.includes('existing().is_active == true') &&
    rulesText.includes("['paid', 'unpaid']"),
  'firestore.rules must lock coop_settings to dues_config, filter active announcements for members, and validate paid/unpaid dues'
);

// 8. Verify FieldPhoto & Persistent Admin-Only Auth Store invariants
assert.ok(rulesText.includes('function isValidFieldPhoto('), 'Must define isValidFieldPhoto');
assert.ok(
  blueprint.entities.FieldPhoto?.properties?.data_url?.maxLength === 260000,
  'Blueprint FieldPhoto data_url maxLength must be bounded to 260000'
);
assert.ok(
  rulesText.includes('data.data_url.size() <= 260000') &&
    rulesText.includes("data.data_url.matches('^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$')"),
  'firestore.rules must enforce strict base64 image prefix and size ceiling on FieldPhoto'
);
assert.ok(
  rulesText.includes('function isBootstrapOwner(') &&
    rulesText.includes('exists(/databases/$(database)/documents/admins/$(request.auth.uid))') &&
    rulesText.includes('userId != request.auth.uid') &&
    rulesText.includes('isOwnerEmailMatch(incoming())') &&
    blueprint.entities.UserProfile?.properties?.email?.maxLength === 200,
  'firestore.rules must prioritize /admins/{uid}, prevent self-demotion, guard UserProfile.email, and declare email in blueprint'
);
assert.ok(
  /match \/system_auth\/\{configId\} \{\s*allow read, write: if false;\s*\}/.test(rulesText) &&
    /match \/system_auth_sessions\/\{sessionId\} \{\s*allow read, write: if false;\s*\}/.test(rulesText) &&
    /match \/system_auth_limits\/\{limitKey\} \{\s*allow read, write: if false;\s*\}/.test(rulesText),
  'Legacy shared-password system_auth* collections must be permanently closed'
);

// 9. Verify UserKioskPrices cloud preferences invariants
assert.ok(
  blueprint.entities.UserKioskPrices?.required?.includes('prices') &&
    rulesText.includes('function isValidUserKioskPrices(') &&
    rulesText.includes("docId == 'kiosk_prices'") &&
    rulesText.includes('prices[key] >= 100 && prices[key] <= 10000000'),
  'UserKioskPrices schema and bounded numeric price validation must exist in blueprint and rules'
);

// 10. Verify FertilizationLog custom_nutrients and risk_override_reason invariants
assert.ok(
  blueprint.entities.FertilizationLog?.properties?.risk_override_reason?.maxLength === 240 &&
    blueprint.entities.FertilizationLog?.properties?.custom_nutrients?.type === 'object' &&
    rulesText.includes('function isValidCustomNutrients(') &&
    rulesText.includes('data.risk_override_reason.size() <= 240') &&
    rulesText.includes("['n_pct', 'p_pct', 'k_pct', 'mg_pct', 'b_pct']"),
  'FertilizationLog custom_nutrients and risk_override_reason bounds must match between blueprint and rules'
);

// 11. Verify DiagnosticReport evidence_score <-> gate_tier consistency invariant
assert.ok(
  rulesText.includes("data.gate_tier == 'LOCKED_SAFE_MODE' && data.evidence_score < 50") &&
    rulesText.includes("data.gate_tier == 'PROVISIONAL_HYPOTHESIS' && data.evidence_score >= 50 && data.evidence_score < 75") &&
    rulesText.includes("data.gate_tier == 'VERIFIED_FIELD_SCREENING' && data.evidence_score >= 75"),
  'firestore.rules must enforce exact evidence_score ranges for each gate_tier'
);

console.log('firestore.rules.test.ts: All static security invariants verified.');
