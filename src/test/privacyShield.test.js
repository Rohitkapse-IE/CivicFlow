import { describe, expect, it } from 'vitest';
import {
  approximateCoordinates,
  detectPII,
  generateAccessCode,
  hashAccessCode,
  redactPII,
  stripImageMetadata,
} from '../utils/privacyShield.js';

describe('Privacy Shield Utilities', () => {
  it('detects phone numbers, emails, ID numbers, URLs, and self-identifying names', () => {
    const sample =
      'My name is Rahul Sharma, contact 9876543210 or rahul.sharma@example.com. ID 1234 5678 9012, see https://example.com/photo';
    const result = detectPII(sample);

    expect(result.hasPII).toBe(true);
    const types = result.findings.map((f) => f.type);
    expect(types).toContain('phone');
    expect(types).toContain('email');
    expect(types).toContain('aadhaar');
    expect(types).toContain('url');
    expect(types).toContain('self_id');
  });

  it('returns hasPII false for clean civic complaint descriptions', () => {
    const clean =
      'Broken streetlight pole near Sector 4 market entrance has been dark for four nights.';
    const result = detectPII(clean);
    expect(result.hasPII).toBe(false);
    expect(result.findings).toEqual([]);
  });

  it('redacts detected PII transparently while preserving civic context', () => {
    const dirty =
      'Deep pothole outside Ward 9 gate. My phone is 9876543210 and email citizen@mail.org.';
    const cleaned = redactPII(dirty);

    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('citizen@mail.org');
    expect(cleaned).toContain('[REDACTED PHONE]');
    expect(cleaned).toContain('[REDACTED EMAIL]');
    expect(cleaned).toContain('Deep pothole outside Ward 9 gate');
  });

  it('approximates GPS coordinates onto a coarse privacy grid (~400m)', () => {
    const exactLat = 28.631589;
    const exactLng = 77.216782;
    const approx = approximateCoordinates(exactLat, exactLng, 400);

    expect(approx).not.toBeNull();
    expect(typeof approx.lat).toBe('number');
    expect(typeof approx.lng).toBe('number');
    expect(Math.abs(approx.lat - exactLat)).toBeLessThan(0.01);
    expect(Math.abs(approx.lng - exactLng)).toBeLessThan(0.01);
  });

  it('generates formatted 16-char access codes and deterministic SHA-256 hex hashes', async () => {
    const code = generateAccessCode();
    expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const hashA = await hashAccessCode(code);
    const hashB = await hashAccessCode(code.toLowerCase());
    expect(hashA).toMatch(/^[a-f0-9]{64}$/);
    expect(hashA).toBe(hashB);
  });

  it('handles stripImageMetadata gracefully when canvas is unavailable in test DOM', async () => {
    const fakeFile = new File(['dummy'], 'evidence.jpg', { type: 'image/jpeg' });
    const res = await stripImageMetadata(fakeFile);
    expect(res).toHaveProperty('file');
    expect(res).toHaveProperty('stripped');
    expect(typeof res.details).toBe('string');
  });
});
