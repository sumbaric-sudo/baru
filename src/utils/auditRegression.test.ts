import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  buildFirestoreDiagnosticPayload,
  buildFirestoreFertilizationPayload,
  buildFirestoreFieldPhotoPayload,
  buildFirestoreHarvestPayload,
} from '../firebase/blueprintValidation';
import { createApiApp } from '../../server';

function startTestServer(): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  return new Promise((resolve) => {
    const app = createApiApp();
    const srv = http.createServer(app);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise<void>((res, rej) => {
            srv.close((err) => (err ? rej(err) : res()));
          }),
      });
    });
  });
}

test('blueprintValidation converts whitespace-only optional fields to null', () => {
  const harvestPayload = buildFirestoreHarvestPayload(
    {
      id: 'h-ws-1',
      block_id: 'blk-1',
      date: '2026-05-01',
      bunches_count: 25,
      total_weight_kg: 350,
      price_per_kg_idr: 2500,
      bjr: 14,
      rotation_days: 10,
      gross_revenue_idr: 875000,
      notes: '   \t  ',
    },
    'owner-uid-123'
  );
  assert.equal(harvestPayload.notes, null);

  const fertPayload = buildFirestoreFertilizationPayload(
    {
      id: 'f-ws-1',
      block_id: 'blk-1',
      date: '2026-05-02',
      fertilizer_type: 'UREA',
      total_kg: 100,
      sacks_used: 2,
      fertilizer_cost_idr: 300000,
      labor_cost_idr: 50000,
      split_phase: 'Aplikasi I',
      risk_override_confirmed: false,
      notes: '   ',
    },
    'owner-uid-123'
  );
  assert.equal(fertPayload.notes, null);

  const diagPayload = buildFirestoreDiagnosticPayload(
    {
      id: 'd-ws-1',
      block_id: 'blk-1',
      date: '2026-05-03',
      zone: 'lower_old_fronds',
      symptom: 'k_deficiency_orange_spots',
      spread_pattern: 'clustered',
      has_gps_photo: false,
      photo_coords: '  ',
      has_fertilizer_history_12m: true,
      differential_checks_verified: ['check_1'],
      evidence_score: 80,
      gate_tier: 'VERIFIED_FIELD_SCREENING',
      recheck_date: '2026-05-17',
      notes: '   ',
      condition_code: '  ',
      condition_title: '  ',
      applied_chemical_brand: '  ',
      applied_moa_code: '  ',
      applied_tank_summary: '  ',
    },
    'owner-uid-123'
  );
  assert.equal(diagPayload.photo_coords, null);
  assert.equal(diagPayload.notes, null);
  assert.equal(diagPayload.condition_code, null);
  assert.equal(diagPayload.condition_title, null);
  assert.equal(diagPayload.applied_chemical_brand, null);
  assert.equal(diagPayload.applied_moa_code, null);
  assert.equal(diagPayload.applied_tank_summary, null);
});

test('server API retires /api/researcher-auth/*, sets security headers, validates /api/weather coordinates, and enforces per-IP rate limits', async () => {
  const srv = await startTestServer();

  try {
    const retiredRes = await fetch(`${srv.baseUrl}/api/researcher-auth/status`);
    assert.equal(retiredRes.status, 404);
    assert.equal(retiredRes.headers.get('x-content-type-options'), 'nosniff');

    // Coordinate bounds validation returns HTTP 400
    const badWeatherRes = await fetch(`${srv.baseUrl}/api/weather?lat=999&lng=100`);
    assert.equal(badWeatherRes.status, 400);

    // Exhaust per-IP weather window (60 requests allowed per 60s window; 1 already sent)
    let throttledStatus = 0;
    for (let i = 0; i < 65; i++) {
      const r = await fetch(`${srv.baseUrl}/api/weather?lat=999&lng=100`);
      if (r.status === 429) {
        throttledStatus = r.status;
        break;
      }
    }
    assert.equal(throttledStatus, 429);
  } finally {
    await srv.close();
  }
});

test('buildFirestoreFieldPhotoPayload accepts valid compressed JPEG and rejects oversized or invalid URLs', () => {
  const valid = buildFirestoreFieldPhotoPayload(
    {
      id: 'photo-123',
      dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/',
      mimeType: 'image/jpeg',
      sizeBytes: 1024,
      originalName: 'gejala-ganoderma.jpg',
      createdAt: '2026-12-10T08:00:00.000Z',
    },
    'blk-1',
    'owner-uid-123'
  );
  assert.equal(valid.id, 'photo-123');
  assert.equal(valid.block_id, 'blk-1');
  assert.equal(valid.ownerUid, 'owner-uid-123');
  assert.equal(valid.created_at, '2026-12-10');

  assert.throws(() =>
    buildFirestoreFieldPhotoPayload(
      {
        id: 'photo-bad-url',
        dataUrl: 'data:text/html;base64,PHNjcmlwdD4=',
        mimeType: 'image/jpeg',
        sizeBytes: 100,
        originalName: 'bad.jpg',
        createdAt: '2026-12-10T08:00:00.000Z',
      },
      'blk-1',
      'owner-uid-123'
    )
  );

  assert.throws(() =>
    buildFirestoreFieldPhotoPayload(
      {
        id: 'photo-huge',
        dataUrl: `data:image/jpeg;base64,${'A'.repeat(270000)}`,
        mimeType: 'image/jpeg',
        sizeBytes: 200000,
        originalName: 'huge.jpg',
        createdAt: '2026-12-10T08:00:00.000Z',
      },
      'blk-1',
      'owner-uid-123'
    )
  );
});

