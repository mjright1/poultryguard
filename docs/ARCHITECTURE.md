# FLOCKORA — System Architecture & Access Control Specification

**Project:** FLOCKORA – The Intelligent Poultry Ecosystem  
**Tagline:** Connect • Innovate • Thrive  
**Baseline:** Progressive evolution of the PoultryGuard React/TypeScript/Vite PWA  
**Stage:** Stage 2 – System Architecture and Access Control

---

## 1. Proposed System Architecture

FLOCKORA connects independent stakeholders across the poultry value chain without forcing any stakeholder to surrender ownership of their data or business operations.

```text
+-----------------------------------------------------------------------------------+
|                        CLIENT TIER (Existing React + TS + Vite PWA)               |
|  - Fluent UI v9 Design System (Light/Dark/System, Responsive Mobile + Desktop)    |
|  - Role-Scoped Portals (12 Portals, 15 Roles) + Route/Action Permission Guards    |
|  - LocalVoice i18n Engine (en, lg, nyn, ttj) + Offline Educational Packs          |
|  - Offline-First Local Store (IndexedDB in Stage 7; localStorage bridge today)    |
|  - Pending Sync Queue, Idempotency Keys & Human Conflict Resolution               |
+-----------------------------------------+-----------------------------------------+
                                          | HTTPS / REST (OpenAPI 3.1) + WSS
                                          v
+-----------------------------------------------------------------------------------+
|                      APPLICATION API TIER (Modular Backend - Stage 7)             |
|  - Authentication & Session Service (JWT / HttpOnly Cookies, MFA-ready)           |
|  - Centralized RBAC Policy Engine (Deny-by-default, Org/Farm/Resource scoping)    |
|  - Domain Modules: Farms/Flocks/Eggs, Herbal Network, Connect/Consent,            |
|    Marketplace, Production Intelligence, Offline Sync Engine, Immutable Audit Log   |
+--------------------+----------------------------------------+---------------------+
                     | SQL / Migrations                       | Internal HTTP / WS
                     v                                        v
+--------------------------------------+    +---------------------------------------+
|   POSTGRESQL DATABASE (Central)      |    |   PYTHON COMPUTER VISION SERVICE      |
|  - Users, Roles, Permissions         |    |   (FastAPI + OpenCV + YOLO-compat)    |
|  - Orgs, Farms, Houses, Flocks, Eggs |    |  - Flock Vision (detection + tracking)|
|  - Vision Sessions, Herbal & Research|    |  - Egg Vision (zone + line-crossing)  |
|  - Marketplace, Partners, Consents   |    |  - Replaceable Model Registry         |
|  - Integration Apps, Audit, Sync     |    |  - WebSocket Live Progress Updates    |
+--------------------------------------+    +---------------------------------------+
```

### Cloud & Hosting Evaluation (Huawei Cloud Compatibility)
- **Compatibility:** Standard containerized services (Vite static PWA on Object Storage Service / CDN, Backend API & Python FastAPI CV service on Cloud Container Engine or ECS, PostgreSQL on RDS for PostgreSQL) are portable across Huawei Cloud (Africa / Johannesburg or regional PoPs) or any standard Linux/Docker host.
- **Boundary:** No Huawei partnership, certification, or cloud deployment is claimed until provisioned, configured, and tested.

---

## 2. Role & Permission Matrix

### 2.1 The 15 Initial Stakeholder Roles

