import { AppDatabaseSchema, DriveBackupFile } from '../types';
import { getGoogleDriveClientId } from './runtimeConfig';
import {
  getDatabase,
  saveClinicSettings,
  validateAndParseBackupJson,
  saveDatabase
} from './storage';

const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const BACKUP_FOLDER_NAME = 'HomeoClinic_Backups';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export interface DriveConnectedProfile {
  email: string;
  displayName: string;
  photoURL?: string;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GisTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

// In-memory access token & profile cache ONLY (never written to localStorage or sessionStorage)
// Completely decoupled from Firebase Email/Password clinic login!
let cachedAccessToken: string | null = null;
let tokenExpiresAtMs = 0;
let cachedDriveProfile: DriveConnectedProfile | null = null;
let gisLoadPromise: Promise<void> | null = null;

const authListeners = new Set<{
  onAuthSuccess?: (user: DriveConnectedProfile, token: string) => void;
  onAuthFailure?: () => void;
}>();

function notifyListeners() {
  if (isSignedInToGoogle() && cachedDriveProfile && cachedAccessToken) {
    authListeners.forEach((l) => l.onAuthSuccess?.(cachedDriveProfile!, cachedAccessToken!));
  } else {
    authListeners.forEach((l) => l.onAuthFailure?.());
  }
}

export function isGoogleDriveConfigured(): boolean {
  return Boolean(getGoogleDriveClientId());
}

export function initGoogleAuth(
  onAuthSuccess?: (user: DriveConnectedProfile, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  const entry = { onAuthSuccess, onAuthFailure };
  authListeners.add(entry);

  if (isSignedInToGoogle() && cachedDriveProfile && cachedAccessToken) {
    onAuthSuccess?.(cachedDriveProfile, cachedAccessToken);
  } else {
    onAuthFailure?.();
  }

  return () => {
    authListeners.delete(entry);
  };
}

export function isSignedInToGoogle(): boolean {
  if (!cachedAccessToken) return false;
  if (tokenExpiresAtMs > 0 && Date.now() >= tokenExpiresAtMs) {
    cachedAccessToken = null;
    tokenExpiresAtMs = 0;
    return false;
  }
  return true;
}

export function getAccessToken(): string | null {
  return isSignedInToGoogle() ? cachedAccessToken : null;
}

export function getConnectedGoogleUser(): DriveConnectedProfile | null {
  return isSignedInToGoogle() ? cachedDriveProfile : null;
}

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Drive authorization requires a browser environment.'));
  }
  if (window.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_URL}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Could not load Google Identity Services script.')), {
        once: true
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google Identity Services. Check your internet connection or ad blocker.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

async function fetchDriveUserProfile(accessToken: string): Promise<DriveConnectedProfile> {
  try {
    const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.user) {
        return {
          email: data.user.emailAddress || 'Connected Google Drive',
          displayName: data.user.displayName || data.user.emailAddress || 'Google Drive Account',
          photoURL: data.user.photoLink || ''
        };
      }
    }
  } catch {
    // Non-fatal metadata fetch
  }
  return {
    email: 'Connected Google Drive',
    displayName: 'Google Drive Account'
  };
}

// Standalone Google Drive authorization (never touches or replaces the Email/Password clinic login!)
export async function signInWithGoogle(): Promise<{ user: DriveConnectedProfile; accessToken: string }> {
  if (!navigator.onLine) {
    throw new Error('You are currently offline. Please reconnect to the internet to connect Google Drive.');
  }

  const clientId = getGoogleDriveClientId();
  if (!clientId) {
    throw new Error(
      'Google Drive Backup is optional and not configured yet. Add your Google OAuth Client ID to config.json (googleDriveClientId) or VITE_GOOGLE_DRIVE_CLIENT_ID to enable it.'
    );
  }

  await loadGisScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Identity Services could not initialize in this browser.');
  }

  const tokenResult = await new Promise<GisTokenResponse>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error_description || `Google Drive authorization failed (${response.error}).`));
          return;
        }
        if (!response.access_token) {
          reject(new Error('Google Drive authorization did not return an access token.'));
          return;
        }
        resolve(response);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('Google Drive authorization window was closed before completing.'));
        } else if (err?.type === 'popup_failed_to_open') {
          reject(new Error('Browser blocked the Google Drive popup window. Please allow popups for this site.'));
        } else {
          reject(new Error(err?.message || 'Google Drive authorization was cancelled.'));
        }
      }
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  });

  const accessToken = tokenResult.access_token!;
  const expiresInSeconds = Number(tokenResult.expires_in || 3500);
  cachedAccessToken = accessToken;
  tokenExpiresAtMs = Date.now() + Math.max(60, expiresInSeconds - 60) * 1000;

  const profile = await fetchDriveUserProfile(accessToken);
  cachedDriveProfile = profile;
  notifyListeners();

  try {
    const database = await getDatabase();
    if (database?.clinicSettings) {
      const updatedSettings = {
        ...database.clinicSettings,
        driveConfig: {
          ...database.clinicSettings.driveConfig,
          isConnected: true,
          isDemoDrive: false,
          userEmail: profile.email,
          userName: profile.displayName,
          userPhoto: profile.photoURL || ''
        }
      };
      await saveClinicSettings(updatedSettings);
    }
  } catch {
    // Optional local cache metadata update
  }

  return { user: profile, accessToken };
}

