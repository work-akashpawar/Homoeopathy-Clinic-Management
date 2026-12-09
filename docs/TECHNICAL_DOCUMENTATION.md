# Homeopathic Clinic Management System — Technical Documentation & Maintenance Guide

> **Audience:** Developer / Technical Owner maintaining, customizing, or upgrading this codebase independently  
> **Version:** 3.0 Standalone Multi-Tenant Architecture (Zero Firebase, Zero AI Studio Dependency)

---

## Table of Contents

1. [Architecture Overview & Design Principles](#1-architecture-overview--design-principles)
2. [Technology Stack & Dependencies](#2-technology-stack--dependencies)
3. [Repository & File Map](#3-repository--file-map)
4. [Database Schema & Multi-Tenant Isolation](#4-database-schema--multi-tenant-isolation)
5. [Complete REST API Specification (20 Endpoints)](#5-complete-rest-api-specification-20-endpoints)
6. [Authentication, Token Lifecycle & RBAC Matrix](#6-authentication-token-lifecycle--rbac-matrix)
7. [Exact Calendar Expiry Date & License Enforcement](#7-exact-calendar-expiry-date--license-enforcement)
8. [Offline-First PWA & IndexedDB Sync Engine](#8-offline-first-pwa--indexeddb-sync-engine)
9. [Build, Dev & Production Deployment Pipelines](#9-build-dev--production-deployment-pipelines)
10. [Future Maintenance & Extension Playbook](#10-future-maintenance--extension-playbook)
11. [Critical Technical Constraints & Gotchas](#11-critical-technical-constraints--gotchas)

---

## 1. Architecture Overview & Design Principles

```
┌────────────────────────────────────────────────────────────────────────────┐
│                     Frontend SPA + Offline-First PWA                       │
│         React 19 · TypeScript 5.8 · Tailwind CSS v4 · Vite 6               │
│                                                                            │
│  ┌─────────────────────┐   ┌────────────────────────────────────────────┐  │
│  │ Runtime Config      │   │ src/services/clinicApi.ts                  │  │
│  │ public/config.json  │   │ - In-memory Bearer token (never storage)   │  │
│  │ (apiBaseUrl: ./api) │   │ - IndexedDB cache (org_bundles)            │  │
│  └──────────┬──────────┘   │ - IndexedDB durable outbox (sync_outbox)   │  │
│             └──────────────┼─────────────────────┬──────────────────────┘  │
└────────────────────────────┼─────────────────────┼─────────────────────────┘
                             │ HTTPS JSON REST     │ (Authorization: Bearer)
                             ▼                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                    Dual-Parity Backend Contract (/api/*)                   │
│                                                                            │
│  PRODUCTION (cPanel / Apache / Nginx)    LOCAL DEV / NODE HOSTING          │
│  public/api/index.php                    server.ts                         │
│  - Pure PHP 8.1+ (Zero Composer)         - Express 5 + Node 22 native TS   │
│  - PDO MySQL / MariaDB                   - Built-in node:sqlite            │
│  - password_hash / password_verify       - crypto.scryptSync               │
│  - HMAC-SHA256 JWT Bearer tokens         - HMAC-SHA256 JWT Bearer tokens   │
└────────────────────────────────────────────────────────────────────────────┘
```

### Core Architectural Invariants
1. **100% Standalone:** Zero Firebase, zero AI Studio runtime dependency, zero Composer packages, and zero external SMTP servers required.
2. **Dual-Backend Parity:** `public/api/index.php` (production cPanel PHP/MySQL) and `server.ts` (local dev/preview Node/SQLite) implement the **exact same 20 REST endpoints**, status codes, RBAC checks, and JSON response shapes. **Whenever you modify an API route, always update both files in lockstep.**
3. **Multi-Tenant Server-Side Isolation:** Every clinical table and API query is scoped by `org_id`. Non-owner users are strictly bound to their `users.org_id` row on the server; client-supplied `orgId` values are rejected with `403 ORG_FORBIDDEN` if they do not match.
4. **Offline-First with Durable Outbox:** Clinical writes update React state optimistically, persist to per-org IndexedDB (`org_bundles`), append operations to `sync_outbox`, and batch-flush to `POST /api/orgs/:orgId/sync`.

---

## 2. Technology Stack & Dependencies

### Frontend
| Package | Version | Purpose |
| :--- | :--- | :--- |
| `react`, `react-dom` | `^19.0.1` | SPA UI framework |
| `typescript` | `~5.8.2` | Static typing (`tsc --noEmit`) |
| `vite` | `^6.2.3` | Bundler & dev middleware |
| `tailwindcss`, `@tailwindcss/vite` | `^4.1.14` | Tailwind CSS v4 (`@import "tailwindcss";`) |
| `vite-plugin-pwa` | `^2.0.0` | Workbox service worker + Web App Manifest |
| `lucide-react` | `^0.546.0` | Iconography |
| `recharts` | `^3.10.1` | Dashboard & P&L charts |
| `motion` | `^12.23.24` | Lightweight UI transitions |
| `canvas-confetti` | `^1.9.4` | Milestone feedback |

### Backend
- **Production (Shared Hosting / VPS):** PHP `>= 8.1` (`pdo_mysql`, `mbstring`, `json`), MySQL `5.7+` / `8+` or MariaDB `10.3+`. Zero third-party PHP libraries.
- **Local Dev & Node.js Preview:** Node.js `>= 22.14` (`node:sqlite` built-in `DatabaseSync`, native TypeScript type-stripping), `express` `^5.3.0`, `tsx` `^4.21.0`.

---

## 3. Repository & File Map

```text
/
├── index.html                           # HTML entry point & meta tags
├── metadata.json                        # App name/description metadata
├── package.json                         # NPM scripts & dependencies
├── tsconfig.json                        # TypeScript compiler config
├── vite.config.ts                       # Vite + Tailwind v4 + VitePWA Workbox config
├── eslint.config.js                     # ESLint config
├── .env.example                         # Optional build-time VITE_* variables
├── server.ts                            # Node 22 + Express 5 + SQLite dev/preview server
├── DEPLOYMENT.md                        # Quick 4-step cPanel deployment guide
├── deploy/
│   └── nginx.conf.example               # Production Nginx + PHP-FPM virtual host template
├── docs/
│   ├── OWNER_USER_MANUAL.md             # Non-technical Platform Owner manual
│   └── TECHNICAL_DOCUMENTATION.md       # This engineering reference
├── public/
│   ├── .htaccess                        # Apache SPA fallback + Authorization header passthrough
│   ├── config.json                      # Runtime frontend config (copied to dist/)
│   ├── config.example.json              # Runtime config template
│   ├── pwa-192x192.png                  # PWA app icons
│   ├── pwa-512x512.png
│   ├── pwa-maskable-512x512.png
│   ├── apple-touch-icon.png
│   └── api/
│       ├── index.php                    # Complete standalone PHP 8+ / MySQL REST API
│       ├── schema.sql                   # Optional manual MySQL DDL (auto-created by index.php)
│       ├── config.example.php           # Server DB & app_secret template (copy to config.php)
│       └── .htaccess                    # Blocks config.php/schema.sql + routes /api/* -> index.php
└── src/
    ├── main.tsx                         # Loads runtimeConfig -> mounts ErrorBoundary + App
    ├── App.tsx                          # Root state machine, auth gates, offline sync, countdown banners
    ├── types.ts                         # Complete domain, RBAC, license & API TypeScript interfaces
    ├── index.css                        # Tailwind v4 stylesheet & print utilities
    ├── data/
    │   ├── mockData.ts                  # Default clinic settings & optional bootstrap demo dataset
    │   └── homeopathicMateria.ts        # Built-in classical Materia Medica dataset
    ├── services/
    │   ├── runtimeConfig.ts             # Loads ./config.json with VITE_* env fallbacks
    │   ├── clinicApi.ts                 # REST client, in-memory token, IndexedDB cache/outbox, RBAC/license helpers
    │   ├── googleDrive.ts               # Optional client-side Google Drive OAuth 2.0 archiving
    │   ├── storage.ts                   # Local JSON export/import helpers
    │   └── usePWAInstall.ts             # beforeinstallprompt & standalone detection hook
    └── components/
        ├── AuthGate.tsx                 # DB setup notice, first-run owner bootstrap, sign-in, lockout screens
        ├── Navbar.tsx                   # Sticky Header (global search, sync indicator, owner switcher) & Sidebar
        ├── OrgLicenseManagerModal.tsx   # Owner multi-clinic provisioning, exact expiry picker, search/filter, suspend
        ├── TeamProfilesModal.tsx        # Head Doctor / Owner staff management & Assistant Preview toggle
        ├── ChangePasswordModal.tsx      # Self-service password change modal
        ├── GoogleDriveVaultModal.tsx    # 3-tier Backup & Recovery modal (Server, Local JSON, Drive)
        ├── SettingsMateriaModal.tsx     # Clinic settings, branding & Materia Medica browser
        ├── PWAInstallModal.tsx          # PWA install instructions modal
        ├── ErrorBoundary.tsx            # Top-level React error boundary
        ├── DashboardView.tsx            # Clinical & financial KPI dashboard
        ├── AppointmentsManager.tsx      # OPD appointment scheduler & status tracker
        ├── PatientDirectory.tsx         # Patient registry & profile viewer
        ├── PatientSearchLookup.tsx      # Reusable patient picker component
        ├── StructuredMedicalHistoryManager.tsx # Chronic conditions, surgeries, allergies editor
        ├── CaseTakingSheet.tsx          # Constitutional case-taking, repertory, prescriptions & follow-ups
        ├── PrescriptionDispensary.tsx   # Remedy inventory, potency stock & low-stock alerts
        ├── BillingLedger.tsx            # Invoicing, payments & balance due ledger
        ├── ExpensesPLView.tsx           # Clinic expenses & P&L analytics
        └── PrintTemplates.tsx           # Print-ready Prescription (Rx) & Invoice modals
```

---

## 4. Database Schema & Multi-Tenant Isolation

Both MySQL (`public/api/schema.sql` & `ensureSchema()` in `public/api/index.php`) and SQLite (`server.ts`) maintain 4 normalized tables.

### 4.1 `organizations`
Stores one row per independent clinic tenant, including server-enforced licensing state and JSON clinic settings.

| Column | MySQL Type | Notes |
| :--- | :--- | :--- |
| `id` (PK) | `VARCHAR(128)` | e.g., `org_primary_clinic`, `org_aarogya_a1b2c3` |
| `name` | `VARCHAR(160)` | Clinic display name |
| `owner_email` | `VARCHAR(160)` | Head Doctor email assigned at provisioning |
| `license_status` | `ENUM('active','suspended','expired')` | Immediate access gate |
| `license_plan` | `ENUM('6_months','1_year','custom')` | Exact calendar dates store `'custom'` (zero migration) |
| `license_duration_days` | `INT` | Last granted/computed duration in days |
| `license_start_date` | `VARCHAR(64)` | ISO-8601 UTC timestamp |
| `license_expiry_date` | `VARCHAR(64)` | ISO-8601 UTC timestamp of expiry |
| `license_expiry_ms` | `BIGINT` | Authoritative Unix epoch **milliseconds** checked on every API call |
| `clinic_settings_json` | `LONGTEXT` | Serialized `ClinicSettings` JSON object |
| `created_by`, `created_at`, `updated_at` | `VARCHAR` | Audit metadata |

### 4.2 `users`
Stores Platform Owner, Head Doctors, and Assistant Doctors across all clinics.

| Column | MySQL Type | Notes |
| :--- | :--- | :--- |
| `id` (PK) | `VARCHAR(128)` | `usr_owner_*` or `usr_*` |
| `org_id` (IDX) | `VARCHAR(128)` | Tenant binding (`organizations.id`) |
| `email` (UNIQUE) | `VARCHAR(160)` | Globally unique normalized lowercase email |
| `display_name` | `VARCHAR(120)` | Doctor full name |
| `password_hash` | `VARCHAR(255)` | PHP `password_hash(PASSWORD_DEFAULT)` or Node `scrypt$<salt>$<hex>` |
| `role` | `ENUM('super_admin','head_doctor','assistant')` | Server-enforced role |
| `status` | `ENUM('active','disabled')` | Disabling immediately blocks all API calls |
| `token_version` | `INT` | Incremented on password change/reset or disable to revoke existing JWTs |
| `created_by`, `created_at`, `updated_at` | `VARCHAR` | Audit metadata |

### 4.3 `clinical_records`
Unified document-style table storing all 6 clinical collections (`patients`, `cases`, `appointments`, `inventory`, `invoices`, `expenses`) with strict composite tenant primary key.

| Column | MySQL Type | Notes |
| :--- | :--- | :--- |
| `org_id` (PK) | `VARCHAR(128)` | Tenant isolation key |
| `collection_name` (PK) | `VARCHAR(32)` | Allowlisted against `ALLOWED_COLLECTIONS` |
| `record_id` (PK) | `VARCHAR(128)` | Sanitized record identifier |
| `data_json` | `LONGTEXT` | Complete serialized record JSON |
| `created_by` (IDX) | `VARCHAR(128)` | Used by server RBAC to check Assistant ownership |
| `created_by_name`, `created_by_role`, `updated_by` | `VARCHAR` | Server-stamped audit trail |
| `created_at`, `updated_at` | `VARCHAR(64)` | ISO-8601 UTC timestamps |

### 4.4 `server_backups`
Point-in-time clinic database snapshots (auto-pruned to latest 30 per clinic on insert).

| Column | MySQL Type | Notes |
| :--- | :--- | :--- |
| `id` (PK) | `VARCHAR(128)` | `bkp_*` |
| `org_id` (IDX) | `VARCHAR(128)` | Tenant isolation key |
| `label` | `VARCHAR(160)` | Snapshot display label |
| `snapshot_json` | `LONGTEXT` | Full `AppDatabaseSchema` JSON |
| `patient_count`, `case_count`, `appointment_count`, `invoice_count`, `expense_count`, `approx_size_bytes` | `INT` | Precomputed snapshot metadata |
| `created_by`, `created_by_name`, `created_at` | `VARCHAR` | Audit metadata |

---

## 5. Complete REST API Specification (20 Endpoints)

All paths are relative to `apiBaseUrl` (default `./api`). All authenticated routes require `Authorization: Bearer <token>`.

### 5.1 System & Authentication
| # | Method & Path | Auth / Role | Request Body | Response / Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `GET /status` | Public | — | `{ configured, initialized, engine, appTitle, setupError? }` |
| 2 | `POST /auth/bootstrap` | Public (only when `users` count = 0) | `{ ownerName, email, password, clinicName, currencySymbol, seedData? }` | `201 { token, actor, organization, allOrganizations }`. Returns `403 ALREADY_INITIALIZED` once claimed. |
| 3 | `POST /auth/login` | Public | `{ email, password }` | `200 { token, actor, organization, allOrganizations }`. Returns `403 LICENSE_BLOCKED` (with `organization`) or `403 ACCOUNT_DISABLED`. |
| 4 | `GET /auth/me?orgId=` | Authenticated | — | Validates token & license; Super Admin may pass `?orgId=` to switch active clinic workspace. |
| 5 | `POST /auth/change-password` | Authenticated | `{ currentPassword, newPassword }` | Verifies current password, increments `token_version`, returns fresh `{ token, message }`. |

### 5.2 Multi-Tenant Organizations & License Control
| # | Method & Path | Auth / Role | Request Body | Response / Notes |
| :-: | :--- | :--- | :--- | :--- |
| 6 | `GET /orgs` | `super_admin` | — | `{ organizations: ClinicOrganization[] }` |
| 7 | `POST /orgs` | `super_admin` | `{ name, ownerName, ownerEmail, ownerPassword, licensePlan: '6_months'\|'1_year'\|'custom'\|'exact_date', customDays?, exactExpiryDate?: 'YYYY-MM-DD', tzOffsetMinutes?, currencySymbol? }` | Atomically creates isolated clinic + `head_doctor` user. Rejects past `exactExpiryDate` (`400 PAST_EXPIRY_DATE`) or duplicate email (`409 EMAIL_EXISTS`). Returns `201 { organization, headDoctor }`. |
| 8 | `PUT /orgs/:orgId/license` | `super_admin` | `{ licenseStatus, licensePlan, durationDays, mode: 'extend_current'\|'reset_from_today'\|'set_exact_date'\|'status_only', exactExpiryDate?, tzOffsetMinutes? }` | Updates license status and/or expiry timestamp on server. Returns `{ organization }`. |
| 9 | `PUT /orgs/:orgId/settings` | `super_admin` or clinic `head_doctor` | `{ clinicSettings }` | Updates `organizations.name` & `clinic_settings_json`. Returns `{ organization }`. |

### 5.3 Clinic Staff / Doctor Profiles
| # | Method & Path | Auth / Role | Request Body | Response / Notes |
| :-: | :--- | :--- | :--- | :--- |
| 10 | `GET /orgs/:orgId/users` | `super_admin` or clinic `head_doctor` | — | `{ users: OrgMember[] }` |
| 11 | `POST /orgs/:orgId/users` | `super_admin` or clinic `head_doctor` | `{ displayName, email, password, role }` | Head Doctors can only create `assistant`; Super Admin may create `head_doctor` or `assistant`. Returns `201 { user }`. |
| 12 | `PUT /orgs/:orgId/users/:userId/status` | `super_admin` or clinic `head_doctor` | `{ status: 'active'\|'disabled' }` | Increments target's `token_version` to revoke active sessions immediately. |
| 13 | `PUT /orgs/:orgId/users/:userId/password` | `super_admin` or clinic `head_doctor` | `{ newPassword }` | Re-hashes password (min 8 chars) and increments `token_version`. Head Doctors restricted to `assistant` targets only. |
| 14 | `DELETE /orgs/:orgId/users/:userId` | `super_admin` or clinic `head_doctor` | — | Permanently removes staff row (blocks self-delete and `super_admin` delete). |

### 5.4 Clinical Data, Offline Sync & Backups
| # | Method & Path | Auth / Role | Request Body | Response / Notes |
| :-: | :--- | :--- | :--- | :--- |
| 15 | `GET /orgs/:orgId/bundle` | Any active org member (or `super_admin`) | — | `{ organization, patients, cases, appointments, inventory, invoices, expenses, serverTime }` |
| 16 | `POST /orgs/:orgId/sync` | Any active org member (or `super_admin`) | `{ operations: OfflineSyncOperation[] }` | Atomic DB transaction applying `upsert`, `delete`, and `settings` ops with full server RBAC checks. Returns `{ applied: string[], serverTime }`. |
| 17 | `POST /orgs/:orgId/restore` | `super_admin` or clinic `head_doctor` | `{ database: AppDatabaseSchema }` | Atomically replaces all `clinical_records` and `clinic_settings_json` for `orgId`. |
| 18 | `GET /orgs/:orgId/backups` | `super_admin` or clinic `head_doctor` | — | Lists up to 30 most recent snapshots in `server_backups` for `orgId`. |
| 19 | `POST /orgs/:orgId/backups` | `super_admin` or clinic `head_doctor` | `{ label?, snapshot: AppDatabaseSchema }` | Saves snapshot and trims older snapshots beyond 30 for `orgId`. Returns `201 { backup }`. |
| 20 | `DELETE /orgs/:orgId/backups/:backupId` | `super_admin` or clinic `head_doctor` | — | Deletes a single server backup snapshot for `orgId`. |

---

## 6. Authentication, Token Lifecycle & RBAC Matrix

### Token Format & Storage
- Tokens are compact **HS256 JWTs** (`base64url(header).base64url(payload).base64url(hmac_sha256)`) signed with `app_secret` (from `api/config.php` in PHP, or `process.env.APP_SECRET` / `.data/app_secret.key` in Node).
- Claims: `{ uid, tv (token_version), iat, exp }`.
- **In-Memory Only:** `src/services/clinicApi.ts` holds the Bearer token strictly in module memory (`inMemoryAuthToken`). It is **never** written to `localStorage`, `sessionStorage`, or cookies, eliminating XSS token persistence risk.
- **Instant Revocation:** Every request compares `claims.tv === users.token_version` and checks `users.status === 'active'`. Password resets, password changes, and account disables increment `token_version`, invalidating old tokens immediately.

### Server-Side RBAC Matrix (`POST /api/orgs/:orgId/sync`)
| Operation | `super_admin` | `head_doctor` | `assistant` |
| :--- | :---: | :---: | :---: |
| Create record in any of 6 collections | Yes | Yes | Yes (stamped with `created_by = user.id`) |
| Update own record (`created_by === user.id`) | Yes | Yes | Yes |
| Update another doctor's `cases` record | Yes | Yes | **Restricted:** Server merges `followUps` array ONLY; all other fields preserved verbatim |
| Update another doctor's `appointments` record | Yes | Yes | **Restricted:** Server updates only `patientId`, `patientRegNo`, `patientType`, `status` |
| Update another doctor's `patients`/`inventory`/`invoices`/`expenses` | Yes | Yes | **Blocked** (`403 SYNC_REJECTED`) |
| Delete any record | Yes | Yes | **Blocked** (`403 SYNC_REJECTED`) |
| Update `clinicSettings` | Yes | Yes | **Blocked** (`403 SYNC_REJECTED`) |

---

## 7. Exact Calendar Expiry Date & License Enforcement

### End-of-Day Timezone Math
When the Platform Owner picks an exact calendar date (`YYYY-MM-DD`), the frontend sends `exactExpiryDate` along with `tzOffsetMinutes: new Date().getTimezoneOffset()` (clamped server-side to `[-840, 840]` minutes).

Both `server.ts` and `public/api/index.php` implement `parseExactExpiryDateMs(dateStr, tzOffsetMinutes)`:
1. Validates strict `/^\d{4}-\d{2}-\d{2}$/` format.
2. Validates year range `2020..2125` and real calendar date validity (`Date.UTC` round-trip verification in Node; `checkdate()` in PHP—rejects dates like `2026-02-31`).
3. Computes end-of-day `23:59:59.999` in the owner's timezone:
   ```text
   expiryMs = UTC(year, month, day, 23:59:59.999) + (clampedTzOffsetMinutes * 60 * 1000)
   ```
4. Stores `license_expiry_ms = expiryMs`, `license_expiry_date = ISO(expiryMs)`, `license_plan = 'custom'` (preserving MySQL ENUM compatibility), and `license_duration_days = clamp(ceil((expiryMs - nowMs) / 86400000), 1, 36500)`.

### License Health Classification (`src/services/clinicApi.ts`)
Constants:
- `LICENSE_EXPIRING_SOON_DAYS = 15`
- `LICENSE_CRITICAL_DAYS = 3`

`getClinicLicenseHealth(org)` returns one of:
- `'suspended'` — `org.licenseStatus === 'suspended'`
- `'expired'` — `org.licenseStatus !== 'active'` or `org.licenseExpiryMs <= Date.now()`
- `'critical'` — active, `<= 3` days left (crimson persistent banner in `App.tsx`)
- `'expiring_soon'` — active, `4–15` days left (amber dismissible-for-session banner in `App.tsx`)
- `'active'` — active, `> 15` days left

### Server Enforcement
`requireOrgAccess()` (on every `/orgs/:orgId/*` route) and `/auth/login` + `/auth/me` check:
```text
if (user.role !== 'super_admin' && !(org.licenseStatus === 'active' && org.licenseExpiryMs > serverNowMs()))
    -> HTTP 403 { code: 'LICENSE_BLOCKED', organization: org }
```
In `src/App.tsx`, `handleApiAccessError()` intercepts `LICENSE_BLOCKED` and immediately transitions the workspace to `<AuthGate mode="license_blocked" />`.

---

## 8. Offline-First PWA & IndexedDB Sync Engine

### IndexedDB Layout (`src/services/clinicApi.ts`)
- **Database:** `homeo_clinic_standalone_v1` (version `1`)
- **Object Store `org_bundles`** (keyPath: `orgId`): Stores full `AppDatabaseSchema` snapshot per clinic so switching clinics or losing internet never mixes tenant data.
- **Object Store `sync_outbox`** (keyPath: `id`, index: `orgId`): Stores chronological `OfflineSyncOperation[]` (`upsert`, `delete`, `settings`).

### Sync Flow (`src/App.tsx`)
1. **Collection Edit (`commitCollectionUpdate`):**
   - Computes diff via `diffCollectionToOperations(orgId, colName, prevItems, nextItems, actor)`.
   - Updates React state optimistically and writes updated bundle to `org_bundles`.
   - Enqueues operations into `sync_outbox` and calls `flushOfflineQueue(orgId)`.
   - If offline (`NETWORK_OFFLINE`), keeps operations queued and sets `syncStatus = 'offline'`.
   - If the server rejects with `403` (e.g., RBAC violation), reverts React state and IndexedDB cache cleanly and displays the error toast.
2. **Auto-Reconnect & Polling:**
   - `window.addEventListener('online')` immediately flushes `sync_outbox` then pulls a fresh `/bundle`.
   - Every **25 seconds** while tab visibility is `'visible'` and online, `App.tsx` flushes any queued ops and silently refreshes `/bundle` so multi-device clinics stay synchronized and mid-session license revocations take effect quickly.

### PWA / Workbox Caching (`vite.config.ts`)
- Pre-caches static assets (`*.js`, `*.css`, `*.html`, icons) up to `5 MB`.
- Explicitly excludes API and runtime config from Service Worker fallback via:
  - `globIgnores: ['api/**']`
  - `navigateFallbackDenylist: [/^\/api\//i, /\/api\//i, /config\.json$/i, /config\.example\.json$/i]`

---

## 9. Build, Dev & Production Deployment Pipelines

### NPM Scripts (`package.json`)
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Starts `tsx server.ts` on port `3000` (Express API + Vite middleware + local `.data/clinic.sqlite`) |
| `npm run lint` | Runs TypeScript strict check (`tsc --noEmit`) |
| `npm run build` / `npm run build:cpanel` | Builds production bundle into `dist/` (copies `public/api/*`, `public/.htaccess`, `public/config.json`) |
| `npm run start` | Runs `NODE_ENV=production node server.ts` (Node 22 native TS serving `dist/` + SQLite API) |

### Runtime Config Precedence (`src/services/runtimeConfig.ts`)
1. Fetches `./config.json` with `cache: 'no-store'` at boot (`src/main.tsx`).
2. Falls back to build-time `import.meta.env.VITE_*` variables (`.env.example`).
3. Defaults to `{ apiBaseUrl: './api', appTitle: 'Homeopathic Clinic Management System', googleDriveClientId: '' }`.

### Subfolder Hosting
To deploy under `https://yourdomain.com/clinic/`:
```bash
VITE_BASE_PATH=/clinic/ npm run build:cpanel
```
`vite.config.ts` sets `base`, manifest `id`, `start_url`, `scope`, and icon paths automatically. Because `apiBaseUrl` is relative (`./api`), API requests resolve cleanly to `/clinic/api/*`.

---

## 10. Future Maintenance & Extension Playbook

Use these step-by-step recipes whenever you need to update or extend the system in the future.

### Recipe 10.1: Adding a New Clinical Collection / Module (e.g., `lab_reports`)
1. **Types (`src/types.ts`):** Define `export interface LabReport extends RecordAuditMeta { id: string; ... }` and add `lab_reports?: LabReport[];` to `AppDatabaseSchema`.
2. **Allowlist on BOTH Backends:**
   - `server.ts`: Add `'lab_reports'` to `ALLOWED_COLLECTIONS` and initialize `lab_reports: []` in `GET /api/orgs/:orgId/bundle`.
   - `public/api/index.php`: Add `'lab_reports'` to `ALLOWED_COLLECTIONS` and initialize `'lab_reports' => []` in `GET /api/orgs/{orgId}/bundle`.
   - *(Note: No SQL schema migration needed because `clinical_records` stores any allowlisted `collection_name`!)*
3. **Frontend API (`src/services/clinicApi.ts`):** Add `'lab_reports'` to `ClinicalCollectionName` and include it in `fetchOrgBundle()`.
4. **UI & Wiring:** Create `src/components/LabReportsView.tsx`, add the tab in `Navbar.tsx` (`navItems`), wire `handleLabReportsUpdated` via `commitCollectionUpdate('lab_reports', ...)` in `src/App.tsx`, and render it in `<main>`.

### Recipe 10.2: Adding a New API Endpoint
1. Implement the route in **`server.ts`** (using `requireAuth`, `requireOrgAccess`, and parameterized SQL).
2. Implement the **exact same route, validation, and JSON payload** in **`public/api/index.php`** (using PDO prepared statements).
3. Add a typed wrapper function in **`src/services/clinicApi.ts`** calling `apiRequest<T>(...)`.
4. Verify with `npm run lint`, `npm run build`, and test against `npm run dev` (and `php -l public/api/index.php` if PHP CLI is installed).

### Recipe 10.3: Safely Evolving the Database Schema
If you ever add a new column to `organizations`, `users`, or `server_backups`:
1. Update `CREATE TABLE IF NOT EXISTS` in **all three places**:
   - `public/api/schema.sql`
   - `ensureSchema()` in `public/api/index.php`
   - `db.exec(...)` in `server.ts`
2. For **existing production databases** on cPanel, write a safe idempotent `ALTER TABLE` SQL migration and run it in phpMyAdmin (always take a MySQL dump first), and provide a safe default value in both `serializeOrg()` / `serializeMember()` serializers.

### Recipe 10.4: Changing Expiring-Soon Alert Thresholds
Edit the two exported constants in `src/services/clinicApi.ts`:
```ts
export const LICENSE_EXPIRING_SOON_DAYS = 15; // Amber warning threshold
export const LICENSE_CRITICAL_DAYS = 3;       // Crimson persistent warning threshold
```
All banners, sidebar indicators, and modal filter tabs read directly from these constants.

### Recipe 10.5: Emergency Platform Owner Password Reset (via cPanel phpMyAdmin)
If you ever lose your Platform Owner password on a live cPanel server:
1. Generate a fresh bcrypt hash using PHP CLI (or a temporary one-line PHP script you delete immediately after):
   ```bash
   php -r "echo password_hash('YourNewStrongPassword123!', PASSWORD_DEFAULT) . PHP_EOL;"
   ```
2. Open **cPanel → phpMyAdmin → your database → SQL tab** and run:
   ```sql
   UPDATE users
   SET password_hash = 'PASTE_BCRYPT_HASH_HERE',
       token_version = token_version + 1
   WHERE role = 'super_admin'
   LIMIT 1;
   ```
3. Sign in with your new password.

### Recipe 10.6: Deploying a Code Update to cPanel Without Losing Config
When pushing a future update to your live cPanel site:
1. Run `npm run lint && npm run build:cpanel`.
2. **CRITICAL:** `dist/api/` contains `config.example.php` (never `config.php`), so extracting a new build zip will **not** overwrite `public_html/api/config.php`.
3. However, `dist/config.json` **will** overwrite `public_html/config.json` if included in your zip. Before extracting an update, either back up your live `public_html/config.json` (especially if you set `googleDriveClientId` or a custom `appTitle`) or remove `config.json` from the update zip.
4. After uploading, hard-refresh once (`Ctrl+Shift+R`) or let the PWA auto-update (`registerType: 'autoUpdate'`).

---

## 11. Critical Technical Constraints & Gotchas

Keep these five technical rules in mind whenever editing backend or build files:

1. **Node 22 Native TypeScript Stripping (`server.ts`):**
   - `package.json` runs `"start": "node server.ts"` directly on Node 22 without compiling `server.ts`.
   - Every TypeScript type import from CommonJS modules (like `express`) **MUST** use `import type`:
     ```ts
     import express from 'express';
     import type { Request, Response } from 'express';
     ```
     Never write `import express, { Request, Response } from 'express';` or Node 22 will throw a runtime `SyntaxError`.
2. **Express 5 Wildcard Routing (`server.ts`):**
   - Express 5 (`^5.3.0`) throws on `app.get('*', ...)`. Always keep the SPA fallback as standard middleware (`app.use((req, res, next) => ...)`).
3. **MySQL `license_plan` ENUM Compatibility:**
   - Live MySQL tables define `license_plan ENUM('6_months', '1_year', 'custom')`. Both backends normalize exact-date requests to `'custom'` before inserting/updating so zero `ALTER TABLE` migration is required.
4. **Apache Authorization Header Forwarding (`.htaccess`):**
   - PHP on cPanel CGI/FastCGI strips `HTTP_AUTHORIZATION` unless forwarded by `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]` in both `public/.htaccess` and `public/api/.htaccess`. Do not remove this rule.
5. **Vite HMR Attachment (`server.ts`):**
   - In dev mode, `createViteServer` must attach HMR to the Express `http.createServer(app)` instance (`hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer }`) to prevent WebSocket connection errors behind reverse proxies.
