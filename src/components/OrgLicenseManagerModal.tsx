import React, { useMemo, useState } from 'react';
import {
  Building2,
  KeyRound,
  Plus,
  X,
  CheckCircle,
  AlertTriangle,
  CalendarClock,
  Calendar,
  ShieldAlert,
  ArrowRightLeft,
  RefreshCw,
  Crown,
  Copy,
  Check,
  Search,
} from 'lucide-react';
import { ClinicOrganization, LicensePlan, LicenseStatus, OrgMember } from '../types';
import {
  createClinicOrganization,
  updateOrganizationLicense,
  getLicenseDaysRemaining,
  getClinicLicenseHealth,
  formatCalendarExpiryDate,
  toLocalDateInputValue,
  getDaysUntilCalendarDate,
  generateStrongPassword,
  listOrgMembers,
  resetOrgUserPassword,
  LICENSE_EXPIRING_SOON_DAYS,
} from '../services/clinicApi';

type CreateValidityMode = LicensePlan | 'exact_date';
type EditLicenseMode = 'extend_current' | 'reset_from_today' | 'set_exact_date';
type OrgFilterTab = 'all' | 'active' | 'expiring_soon' | 'locked';

interface OrgLicenseManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  organizations: ClinicOrganization[];
  activeOrgId: string;
  superAdminUid: string;
  initialFilter?: OrgFilterTab;
  onSelectOrg: (orgId: string) => Promise<void>;
  onRefreshOrgs: () => Promise<void>;
}

function getDefaultFutureDateInput(daysAhead = 365): string {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return toLocalDateInputValue(target);
}

