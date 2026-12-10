import type {
  AuditEvent,
  Disclosure,
  EggBatch,
  FarmSettings,
  FarmState,
  FarmExtensionState,
  Flock,
  HealthEvent,
  PartnerRequest,
  SyncItem,
} from '../api/types';

export type FarmAction =
  | { type: 'add-flock'; flock: Flock }
  | { type: 'add-egg'; batch: EggBatch; audit: AuditEvent }
  | { type: 'reconcile-egg'; batchId: string; audit: AuditEvent }
  | { type: 'add-health-event'; event: HealthEvent }
  | { type: 'correct-capture'; captureId: string; birds: number; audit: AuditEvent }
  | { type: 'grant-disclosure'; disclosure: Disclosure; audit: AuditEvent }
  | { type: 'revoke-disclosure'; disclosureId: string; audit: AuditEvent }
  | { type: 'add-audit'; audit: AuditEvent }
  | { type: 'complete-task'; taskId: string; audit: AuditEvent }
  | { type: 'enqueue'; item: SyncItem }
  | { type: 'resolve-conflict'; itemId: string; choice: 'keep-local' | 'keep-existing' | 'merge'; audit: AuditEvent }
  | { type: 'sync-queue'; audit: AuditEvent }
  | { type: 'set-offline'; offline: boolean }
  | { type: 'partner-request'; request: PartnerRequest; queueItem: SyncItem | null }
  | { type: 'update-settings'; settings: Partial<FarmSettings> }
  | { type: 'update-extension'; extension: FarmExtensionState; audit?: AuditEvent }
  | { type: 'reset'; state: FarmState };

export function farmReducer(state: FarmState, action: FarmAction): FarmState {
  switch (action.type) {
    case 'add-flock':
      return { ...state, flocks: [...state.flocks, action.flock] };
    case 'add-egg':
      return { ...state, eggs: [action.batch, ...state.eggs], audit: [action.audit, ...state.audit] };
    case 'reconcile-egg':
      return {
        ...state,
        eggs: state.eggs.map((batch) => batch.id === action.batchId ? { ...batch, status: 'Reconciled' } : batch),
        audit: [action.audit, ...state.audit],
      };
    case 'add-health-event':
      return { ...state, healthEvents: [action.event, ...state.healthEvents] };
    case 'correct-capture':
      return {
        ...state,
        captures: state.captures.map((capture) => capture.id === action.captureId
          ? { ...capture, suggestedCount: action.birds, reviewed: true }
          : capture),
        flocks: state.flocks.map((flock) => {
          const capture = state.captures.find((item) => item.id === action.captureId);
          return capture?.flockId === flock.id ? { ...flock, birds: action.birds } : flock;
        }),
        audit: [action.audit, ...state.audit],
      };
    case 'grant-disclosure':
      return { ...state, disclosures: [action.disclosure, ...state.disclosures], audit: [action.audit, ...state.audit] };
    case 'revoke-disclosure':
      return {
        ...state,
        disclosures: state.disclosures.map((item) => item.id === action.disclosureId ? { ...item, status: 'Revoked' } : item),
        audit: [action.audit, ...state.audit],
      };
    case 'add-audit':
      return { ...state, audit: [action.audit, ...state.audit] };
    case 'complete-task':
      return {
        ...state,
        tasks: state.tasks.map((task) => task.id === action.taskId ? { ...task, completed: true } : task),
        taskCount: Math.max(0, state.taskCount - 1),
        audit: [action.audit, ...state.audit],
      };
    case 'enqueue':
      return { ...state, syncQueue: [action.item, ...state.syncQueue] };
    case 'resolve-conflict':
      return {
        ...state,
        syncQueue: state.syncQueue.map((item) => item.id !== action.itemId ? item : {
          ...item,
          detail: action.choice === 'merge'
            ? `${item.detail} · merged during local review`
            : action.choice === 'keep-existing'
              ? `${item.detail} · existing lot retained`
              : `${item.detail} · local entry retained`,
          conflict: null,
          resolution: action.choice,
          status: action.choice === 'keep-existing' ? 'Dismissed' : 'Queued',
        }),
        audit: [action.audit, ...state.audit],
      };
    case 'sync-queue':
      return {
        ...state,
        syncQueue: state.syncQueue.map((item) => item.status === 'Queued' && !item.conflict
          ? { ...item, status: 'Synced' }
          : item),
        audit: [action.audit, ...state.audit],
      };
    case 'set-offline':
      return { ...state, settings: { ...state.settings, offlineMode: action.offline } };
    case 'partner-request':
      return {
        ...state,
        partnerRequests: [action.request, ...state.partnerRequests],
        syncQueue: action.queueItem ? [action.queueItem, ...state.syncQueue] : state.syncQueue,
      };
    case 'update-settings':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'update-extension':
      return {
        ...state,
        extension: action.extension,
        ...(action.audit ? { audit: [action.audit, ...state.audit] } : {}),
      };
    case 'reset':
      return action.state;
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}