export async function signOutFromGoogle(): Promise<void> {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  tokenExpiresAtMs = 0;
  cachedDriveProfile = null;
  notifyListeners();

  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke);
    } catch {
      // Ignore revoke network errors
    }
  }

  try {
    const database = await getDatabase();
    if (database?.clinicSettings) {
      const updatedSettings = {
        ...database.clinicSettings,
        driveConfig: {
          ...database.clinicSettings.driveConfig,
          isConnected: false,
          userEmail: '',
          userName: '',
          userPhoto: ''
        }
      };
      await saveClinicSettings(updatedSettings);
    }
  } catch {
    // Ignore local cache cleanup error
  }
}

export const requestGoogleAccessToken = signInWithGoogle;

function handleDriveHttpError(status: number, errorText: string, actionLabel: string): never {
  if (status === 401) {
    cachedAccessToken = null;
    tokenExpiresAtMs = 0;
    notifyListeners();
    throw new Error('Your Google Drive session has expired. Please reconnect Google Drive.');
  }
  if (status === 403) {
    throw new Error(`Google Drive permission denied while ${actionLabel}. Please reconnect and allow Drive file access.`);
  }
  throw new Error(`Google Drive error while ${actionLabel} (${status}): ${errorText}`);
}

// Get or create dedicated backup folder in Google Drive
async function getOrCreateDriveFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.folder' and name = '${BACKUP_FOLDER_NAME}' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );

  if (!searchRes.ok) {
    const errorText = await searchRes.text();
    handleDriveHttpError(searchRes.status, errorText, 'searching backup folder');
  }

  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'Automated backups for Homeopathic Clinic Management System'
    })
  });

  if (!createRes.ok) {
    const errorText = await createRes.text();
    handleDriveHttpError(createRes.status, errorText, 'creating backup folder');
  }

  const createData = await createRes.json();
  return createData.id;
}

// Perform Real Cloud Backup to Google Drive
export async function performGoogleDriveBackup(
  db?: AppDatabaseSchema,
  onProgress?: (msg: string, percent: number) => void
): Promise<{
  success: boolean;
  fileId: string;
  fileName: string;
  backupTime: string;
  isSimulated: boolean;
  needsAuth?: boolean;
  error?: string;
}> {
  try {
    if (!navigator.onLine) {
      return {
        success: false,
        fileId: '',
        fileName: '',
        backupTime: '',
        isSimulated: false,
        needsAuth: false,
        error: 'You are currently offline. All clinic records are safely stored locally and can be synced once online.'
      };
    }

    const token = getAccessToken();
    if (!token) {
      return {
        success: false,
        fileId: '',
        fileName: '',
        backupTime: '',
        isSimulated: false,
        needsAuth: true,
        error: 'Please connect Google Drive first to upload a backup snapshot.'
      };
    }

    onProgress?.('Preparing clinical database snapshot...', 20);
    const database = db || (await getDatabase());
    const now = new Date();
    const dateStamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 16);
    const fileName = `HomeoClinic_Backup_${dateStamp}.json`;
    const jsonContent = JSON.stringify(database, null, 2);

    onProgress?.('Locating HomeoClinic_Backups folder in Google Drive...', 45);
    const folderId = await getOrCreateDriveFolder(token);

    onProgress?.('Uploading snapshot to Google Drive...', 75);
    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const metadata = {
      name: fileName,
      mimeType: 'application/json',
      parents: [folderId],
      description: `HomeoClinic Backup with ${database.patients.length} patients, ${database.cases.length} cases.`
    };

    const multipartRequestBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json\r\n\r\n' +
      jsonContent +
      closeDelimiter;

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body: multipartRequestBody
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      handleDriveHttpError(uploadRes.status, errText, 'uploading backup file');
    }

    const uploadResult = await uploadRes.json();

    const settings = database.clinicSettings;
    if (settings?.driveConfig) {
      const updatedSettings = {
        ...settings,
        driveConfig: {
          ...settings.driveConfig,
          isConnected: true,
          isDemoDrive: false,
          userEmail: cachedDriveProfile?.email || settings.driveConfig.userEmail,
          userName: cachedDriveProfile?.displayName || settings.driveConfig.userName,
          userPhoto: cachedDriveProfile?.photoURL || settings.driveConfig.userPhoto,
          lastBackupTime: now.toISOString(),
          lastBackupFileId: uploadResult.id
        }
      };
      await saveClinicSettings(updatedSettings);
    }

    onProgress?.('Cloud backup completed successfully!', 100);
    return {
      success: true,
      fileId: uploadResult.id,
      fileName,
      backupTime: now.toISOString(),
      isSimulated: false
    };
  } catch (err: any) {
    const expired = !isSignedInToGoogle();
    return {
      success: false,
      fileId: '',
      fileName: '',
      backupTime: '',
      isSimulated: false,
      needsAuth: expired,
      error: err?.message || 'Unknown Google Drive backup error'
    };
  }
}

