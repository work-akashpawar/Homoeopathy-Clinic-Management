import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Activity,
  Users,
  FileText,
  Pill,
  Receipt,
  TrendingUp,
  Cloud,
  WifiOff,
  UploadCloud,
  Stethoscope,
  BookOpen,
  Menu,
  X,
  Calendar,
  Download,
  Search,
  Building2,
  Crown,
  UserCheck,
  LogOut,
  ShieldCheck,
  Database,
  Phone,
  Eye,
  KeyRound
} from 'lucide-react';
import {
  ActiveActorContext,
  ClinicOrganization,
  ClinicSettings,
  Patient
} from '../types';
import {
  canManageTeam,
  formatCalendarExpiryDate,
  getClinicLicenseHealth,
  getLicenseDaysRemaining,
  SyncStatusState
} from '../services/clinicApi';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  settings: ClinicSettings;
  patients: Patient[];
  actor: ActiveActorContext;
  organization: ClinicOrganization;
  syncStatus: SyncStatusState;
  pendingSyncCount?: number;
  onSelectSearchPatient: (patient: Patient, action: 'profile' | 'case' | 'invoice' | 'appointment') => void;
  onOpenDriveModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenInstallModal?: () => void;
  onOpenTeamModal: () => void;
  onOpenOrgLicenseModal?: () => void;
  onTriggerQuickBackup: () => void;
  isBackingUp: boolean;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
  isPWAInstalled?: boolean;
  isPreviewingAssistant?: boolean;
  onExitAssistantPreview?: () => void;
  licenseAttentionCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  setActiveTab,
  settings,
  patients,
  actor,
  organization,
  syncStatus,
  pendingSyncCount = 0,
  onSelectSearchPatient,
  onOpenDriveModal,
  onOpenSettingsModal,
  onOpenInstallModal,
  onOpenTeamModal,
  onOpenOrgLicenseModal,
  onTriggerQuickBackup,
  isBackingUp,
  isSidebarOpen,
  setIsSidebarOpen,
  isPWAInstalled = false,
  isPreviewingAssistant = false,
  onExitAssistantPreview,
  licenseAttentionCount = 0
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K to focus Global Patient Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsMobileSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients.slice(0, 6);
    return patients
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.regNo.toLowerCase().includes(q) ||
          (p.contact || '').toLowerCase().includes(q) ||
          (p.email || '').toLowerCase().includes(q) ||
          (p.chiefComplaints || '').toLowerCase().includes(q) ||
          (p.allergies || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [patients, searchQuery]);

  const handlePickPatient = (
    pat: Patient,
    action: 'profile' | 'case' | 'invoice' | 'appointment'
  ) => {
    onSelectSearchPatient(pat, action);
    setSearchQuery('');
    setIsSearchOpen(false);
    setIsMobileSearchOpen(false);
  };

  const getInitials = (name: string) => {
    if (!name) return 'DR';
    const parts = name.replace(/^Dr\.?\s*/i, '').trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (parts[0].slice(0, 2) || 'DR').toUpperCase();
  };

  const roleLabel =
    actor.effectiveRole === 'super_admin'
      ? 'Platform Owner'
      : actor.effectiveRole === 'head_doctor'
      ? 'Head Doctor'
      : 'Assistant';

  const roleBadgeClass =
    actor.effectiveRole === 'super_admin'
      ? 'bg-amber-100 text-amber-900 border-amber-200'
      : actor.effectiveRole === 'head_doctor'
      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
      : 'bg-sky-100 text-sky-900 border-sky-200';

  return (
    <>
      {isPreviewingAssistant && onExitAssistantPreview && (
        <div className="bg-amber-500 text-slate-950 px-4 py-1.5 text-xs font-bold flex items-center justify-between gap-2 shrink-0 z-40">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              Previewing Assistant Doctor Mode — Delete buttons are hidden and edits are restricted to records you created.
            </span>
          </div>
          <button
            type="button"
            onClick={onExitAssistantPreview}
            className="px-3 py-1 bg-slate-950 text-white rounded-lg text-[11px] font-bold hover:bg-slate-800 cursor-pointer shrink-0"
          >
            Exit Preview
          </button>
        </div>
      )}

      <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-30">
        {/* Brand & Mobile Menu Toggle */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="lg:hidden p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition shrink-0"
            aria-label="Toggle navigation"
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer select-none min-w-0"
          >
            {settings.customLogoUrl ? (
              <img
                src={settings.customLogoUrl}
                alt="Logo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="bg-emerald-600 p-1.5 sm:p-2 rounded-lg text-white shadow-xs shrink-0">
                <Stethoscope className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 leading-tight truncate max-w-[125px] sm:max-w-[190px] xl:max-w-[260px]">
                {settings.clinicName || organization.name}
              </h1>
              <div className="hidden md:flex items-center gap-1.5 mt-0.5">
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${roleBadgeClass}`}
                >
                  {roleLabel}
                </span>
                <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                  {actor.displayName}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Global Patient Search Bar (Desktop) */}
        <div
          ref={searchContainerRef}
          className="relative hidden md:block flex-1 max-w-md mx-2"
        >
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              id="global-patient-search-input"
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              placeholder="Search patients by name, ID, phone, symptom... (Ctrl+K)"
              className="w-full pl-9 pr-8 py-2 bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-slate-200 focus:border-emerald-500 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear patient search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Search Results Dropdown */}
          {isSearchOpen && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span>
                  {searchQuery.trim()
                    ? `Matching Patients (${searchResults.length})`
                    : `Quick Patient Lookup (${patients.length} total)`}
                </span>
                <span className="text-emerald-700">{organization.name}</span>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {searchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No patients matched &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  searchResults.map((pat) => (
                    <div
                      key={pat.id}
                      className="p-3 hover:bg-emerald-50/50 transition flex items-center justify-between gap-2"
                    >
                      <div
                        onClick={() => handlePickPatient(pat, 'profile')}
                        className="min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900 truncate">
                            {pat.name}
                          </span>
                          <span className="font-mono text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded shrink-0">
                            {pat.regNo}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span>
                            {pat.age}y / {pat.gender}
                          </span>
                          {pat.contact && (
                            <span className="flex items-center gap-0.5">
                              <Phone className="w-2.5 h-2.5" />
                              {pat.contact}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePickPatient(pat, 'profile')}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickPatient(pat, 'case')}
                          className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Case / Follow-up
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickPatient(pat, 'invoice')}
                          className="px-2 py-1 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Bill
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Status & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Mobile Search Button */}
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen(true)}
            className="md:hidden p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
            title="Search Patients"
            aria-label="Search Patients"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Server Database Sync Status */}
          <div
            id="network-status-indicator"
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-semibold border shrink-0 ${
              !isOnline || syncStatus === 'offline'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : syncStatus === 'syncing' || pendingSyncCount > 0
                ? 'bg-sky-50 text-sky-800 border-sky-200'
                : syncStatus === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
            title={
              !isOnline || syncStatus === 'offline'
                ? `Working Offline (${pendingSyncCount} queued) — changes are saved locally and auto-sync once online`
                : syncStatus === 'syncing' || pendingSyncCount > 0
                ? `Syncing ${pendingSyncCount} offline change(s) to server database...`
                : syncStatus === 'error'
                ? 'Server sync attention needed — check your connection'
                : 'Connected to Clinic Server Database'
            }
          >
            {!isOnline || syncStatus === 'offline' ? (
              <WifiOff className="w-3 h-3 text-amber-600 shrink-0" />
            ) : (
              <Database className="w-3 h-3 text-emerald-600 shrink-0" />
            )}
            <span className="hidden xl:inline tabular-nums">
              {!isOnline || syncStatus === 'offline'
                ? pendingSyncCount > 0
                  ? `Offline (${pendingSyncCount})`
                  : 'Offline'
                : syncStatus === 'syncing' || pendingSyncCount > 0
                ? 'Syncing...'
                : syncStatus === 'error'
                ? 'Sync Retry'
                : 'Server Synced'}
            </span>
          </div>

          {/* Super Admin Quick Clinics/License Switcher */}
          {actor.isSuperAdmin && onOpenOrgLicenseModal && (
            <button
              type="button"
              onClick={onOpenOrgLicenseModal}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap border tabular-nums ${
                licenseAttentionCount > 0
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
              }`}
              title={
                licenseAttentionCount > 0
                  ? `${licenseAttentionCount} clinic(s) expiring soon or locked — open Clinics & Licenses`
                  : 'Manage Clinic Organizations & Licenses'
              }
            >
              <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="hidden lg:inline">Orgs &amp; Licenses</span>
              {licenseAttentionCount > 0 && (
                <span className="text-[11px] font-bold text-amber-800 tabular-nums">
                  ({licenseAttentionCount})
                </span>
              )}
            </button>
          )}

          {/* PWA Install Button */}
          {!isPWAInstalled && onOpenInstallModal && (
            <button
              id="btn-header-install-pwa"
              onClick={onOpenInstallModal}
              className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer shrink-0"
              title="Install app to laptop or mobile"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}

          {/* Quick Backup Shortcut (Server Snapshot / Optional Drive Backup) */}
          <button
            onClick={onTriggerQuickBackup}
            disabled={isBackingUp}
            className="hidden sm:inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition border border-slate-200 disabled:opacity-50 cursor-pointer shrink-0"
            title="Create Quick Backup Snapshot"
          >
            <UploadCloud
              className={`w-3.5 h-3.5 ${isBackingUp ? 'animate-spin text-emerald-600' : 'text-sky-600'}`}
            />
            <span className="hidden xl:inline">{isBackingUp ? 'Backing Up...' : 'Quick Backup'}</span>
          </button>

          {/* Doctor Avatar */}
          <button
            type="button"
            onClick={canManageTeam(actor) ? onOpenTeamModal : onOpenSettingsModal}
            className="w-9 h-9 rounded-full bg-slate-900 hover:bg-slate-800 border-2 border-emerald-500/40 shadow-xs flex items-center justify-center text-white font-bold text-xs cursor-pointer transition select-none shrink-0"
            title={`${actor.displayName} (${roleLabel})`}
          >
            {actor.photoURL ? (
              <img
                src={actor.photoURL}
                alt={actor.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              getInitials(actor.displayName)
            )}
          </button>
        </div>
      </header>

      {/* Mobile Global Patient Search Overlay */}
      {isMobileSearchOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs p-4 flex flex-col">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-w-lg w-full mx-auto mt-4">
            <div className="p-3 border-b border-slate-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-600 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patient by name, Reg ID, phone..."
                className="flex-1 text-xs font-medium text-slate-900 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => setIsMobileSearchOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
              {searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No matching patients found.
                </div>
              ) : (
                searchResults.map((pat) => (
                  <div key={pat.id} className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-xs text-slate-900">{pat.name}</span>
                        <span className="ml-1.5 font-mono text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                          {pat.regNo}
                        </span>
                        <p className="text-[11px] text-slate-500">
                          {pat.age}y / {pat.gender} &bull; {pat.contact}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePickPatient(pat, 'profile')}
                        className="flex-1 py-1.5 bg-slate-100 text-slate-800 rounded-lg text-[11px] font-bold"
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePickPatient(pat, 'case')}
                        className="flex-1 py-1.5 bg-emerald-600 text-white rounded-lg text-[11px] font-bold"
                      >
                        Case / Follow-up
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePickPatient(pat, 'invoice')}
                        className="flex-1 py-1.5 bg-sky-600 text-white rounded-lg text-[11px] font-bold"
                      >
                        Invoice
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  settings: ClinicSettings;
  actor: ActiveActorContext;
  organization: ClinicOrganization;
  onOpenDriveModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenTeamModal: () => void;
  onOpenOrgLicenseModal?: () => void;
  onOpenInstallModal?: () => void;
  onOpenChangePasswordModal?: () => void;
  onTriggerQuickBackup: () => void;
  onSignOut: () => void;
  isBackingUp: boolean;
  isOpen: boolean;
  onCloseMobile: () => void;
  patientCount: number;
  caseCount: number;
  lowStockCount: number;
  appointmentCount?: number;
  isPWAInstalled?: boolean;
  licenseAttentionCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  actor,
  organization,
  onOpenDriveModal,
  onOpenSettingsModal,
  onOpenTeamModal,
  onOpenOrgLicenseModal,
  onOpenInstallModal,
  onOpenChangePasswordModal,
  onSignOut,
  isOpen,
  onCloseMobile,
  patientCount,
  caseCount,
  lowStockCount,
  appointmentCount = 0,
  isPWAInstalled = false,
  licenseAttentionCount = 0
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Activity, badge: null },
    { id: 'appointments', label: 'Appointments', icon: Calendar, badge: appointmentCount > 0 ? String(appointmentCount) : null },
    { id: 'patients', label: 'Patient Directory', icon: Users, badge: patientCount > 0 ? String(patientCount) : null },
    { id: 'casetaking', label: 'Clinical Cases', icon: FileText, badge: caseCount > 0 ? String(caseCount) : null },
    { id: 'prescriptions', label: 'Dispensary', icon: Pill, badge: lowStockCount > 0 ? `${lowStockCount} low` : null, alert: lowStockCount > 0 },
    { id: 'billing', label: 'Financials & Invoicing', icon: Receipt, badge: null },
    { id: 'expenses', label: 'Expenses & P&L', icon: TrendingUp, badge: null }
  ];

  const handleSelect = (id: string) => {
    setActiveTab(id);
    onCloseMobile();
  };

  const daysLeft = getLicenseDaysRemaining(organization);
  const licenseHealth = getClinicLicenseHealth(organization);
  const formattedExpiry = formatCalendarExpiryDate(organization);
  const roleLabel =
    actor.effectiveRole === 'super_admin'
      ? 'Platform Owner'
      : actor.effectiveRole === 'head_doctor'
      ? 'Head Doctor'
      : 'Assistant Doctor';

  const sidebarLicenseLabel =
    licenseHealth === 'suspended'
      ? 'Suspended'
      : licenseHealth === 'expired'
      ? 'Expired'
      : `${daysLeft}d left`;

  const sidebarLicenseColor =
    licenseHealth === 'suspended' || licenseHealth === 'expired' || licenseHealth === 'critical'
      ? 'text-rose-300'
      : licenseHealth === 'expiring_soon'
      ? 'text-amber-300'
      : 'text-emerald-300';

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`w-64 bg-slate-900 text-slate-300 flex flex-col p-4 shrink-0 fixed lg:static inset-y-0 left-0 z-50 transform transition-transform duration-200 ease-in-out overflow-y-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Active Clinic Org & License Card */}
        <div className="mb-3 p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="font-semibold text-emerald-400 flex items-center gap-1">
              <Building2 className="w-3 h-3 shrink-0" />
              <span>Active Clinic</span>
            </span>
            <span className={`font-semibold tabular-nums whitespace-nowrap ${sidebarLicenseColor}`}>
              {sidebarLicenseLabel}
            </span>
          </div>
          <p className="text-xs font-bold text-white truncate">{organization.name}</p>
          <p className="text-[10px] text-slate-400 tabular-nums truncate">
            {licenseHealth === 'suspended'
              ? 'Access suspended by owner'
              : `Valid until ${formattedExpiry}`}
          </p>
        </div>

        {/* Navigation Items */}
        <div className="space-y-1 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`sidebar-nav-${item.id}`}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-sm font-medium ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      isActive
                        ? 'bg-emerald-700 text-emerald-100'
                        : item.alert
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-2 border-t border-slate-800/80 my-2" />

          {/* Platform Owner Multi-Clinic & License Manager */}
          {actor.isSuperAdmin && onOpenOrgLicenseModal && (
            <button
              id="sidebar-nav-org-licenses"
              onClick={() => {
                onOpenOrgLicenseModal();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-amber-300 hover:bg-amber-950/50 hover:text-amber-200 transition-colors text-sm font-semibold cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">Clinics &amp; Licenses</span>
              </div>
              {licenseAttentionCount > 0 ? (
                <span className="text-[11px] font-bold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                  {licenseAttentionCount} due
                </span>
              ) : (
                <span className="text-[10px] text-amber-400/80 font-medium whitespace-nowrap shrink-0">
                  Owner
                </span>
              )}
            </button>
          )}

          {/* Clinic Doctor Profiles / Team RBAC (Head Doctor & Super Admin) */}
          {canManageTeam(actor) && (
            <button
              id="sidebar-nav-team-profiles"
              onClick={() => {
                onOpenTeamModal();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors text-sm font-medium cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>Doctor Profiles</span>
              </div>
            </button>
          )}

          {/* Clinic Backup & Recovery Center (Server, Local JSON, Optional Drive) */}
          <button
            id="sidebar-nav-backup-restore"
            onClick={() => {
              onOpenDriveModal();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors text-sm font-medium cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Cloud className="w-4 h-4 text-sky-400" />
              <span>Backup &amp; Recovery</span>
            </div>
          </button>

          {/* Materia Medica & Org Settings */}
          <button
            id="sidebar-nav-settings"
            onClick={() => {
              onOpenSettingsModal();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors text-sm font-medium cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="w-4 h-4 text-slate-400" />
              <span>{canManageTeam(actor) ? 'Org Settings & Materia' : 'Materia Medica'}</span>
            </div>
          </button>

          {/* PWA Install Button */}
          {!isPWAInstalled && onOpenInstallModal && (
            <button
              id="sidebar-nav-install-pwa"
              onClick={() => {
                onOpenInstallModal();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-500/30 text-emerald-300 hover:text-white transition-colors text-sm font-semibold cursor-pointer mt-2"
            >
              <div className="flex items-center gap-3">
                <Download className="w-4 h-4 text-emerald-400" />
                <span>Install App (PWA)</span>
              </div>
              <span className="text-[10px] bg-emerald-500 text-slate-950 px-1.5 py-0.5 rounded font-black uppercase">
                Offline
              </span>
            </button>
          )}
        </div>

        {/* Signed-in Doctor Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
          <div className="px-2 py-1.5 rounded-lg bg-slate-800/60">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              <span>{roleLabel}</span>
            </div>
            <p className="text-xs font-bold text-white truncate mt-0.5">{actor.displayName}</p>
            <p className="text-[10px] text-slate-400 truncate">{actor.email}</p>
          </div>
          {onOpenChangePasswordModal && (
            <button
              type="button"
              onClick={() => {
                onOpenChangePasswordModal();
                onCloseMobile();
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
              <span>Change Password</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 text-xs font-bold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
