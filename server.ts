import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const APP_TITLE = process.env.VITE_APP_TITLE || 'Homeopathic Clinic Management System';

function resolveWritableDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), '.data'),
    path.join(os.tmpdir(), 'homeo-clinic-data'),
  ];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable directory
    }
  }
  return os.tmpdir();
}

const DATA_DIR = resolveWritableDataDir();
const DB_FILE = path.join(DATA_DIR, 'clinic.sqlite');
const SECRET_FILE = path.join(DATA_DIR, 'app_secret.key');

// Keep a persistent local signing secret for dev/preview sessions (never hardcoded)
function loadOrCreateAppSecret(): string {
  if (process.env.APP_SECRET && process.env.APP_SECRET.trim().length >= 16) {
    return process.env.APP_SECRET.trim();
  }
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const APP_SECRET = loadOrCreateAppSecret();
const TOKEN_TTL_SECONDS = 86400 * 7;

const ALLOWED_COLLECTIONS = [
  'patients',
  'cases',
  'appointments',
  'inventory',
  'invoices',
  'expenses',
] as const;

type AllowedCollection = (typeof ALLOWED_COLLECTIONS)[number];

const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    owner_email TEXT NOT NULL,
    license_status TEXT NOT NULL DEFAULT 'active',
    license_plan TEXT NOT NULL DEFAULT '1_year',
    license_duration_days INTEGER NOT NULL DEFAULT 365,
    license_start_date TEXT NOT NULL,
    license_expiry_date TEXT NOT NULL,
    license_expiry_ms INTEGER NOT NULL,
    clinic_settings_json TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'assistant',
    status TEXT NOT NULL DEFAULT 'active',
    token_version INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id);

  CREATE TABLE IF NOT EXISTS clinical_records (
    org_id TEXT NOT NULL,
    collection_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_by_name TEXT NOT NULL DEFAULT '',
    created_by_role TEXT NOT NULL DEFAULT 'head_doctor',
    updated_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (org_id, collection_name, record_id),
    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_records_org_col ON clinical_records(org_id, collection_name);

  CREATE TABLE IF NOT EXISTS server_backups (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    label TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    patient_count INTEGER NOT NULL DEFAULT 0,
    case_count INTEGER NOT NULL DEFAULT 0,
    appointment_count INTEGER NOT NULL DEFAULT 0,
    invoice_count INTEGER NOT NULL DEFAULT 0,
    expense_count INTEGER NOT NULL DEFAULT 0,
    approx_size_bytes INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_by_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_backups_org_created ON server_backups(org_id, created_at);
`);

// --- Utility helpers matching public/api/index.php ---

function nowIso(): string {
  return new Date().toISOString();
}

function nowMs(): number {
  return Date.now();
}

function normalizeEmail(email: unknown): string {
  return String(email ?? '').trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return email.length <= 190 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = String(val ?? '').trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_\-]{1,96}$/.test(id);
}

function sanitizeId(raw: unknown, prefix = 'rec'): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 96);
  return cleaned || `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function parseExactExpiryDateMs(dateStr: unknown, tzOffsetMinutesRaw: unknown): number | null {
  const clean = String(dateStr ?? '').trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2020 || year > 2125 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const utcEndOfDay = Date.UTC(year, month - 1, day, 23, 59, 59, 999);
  const verify = new Date(utcEndOfDay);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  const tzNum = Number(tzOffsetMinutesRaw);
  const clampedTzOffset = Number.isFinite(tzNum) ? Math.max(-840, Math.min(840, Math.round(tzNum))) : 0;
  return utcEndOfDay + clampedTzOffset * 60 * 1000;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

interface UserRow {
  id: string;
  org_id: string;
  email: string;
  display_name: string;
  password_hash: string;
  role: 'super_admin' | 'head_doctor' | 'assistant';
  status: 'active' | 'disabled';
  token_version: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface OrgRow {
  id: string;
  name: string;
  owner_email: string;
  license_status: 'active' | 'suspended' | 'expired';
  license_plan: '6_months' | '1_year' | 'custom';
  license_duration_days: number;
  license_start_date: string;
  license_expiry_date: string;
  license_expiry_ms: number;
  clinic_settings_json: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

function defaultClinicSettings(
  clinicName: string,
  doctorName: string,
  email: string,
  currencySymbol = '₹'
) {
  return {
    clinicName,
    doctorName,
    qualification: 'BHMS, MD (Hom.)',
    registrationNo: 'REG/HOM/0001',
    phone: '',
    email,
    address: '',
    currencySymbol,
    defaultConsultationFee: 500,
    defaultFollowUpFee: 300,
    invoicePrefix: 'INV',
    footerNote: 'Heal gently, rapidly, and permanently.',
  };
}

function serializeOrg(row: OrgRow) {
  let settings: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(row.clinic_settings_json);
    if (parsed && typeof parsed === 'object') settings = parsed;
  } catch {
    settings = {};
  }
  return {
    id: row.id,
    name: row.name,
    ownerEmail: row.owner_email,
    licenseStatus: row.license_status,
    licensePlan: row.license_plan,
    licenseDurationDays: Number(row.license_duration_days),
    licenseStartDate: row.license_start_date,
    licenseExpiryDate: row.license_expiry_date,
    licenseExpiryMs: Number(row.license_expiry_ms),
    clinicSettings: {
      ...defaultClinicSettings(row.name, 'Head Doctor', row.owner_email),
      ...settings,
    },
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeMember(row: UserRow) {
  return {
    uid: row.id,
    orgId: row.org_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildActor(user: UserRow, org: ReturnType<typeof serializeOrg>) {
  return {
    uid: user.id,
    email: user.email,
    displayName: user.display_name,
    role: user.role,
    status: user.status,
    orgId: org.id,
    orgName: org.name,
    isSuperAdmin: user.role === 'super_admin',
  };
}

function isOrgLicenseActive(org: ReturnType<typeof serializeOrg>): boolean {
  if (org.licenseStatus !== 'active') return false;
  return Number(org.licenseExpiryMs) > nowMs();
}

function fetchOrgById(orgId: string) {
  const row = db.prepare('SELECT * FROM organizations WHERE id = ? LIMIT 1').get(orgId) as unknown as
    | OrgRow
    | undefined;
  return row ? serializeOrg(row) : null;
}

function fetchAllOrgs() {
  const rows = db.prepare('SELECT * FROM organizations ORDER BY created_at DESC').all() as unknown as OrgRow[];
  return rows.map(serializeOrg);
}

function createAuthToken(user: UserRow): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      uid: user.id,
      orgId: user.org_id,
      role: user.role,
      tv: Number(user.token_version),
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SECONDS,
    })
  );
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', APP_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${sig}`;
}

function sendError(
  res: Response,
  message: string,
  status = 400,
  code = 'API_ERROR',
  extra: Record<string, unknown> = {}
) {
  return res.status(status).json({ error: message, code, ...extra });
}

function requireAuth(req: Request, res: Response): UserRow | null {
  const header = req.headers.authorization || '';
  const match = header.match(/Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)/i);
  if (!match) {
    sendError(res, 'Authentication required. Please sign in again.', 401, 'UNAUTHORIZED');
    return null;
  }

  const parts = match[1].split('.');
  if (parts.length !== 3) {
    sendError(res, 'Session expired or invalid. Please sign in again.', 401, 'INVALID_TOKEN');
    return null;
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', APP_SECRET).update(`${headerB64}.${payloadB64}`).digest()
  );

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    sendError(res, 'Session expired or invalid. Please sign in again.', 401, 'INVALID_TOKEN');
    return null;
  }

  let payload: { uid?: string; tv?: number; exp?: number };
  try {
    payload = JSON.parse(base64UrlDecode(payloadB64));
  } catch {
    sendError(res, 'Session expired or invalid. Please sign in again.', 401, 'INVALID_TOKEN');
    return null;
  }

  if (!payload.uid || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    sendError(res, 'Session expired. Please sign in again.', 401, 'TOKEN_EXPIRED');
    return null;
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(payload.uid) as unknown as
    | UserRow
    | undefined;
  if (!user) {
    sendError(res, 'User account no longer exists.', 401, 'USER_NOT_FOUND');
    return null;
  }
  if (Number(user.token_version) !== Number(payload.tv ?? -1)) {
    sendError(res, 'Your session was revoked after a password or status change. Please sign in again.', 401, 'TOKEN_REVOKED');
    return null;
  }
  if (user.status !== 'active') {
    sendError(res, 'Your staff account has been disabled by your Head Doctor or Platform Owner.', 403, 'ACCOUNT_DISABLED');
    return null;
  }

  return user;
}

function requireOrgAccess(
  res: Response,
  user: UserRow,
  orgId: string,
  requireHeadOrAdmin = false
): ReturnType<typeof serializeOrg> | null {
  if (!isValidId(orgId)) {
    sendError(res, 'Invalid clinic organization ID.', 400, 'INVALID_ORG_ID');
    return null;
  }
  const org = fetchOrgById(orgId);
  if (!org) {
    sendError(res, 'Clinic organization not found.', 404, 'ORG_NOT_FOUND');
    return null;
  }

  const isSuperAdmin = user.role === 'super_admin';
  if (!isSuperAdmin && user.org_id !== orgId) {
    sendError(res, 'Permission denied: You do not belong to this clinic organization.', 403, 'ORG_FORBIDDEN');
    return null;
  }
  if (!isSuperAdmin && !isOrgLicenseActive(org)) {
    const reason =
      org.licenseStatus === 'suspended'
        ? 'This clinic license has been suspended by the platform owner.'
        : 'This clinic license has expired. Please contact the platform owner to renew your license.';
    sendError(res, reason, 403, 'LICENSE_BLOCKED', { organization: org });
    return null;
  }
  if (requireHeadOrAdmin && !isSuperAdmin && user.role !== 'head_doctor') {
    sendError(res, 'Permission denied: Head Doctor or Platform Owner privileges required.', 403, 'FORBIDDEN');
    return null;
  }

  return org;
}

// --- Express App & API Routes ---

const app = express();
app.use(express.json({ limit: '12mb' }));

// Security headers for API responses
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// 1. GET /api/status
app.get(['/api/status', '/api', '/api/'], (_req, res) => {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  res.json({
    configured: true,
    initialized: Number(row.cnt) > 0,
    engine: 'node-sqlite',
    appTitle: APP_TITLE,
  });
});

// 2. POST /api/auth/bootstrap
app.post('/api/auth/bootstrap', (req, res) => {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (Number(existing.cnt) > 0) {
    return sendError(res, 'Platform owner setup has already been completed.', 403, 'ALREADY_INITIALIZED');
  }

  const body = req.body || {};
  const ownerName = clampStr(body.ownerName, 120);
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? '');
  const clinicName = clampStr(body.clinicName, 160, 'Preetha Homeopathic Clinic');
  const currencySymbol = clampStr(body.currencySymbol, 8, '₹');
  const seedData = body.seedData && typeof body.seedData === 'object' ? body.seedData : null;

  if (!ownerName || !isValidEmail(email)) {
    return sendError(res, 'Please enter a valid owner name and email address.', 400);
  }
  if (password.length < 8) {
    return sendError(res, 'Master password must be at least 8 characters long.', 400);
  }

  const now = nowIso();
  const durationDays = 365;
  const expiryMs = nowMs() + durationDays * 86400 * 1000;
  const expiryIso = new Date(expiryMs).toISOString();

  const orgId = 'org_primary_clinic';
  const userId = `usr_owner_${crypto.randomBytes(6).toString('hex')}`;
  let settings = defaultClinicSettings(clinicName, ownerName, email, currencySymbol);
  if (seedData?.clinicSettings && typeof seedData.clinicSettings === 'object') {
    settings = {
      ...settings,
      ...seedData.clinicSettings,
      clinicName,
      doctorName: ownerName,
      email,
      currencySymbol,
    };
  }

  const passwordHash = hashPassword(password);

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO organizations
      (id, name, owner_email, license_status, license_plan, license_duration_days, license_start_date, license_expiry_date, license_expiry_ms, clinic_settings_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orgId,
      clinicName,
      email,
      'active',
      '1_year',
      durationDays,
      now,
      expiryIso,
      expiryMs,
      JSON.stringify(settings),
      userId,
      now,
      now
    );

    db.prepare(`
      INSERT INTO users
      (id, org_id, email, display_name, password_hash, role, status, token_version, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, orgId, email, ownerName, passwordHash, 'super_admin', 'active', 1, userId, now, now);

    if (seedData) {
      const insertRec = db.prepare(`
        INSERT INTO clinical_records
        (org_id, collection_name, record_id, data_json, created_by, created_by_name, created_by_role, updated_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const col of ALLOWED_COLLECTIONS) {
        const list = seedData[col];
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const recId = sanitizeId(item.id, col.slice(0, 3));
          const stamped = {
            ...item,
            id: recId,
            orgId,
            createdBy: userId,
            createdByName: ownerName,
            createdByRole: 'super_admin',
            updatedBy: userId,
            createdAt: now,
            updatedAt: now,
          };
          insertRec.run(
            orgId,
            col,
            recId,
            JSON.stringify(stamped),
            userId,
            ownerName,
            'super_admin',
            userId,
            now,
            now
          );
        }
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Bootstrap error:', err);
    return sendError(res, 'Could not initialize platform owner account.', 500, 'BOOTSTRAP_FAILED');
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(userId) as unknown as UserRow;
  const org = fetchOrgById(orgId)!;
  const token = createAuthToken(userRow);

  return res.status(201).json({
    token,
    actor: buildActor(userRow, org),
    organization: org,
    allOrganizations: [org],
  });
});

// 3. POST /api/auth/login
app.post('/api/auth/login', (req, res) => {
  const body = req.body || {};
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? '');

  if (!isValidEmail(email) || !password) {
    return sendError(res, 'Please enter your clinic email and password.', 400);
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ? LIMIT 1').get(email) as unknown as
    | UserRow
    | undefined;
  if (!user || !verifyPassword(password, user.password_hash)) {
    return sendError(
      res,
      'Invalid email or password. Ask your Head Doctor or Platform Owner if you need a password reset.',
      401,
      'INVALID_CREDENTIALS'
    );
  }
  if (user.status !== 'active') {
    return sendError(
      res,
      'Your staff account is currently disabled. Please contact your Head Doctor or Platform Owner.',
      403,
      'ACCOUNT_DISABLED'
    );
  }

  const isSuperAdmin = user.role === 'super_admin';
  const allOrgs = isSuperAdmin ? fetchAllOrgs() : [];
  let org = fetchOrgById(user.org_id);
  if (!org && isSuperAdmin && allOrgs.length > 0) {
    org = allOrgs[0];
  }
  if (!org) {
    return sendError(res, 'No clinic organization is linked to this account.', 403, 'UNASSIGNED');
  }
  if (!isSuperAdmin && !isOrgLicenseActive(org)) {
    const reason =
      org.licenseStatus === 'suspended'
        ? 'This clinic license has been suspended by the platform owner.'
        : 'This clinic license has expired. Please contact the platform owner to renew your license.';
    return sendError(res, reason, 403, 'LICENSE_BLOCKED', { organization: org });
  }

  const token = createAuthToken(user);
  return res.json({
    token,
    actor: buildActor(user, org),
    organization: org,
    allOrganizations: isSuperAdmin ? allOrgs : [org],
  });
});

// 4. GET /api/auth/me
app.get('/api/auth/me', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const isSuperAdmin = user.role === 'super_admin';
  const preferredOrgId = typeof req.query.orgId === 'string' ? req.query.orgId.trim() : '';
  const allOrgs = isSuperAdmin ? fetchAllOrgs() : [];
  const targetOrgId = isSuperAdmin && isValidId(preferredOrgId) ? preferredOrgId : user.org_id;
  let org = fetchOrgById(targetOrgId);
  if (!org && isSuperAdmin && allOrgs.length > 0) {
    org = allOrgs[0];
  }
  if (!org) {
    return sendError(res, 'Assigned clinic organization not found.', 404, 'ORG_NOT_FOUND');
  }
  if (!isSuperAdmin && !isOrgLicenseActive(org)) {
    const reason =
      org.licenseStatus === 'suspended'
        ? 'This clinic license has been suspended by the platform owner.'
        : 'This clinic license has expired. Please contact the platform owner to renew your license.';
    return sendError(res, reason, 403, 'LICENSE_BLOCKED', { organization: org });
  }

  return res.json({
    actor: buildActor(user, org),
    organization: org,
    allOrganizations: isSuperAdmin ? allOrgs : [org],
  });
});

// 5. POST /api/auth/change-password
app.post('/api/auth/change-password', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return sendError(res, 'Current password is incorrect.', 400, 'WRONG_PASSWORD');
  }
  if (newPassword.length < 8) {
    return sendError(res, 'New password must be at least 8 characters long.', 400);
  }

  const nextVersion = Number(user.token_version) + 1;
  db.prepare('UPDATE users SET password_hash = ?, token_version = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(newPassword),
    nextVersion,
    nowIso(),
    user.id
  );

  const updatedUser: UserRow = { ...user, token_version: nextVersion };
  return res.json({
    token: createAuthToken(updatedUser),
    message: 'Password updated successfully.',
  });
});

