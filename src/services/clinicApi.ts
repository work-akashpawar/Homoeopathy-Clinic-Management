import {
  ActiveActorContext,
  AppDatabaseSchema,
  Appointment,
  CaseRecord,
  ClinicLicenseHealth,
  ClinicOrganization,
  ClinicSettings,
  ClinicUserRole,
  Expense,
  InventoryItem,
  Invoice,
  LicensePlan,
  LicenseStatus,
  OfflineSyncOperation,
  OrgMember,
  Patient,
  RecordAuditMeta,
  ServerBackupRecord,
  ServerStatusResponse,
} from '../types';
import { INITIAL_DATABASE } from '../data/mockData';
import { getApiBaseUrl } from './runtimeConfig';

export type ClinicalCollectionName =
  | 'patients'
  | 'cases'
  | 'appointments'
  | 'inventory'
  | 'invoices'
  | 'expenses';

export type SyncStatusState = 'synced' | 'syncing' | 'offline' | 'error';

export class ClinicApiError extends Error {
  status: number;
  code: string;
  organization?: ClinicOrganization;

  constructor(message: string, status = 400, code = 'API_ERROR', organization?: ClinicOrganization) {
    super(message);
    this.name = 'ClinicApiError';
    this.status = status;
    this.code = code;
    this.organization = organization;
  }
}

// =========================================================================
// In-Memory Auth Token Store (Never stored in localStorage / sessionStorage)
// =========================================================================
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function clearAuthSession(): void {
  inMemoryAuthToken = null;
}

// =========================================================================
// RBAC & License Helpers (Preserved API Surface for All Clinical Modules)
// =========================================================================
export function isHeadDoctorOrAdmin(actor: ActiveActorContext | null): boolean {
  if (!actor) return false;
  return actor.effectiveRole === 'super_admin' || actor.effectiveRole === 'head_doctor';
}

export function canDeleteRecord(actor: ActiveActorContext | null): boolean {
  return isHeadDoctorOrAdmin(actor);
}

export function canEditRecord(
  actor: ActiveActorContext | null,
  record?: RecordAuditMeta | null
): boolean {
  if (!actor) return false;
  if (isHeadDoctorOrAdmin(actor)) return true;
  if (!record) return false;
  return Boolean(record.createdBy && record.createdBy === actor.uid);
}

export function canAddFollowUp(actor: ActiveActorContext | null): boolean {
  return Boolean(actor);
}

export function canEditOrgSettings(actor: ActiveActorContext | null): boolean {
  return isHeadDoctorOrAdmin(actor);
}

export function canManageTeam(actor: ActiveActorContext | null): boolean {
  return isHeadDoctorOrAdmin(actor);
}

export const LICENSE_EXPIRING_SOON_DAYS = 15;
export const LICENSE_CRITICAL_DAYS = 3;

export function isLicenseActive(org: ClinicOrganization | null): boolean {
  if (!org) return false;
  if (org.licenseStatus !== 'active') return false;
  return org.licenseExpiryMs > Date.now();
}

