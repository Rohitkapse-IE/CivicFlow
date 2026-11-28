import { beforeEach, describe, expect, it } from 'vitest';
import {
  adminUpdateComplaint,
  clearDeviceReceipts,
  demoLogin,
  fetchAllComplaintsAdmin,
  getSavedDeviceReceipts,
  resetDemoDatabase,
  saveDeviceReceipt,
  submitAnonymousComplaint,
  submitAnonymousFeedback,
  trackComplaintSecure,
} from '../services/dataService.js';
import { DEMO_SAMPLE_RECEIPTS } from '../services/demoSeed.js';

describe('DataService Privacy-First Anonymous Civic Workflow (Local Demo Store)', () => {
  beforeEach(() => {
    localStorage.clear();
    resetDemoDatabase();
  });

  it('submits an anonymous complaint with CF tracking ID, 16-char access code, department recommendation, and zero citizen_id', async () => {
    const res = await submitAnonymousComplaint({
      title: 'Open manhole on Ward 5 school road',
      description: 'An uncovered manhole near the primary school poses an immediate hazard.',
      category: 'Drainage',
      location_address: 'Ward 5 School Road',
      ward: 'Ward 5',
      latitude: 28.62,
      longitude: 77.21,
      location_precision: 'approximate',
    });

    expect(res.tracking_id).toMatch(/^CF-\d{4}-[A-Z0-9]{8}$/);
    expect(res.access_code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(res.complaint.citizen_id).toBeUndefined();
    expect(res.complaint.access_token_hash).toBeUndefined();
    expect(res.complaint.is_anonymous).toBe(true);
    expect(res.complaint.priority).toBe('CRITICAL');
    expect(res.complaint.status).toBe('Submitted');
    expect(res.complaint.location_precision).toBe('approximate');
    expect(res.complaint.ai_recommended_department).toBeTruthy();
  });

  it('enforces dual-token verification in trackComplaintSecure and omits all sensitive fields', async () => {
    const sample = DEMO_SAMPLE_RECEIPTS[0];

    const wrongCodeResult = await trackComplaintSecure(sample.tracking_id, 'WRONG-0000-0000-0000');
    expect(wrongCodeResult).toBeNull();

    const validResult = await trackComplaintSecure(sample.tracking_id, sample.access_code);
    expect(validResult).not.toBeNull();
    expect(validResult.tracking_id).toBe(sample.tracking_id);
    expect(validResult.status_history.length).toBeGreaterThan(0);
    expect(validResult.citizen_email).toBeUndefined();
    expect(validResult.citizen_phone).toBeUndefined();
    expect(validResult.citizen_id).toBeUndefined();
    expect(validResult.access_token_hash).toBeUndefined();
  });

  it('never exposes complainant PII to administrators and supports anonymous resolution + dual-token feedback', async () => {
    const created = await submitAnonymousComplaint({
      title: 'Overflowing drain behind bus depot',
      description: 'Stagnant stormwater blocking pedestrian lane.',
      category: 'Drainage',
      location_address: 'Central Bus Depot Lane',
      ward: 'Ward 3',
      latitude: 28.63,
      longitude: 77.21,
      location_precision: 'approximate',
    });

    await expect(
      submitAnonymousFeedback({
        trackingId: created.tracking_id,
        accessCode: created.access_code,
        rating: 4,
        comments: 'Too early',
      })
    ).rejects.toThrow(/after complaint resolution/i);

    const admin = demoLogin('admin@demo.local', 'demo');
    const adminList = await fetchAllComplaintsAdmin();
    const targetRow = adminList.find((c) => c.id === created.complaint.id);
    expect(targetRow).toBeDefined();
    expect(targetRow.reporter_label).toBe('Anonymous Citizen');
    expect(targetRow.citizen_name).toBeUndefined();
    expect(targetRow.citizen_email).toBeUndefined();
    expect(targetRow.citizen_phone).toBeUndefined();
    expect(targetRow.citizen_id).toBeUndefined();
    expect(targetRow.access_token_hash).toBeUndefined();

    const updated = await adminUpdateComplaint(
      created.complaint.id,
      {
        status: 'Resolved',
        priority: 'HIGH',
        notes: 'Drain desilted and grating cleared.',
        resolution_notes: 'Completed desilting operation.',
      },
      admin
    );
    expect(updated.status).toBe('Resolved');
    expect(updated.priority).toBe('HIGH');

    await expect(
      submitAnonymousFeedback({
        trackingId: created.tracking_id,
        accessCode: 'BAD0-CODE-1111-2222',
        rating: 5,
        comments: 'Fake token',
      })
    ).rejects.toThrow(/invalid/i);

    const fb = await submitAnonymousFeedback({
      trackingId: created.tracking_id,
      accessCode: created.access_code,
      rating: 5,
      comments: 'Prompt cleanup!',
    });
    expect(fb.rating).toBe(5);
    expect(fb.citizen_id).toBeNull();
  });

  it('stores and clears optional device-only receipts without server accounts', () => {
    saveDeviceReceipt({
      tracking_id: 'CF-2026-TEST0001',
      access_code: 'AAAA-BBBB-CCCC-DDDD',
      title: 'Test receipt',
      category: 'Road Damage',
    });
    const list = getSavedDeviceReceipts();
    expect(list.length).toBe(1);
    expect(list[0].tracking_id).toBe('CF-2026-TEST0001');

    clearDeviceReceipts();
    expect(getSavedDeviceReceipts()).toEqual([]);
  });
});