// 6. GET /api/orgs
app.get('/api/orgs', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (user.role !== 'super_admin') {
    return sendError(res, 'Only the Platform Owner can view all clinic organizations.', 403, 'OWNER_ONLY');
  }
  return res.json({ organizations: fetchAllOrgs() });
});

// 7. POST /api/orgs
app.post('/api/orgs', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (user.role !== 'super_admin') {
    return sendError(res, 'Only the Platform Owner can create new clinic organizations.', 403, 'OWNER_ONLY');
  }

  const body = req.body || {};
  const name = clampStr(body.name, 160);
  const ownerName = clampStr(body.ownerName, 120, 'Head Doctor');
  const ownerEmail = normalizeEmail(body.ownerEmail);
  const ownerPassword = String(body.ownerPassword ?? '');
  const rawPlan = String(body.licensePlan ?? '1_year');
  const exactExpiryDate = typeof body.exactExpiryDate === 'string' ? body.exactExpiryDate.trim() : '';
  const hasExactDate = rawPlan === 'exact_date' || exactExpiryDate.length > 0;
  const licensePlan: '6_months' | '1_year' | 'custom' = hasExactDate
    ? 'custom'
    : rawPlan === '6_months' || rawPlan === '1_year' || rawPlan === 'custom'
    ? rawPlan
    : '1_year';
  const customDays = Number(body.customDays) || 365;
  const currencySymbol = clampStr(body.currencySymbol, 8, '₹');

  if (name.length < 2) {
    return sendError(res, 'Clinic name must be at least 2 characters.', 400);
  }
  if (!isValidEmail(ownerEmail)) {
    return sendError(res, 'Please enter a valid Head Doctor email address.', 400);
  }
  if (ownerPassword.length < 8) {
    return sendError(res, 'Initial Head Doctor password must be at least 8 characters.', 400);
  }

  const now = nowIso();
  const currentMs = nowMs();
  let durationDays: number;
  let expiryMs: number;

  if (hasExactDate) {
    const parsedExpiryMs = parseExactExpiryDateMs(exactExpiryDate, body.tzOffsetMinutes);
    if (parsedExpiryMs === null) {
      return sendError(res, 'Please select a valid calendar expiry date (YYYY-MM-DD).', 400, 'INVALID_EXPIRY_DATE');
    }
    if (parsedExpiryMs <= currentMs) {
      return sendError(
        res,
        'Expiry date for a new clinic must be today or a future calendar date.',
        400,
        'PAST_EXPIRY_DATE'
      );
    }
    expiryMs = parsedExpiryMs;
    durationDays = Math.max(1, Math.min(36500, Math.ceil((expiryMs - currentMs) / (86400 * 1000))));
  } else {
    durationDays =
      licensePlan === '6_months'
        ? 180
        : licensePlan === '1_year'
        ? 365
        : Math.max(1, Math.min(36500, Math.round(customDays)));
    expiryMs = currentMs + durationDays * 86400 * 1000;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ? LIMIT 1').get(ownerEmail);
  if (existing) {
    return sendError(
      res,
      'A user account with this email already exists. Use a unique email for the new clinic Head Doctor.',
      409,
      'EMAIL_EXISTS'
    );
  }

  const expiryIso = new Date(expiryMs).toISOString();

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'clinic';
  const orgId = sanitizeId(`org_${slug}_${crypto.randomBytes(3).toString('hex')}`, 'org');
  const headDocUid = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const settings = defaultClinicSettings(name, ownerName, ownerEmail, currencySymbol);

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      INSERT INTO organizations
      (id, name, owner_email, license_status, license_plan, license_duration_days, license_start_date, license_expiry_date, license_expiry_ms, clinic_settings_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orgId,
      name,
      ownerEmail,
      'active',
      licensePlan,
      durationDays,
      now,
      expiryIso,
      expiryMs,
      JSON.stringify(settings),
      user.id,
      now,
      now
    );

    db.prepare(`
      INSERT INTO users
      (id, org_id, email, display_name, password_hash, role, status, token_version, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      headDocUid,
      orgId,
      ownerEmail,
      ownerName,
      hashPassword(ownerPassword),
      'head_doctor',
      'active',
      1,
      user.id,
      now,
      now
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Org creation error:', err);
    return sendError(res, 'Could not create clinic organization.', 500, 'ORG_CREATE_FAILED');
  }

  const org = fetchOrgById(orgId)!;
  const headDocRow = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(headDocUid) as unknown as UserRow;
  return res.status(201).json({
    organization: org,
    headDoctor: serializeMember(headDocRow),
  });
});

// 8. PUT /api/orgs/:orgId/license
app.put('/api/orgs/:orgId/license', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (user.role !== 'super_admin') {
    return sendError(res, 'Only the Platform Owner can modify clinic licenses.', 403, 'OWNER_ONLY');
  }
  const orgId = String(req.params.orgId);
  const org = fetchOrgById(orgId);
  if (!org) {
    return sendError(res, 'Clinic organization not found.', 404);
  }

  const body = req.body || {};
  const status =
    body.licenseStatus === 'active' || body.licenseStatus === 'suspended' || body.licenseStatus === 'expired'
      ? body.licenseStatus
      : org.licenseStatus;
  let plan: '6_months' | '1_year' | 'custom' =
    body.licensePlan === '6_months' || body.licensePlan === '1_year' || body.licensePlan === 'custom'
      ? body.licensePlan
      : org.licensePlan;
  let durationDays = Math.max(1, Math.min(36500, Number(body.durationDays) || org.licenseDurationDays));
  const mode = String(body.mode ?? 'status_only');

  const currentMs = nowMs();
  let nextExpiryMs = Number(org.licenseExpiryMs);
  if (mode === 'extend_current') {
    nextExpiryMs = Math.max(currentMs, nextExpiryMs) + durationDays * 86400 * 1000;
  } else if (mode === 'reset_from_today') {
    nextExpiryMs = currentMs + durationDays * 86400 * 1000;
  } else if (mode === 'set_exact_date') {
    const parsedExpiryMs = parseExactExpiryDateMs(body.exactExpiryDate, body.tzOffsetMinutes);
    if (parsedExpiryMs === null) {
      return sendError(res, 'Please select a valid calendar expiry date (YYYY-MM-DD).', 400, 'INVALID_EXPIRY_DATE');
    }
    nextExpiryMs = parsedExpiryMs;
    plan = 'custom';
    durationDays = Math.max(
      1,
      Math.min(36500, Math.ceil(Math.max(0, nextExpiryMs - currentMs) / (86400 * 1000)) || 1)
    );
  }
  const nextExpiryIso = new Date(nextExpiryMs).toISOString();

  db.prepare(`
    UPDATE organizations
    SET license_status = ?, license_plan = ?, license_duration_days = ?, license_expiry_date = ?, license_expiry_ms = ?, updated_at = ?
    WHERE id = ?
  `).run(status, plan, durationDays, nextExpiryIso, nextExpiryMs, nowIso(), orgId);

  return res.json({ organization: fetchOrgById(orgId) });
});

// 9. PUT /api/orgs/:orgId/settings
app.put('/api/orgs/:orgId/settings', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  const org = requireOrgAccess(res, user, orgId, true);
  if (!org) return;

  const settings = req.body?.clinicSettings;
  if (!settings || typeof settings !== 'object') {
    return sendError(res, 'clinicSettings object is required.', 400);
  }
  const clinicName = clampStr(settings.clinicName, 160, org.name);
  db.prepare('UPDATE organizations SET name = ?, clinic_settings_json = ?, updated_at = ? WHERE id = ?').run(
    clinicName,
    JSON.stringify(settings),
    nowIso(),
    orgId
  );

  return res.json({ organization: fetchOrgById(orgId) });
});

// 10. GET /api/orgs/:orgId/users
app.get('/api/orgs/:orgId/users', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  if (!requireOrgAccess(res, user, orgId, true)) return;

  const rows = db.prepare('SELECT * FROM users WHERE org_id = ? ORDER BY created_at ASC').all(orgId) as unknown as UserRow[];
  return res.json({ users: rows.map(serializeMember) });
});

// 11. POST /api/orgs/:orgId/users
app.post('/api/orgs/:orgId/users', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  if (!requireOrgAccess(res, user, orgId, true)) return;

  const body = req.body || {};
  const displayName = clampStr(body.displayName, 120);
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? '');
  const requestedRole = String(body.role ?? 'assistant');

  if (!displayName || !isValidEmail(email)) {
    return sendError(res, 'Please enter a valid full name and clinic email.', 400);
  }
  if (password.length < 8) {
    return sendError(res, 'Initial password must be at least 8 characters long.', 400);
  }

  const assignedRole = user.role === 'super_admin' && requestedRole === 'head_doctor' ? 'head_doctor' : 'assistant';

  const exists = db.prepare('SELECT id FROM users WHERE email = ? LIMIT 1').get(email);
  if (exists) {
    return sendError(res, 'A staff account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const newUid = `usr_${crypto.randomBytes(8).toString('hex')}`;
  const now = nowIso();
  db.prepare(`
    INSERT INTO users (id, org_id, email, display_name, password_hash, role, status, token_version, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(newUid, orgId, email, displayName, hashPassword(password), assignedRole, 'active', 1, user.id, now, now);

  const created = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(newUid) as unknown as UserRow;
  return res.status(201).json({ user: serializeMember(created) });
});

// 12. PUT /api/orgs/:orgId/users/:userId/status
app.put('/api/orgs/:orgId/users/:userId/status', (req, res) => {
  const actorUser = requireAuth(req, res);
  if (!actorUser) return;
  const orgId = String(req.params.orgId);
  const targetUid = String(req.params.userId);
  if (!requireOrgAccess(res, actorUser, orgId, true)) return;

  const target = db
    .prepare('SELECT * FROM users WHERE id = ? AND org_id = ? LIMIT 1')
    .get(targetUid, orgId) as unknown as UserRow | undefined;
  if (!target) {
    return sendError(res, 'Staff profile not found in this clinic.', 404);
  }
  if (target.id === actorUser.id || target.role === 'super_admin') {
    return sendError(res, 'Cannot disable your own or the Platform Owner account.', 403);
  }
  if (actorUser.role !== 'super_admin' && target.role !== 'assistant') {
    return sendError(res, 'Head Doctors can only manage Assistant Doctor profiles.', 403);
  }

  const status = req.body?.status === 'disabled' ? 'disabled' : 'active';
  const nextVersion = Number(target.token_version) + 1;
  db.prepare('UPDATE users SET status = ?, token_version = ?, updated_at = ? WHERE id = ? AND org_id = ?').run(
    status,
    nextVersion,
    nowIso(),
    targetUid,
    orgId
  );

  return res.json({ success: true, status });
});

// 13. PUT /api/orgs/:orgId/users/:userId/password
app.put('/api/orgs/:orgId/users/:userId/password', (req, res) => {
  const actorUser = requireAuth(req, res);
  if (!actorUser) return;
  const orgId = String(req.params.orgId);
  const targetUid = String(req.params.userId);
  if (!requireOrgAccess(res, actorUser, orgId, true)) return;

  const target = db
    .prepare('SELECT * FROM users WHERE id = ? AND org_id = ? LIMIT 1')
    .get(targetUid, orgId) as unknown as UserRow | undefined;
  if (!target) {
    return sendError(res, 'Staff profile not found in this clinic.', 404);
  }
  if (target.role === 'super_admin' && actorUser.role !== 'super_admin') {
    return sendError(res, 'Permission denied.', 403);
  }
  if (actorUser.role !== 'super_admin' && target.role !== 'assistant') {
    return sendError(res, 'Head Doctors can only reset passwords for Assistant Doctors.', 403);
  }

  const newPassword = String(req.body?.newPassword ?? '');
  if (newPassword.length < 8) {
    return sendError(res, 'New password must be at least 8 characters long.', 400);
  }

  const nextVersion = Number(target.token_version) + 1;
  db.prepare(
    'UPDATE users SET password_hash = ?, token_version = ?, updated_at = ? WHERE id = ? AND org_id = ?'
  ).run(hashPassword(newPassword), nextVersion, nowIso(), targetUid, orgId);

  return res.json({ success: true });
});

// 14. DELETE /api/orgs/:orgId/users/:userId
app.delete('/api/orgs/:orgId/users/:userId', (req, res) => {
  const actorUser = requireAuth(req, res);
  if (!actorUser) return;
  const orgId = String(req.params.orgId);
  const targetUid = String(req.params.userId);
  if (!requireOrgAccess(res, actorUser, orgId, true)) return;

  const target = db
    .prepare('SELECT * FROM users WHERE id = ? AND org_id = ? LIMIT 1')
    .get(targetUid, orgId) as unknown as UserRow | undefined;
  if (!target) {
    return sendError(res, 'Staff profile not found in this clinic.', 404);
  }
  if (target.id === actorUser.id || target.role === 'super_admin') {
    return sendError(res, 'Cannot remove your own or the Platform Owner account.', 403);
  }
  if (actorUser.role !== 'super_admin' && target.role !== 'assistant') {
    return sendError(res, 'Head Doctors can only remove Assistant Doctor profiles.', 403);
  }

  db.prepare('DELETE FROM users WHERE id = ? AND org_id = ?').run(targetUid, orgId);
  return res.json({ success: true });
});

// 15. GET /api/orgs/:orgId/bundle
app.get('/api/orgs/:orgId/bundle', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  const org = requireOrgAccess(res, user, orgId, false);
  if (!org) return;

  const bundle: Record<string, unknown> = {
    organization: org,
    patients: [] as unknown[],
    cases: [] as unknown[],
    appointments: [] as unknown[],
    inventory: [] as unknown[],
    invoices: [] as unknown[],
    expenses: [] as unknown[],
    serverTime: nowIso(),
  };

  const rows = db
    .prepare('SELECT collection_name, data_json FROM clinical_records WHERE org_id = ? ORDER BY created_at ASC')
    .all(orgId) as { collection_name: string; data_json: string }[];

  for (const row of rows) {
    if ((ALLOWED_COLLECTIONS as readonly string[]).includes(row.collection_name)) {
      try {
        const parsed = JSON.parse(row.data_json);
        if (parsed && typeof parsed === 'object') {
          (bundle[row.collection_name] as unknown[]).push(parsed);
        }
      } catch {
        // skip corrupted row
      }
    }
  }

  return res.json(bundle);
});

// 16. POST /api/orgs/:orgId/sync
app.post('/api/orgs/:orgId/sync', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  const org = requireOrgAccess(res, user, orgId, false);
  if (!org) return;

  const operations = req.body?.operations;
  if (!Array.isArray(operations)) {
    return sendError(res, 'operations array is required.', 400);
  }

  const isHeadDoctor = user.role === 'super_admin' || user.role === 'head_doctor';
  const isAssistant = !isHeadDoctor;
  const applied: string[] = [];
  const now = nowIso();

  const selectExisting = db.prepare(
    'SELECT * FROM clinical_records WHERE org_id = ? AND collection_name = ? AND record_id = ? LIMIT 1'
  );
  const insertRecord = db.prepare(`
    INSERT INTO clinical_records
    (org_id, collection_name, record_id, data_json, created_by, created_by_name, created_by_role, updated_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateRecord = db.prepare(`
    UPDATE clinical_records
    SET data_json = ?, updated_by = ?, updated_at = ?
    WHERE org_id = ? AND collection_name = ? AND record_id = ?
  `);
  const deleteRecord = db.prepare(
    'DELETE FROM clinical_records WHERE org_id = ? AND collection_name = ? AND record_id = ?'
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const op of operations) {
      if (!op || typeof op !== 'object') continue;
      const opId = String(op.id ?? '');
      const kind = String(op.kind ?? '');

      if (kind === 'settings') {
        if (!isHeadDoctor) {
          throw Object.assign(new Error('Permission denied: Only Head Doctors can modify organization settings.'), {
            status: 403,
          });
        }
        const settings = op.clinicSettings;
        if (!settings || typeof settings !== 'object') continue;
        const clinicName = clampStr(settings.clinicName, 160, org.name);
        db.prepare('UPDATE organizations SET name = ?, clinic_settings_json = ?, updated_at = ? WHERE id = ?').run(
          clinicName,
          JSON.stringify(settings),
          now,
          orgId
        );
        applied.push(opId);
        continue;
      }

      const col = String(op.collection ?? '') as AllowedCollection;
      if (!(ALLOWED_COLLECTIONS as readonly string[]).includes(col)) {
        throw Object.assign(new Error('Invalid clinical collection name.'), { status: 400 });
      }

      if (kind === 'delete') {
        if (!isHeadDoctor) {
          throw Object.assign(new Error('Permission denied: Only Head Doctors can delete clinic records.'), {
            status: 403,
          });
        }
        const recId = sanitizeId(op.recordId, col.slice(0, 3));
        deleteRecord.run(orgId, col, recId);
        applied.push(opId);
        continue;
      }

      if (kind === 'upsert') {
        const data = op.data;
        if (!data || typeof data !== 'object') continue;
        const recId = sanitizeId(op.recordId ?? data.id, col.slice(0, 3));

        const existingRow = selectExisting.get(orgId, col, recId) as
          | {
              data_json: string;
              created_by: string;
              created_by_name: string;
              created_by_role: string;
              created_at: string;
            }
          | undefined;

        if (!existingRow) {
          const stamped = {
            ...data,
            id: recId,
            orgId,
            createdBy: user.id,
            createdByName: user.display_name,
            createdByRole: user.role,
            updatedBy: user.id,
            createdAt: now,
            updatedAt: now,
          };
          insertRecord.run(
            orgId,
            col,
            recId,
            JSON.stringify(stamped),
            user.id,
            user.display_name,
            user.role,
            user.id,
            now,
            now
          );
          applied.push(opId);
          continue;
        }

        let existingData: Record<string, unknown> = {};
        try {
          existingData = JSON.parse(existingRow.data_json);
        } catch {
          existingData = {};
        }

        let merged: Record<string, unknown>;
        if (isAssistant && existingRow.created_by !== user.id) {
          if (col === 'cases') {
            merged = {
              ...existingData,
              followUps: Array.isArray(data.followUps) ? data.followUps : existingData.followUps ?? [],
              updatedBy: user.id,
              updatedAt: now,
            };
          } else if (col === 'appointments') {
            merged = { ...existingData };
            for (const allowedField of ['patientId', 'patientRegNo', 'patientType', 'status']) {
              if (allowedField in data) {
                merged[allowedField] = data[allowedField];
              }
            }
            merged.updatedBy = user.id;
            merged.updatedAt = now;
          } else {
            throw Object.assign(
              new Error('Permission denied: Assistant Doctors cannot modify existing records created by another doctor.'),
              { status: 403 }
            );
          }
        } else {
          merged = {
            ...data,
            id: recId,
            orgId,
            createdBy: existingRow.created_by,
            createdByName: existingRow.created_by_name,
            createdByRole: existingRow.created_by_role,
            createdAt: existingRow.created_at,
            updatedBy: user.id,
            updatedAt: now,
          };
        }

        updateRecord.run(JSON.stringify(merged), user.id, now, orgId, col, recId);
        applied.push(opId);
      }
    }

    db.exec('COMMIT');
  } catch (err: unknown) {
    db.exec('ROLLBACK');
    const customErr = err as { status?: number; message?: string };
    if (customErr.status) {
      return sendError(res, customErr.message || 'Sync operation rejected.', customErr.status, 'SYNC_REJECTED');
    }
    console.error('Sync error:', err);
    return sendError(res, 'Could not save clinic changes to the server database.', 500, 'SYNC_FAILED');
  }

  return res.json({ applied, serverTime: now });
});

// 17. POST /api/orgs/:orgId/restore
app.post('/api/orgs/:orgId/restore', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  const org = requireOrgAccess(res, user, orgId, true);
  if (!org) return;

  const dbData = req.body?.database;
  if (!dbData || typeof dbData !== 'object') {
    return sendError(res, 'database snapshot payload is required.', 400);
  }

  const now = nowIso();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (dbData.clinicSettings && typeof dbData.clinicSettings === 'object') {
      const clinicName = clampStr(dbData.clinicSettings.clinicName, 160, org.name);
      db.prepare('UPDATE organizations SET name = ?, clinic_settings_json = ?, updated_at = ? WHERE id = ?').run(
        clinicName,
        JSON.stringify(dbData.clinicSettings),
        now,
        orgId
      );
    }

    db.prepare('DELETE FROM clinical_records WHERE org_id = ?').run(orgId);

    const insStmt = db.prepare(`
      INSERT INTO clinical_records
      (org_id, collection_name, record_id, data_json, created_by, created_by_name, created_by_role, updated_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const col of ALLOWED_COLLECTIONS) {
      const list = dbData[col];
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const recId = sanitizeId(item.id, col.slice(0, 3));
        const stamped = {
          ...item,
          id: recId,
          orgId,
          createdBy: user.id,
          createdByName: user.display_name,
          createdByRole: user.role,
          updatedBy: user.id,
          createdAt: now,
          updatedAt: now,
        };
        insStmt.run(
          orgId,
          col,
          recId,
          JSON.stringify(stamped),
          user.id,
          user.display_name,
          user.role,
          user.id,
          now,
          now
        );
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Restore error:', err);
    return sendError(res, 'Could not restore clinic backup snapshot.', 500, 'RESTORE_FAILED');
  }

  return res.json({ success: true, serverTime: now });
});

// 18. GET /api/orgs/:orgId/backups
app.get('/api/orgs/:orgId/backups', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  if (!requireOrgAccess(res, user, orgId, true)) return;

  const rows = db
    .prepare('SELECT * FROM server_backups WHERE org_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(orgId) as Array<{
    id: string;
    org_id: string;
    label: string;
    snapshot_json: string;
    patient_count: number;
    case_count: number;
    appointment_count: number;
    invoice_count: number;
    expense_count: number;
    approx_size_bytes: number;
    created_by: string;
    created_by_name: string;
    created_at: string;
  }>;

  const backups = rows.map((row) => ({
    id: row.id,
    orgId: row.org_id,
    label: row.label,
    snapshot: JSON.parse(row.snapshot_json),
    patientCount: Number(row.patient_count),
    caseCount: Number(row.case_count),
    appointmentCount: Number(row.appointment_count),
    invoiceCount: Number(row.invoice_count),
    expenseCount: Number(row.expense_count),
    approxSizeBytes: Number(row.approx_size_bytes),
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
  }));

  return res.json({ backups });
});