// Fetch list of available backup files from Google Drive
export async function fetchGoogleDriveBackups(): Promise<DriveBackupFile[]> {
  if (!navigator.onLine) {
    return [];
  }

  const token = getAccessToken();
  if (!token) {
    return [];
  }

  const query = encodeURIComponent(
    `mimeType = 'application/json' and name contains 'HomeoClinic_Backup_' and trashed = false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=createdTime desc&fields=files(id,name,size,createdTime,modifiedTime,description)`,
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  if (!res.ok) {
    const errorText = await res.text();
    handleDriveHttpError(res.status, errorText, 'listing backup snapshots');
  }

  const data = await res.json();
  return (data.files || []).map((f: any) => {
    const desc: string = f.description || '';
    const patientMatch = desc.match(/(\d+)\s+patients/i);
    const caseMatch = desc.match(/(\d+)\s+cases/i);
    const patientCount = patientMatch ? parseInt(patientMatch[1], 10) : 0;
    const caseCount = caseMatch ? parseInt(caseMatch[1], 10) : 0;

    return {
      id: f.id,
      name: f.name,
      size: parseInt(f.size || '0', 10),
      createdTime: f.createdTime,
      modifiedTime: f.modifiedTime,
      patientCount,
      caseCount,
      totalRecords: patientCount + caseCount
    };
  });
}

export const listGoogleDriveBackups = fetchGoogleDriveBackups;

// Restore a specific backup from Google Drive
export async function restoreGoogleDriveBackup(
  fileId: string,
  onProgress?: (msg: string, percent: number) => void
): Promise<AppDatabaseSchema | null> {
  if (!navigator.onLine) {
    throw new Error('You are currently offline. Please connect to the internet to restore from Google Drive.');
  }

  const token = getAccessToken();
  if (!token) {
    throw new Error('Please connect Google Drive before restoring a backup.');
  }

  onProgress?.('Downloading backup package from Google Drive...', 50);
  const downloadRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  if (!downloadRes.ok) {
    const errorText = await downloadRes.text();
    handleDriveHttpError(downloadRes.status, errorText, 'downloading backup file');
  }

  const rawJson = await downloadRes.text();
  const parsed = validateAndParseBackupJson(rawJson);
  await saveDatabase(parsed);
  onProgress?.('Backup restored successfully!', 100);
  return parsed;
}

// Delete a specific backup snapshot from Google Drive (must only be called after explicit user confirmation)
export async function deleteGoogleDriveBackup(fileId: string): Promise<void> {
  if (!navigator.onLine) {
    throw new Error('You are currently offline. Cannot delete Google Drive files while offline.');
  }

  const token = getAccessToken();
  if (!token) {
    throw new Error('Please connect Google Drive to manage Drive backups.');
  }

  const deleteRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  if (!deleteRes.ok && deleteRes.status !== 204) {
    const errorText = await deleteRes.text();
    handleDriveHttpError(deleteRes.status, errorText, 'deleting backup file');
  }
}

export const restoreFromGoogleDrive = restoreGoogleDriveBackup;