| Role ID | Display Name | Primary Portal | Default Scope |
|---|---|---|---|
| `platform_super_admin` | Platform Super Administrator | `admin` | Platform-wide (audited) |
| `farmer` | Farmer | `farmer` | Owned farms |
| `farm_manager` | Farm Manager | `farmer` | Assigned farms |
| `farm_worker` | Farm Worker | `farmer` | Assigned farms/houses |
| `veterinary_professional` | Veterinary Professional | `veterinary` | Assigned / consented farms |
| `herbal_team_member` | Herbal Team Member | `herbal_team` | Own herbal records & assigned teams |
| `herbal_reviewer` | Herbal Reviewer / Research Lead | `herbal_team` | Herbal & research review queues |
| `hatchery_operator` | Hatchery Operator | `hatchery` | Own hatchery organization |
| `feed_input_supplier` | Feed and Input Supplier | `supplier` | Own supplier organization |
| `poultry_buyer` | Poultry Buyer | `buyer` | Public listings & own orders |
| `financial_institution_rep` | Financial Institution Representative | `financial` | Explicitly consented farmer shares |
| `government_officer` | Government or Institutional Officer | `government` | Approved aggregate / consented reports |
| `researcher` | Researcher | `research` | Approved datasets & own projects |
| `logistics_provider` | Logistics Provider | `logistics` | Assigned deliveries & collection requests |
| `developer_partner` | Developer / Integration Partner | `developer` | Own integration apps & sandbox logs |

### 2.2 Permission Actions (10 Verbs)
Every authorization check evaluates `(actor, action, resource, scopeContext)` against:
`view`, `create`, `edit`, `delete`, `approve`, `publish`, `export`, `share`, `manage`, `revoke`.

### 2.3 Resource-by-Role Matrix (Summary)

| Resource Domain | Farmer | Farm Mgr | Farm Worker | Vet | Herbal Member | Herbal Reviewer | Hatchery / Supplier | Buyer | Finance / Gov | Researcher | Logistics | Developer | Super Admin |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `farm_records` (farms, houses, flocks, eggs, reports) | `view,create,edit,delete,export,share` (own) | `view,create,edit,export` (assigned) | `view,create,edit` (assigned) | `view` (consented) | — | — | — | — | `view,export` (consented/approved) | `view` (approved) | — | — | `view,manage` |
| `vision_sessions` (Flock/Egg Vision) | `view,create,edit,approve,export` (own) | `view,create,edit,approve` (assigned) | `view,create` (assigned) | `view` (consented) | — | — | — | — | — | `view` (approved) | — | — | `view,manage` |
| `health_records` (vet & observations) | `view,create,share` (own) | `view,create` (assigned) | `view,create` (assigned) | `view,create,edit,approve,export` (assigned) | — | — | — | — | — | — | — | — | `view` |
| `local_voice` (Q&A & offline packs) | `view,create,export` | `view,create,export` | `view,create` | `view,create` | `view,create` | `view,create,approve` | `view` | `view` | `view` | `view,create` | `view` | `view` | `view,manage` |
| `herbal_knowledge` | `view` (published) | `view` (published) | `view` (published) | `view,approve` (safety/vet review) | `view,create,edit` (own) | `view,create,edit,approve,publish,revoke` | — | — | — | `view,create,edit` | — | — | `view,manage,revoke` |
| `herbal_research` | — | — | — | `view,create,approve` | `view,create,edit` | `view,create,edit,approve,publish` | — | — | `view` (approved) | `view,create,edit,export` | — | — | `view,manage` |
| `marketplace` (listings, products, orders) | `view,create,edit` (own farm offers & orders) | `view,create` (assigned) | — | `view,create` (services) | `view,create,edit` (raw/herb products) | `view,approve,publish` | `view,create,edit,manage` (own org) | `view,create` (orders) | — | — | `view,edit` (delivery leg) | — | `view,approve,manage,revoke` |
| `consent_sharing` (FLOCKORA Connect) | `view,create,approve,revoke` (own) | `view` (assigned) | — | `view,create` (request) | — | — | `view,create` (request) | `view,create` (request) | `view,create,export` (consented) | `view,create` (request) | — | — | `view,manage,revoke` |
| `partner_directory` (organizations) | `view` | `view` | `view` | `view,edit` (own org) | `view,edit` (own org) | `view` | `view,edit` (own org) | `view,edit` (own org) | `view,edit` (own org) | `view,edit` (own org) | `view,edit` (own org) | `view` | `view,create,edit,approve,manage,revoke` |
| `developer_integrations` (API apps/logs) | — | — | — | — | — | — | — | — | — | — | — | `view,create,edit,delete,manage,revoke` (own apps) | `view,approve,manage,revoke` |
| `logistics_deliveries` | `view,create` (own orders) | `view` | — | — | — | — | `view,create` | `view` | — | — | `view,edit,approve` (assigned) | — | `view,manage` |
| `rbac_users_roles` & `system_config` | — | — | — | — | — | — | — | — | — | — | — | — | `view,create,edit,delete,approve,manage,revoke` |
| `audit_logs` | `view` (own farm/consent) | `view` (assigned) | — | `view` (own actions) | `view` (own actions) | `view` (review actions) | `view` (own org) | `view` (own orders) | `view` (own access) | `view` (own actions) | `view` (own actions) | `view` (own API logs) | `view,export,manage` |