export function getLicenseDaysRemaining(org: ClinicOrganization | null): number {
  if (!org) return 0;
  const diff = org.licenseExpiryMs - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getClinicLicenseHealth(org: ClinicOrganization | null): ClinicLicenseHealth {
  if (!org) return 'expired';
  if (org.licenseStatus === 'suspended') return 'suspended';
  if (org.licenseStatus !== 'active' || org.licenseExpiryMs <= Date.now()) return 'expired';
  const daysLeft = getLicenseDaysRemaining(org);
  if (daysLeft <= LICENSE_CRITICAL_DAYS) return 'critical';
  if (daysLeft <= LICENSE_EXPIRING_SOON_DAYS) return 'expiring_soon';
  return 'active';
}

export function toLocalDateInputValue(input: number | string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntilCalendarDate(dateStr: string): number | null {
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const endOfDay = new Date(year, month - 1, day, 23, 59, 59, 999);
  if (
    endOfDay.getFullYear() !== year ||
    endOfDay.getMonth() !== month - 1 ||
    endOfDay.getDate() !== day
  ) {
    return null;
  }
  return Math.ceil((endOfDay.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

export function formatCalendarExpiryDate(org: ClinicOrganization | null): string {
  if (!org) return '—';
  const date = new Date(org.licenseExpiryMs || org.licenseExpiryDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function generateStrongPassword(length = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

// =========================================================================
// Core HTTP REST Client
// =========================================================================
async function apiRequest<T>(
  endpoint: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    auth?: boolean;
  } = {}
): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const base = getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${base}${normalizedEndpoint}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth && inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ClinicApiError(
      'Unable to reach the clinic server. Working offline until connection is restored.',
      0,
      'NETWORK_OFFLINE'
    );
  }

  let data: Record<string, unknown> = {};
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!response.ok) {
        throw new ClinicApiError(
          `Server returned unexpected response (HTTP ${response.status}). Check your server API setup.`,
          response.status,
          'INVALID_RESPONSE'
        );
      }
    }
  }

  if (!response.ok) {
    throw new ClinicApiError(
      String(data.error || `Request failed with status ${response.status}`),
      response.status,
      String(data.code || 'API_ERROR'),
      data.organization as ClinicOrganization | undefined
    );
  }

  return data as T;
}

// =========================================================================
// Per-Organization IndexedDB Offline Cache + Durable Outbox Queue
// =========================================================================
const IDB_NAME = 'homeo_clinic_standalone_v1';
const IDB_VERSION = 1;
const STORE_BUNDLES = 'org_bundles';
const STORE_OUTBOX = 'sync_outbox';

function openClinicIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BUNDLES)) {
        db.createObjectStore(STORE_BUNDLES, { keyPath: 'orgId' });
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        const store = db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
        store.createIndex('orgId', 'orgId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveOrgOfflineCache(orgId: string, database: AppDatabaseSchema): Promise<void> {
  try {
    const db = await openClinicIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BUNDLES, 'readwrite');
      tx.objectStore(STORE_BUNDLES).put({
        orgId,
        database,
        cachedAt: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal in private browsing modes
  }
}

export async function loadOrgOfflineCache(orgId: string): Promise<AppDatabaseSchema | null> {
  try {
    const db = await openClinicIdb();
    const record = await new Promise<{ database?: AppDatabaseSchema } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_BUNDLES, 'readonly');
      const req = tx.objectStore(STORE_BUNDLES).get(orgId);
      req.onsuccess = () => resolve(req.result as { database?: AppDatabaseSchema } | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record?.database || null;
  } catch {
    return null;
  }
}

export async function enqueueOfflineOps(ops: OfflineSyncOperation[]): Promise<void> {
  if (ops.length === 0) return;
  try {
    const db = await openClinicIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_OUTBOX, 'readwrite');
      const store = tx.objectStore(STORE_OUTBOX);
      for (const op of ops) {
        store.put(op);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota errors
  }
}

export async function getOfflineQueue(orgId: string): Promise<OfflineSyncOperation[]> {
  try {
    const db = await openClinicIdb();
    const rows = await new Promise<OfflineSyncOperation[]>((resolve, reject) => {
      const tx = db.transaction(STORE_OUTBOX, 'readonly');
      const index = tx.objectStore(STORE_OUTBOX).index('orgId');
      const req = index.getAll(orgId);
      req.onsuccess = () => resolve((req.result as OfflineSyncOperation[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  } catch {
    return [];
  }
}

export async function removeOfflineOps(opIds: string[]): Promise<void> {
  if (opIds.length === 0) return;
  try {
    const db = await openClinicIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_OUTBOX, 'readwrite');
      const store = tx.objectStore(STORE_OUTBOX);
      for (const id of opIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function clearOrgOfflineQueue(orgId: string): Promise<void> {
  const pending = await getOfflineQueue(orgId);
  await removeOfflineOps(pending.map((p) => p.id));
}

export async function getPendingQueueCount(orgId: string): Promise<number> {
  const q = await getOfflineQueue(orgId);
  return q.length;
}

// =========================================================================
// Auth & Server Status Endpoints
// =========================================================================
interface ServerActorPayload {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'head_doctor' | 'assistant';
  status: 'active' | 'disabled';
  orgId: string;
  orgName: string;
  isSuperAdmin: boolean;
}

function toActorContext(raw: ServerActorPayload): ActiveActorContext {
  const isSuperAdmin = Boolean(raw.isSuperAdmin || raw.role === 'super_admin');
  return {
    uid: raw.uid,
    email: raw.email,
    displayName: raw.displayName,
    orgId: raw.orgId,
    orgName: raw.orgName,
    role: isSuperAdmin ? 'head_doctor' : raw.role === 'head_doctor' ? 'head_doctor' : 'assistant',
    isSuperAdmin,
    effectiveRole: isSuperAdmin ? 'super_admin' : raw.role,
  };
}

export interface AuthSessionResult {
  actor: ActiveActorContext;
  organization: ClinicOrganization;
  allOrganizations: ClinicOrganization[];
}

export async function fetchServerStatus(): Promise<ServerStatusResponse> {
  return apiRequest<ServerStatusResponse>('/status', { method: 'GET', auth: false });
}

export async function bootstrapPlatformOwner(params: {
  ownerName: string;
  email: string;
  password: string;
  clinicName: string;
  currencySymbol: string;
  includeDemoData: boolean;
}): Promise<AuthSessionResult> {
  const payload = await apiRequest<{
    token: string;
    actor: ServerActorPayload;
    organization: ClinicOrganization;
    allOrganizations: ClinicOrganization[];
  }>('/auth/bootstrap', {
    method: 'POST',
    auth: false,
    body: {
      ownerName: params.ownerName,
      email: params.email,
      password: params.password,
      clinicName: params.clinicName,
      currencySymbol: params.currencySymbol,
      seedData: params.includeDemoData ? INITIAL_DATABASE : undefined,
    },
  });

  setAuthToken(payload.token);
  return {
    actor: toActorContext(payload.actor),
    organization: payload.organization,
    allOrganizations: payload.allOrganizations || [payload.organization],
  };
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const payload = await apiRequest<{
    token: string;
    actor: ServerActorPayload;
    organization: ClinicOrganization;
    allOrganizations: ClinicOrganization[];
  }>('/auth/login', {
    method: 'POST',
    auth: false,
    body: { email: email.trim().toLowerCase(), password },
  });

  setAuthToken(payload.token);
  return {
    actor: toActorContext(payload.actor),
    organization: payload.organization,
    allOrganizations: payload.allOrganizations || [payload.organization],
  };
}

export async function fetchCurrentSession(preferredOrgId?: string): Promise<AuthSessionResult> {
  const query = preferredOrgId ? `?orgId=${encodeURIComponent(preferredOrgId)}` : '';
  const payload = await apiRequest<{
    actor: ServerActorPayload;
    organization: ClinicOrganization;
    allOrganizations: ClinicOrganization[];
  }>(`/auth/me${query}`, { method: 'GET', auth: true });

  return {
    actor: toActorContext(payload.actor),
    organization: payload.organization,
    allOrganizations: payload.allOrganizations || [payload.organization],
  };
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const payload = await apiRequest<{ token: string; message: string }>('/auth/change-password', {
    method: 'POST',
    auth: true,
    body: { currentPassword, newPassword },
  });
  if (payload.token) {
    setAuthToken(payload.token);
  }
}

// =========================================================================
// Organizations & Licensing (Platform Owner)
// =========================================================================
export async function listAllOrganizations(): Promise<ClinicOrganization[]> {
  const res = await apiRequest<{ organizations: ClinicOrganization[] }>('/orgs', {
    method: 'GET',
    auth: true,
  });
  return res.organizations || [];
}

export async function createClinicOrganization(params: {
  name: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
  licensePlan: LicensePlan | 'exact_date';
  customDays?: number;
  exactExpiryDate?: string;
  tzOffsetMinutes?: number;
  currencySymbol?: string;
}): Promise<{ organization: ClinicOrganization; headDoctor: OrgMember }> {
  const payload = {
    ...params,
    tzOffsetMinutes:
      params.exactExpiryDate !== undefined
        ? params.tzOffsetMinutes ?? new Date().getTimezoneOffset()
        : params.tzOffsetMinutes,
  };
  return apiRequest<{ organization: ClinicOrganization; headDoctor: OrgMember }>('/orgs', {
    method: 'POST',
    auth: true,
    body: payload,
  });
}

export async function updateOrganizationLicense(
  orgId: string,
  params: {
    licenseStatus: LicenseStatus;
    licensePlan: LicensePlan;
    durationDays: number;
    mode: 'extend_current' | 'reset_from_today' | 'set_exact_date' | 'status_only';
    exactExpiryDate?: string;
    tzOffsetMinutes?: number;
  }
): Promise<ClinicOrganization> {
  const payload = {
    ...params,
    tzOffsetMinutes:
      params.mode === 'set_exact_date'
        ? params.tzOffsetMinutes ?? new Date().getTimezoneOffset()
        : params.tzOffsetMinutes,
  };
  const res = await apiRequest<{ organization: ClinicOrganization }>(
    `/orgs/${encodeURIComponent(orgId)}/license`,
    {
      method: 'PUT',
      auth: true,
      body: payload,
    }
  );
  return res.organization;
}

export async function saveOrgClinicSettings(
  orgId: string,
  settings: ClinicSettings
): Promise<ClinicOrganization | null> {
  const op: OfflineSyncOperation = {
    id: `op_settings_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    orgId,
    kind: 'settings',
    clinicSettings: settings,
    queuedAt: new Date().toISOString(),
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    await enqueueOfflineOps([op]);
    return null;
  }

  try {
    const res = await apiRequest<{ organization: ClinicOrganization }>(
      `/orgs/${encodeURIComponent(orgId)}/settings`,
      {
        method: 'PUT',
        auth: true,
        body: { clinicSettings: settings },
      }
    );
    return res.organization;
  } catch (err) {
    if (err instanceof ClinicApiError && err.code === 'NETWORK_OFFLINE') {
      await enqueueOfflineOps([op]);
      return null;
    }
    throw err;
  }
}

// =========================================================================
// Clinic Staff / Team Profiles (Head Doctor & Platform Owner)
// =========================================================================
export async function listOrgMembers(orgId: string): Promise<OrgMember[]> {
  const res = await apiRequest<{ users: OrgMember[] }>(
    `/orgs/${encodeURIComponent(orgId)}/users`,
    { method: 'GET', auth: true }
  );
  return res.users || [];
}

export async function createOrgUser(
  orgId: string,
  params: {
    displayName: string;
    email: string;
    password: string;
    role: ClinicUserRole;
  }
): Promise<OrgMember> {
  const res = await apiRequest<{ user: OrgMember }>(
    `/orgs/${encodeURIComponent(orgId)}/users`,
    {
      method: 'POST',
      auth: true,
      body: params,
    }
  );
  return res.user;
}

export async function updateOrgMemberStatus(
  orgId: string,
  uid: string,
  status: 'active' | 'disabled'
): Promise<void> {
  await apiRequest(
    `/orgs/${encodeURIComponent(orgId)}/users/${encodeURIComponent(uid)}/status`,
    {
      method: 'PUT',
      auth: true,
      body: { status },
    }
  );
}

export async function resetOrgUserPassword(
  orgId: string,
  uid: string,
  newPassword: string
): Promise<void> {
  await apiRequest(
    `/orgs/${encodeURIComponent(orgId)}/users/${encodeURIComponent(uid)}/password`,
    {
      method: 'PUT',
      auth: true,
      body: { newPassword },
    }
  );
}

export async function removeOrgMember(orgId: string, uid: string): Promise<void> {
  await apiRequest(
    `/orgs/${encodeURIComponent(orgId)}/users/${encodeURIComponent(uid)}`,
    {
      method: 'DELETE',
      auth: true,
    }
  );
}

// =========================================================================
// Clinical Data Bundle & Offline-First Sync Engine
// =========================================================================
export interface OrgBundleResponse {
  organization: ClinicOrganization;
  database: AppDatabaseSchema;
  serverTime: string;
}

export async function fetchOrgBundle(orgId: string): Promise<OrgBundleResponse> {
  const raw = await apiRequest<{
    organization: ClinicOrganization;
    patients: Patient[];
    cases: CaseRecord[];
    appointments: Appointment[];
    inventory: InventoryItem[];
    invoices: Invoice[];
    expenses: Expense[];
    serverTime: string;
  }>(`/orgs/${encodeURIComponent(orgId)}/bundle`, {
    method: 'GET',
    auth: true,
  });

  const mergedSettings: ClinicSettings = {
    ...INITIAL_DATABASE.clinicSettings,
    ...(raw.organization?.clinicSettings || {}),
    driveConfig: {
      ...INITIAL_DATABASE.clinicSettings.driveConfig,
      ...(raw.organization?.clinicSettings?.driveConfig || {}),
    },
  };

  const database: AppDatabaseSchema = {
    version: '3.0.0',
    timestamp: raw.serverTime || new Date().toISOString(),
    clinicSettings: mergedSettings,
    patients: Array.isArray(raw.patients) ? raw.patients : [],
    cases: Array.isArray(raw.cases) ? raw.cases : [],
    appointments: Array.isArray(raw.appointments) ? raw.appointments : [],
    inventory: Array.isArray(raw.inventory) ? raw.inventory : [],
    invoices: Array.isArray(raw.invoices) ? raw.invoices : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
  };

  await saveOrgOfflineCache(orgId, database);
  return {
    organization: raw.organization,
    database,
    serverTime: raw.serverTime,
  };
}

export function diffCollectionToOperations<T extends { id: string } & RecordAuditMeta>(
  orgId: string,
  colName: ClinicalCollectionName,
  prevItems: T[],
  nextItems: T[],
  actor: ActiveActorContext
): OfflineSyncOperation[] {
  const prevMap = new Map(prevItems.map((i) => [i.id, i]));
  const nextMap = new Map(nextItems.map((i) => [i.id, i]));
  const ops: OfflineSyncOperation[] = [];
  const now = new Date().toISOString();

  // Upserts (new or modified)
  for (const [id, nextItem] of nextMap.entries()) {
    const prevItem = prevMap.get(id);
    if (!prevItem) {
      ops.push({
        id: `op_up_${colName}_${id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orgId,
        kind: 'upsert',
        collection: colName,
        recordId: id,
        data: {
          ...nextItem,
          orgId,
          createdBy: nextItem.createdBy || actor.uid,
          createdByName: nextItem.createdByName || actor.displayName,
          createdByRole: nextItem.createdByRole || actor.effectiveRole,
          updatedBy: actor.uid,
        } as unknown as Record<string, unknown>,
        queuedAt: now,
      });
    } else if (JSON.stringify(prevItem) !== JSON.stringify(nextItem)) {
      ops.push({
        id: `op_up_${colName}_${id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orgId,
        kind: 'upsert',
        collection: colName,
        recordId: id,
        data: {
          ...nextItem,
          orgId,
          updatedBy: actor.uid,
        } as unknown as Record<string, unknown>,
        queuedAt: now,
      });
    }
  }

  // Deletes (Head Doctor / Owner only)
  if (isHeadDoctorOrAdmin(actor)) {
    for (const id of prevMap.keys()) {
      if (!nextMap.has(id)) {
        ops.push({
          id: `op_del_${colName}_${id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          orgId,
          kind: 'delete',
          collection: colName,
          recordId: id,
          queuedAt: now,
        });
      }
    }
  }

  return ops;
}

export async function flushOfflineQueue(
  orgId: string
): Promise<{ flushedCount: number; remainingCount: number; offline: boolean }> {
  const queue = await getOfflineQueue(orgId);
  if (queue.length === 0) {
    return { flushedCount: 0, remainingCount: 0, offline: false };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { flushedCount: 0, remainingCount: queue.length, offline: true };
  }

  try {
    const res = await apiRequest<{ applied: string[]; serverTime: string }>(
      `/orgs/${encodeURIComponent(orgId)}/sync`,
      {
        method: 'POST',
        auth: true,
        body: { operations: queue },
      }
    );

    const appliedIds = Array.isArray(res.applied) ? res.applied : queue.map((q) => q.id);
    await removeOfflineOps(appliedIds);
    const remaining = await getOfflineQueue(orgId);
    return {
      flushedCount: appliedIds.length,
      remainingCount: remaining.length,
      offline: false,
    };
  } catch (err) {
    if (err instanceof ClinicApiError && err.code === 'NETWORK_OFFLINE') {
      return { flushedCount: 0, remainingCount: queue.length, offline: true };
    }
    throw err;
  }
}

export async function syncCollectionChanges<T extends { id: string } & RecordAuditMeta>(
  orgId: string,
  colName: ClinicalCollectionName,
  prevItems: T[],
  nextItems: T[],
  actor: ActiveActorContext
): Promise<{ queuedOffline: boolean }> {
  const ops = diffCollectionToOperations(orgId, colName, prevItems, nextItems, actor);
  if (ops.length === 0) return { queuedOffline: false };

  await enqueueOfflineOps(ops);
  const result = await flushOfflineQueue(orgId);
  return { queuedOffline: result.offline || result.remainingCount > 0 };
}

// =========================================================================
// Full Database Restore & Server-Side Backup Snapshots
// =========================================================================
export async function restoreOrganizationDatabase(
  orgId: string,
  database: AppDatabaseSchema
): Promise<void> {
  await apiRequest(`/orgs/${encodeURIComponent(orgId)}/restore`, {
    method: 'POST',
    auth: true,
    body: { database },
  });
  await clearOrgOfflineQueue(orgId);
  await saveOrgOfflineCache(orgId, database);
}

export async function createServerBackupSnapshot(
  orgId: string,
  database: AppDatabaseSchema,
  _actor?: ActiveActorContext,
  customLabel?: string
): Promise<ServerBackupRecord> {
  const res = await apiRequest<{ backup: ServerBackupRecord }>(
    `/orgs/${encodeURIComponent(orgId)}/backups`,
    {
      method: 'POST',
      auth: true,
      body: {
        label: customLabel?.trim() || undefined,
        snapshot: database,
      },
    }
  );
  return res.backup;
}

export async function listServerBackupSnapshots(orgId: string): Promise<ServerBackupRecord[]> {
  const res = await apiRequest<{ backups: ServerBackupRecord[] }>(
    `/orgs/${encodeURIComponent(orgId)}/backups`,
    {
      method: 'GET',
      auth: true,
    }
  );
  return res.backups || [];
}

export async function deleteServerBackupSnapshot(
  orgId: string,
  backupId: string
): Promise<void> {
  await apiRequest(
    `/orgs/${encodeURIComponent(orgId)}/backups/${encodeURIComponent(backupId)}`,
    {
      method: 'DELETE',
      auth: true,
    }
  );
}
