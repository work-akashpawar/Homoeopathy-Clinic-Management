import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Plus, 
  UserPlus, 
  Filter, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Briefcase, 
  Droplet, 
  Calendar, 
  FileText, 
  Receipt, 
  ArrowRight, 
  Edit3, 
  Trash2, 
  X, 
  Check, 
  Clock, 
  ChevronRight,
  Pill,
  HeartPulse,
  Lock,
  AlertTriangle
} from 'lucide-react';
import { Patient, CaseRecord, Invoice, ClinicSettings, StructuredMedicalHistory, ActiveActorContext } from '../types';
import { savePatients } from '../services/storage';
import { canEditRecord, canDeleteRecord } from '../services/clinicApi';
import { StructuredMedicalHistoryManager } from './StructuredMedicalHistoryManager';

interface PatientDirectoryProps {
  patients: Patient[];
  cases: CaseRecord[];
  invoices: Invoice[];
  settings: ClinicSettings;
  actor?: ActiveActorContext | null;
  selectedPatientId: string | null;
  onSelectPatient: (id: string | null) => void;
  onStartCaseTaking: (patient: Patient) => void;
  onGenerateInvoice: (patient: Patient) => void;
  onBookAppointment?: (patient: Patient) => void;
  onPatientsUpdated: (updatedPatients: Patient[]) => void;
}

// Helper to generate next sequential registration number based on settings
export function getNextPatientRegistrationNumber(patients: Patient[], settings: ClinicSettings): string {
  const prefix = settings.patientRegPrefix || 'HC-2026-';
  const startNum = settings.patientRegStartNumber ?? 1001;

  let maxFoundNum = startNum - 1;
  let hasMatchingPatient = false;

  patients.forEach((p) => {
    if (p.regNo && p.regNo.startsWith(prefix)) {
      hasMatchingPatient = true;
      const numPart = p.regNo.substring(prefix.length);
      const parsed = parseInt(numPart, 10);
      if (!isNaN(parsed) && parsed > maxFoundNum) {
        maxFoundNum = parsed;
      }
    }
  });

  const nextNumber = hasMatchingPatient ? maxFoundNum + 1 : startNum;
  return `${prefix}${nextNumber}`;
}