---

## 3. User Portal Structure (12 Dedicated Portals)

1. **Farmer Portal** (`farmer`, `farm_manager`, `farm_worker`): Dashboard (`/`), My Farms & Houses (`/houses`), Flocks (`/flocks`), Egg Ledger (`/eggs`), Computer Vision (`/vision`), LocalVoice (`/localvoice`), Herbal Network (`/herbal`), Marketplace (`/market`), Production Reports (`/reports`), Analytics (`/analytics`), Data Permissions (`/traceability`), Sync History (`/sync`), Partners (`/partners`), Alerts (`/alerts`), Geo (`/farm-geo`), Weather (`/weather`), Cooperative (`/cooperative`), Sensors (`/sensors`), Finance (`/finance`). *(Workers have reduced scope without financial/consent revocation actions).*
2. **Herbal Team Portal** (`herbal_team_member`, `herbal_reviewer`): Herbal Dashboard, Knowledge Repository, Submit Herb Information, Research Projects, Product Management, Farmer Questions, Review Status, Contribution History (`/portal/herbal` + `/herbal` + `/localvoice`).
3. **Veterinary Portal** (`veterinary_professional`): Veterinary Dashboard, Assigned Farmers, Health Records, Vaccination Records, Treatment Records, Health Observations, Veterinary Recommendations (`/portal/veterinary` + `/alerts` + `/herbal` + `/localvoice`).
4. **Hatchery Portal** (`hatchery_operator`): Hatchery Dashboard, Hatchery Profile, Chick Availability, Production Records, Orders, Customer Requests (`/portal/hatchery` + `/market` + `/partners`).
5. **Supplier Portal** (`feed_input_supplier`): Supplier Dashboard, Product Catalogue, Inventory, Orders, Customer Requests, Sales Records (`/portal/supplier` + `/market` + `/partners`).
6. **Buyer Portal** (`poultry_buyer`): Buyer Dashboard, Poultry Listings, Egg Listings, Purchase Requests, Orders, Transactions (`/portal/buyer` + `/market` + `/traceability`).
7. **Financial Institution Portal** (`financial_institution_rep`): Institutional Dashboard, Authorized Farmer Information, Production Credentials, Approved Data Requests, Consent Records (`/portal/financial` + `/traceability` + `/partners`).
8. **Government Portal** (`government_officer`): Institutional Dashboard, Approved Reports, Authorized Aggregate Data, Sector Information (`/portal/government` + `/reports` + `/analytics`).
9. **Research Portal** (`researcher`): Research Projects, Approved Datasets, Publications, Research Requests, Analysis Tools (`/portal/research` + `/herbal` + `/analytics`).
10. **Logistics Portal** (`logistics_provider`): Assigned Deliveries, Collection Requests, Delivery Status, Customer Info (`/portal/logistics` + `/market`).
11. **Developer Portal** (`developer_partner`): API Documentation, Applications, Integration Requests, Access Permissions, API Logs, Integration Status (`/portal/developer` + `/partners`).
12. **Administrator Portal** (`platform_super_admin`): Platform Dashboard, Users & Roles, Institutional Management, Permissions, Integration Management, Audit Logs, Security Settings, System Configuration (`/admin` + `/portal/admin` + `/settings`).

---

## 4. Security Model

