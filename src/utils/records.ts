import type { AuditEvent } from '../api/types';

export function makeRecordId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function currentTimeLabel(): string {
  return new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
}

export function makeAudit(action: string, detail: string): AuditEvent {
  return {
    id: makeRecordId('audit'),
    action,
    detail,
    occurredAt: `Today · ${currentTimeLabel()}`,
  };
}

export function newEggBatchId(existingCount: number): string {
  const date = new Date();
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  return `EG-${stamp}-${String(existingCount + 1).padStart(2, '0')}`;
}