export const PatientDirectory: React.FC<PatientDirectoryProps> = ({
  patients,
  cases,
  invoices,
  settings,
  actor = null,
  selectedPatientId,
  onSelectPatient,
  onStartCaseTaking,
  onGenerateInvoice,
  onBookAppointment,
  onPatientsUpdated
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [genderFilter, setGenderFilter] = useState<string>('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [deletingPatient, setDeletingPatient] = useState<Patient | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setInlineNotice(msg);
    setTimeout(() => setInlineNotice(null), 3500);
  };

  // Form state for Add/Edit
  const [formData, setFormData] = useState<Partial<Patient>>({
    name: '',
    age: 30,
    gender: 'Male',
    contact: '',
    email: '',
    bloodGroup: 'O+',
    occupation: '',
    address: '',
    maritalStatus: 'Single',
    chiefComplaints: '',
    medicalHistory: '',
    familyHistory: '',
    allergies: '',
    emergencyContact: '',
    notes: ''
  });

  // Filtered Patients List
  const filteredPatients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return patients.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.regNo.toLowerCase().includes(q) ||
        p.contact.toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.allergies || '').toLowerCase().includes(q) ||
        p.chiefComplaints.toLowerCase().includes(q);

      const matchesGender = genderFilter === 'All' || p.gender === genderFilter;

      return matchesSearch && matchesGender;
    });
  }, [patients, searchTerm, genderFilter]);

  // Selected Patient Details
  const selectedPatient = useMemo(() => {
    return patients.find((p) => p.id === selectedPatientId) || null;
  }, [patients, selectedPatientId]);

  // Cases for selected patient
  const patientCases = useMemo(() => {
    if (!selectedPatientId) return [];
    return cases.filter((c) => c.patientId === selectedPatientId);
  }, [cases, selectedPatientId]);

  // Invoices for selected patient
  const patientInvoices = useMemo(() => {
    if (!selectedPatientId) return [];
    return invoices.filter((i) => i.patientId === selectedPatientId);
  }, [invoices, selectedPatientId]);

  // Helper to ensure structuredMedicalHistory has safe fallback
  const getSafeHistory = (p?: Patient | Partial<Patient>): StructuredMedicalHistory => {
    return p?.structuredMedicalHistory || {
      chronicConditions: [],
      pastSurgeries: [],
      knownAllergies: [],
      childhoodIllnesses: '',
      vaccinationHistory: '',
      familyGeneticHistory: p?.familyHistory || '',
      habitsAddictions: '',
      generalRemarks: ''
    };
  };

  // Open modal for new patient
  const handleOpenAddModal = () => {
    setEditingPatient(null);
    const regNo = getNextPatientRegistrationNumber(patients, settings);
    setFormData({
      regNo,
      name: '',
      age: 32,
      gender: 'Male',
      contact: '',
      email: '',
      bloodGroup: 'O+',
      occupation: '',
      address: '',
      registrationDate: new Date().toISOString().slice(0, 10),
      maritalStatus: 'Married',
      chiefComplaints: '',
      medicalHistory: '',
      familyHistory: '',
      allergies: '',
      structuredMedicalHistory: {
        chronicConditions: [],
        pastSurgeries: [],
        knownAllergies: [],
        childhoodIllnesses: '',
        vaccinationHistory: '',
        familyGeneticHistory: '',
        habitsAddictions: '',
        generalRemarks: ''
      },
      emergencyContact: '',
      notes: ''
    });
    setIsAddModalOpen(true);
  };

  // Open modal for editing existing patient
  const handleOpenEditModal = (patient: Patient) => {
    if (actor && !canEditRecord(actor, patient)) {
      showNotice('You can only edit patient files created by your profile.');
      return;
    }
    setEditingPatient(patient);
    setFormData({
      ...patient,
      structuredMedicalHistory: getSafeHistory(patient)
    });
    setIsAddModalOpen(true);
  };

  // Direct updater for patient structured history from profile view
  const handleUpdatePatientStructuredHistory = async (patientId: string, updatedHistory: StructuredMedicalHistory) => {
    const targetPatient = patients.find((p) => p.id === patientId);
    if (actor && targetPatient && !canEditRecord(actor, targetPatient)) {
      showNotice('Medical history is read-only for patients registered by another doctor.');
      return;
    }
    const updated = patients.map((p) => {
      if (p.id === patientId) {
        // Also keep legacy medicalHistory and allergies in sync
        const legacyConditions = updatedHistory.chronicConditions.map(c => `${c.condition} (${c.status})`).join('; ');
        const legacySurgeries = updatedHistory.pastSurgeries.map(s => `${s.procedure} (${s.year || 'past'})`).join('; ');
        const legacyMedHistory = [legacyConditions, legacySurgeries].filter(Boolean).join(' | ');
        const legacyAllergies = updatedHistory.knownAllergies.map(a => `${a.allergen} [${a.severity} - ${a.reaction}]`).join('; ');

        return {
          ...p,
          structuredMedicalHistory: updatedHistory,
          medicalHistory: legacyMedHistory || p.medicalHistory,
          allergies: legacyAllergies || p.allergies
        };
      }
      return p;
    });

    await savePatients(updated);
    onPatientsUpdated(updated);
  };

  // Save Add/Edit
  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.contact) {
      showNotice('Please fill in Patient Name and Contact number.');
      return;
    }

    if (editingPatient && actor && !canEditRecord(actor, editingPatient)) {
      showNotice('Permission denied: Assistant Doctors cannot modify records created by another doctor.');
      return;
    }

    const safeHistory = getSafeHistory(formData);
    // Keep legacy text fields synchronized
    const legacyConditions = safeHistory.chronicConditions.map(c => `${c.condition} (${c.status})`).join('; ');
    const legacySurgeries = safeHistory.pastSurgeries.map(s => `${s.procedure} (${s.year || 'past'})`).join('; ');
    const legacyMedHistory = [legacyConditions, legacySurgeries].filter(Boolean).join(' | ');
    const legacyAllergies = safeHistory.knownAllergies.map(a => `${a.allergen} [${a.severity} - ${a.reaction}]`).join('; ');

    let updated: Patient[];
    if (editingPatient) {
      updated = patients.map((p) => (p.id === editingPatient.id ? ({ 
        ...p, 
        ...formData,
        structuredMedicalHistory: safeHistory,
        medicalHistory: legacyMedHistory || formData.medicalHistory || p.medicalHistory,
        allergies: legacyAllergies || formData.allergies || p.allergies
      } as Patient) : p));
    } else {
      const newPatient: Patient = {
        id: `pat-${Date.now()}`,
        regNo: formData.regNo || getNextPatientRegistrationNumber(patients, settings),
        name: formData.name || '',
        age: Number(formData.age) || 30,
        gender: (formData.gender as any) || 'Male',
        contact: formData.contact || '',
        email: formData.email || '',
        bloodGroup: formData.bloodGroup || 'O+',
        occupation: formData.occupation || '',
        address: formData.address || '',
        registrationDate: formData.registrationDate || new Date().toISOString().slice(0, 10),
        maritalStatus: formData.maritalStatus || 'Single',
        chiefComplaints: formData.chiefComplaints || '',
        medicalHistory: legacyMedHistory || formData.medicalHistory || '',
        familyHistory: formData.familyHistory || safeHistory.familyGeneticHistory || '',
        allergies: legacyAllergies || formData.allergies || '',
        structuredMedicalHistory: safeHistory,
        emergencyContact: formData.emergencyContact || '',
        notes: formData.notes || '',
        ...(actor ? { createdBy: actor.uid, createdByName: actor.displayName, createdByRole: actor.effectiveRole } : {})
      };
      updated = [newPatient, ...patients];
      onSelectPatient(newPatient.id);
    }

    await savePatients(updated);
    onPatientsUpdated(updated);
    setIsAddModalOpen(false);
    showNotice(editingPatient ? 'Patient details updated.' : 'New patient registered and synced.');
  };

  // Confirm Delete Patient (Head Doctor / Super Admin only)
  const handleConfirmDeletePatient = async () => {
    if (!deletingPatient) return;
    if (actor && !canDeleteRecord(actor)) {
      setDeletingPatient(null);
      showNotice('Only Head Doctors can delete patient records.');
      return;
    }
    const patientId = deletingPatient.id;
    const updated = patients.filter((p) => p.id !== patientId);
    await savePatients(updated);
    onPatientsUpdated(updated);
    if (selectedPatientId === patientId) {
      onSelectPatient(null);
    }
    setDeletingPatient(null);
    showNotice(`Patient record for ${deletingPatient.name} removed.`);
  };

  const canEditSelectedPatient = !actor || (selectedPatient ? canEditRecord(actor, selectedPatient) : false);
  const canDeleteAnyPatient = !actor || canDeleteRecord(actor);

  return (
    <div className="space-y-6 pb-12">
      {inlineNotice && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 text-xs font-semibold animate-in fade-in">
          {inlineNotice}
        </div>
      )}
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Patient Directory & Clinical Files</h1>
          <p className="text-xs text-slate-500">
            {patients.length} Registered Patients &bull; Searchable medical histories and follow-up records
          </p>
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <button
            id="btn-register-patient"
            onClick={handleOpenAddModal}
            className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition active:scale-95 w-full sm:w-auto justify-center"
          >
            <UserPlus className="w-4 h-4" />
            <span>Register New Patient</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Directory on Left, Detailed Profile / History on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Searchable Patient List (5 cols on lg) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                id="input-patient-search"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by Name, Reg ID, Phone, or Symptom..."
                className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
              />
            </div>

            {/* Filters */}
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-medium flex items-center space-x-1">
                <Filter className="w-3.5 h-3.5" />
                <span>Gender:</span>
              </span>
              <div className="flex space-x-1">
                {['All', 'Male', 'Female'].map((g) => (
                  <button
                    key={g}
                    onClick={() => setGenderFilter(g)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                      genderFilter === g
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Patients List Items */}
          <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
            {filteredPatients.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
                <User className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-medium text-slate-600">No matching patients found</p>
                <p className="mt-1">Try adjusting your search or register a new patient.</p>
              </div>
            ) : (
              filteredPatients.map((pat) => {
                const isSelected = selectedPatientId === pat.id;
                const caseCount = cases.filter((c) => c.patientId === pat.id).length;

                return (
                  <div
                    key={pat.id}
                    id={`patient-card-${pat.id}`}
                    onClick={() => onSelectPatient(pat.id)}
                    className={`p-4 rounded-2xl border transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/50 shadow-xs'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900 text-sm">{pat.name}</span>
                          <span className="font-mono text-[11px] font-semibold text-emerald-800 bg-emerald-100/70 px-1.5 py-0.5 rounded">
                            {pat.regNo}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {pat.age} yrs &bull; {pat.gender} &bull; {pat.bloodGroup} &bull; {pat.occupation || 'N/A'}
                        </p>
                      </div>

                      <span className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                        {caseCount} {caseCount === 1 ? 'Case' : 'Cases'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 italic bg-white/60 p-1.5 rounded-lg border border-slate-100">
                      "{pat.chiefComplaints}"
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-3 pt-2 border-t border-slate-100">
                      <span className="flex items-center space-x-1 truncate">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{pat.contact}</span>
                        {pat.createdByName && (
                          <span className="text-[10px] text-slate-400 truncate hidden sm:inline">
                            &bull; Added by {pat.createdByName}
                          </span>
                        )}
                      </span>
                      <span className="text-emerald-700 font-medium flex items-center space-x-0.5 shrink-0">
                        <span>View Details</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Detailed Patient Profile & Case Files (7 cols on lg) */}
        <div className="lg:col-span-7">
          {selectedPatient ? (
            <div className="space-y-6">
              {/* Profile Card Header */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-13 h-13 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-xl font-bold shadow-md shadow-emerald-600/20">
                      {selectedPatient.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <h2 className="text-xl font-bold text-slate-900">{selectedPatient.name}</h2>
                        <span className="font-mono text-xs font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                          {selectedPatient.regNo}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Registered on {selectedPatient.registrationDate} &bull; {selectedPatient.maritalStatus}
                        {selectedPatient.createdByName && (
                          <span> &bull; Created by <strong className="text-slate-700">{selectedPatient.createdByName}</strong></span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {canEditSelectedPatient ? (
                      <button
                        onClick={() => handleOpenEditModal(selectedPatient)}
                        className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                        title="Edit Patient Info"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-semibold border border-slate-200"
                        title="Assistant Doctors can view this record and create new cases or follow-ups, but cannot edit patient records created by another doctor."
                      >
                        <Lock className="w-3 h-3 text-slate-500" />
                        <span>Read-Only File</span>
                      </span>
                    )}
                    {canDeleteAnyPatient && (
                      <button
                        onClick={() => setDeletingPatient(selectedPatient)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                        title="Delete Patient Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Patient Quick Info Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Age / Gender</span>
                    <span className="font-semibold text-slate-800">{selectedPatient.age} yrs / {selectedPatient.gender}</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Blood Group</span>
                    <span className="font-semibold text-rose-700 flex items-center space-x-1">
                      <Droplet className="w-3.5 h-3.5" />
                      <span>{selectedPatient.bloodGroup}</span>
                    </span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Phone</span>
                    <span className="font-semibold text-slate-800">{selectedPatient.contact}</span>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Occupation</span>
                    <span className="font-semibold text-slate-800 truncate block">{selectedPatient.occupation || 'N/A'}</span>
                  </div>
                </div>

                {/* Additional Clinical Context */}
                <div className="space-y-2 text-xs pt-2">
                  <div>
                    <span className="font-semibold text-slate-700">Chief Complaints:</span>
                    <p className="text-slate-600 mt-0.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {selectedPatient.chiefComplaints || 'No specific complaints recorded.'}
                    </p>
                  </div>
                </div>

                {/* Interactive Structured Medical History & Risk Profile */}
                <div className="pt-2">
                  <StructuredMedicalHistoryManager
                    title="Patient Structured Medical History"
                    subtitle={`Chronic conditions, past surgeries & allergies for ${selectedPatient.name}`}
                    history={getSafeHistory(selectedPatient)}
                    onChange={(updatedHistory) => handleUpdatePatientStructuredHistory(selectedPatient.id, updatedHistory)}
                    readOnly={!canEditSelectedPatient}
                  />
                </div>

                {/* Action Buttons: Take Case / Bill Patient / Book Appointment */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <button
                    id="btn-patient-start-case"
                    onClick={() => onStartCaseTaking(selectedPatient)}
                    className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Open Classical Case Taking Sheet</span>
                  </button>

                  <button
                    id="btn-patient-generate-bill"
                    onClick={() => onGenerateInvoice(selectedPatient)}
                    className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <Receipt className="w-4 h-4" />
                    <span>Generate Bill / Invoice</span>
                  </button>

                  {onBookAppointment && (
                    <button
                      id="btn-patient-book-appointment"
                      onClick={() => onBookAppointment(selectedPatient)}
                      className="inline-flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Book Appointment</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Case History & Follow-ups Timeline */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                    <HeartPulse className="w-5 h-5 text-emerald-600" />
                    <span>Homeopathic Case Files ({patientCases.length})</span>
                  </h3>
                  <button
                    onClick={() => onStartCaseTaking(selectedPatient)}
                    className="text-xs font-bold text-emerald-700 hover:underline flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Case</span>
                  </button>
                </div>

                {patientCases.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 rounded-xl text-slate-400 text-xs">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-700">No classical case sheets recorded yet.</p>
                    <p className="mt-1">Click "Open Classical Case Taking Sheet" to take a full constitutional case.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {patientCases.map((c) => (
                      <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-xs font-bold text-slate-800">{c.clinicalDiagnosis || 'Constitutional Case'}</span>
                            <p className="text-[11px] text-slate-500">
                              Date: {c.caseDate} &bull; Type: <span className="font-semibold text-emerald-800">{c.caseType}</span>
                            </p>
                          </div>
                          <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                            Dominant: {c.miasmaticAnalysis?.dominantMiasm || 'Psora'}
                          </span>
                        </div>

                        {/* Prescriptions on this case */}
                        {c.prescriptions && c.prescriptions.length > 0 && (
                          <div className="bg-white p-3 rounded-lg border border-slate-100 text-xs space-y-1.5">
                            <span className="font-bold text-slate-700 flex items-center space-x-1">
                              <Pill className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Prescription (Similimum):</span>
                            </span>
                            {c.prescriptions.map((rx) => (
                              <div key={rx.id} className="flex items-center justify-between text-slate-700 pl-4">
                                <span className="font-medium text-emerald-900">{rx.remedyName} {rx.potency}</span>
                                <span className="text-[11px] text-slate-500">{rx.dosage} &bull; {rx.frequency}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Follow-up / Herring's Law Records */}
                        {c.followUps && c.followUps.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-slate-200/60">
                            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                              Follow-up History & Herring's Law of Cure:
                            </span>
                            {c.followUps.map((fu) => (
                              <div key={fu.id} className="p-2.5 bg-emerald-50/60 rounded-lg text-xs space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="font-bold text-slate-800">Date: {fu.date}</span>
                                  <span className="font-semibold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                                    {fu.herringsLawAssessment}
                                  </span>
                                </div>
                                <p className="text-slate-700">{fu.symptomChanges}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Billing History */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                    <Receipt className="w-5 h-5 text-emerald-600" />
                    <span>Invoices & Fee Ledger ({patientInvoices.length})</span>
                  </h3>
                  <button
                    onClick={() => onGenerateInvoice(selectedPatient)}
                    className="text-xs font-bold text-emerald-700 hover:underline"
                  >
                    + Create Bill
                  </button>
                </div>

                {patientInvoices.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No invoices generated yet for this patient.</p>
                ) : (
                  <div className="space-y-2">
                    {patientInvoices.map((inv) => (
                      <div key={inv.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-800">{inv.invoiceNo}</p>
                          <p className="text-[11px] text-slate-500">{inv.date} &bull; Paid: {settings.currencySymbol}{inv.paidAmount}</p>
                        </div>
                        <div className="text-right">
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            inv.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                            inv.paymentStatus === 'Partial' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                          }`}>
                            {inv.paymentStatus}
                          </span>
                          {inv.balanceDue > 0 && (
                            <p className="text-rose-600 font-bold mt-0.5">{settings.currencySymbol}{inv.balanceDue} Due</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center text-slate-400 space-y-3">
              <User className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-700">No Patient Selected</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Select a patient from the directory on the left or register a new patient to view complete case records, prescriptions, and billing.
              </p>
              <button
                onClick={handleOpenAddModal}
                className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition"
              >
                <Plus className="w-4 h-4" />
                <span>Register Patient</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Patient Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold">
                  {editingPatient ? 'Edit Patient Details' : 'Register New Patient'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePatient} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Registration No. *</label>
                    <span className="text-[10px] text-purple-700 font-bold bg-purple-50 px-1.5 py-0.5 rounded">
                      Series Auto-Gen
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.regNo || ''}
                    onChange={(e) => setFormData({ ...formData, regNo: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 focus:border-purple-500 rounded-lg font-mono font-bold text-purple-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Johnathan Doe"
                    value={formData.name || ''}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    required
                    value={formData.age || 0}
                    onChange={(e) => setFormData({ ...formData, age: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender *</label>
                  <select
                    value={formData.gender || 'Male'}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                  <select
                    value={formData.bloodGroup || 'O+'}
                    onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Marital Status</label>
                  <select
                    value={formData.maritalStatus || 'Single'}
                    onChange={(e) => setFormData({ ...formData, maritalStatus: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  >
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Widowed">Widowed</option>
                    <option value="Child">Child</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone / Mobile *</label>
                  <input
                    type="text"
                    required
                    placeholder="+1 (555) 000-0000"
                    value={formData.contact || ''}
                    onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="patient@example.com"
                    value={formData.email || ''}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Occupation</label>
                  <input
                    type="text"
                    placeholder="e.g. Software Engineer, Teacher, Retired"
                    value={formData.occupation || ''}
                    onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Residential Address</label>
                  <input
                    type="text"
                    placeholder="City, Street address"
                    value={formData.address || ''}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chief Complaints & Present Illness</label>
                <textarea
                  rows={3}
                  placeholder="Describe primary symptoms, duration, location, sensations..."
                  value={formData.chiefComplaints || ''}
                  onChange={(e) => setFormData({ ...formData, chiefComplaints: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>

              {/* Structured Medical History Section inside Modal */}
              <div className="pt-2">
                <StructuredMedicalHistoryManager
                  title="Medical History, Past Surgeries & Allergies"
                  subtitle="Detailed tracking of chronic ailments, surgical interventions, and hypersensitivity alerts"
                  history={getSafeHistory(formData)}
                  onChange={(updatedHistory) => {
                    const legacyConditions = updatedHistory.chronicConditions.map(c => `${c.condition} (${c.status})`).join('; ');
                    const legacySurgeries = updatedHistory.pastSurgeries.map(s => `${s.procedure} (${s.year || 'past'})`).join('; ');
                    const legacyMedHistory = [legacyConditions, legacySurgeries].filter(Boolean).join(' | ');
                    const legacyAllergies = updatedHistory.knownAllergies.map(a => `${a.allergen} [${a.severity} - ${a.reaction}]`).join('; ');

                    setFormData({
                      ...formData,
                      structuredMedicalHistory: updatedHistory,
                      medicalHistory: legacyMedHistory || formData.medicalHistory,
                      allergies: legacyAllergies || formData.allergies,
                      familyHistory: updatedHistory.familyGeneticHistory || formData.familyHistory
                    });
                  }}
                  readOnly={false}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Emergency Contact</label>
                  <input
                    type="text"
                    placeholder="Name & Relationship - Phone"
                    value={formData.emergencyContact || ''}
                    onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">General Notes</label>
                  <input
                    type="text"
                    placeholder="Additional clinical or administrative remarks"
                    value={formData.notes || ''}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md transition"
                >
                  {editingPatient ? 'Update Patient File' : 'Save & Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Patient Confirmation Modal */}
      {deletingPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">Delete Patient Record?</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to permanently remove{' '}
                  <strong className="text-slate-900">{deletingPatient.name}</strong> ({deletingPatient.regNo}) from the clinic database?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeletingPatient(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePatient}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition cursor-pointer"
              >
                Delete Patient
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
