import { describe, expect, it } from 'vitest';
import {
  analyzeComplaintRuleBased,
  CATEGORY_TO_DEPARTMENT,
  computeTextSimilarity,
  findPotentialDuplicatesLocal,
  haversineDistanceMeters,
  scrubTextForAI,
} from '../utils/aiEngine.js';

describe('AI Complaint Analysis (Rule-Based Fallback)', () => {
  it('classifies road damage, HIGH severity, and recommended department for deep potholes', () => {
    const res = analyzeComplaintRuleBased({
      title: 'Deep pothole near main market road',
      description: 'Large pothole causing traffic jam and dangerous swerving.',
      category: 'Other',
    });
    expect(res.predicted_category).toBe('Road Damage');
    expect(res.severity).toBe('HIGH');
    expect(res.recommended_department).toBe(CATEGORY_TO_DEPARTMENT['Road Damage']);
    expect(res.confidence).toBeNull();
    expect(res.analysis_method).toBe('rule_based_fallback');
  });

  it('scrubs PII before running rule-based analysis', () => {
    const scrubbed = scrubTextForAI('Call 9876543210 or email citizen@example.com about burst pipe.');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('citizen@example.com');
    expect(scrubbed).toContain('[REDACTED PHONE]');
    expect(scrubbed).toContain('[REDACTED EMAIL]');
  });

  it('classifies sparking exposed wire near school as CRITICAL Streetlight hazard', () => {
    const res = analyzeComplaintRuleBased({
      title: 'Sparking streetlight wire outside school',
      description: 'Live wire hanging from street light pole near school gate.',
      category: 'Streetlight',
    });
    expect(res.predicted_category).toBe('Streetlight');
    expect(res.severity).toBe('CRITICAL');
  });

  it('classifies water leakage and drainage accurately', () => {
    const water = analyzeComplaintRuleBased({
      title: 'Burst water pipe on Sector 7 road',
      description: 'Clean drinking water pipeline leaking heavily since morning.',
    });
    expect(water.predicted_category).toBe('Water Leakage');

    const drain = analyzeComplaintRuleBased({
      title: 'Clogged storm drain overflowing',
      description: 'Drainage line blocked and causing stagnant waterlogging.',
    });
    expect(drain.predicted_category).toBe('Drainage');
  });
});

describe('Duplicate Detection & Geospatial Matching', () => {
  it('computes Haversine distance accurately within expected range', () => {
    const dist = haversineDistanceMeters(28.6315, 77.2167, 28.6318, 77.217);
    expect(dist).toBeGreaterThan(20);
    expect(dist).toBeLessThan(80);
  });

  it('flags similar nearby unresolved complaints as potential duplicates', () => {
    const target = {
      id: 'new-1',
      title: 'Large pothole near Central Market Gate 2 bus stand',
      description: 'Deep pothole outside Central Market bus stop causing hazard for bikes.',
      category: 'Road Damage',
      status: 'Submitted',
      latitude: 28.6316,
      longitude: 77.2168,
    };
    const existing = [
      {
        id: 'old-1',
        tracking_id: 'SLA-2026-RD4821',
        title: 'Deep pothole near Central Market bus stop',
        description: 'Large pothole outside Central Market Gate 2 bus stop hazard for two-wheelers.',
        category: 'Road Damage',
        status: 'In Progress',
        latitude: 28.6315,
        longitude: 77.2167,
      },
    ];

    const matches = findPotentialDuplicatesLocal(target, existing);
    expect(matches.length).toBe(1);
    expect(matches[0].complaint_id).toBe('old-1');
    expect(matches[0].similarity_score).toBeGreaterThanOrEqual(0.45);
  });

  it('does NOT merge unrelated complaints merely because they are geographically close', () => {
    const target = {
      id: 'new-2',
      title: 'Broken park bench and damaged railing',
      description: 'Wooden bench near park fountain needs carpentry repair.',
      category: 'Other',
      status: 'Submitted',
      latitude: 28.6315,
      longitude: 77.2167,
    };
    const existing = [
      {
        id: 'old-2',
        tracking_id: 'SLA-2026-OT001',
        title: 'Stray dog menace near hospital gate',
        description: 'Pack of aggressive dogs barking outside emergency ward.',
        category: 'Other',
        status: 'Submitted',
        latitude: 28.6315,
        longitude: 77.2167,
      },
    ];

    expect(computeTextSimilarity(target.title, existing[0].title)).toBeLessThan(0.2);
    const matches = findPotentialDuplicatesLocal(target, existing);
    expect(matches.length).toBe(0);
  });

  it('excludes already Resolved complaints from duplicate matching', () => {
    const target = {
      id: 'new-3',
      title: 'Deep pothole near Central Market bus stop',
      description: 'Large pothole outside Central Market Gate 2.',
      category: 'Road Damage',
      status: 'Submitted',
      latitude: 28.6315,
      longitude: 77.2167,
    };
    const existing = [
      {
        id: 'old-3',
        tracking_id: 'SLA-2026-RD9999',
        title: 'Deep pothole near Central Market bus stop',
        description: 'Large pothole outside Central Market Gate 2.',
        category: 'Road Damage',
        status: 'Resolved',
        latitude: 28.6315,
        longitude: 77.2167,
      },
    ];
    expect(findPotentialDuplicatesLocal(target, existing)).toEqual([]);
  });
});