export const OrgLicenseManagerModal: React.FC<OrgLicenseManagerModalProps> = ({
  isOpen,
  onClose,
  organizations,
  activeOrgId,
  initialFilter = 'all',
  onSelectOrg,
  onRefreshOrgs,
}) => {
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrgFilterTab>(initialFilter);

  // Create Clinic Form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [clinicName, setClinicName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState(() => generateStrongPassword(12));
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [licensePlan, setLicensePlan] = useState<CreateValidityMode>('1_year');
  const [customDays, setCustomDays] = useState<number>(90);
  const [createExactDate, setCreateExactDate] = useState<string>(() =>
    getDefaultFutureDateInput(365)
  );

  // Handover Credentials Banner
  const [issuedClinicCreds, setIssuedClinicCreds] = useState<{
    clinicName: string;
    doctorName: string;
    email: string;
    password: string;
    title: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // License Editor state
  const [editingLicenseOrgId, setEditingLicenseOrgId] = useState<string | null>(null);
  const [editPlan, setEditPlan] = useState<LicensePlan>('1_year');
  const [editDays, setEditDays] = useState<number>(365);
  const [editMode, setEditMode] = useState<EditLicenseMode>('extend_current');
  const [editExactDate, setEditExactDate] = useState<string>(() => getDefaultFutureDateInput(365));

  // Inline Head Doctor Password Reset state
  const [resetPassOrgId, setResetPassOrgId] = useState<string | null>(null);
  const [resetPassMembers, setResetPassMembers] = useState<OrgMember[]>([]);
  const [resetPassTargetUid, setResetPassTargetUid] = useState<string>('');
  const [resetPassValue, setResetPassValue] = useState<string>('');
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const todayDateInput = toLocalDateInputValue(new Date());

  // Sync initialFilter when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setStatusFilter(initialFilter);
    }
  }, [isOpen, initialFilter]);

  const summary = useMemo(() => {
    let active = 0;
    let expiringSoon = 0;
    let locked = 0;
    for (const org of organizations) {
      const health = getClinicLicenseHealth(org);
      if (health === 'active') {
        active += 1;
      } else if (health === 'expiring_soon' || health === 'critical') {
        expiringSoon += 1;
      } else {
        locked += 1;
      }
    }
    return {
      total: organizations.length,
      active,
      expiringSoon,
      locked,
    };
  }, [organizations]);

  const filteredOrganizations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organizations.filter((org) => {
      const health = getClinicLicenseHealth(org);
      if (statusFilter === 'active' && health !== 'active') return false;
      if (statusFilter === 'expiring_soon' && health !== 'expiring_soon' && health !== 'critical') {
        return false;
      }
      if (statusFilter === 'locked' && health !== 'expired' && health !== 'suspended') {
        return false;
      }
      if (!q) return true;
      return (
        org.name.toLowerCase().includes(q) ||
        org.ownerEmail.toLowerCase().includes(q) ||
        org.id.toLowerCase().includes(q)
      );
    });
  }, [organizations, searchQuery, statusFilter]);

  if (!isOpen) return null;

  const createExactDaysPreview =
    licensePlan === 'exact_date' ? getDaysUntilCalendarDate(createExactDate) : null;
  const editExactDaysPreview =
    editMode === 'set_exact_date' ? getDaysUntilCalendarDate(editExactDate) : null;

  const handleCopyCredentials = () => {
    if (!issuedClinicCreds) return;
    const text = `Clinic: ${issuedClinicCreds.clinicName}\nHead Doctor: ${issuedClinicCreds.doctorName}\nLogin Email: ${issuedClinicCreds.email}\nPassword: ${issuedClinicCreds.password}`;
    navigator.clipboard?.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  };

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicName.trim() || !ownerEmail.trim() || ownerPassword.length < 8) {
      setToast({
        text: 'Please enter clinic name, Head Doctor email, and an initial password (min. 8 characters).',
        type: 'error',
      });
      return;
    }

    if (licensePlan === 'exact_date') {
      const daysUntil = getDaysUntilCalendarDate(createExactDate);
      if (daysUntil === null || daysUntil < 1) {
        setToast({
          text: 'Please choose today or a future calendar date for the clinic expiry.',
          type: 'error',
        });
        return;
      }
    }

    setIsSubmitting(true);
    setToast(null);
    try {
      const cleanClinic = clinicName.trim();
      const cleanOwner = ownerName.trim() || 'Head Doctor';
      const cleanEmail = ownerEmail.trim().toLowerCase();
      const plainPassword = ownerPassword;

      const created = await createClinicOrganization({
        name: cleanClinic,
        ownerName: cleanOwner,
        ownerEmail: cleanEmail,
        ownerPassword: plainPassword,
        licensePlan,
        customDays: licensePlan === 'custom' ? customDays : undefined,
        exactExpiryDate: licensePlan === 'exact_date' ? createExactDate : undefined,
        currencySymbol,
      });

      await onRefreshOrgs();
      setIssuedClinicCreds({
        clinicName: created.organization.name,
        doctorName: cleanOwner,
        email: cleanEmail,
        password: plainPassword,
        title: 'New Clinic Provisioned',
      });
      setClinicName('');
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPassword(generateStrongPassword(12));
      setLicensePlan('1_year');
      setCustomDays(90);
      setCreateExactDate(getDefaultFutureDateInput(365));
      setShowCreateForm(false);
      setToast({
        text: `Clinic "${created.organization.name}" created — active through ${formatCalendarExpiryDate(
          created.organization
        )}.`,
        type: 'success',
      });
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not create clinic organization.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenResetPassword = async (org: ClinicOrganization) => {
    if (resetPassOrgId === org.id) {
      setResetPassOrgId(null);
      return;
    }
    setEditingLicenseOrgId(null);
    setResetPassOrgId(org.id);
    setResetPassValue(generateStrongPassword(12));
    setIsLoadingMembers(true);
    try {
      const users = await listOrgMembers(org.id);
      const resettable = users.filter((u) => u.role !== 'super_admin');
      setResetPassMembers(resettable);
      const defaultHead = resettable.find((u) => u.role === 'head_doctor') || resettable[0];
      setResetPassTargetUid(defaultHead ? defaultHead.uid : '');
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not load clinic staff accounts.', type: 'error' });
      setResetPassOrgId(null);
    } finally {
      setIsLoadingMembers(false);
    }
  };

  const handleApplyPasswordReset = async (org: ClinicOrganization) => {
    if (!resetPassTargetUid || resetPassValue.length < 8) {
      setToast({
        text: 'Select a doctor account and enter a new password (min. 8 characters).',
        type: 'error',
      });
      return;
    }
    setIsSubmitting(true);
    setToast(null);
    try {
      const target = resetPassMembers.find((u) => u.uid === resetPassTargetUid);
      const plainPassword = resetPassValue;
      await resetOrgUserPassword(org.id, resetPassTargetUid, plainPassword);
      setResetPassOrgId(null);
      if (target) {
        setIssuedClinicCreds({
          clinicName: org.name,
          doctorName: target.displayName,
          email: target.email,
          password: plainPassword,
          title: 'Doctor Password Reset',
        });
      }
      setToast({
        text: `Password updated for ${target?.displayName || 'doctor'} in "${org.name}".`,
        type: 'success',
      });
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not reset doctor password.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyLicenseUpdate = async (org: ClinicOrganization) => {
    if (editMode === 'set_exact_date' && !editExactDate.trim()) {
      setToast({ text: 'Please select an exact calendar expiry date.', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    setToast(null);
    try {
      const duration =
        editPlan === '6_months' ? 180 : editPlan === '1_year' ? 365 : Math.max(1, editDays);

      const updatedOrg = await updateOrganizationLicense(org.id, {
        licenseStatus: 'active',
        licensePlan: editMode === 'set_exact_date' ? 'custom' : editPlan,
        durationDays: duration,
        mode: editMode,
        exactExpiryDate: editMode === 'set_exact_date' ? editExactDate : undefined,
      });
      await onRefreshOrgs();
      setEditingLicenseOrgId(null);

      const formattedDate = formatCalendarExpiryDate(updatedOrg);
      setToast({
        text:
          editMode === 'set_exact_date'
            ? `Exact expiry date for "${org.name}" set to ${formattedDate}.`
            : `Updated license for "${org.name}" — now valid through ${formattedDate}.`,
        type: 'success',
      });
    } catch (err: any) {
      setToast({ text: err?.message || 'Failed to update license.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleSuspend = async (org: ClinicOrganization) => {
    const nextStatus: LicenseStatus = org.licenseStatus === 'suspended' ? 'active' : 'suspended';
    setIsSubmitting(true);
    setToast(null);
    try {
      await updateOrganizationLicense(org.id, {
        licenseStatus: nextStatus,
        licensePlan: org.licensePlan,
        durationDays: org.licenseDurationDays,
        mode: 'status_only',
      });
      await onRefreshOrgs();
      setToast({
        text:
          nextStatus === 'suspended'
            ? `License suspended for "${org.name}". Clinic access is now locked.`
            : `License reactivated for "${org.name}".`,
        type: 'success',
      });
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not update license status.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-300 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">
                Multi-Clinic Organizations &amp; License Control
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Provision isolated clinics, set exact expiry dates, and control active access
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Clinics & Licenses modal"
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`px-6 py-3 text-xs font-semibold flex items-center justify-between gap-2 border-b ${
              toast.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Handover Credentials Banner */}
          {issuedClinicCreds && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-emerald-700" />
                  <span>
                    {issuedClinicCreds.title} — {issuedClinicCreds.clinicName}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedCreds ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCreds ? 'Copied' : 'Copy Credentials'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] bg-white p-3 rounded-lg border border-emerald-200">
                <div>
                  <span className="text-slate-500 font-sans block text-[10px]">Doctor</span>
                  <span className="font-bold text-slate-900">{issuedClinicCreds.doctorName}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block text-[10px]">Login Email</span>
                  <span className="font-bold text-slate-900">{issuedClinicCreds.email}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block text-[10px]">Password</span>
                  <span className="font-bold text-emerald-800 select-all">
                    {issuedClinicCreds.password}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Action Toolbar + Clean Unboxed Summary Strip */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">Licensed Clinic Organizations</h3>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 tabular-nums">
                <span>
                  <strong className="text-slate-900">{summary.total}</strong> Total
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-emerald-700">{summary.active}</strong> Active
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong
                    className={summary.expiringSoon > 0 ? 'text-amber-700' : 'text-slate-700'}
                  >
                    {summary.expiringSoon}
                  </strong>{' '}
                  Expiring Soon (&le;{LICENSE_EXPIRING_SOON_DAYS}d)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className={summary.locked > 0 ? 'text-rose-700' : 'text-slate-700'}>
                    {summary.locked}
                  </strong>{' '}
                  Locked / Expired
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onRefreshOrgs}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{showCreateForm ? 'Close Form' : 'Add New Clinic'}</span>
              </button>
            </div>
          </div>

          {/* Owner Attention Strip (only when clinics need renewal or are locked) */}
          {(summary.expiringSoon > 0 || summary.locked > 0) && (
            <div className="px-4 py-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 tabular-nums">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {summary.expiringSoon > 0 && (
                    <>
                      <strong>{summary.expiringSoon}</strong>{' '}
                      {summary.expiringSoon === 1 ? 'clinic expires' : 'clinics expire'} within{' '}
                      {LICENSE_EXPIRING_SOON_DAYS} days
                    </>
                  )}
                  {summary.expiringSoon > 0 && summary.locked > 0 && ' · '}
                  {summary.locked > 0 && (
                    <>
                      <strong>{summary.locked}</strong>{' '}
                      {summary.locked === 1 ? 'clinic is' : 'clinics are'} currently locked or
                      expired
                    </>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {summary.expiringSoon > 0 && statusFilter !== 'expiring_soon' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('expiring_soon')}
                    className="text-amber-900 hover:text-amber-950 font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    View Expiring Soon
                  </button>
                )}
                {summary.locked > 0 && statusFilter !== 'locked' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('locked')}
                    className="text-rose-700 hover:text-rose-900 font-semibold underline underline-offset-2 cursor-pointer whitespace-nowrap"
                  >
                    View Locked
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Create New Clinic Form */}
          {showCreateForm && (
            <form
              onSubmit={handleCreateOrg}
              className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <Building2 className="w-4 h-4 text-emerald-700" />
                  <span>Provision New Isolated Clinic Organization</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  Unlimited patients &amp; staff while active
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Clinic Organization Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Aarogya Homeopathic Clinic"
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Head Doctor Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Ananya Kulkarni"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Head Doctor Login Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. dr.ananya@yourclinic.com"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-medium focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">
                      Initial Head Doctor Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setOwnerPassword(generateStrongPassword(12))}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Default Currency
                  </label>
                  <select
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-hidden focus:border-emerald-500"
                  >
                    <option value="₹">INR (₹)</option>
                    <option value="$">USD ($)</option>
                    <option value="£">GBP (£)</option>
                    <option value="€">EUR (€)</option>
                    <option value="AED ">AED</option>
                  </select>
                </div>
              </div>

              {/* License Duration / Exact Calendar Date Selector */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <label className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-700" />
                  <span>Access Validity Period</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: '6_months' as CreateValidityMode, label: '6 Months', sub: '180 days' },
                    { id: '1_year' as CreateValidityMode, label: '1 Year', sub: '365 days' },
                    { id: 'custom' as CreateValidityMode, label: 'Custom Days', sub: 'Enter days' },
                    {
                      id: 'exact_date' as CreateValidityMode,
                      label: 'Exact Date',
                      sub: 'Pick calendar date',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLicensePlan(opt.id)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        licensePlan === opt.id
                          ? 'bg-emerald-50 border-emerald-500 text-slate-900'
                          : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span className="font-bold text-slate-900 block whitespace-nowrap">
                        {opt.label}
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums">{opt.sub}</span>
                    </button>
                  ))}
                </div>

                {licensePlan === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={1}
                      max={36500}
                      value={customDays}
                      onChange={(e) =>
                        setCustomDays(Math.max(1, parseInt(e.target.value, 10) || 30))
                      }
                      className="w-28 p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold tabular-nums"
                    />
                    <span className="text-slate-600 font-medium">days from today</span>
                  </div>
                )}

                {licensePlan === 'exact_date' && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <input
                      type="date"
                      required
                      min={todayDateInput}
                      value={createExactDate}
                      onChange={(e) => setCreateExactDate(e.target.value)}
                      className="p-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-semibold text-slate-900 tabular-nums focus:outline-hidden focus:border-emerald-500"
                    />
                    {createExactDaysPreview !== null && (
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          createExactDaysPreview < 1 ? 'text-rose-700' : 'text-slate-600'
                        }`}
                      >
                        {createExactDaysPreview < 1
                          ? 'Select today or a future date'
                          : `Access active for ${createExactDaysPreview} ${
                              createExactDaysPreview === 1 ? 'day' : 'days'
                            } (through end of day)`}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-semibold cursor-pointer"
                >
                  {isSubmitting ? 'Creating Organization...' : 'Create Clinic & Issue License'}
                </button>
              </div>
            </form>
          )}

          {/* Live Search & Segmented Status Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-200">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clinics by name, doctor email, or ID..."
                className="w-full pl-8 pr-8 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-emerald-500 rounded-xl text-xs text-slate-800 focus:outline-hidden transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear clinic search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Filter clinics by license status"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto shrink-0"
            >
              {(
                [
                  { id: 'all', label: 'All', count: summary.total },
                  { id: 'active', label: 'Active', count: summary.active },
                  { id: 'expiring_soon', label: 'Expiring Soon', count: summary.expiringSoon },
                  { id: 'locked', label: 'Locked', count: summary.locked },
                ] as const
              ).map((tab) => {
                const isSelected = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Organizations List */}
          <div className="space-y-2.5">
            {filteredOrganizations.length === 0 ? (
              <div className="p-8 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">
                  No clinics match your current search or filter.
                </p>
                <p className="text-xs text-slate-500">
                  Try clearing your search term or switching back to all clinics.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="mt-1 px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg font-semibold text-xs cursor-pointer"
                >
                  Show All Clinics
                </button>
              </div>
            ) : (
              filteredOrganizations.map((org) => {
                const health = getClinicLicenseHealth(org);
                const daysLeft = getLicenseDaysRemaining(org);
                const formattedExpiry = formatCalendarExpiryDate(org);
                const isCurrent = org.id === activeOrgId;
                const isEditingThis = editingLicenseOrgId === org.id;
                const isResettingThis = resetPassOrgId === org.id;

                const statusText =
                  health === 'suspended'
                    ? 'Suspended'
                    : health === 'expired'
                    ? 'Expired'
                    : health === 'critical'
                    ? `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} (Urgent)`
                    : health === 'expiring_soon'
                    ? `Expiring soon · ${daysLeft} days left`
                    : `Active · ${daysLeft} days left`;

                const statusColorClass =
                  health === 'suspended' || health === 'expired' || health === 'critical'
                    ? 'text-rose-700'
                    : health === 'expiring_soon'
                    ? 'text-amber-700'
                    : 'text-emerald-700';

                return (
                  <div
                    key={org.id}
                    className={`p-4 rounded-xl border transition space-y-3 ${
                      isCurrent
                        ? 'bg-emerald-50/35 border-emerald-300'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-sm font-bold text-slate-900">{org.name}</span>
                          {isCurrent && (
                            <span className="text-[11px] font-semibold text-emerald-700">
                              Active Workspace
                            </span>
                          )}
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className={`text-xs font-semibold tabular-nums ${statusColorClass}`}>
                            {statusText}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                          <span>
                            Head Doctor:{' '}
                            <strong className="text-slate-700 font-medium">{org.ownerEmail}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            Valid until:{' '}
                            <strong className="text-slate-700 font-semibold">
                              {formattedExpiry}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[10px] text-slate-400">{org.id}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={async () => {
                              await onSelectOrg(org.id);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold transition cursor-pointer whitespace-nowrap"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span>Switch Into Clinic</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleOpenResetPassword(org)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{isResettingThis ? 'Close Reset' : 'Reset Password'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setResetPassOrgId(null);
                            if (isEditingThis) {
                              setEditingLicenseOrgId(null);
                            } else {
                              setEditingLicenseOrgId(org.id);
                              setEditPlan('1_year');
                              setEditDays(365);
                              setEditMode('set_exact_date');
                              setEditExactDate(toLocalDateInputValue(org.licenseExpiryMs));
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-amber-50 text-amber-800 border border-amber-300 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          <span>{isEditingThis ? 'Close License' : 'Control License'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleToggleSuspend(org)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold border transition cursor-pointer whitespace-nowrap ${
                            org.licenseStatus === 'suspended'
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>{org.licenseStatus === 'suspended' ? 'Reactivate' : 'Suspend'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Reset Doctor Password Drawer */}
                    {isResettingThis && (
                      <div className="pt-3 border-t border-slate-200 space-y-3">
                        <span className="font-semibold text-slate-800 block">
                          Reset Doctor Password in {org.name}
                        </span>
                        {isLoadingMembers ? (
                          <p className="text-slate-500">Loading clinic accounts...</p>
                        ) : resetPassMembers.length === 0 ? (
                          <p className="text-slate-500">
                            No separate Head Doctor or Assistant accounts exist in this clinic yet
                            (use Change Password in the sidebar to update your own Platform Owner
                            password).
                          </p>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <select
                              value={resetPassTargetUid}
                              onChange={(e) => setResetPassTargetUid(e.target.value)}
                              className="p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                            >
                              {resetPassMembers.map((m) => (
                                <option key={m.uid} value={m.uid}>
                                  {m.displayName} (
                                  {m.role === 'head_doctor' ? 'Head Doctor' : 'Assistant'}) —{' '}
                                  {m.email}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={resetPassValue}
                              onChange={(e) => setResetPassValue(e.target.value)}
                              minLength={8}
                              placeholder="New password"
                              className="flex-1 p-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setResetPassValue(generateStrongPassword(12))}
                              className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-[11px] text-slate-700 cursor-pointer whitespace-nowrap"
                            >
                              Generate
                            </button>
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => void handleApplyPasswordReset(org)}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-semibold text-xs cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              Save Password
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Inline License Control Drawer */}
                    {isEditingThis && (
                      <div className="pt-3 border-t border-slate-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            License Expiry Control — {org.name}
                          </span>
                          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                            {(
                              [
                                { id: 'set_exact_date', label: 'Exact Date' },
                                { id: 'extend_current', label: 'Add to Current' },
                                { id: 'reset_from_today', label: 'Set From Today' },
                              ] as const
                            ).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setEditMode(m.id)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                                  editMode === m.id
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {editMode === 'set_exact_date' ? (
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`exact-date-${org.id}`}
                                className="text-slate-600 font-medium whitespace-nowrap"
                              >
                                Expire at end of day:
                              </label>
                              <input
                                id={`exact-date-${org.id}`}
                                type="date"
                                value={editExactDate}
                                onChange={(e) => setEditExactDate(e.target.value)}
                                className="p-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs font-semibold text-slate-900 tabular-nums focus:outline-hidden focus:border-emerald-500"
                              />
                            </div>
                            {editExactDaysPreview !== null && (
                              <span
                                className={`text-xs font-medium tabular-nums ${
                                  editExactDaysPreview <= 0
                                    ? 'text-rose-700'
                                    : editExactDaysPreview <= LICENSE_EXPIRING_SOON_DAYS
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {editExactDaysPreview <= 0
                                  ? 'Past date — clinic will lock immediately'
                                  : `${editExactDaysPreview} ${
                                      editExactDaysPreview === 1 ? 'day' : 'days'
                                    } remaining`}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={isSubmitting || !editExactDate}
                              onClick={() => handleApplyLicenseUpdate(org)}
                              className="ml-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              Apply Exact Date
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditPlan('6_months');
                                setEditDays(180);
                              }}
                              className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer whitespace-nowrap tabular-nums ${
                                editPlan === '6_months'
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              6 Months (180d)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditPlan('1_year');
                                setEditDays(365);
                              }}
                              className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer whitespace-nowrap tabular-nums ${
                                editPlan === '1_year'
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              1 Year (365d)
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditPlan('custom')}
                              className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer whitespace-nowrap ${
                                editPlan === 'custom'
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              Custom Days
                            </button>

                            {editPlan === 'custom' && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={36500}
                                  value={editDays}
                                  onChange={(e) =>
                                    setEditDays(Math.max(1, parseInt(e.target.value, 10) || 30))
                                  }
                                  className="w-24 p-1.5 border border-slate-300 rounded-lg font-bold tabular-nums"
                                />
                                <span className="text-slate-500">days</span>
                              </div>
                            )}

                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => handleApplyLicenseUpdate(org)}
                              className="ml-auto px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              Apply License
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            Changes take effect immediately across all devices on next server sync.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