1. **Deny by Default & Least Privilege:** Every route guard and API endpoint starts with `allow = false` and requires an explicit matching `(role, action, resource)` grant plus passing scope validation (`owner_id`, `organization_id`, `farm_id`, `assigned_farm_ids`, or active `consent_record`).
2. **Frontend + Backend Enforcement:** Navigation filtering is strictly UX convenience. Route guards (`ProtectedRoute`) reject unauthorized direct URL navigation and log an `Access denied` audit event; backend API middleware (`requirePermission`) rejects forged HTTP requests with `403 Forbidden`.
3. **Zero Self-Privilege Escalation:** Users registering a new account can request an initial role, but accounts requesting privileged/institutional/admin roles enter `Pending approval` (or are restricted to unprivileged onboarding until verified by `platform_super_admin`). Users cannot alter their own role assignments or permission grants.
4. **Account Lifecycle:** Accounts support `Active`, `Pending approval`, `Suspended`, and `Revoked` states. Suspended or revoked accounts fail authorization immediately across all portals and APIs.
5. **Multi-Role Switching:** Users with multiple admin-approved roles may switch active role context; switching resets active portal context, records an audit entry, and cannot elevate to unassigned roles.
6. **Credential & API Key Hygiene:** No secrets, tokens, or private API keys are stored in frontend source or bundles. Developer API keys are hashed server-side and shown only once at creation.
7. **Auditability:** Role assignments, approvals, suspensions, access denials, consent grants/revocations, CV count reviews, and sync resolutions append immutable audit events.

---

## 5. Proposed Files, Routes & Stage 3–9 Implementation Plan

### Files Established in Stage 2
- `docs/ARCHITECTURE.md` & `docs/API_CONTRACTS.md` — Architecture, RBAC matrix, portal specs, and OpenAPI-ready API contracts.
- `database/migrations/001_initial_schema.sql` — PostgreSQL schema with constraints, FKs, and indexes.
- `src/rbac/types.ts`, `src/rbac/matrix.ts`, `src/rbac/portals.ts`, `src/rbac/rbac.test.ts` — Core deny-by-default RBAC policy engine, 15 roles, 10 actions, 12 portals, and automated policy tests.
- `src/state/AuthProvider.tsx` — Session, registration, admin approval/suspension, controlled multi-role switching, and audit logging.
- `src/components/ProtectedRoute.tsx` — Direct-URL route enforcement (`403 Access Restricted`).
- `src/pages/AuthPage.tsx` — Sign-in, account registration, and clearly labeled Demo Account Switcher.
- `src/pages/PortalWorkspacePage.tsx` — Role-scoped dashboards & sub-workspaces for all stakeholder portals.
- `src/pages/AdminPortalPage.tsx` — Full Administrator Portal (Users & Roles, Approval Queue, Permission Matrix Inspector, Security Audit Log).

### Next Stages (3–9)
- **Stage 3 – Computer Vision Centre:** Python FastAPI + OpenCV + YOLO-compatible detection/tracking service (`services/cv-service/`) + `/vision` Flock Vision & Egg Vision workspaces.
- **Stage 4 – LocalVoice:** Centralized i18n (`en`, `lg`, `nyn`, `ttj`), country→language selector, missing-translation detection, offline IndexedDB packs, backend AI Q&A.
- **Stage 5 – FLOCKORA Herbal Network:** Herbal Team Portal CRUD, 8-status review workflow, research collaboration, herbal marketplace integration.
- **Stage 6 – FLOCKORA Connect:** Organization directory & verification, granular consent manager with duration/expiry, Developer Portal & API key lifecycle.
- **Stage 7 – Platform Foundation:** Node/TypeScript Express/Fastify API + PostgreSQL migrations + JWT auth + IndexedDB offline queue + real sync/conflict engine.
- **Stage 8 – Marketplace & Production Intelligence:** Full multi-stakeholder marketplace + data-driven forecasting/analytics + safe hardware override logs.
- **Stage 9 – Testing & Deployment:** End-to-end security, offline, regression tests & deployment guides.
