import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  X,
  CheckCircle,
  AlertTriangle,
  Trash2,
  UserCheck,
  UserX,
  Eye,
  Lock,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  ActiveActorContext,
  ClinicOrganization,
  ClinicUserRole,
  OrgMember,
} from '../types';
import {
  listOrgMembers,
  createOrgUser,
  updateOrgMemberStatus,
  resetOrgUserPassword,
  removeOrgMember,
  generateStrongPassword,
} from '../services/clinicApi';

interface TeamProfilesModalProps {
  isOpen: boolean;
  onClose: () => void;
  organization: ClinicOrganization;
  actor: ActiveActorContext;
  isPreviewingAssistant: boolean;
  onToggleAssistantPreview: () => void;
}

export const TeamProfilesModal: React.FC<TeamProfilesModalProps> = ({
  isOpen,
  onClose,
  organization,
  actor,
  isPreviewingAssistant,
  onToggleAssistantPreview,
}) => {
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Create Staff Account Form (Direct password creation — zero SMTP / zero invites)
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState(() => generateStrongPassword(12));
  const [staffRole, setStaffRole] = useState<ClinicUserRole>('assistant');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Created / Reset Credentials Banner for easy copy-paste handover
  const [issuedCredentials, setIssuedCredentials] = useState<{
    name: string;
    email: string;
    password: string;
    actionLabel: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Inline Password Reset Drawer
  const [resetTargetUid, setResetTargetUid] = useState<string | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState('');

  // Confirm Remove Drawer
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadTeam = useCallback(async () => {
    setIsLoading(true);
    try {
      const mList = await listOrgMembers(organization.id);
      setMembers(mList);
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not load clinic team profiles.', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  }, [organization.id]);

  useEffect(() => {
    if (isOpen) {
      setToast(null);
      setIssuedCredentials(null);
      setResetTargetUid(null);
      setConfirmRemoveUid(null);
      void loadTeam();
    }
  }, [isOpen, loadTeam]);

  if (!isOpen) return null;

  const handleCopyCredentials = () => {
    if (!issuedCredentials) return;
    const text = `Clinic: ${organization.name}\nDoctor: ${issuedCredentials.name}\nEmail: ${issuedCredentials.email}\nPassword: ${issuedCredentials.password}`;
    navigator.clipboard?.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim() || staffPassword.length < 8) {
      setToast({
        text: 'Enter full name, valid clinic email, and an initial password (at least 8 characters).',
        type: 'error',
      });
      return;
    }

    setIsSubmitting(true);
    setToast(null);
    try {
      const roleToAssign: ClinicUserRole = actor.isSuperAdmin ? staffRole : 'assistant';
      const normalizedEmail = staffEmail.trim().toLowerCase();
      const plainPass = staffPassword;
      const cleanName = staffName.trim();

      await createOrgUser(organization.id, {
        displayName: cleanName,
        email: normalizedEmail,
        password: plainPass,
        role: roleToAssign,
      });

      setIssuedCredentials({
        name: cleanName,
        email: normalizedEmail,
        password: plainPass,
        actionLabel: 'New Staff Login Created',
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPassword(generateStrongPassword(12));
      setStaffRole('assistant');
      setToast({
        text: `Account created for ${cleanName}. Share the login credentials below—they can sign in immediately.`,
        type: 'success',
      });
      await loadTeam();
    } catch (err: any) {
      setToast({ text: err?.message || 'Failed to create staff profile.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (member: OrgMember) => {
    if (resetNewPassword.length < 8) {
      setToast({ text: 'New password must be at least 8 characters long.', type: 'error' });
      return;
    }
    setIsSubmitting(true);
    setToast(null);
    try {
      const plainPass = resetNewPassword;
      await resetOrgUserPassword(organization.id, member.uid, plainPass);
      setResetTargetUid(null);
      setResetNewPassword('');
      setIssuedCredentials({
        name: member.displayName,
        email: member.email,
        password: plainPass,
        actionLabel: 'Password Reset Complete',
      });
      setToast({
        text: `Password reset for ${member.displayName}. Existing sessions were revoked immediately.`,
        type: 'success',
      });
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not reset password.', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleMember = async (member: OrgMember) => {
    const nextStatus = member.status === 'active' ? 'disabled' : 'active';
    try {
      await updateOrgMemberStatus(organization.id, member.uid, nextStatus);
      setToast({
        text: `${member.displayName} is now ${nextStatus === 'active' ? 'Active' : 'Disabled'}.`,
        type: 'success',
      });
      await loadTeam();
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not update member status.', type: 'error' });
    }
  };

  const handleRemoveMember = async (member: OrgMember) => {
    try {
      await removeOrgMember(organization.id, member.uid);
      setConfirmRemoveUid(null);
      setToast({
        text: `Removed ${member.displayName} from ${organization.name}.`,
        type: 'success',
      });
      await loadTeam();
    } catch (err: any) {
      setToast({ text: err?.message || 'Could not remove member.', type: 'error' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Doctor Profiles &amp; Password Control</h2>
              <p className="text-xs text-slate-300">
                {organization.name} · Create accounts and reset staff passwords directly
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close doctor profiles modal"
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
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Credentials Handover Banner */}
          {issuedCredentials && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-emerald-700" />
                  <span>
                    {issuedCredentials.actionLabel} — {issuedCredentials.name}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                >
                  {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCreds ? 'Copied Credentials' : 'Copy Email & Password'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] bg-white p-3 rounded-lg border border-emerald-200">
                <div>
                  <span className="text-slate-500 font-sans block text-[10px]">Login Email</span>
                  <span className="font-bold text-slate-900">{issuedCredentials.email}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block text-[10px]">Password</span>
                  <span className="font-bold text-emerald-800 select-all">
                    {issuedCredentials.password}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-emerald-800">
                Save or share these credentials now. For security, passwords are stored as one-way hashes and cannot be viewed again later (you can always set a new one via Reset Password).
              </p>
            </div>
          )}

          {/* Permission Summary Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Head Doctor Profile</span>
              </div>
              <ul className="text-[11px] text-slate-600 space-y-1 list-disc list-inside">
                <li>Full view, create, edit &amp; delete access across all clinic records</li>
                <li>Manage clinic settings, fees, server &amp; local backups</li>
                <li>Create, disable, remove, or reset passwords for Assistant Doctors</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Lock className="w-4 h-4 text-sky-600" />
                <span>Assistant Doctor Profile</span>
              </div>
              <ul className="text-[11px] text-slate-600 space-y-1 list-disc list-inside">
                <li>Create new patients, cases, follow-ups, appointments &amp; bills</li>
                <li>Search patients, view details &amp; add follow-ups to any case</li>
                <li>Can edit only their own records; cannot delete previous records</li>
              </ul>
            </div>
          </div>

          {/* Role Preview Toggle */}
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-bold text-amber-950 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-amber-700" />
                <span>Test Assistant View Mode</span>
              </span>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Preview how the app behaves for an Assistant Doctor (hides delete controls and locks edits to previous records).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleAssistantPreview();
                onClose();
              }}
              className={`px-4 py-2 rounded-xl font-bold text-xs transition shrink-0 cursor-pointer ${
                isPreviewingAssistant
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-amber-600 text-white hover:bg-amber-700'
              }`}
            >
              {isPreviewingAssistant ? 'Exit Assistant Preview' : 'Switch to Assistant View'}
            </button>
          </div>

          {/* Add Staff / Assistant Form */}
          <form
            onSubmit={handleCreateUser}
            className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5"
          >
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <UserPlus className="w-4 h-4 text-emerald-600" />
              <span>Create Doctor / Assistant Account for {organization.name}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Sneha Patil"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Clinic Email *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. assistant@yourclinic.com"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">Initial Password *</label>
                  <button
                    type="button"
                    onClick={() => setStaffPassword(generateStrongPassword(12))}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Generate</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Profile Role</label>
                <select
                  value={actor.isSuperAdmin ? staffRole : 'assistant'}
                  disabled={!actor.isSuperAdmin}
                  onChange={(e) => setStaffRole(e.target.value as ClinicUserRole)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold disabled:bg-slate-100"
                >
                  <option value="assistant">Assistant Doctor</option>
                  {actor.isSuperAdmin && <option value="head_doctor">Head Doctor</option>}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Creating Account...' : 'Create Staff Account'}</span>
              </button>
            </div>
          </form>

          {/* Active Members */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
              Clinic Accounts ({members.length})
            </h3>
            {isLoading ? (
              <p className="text-slate-400 py-4 text-center">Loading staff accounts...</p>
            ) : members.length === 0 ? (
              <p className="text-slate-500 p-4 bg-slate-50 rounded-xl border border-slate-200 text-center">
                No staff accounts found in this clinic.
              </p>
            ) : (
              members.map((m) => {
                const isSelf = m.uid === actor.uid;
                const isOwnerRow = m.role === 'super_admin';
                const canManageThis =
                  !isSelf && !isOwnerRow && (actor.isSuperAdmin || m.role === 'assistant');
                const isResetOpen = resetTargetUid === m.uid;
                const isConfirmRemove = confirmRemoveUid === m.uid;

                return (
                  <div
                    key={m.uid}
                    className="p-3.5 bg-white rounded-xl border border-slate-200 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{m.displayName}</span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                              m.role === 'super_admin'
                                ? 'bg-amber-100 text-amber-900'
                                : m.role === 'head_doctor'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {m.role === 'super_admin'
                              ? 'Platform Owner'
                              : m.role === 'head_doctor'
                              ? 'Head Doctor'
                              : 'Assistant'}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                              m.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {m.status}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-semibold text-slate-400">(You)</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{m.email}</p>
                      </div>

                      {canManageThis && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (isResetOpen) {
                                setResetTargetUid(null);
                              } else {
                                setResetTargetUid(m.uid);
                                setResetNewPassword(generateStrongPassword(12));
                                setConfirmRemoveUid(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[11px] cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Reset Password</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleMember(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[11px] cursor-pointer"
                          >
                            {m.status === 'active' ? (
                              <>
                                <UserX className="w-3.5 h-3.5 text-amber-600" />
                                <span>Disable</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Enable</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRemoveUid(isConfirmRemove ? null : m.uid);
                              setResetTargetUid(null);
                            }}
                            className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                            title="Remove staff profile from clinic"
                            aria-label={`Remove ${m.displayName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Inline Password Reset Drawer */}
                    {isResetOpen && (
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2">
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={resetNewPassword}
                            onChange={(e) => setResetNewPassword(e.target.value)}
                            minLength={8}
                            placeholder="New password (min. 8 chars)"
                            className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setResetNewPassword(generateStrongPassword(12))}
                            className="px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-[11px] font-bold text-slate-700 cursor-pointer shrink-0"
                          >
                            Generate
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setResetTargetUid(null)}
                            className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void handleResetPasswordSubmit(m)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Save New Password
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Remove Confirmation */}
                    {isConfirmRemove && (
                      <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-rose-900">
                          Permanently remove <strong>{m.displayName}</strong>&apos;s login account from {organization.name}?
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(null)}
                            className="px-3 py-1 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveMember(m)}
                            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Confirm Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
