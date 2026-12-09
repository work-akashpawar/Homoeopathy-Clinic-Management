import React, { useState, useRef, useEffect } from 'react';
import { 
  Settings, 
  BookOpen, 
  X, 
  Save, 
  Search, 
  Pill, 
  CheckCircle, 
  Building2, 
  ShieldCheck, 
  DollarSign, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  FileText,
  Key,
  Layers,
  Upload,
  Image as ImageIcon,
  RotateCcw,
  Stethoscope,
  Receipt,
  Hash,
  Sparkles,
  Clock,
  Cloud,
  HardDrive,
  Lock
} from 'lucide-react';
import { ClinicSettings } from '../types';
import { COMMON_REMEDIES, COMMON_RUBRICS } from '../data/homeopathicMateria';
import { saveClinicSettings } from '../services/storage';

interface SettingsMateriaModalProps {
  settings: ClinicSettings;
  isOpen: boolean;
  onClose: () => void;
  onSettingsUpdated: (newSettings: ClinicSettings) => void;
  canEditSettings?: boolean;
  organizationName?: string;
}

export const SettingsMateriaModal: React.FC<SettingsMateriaModalProps> = ({
  settings,
  isOpen,
  onClose,
  onSettingsUpdated,
  canEditSettings = true,
  organizationName
}) => {
  const [activeTab, setActiveTab] = useState<'settings' | 'materia' | 'rubrics'>(
    canEditSettings ? 'settings' : 'materia'
  );
  const [formData, setFormData] = useState<ClinicSettings>({
    ...settings,
    newPatientFee: settings.newPatientFee ?? settings.defaultConsultationFee ?? 120,
    followUpPatientFee: settings.followUpPatientFee ?? settings.defaultFollowupFee ?? 65,
    customLogoUrl: settings.customLogoUrl ?? '',
    patientRegPrefix: settings.patientRegPrefix ?? 'HC-2026-',
    patientRegStartNumber: settings.patientRegStartNumber ?? 1001,
    driveConfig: {
      ...settings.driveConfig,
      autoSyncIntervalMinutes: settings.driveConfig?.autoSyncIntervalMinutes ?? 60,
      autoSyncSchedule: settings.driveConfig?.autoSyncSchedule ?? '1_hour',
      retentionDays: settings.driveConfig?.retentionDays ?? 30,
      retentionVersions: settings.driveConfig?.retentionVersions ?? 30,
      retentionPolicyType: settings.driveConfig?.retentionPolicyType ?? 'both'
    }
  });
  const [remedySearch, setRemedySearch] = useState('');
  const [rubricSearch, setRubricSearch] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Keep formData synced when switching organizations or receiving live server settings updates
  useEffect(() => {
    setFormData({
      ...settings,
      newPatientFee: settings.newPatientFee ?? settings.defaultConsultationFee ?? 120,
      followUpPatientFee: settings.followUpPatientFee ?? settings.defaultFollowupFee ?? 65,
      customLogoUrl: settings.customLogoUrl ?? '',
      patientRegPrefix: settings.patientRegPrefix ?? 'HC-2026-',
      patientRegStartNumber: settings.patientRegStartNumber ?? 1001,
      driveConfig: {
        ...settings.driveConfig,
        autoSyncIntervalMinutes: settings.driveConfig?.autoSyncIntervalMinutes ?? 60,
        autoSyncSchedule: settings.driveConfig?.autoSyncSchedule ?? '1_hour',
        retentionDays: settings.driveConfig?.retentionDays ?? 30,
        retentionVersions: settings.driveConfig?.retentionVersions ?? 30,
        retentionPolicyType: settings.driveConfig?.retentionPolicyType ?? 'both'
      }
    });
  }, [settings]);

  useEffect(() => {
    if (!canEditSettings && activeTab === 'settings') {
      setActiveTab('materia');
    }
  }, [canEditSettings, activeTab]);

  if (!isOpen) return null;

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('Please choose an image under 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const base64 = uploadEvent.target?.result as string;
        setFormData((prev) => ({ ...prev, customLogoUrl: base64 }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetLogo = () => {
    setFormData((prev) => ({ ...prev, customLogoUrl: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedData: ClinicSettings = {
      ...formData,
      defaultConsultationFee: formData.newPatientFee,
      defaultFollowupFee: formData.followUpPatientFee
    };
    await saveClinicSettings(updatedData);
    onSettingsUpdated(updatedData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const filteredRemedies = COMMON_REMEDIES.filter(
    (r) =>
      r.name.toLowerCase().includes(remedySearch.toLowerCase()) ||
      r.commonName.toLowerCase().includes(remedySearch.toLowerCase()) ||
      r.clinicalUses.some((a) => a.toLowerCase().includes(remedySearch.toLowerCase()))
  );

  const filteredRubrics = COMMON_RUBRICS.filter(
    (r) =>
      r.rubric.toLowerCase().includes(rubricSearch.toLowerCase()) ||
      r.chapter.toLowerCase().includes(rubricSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden my-8 animate-in fade-in">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold">
                {canEditSettings ? 'Organization Settings & Materia Medica Reference' : 'Materia Medica & Repertory Reference'}
              </h2>
              {organizationName && (
                <p className="text-[11px] text-slate-400">
                  Organization-isolated configuration for <strong className="text-emerald-300">{organizationName}</strong>
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="bg-slate-100 px-6 py-2 border-b border-slate-200 flex flex-wrap gap-2 text-xs">
          {canEditSettings ? (
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-2 rounded-xl font-bold transition flex items-center space-x-1.5 cursor-pointer ${
                activeTab === 'settings' ? 'bg-white text-emerald-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Clinic Settings & Credentials</span>
            </button>
          ) : (
            <span className="px-3 py-2 rounded-xl text-[11px] font-semibold text-slate-500 flex items-center gap-1.5 bg-slate-200/70">
              <Lock className="w-3 h-3" />
              <span>Org Settings (Head Doctor Only)</span>
            </span>
          )}
          <button
            onClick={() => setActiveTab('materia')}
            className={`px-4 py-2 rounded-xl font-bold transition flex items-center space-x-1.5 cursor-pointer ${
              activeTab === 'materia' ? 'bg-white text-emerald-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Materia Medica Quick Keynotes ({COMMON_REMEDIES.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('rubrics')}
            className={`px-4 py-2 rounded-xl font-bold transition flex items-center space-x-1.5 cursor-pointer ${
              activeTab === 'rubrics' ? 'bg-white text-emerald-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Repertory Rubrics Reference</span>
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto text-xs">
          {/* Tab 1: Clinic Settings */}
          {activeTab === 'settings' && canEditSettings && (
            <form onSubmit={handleSave} className="space-y-6">
              {savedSuccess && (
                <div className="p-3.5 bg-emerald-50 text-emerald-900 rounded-xl border border-emerald-200 font-bold flex items-center space-x-2 animate-in fade-in">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>Clinic configuration saved successfully!</span>
                </div>
              )}

              {/* Clinic Logo & Identity Section */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
                    <ImageIcon className="w-4 h-4 text-emerald-600" />
                    <span>Clinic Logo & Branding</span>
                  </span>
                  {formData.customLogoUrl && (
                    <button
                      type="button"
                      onClick={handleResetLogo}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset to Default Medical Emblem</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  {/* Logo Preview */}
                  <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-200">
                    <div className="w-14 h-14 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                      {formData.customLogoUrl ? (
                        <img
                          src={formData.customLogoUrl}
                          alt="Clinic Logo Preview"
                          className="w-full h-full object-contain p-1"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full bg-emerald-600 flex items-center justify-center text-white">
                          <Stethoscope className="w-7 h-7" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800 block truncate">
                        {formData.customLogoUrl ? 'Custom Clinic Logo' : 'Default Emblem'}
                      </span>
                      <p className="text-[11px] text-slate-500">
                        Appears on Navbar, Prescription slips, and Invoices.
                      </p>
                    </div>
                  </div>

                  {/* Upload File Control */}
                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">Upload Image File (PNG, JPG, SVG)</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoFileUpload}
                      className="w-full text-xs text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer bg-white p-1 rounded-xl border border-slate-200"
                    />
                  </div>

                  {/* Image URL Input */}
                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">Or Paste Image URL</label>
                    <input
                      type="url"
                      placeholder="https://example.com/logo.png"
                      value={formData.customLogoUrl || ''}
                      onChange={(e) => setFormData({ ...formData, customLogoUrl: e.target.value })}
                      className="w-full p-2 bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              {/* General Clinic Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Clinic Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.clinicName}
                    onChange={(e) => setFormData({ ...formData, clinicName: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tagline / Motto</label>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Physician Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.doctorName}
                    onChange={(e) => setFormData({ ...formData, doctorName: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Qualifications / Degrees</label>
                  <input
                    type="text"
                    value={formData.qualification}
                    onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Medical Registration No.</label>
                  <input
                    type="text"
                    value={formData.regNumber}
                    onChange={(e) => setFormData({ ...formData, regNumber: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Clinic Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Currency Symbol</label>
                  <select
                    value={formData.currencySymbol}
                    onChange={(e) => setFormData({ ...formData, currencySymbol: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bold"
                  >
                    <option value="$">$ (USD / AUD / CAD)</option>
                    <option value="₹">₹ (INR - Indian Rupee)</option>
                    <option value="€">€ (EUR - Euro)</option>
                    <option value="£">£ (GBP - British Pound)</option>
                    <option value="AED">AED (Emirati Dirham)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Clinic Physical Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Dedicated Fee Settings Section */}
              <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-950 flex items-center gap-1.5 text-sm">
                    <Receipt className="w-4 h-4 text-emerald-700" />
                    <span>Fee Configuration & Automated Invoicing</span>
                  </span>
                  <span className="text-[11px] text-emerald-800 font-medium">
                    Auto-populates rates when generating invoices
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3 bg-white rounded-xl border border-emerald-200">
                    <label className="block font-bold text-slate-800 mb-1">
                      New Patient Fee ({formData.currencySymbol || '$'})
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Standard fee for detailed initial constitutional case-taking consultation.
                    </p>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 font-bold text-emerald-700">
                        {formData.currencySymbol || '$'}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={formData.newPatientFee}
                        onChange={(e) => setFormData({ ...formData, newPatientFee: parseFloat(e.target.value) || 0 })}
                        className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-300 focus:border-emerald-500 rounded-lg font-bold text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-emerald-200">
                    <label className="block font-bold text-slate-800 mb-1">
                      Follow-up Patient Fee ({formData.currencySymbol || '$'})
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Standard fee for follow-up review consultations and remedy repetitions.
                    </p>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 font-bold text-emerald-700">
                        {formData.currencySymbol || '$'}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={formData.followUpPatientFee}
                        onChange={(e) => setFormData({ ...formData, followUpPatientFee: parseFloat(e.target.value) || 0 })}
                        className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-300 focus:border-emerald-500 rounded-lg font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Patient Registration Number Series Section */}
              <div className="p-4 bg-purple-50/60 rounded-2xl border border-purple-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-950 flex items-center gap-1.5 text-sm">
                    <Hash className="w-4 h-4 text-purple-700" />
                    <span>Patient Registration Number Series</span>
                  </span>
                  <span className="text-[11px] text-purple-800 font-medium">
                    Auto-increments for new patient registrations
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3 bg-white rounded-xl border border-purple-200">
                    <label className="block font-bold text-slate-800 mb-1">
                      Prefix / Sequence Format
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Prefix string before numerical sequence (e.g. <code className="bg-purple-50 px-1 py-0.5 rounded text-purple-800">REG-</code>, <code className="bg-purple-50 px-1 py-0.5 rounded text-purple-800">TP-</code>, <code className="bg-purple-50 px-1 py-0.5 rounded text-purple-800">HC-2026-</code>).
                    </p>
                    <input
                      type="text"
                      required
                      placeholder="e.g. REG- or TP-"
                      value={formData.patientRegPrefix ?? 'HC-2026-'}
                      onChange={(e) => setFormData({ ...formData, patientRegPrefix: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 focus:border-purple-500 rounded-lg font-mono font-bold text-slate-900"
                    />
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-purple-200">
                    <label className="block font-bold text-slate-800 mb-1">
                      Starting Numerical Value
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Starting numerical base for the sequence (e.g. 1001, 1, 500).
                    </p>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      placeholder="1001"
                      value={formData.patientRegStartNumber ?? 1001}
                      onChange={(e) => setFormData({ ...formData, patientRegStartNumber: parseInt(e.target.value, 10) || 1 })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 focus:border-purple-500 rounded-lg font-mono font-bold text-slate-900"
                    />
                  </div>
                </div>

                {/* Live Sequence Preview */}
                <div className="p-2.5 bg-purple-100/70 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-purple-950">
                  <span className="font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                    <span>Generated Series Sequence Preview:</span>
                  </span>
                  <div className="font-mono font-bold flex items-center gap-1.5 text-purple-900 overflow-x-auto">
                    <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shrink-0">
                      {(formData.patientRegPrefix ?? 'HC-2026-') + (formData.patientRegStartNumber ?? 1001)}
                    </span>
                    <span className="text-purple-400">&rarr;</span>
                    <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shrink-0">
                      {(formData.patientRegPrefix ?? 'HC-2026-') + ((formData.patientRegStartNumber ?? 1001) + 1)}
                    </span>
                    <span className="text-purple-400">&rarr;</span>
                    <span className="bg-white px-2 py-0.5 rounded border border-purple-200 shrink-0">
                      {(formData.patientRegPrefix ?? 'HC-2026-') + ((formData.patientRegStartNumber ?? 1001) + 2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Google Drive Cloud Backup & Retention Settings */}
              <div className="p-4 bg-sky-50/60 rounded-2xl border border-sky-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-950 flex items-center space-x-1.5 text-sm">
                    <Cloud className="w-4 h-4 text-sky-700" />
                    <span>Backup Settings & Google Drive Cloud Vault</span>
                  </span>
                  <span className="text-[11px] text-sky-800 font-medium">
                    Auto-sync intervals & retention cleanup threshold
                  </span>
                </div>

                <div className="p-3 bg-white rounded-xl border border-sky-200 text-[11px] text-slate-600 flex items-center justify-between gap-3">
                  <span>
                    Google Drive backup uses built-in Google Sign-In. Open <strong className="text-slate-800">Google Drive Vault</strong> from the header or sidebar to connect or switch your Google account.
                  </span>
                </div>

                {/* Auto-Sync Interval & Retention Policy Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-sky-200/70">
                  {/* Auto-Sync Interval */}
                  <div className="p-3 bg-white rounded-xl border border-sky-200 space-y-2">
                    <label className="block font-bold text-slate-800 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-sky-600" />
                        <span>Auto-Sync Interval</span>
                      </span>
                      <span className="text-[10px] uppercase font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
                        {formData.driveConfig?.autoSyncIntervalMinutes || 60} mins
                      </span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Frequency for automatic encrypted snapshot synchronization.
                    </p>
                    <select
                      value={formData.driveConfig?.autoSyncSchedule || '1_hour'}
                      onChange={(e) => {
                        const val = e.target.value;
                        let mins = 60;
                        if (val === '15_mins') mins = 15;
                        else if (val === '30_mins') mins = 30;
                        else if (val === '1_hour') mins = 60;
                        else if (val === '6_hours') mins = 360;
                        else if (val === '12_hours') mins = 720;
                        else if (val === '24_hours') mins = 1440;
                        else if (val === 'custom') mins = formData.driveConfig?.autoSyncIntervalMinutes || 60;

                        setFormData({
                          ...formData,
                          driveConfig: {
                            ...formData.driveConfig,
                            autoSyncSchedule: val,
                            autoSyncIntervalMinutes: mins
                          }
                        });
                      }}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                    >
                      <option value="15_mins">Every 15 Minutes (High Frequency)</option>
                      <option value="30_mins">Every 30 Minutes</option>
                      <option value="1_hour">Every 1 Hour (Standard Default)</option>
                      <option value="6_hours">Every 6 Hours</option>
                      <option value="12_hours">Every 12 Hours (Twice Daily)</option>
                      <option value="24_hours">Every 24 Hours (Daily)</option>
                      <option value="custom">Custom Minute Interval</option>
                    </select>

                    {formData.driveConfig?.autoSyncSchedule === 'custom' && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min="5"
                          max="10080"
                          value={formData.driveConfig?.autoSyncIntervalMinutes || 60}
                          onChange={(e) => setFormData({
                            ...formData,
                            driveConfig: {
                              ...formData.driveConfig,
                              autoSyncIntervalMinutes: parseInt(e.target.value, 10) || 60
                            }
                          })}
                          className="w-24 p-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold"
                        />
                        <span className="text-[11px] text-slate-500 font-medium">Minutes between syncs</span>
                      </div>
                    )}
                  </div>

                  {/* Retention Policy */}
                  <div className="p-3 bg-white rounded-xl border border-sky-200 space-y-2">
                    <label className="block font-bold text-slate-800 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Retention Policy & Cleanup</span>
                      </span>
                      <span className="text-[10px] uppercase font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        {formData.driveConfig?.retentionDays || 30} Days / {formData.driveConfig?.retentionVersions || 30} Versions
                      </span>
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Data retention duration and cleanup thresholds for vault archives.
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-slate-600 block mb-1">Duration (Days)</span>
                        <select
                          value={formData.driveConfig?.retentionDays || 30}
                          onChange={(e) => setFormData({
                            ...formData,
                            driveConfig: {
                              ...formData.driveConfig,
                              retentionDays: parseInt(e.target.value, 10) || 30
                            }
                          })}
                          className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                        >
                          <option value={7}>Keep 7 Days</option>
                          <option value={14}>Keep 14 Days</option>
                          <option value={30}>Keep 30 Days (Standard)</option>
                          <option value={60}>Keep 60 Days</option>
                          <option value={90}>Keep 90 Days</option>
                          <option value={180}>Keep 180 Days (6 Months)</option>
                          <option value={365}>Keep 365 Days (1 Year)</option>
                        </select>
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-slate-600 block mb-1">Max Versions</span>
                        <select
                          value={formData.driveConfig?.retentionVersions || 30}
                          onChange={(e) => setFormData({
                            ...formData,
                            driveConfig: {
                              ...formData.driveConfig,
                              retentionVersions: parseInt(e.target.value, 10) || 30
                            }
                          })}
                          className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                        >
                          <option value={10}>10 Snapshots</option>
                          <option value={20}>20 Snapshots</option>
                          <option value={30}>30 Snapshots (Recommended)</option>
                          <option value={50}>50 Snapshots</option>
                          <option value={100}>100 Snapshots</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  type="submit"
                  className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-xl font-bold shadow-md transition cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Clinic Profile & Settings</span>
                </button>
              </div>
            </form>
          )}

          {/* Tab 2: Materia Medica Quick Reference */}
          {activeTab === 'materia' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search remedy by name, common name, or clinical indication (e.g. Migraine, Anxiety, Skin)..."
                  value={remedySearch}
                  onChange={(e) => setRemedySearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="space-y-3">
                {filteredRemedies.map((r, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-sm font-bold text-emerald-950">{r.name}</span>
                        <span className="text-[11px] text-slate-500 ml-2">({r.commonName})</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold">
                          {r.thermal}
                        </span>
                        <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold">
                          {r.miasm}
                        </span>
                      </div>
                    </div>

                    <div className="text-slate-700 space-y-1">
                      <div>
                        <span className="font-bold text-slate-900">Thirst: </span>
                        <span>{r.thirst}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-900">Keynotes & Physical Generals: </span>
                        <span>{r.keynotes.join('; ')}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-900">Modalities: </span>
                        <span className="text-rose-700 font-semibold">&lt; {r.modalities.aggravations.join(', ')}</span> &bull;{' '}
                        <span className="text-emerald-700 font-semibold">&gt; {r.modalities.ameliorations.join(', ')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {r.clinicalUses.map((aff, i) => (
                          <span key={i} className="bg-white border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded text-[10px]">
                            {aff}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 3: Repertory Rubrics Bank */}
          {activeTab === 'rubrics' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search rubrics by chapter or symptom description..."
                  value={rubricSearch}
                  onChange={(e) => setRubricSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredRubrics.map((rub) => (
                  <div key={rub.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block">{rub.rubric}</span>
                    <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider block">
                      Chapter: {rub.chapter}
                    </span>
                    <div className="text-[11px] text-slate-600 pt-1">
                      <span className="font-semibold">Leading Remedies: </span>
                      {rub.associatedRemedies.join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