// 19. POST /api/orgs/:orgId/backups
app.post('/api/orgs/:orgId/backups', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  if (!requireOrgAccess(res, user, orgId, true)) return;

  const snapshot = req.body?.snapshot;
  if (!snapshot || typeof snapshot !== 'object') {
    return sendError(res, 'snapshot object is required.', 400);
  }

  const snapshotJson = JSON.stringify(snapshot);
  const sizeBytes = Buffer.byteLength(snapshotJson, 'utf8');
  if (sizeBytes > 10 * 1024 * 1024) {
    return sendError(res, 'Snapshot exceeds the 10 MB server snapshot limit. Please use Local JSON Backup.', 413);
  }

  const backupId = `bkp_${crypto.randomBytes(8).toString('hex')}`;
  const label = clampStr(req.body?.label, 160, `Server Snapshot ${nowIso().slice(0, 16).replace('T', ' ')}`);
  const now = nowIso();

  const patientCount = Array.isArray(snapshot.patients) ? snapshot.patients.length : 0;
  const caseCount = Array.isArray(snapshot.cases) ? snapshot.cases.length : 0;
  const appointmentCount = Array.isArray(snapshot.appointments) ? snapshot.appointments.length : 0;
  const invoiceCount = Array.isArray(snapshot.invoices) ? snapshot.invoices.length : 0;
  const expenseCount = Array.isArray(snapshot.expenses) ? snapshot.expenses.length : 0;

  db.prepare(`
    INSERT INTO server_backups
    (id, org_id, label, snapshot_json, patient_count, case_count, appointment_count, invoice_count, expense_count, approx_size_bytes, created_by, created_by_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    backupId,
    orgId,
    label,
    snapshotJson,
    patientCount,
    caseCount,
    appointmentCount,
    invoiceCount,
    expenseCount,
    sizeBytes,
    user.id,
    user.display_name,
    now
  );

  return res.status(201).json({
    backup: {
      id: backupId,
      orgId,
      label,
      snapshot,
      patientCount,
      caseCount,
      appointmentCount,
      invoiceCount,
      expenseCount,
      approxSizeBytes: sizeBytes,
      createdBy: user.id,
      createdByName: user.display_name,
      createdAt: now,
    },
  });
});

// 20. DELETE /api/orgs/:orgId/backups/:backupId
app.delete('/api/orgs/:orgId/backups/:backupId', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const orgId = String(req.params.orgId);
  const backupId = String(req.params.backupId);
  if (!requireOrgAccess(res, user, orgId, true)) return;

  db.prepare('DELETE FROM server_backups WHERE id = ? AND org_id = ?').run(backupId, orgId);
  return res.json({ success: true });
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  sendError(res, 'API endpoint not found.', 404, 'NOT_FOUND');
});

// --- Frontend Serving (Vite Dev Middleware or Production Static Dist) ---

async function startServer() {
  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    // Unregister any stale dev service workers from earlier sessions so index.html is never served stale
    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(
        'self.addEventListener("install", () => self.skipWaiting());\n' +
          'self.addEventListener("activate", (e) => { e.waitUntil(self.registration.unregister().then(() => self.clients.matchAll()).then((cs) => cs.forEach((c) => c.navigate(c.url)))); });\n'
      );
    });

    app.use((req, res, next) => {
      if (req.method === 'GET' && (req.path === '/' || req.path.endsWith('.html'))) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Homeopathic Clinic server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
