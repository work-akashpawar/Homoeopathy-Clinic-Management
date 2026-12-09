import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Cloud,
  Database,
  Download,
  Upload,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  CheckCircle,
  FileText,
  X,
  Clock,
  HardDrive,
  Check,
  Trash2,
  LogOut,
  WifiOff,
  Server,
  Info
} from 'lucide-react';
import {
  ActiveActorContext,
  AppDatabaseSchema,
  DriveBackupFile,
  ClinicSettings,
  ServerBackupRecord
} from '../types';
import {
  initGoogleAuth,
  signInWithGoogle,
  signOutFromGoogle,
  getConnectedGoogleUser,
  performGoogleDriveBackup,
  fetchGoogleDriveBackups,
  restoreGoogleDriveBackup,
  deleteGoogleDriveBackup,
  isSignedInToGoogle,
  isGoogleDriveConfigured,
  DriveConnectedProfile
} from '../services/googleDrive';
import {
  createServerBackupSnapshot,
  listServerBackupSnapshots,
  deleteServerBackupSnapshot
} from '../services/clinicApi';
import {
  exportDatabaseJson,
  importDatabaseJson,
  clearAndResetDatabase,
  saveSettings
} from '../services/storage';

interface GoogleDriveVaultModalProps {
  database: AppDatabaseSchema;
  isOpen: boolean;
  onClose: () => void;
  onDatabaseRestored: (newDb: AppDatabaseSchema) => void;
  onSettingsUpdated: (newSettings: ClinicSettings) => void;
  canRestoreOrReset?: boolean;
  organizationId?: string;
  actor?: ActiveActorContext | null;
}

type BackupSectionTab = 'server' | 'local' | 'drive';

