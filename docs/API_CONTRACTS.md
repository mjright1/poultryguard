# FLOCKORA — API Contracts (REST & WebSocket)

All backend endpoints follow OpenAPI 3.1 conventions, require `Authorization: Bearer <jwt>` (except public auth/health endpoints), and enforce server-side `requirePermission(action, resource, scopeResolver)`.

---

## 1. Authentication & RBAC (`/api/v1/auth`, `/api/v1/rbac`)

| Method | Path | Permission | Request / Response Summary |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | `{ fullName, email, password, requestedRoleId, organizationName? }` → `201 { userId, status: 'pending_approval' }` (cannot self-assign `platform_super_admin`) |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` → `200 { accessToken, user, roles, activeRoleId, portalId }` |
| `POST` | `/api/v1/auth/switch-role` | Authenticated | `{ roleId }` (must exist in user's approved roles) → `200 { accessToken, activeRoleId, portalId }` |
| `GET` | `/api/v1/rbac/matrix` | `view:rbac_users_roles` | Returns role definitions, permission verbs, and resource grants |
| `GET` | `/api/v1/rbac/users` | `view:rbac_users_roles` | Lists users, statuses (`active`, `pending_approval`, `suspended`, `revoked`), organizations, and role assignments |
| `PATCH` | `/api/v1/rbac/users/:id/status` | `approve` / `manage:rbac_users_roles` | `{ status: 'active' \| 'suspended' \| 'revoked', reason }` → updates status & writes audit log |
| `PUT` | `/api/v1/rbac/users/:id/roles` | `manage:rbac_users_roles` | `{ roleIds: RoleId[], organizationId?, farmIds? }` → replaces role assignments & writes audit log |

---

## 2. Farms, Houses, Flocks & Egg Ledger (`/api/v1/farms`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| `GET` | `/api/v1/farms` | `view:farm_records` | Scoped to owned/assigned/consented farms |
| `POST` | `/api/v1/farms` | `create:farm_records` | Creates farm owned by authenticated producer |
| `GET/POST` | `/api/v1/farms/:farmId/flocks` | `view`/`create:farm_records` | Scoped to `farmId` |
| `GET/POST` | `/api/v1/farms/:farmId/eggs` | `view`/`create:farm_records` | Supports `idempotencyKey` to prevent duplicate batch creation |
| `POST` | `/api/v1/eggs/:batchId/reconcile` | `edit:farm_records` | Marks batch reconciled after human verification; writes audit log |

---

## 3. Computer Vision Service (`/api/v1/vision` & Python CV Service `/cv/v1`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| `POST` | `/cv/v1/flock/analyze` | `create:vision_sessions` | Accepts video upload (`multipart/form-data`) + `{ farmId, houseId }`; returns `sessionId` & model metadata (`modelLoaded: boolean`, `modelVersion`) |
| `POST` | `/cv/v1/egg/analyze` | `create:vision_sessions` | Accepts video upload + `{ farmId, houseId, collectionZonePolygon?, countingLine? }`; returns `sessionId` |
| `WS` | `/cv/v1/sessions/:sessionId/stream` | `view:vision_sessions` | Streams frame progress, bounding boxes, temporary session-only tracking IDs, and duplicate-reduced counts |
| `POST` | `/api/v1/vision/sessions/:sessionId/review` | `approve:vision_sessions` | `{ reviewedCount, notes }` — preserves `originalDetectedCount` alongside `reviewedCount` |
| `POST` | `/api/v1/vision/egg-sessions/:sessionId/post-ledger` | `approve:vision_sessions` + `create:farm_records` | Idempotent submission to Egg Ledger (`egg_ledger_posted_at`, unique constraint prevents duplicate posting) |

---

## 4. LocalVoice (`/api/v1/localvoice`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| `GET` | `/api/v1/localvoice/packs?country=UG&lang=lg` | `view:local_voice` | Returns offline-cacheable educational packs & approved herbal summaries |
| `POST` | `/api/v1/localvoice/ask` | `create:local_voice` | `{ question, language, country, topic }` — online-only AI assistant grounded in approved knowledge & herbal records; includes mandatory veterinary disclaimer |

---

## 5. FLOCKORA Herbal Network (`/api/v1/herbal`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| `GET` | `/api/v1/herbal/records` | `view:herbal_knowledge` | Unprivileged roles only see `approved_for_educational_publication` |
| `POST` | `/api/v1/herbal/records` | `create:herbal_knowledge` | Creates record in `submitted` status |
| `PATCH` | `/api/v1/herbal/records/:id/review` | `approve` / `publish:herbal_knowledge` | Advances review status (`identification_assessed`, `evidence_reviewed`, `safety_review_completed`, `approved_for_educational_publication`, `restricted`, `withdrawn`) |
| `GET/POST` | `/api/v1/herbal/research` | `view`/`create:herbal_research` | Captures consent, attribution preferences, and benefit-sharing agreements |

---

## 6. FLOCKORA Connect & Consent (`/api/v1/connect`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| `GET/POST` | `/api/v1/connect/organizations` | `view` / `create:partner_directory` | Partner registration, category, verification status |
| `GET/POST` | `/api/v1/connect/access-requests` | `view` / `create:consent_sharing` | Organization requests specific `{ dataCategories, purpose, durationDays }` |
| `POST` | `/api/v1/connect/consents/:id/decision` | `approve` / `revoke:consent_sharing` | Farmer approves (with expiry), rejects, or revokes consent |
| `GET/POST` | `/api/v1/developer/apps` | `view`/`create:developer_integrations` | Developer app registration, scopes, masked key prefix, activity/error logs |

---

## 7. Offline Synchronization & Audit (`/api/v1/sync`, `/api/v1/audit`)

| Method | Path | Permission | Notes |
|---|---|---|---|
| `POST` | `/api/v1/sync/push` | Authenticated | `{ clientId, mutations: [{ idempotencyKey, entityType, entityId, baseVersion, payload }] }` → returns `applied`, `duplicates`, and `conflicts` |
| `GET` | `/api/v1/sync/pull?since=<cursor>` | Authenticated | Returns server changes authorized for actor's scope |
| `GET` | `/api/v1/audit` | `view:audit_logs` | Scoped audit trail (platform-wide for `platform_super_admin`, scoped for other roles) |
