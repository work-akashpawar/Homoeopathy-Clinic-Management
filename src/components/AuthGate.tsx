import React, { useState } from 'react';
import {
  Stethoscope,
  ShieldCheck,
  Database,
  Building2,
  Lock,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Copy,
  Check,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  Server,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { ClinicOrganization } from '../types';

export type AuthGateMode =
  | 'db_setup_required'
  | 'bootstrap_owner'
  | 'sign_in'
  | 'loading'
  | 'disabled'
  | 'license_blocked';

interface AuthGateProps {
  mode: AuthGateMode;
  appTitle?: string;
  serverEngine?: string;
  userEmail?: string | null;
  organization?: ClinicOrganization | null;
  reason?: string;
  onBootstrapOwner: (params: {
    ownerName: string;
    email: string;
    password: string;
    clinicName: string;
    currencySymbol: string;
    includeDemoData: boolean;
  }) => Promise<void>;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignOut: () => void;
  onRetryAccess: () => Promise<void>;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  appTitle = 'Homeopathic Clinic CMS',
  serverEngine,
  userEmail,
  organization,
  reason,
  onBootstrapOwner,
  onSignIn,
  onSignOut,
  onRetryAccess,
}) => {
  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-Run Platform Owner Bootstrap fields
  const [ownerName, setOwnerName] = useState('Dr. Preetha Sharma');
  const [clinicName, setClinicName] = useState('Preetha Homeopathic Clinic');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [includeDemoData, setIncludeDemoData] = useState(true);

  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your clinic email and password.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await onSignIn(email.trim(), password);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Sign-in failed. Please verify your clinic email and password.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerName.trim() || !email.trim() || !clinicName.trim()) {
      setErrorMsg('Please fill in your name, owner email, and primary clinic name.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Master password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter them.');
      return;
    }

    setIsBusy(true);
    setErrorMsg(null);
    try {
      await onBootstrapOwner({
        ownerName: ownerName.trim(),
        email: email.trim().toLowerCase(),
        password,
        clinicName: clinicName.trim(),
        currencySymbol,
        includeDemoData,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not complete initial platform owner setup.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyEmail = () => {
    if (!userEmail) return;
    navigator.clipboard?.writeText(userEmail);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 1. Database Setup Required (Fresh cPanel upload before api/config.php is filled)
  if (mode === 'db_setup_required') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full overflow-hidden shadow-xl">
          <div className="p-6 sm:p-7 bg-slate-900 text-white flex items-center gap-3.5 border-b border-slate-800">
            <div className="w-11 h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shrink-0">
              <Server className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">MySQL Database Setup Required</h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Self-Hosted PHP + MySQL Backend · Zero External Cloud Dependencies
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-5 text-xs text-slate-700 leading-relaxed">
            {reason && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{reason}</span>
              </div>
            )}

            <p className="text-sm text-slate-800 font-medium">
              Your frontend and PHP API are uploaded. Connect your cPanel MySQL database in three quick steps:
            </p>

            <ol className="space-y-3 list-decimal list-inside">
              <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900">Create a MySQL database in cPanel:</span> Open{' '}
                <strong>MySQL Database Wizard</strong>, create a database &amp; user with All Privileges, and note the database name, username, and password.
              </li>
              <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900">Configure api/config.php:</span> In cPanel File Manager, copy{' '}
                <code className="font-mono text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">public_html/api/config.example.php</code>{' '}
                to <code className="font-mono text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">public_html/api/config.php</code>{' '}
                and enter your MySQL credentials plus a random 64-character <code className="font-mono">app_secret</code>.
              </li>
              <li className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-900">Reload this page:</span> Tables are created automatically on first connection, and you will be guided to create your Platform Owner login.
              </li>
            </ol>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100 gap-3">
              <span className="text-[11px] text-slate-500">
                See DEPLOYMENT.md for full cPanel, Apache, and Nginx instructions.
              </span>
              <button
                type="button"
                onClick={() => void onRetryAccess()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Test Database Connection</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Loading State
  if (mode === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4 p-6">
        <div className="w-11 h-11 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-center space-y-1">
          <p className="text-sm font-bold tracking-wide text-white">
            Connecting to Clinic Server...
          </p>
          <p className="text-xs text-slate-400">
            Verifying database readiness and offline sync cache
          </p>
        </div>
      </div>
    );
  }

  // 3. One-Time Initial Platform Owner Setup (First Visit on Empty Database)
  if (mode === 'bootstrap_owner') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden">
          <div className="p-7 bg-slate-900 text-white space-y-2.5 border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shrink-0">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">Initial Platform Owner Setup</h1>
                <p className="text-xs text-slate-300">
                  {appTitle} · One-Time Database Initialization
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your self-hosted database is connected and ready. Create the Platform Owner master account and your first homeopathic clinic below. Once completed, this setup screen locks permanently.
            </p>
          </div>

          <form onSubmit={handleBootstrapSubmit} className="p-7 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="boot-owner-name" className="block font-bold text-slate-700 mb-1">
                  Owner / Head Doctor Name *
                </label>
                <input
                  id="boot-owner-name"
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Dr. Preetha Sharma"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="boot-owner-email" className="block font-bold text-slate-700 mb-1">
                  Owner Login Email *
                </label>
                <input
                  id="boot-owner-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@yourclinic.com"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="boot-clinic-name" className="block font-bold text-slate-700 mb-1">
                  Primary Clinic Name *
                </label>
                <input
                  id="boot-clinic-name"
                  type="text"
                  required
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  placeholder="Preetha Homeopathic Clinic"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="boot-currency" className="block font-bold text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  id="boot-currency"
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="₹">INR (₹)</option>
                  <option value="$">USD ($)</option>
                  <option value="£">GBP (£)</option>
                  <option value="€">EUR (€)</option>
                  <option value="AED ">AED</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="boot-password" className="block font-bold text-slate-700 mb-1">
                  Master Password (Min. 8 chars) *
                </label>
                <input
                  id="boot-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Strong master password"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label htmlFor="boot-confirm" className="block font-bold text-slate-700 mb-1">
                  Confirm Master Password *
                </label>
                <input
                  id="boot-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter master password"
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Show passwords</span>
              </label>

              <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeDemoData}
                  onChange={(e) => setIncludeDemoData(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Load starter homeopathic demo patients &amp; remedies</span>
              </label>
            </div>

            <button
              id="btn-bootstrap-owner"
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2"
            >
              <UserCheck className="w-4 h-4" />
              <span>{isBusy ? 'Initializing Database...' : 'Create Platform Owner & Launch Clinic'}</span>
            </button>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>Zero Firebase · Zero Google Login Dependency</span>
              {serverEngine && (
                <span className="font-mono text-slate-500">
                  Engine: {serverEngine === 'php-mysql' ? 'PHP + MySQL' : 'Local SQLite Preview'}
                </span>
              )}
            </div>
          </form>
        </div>
      </div>
    );
  }

  // 4. Primary Email & Password Sign-In
  if (mode === 'sign_in') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
          <div className="p-7 bg-slate-900 text-white space-y-3 border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shrink-0">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">{appTitle}</h1>
                <p className="text-xs text-slate-300">
                  Self-Hosted Multi-Clinic Platform · Offline-First PWA
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Sign in with the clinic email and password issued by your Platform Owner or Head Doctor.
            </p>
          </div>

          <div className="p-7 space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
              <div>
                <label htmlFor="auth-login-email" className="block font-bold text-slate-700 mb-1">
                  Clinic Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="doctor@yourclinic.com"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-login-password" className="block font-bold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                id="btn-app-email-signin"
                type="submit"
                disabled={isBusy}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold text-sm transition cursor-pointer"
              >
                {isBusy ? 'Signing in...' : 'Sign In to Clinic'}
              </button>

              <p className="text-[11px] text-slate-500 text-center">
                Forgot your password? Contact your Clinic Head Doctor or Platform Owner to reset it directly.
              </p>
            </form>

            {/* Calm Feature Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-[11px]">
              <div className="space-y-1">
                <Database className="w-4 h-4 text-emerald-600" />
                <p className="font-bold text-slate-800">MySQL + Offline Sync</p>
                <p className="text-slate-500">Works offline and auto-syncs to your own server database.</p>
              </div>
              <div className="space-y-1">
                <Building2 className="w-4 h-4 text-sky-600" />
                <p className="font-bold text-slate-800">Isolated Clinics</p>
                <p className="text-slate-500">Every clinic has separate data, staff, and license settings.</p>
              </div>
              <div className="space-y-1">
                <ShieldCheck className="w-4 h-4 text-slate-700" />
                <p className="font-bold text-slate-800">Role Permissions</p>
                <p className="text-slate-500">Head Doctor full access and Assistant safe controls.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. Disabled / License Blocked states
  const isLicenseIssue = mode === 'license_blocked';

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
        <div
          className={`p-6 text-white flex items-center gap-3.5 ${
            isLicenseIssue ? 'bg-rose-900' : 'bg-slate-900'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            {isLicenseIssue ? <Lock className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <div>
            <h2 className="text-lg font-bold">
              {isLicenseIssue
                ? organization?.licenseStatus === 'suspended'
                  ? 'Clinic License Suspended'
                  : 'Clinic License Expired'
                : 'Staff Profile Inactive'}
            </h2>
            <p className="text-xs text-white/80">
              {organization ? organization.name : appTitle}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5 text-xs">
          <p className="text-slate-700 leading-relaxed font-medium">
            {reason ||
              'Your clinic access is currently paused. Contact your Head Doctor or Platform Owner for assistance.'}
          </p>

          {userEmail && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Clinic Account Email
                </span>
                <span className="font-mono font-bold text-slate-800 truncate block">
                  {userEmail}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 transition cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Email'}</span>
              </button>
            </div>
          )}

          {isLicenseIssue && organization && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-900">Organization</span>
                <span className="font-bold text-slate-900">{organization.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-900">License Status</span>
                <span className="font-bold text-rose-700">{organization.licenseStatus}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-900">Expiry Date</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {new Date(organization.licenseExpiryDate).toLocaleDateString()}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 pt-2 border-t border-amber-200/80">
                All your clinic records remain safely preserved in the database. Contact your software license provider to renew access.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => void onRetryAccess()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check Access Again</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