type PendingConfirmation =
  | { type: 'restore_server'; backup: ServerBackupRecord }
  | { type: 'delete_server'; backup: ServerBackupRecord }
  | { type: 'restore_drive'; file: DriveBackupFile }
  | { type: 'delete_drive'; file: DriveBackupFile }
  | { type: 'import_local'; fileName: string; jsonText: string }
  | { type: 'factory_reset' }
  | null;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const GoogleDriveVaultModal: React.FC<GoogleDriveVaultModalProps> = ({
  database,
  isOpen,
  onClose,
  onDatabaseRestored,
  onSettingsUpdated,
  canRestoreOrReset = true,
  organizationId,
  actor
}) => {
  const [activeSection, setActiveSection] = useState<BackupSectionTab>('server');

  // Server Backup Snapshots State
  const [serverBackups, setServerBackups] = useState<ServerBackupRecord[]>([]);
  const [isLoadingServerBackups, setIsLoadingServerBackups] = useState(false);
  const [isCreatingServerBackup, setIsCreatingServerBackup] = useState(false);
  const [deletingServerBackupId, setDeletingServerBackupId] = useState<string | null>(null);
  const [serverBackupLabel, setServerBackupLabel] = useState('');

  // Optional Google Drive State
  const driveConfigured = isGoogleDriveConfigured();
  const [isSignedIn, setIsSignedIn] = useState<boolean>(isSignedInToGoogle());
  const [googleUser, setGoogleUser] = useState<DriveConnectedProfile | null>(getConnectedGoogleUser());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isBackingUpDrive, setIsBackingUpDrive] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [isFetchingDriveBackups, setIsFetchingDriveBackups] = useState(false);
  const [backupFiles, setBackupFiles] = useState<DriveBackupFile[]>([]);

  // Shared UI State
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Drive Auto-Sync & Retention Settings
  const [autoSyncSchedule, setAutoSyncSchedule] = useState(
    database.clinicSettings.driveConfig?.autoSyncSchedule || '1_hour'
  );
  const [autoSyncIntervalMinutes, setAutoSyncIntervalMinutes] = useState(
    database.clinicSettings.driveConfig?.autoSyncIntervalMinutes || 60
  );
  const [retentionDays, setRetentionDays] = useState(
    database.clinicSettings.driveConfig?.retentionDays || 30
  );
  const [retentionVersions, setRetentionVersions] = useState(
    database.clinicSettings.driveConfig?.retentionVersions || 30
  );
  const [isConfigSaved, setIsConfigSaved] = useState(false);

  const loadServerBackups = useCallback(async () => {
    if (!organizationId || !canRestoreOrReset) {
      setServerBackups([]);
      return;
    }
    setIsLoadingServerBackups(true);
    try {
      const items = await listServerBackupSnapshots(organizationId);
      setServerBackups(items);
    } catch (err: any) {
      console.error('Error loading server backups:', err);
      setStatusMessage({
        text: err?.message || 'Unable to load server backup snapshots.',
        type: 'error'
      });
    } finally {
      setIsLoadingServerBackups(false);
    }
  }, [organizationId, canRestoreOrReset]);

  const loadDriveBackups = useCallback(async () => {
    if (!isSignedInToGoogle()) {
      setBackupFiles([]);
      return;
    }
    setIsFetchingDriveBackups(true);
    try {
      const files = await fetchGoogleDriveBackups();
      setBackupFiles(files);
    } catch (err: any) {
      console.error('Error fetching Drive backups:', err);
      if (!isSignedInToGoogle()) {
        setIsSignedIn(false);
      }
      setStatusMessage({
        text: err?.message || 'Unable to load Google Drive snapshots.',
        type: 'error'
      });
    } finally {
      setIsFetchingDriveBackups(false);
    }
  }, []);

  // Synchronize in-memory Google Drive state (never affects clinic Email/Password session)
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => {
        setGoogleUser(user);
        setIsSignedIn(true);
      },
      () => {
        setGoogleUser(getConnectedGoogleUser());
        setIsSignedIn(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Load backups when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage(null);
    const signed = isSignedInToGoogle();
    setIsSignedIn(signed);
    setGoogleUser(getConnectedGoogleUser());

    if (organizationId && canRestoreOrReset) {
      void loadServerBackups();
    }
    if (signed) {
      void loadDriveBackups();
    } else {
      setBackupFiles([]);
    }
  }, [isOpen, organizationId, canRestoreOrReset, loadServerBackups, loadDriveBackups]);

  if (!isOpen) return null;

  const isOffline = !navigator.onLine;

  // =========================================================================
  // Server Backup Actions
  // =========================================================================
  const handleCreateServerBackup = async () => {
    if (!organizationId || !actor || !canRestoreOrReset) {
      setStatusMessage({
        text: 'Only Head Doctors or Platform Owners can create server backup snapshots.',
        type: 'error'
      });
      return;
    }
    if (isOffline) {
      setStatusMessage({
        text: 'You are offline. Use Local JSON Export for an offline backup, or reconnect to save a server snapshot.',
        type: 'info'
      });
      return;
    }
    setIsCreatingServerBackup(true);
    setStatusMessage(null);
    try {
      const created = await createServerBackupSnapshot(
        organizationId,
        database,
        actor,
        serverBackupLabel
      );
      setServerBackupLabel('');
      setServerBackups((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
      setStatusMessage({
        text: `Server snapshot "${created.label}" saved (${created.patientCount} patients, ${created.caseCount} cases).`,
        type: 'success'
      });
    } catch (err: any) {
      setStatusMessage({
        text: err?.message || 'Could not create server backup snapshot.',
        type: 'error'
      });
    } finally {
      setIsCreatingServerBackup(false);
    }
  };

  // =========================================================================
  // Optional Google Drive Actions
  // =========================================================================
  const handleSaveBackupConfig = async () => {
    const updatedSettings: ClinicSettings = {
      ...database.clinicSettings,
      driveConfig: {
        ...database.clinicSettings.driveConfig,
        isDemoDrive: false,
        autoSyncSchedule,
        autoSyncIntervalMinutes,
        retentionDays,
        retentionVersions
      }
    };
    await saveSettings(updatedSettings);
    onSettingsUpdated(updatedSettings);
    setIsConfigSaved(true);
    setTimeout(() => setIsConfigSaved(false), 2500);
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setStatusMessage({ text: 'Opening Google Drive authorization window...', type: 'info' });
    try {
      const { user } = await signInWithGoogle();
      setGoogleUser(user);
      setIsSignedIn(true);

      if (canRestoreOrReset) {
        const updatedSettings: ClinicSettings = {
          ...database.clinicSettings,
          driveConfig: {
            ...database.clinicSettings.driveConfig,
            isConnected: true,
            isDemoDrive: false,
            userEmail: user.email || '',
            userName: user.displayName || '',
            userPhoto: user.photoURL || ''
          }
        };
        await saveSettings(updatedSettings);
        onSettingsUpdated(updatedSettings);
      }

      setStatusMessage({
        text: `Connected to Google Drive as ${user.email || user.displayName}. Your clinic login remains separate.`,
        type: 'success'
      });
      await loadDriveBackups();
    } catch (err: any) {
      setIsSignedIn(false);
      setStatusMessage({
        text: err?.message || 'Google Drive authorization did not complete. Please try again.',
        type: 'error'
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutFromGoogle();
      setIsSignedIn(false);
      setGoogleUser(null);
      setBackupFiles([]);

      if (canRestoreOrReset) {
        const updatedSettings: ClinicSettings = {
          ...database.clinicSettings,
          driveConfig: {
            ...database.clinicSettings.driveConfig,
            isConnected: false,
            userEmail: '',
            userName: '',
            userPhoto: ''
          }
        };
        await saveSettings(updatedSettings);
        onSettingsUpdated(updatedSettings);
      }

      setStatusMessage({
        text: 'Disconnected from Google Drive. Your clinic session and server database remain unaffected.',
        type: 'info'
      });
    } catch (err: any) {
      setStatusMessage({
        text: `Disconnect error: ${err?.message || 'Unknown error'}`,
        type: 'error'
      });
    }
  };

  const handleDriveBackup = async () => {
    if (!isSignedInToGoogle()) {
      setIsSignedIn(false);
      setStatusMessage({
        text: 'Please connect Google Drive first to upload a backup snapshot.',
        type: 'info'
      });
      return;
    }

    setIsBackingUpDrive(true);
    setStatusMessage(null);
    try {
      const result = await performGoogleDriveBackup(database);
      if (result.success) {
        setStatusMessage({
          text: `Backup uploaded to Google Drive (${result.fileName})`,
          type: 'success'
        });

        if (canRestoreOrReset) {
          const updatedSettings: ClinicSettings = {
            ...database.clinicSettings,
            driveConfig: {
              ...database.clinicSettings.driveConfig,
              lastBackupTime: result.backupTime,
              lastBackupFileId: result.fileId,
              isConnected: true,
              isDemoDrive: false
            }
          };
          await saveSettings(updatedSettings);
          onSettingsUpdated(updatedSettings);
        }

        await loadDriveBackups();
      } else {
        if (result.needsAuth) {
          setIsSignedIn(false);
        }
        setStatusMessage({
          text: result.error || 'Backup could not be completed.',
          type: 'error'
        });
      }
    } catch (err: any) {
      setStatusMessage({ text: `Backup failed: ${err?.message || 'Unknown error'}`, type: 'error' });
    } finally {
      setIsBackingUpDrive(false);
    }
  };

  // =========================================================================
  // Confirmed Destructive / Restore Action Executor
  // =========================================================================
  const handleExecuteConfirmedAction = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.type === 'restore_server') {
      setIsRestoring(true);
      setStatusMessage(null);
      try {
        onDatabaseRestored(action.backup.snapshot);
        setStatusMessage({
          text: `Restoring clinic records from server snapshot "${action.backup.label}"...`,
          type: 'success'
        });
      } catch (err: any) {
        setStatusMessage({
          text: `Restore failed: ${err?.message || 'Unknown error'}`,
          type: 'error'
        });
      } finally {
        setIsRestoring(false);
      }
      return;
    }

    if (action.type === 'delete_server') {
      if (!organizationId) return;
      setDeletingServerBackupId(action.backup.id);
      setStatusMessage(null);
      try {
        await deleteServerBackupSnapshot(organizationId, action.backup.id);
        setServerBackups((prev) => prev.filter((b) => b.id !== action.backup.id));
        setStatusMessage({
          text: `Deleted server backup snapshot "${action.backup.label}".`,
          type: 'info'
        });
      } catch (err: any) {
        setStatusMessage({
          text: `Delete failed: ${err?.message || 'Unknown error'}`,
          type: 'error'
        });
      } finally {
        setDeletingServerBackupId(null);
      }
      return;
    }

    if (action.type === 'restore_drive') {
      setIsRestoring(true);
      setStatusMessage(null);
      try {
        const restored = await restoreGoogleDriveBackup(action.file.id);
        if (restored) {
          onDatabaseRestored(restored);
          setStatusMessage({
            text: `Restored clinic database from "${action.file.name}"!`,
            type: 'success'
          });
        } else {
          setStatusMessage({
            text: 'Failed to restore: Invalid backup snapshot payload.',
            type: 'error'
          });
        }
      } catch (err: any) {
        if (!isSignedInToGoogle()) setIsSignedIn(false);
        setStatusMessage({ text: `Restore failed: ${err?.message || 'Unknown error'}`, type: 'error' });
      } finally {
        setIsRestoring(false);
      }
      return;
    }

    if (action.type === 'delete_drive') {
      setDeletingFileId(action.file.id);
      setStatusMessage(null);
      try {
        await deleteGoogleDriveBackup(action.file.id);
        setBackupFiles((prev) => prev.filter((f) => f.id !== action.file.id));
        setStatusMessage({
          text: `Deleted backup "${action.file.name}" from Google Drive.`,
          type: 'info'
        });
      } catch (err: any) {
        if (!isSignedInToGoogle()) setIsSignedIn(false);
        setStatusMessage({ text: `Delete failed: ${err?.message || 'Unknown error'}`, type: 'error' });
      } finally {
        setDeletingFileId(null);
      }
      return;
    }

    if (action.type === 'import_local') {
      try {
        const restored = await importDatabaseJson(action.jsonText);
        onDatabaseRestored(restored);
        setStatusMessage({
          text: `Successfully imported database from "${action.fileName}"!`,
          type: 'success'
        });
      } catch (err: any) {
        setStatusMessage({ text: `Import error: ${err?.message || 'Invalid JSON file'}`, type: 'error' });
      }
      return;
    }

    if (action.type === 'factory_reset') {
      const resetDb = await clearAndResetDatabase();
      onDatabaseRestored(resetDb);
      setStatusMessage({ text: 'Database reset to initial demo state.', type: 'info' });
    }
  };

  // Manual File Upload Import (prompts confirmation modal before overwriting)
  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const jsonText = (event.target?.result as string) || '';
      setPendingConfirm({
        type: 'import_local',
        fileName: file.name,
        jsonText
      });
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-8 animate-in fade-in zoom-in-95 relative">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Clinic Backup &amp; Recovery Center</h2>
              <p className="text-xs text-slate-300">
                Server Snapshots · Offline JSON Backups · Optional Google Drive Off-Site Archive
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close backup center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Segmented Navigation */}
        <div className="px-6 pt-4 pb-3 bg-slate-50 border-b border-slate-200">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSection('server')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeSection === 'server'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Server className="w-3.5 h-3.5 text-emerald-600" />
              <span>Server Backups</span>
              {serverBackups.length > 0 && (
                <span className="text-[10px] font-mono tabular-nums text-slate-500">
                  ({serverBackups.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('local')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeSection === 'local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5 text-slate-700" />
              <span>Local JSON</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('drive')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeSection === 'drive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 text-sky-600" />
              <span>Google Drive</span>
              <span className="hidden sm:inline text-[10px] font-normal text-slate-400">
                (Optional)
              </span>
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div
            className={`px-6 py-3 text-xs font-semibold flex items-center justify-between gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-b border-emerald-200'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 text-rose-900 border-b border-rose-200'
                : 'bg-sky-50 text-sky-900 border-b border-sky-200'
            }`}
          >
            <div className="flex items-center space-x-2">
              {statusMessage.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : statusMessage.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              aria-label="Dismiss status message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="p-6 space-y-5 max-h-[68vh] overflow-y-auto text-xs">
          {/* Offline Notice */}
          {isOffline && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2.5">
              <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="font-medium">
                You are currently offline. Local JSON backup/export works completely offline. Reconnect to save Server Snapshots or sync with Google Drive.
              </span>
            </div>
          )}

          {/* =================================================================
              TAB 1: SERVER BACKUPS (Primary Built-In Point-in-Time Snapshots)
             ================================================================= */}
          {activeSection === 'server' && (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Create Point-in-Time Server Backup
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      Stores an isolated snapshot inside your clinic&apos;s server database ({database.patients.length} patients · {database.cases.length} cases · {database.invoices.length} invoices).
                    </p>
                  </div>
                </div>

                {canRestoreOrReset ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={serverBackupLabel}
                      onChange={(e) => setServerBackupLabel(e.target.value)}
                      maxLength={120}
                      placeholder="Optional snapshot label (e.g. Month-End Closing)"
                      className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      id="btn-create-server-backup"
                      type="button"
                      disabled={isCreatingServerBackup || isOffline || !organizationId || !actor}
                      onClick={handleCreateServerBackup}
                      className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl font-bold transition cursor-pointer shrink-0"
                    >
                      <Server className={`w-4 h-4 ${isCreatingServerBackup ? 'animate-pulse' : ''}`} />
                      <span>
                        {isCreatingServerBackup ? 'Saving Snapshot...' : 'Save Server Snapshot'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-600 text-[11px] font-medium">
                    Server backup creation, restoration, and deletion are restricted to the Head Doctor or Platform Owner profile. You can still download a Local JSON copy under the Local JSON tab.
                  </div>
                )}
              </div>

              {/* Saved Server Snapshots List */}
              {canRestoreOrReset && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-emerald-600" />
                      <span>Saved Server Snapshots ({serverBackups.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={loadServerBackups}
                      disabled={isLoadingServerBackups || isOffline}
                      className="text-emerald-700 hover:underline flex items-center gap-1 font-semibold text-[11px] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoadingServerBackups ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {isLoadingServerBackups && serverBackups.length === 0 ? (
                    <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
                      <RefreshCw className="w-5 h-5 mx-auto mb-2 text-emerald-600 animate-spin" />
                      <p className="font-medium">Loading server snapshots...</p>
                    </div>
                  ) : serverBackups.length === 0 ? (
                    <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
                      <Server className="w-7 h-7 mx-auto mb-1.5 text-slate-300" />
                      <p className="font-semibold text-slate-700">No server snapshots saved yet</p>
                      <p className="text-[11px] mt-0.5">
                        Create your first point-in-time snapshot above to enable one-click server recovery anytime.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                      {serverBackups.map((snap) => (
                        <div
                          key={snap.id}
                          className="p-3.5 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span className="font-bold text-slate-900 truncate">{snap.label}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              {new Date(snap.createdAt).toLocaleString()} · {snap.patientCount} patients · {snap.caseCount} cases · {snap.invoiceCount} invoices · {formatBytes(snap.approxSizeBytes)}
                              {snap.createdByName ? ` · by ${snap.createdByName}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                            <button
                              type="button"
                              onClick={() => exportDatabaseJson(snap.snapshot)}
                              className="inline-flex items-center gap-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-2.5 py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer"
                              title="Download snapshot as JSON file"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>JSON</span>
                            </button>

                            <button
                              type="button"
                              disabled={isRestoring || deletingServerBackupId === snap.id}
                              onClick={() => setPendingConfirm({ type: 'restore_server', backup: snap })}
                              className="inline-flex items-center gap-1 bg-white hover:bg-emerald-600 hover:text-white text-emerald-800 border border-emerald-300 px-3 py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Restore</span>
                            </button>

                            <button
                              type="button"
                              disabled={isRestoring || deletingServerBackupId === snap.id}
                              onClick={() => setPendingConfirm({ type: 'delete_server', backup: snap })}
                              className="inline-flex items-center justify-center p-1.5 bg-white hover:bg-rose-600 hover:text-white text-rose-600 border border-rose-200 rounded-lg transition cursor-pointer disabled:opacity-50"
                              title="Delete server snapshot"
                              aria-label={`Delete server snapshot ${snap.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 2: LOCAL JSON BACKUP & FACTORY RESET
             ================================================================= */}
          {activeSection === 'local' && (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Offline Local JSON File Backup &amp; Restore
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Works 100% offline with zero external services. Store encrypted copies on your clinic computer, USB drive, or local NAS.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      exportDatabaseJson(database);
                      setStatusMessage({
                        text: 'Downloaded complete clinic JSON backup file to your device.',
                        type: 'success'
                      });
                    }}
                    className="p-4 bg-white hover:bg-emerald-50/40 rounded-xl border border-slate-200 text-left transition flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">Download Backup JSON</span>
                      <span className="text-[11px] text-slate-500">
                        Export {database.patients.length} patients &amp; {database.cases.length} cases
                      </span>
                    </div>
                    <Download className="w-5 h-5 text-emerald-700 shrink-0" />
                  </button>

                  {canRestoreOrReset ? (
                    <label className="p-4 bg-white hover:bg-sky-50/40 rounded-xl border border-slate-200 text-left transition flex items-center justify-between cursor-pointer">
                      <div>
                        <span className="font-bold text-slate-900 block">Restore from Local File</span>
                        <span className="text-[11px] text-slate-500">
                          Upload a previously downloaded JSON backup
                        </span>
                      </div>
                      <Upload className="w-5 h-5 text-sky-700 shrink-0" />
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".json"
                        onChange={handleFileImport}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div className="p-4 bg-white rounded-xl border border-slate-200 text-left flex items-center justify-between opacity-70">
                      <div>
                        <span className="font-bold text-slate-600 block">Restore from Local File</span>
                        <span className="text-[11px] text-slate-400">
                          Restricted to Head Doctor profile
                        </span>
                      </div>
                      <Upload className="w-5 h-5 text-slate-400 shrink-0" />
                    </div>
                  )}
                </div>
              </div>

              {canRestoreOrReset && (
                <div className="p-5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-800 block">Factory Demo Reset</span>
                    <p className="text-[11px] text-slate-500">
                      Re-populate sample homeopathic patients, cases, inventory, and invoices for this clinic.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingConfirm({ type: 'factory_reset' })}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 rounded-xl font-bold transition text-xs cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    Reset Demo Data
                  </button>
                </div>
              )}
            </div>
          )}

          {/* =================================================================
              TAB 3: OPTIONAL GOOGLE DRIVE OFF-SITE BACKUP
             ================================================================= */}
          {activeSection === 'drive' && (
            <div className="space-y-5">
              {!driveConfigured ? (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                      <Info className="w-5 h-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-slate-900">
                        Optional Off-Site Google Drive Backup Not Enabled
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Your clinic already works independently with <strong>Server Backups</strong> and <strong>Local JSON Backups</strong> without any Google account requirement.
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        To optionally enable Google Drive archiving on your custom domain, create a Web OAuth 2.0 Client ID in Google Cloud Console, add your clinic domain to Authorized JavaScript Origins, and set{' '}
                        <code className="font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-800">
                          googleDriveClientId
                        </code>{' '}
                        in your server&apos;s <code className="font-mono">config.json</code>. See <code className="font-mono">DEPLOYMENT.md</code> for step-by-step instructions.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Drive Connection Card */}
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-3">
                        {isSignedIn && googleUser?.photoURL ? (
                          <img
                            src={googleUser.photoURL}
                            alt={googleUser.displayName || 'Google Drive Account'}
                            className="w-9 h-9 rounded-full border border-emerald-300 object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                            <Cloud className="w-4 h-4" />
                          </div>
                        )}
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {isSignedIn
                              ? googleUser?.displayName || 'Google Drive Connected'
                              : 'Connect Google Drive (Backup Only)'}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {isSignedIn && googleUser?.email
                              ? `${googleUser.email} · Folder: HomeoClinic_Backups`
                              : 'Authorize Google Drive strictly for off-site backup files. Separate from your Email/Password clinic login.'}
                          </p>
                        </div>
                      </div>

                      {!isSignedIn ? (
                        <button
                          id="btn-google-drive-auth"
                          type="button"
                          disabled={isLoggingIn || isOffline}
                          onClick={handleGoogleSignIn}
                          className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer self-start sm:self-center shrink-0"
                        >
                          <Cloud className="w-4 h-4 text-sky-400" />
                          <span>{isLoggingIn ? 'Connecting...' : 'Connect Google Drive'}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 self-start sm:self-center">
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-lg text-[11px] font-bold">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Connected</span>
                          </span>
                          <button
                            type="button"
                            onClick={handleGoogleSignOut}
                            className="inline-flex items-center gap-1 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer"
                            title="Disconnect Google Drive"
                          >
                            <LogOut className="w-3 h-3" />
                            <span>Disconnect</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-800">1-Click Google Drive Snapshot</span>
                        <p className="text-slate-500 text-[11px] tabular-nums">
                          Uploads {database.patients.length} patients · {database.cases.length} cases · {database.invoices.length} invoices to HomeoClinic_Backups.
                        </p>
                      </div>

                      <button
                        id="btn-drive-backup-now"
                        type="button"
                        disabled={isBackingUpDrive || !isSignedIn || isOffline}
                        onClick={handleDriveBackup}
                        className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl font-bold transition cursor-pointer"
                      >
                        <Cloud className={`w-4 h-4 ${isBackingUpDrive ? 'animate-spin' : ''}`} />
                        <span>
                          {isBackingUpDrive
                            ? 'Uploading...'
                            : !isSignedIn
                            ? 'Connect to Back Up'
                            : 'Upload Drive Snapshot'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Drive Auto-Sync Settings */}
                  {canRestoreOrReset && (
                    <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-sky-700" />
                          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                            Drive Auto-Sync &amp; Retention Policy
                          </h3>
                        </div>
                        {isConfigSaved && (
                          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded flex items-center gap-1">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            <span>Saved</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-700 flex items-center justify-between">
                            <span>Auto-Sync Interval</span>
                            <span className="text-[10px] font-mono tabular-nums text-sky-700">
                              {autoSyncIntervalMinutes} mins
                            </span>
                          </label>
                          <select
                            value={autoSyncSchedule}
                            onChange={(e) => {
                              const val = e.target.value;
                              let mins = 60;
                              if (val === '15_mins') mins = 15;
                              else if (val === '30_mins') mins = 30;
                              else if (val === '1_hour') mins = 60;
                              else if (val === '6_hours') mins = 360;
                              else if (val === '12_hours') mins = 720;
                              else if (val === '24_hours') mins = 1440;
                              else if (val === 'custom') mins = autoSyncIntervalMinutes;
                              setAutoSyncSchedule(val);
                              setAutoSyncIntervalMinutes(mins);
                            }}
                            className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                          >
                            <option value="15_mins">Every 15 Minutes</option>
                            <option value="30_mins">Every 30 Minutes</option>
                            <option value="1_hour">Every 1 Hour (Default)</option>
                            <option value="6_hours">Every 6 Hours</option>
                            <option value="12_hours">Every 12 Hours</option>
                            <option value="24_hours">Every 24 Hours</option>
                            <option value="custom">Custom Minutes</option>
                          </select>

                          {autoSyncSchedule === 'custom' && (
                            <div className="flex items-center gap-2 pt-1">
                              <input
                                type="number"
                                min="5"
                                max="10080"
                                value={autoSyncIntervalMinutes}
                                onChange={(e) =>
                                  setAutoSyncIntervalMinutes(parseInt(e.target.value, 10) || 60)
                                }
                                className="w-24 p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold tabular-nums"
                              />
                              <span className="text-[11px] text-slate-500">Minutes</span>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-700 block">Max Age</label>
                            <select
                              value={retentionDays}
                              onChange={(e) => setRetentionDays(parseInt(e.target.value, 10) || 30)}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                            >
                              <option value={7}>7 Days</option>
                              <option value={14}>14 Days</option>
                              <option value={30}>30 Days</option>
                              <option value={60}>60 Days</option>
                              <option value={90}>90 Days</option>
                              <option value={180}>180 Days</option>
                              <option value={365}>365 Days</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-700 block">Max Versions</label>
                            <select
                              value={retentionVersions}
                              onChange={(e) => setRetentionVersions(parseInt(e.target.value, 10) || 30)}
                              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                            >
                              <option value={10}>10 Files</option>
                              <option value={20}>20 Files</option>
                              <option value={30}>30 Files</option>
                              <option value={50}>50 Files</option>
                              <option value={100}>100 Files</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleSaveBackupConfig}
                          className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save Drive Schedule</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Drive Snapshots List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-sky-600" />
                        <span>Google Drive Snapshots ({backupFiles.length})</span>
                      </h3>
                      {isSignedIn && (
                        <button
                          type="button"
                          onClick={loadDriveBackups}
                          disabled={isFetchingDriveBackups}
                          className="text-emerald-700 hover:underline flex items-center gap-1 font-semibold text-[11px] cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${isFetchingDriveBackups ? 'animate-spin' : ''}`} />
                          <span>Refresh</span>
                        </button>
                      )}
                    </div>

                    {!isSignedIn ? (
                      <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
                        <Cloud className="w-7 h-7 mx-auto mb-1.5 text-slate-300" />
                        <p className="font-semibold text-slate-700">Connect Google Drive to view snapshots</p>
                        <p className="text-[11px] mt-0.5">
                          Only files created by this clinic inside HomeoClinic_Backups are accessed.
                        </p>
                      </div>
                    ) : isFetchingDriveBackups && backupFiles.length === 0 ? (
                      <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
                        <RefreshCw className="w-5 h-5 mx-auto mb-2 text-emerald-600 animate-spin" />
                        <p className="font-medium">Loading snapshots from Google Drive...</p>
                      </div>
                    ) : backupFiles.length === 0 ? (
                      <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
                        <Cloud className="w-7 h-7 mx-auto mb-1 text-slate-300" />
                        <p className="font-semibold text-slate-700">No Drive snapshots found yet</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                        {backupFiles.map((file) => (
                          <div
                            key={file.id}
                            className="p-3.5 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <FileText className="w-4 h-4 text-sky-700 shrink-0" />
                                <span className="font-bold text-slate-900 truncate">{file.name}</span>
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                {new Date(file.createdTime).toLocaleString()} ·{' '}
                                {file.size ? formatBytes(Number(file.size)) : 'Snapshot'}
                                {file.patientCount ? ` · ${file.patientCount} patients` : ''}
                              </p>
                            </div>

                            {canRestoreOrReset ? (
                              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                                <button
                                  type="button"
                                  disabled={isRestoring || deletingFileId === file.id}
                                  onClick={() => setPendingConfirm({ type: 'restore_drive', file })}
                                  className="inline-flex items-center gap-1 bg-white hover:bg-emerald-600 hover:text-white text-emerald-800 border border-emerald-300 px-3 py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer disabled:opacity-50"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isRestoring || deletingFileId === file.id}
                                  onClick={() => setPendingConfirm({ type: 'delete_drive', file })}
                                  className="inline-flex items-center justify-center p-1.5 bg-white hover:bg-rose-600 hover:text-white text-rose-600 border border-rose-200 rounded-lg transition cursor-pointer disabled:opacity-50"
                                  title="Delete snapshot from Google Drive"
                                  aria-label={`Delete ${file.name} from Google Drive`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500">
                                Restore: Head Doctor Only
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition text-xs cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* Explicit In-App Confirmation Dialog for Destructive / Mutating Actions */}
        {pendingConfirm && (
          <div className="fixed inset-0 z-60 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    pendingConfirm.type === 'delete_drive' ||
                    pendingConfirm.type === 'delete_server' ||
                    pendingConfirm.type === 'factory_reset'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-slate-900">
                    {pendingConfirm.type === 'restore_server' && 'Restore Clinic From Server Snapshot?'}
                    {pendingConfirm.type === 'delete_server' && 'Delete Server Backup Snapshot?'}
                    {pendingConfirm.type === 'delete_drive' && 'Delete Snapshot from Google Drive?'}
                    {pendingConfirm.type === 'restore_drive' && 'Restore Backup from Google Drive?'}
                    {pendingConfirm.type === 'import_local' && 'Overwrite Database from Local File?'}
                    {pendingConfirm.type === 'factory_reset' && 'Reset All Clinic Data to Demo State?'}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {pendingConfirm.type === 'restore_server' && (
                      <>
                        This will replace your current clinic records with server snapshot{' '}
                        <strong className="text-slate-900">{pendingConfirm.backup.label}</strong>{' '}
                        (saved {new Date(pendingConfirm.backup.createdAt).toLocaleString()}).
                      </>
                    )}
                    {pendingConfirm.type === 'delete_server' && (
                      <>
                        This will permanently delete server snapshot{' '}
                        <strong className="text-slate-900">{pendingConfirm.backup.label}</strong>. Your live clinic records will not be affected.
                      </>
                    )}
                    {pendingConfirm.type === 'delete_drive' && (
                      <>
                        This will permanently delete{' '}
                        <strong className="text-slate-900">{pendingConfirm.file.name}</strong> from
                        your Google Drive. This action cannot be undone.
                      </>
                    )}
                    {pendingConfirm.type === 'restore_drive' && (
                      <>
                        This will replace your current clinic records with the snapshot{' '}
                        <strong className="text-slate-900">{pendingConfirm.file.name}</strong>{' '}
                        (created {new Date(pendingConfirm.file.createdTime).toLocaleString()}).
                      </>
                    )}
                    {pendingConfirm.type === 'import_local' && (
                      <>
                        This will replace your current clinic database with data imported from{' '}
                        <strong className="text-slate-900">{pendingConfirm.fileName}</strong>.
                      </>
                    )}
                    {pendingConfirm.type === 'factory_reset' &&
                      'This will erase all current patients, cases, appointments, invoices, and expenses and restore the initial sample dataset.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteConfirmedAction}
                  className={`px-4 py-2 text-white rounded-xl font-bold text-xs transition cursor-pointer ${
                    pendingConfirm.type === 'delete_drive' ||
                    pendingConfirm.type === 'delete_server' ||
                    pendingConfirm.type === 'factory_reset'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {(pendingConfirm.type === 'delete_drive' ||
                    pendingConfirm.type === 'delete_server') &&
                    'Delete Permanently'}
                  {(pendingConfirm.type === 'restore_drive' ||
                    pendingConfirm.type === 'restore_server') &&
                    'Confirm Restore'}
                  {pendingConfirm.type === 'import_local' && 'Confirm Import'}
                  {pendingConfirm.type === 'factory_reset' && 'Reset Data'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
