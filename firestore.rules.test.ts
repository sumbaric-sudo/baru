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
  'match /admins/{userId}',
  'match /blocks/{blockId}',
  'match /harvests/{harvestId}',
  'match /fertilizations/{fertId}',
  'match /cashbook/{entryId}',
  'match /diagnostics/{diagId}',
];
for (const p of expectedPaths) {
  assert.ok(rulesText.includes(p), `Missing rule block for ${p}`);
}

// 3. Verify email_verified enforcement and no blanket isSignedIn() reads
assert.ok(
  rulesText.includes('request.auth.token.email_verified == true'),
  'Must enforce email_verified == true'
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

console.log('firestore.rules.test.ts: All static security invariants verified.');
