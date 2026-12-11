import { describe, expect, it } from 'vitest';
import { api } from '../api';
import { farmReducer } from './farmReducer';
import { makeAudit } from '../utils/records';

const seedState = api.createInitialState();

describe('farmReducer', () => {
  it('adds egg collections and records a local audit event', () => {
    const batch = {
      id: 'EG-TEST-01',
      grade: 'Large' as const,
      count: 12,
      qualityPercent: 94,
      status: 'Needs review' as const,
      collectedAt: 'Today · 10:00',
    };
    const updated = farmReducer(seedState, {
      type: 'add-egg',
      batch,
      audit: makeAudit('Egg batch captured', batch.id),
    });

    expect(updated.eggs[0]).toEqual(batch);
    expect(updated.audit[0]?.detail).toBe(batch.id);
  });

  it('resolves a duplicate by keeping the existing record and making it ineligible for sync', () => {
    const conflict = seedState.syncQueue.find((item) => item.conflict);
    expect(conflict).toBeDefined();
    if (!conflict) return;

    const updated = farmReducer(seedState, {
      type: 'resolve-conflict',
      itemId: conflict.id,
      choice: 'keep-existing',
      audit: makeAudit('Duplicate lot conflict resolved', conflict.record),
    });

    const item = updated.syncQueue.find((entry) => entry.id === conflict.id);
    expect(item?.status).toBe('Dismissed');
    expect(item?.conflict).toBeNull();
    expect(updated.audit[0]?.action).toBe('Duplicate lot conflict resolved');
  });

  it('synchronizes only queued records without unresolved conflicts', () => {
    const updated = farmReducer(seedState, {
      type: 'sync-queue',
      audit: makeAudit('Local queue synchronized', 'ready records'),
    });

    expect(updated.syncQueue.find((item) => item.id === 'sync-3')?.status).toBe('Synced');
    expect(updated.syncQueue.find((item) => item.id === 'sync-1')?.status).toBe('Queued');
  });

  it('revokes a disclosure without removing its audit trail', () => {
    const disclosure = seedState.disclosures[0];
    expect(disclosure).toBeDefined();
    if (!disclosure) return;

    const updated = farmReducer(seedState, {
      type: 'revoke-disclosure',
      disclosureId: disclosure.id,
      audit: makeAudit('Consent revoked', disclosure.partner),
    });

    expect(updated.disclosures.find((item) => item.id === disclosure.id)?.status).toBe('Revoked');
    expect(updated.audit[0]?.action).toBe('Consent revoked');
  });

  it('updates expanded farm records without replacing existing flock features', () => {
    const updated = farmReducer(seedState, {
      type: 'update-extension',
      extension: {
        ...seedState.extension,
        alerts: seedState.extension.alerts.map((alert) => alert.id === 'alert-1' ? { ...alert, status: 'Resolved' } : alert),
      },
      audit: makeAudit('Alert resolved', 'alert-1'),
    });

    expect(updated.extension.alerts.find((alert) => alert.id === 'alert-1')?.status).toBe('Resolved');
    expect(updated.flocks).toEqual(seedState.flocks);
    expect(updated.eggs).toEqual(seedState.eggs);
    expect(updated.audit[0]?.action).toBe('Alert resolved');
  });

  it('preserves original CV count on review and prevents duplicate Egg Ledger posting', () => {
    const withSession = farmReducer(seedState, {
      type: 'add-vision-session',
      session: {
        id: 'cv-egg-101',
        mode: 'egg_vision',
        farmId: 'farm-kawempe-1',
        farmName: 'Kawempe Farm',
        houseId: 'house-1',
        houseName: 'House 1',
        createdAt: '2026-12-11T12:00:00Z',
        videoSource: 'tray.mp4',
        sourceType: 'recorded_upload',
        modelVersion: 'egg-yolo-v1',
        modelAvailable: true,
        originalDetectedCount: 118,
        reviewedCount: null,
        uncertainDetections: 2,
        reviewer: null,
        reviewedAt: null,
        processingStatus: 'awaiting_review',
        statusMessage: 'Awaiting review',
        averageConfidence: 89.5,
        postedToEggLedger: false,
        postedEggBatchId: null,
        eggGrade: 'Large',
      },
      audit: makeAudit('Egg Vision session logged', 'cv-egg-101'),
    });

    const reviewed = farmReducer(withSession, {
      type: 'review-vision-session',
      sessionId: 'cv-egg-101',
      reviewedCount: 120,
      reviewer: 'Joseph Mukasa',
      reviewedAt: 'Today · 12:05',
      audit: makeAudit('Egg Vision count reviewed', '118 -> 120'),
    });

    const sessionAfterReview = reviewed.extension.visionSessions?.find((s) => s.id === 'cv-egg-101');
    expect(sessionAfterReview?.originalDetectedCount).toBe(118);
    expect(sessionAfterReview?.reviewedCount).toBe(120);
    expect(sessionAfterReview?.processingStatus).toBe('reviewed');

    const batch = {
      id: 'EG-CV-101',
      grade: 'Large' as const,
      count: 120,
      qualityPercent: 94,
      status: 'Reconciled' as const,
      collectedAt: 'Today · 12:06',
    };

    const postedOnce = farmReducer(reviewed, {
      type: 'post-egg-vision-to-ledger',
      sessionId: 'cv-egg-101',
      batch,
      audit: makeAudit('Posted Egg Vision', 'EG-CV-101'),
    });
    expect(postedOnce.eggs.filter((b) => b.id === 'EG-CV-101')).toHaveLength(1);
    expect(postedOnce.extension.visionSessions?.find((s) => s.id === 'cv-egg-101')?.postedToEggLedger).toBe(true);

    // Second attempt must be blocked (idempotent)
    const postedTwice = farmReducer(postedOnce, {
      type: 'post-egg-vision-to-ledger',
      sessionId: 'cv-egg-101',
      batch: { ...batch, id: 'EG-CV-101-DUP' },
      audit: makeAudit('Duplicate attempt', 'EG-CV-101-DUP'),
    });
    expect(postedTwice.eggs).toHaveLength(postedOnce.eggs.length);
  });
});
