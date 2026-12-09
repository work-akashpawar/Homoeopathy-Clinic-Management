import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { AlertTriangle, Clock, X } from 'lucide-react';
import { Header, Sidebar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { PatientDirectory } from './components/PatientDirectory';
import { CaseTakingSheet } from './components/CaseTakingSheet';
import { PrescriptionDispensary } from './components/PrescriptionDispensary';
import { BillingLedger } from './components/BillingLedger';
import { ExpensesPLView } from './components/ExpensesPLView';
import { AppointmentsManager } from './components/AppointmentsManager';
import { GoogleDriveVaultModal } from './components/GoogleDriveVaultModal';
import { SettingsMateriaModal } from './components/SettingsMateriaModal';
import { TeamProfilesModal } from './components/TeamProfilesModal';
import { OrgLicenseManagerModal } from './components/OrgLicenseManagerModal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { AuthGate, AuthGateMode } from './components/AuthGate';
import { RxPrintModal, InvoicePrintModal } from './components/PrintTemplates';
import { PWAInstallModal } from './components/PWAInstallModal';
import { usePWAInstall } from './services/usePWAInstall';
import {
  ActiveActorContext,
  AppDatabaseSchema,
  Appointment,
  CaseRecord,
  ClinicOrganization,
  ClinicSettings,
  Expense,
  InventoryItem,
  Invoice,
  Patient,
  PrescriptionItem,
  RuntimeAppConfig,
  ServerStatusResponse,
} from './types';
import { INITIAL_CLINIC_SETTINGS } from './data/mockData';
import {
  bootstrapPlatformOwner,
  canEditOrgSettings,
  clearAuthSession,
  ClinicApiError,
  ClinicalCollectionName,
  createServerBackupSnapshot,
  fetchCurrentSession,
  fetchOrgBundle,
  fetchServerStatus,
  flushOfflineQueue,
  formatCalendarExpiryDate,
  getClinicLicenseHealth,
  getLicenseDaysRemaining,
  getPendingQueueCount,
  isHeadDoctorOrAdmin,
  isLicenseActive,
  listAllOrganizations,
  loadOrgOfflineCache,
  loginWithPassword,
  restoreOrganizationDatabase,
  saveOrgClinicSettings,
  saveOrgOfflineCache,
  syncCollectionChanges,
  SyncStatusState,
} from './services/clinicApi';
import {
  initGoogleAuth,
  isSignedInToGoogle,
  performGoogleDriveBackup,
} from './services/googleDrive';

function createEmptyOrgDatabase(org: ClinicOrganization): AppDatabaseSchema {
  return {
    version: '3.0.0',
    timestamp: new Date().toISOString(),
    clinicSettings: org.clinicSettings || {
      ...INITIAL_CLINIC_SETTINGS,
      clinicName: org.name,
    },
    patients: [],
    cases: [],
    appointments: [],
    inventory: [],
    invoices: [],
    expenses: [],
  };
}

function formatReadableError(err: unknown): string {
  return err instanceof Error ? err.message : String(err || 'Operation failed');
}

interface AppProps {
  runtimeConfig?: RuntimeAppConfig;
}

export default function App({ runtimeConfig }: AppProps) {
  // Server Readiness & Auth State (In-Memory Token Session — Zero Firebase)
  const [serverStatus, setServerStatus] = useState<ServerStatusResponse | null>(null);
  const [isBootChecking, setIsBootChecking] = useState(true);
  const [gateOverride, setGateOverride] = useState<{
    mode: AuthGateMode;
    reason?: string;
    email?: string | null;
    organization?: ClinicOrganization | null;
  } | null>(null);

  const [organization, setOrganization] = useState<ClinicOrganization | null>(null);
  const [allOrganizations, setAllOrganizations] = useState<ClinicOrganization[]>([]);
  const [actor, setActor] = useState<ActiveActorContext | null>(null);
  const [isPreviewingAssistant, setIsPreviewingAssistant] = useState(false);

  // Active Clinic Database (Synced with MySQL/SQLite server + IndexedDB offline cache)
  const [database, setDatabase] = useState<AppDatabaseSchema | null>(null);
  const databaseRef = useRef<AppDatabaseSchema | null>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatusState>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced'
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [toastNotice, setToastNotice] = useState<{ message: string; isError?: boolean } | null>(
    null
  );

  // Modals State
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isOrgLicenseModalOpen, setIsOrgLicenseModalOpen] = useState(false);
  const [orgModalInitialFilter, setOrgModalInitialFilter] = useState<
    'all' | 'active' | 'expiring_soon' | 'locked'
  >('all');
  const [dismissedExpiryBannerOrgId, setDismissedExpiryBannerOrgId] = useState<string | null>(null);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [appointmentBookingPatient, setAppointmentBookingPatient] = useState<Patient | null>(null);

  // Print Modals State
  const [rxPrintData, setRxPrintData] = useState<{
    patient: Patient;
    items: PrescriptionItem[];
  } | null>(null);
  const [invoicePrintData, setInvoicePrintData] = useState<Invoice | null>(null);

  // PWA Installation Hook
  const { isInstalled, isStandalone } = usePWAInstall();

  const showToast = useCallback((message: string, isError = false, durationMs = 4500) => {
    setToastNotice({ message, isError });
    window.setTimeout(() => {
      setToastNotice((prev) => (prev?.message === message ? null : prev));
    }, durationMs);
  }, []);

  useEffect(() => {
    databaseRef.current = database;
  }, [database]);

  const effectiveActor: ActiveActorContext | null = useMemo(() => {
    if (!actor) return null;
    if (isPreviewingAssistant && isHeadDoctorOrAdmin(actor)) {
      return {
        ...actor,
        effectiveRole: 'assistant',
      };
    }
    return actor;
  }, [actor, isPreviewingAssistant]);

  const handleApiAccessError = useCallback((err: unknown, fallbackEmail?: string | null) => {
    if (err instanceof ClinicApiError) {
      if (err.code === 'LICENSE_BLOCKED') {
        setGateOverride({
          mode: 'license_blocked',
          reason: err.message,
          email: fallbackEmail,
          organization: err.organization || null,
        });
        return true;
      }
      if (err.code === 'ACCOUNT_DISABLED') {
        setGateOverride({
          mode: 'disabled',
          reason: err.message,
          email: fallbackEmail,
        });
        return true;
      }
      if (err.status === 401) {
        clearAuthSession();
        setActor(null);
        setOrganization(null);
        setDatabase(null);
        setGateOverride(null);
        return true;
      }
    }
    return false;
  }, []);

  // Load Active Organization Data (Offline-first: flush outbox -> fetch bundle -> fallback to IndexedDB)
  const loadOrgWorkspace = useCallback(
    async (org: ClinicOrganization, silent = false) => {
      try {
        if (!silent) {
          const cached = await loadOrgOfflineCache(org.id);
          if (cached) {
            setDatabase(cached);
          } else {
            setDatabase((prev) => prev || createEmptyOrgDatabase(org));
          }
        }

        const pendingBefore = await getPendingQueueCount(org.id);
        setPendingSyncCount(pendingBefore);

        if (navigator.onLine) {
          if (pendingBefore > 0) {
            setSyncStatus('syncing');
            const flushRes = await flushOfflineQueue(org.id);
            setPendingSyncCount(flushRes.remainingCount);
            if (flushRes.flushedCount > 0) {
              showToast(`Synced ${flushRes.flushedCount} offline change(s) to server database.`);
            }
          }

          const bundle = await fetchOrgBundle(org.id);
          setOrganization(bundle.organization);
          setDatabase(bundle.database);
          setAllOrganizations((prev) =>
            prev.some((o) => o.id === bundle.organization.id)
              ? prev.map((o) => (o.id === bundle.organization.id ? bundle.organization : o))
              : [...prev, bundle.organization]
          );
          setSyncStatus('synced');
        } else {
          setSyncStatus('offline');
        }
      } catch (err) {
        if (err instanceof ClinicApiError && err.code === 'NETWORK_OFFLINE') {
          setSyncStatus('offline');
          const cached = await loadOrgOfflineCache(org.id);
          if (cached) {
            setDatabase(cached);
          }
          return;
        }
        if (handleApiAccessError(err, actor?.email)) {
          return;
        }
        setSyncStatus('error');
        if (!silent) {
          showToast(`Server sync notice: ${formatReadableError(err)}`, true, 6000);
        }
      }
    },
    [actor?.email, handleApiAccessError, showToast]
  );

  // Initial Server Status Check (Determines DB Setup / Bootstrap Owner / Sign In)
  const checkServerReadiness = useCallback(async () => {
    setIsBootChecking(true);
    try {
      const status = await fetchServerStatus();
      setServerStatus(status);
      if (status.appTitle) {
        document.title = status.appTitle;
      }
      if (!status.configured) {
        setGateOverride({
          mode: 'db_setup_required',
          reason: status.setupError,
        });
      } else {
        setGateOverride(null);
      }
    } catch (err) {
      setServerStatus({
        configured: false,
        initialized: false,
        engine: 'php-mysql',
        setupError:
          err instanceof ClinicApiError
            ? err.message
            : 'Could not reach /api/status on your web server.',
      });
      setGateOverride({
        mode: 'db_setup_required',
        reason:
          'Could not reach the backend API (/api/status). Verify api/index.php and .htaccess are uploaded.',
      });
    } finally {
      setIsBootChecking(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribeGoogleDrive = initGoogleAuth();
    void checkServerReadiness();
    return () => unsubscribeGoogleDrive();
  }, [checkServerReadiness]);

  // Network Online / Offline Sync Auto-Flush
  useEffect(() => {
    const handleOnline = async () => {
      if (!organization) {
        setSyncStatus('synced');
        return;
      }
      setSyncStatus('syncing');
      try {
        const res = await flushOfflineQueue(organization.id);
        setPendingSyncCount(res.remainingCount);
        if (res.flushedCount > 0) {
          showToast(
            `Back online! Synced ${res.flushedCount} offline change(s) to the clinic server database.`,
            false,
            4500
          );
        } else {
          showToast('Back online! Connected to the clinic server database.', false, 3500);
        }
        await loadOrgWorkspace(organization, true);
      } catch (err) {
        if (!handleApiAccessError(err, actor?.email)) {
          setSyncStatus('error');
          showToast(`Sync retry needed: ${formatReadableError(err)}`, true, 6000);
        }
      }
    };

    const handleOffline = () => {
      setSyncStatus('offline');
      showToast(
        'Working Offline: New records and edits are saved locally and will automatically sync to your server once you reconnect.',
        false,
        5500
      );
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [organization, actor?.email, handleApiAccessError, loadOrgWorkspace, showToast]);

  // Multi-Device Periodic Refresh (Every 25s while visible, online, and no pending local queue)
  useEffect(() => {
    if (!organization || !actor) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      const queued = await getPendingQueueCount(organization.id);
      if (queued > 0) {
        try {
          const res = await flushOfflineQueue(organization.id);
          setPendingSyncCount(res.remainingCount);
        } catch {
          return;
        }
      }
      await loadOrgWorkspace(organization, true);
    }, 25000);

    return () => window.clearInterval(timer);
  }, [organization, actor, loadOrgWorkspace]);

  // Scheduled Optional Google Drive Auto-Backup
  useEffect(() => {
    if (!organization || !database || !effectiveActor || !isHeadDoctorOrAdmin(effectiveActor)) {
      return;
    }
    const intervalMinutes = database.clinicSettings.driveConfig?.autoSyncIntervalMinutes || 60;
    const timer = window.setInterval(async () => {
      const latestDb = databaseRef.current;
      if (!latestDb || !navigator.onLine || !isSignedInToGoogle() || isBackingUp) return;

      const lastBackupMs = latestDb.clinicSettings.driveConfig?.lastBackupTime
        ? new Date(latestDb.clinicSettings.driveConfig.lastBackupTime).getTime()
        : 0;
      if (Date.now() - lastBackupMs < intervalMinutes * 60 * 1000) {
        return;
      }

      try {
        const res = await performGoogleDriveBackup(latestDb);
        if (res.success && organization) {
          const updatedSettings: ClinicSettings = {
            ...latestDb.clinicSettings,
            driveConfig: {
              ...latestDb.clinicSettings.driveConfig,
              lastBackupTime: res.backupTime,
              lastBackupFileId: res.fileId,
              isConnected: true,
              isDemoDrive: false,
            },
          };
          await saveOrgClinicSettings(organization.id, updatedSettings);
          showToast(`Auto-backup uploaded to Google Drive (${res.fileName})`);
        }
      } catch (err) {
        console.warn('Scheduled Google Drive auto-backup skipped:', err);
      }
    }, 60 * 1000);

    return () => window.clearInterval(timer);
  }, [
    organization,
    database?.clinicSettings.driveConfig?.autoSyncIntervalMinutes,
    effectiveActor,
    isBackingUp,
    showToast,
  ]);

  // Commit Collection Updates (Optimistic UI + IndexedDB Cache + Outbox Auto-Sync)
  const commitCollectionUpdate = useCallback(
    async <T extends { id: string }>(colName: ClinicalCollectionName, nextItems: T[]) => {
      const currentDb = databaseRef.current;
      if (!currentDb || !organization || !effectiveActor) return;
      const prevItems = (currentDb[colName] as unknown as T[]) || [];

      const updatedDb: AppDatabaseSchema = {
        ...currentDb,
        timestamp: new Date().toISOString(),
        [colName]: nextItems,
      };
      setDatabase(updatedDb);
      void saveOrgOfflineCache(organization.id, updatedDb);

      setSyncStatus(navigator.onLine ? 'syncing' : 'offline');
      try {
        const result = await syncCollectionChanges(
          organization.id,
          colName,
          prevItems as any[],
          nextItems as any[],
          effectiveActor
        );
        const remaining = await getPendingQueueCount(organization.id);
        setPendingSyncCount(remaining);
        setSyncStatus(result.queuedOffline ? 'offline' : 'synced');
      } catch (err) {
        if (handleApiAccessError(err, effectiveActor.email)) return;
        // Revert optimistic update on RBAC/validation rejection
        setDatabase(currentDb);
        void saveOrgOfflineCache(organization.id, currentDb);
        setSyncStatus('error');
        showToast(formatReadableError(err), true, 6000);
      }
    },
    [organization, effectiveActor, handleApiAccessError, showToast]
  );

  // Module Update Handlers
  const handlePatientsUpdated = useCallback(
    (updatedPatients: Patient[]) => void commitCollectionUpdate('patients', updatedPatients),
    [commitCollectionUpdate]
  );
  const handleCasesUpdated = useCallback(
    (updatedCases: CaseRecord[]) => void commitCollectionUpdate('cases', updatedCases),
    [commitCollectionUpdate]
  );
  const handleInventoryUpdated = useCallback(
    (updatedInventory: InventoryItem[]) => void commitCollectionUpdate('inventory', updatedInventory),
    [commitCollectionUpdate]
  );
  const handleInvoicesUpdated = useCallback(
    (updatedInvoices: Invoice[]) => void commitCollectionUpdate('invoices', updatedInvoices),
    [commitCollectionUpdate]
  );
  const handleExpensesUpdated = useCallback(
    (updatedExpenses: Expense[]) => void commitCollectionUpdate('expenses', updatedExpenses),
    [commitCollectionUpdate]
  );
  const handleAppointmentsUpdated = useCallback(
    (updatedAppointments: Appointment[]) =>
      void commitCollectionUpdate('appointments', updatedAppointments),
    [commitCollectionUpdate]
  );

  const handleSettingsUpdated = useCallback(
    async (newSettings: ClinicSettings) => {
      if (!organization || !effectiveActor || !databaseRef.current) return;
      if (!canEditOrgSettings(effectiveActor)) {
        showToast('Only Head Doctors can modify organization settings.', true);
        return;
      }
      const nextDb: AppDatabaseSchema = {
        ...databaseRef.current,
        timestamp: new Date().toISOString(),
        clinicSettings: newSettings,
      };
      setDatabase(nextDb);
      void saveOrgOfflineCache(organization.id, nextDb);
      try {
        const updatedOrg = await saveOrgClinicSettings(organization.id, newSettings);
        if (updatedOrg) {
          setOrganization(updatedOrg);
          setSyncStatus('synced');
        } else {
          setSyncStatus('offline');
          setPendingSyncCount(await getPendingQueueCount(organization.id));
        }
      } catch (err) {
        if (!handleApiAccessError(err, effectiveActor.email)) {
          showToast(`Could not save clinic settings: ${formatReadableError(err)}`, true);
        }
      }
    },
    [organization, effectiveActor, handleApiAccessError, showToast]
  );

  const handleDatabaseRestored = useCallback(
    async (newDb: AppDatabaseSchema) => {
      if (!organization || !effectiveActor) return;
      if (!isHeadDoctorOrAdmin(effectiveActor)) {
        showToast('Only Head Doctors or Platform Administrators can restore backups.', true);
        return;
      }
      try {
        showToast('Restoring backup snapshot to your clinic server database...', false, 6000);
        await restoreOrganizationDatabase(organization.id, newDb);
        await loadOrgWorkspace(organization, false);
        showToast('Backup restored and synced to the server database!');
      } catch (err) {
        if (!handleApiAccessError(err, effectiveActor.email)) {
          showToast(`Restore failed: ${formatReadableError(err)}`, true, 6000);
        }
      }
    },
    [organization, effectiveActor, handleApiAccessError, loadOrgWorkspace, showToast]
  );

  // Quick Backup Button
  const handleTriggerQuickBackup = async () => {
    if (!database || !organization || isBackingUp) return;

    if (!navigator.onLine) {
      showToast(
        'You are offline. Clinic records are cached locally and will sync once online. Open Backup Center to export a Local JSON copy.',
        true
      );
      setIsDriveModalOpen(true);
      return;
    }

    if (isSignedInToGoogle()) {
      setIsBackingUp(true);
      showToast('Uploading clinic backup snapshot to Google Drive...');
      try {
        const res = await performGoogleDriveBackup(database);
        if (res.success) {
          const updatedSettings: ClinicSettings = {
            ...database.clinicSettings,
            driveConfig: {
              ...database.clinicSettings.driveConfig,
              lastBackupTime: res.backupTime,
              lastBackupFileId: res.fileId,
              isConnected: true,
              isDemoDrive: false,
            },
          };
          if (effectiveActor && canEditOrgSettings(effectiveActor)) {
            await saveOrgClinicSettings(organization.id, updatedSettings);
          }
          setDatabase((prev) => (prev ? { ...prev, clinicSettings: updatedSettings } : prev));
          showToast(`Google Drive backup completed (${res.fileName})`);
        } else {
          if (res.needsAuth) setIsDriveModalOpen(true);
          showToast(res.error || 'Backup could not be completed.', true);
        }
      } catch (err: any) {
        showToast('Backup error: ' + (err?.message || 'Unknown'), true);
      } finally {
        setIsBackingUp(false);
      }
      return;
    }

    if (effectiveActor && isHeadDoctorOrAdmin(effectiveActor)) {
      setIsBackingUp(true);
      showToast('Saving point-in-time backup snapshot to your clinic server database...');
      try {
        const snap = await createServerBackupSnapshot(organization.id, database, effectiveActor);
        showToast(`Server backup saved (${snap.label} · ${snap.patientCount} patients)`);
      } catch (err: any) {
        showToast(`Server backup failed: ${formatReadableError(err)}`, true);
      } finally {
        setIsBackingUp(false);
      }
      return;
    }

    setIsDriveModalOpen(true);
  };

  // Global Patient Search Router
  const handleSelectSearchPatient = (
    patient: Patient,
    action: 'profile' | 'case' | 'invoice' | 'appointment'
  ) => {
    setSelectedPatientId(patient.id);
    if (action === 'profile') setActiveTab('patients');
    else if (action === 'case') setActiveTab('casetaking');
    else if (action === 'invoice') setActiveTab('billing');
    else if (action === 'appointment') {
      setAppointmentBookingPatient(patient);
      setActiveTab('appointments');
    }
  };

  // Platform Owner Organization Switch & Refresh
  const handleSelectOrganization = async (orgId: string) => {
    if (!actor?.isSuperAdmin) return;
    setSelectedPatientId(null);
    setAppointmentBookingPatient(null);
    setIsPreviewingAssistant(false);
    const session = await fetchCurrentSession(orgId);
    setActor(session.actor);
    setOrganization(session.organization);
    setAllOrganizations(session.allOrganizations);
    await loadOrgWorkspace(session.organization, false);
    showToast('Switched active clinic organization. Records and settings are fully isolated.');
  };

  const handleRefreshOrganizations = async () => {
    if (!actor?.isSuperAdmin) return;
    const orgs = await listAllOrganizations();
    setAllOrganizations(orgs);
    if (organization) {
      const updatedCurrent = orgs.find((o) => o.id === organization.id);
      if (updatedCurrent) setOrganization(updatedCurrent);
    }
  };

  // Auth Actions (Initial Owner Setup & Email/Password Login)
  const handleBootstrapOwner = async (params: {
    ownerName: string;
    email: string;
    password: string;
    clinicName: string;
    currencySymbol: string;
    includeDemoData: boolean;
  }) => {
    const session = await bootstrapPlatformOwner(params);
    setServerStatus((prev) => (prev ? { ...prev, configured: true, initialized: true } : prev));
    setGateOverride(null);
    setActor(session.actor);
    setOrganization(session.organization);
    setAllOrganizations(session.allOrganizations);
    await loadOrgWorkspace(session.organization, false);
    showToast(`Welcome, ${session.actor.displayName}! Your self-hosted clinic is ready.`);
  };

  const handleSignIn = async (email: string, password: string) => {
    try {
      const session = await loginWithPassword(email, password);
      setGateOverride(null);
      setActor(session.actor);
      setOrganization(session.organization);
      setAllOrganizations(session.allOrganizations);
      await loadOrgWorkspace(session.organization, false);
    } catch (err) {
      if (err instanceof ClinicApiError && (err.code === 'LICENSE_BLOCKED' || err.code === 'ACCOUNT_DISABLED')) {
        setGateOverride({
          mode: err.code === 'LICENSE_BLOCKED' ? 'license_blocked' : 'disabled',
          reason: err.message,
          email,
          organization: err.organization || null,
        });
        return;
      }
      throw err;
    }
  };

  const handleSignOut = () => {
    clearAuthSession();
    setActor(null);
    setOrganization(null);
    setAllOrganizations([]);
    setDatabase(null);
    setGateOverride(null);
    setIsPreviewingAssistant(false);
    setSelectedPatientId(null);
    setActiveTab('dashboard');
  };

  const handleRetryAccess = async () => {
    if (gateOverride?.mode === 'db_setup_required') {
      await checkServerReadiness();
      return;
    }
    if (actor) {
      try {
        const refreshed = await fetchCurrentSession(organization?.id);
        setGateOverride(null);
        setActor(refreshed.actor);
        setOrganization(refreshed.organization);
        setAllOrganizations(refreshed.allOrganizations);
        await loadOrgWorkspace(refreshed.organization, false);
      } catch (err) {
        if (!handleApiAccessError(err, actor.email)) {
          showToast(formatReadableError(err), true);
        }
      }
    } else {
      setGateOverride(null);
      await checkServerReadiness();
    }
  };

  // Clinical Navigation Triggers
  const handleStartCaseTaking = (patient: Patient) => {
    setSelectedPatientId(patient.id);
    setActiveTab('casetaking');
  };
  const handleGenerateInvoice = (patient: Patient) => {
    setSelectedPatientId(patient.id);
    setActiveTab('billing');
  };
  const handleBookAppointment = (patient: Patient) => {
    setAppointmentBookingPatient(patient);
    setActiveTab('appointments');
  };
  const handlePrintRx = (items: PrescriptionItem[], patient: Patient) => {
    setRxPrintData({ patient, items });
  };
  const handlePrintInvoice = (invoice: Invoice) => {
    setInvoicePrintData(invoice);
  };

  const appTitle = serverStatus?.appTitle || runtimeConfig?.appTitle || 'Homeopathic Clinic CMS';

  // =========================================================================
  // Auth / Setup / License Gates
  // =========================================================================
  if (isBootChecking) {
    return (
      <AuthGate
        mode="loading"
        appTitle={appTitle}
        onBootstrapOwner={handleBootstrapOwner}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRetryAccess={handleRetryAccess}
      />
    );
  }

  if (gateOverride) {
    return (
      <AuthGate
        mode={gateOverride.mode}
        appTitle={appTitle}
        serverEngine={serverStatus?.engine}
        userEmail={gateOverride.email || actor?.email}
        organization={gateOverride.organization || organization}
        reason={gateOverride.reason}
        onBootstrapOwner={handleBootstrapOwner}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRetryAccess={handleRetryAccess}
      />
    );
  }

  if (!serverStatus?.configured) {
    return (
      <AuthGate
        mode="db_setup_required"
        appTitle={appTitle}
        serverEngine={serverStatus?.engine}
        reason={serverStatus?.setupError}
        onBootstrapOwner={handleBootstrapOwner}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRetryAccess={handleRetryAccess}
      />
    );
  }

  if (!serverStatus.initialized && !actor) {
    return (
      <AuthGate
        mode="bootstrap_owner"
        appTitle={appTitle}
        serverEngine={serverStatus.engine}
        onBootstrapOwner={handleBootstrapOwner}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRetryAccess={handleRetryAccess}
      />
    );
  }

  if (!actor || !effectiveActor || !organization || !database) {
    return (
      <AuthGate
        mode="sign_in"
        appTitle={appTitle}
        serverEngine={serverStatus.engine}
        onBootstrapOwner={handleBootstrapOwner}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRetryAccess={handleRetryAccess}
      />
    );
  }

  // Real-time License Lock Enforcement for Non-Owner Users
  if (!actor.isSuperAdmin && !isLicenseActive(organization)) {
    return (
      <AuthGate
        mode="license_blocked"
        appTitle={appTitle}
        userEmail={actor.email}
        organization={organization}
        reason={
          organization.licenseStatus === 'suspended'
            ? 'This clinic license has been suspended by the platform owner.'
            : 'This clinic license has expired. Please contact the platform owner to renew your license.'
        }
        onBootstrapOwner={handleBootstrapOwner}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRetryAccess={handleRetryAccess}
      />
    );
  }

  const activeSelectedPatient = database.patients.find((p) => p.id === selectedPatientId) || null;
  const lowStockCount = database.inventory.filter((i) => i.currentStock <= i.minStockAlert).length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayAppointmentsCount = (database.appointments || []).filter(
    (a) => a.appointmentDate === todayStr && a.status !== 'Cancelled'
  ).length;

  const activeOrgLicenseHealth = getClinicLicenseHealth(organization);
  const activeOrgDaysLeft = getLicenseDaysRemaining(organization);
  const activeOrgExpiryFormatted = formatCalendarExpiryDate(organization);

  const ownerLicenseAttentionCount = actor.isSuperAdmin
    ? allOrganizations.filter((o) => getClinicLicenseHealth(o) !== 'active').length
    : 0;

  const openOrgLicenseModal = (filter: 'all' | 'active' | 'expiring_soon' | 'locked' = 'all') => {
    setOrgModalInitialFilter(filter);
    setIsOrgLicenseModalOpen(true);
  };

  return (
    <div className="h-screen w-full bg-slate-50 flex flex-col overflow-hidden font-sans text-slate-800 antialiased selection:bg-emerald-500 selection:text-white">
      {/* Top Header Bar */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        settings={database.clinicSettings}
        patients={database.patients}
        actor={effectiveActor}
        organization={organization}
        syncStatus={syncStatus}
        pendingSyncCount={pendingSyncCount}
        onSelectSearchPatient={handleSelectSearchPatient}
        onOpenDriveModal={() => setIsDriveModalOpen(true)}
        onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        onOpenTeamModal={() => setIsTeamModalOpen(true)}
        onOpenOrgLicenseModal={
          actor.isSuperAdmin ? () => openOrgLicenseModal('all') : undefined
        }
        licenseAttentionCount={ownerLicenseAttentionCount}
        onTriggerQuickBackup={handleTriggerQuickBackup}
        isBackingUp={isBackingUp}
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        isPWAInstalled={isInstalled || isStandalone}
        isPreviewingAssistant={isPreviewingAssistant}
        onExitAssistantPreview={() => setIsPreviewingAssistant(false)}
      />

      {/* Main Body with Sidebar and Content View */}
      <div className="flex grow overflow-hidden relative">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          settings={database.clinicSettings}
          actor={effectiveActor}
          organization={organization}
          onOpenDriveModal={() => setIsDriveModalOpen(true)}
          onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
          onOpenTeamModal={() => setIsTeamModalOpen(true)}
          onOpenOrgLicenseModal={
            actor.isSuperAdmin ? () => openOrgLicenseModal('all') : undefined
          }
          licenseAttentionCount={ownerLicenseAttentionCount}
          onOpenInstallModal={() => setIsInstallModalOpen(true)}
          onOpenChangePasswordModal={() => setIsChangePasswordModalOpen(true)}
          onTriggerQuickBackup={handleTriggerQuickBackup}
          onSignOut={handleSignOut}
          isBackingUp={isBackingUp}
          isOpen={isSidebarOpen}
          onCloseMobile={() => setIsSidebarOpen(false)}
          patientCount={database.patients.length}
          caseCount={database.cases.length}
          lowStockCount={lowStockCount}
          appointmentCount={todayAppointmentsCount}
          isPWAInstalled={isInstalled || isStandalone}
        />

        <main className="grow p-4 sm:p-6 lg:p-8 flex flex-col overflow-y-auto bg-slate-50">
          {/* Platform Owner: Suspended or Expired Active Clinic Banner */}
          {actor.isSuperAdmin && !isLicenseActive(organization) && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 text-xs font-medium flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 tabular-nums">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  License Locked: <strong>{organization.name}</strong> is{' '}
                  <strong>
                    {organization.licenseStatus === 'suspended' ? 'Suspended' : 'Expired'}
                  </strong>{' '}
                  (ended {activeOrgExpiryFormatted}). Clinic doctors cannot sign in until renewed.
                </span>
              </div>
              <button
                type="button"
                onClick={() => openOrgLicenseModal('locked')}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-[11px] transition cursor-pointer whitespace-nowrap shrink-0"
              >
                Renew / Manage License
              </button>
            </div>
          )}

          {/* Platform Owner: Expiring-Soon Notice for Currently Viewed Clinic */}
          {actor.isSuperAdmin &&
            isLicenseActive(organization) &&
            (activeOrgLicenseHealth === 'expiring_soon' ||
              activeOrgLicenseHealth === 'critical') && (
              <div
                className={`mb-4 px-4 py-2.5 rounded-xl border text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                  activeOrgLicenseHealth === 'critical'
                    ? 'bg-rose-50 border-rose-200 text-rose-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-2 tabular-nums">
                  <Clock
                    className={`w-4 h-4 shrink-0 ${
                      activeOrgLicenseHealth === 'critical' ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  />
                  <span>
                    License Expiring Soon: <strong>{organization.name}</strong> has{' '}
                    <strong>
                      {activeOrgDaysLeft} {activeOrgDaysLeft === 1 ? 'day' : 'days'} remaining
                    </strong>{' '}
                    (expires {activeOrgExpiryFormatted}).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openOrgLicenseModal('expiring_soon')}
                  className={`px-3 py-1.5 text-white rounded-lg font-semibold text-[11px] transition cursor-pointer whitespace-nowrap shrink-0 ${
                    activeOrgLicenseHealth === 'critical'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  Extend License
                </button>
              </div>
            )}

          {/* Clinic Staff: Expiring-Soon Countdown Banner (<= 15 days amber, <= 3 days crimson persistent) */}
          {!actor.isSuperAdmin &&
            (activeOrgLicenseHealth === 'critical' ||
              (activeOrgLicenseHealth === 'expiring_soon' &&
                dismissedExpiryBannerOrgId !== organization.id)) && (
              <div
                role="status"
                className={`mb-4 px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                  activeOrgLicenseHealth === 'critical'
                    ? 'bg-rose-50 border-rose-200 text-rose-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 tabular-nums">
                  {activeOrgLicenseHealth === 'critical' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span>
                    <strong>
                      {activeOrgLicenseHealth === 'critical'
                        ? 'Urgent License Renewal:'
                        : 'License Renewal Notice:'}
                    </strong>{' '}
                    Access for <strong>{organization.name}</strong> expires in{' '}
                    <strong>
                      {activeOrgDaysLeft} {activeOrgDaysLeft === 1 ? 'day' : 'days'}
                    </strong>{' '}
                    (on <strong>{activeOrgExpiryFormatted}</strong>). Please contact the platform
                    owner to extend your license and avoid interruption.
                  </span>
                </div>
                {activeOrgLicenseHealth === 'expiring_soon' && (
                  <button
                    type="button"
                    onClick={() => setDismissedExpiryBannerOrgId(organization.id)}
                    aria-label="Dismiss renewal notice for this session"
                    className="p-1 text-amber-700 hover:text-amber-950 rounded-md hover:bg-amber-100 transition cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

          {toastNotice && (
            <div
              className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between border shadow-sm ${
                toastNotice.isError
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              <span>{toastNotice.message}</span>
              <button
                onClick={() => setToastNotice(null)}
                className="text-slate-400 hover:text-slate-700 ml-3 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              database={database}
              onNavigate={(tab) => setActiveTab(tab)}
              onSelectPatient={(id) => {
                setSelectedPatientId(id);
                setActiveTab('patients');
              }}
              onOpenNewPatientModal={() => setActiveTab('patients')}
              onOpenNewCaseModal={() => setActiveTab('casetaking')}
              onOpenNewInvoiceModal={() => setActiveTab('billing')}
              onOpenDriveModal={() => setIsDriveModalOpen(true)}
              onTriggerQuickBackup={handleTriggerQuickBackup}
              isBackingUp={isBackingUp}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentsManager
              appointments={database.appointments || []}
              patients={database.patients}
              cases={database.cases}
              settings={database.clinicSettings}
              actor={effectiveActor}
              onAppointmentsUpdated={handleAppointmentsUpdated}
              onPatientsUpdated={handlePatientsUpdated}
              onStartCaseTaking={handleStartCaseTaking}
              onGenerateInvoice={handleGenerateInvoice}
              onSelectPatient={setSelectedPatientId}
              preSelectedPatient={appointmentBookingPatient}
              onClearPreSelectedPatient={() => setAppointmentBookingPatient(null)}
            />
          )}

          {activeTab === 'patients' && (
            <PatientDirectory
              patients={database.patients}
              cases={database.cases}
              invoices={database.invoices}
              settings={database.clinicSettings}
              actor={effectiveActor}
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              onStartCaseTaking={handleStartCaseTaking}
              onGenerateInvoice={handleGenerateInvoice}
              onBookAppointment={handleBookAppointment}
              onPatientsUpdated={handlePatientsUpdated}
            />
          )}

          {activeTab === 'casetaking' && (
            <CaseTakingSheet
              patients={database.patients}
              cases={database.cases}
              activePatientId={selectedPatientId}
              settings={database.clinicSettings}
              actor={effectiveActor}
              onCasesUpdated={handleCasesUpdated}
              onPatientsUpdated={handlePatientsUpdated}
              onNavigateToRxPrint={(rxItems, pat) => handlePrintRx(rxItems, pat)}
            />
          )}

          {activeTab === 'prescriptions' && (
            <PrescriptionDispensary
              inventory={database.inventory}
              patients={database.patients}
              settings={database.clinicSettings}
              actor={effectiveActor}
              onInventoryUpdated={handleInventoryUpdated}
              onPrintRx={handlePrintRx}
            />
          )}

          {activeTab === 'billing' && (
            <BillingLedger
              invoices={database.invoices}
              patients={database.patients}
              settings={database.clinicSettings}
              actor={effectiveActor}
              onInvoicesUpdated={handleInvoicesUpdated}
              onPrintInvoice={handlePrintInvoice}
              defaultPatient={activeSelectedPatient}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesPLView
              expenses={database.expenses}
              invoices={database.invoices}
              settings={database.clinicSettings}
              actor={effectiveActor}
              onExpensesUpdated={handleExpensesUpdated}
            />
          )}
        </main>
      </div>

      {/* Footer Bar */}
      <footer className="h-8 bg-white border-t border-slate-200 px-4 sm:px-6 flex items-center justify-between text-[10px] text-slate-400 font-medium shrink-0 select-none">
        <div className="flex items-center gap-3 sm:gap-4 truncate">
          <span className="font-semibold text-slate-600 truncate">{organization.name}</span>
          <span className="hidden sm:inline">&bull;</span>
          <span className="hidden sm:inline tabular-nums">
            Server Database:{' '}
            {syncStatus === 'offline'
              ? pendingSyncCount > 0
                ? `Offline (${pendingSyncCount} queued)`
                : 'Offline Cache'
              : syncStatus === 'syncing'
              ? 'Syncing changes...'
              : 'Synced'}
          </span>
        </div>
        <div className="truncate">
          {effectiveActor.displayName} (
          {effectiveActor.effectiveRole === 'super_admin'
            ? 'Platform Owner'
            : effectiveActor.effectiveRole === 'head_doctor'
            ? 'Head Doctor'
            : 'Assistant Doctor'}
          )
        </div>
      </footer>

      {/* Modals */}
      <GoogleDriveVaultModal
        database={database}
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
        onDatabaseRestored={handleDatabaseRestored}
        onSettingsUpdated={handleSettingsUpdated}
        canRestoreOrReset={isHeadDoctorOrAdmin(effectiveActor)}
        organizationId={organization.id}
        actor={effectiveActor}
      />

      <SettingsMateriaModal
        settings={database.clinicSettings}
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        onSettingsUpdated={handleSettingsUpdated}
        canEditSettings={canEditOrgSettings(effectiveActor)}
        organizationName={organization.name}
      />

      {isHeadDoctorOrAdmin(actor) && (
        <TeamProfilesModal
          isOpen={isTeamModalOpen}
          onClose={() => setIsTeamModalOpen(false)}
          organization={organization}
          actor={actor}
          isPreviewingAssistant={isPreviewingAssistant}
          onToggleAssistantPreview={() => setIsPreviewingAssistant((prev) => !prev)}
        />
      )}

      {actor.isSuperAdmin && (
        <OrgLicenseManagerModal
          isOpen={isOrgLicenseModalOpen}
          onClose={() => setIsOrgLicenseModalOpen(false)}
          organizations={allOrganizations}
          activeOrgId={organization.id}
          superAdminUid={actor.uid}
          initialFilter={orgModalInitialFilter}
          onSelectOrg={handleSelectOrganization}
          onRefreshOrgs={handleRefreshOrganizations}
        />
      )}

      <ChangePasswordModal
        isOpen={isChangePasswordModalOpen}
        onClose={() => setIsChangePasswordModalOpen(false)}
        userEmail={actor.email}
        userName={actor.displayName}
      />

      <PWAInstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />

      {rxPrintData && (
        <RxPrintModal
          isOpen={Boolean(rxPrintData)}
          onClose={() => setRxPrintData(null)}
          patient={rxPrintData.patient}
          rxItems={rxPrintData.items}
          settings={database.clinicSettings}
        />
      )}

      {invoicePrintData && (
        <InvoicePrintModal
          isOpen={Boolean(invoicePrintData)}
          onClose={() => setInvoicePrintData(null)}
          invoice={invoicePrintData}
          settings={database.clinicSettings}
        />
      )}
    </div>
  );
}
