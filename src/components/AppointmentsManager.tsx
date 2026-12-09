import React, { useState, useMemo } from 'react';
import { 
  Calendar, 
  Clock, 
  User, 
  Phone, 
  Plus, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  FileText, 
  Receipt, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  CalendarCheck, 
  Filter, 
  Stethoscope, 
  HeartPulse, 
  ArrowUpRight, 
  Printer, 
  UserPlus, 
  CalendarDays,
  Sparkles,
  Tag,
  AlertTriangle,
  Mail,
  MapPin,
  Briefcase,
  Droplet
} from 'lucide-react';
import { 
  Appointment, 
  Patient, 
  CaseRecord, 
  ClinicSettings, 
  AppointmentPatientType, 
  AppointmentStatus,
  ActiveActorContext
} from '../types';
import { PatientSearchLookup } from './PatientSearchLookup';
import { saveAppointments, savePatients } from '../services/storage';
import { canEditRecord, canDeleteRecord } from '../services/clinicApi';
import { getNextPatientRegistrationNumber } from './PatientDirectory';

interface AppointmentsManagerProps {
  appointments: Appointment[];
  patients: Patient[];
  cases: CaseRecord[];
  settings: ClinicSettings;
  actor?: ActiveActorContext | null;
  onAppointmentsUpdated: (appointments: Appointment[]) => void;
  onPatientsUpdated?: (patients: Patient[]) => void;
  onStartCaseTaking: (patient: Patient) => void;
  onGenerateInvoice: (patient: Patient) => void;
  onSelectPatient: (patientId: string) => void;
  preSelectedPatient?: Patient | null;
  onClearPreSelectedPatient?: () => void;
  isBookingModalOpenInitial?: boolean;
}

export const AppointmentsManager: React.FC<AppointmentsManagerProps> = ({
  appointments,
  patients,
  cases,
  settings,
  actor = null,
  onAppointmentsUpdated,
  onPatientsUpdated,
  onStartCaseTaking,
  onGenerateInvoice,
  onSelectPatient,
  preSelectedPatient = null,
  onClearPreSelectedPatient,
  isBookingModalOpenInitial = false
}) => {
  const [activeTab, setActiveTab] = useState<'schedule' | 'followups'>('schedule');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'today' | 'tomorrow' | 'upcoming' | 'past'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(isBookingModalOpenInitial || Boolean(preSelectedPatient));
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Cancellation Confirmation Modal state
  const [cancellingAppointment, setCancellingAppointment] = useState<Appointment | null>(null);

  // New Patient Registration Flow Modal state
  const [patientToRegister, setPatientToRegister] = useState<Appointment | null>(null);
  const [registrationIntent, setRegistrationIntent] = useState<'casesheet' | 'invoice' | 'directory'>('casesheet');
  
  // Registration Form State
  const [regForm, setRegForm] = useState({
    regNo: '',
    name: '',
    age: 32,
    gender: 'Female' as 'Male' | 'Female' | 'Other',
    contact: '',
    email: '',
    bloodGroup: 'O+',
    occupation: '',
    address: '',
    maritalStatus: 'Single' as 'Single' | 'Married' | 'Other',
    chiefComplaints: '',
    medicalHistory: '',
    familyHistory: '',
    allergies: '',
    emergencyContact: '',
    notes: ''
  });

  // Form State for Booking
  const [patientType, setPatientType] = useState<AppointmentPatientType>(
    preSelectedPatient ? 'Follow-up' : 'Follow-up'
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    preSelectedPatient ? preSelectedPatient.id : ''
  );
  const [formPatientName, setFormPatientName] = useState<string>(
    preSelectedPatient ? preSelectedPatient.name : ''
  );
  const [formContact, setFormContact] = useState<string>(
    preSelectedPatient ? preSelectedPatient.contact : ''
  );
  const [formEmail, setFormEmail] = useState<string>(
    preSelectedPatient?.email || ''
  );
  const [formAge, setFormAge] = useState<number | string>(
    preSelectedPatient ? preSelectedPatient.age : 35
  );
  const [formGender, setFormGender] = useState<'Male' | 'Female' | 'Other'>(
    preSelectedPatient ? preSelectedPatient.gender : 'Female'
  );
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [formTime, setFormTime] = useState<string>('10:00 AM');
  const [formDuration, setFormDuration] = useState<number>(30);
  const [formReason, setFormReason] = useState<string>(
    preSelectedPatient?.chiefComplaints || ''
  );
  const [formNotes, setFormNotes] = useState<string>('');
  const [autoRegisterNewPatient, setAutoRegisterNewPatient] = useState<boolean>(true);

  const getTodayDateStr = () => new Date().toISOString().slice(0, 10);
  const getTomorrowDateStr = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  };

  const todayStr = getTodayDateStr();
  const tomorrowStr = getTomorrowDateStr();

  // Helper for notification toast
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Open booking modal pre-filled with patient
  const openBookingForPatient = (pat: Patient, preferredDate?: string) => {
    setPatientType('Follow-up');
    setSelectedPatientId(pat.id);
    setFormPatientName(pat.name);
    setFormContact(pat.contact);
    setFormEmail(pat.email || '');
    setFormAge(pat.age);
    setFormGender(pat.gender);
    setFormReason(pat.chiefComplaints || 'Routine Follow-up & Remedy Response Assessment');
    if (preferredDate) {
      setFormDate(preferredDate);
    } else {
      setFormDate(todayStr);
    }
    setEditingAppointment(null);
    setIsBookingModalOpen(true);
  };

  // Open booking modal for editing
  const openEditAppointment = (apt: Appointment) => {
    setEditingAppointment(apt);
    setPatientType(apt.patientType);
    setSelectedPatientId(apt.patientId || '');
    setFormPatientName(apt.patientName);
    setFormContact(apt.contact);
    setFormEmail(apt.email || '');
    setFormAge(apt.age || 35);
    setFormGender(apt.gender || 'Female');
    setFormDate(apt.appointmentDate);
    setFormTime(apt.appointmentTime);
    setFormDuration(apt.durationMinutes || 30);
    setFormReason(apt.reason || '');
    setFormNotes(apt.notes || '');
    setIsBookingModalOpen(true);
  };

  // Handle patient selection in autocomplete
  const handleSelectAutocompletePatient = (pat: Patient) => {
    setSelectedPatientId(pat.id);
    setFormPatientName(pat.name);
    setFormContact(pat.contact);
    setFormEmail(pat.email || '');
    setFormAge(pat.age);
    setFormGender(pat.gender);
    if (!formReason) {
      setFormReason(pat.chiefComplaints || 'Classical Follow-up Consultation');
    }
  };

  // Quick Time Slots
  const timeSlots = [
    '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
    '12:00 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM', '04:00 PM',
    '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM'
  ];

  // Save / Submit Appointment Form
  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formPatientName.trim()) {
      showToast('Please enter patient name');
      return;
    }
    if (!formContact.trim()) {
      showToast('Please enter contact phone number');
      return;
    }
    if (!formDate) {
      showToast('Please select appointment date');
      return;
    }

    let linkedPatientId = selectedPatientId;
    let linkedRegNo = '';

    const existingPat = patients.find(p => p.id === selectedPatientId);
    if (existingPat) {
      linkedRegNo = existingPat.regNo;
    }

    // If new patient and auto-register is checked, create record in Patient Directory
    if (patientType === 'New Patient' && autoRegisterNewPatient && !selectedPatientId && onPatientsUpdated) {
      const nextRegNo = getNextPatientRegistrationNumber(patients, settings);
      const newPatientRecord: Patient = {
        id: `pat-${Date.now()}`,
        regNo: nextRegNo,
        name: formPatientName.trim(),
        age: Number(formAge) || 35,
        gender: formGender,
        contact: formContact.trim(),
        email: formEmail.trim(),
        bloodGroup: 'Unknown',
        occupation: '',
        address: '',
        registrationDate: formDate,
        chiefComplaints: formReason.trim(),
        notes: `Registered via Appointment Scheduler on ${new Date().toLocaleDateString()}`
      };

      const updatedPatients = [newPatientRecord, ...patients];
      await savePatients(updatedPatients);
      onPatientsUpdated(updatedPatients);

      linkedPatientId = newPatientRecord.id;
      linkedRegNo = nextRegNo;
    }

    const payload: Appointment = {
      ...(editingAppointment || {}),
      id: editingAppointment ? editingAppointment.id : `apt-${Date.now()}`,
      patientId: linkedPatientId || undefined,
      patientRegNo: linkedRegNo || undefined,
      patientName: formPatientName.trim(),
      contact: formContact.trim(),
      email: formEmail.trim() || undefined,
      age: Number(formAge) || undefined,
      gender: formGender,
      patientType,
      appointmentDate: formDate,
      appointmentTime: formTime,
      durationMinutes: formDuration,
      reason: formReason.trim() || undefined,
      doctorName: settings.doctorName || 'Dr. Samuel Vance',
      status: editingAppointment ? editingAppointment.status : 'Scheduled',
      notes: formNotes.trim() || undefined,
      createdAt: editingAppointment ? editingAppointment.createdAt : new Date().toISOString(),
      ...(!editingAppointment && actor
        ? { createdBy: actor.uid, createdByName: actor.displayName, createdByRole: actor.effectiveRole }
        : {})
    };

    let updatedAppointmentsList: Appointment[];
    if (editingAppointment) {
      updatedAppointmentsList = appointments.map(a => a.id === editingAppointment.id ? payload : a);
      showToast('Appointment updated successfully');
    } else {
      updatedAppointmentsList = [payload, ...appointments];
      showToast(`Appointment booked for ${payload.patientName} on ${payload.appointmentDate} at ${payload.appointmentTime}`);
    }

    await saveAppointments(updatedAppointmentsList);
    onAppointmentsUpdated(updatedAppointmentsList);

    // Reset & Close Modal
    setIsBookingModalOpen(false);
    setEditingAppointment(null);
    if (onClearPreSelectedPatient) {
      onClearPreSelectedPatient();
    }
  };

  // Status Change Handler
  const handleUpdateStatus = async (aptId: string, newStatus: AppointmentStatus) => {
    const updated = appointments.map(a => a.id === aptId ? { ...a, status: newStatus } : a);
    await saveAppointments(updated);
    onAppointmentsUpdated(updated);
    showToast(`Appointment status changed to ${newStatus}`);
  };

  // Confirm Cancellation / Removal of Appointment
  const handleConfirmCancelAppointment = async () => {
    if (!cancellingAppointment) return;
    const aptId = cancellingAppointment.id;
    const aptName = cancellingAppointment.patientName;
    const updated = appointments.filter(a => a.id !== aptId);
    await saveAppointments(updated);
    onAppointmentsUpdated(updated);
    setCancellingAppointment(null);
    showToast(`Appointment for ${aptName} cancelled and removed`);
  };

  // Initiate New Patient Registration Flow from an Appointment Row
  const handleInitiateNewPatientFlow = (apt: Appointment, intent: 'casesheet' | 'invoice' | 'directory') => {
    const nextRegNo = getNextPatientRegistrationNumber(patients, settings);
    setPatientToRegister(apt);
    setRegistrationIntent(intent);
    setRegForm({
      regNo: nextRegNo,
      name: apt.patientName,
      age: apt.age || 32,
      gender: apt.gender || 'Female',
      contact: apt.contact,
      email: apt.email || '',
      bloodGroup: 'O+',
      occupation: '',
      address: '',
      maritalStatus: 'Single',
      chiefComplaints: apt.reason || '',
      medicalHistory: '',
      familyHistory: '',
      allergies: '',
      emergencyContact: '',
      notes: `Registered from appointment on ${apt.appointmentDate} at ${apt.appointmentTime}`
    });
  };

  // Complete Registration of New Patient and Execute Linked Action
  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientToRegister) return;
    if (!regForm.name.trim() || !regForm.contact.trim()) {
      showToast('Please provide patient name and contact number');
      return;
    }

    const newPatient: Patient = {
      id: `pat-${Date.now()}`,
      regNo: regForm.regNo || getNextPatientRegistrationNumber(patients, settings),
      name: regForm.name.trim(),
      age: Number(regForm.age) || 30,
      gender: regForm.gender,
      contact: regForm.contact.trim(),
      email: regForm.email.trim() || undefined,
      bloodGroup: regForm.bloodGroup,
      occupation: regForm.occupation.trim() || undefined,
      address: regForm.address.trim() || undefined,
      registrationDate: new Date().toISOString().slice(0, 10),
      maritalStatus: regForm.maritalStatus,
      chiefComplaints: regForm.chiefComplaints.trim(),
      medicalHistory: regForm.medicalHistory.trim() || undefined,
      familyHistory: regForm.familyHistory.trim() || undefined,
      allergies: regForm.allergies.trim() || undefined,
      emergencyContact: regForm.emergencyContact.trim() || undefined,
      notes: regForm.notes.trim() || undefined
    };

    // Update Patients in database & state
    const updatedPatients = [newPatient, ...patients];
    await savePatients(updatedPatients);
    if (onPatientsUpdated) {
      onPatientsUpdated(updatedPatients);
    }

    // Link the appointment to the newly registered patient
    const updatedAppointments = appointments.map(a => {
      if (a.id === patientToRegister.id) {
        return {
          ...a,
          patientId: newPatient.id,
          patientRegNo: newPatient.regNo
        };
      }
      return a;
    });
    await saveAppointments(updatedAppointments);
    onAppointmentsUpdated(updatedAppointments);

    // Close registration modal
    setPatientToRegister(null);
    showToast(`Patient ${newPatient.name} (${newPatient.regNo}) registered successfully`);

    // Perform designated intent action
    if (registrationIntent === 'casesheet') {
      onStartCaseTaking(newPatient);
    } else if (registrationIntent === 'invoice') {
      onGenerateInvoice(newPatient);
    }
  };

  // Derived: Follow-ups Due List across all cases
  const followUpsDueList = useMemo(() => {
    const list: Array<{
      patient: Patient;
      caseItem: CaseRecord;
      nextFollowUpDate: string;
      symptomChanges?: string;
      prescribedRemedy?: string;
      daysDiff: number;
      dueLabel: string;
      dueSeverity: 'today' | 'tomorrow' | 'overdue' | 'upcoming';
      hasBookedAppointment: boolean;
    }> = [];

    cases.forEach((c) => {
      const pat = patients.find(p => p.id === c.patientId);
      if (!pat) return;

      const latestFollowUp = c.followUps && c.followUps.length > 0 ? c.followUps[c.followUps.length - 1] : null;
      const targetDateStr = latestFollowUp?.nextFollowUpDate || '';

      if (targetDateStr) {
        const todayDate = new Date();
        todayDate.setHours(0, 0, 0, 0);
        const targetDate = new Date(targetDateStr);
        targetDate.setHours(0, 0, 0, 0);

        const diffTime = targetDate.getTime() - todayDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        let dueLabel = '';
        let dueSeverity: 'today' | 'tomorrow' | 'overdue' | 'upcoming' = 'upcoming';

        if (diffDays < 0) {
          dueLabel = `Overdue by ${Math.abs(diffDays)}d`;
          dueSeverity = 'overdue';
        } else if (diffDays === 0) {
          dueLabel = 'Due Today';
          dueSeverity = 'today';
        } else if (diffDays === 1) {
          dueLabel = 'Due Tomorrow';
          dueSeverity = 'tomorrow';
        } else {
          dueLabel = `In ${diffDays} days (${targetDateStr})`;
          dueSeverity = 'upcoming';
        }

        const latestRx = c.prescriptions && c.prescriptions.length > 0 ? c.prescriptions[0] : null;
        const remedyText = latestRx ? `${latestRx.remedyName} ${latestRx.potency}` : 'Sac Lac';

        // Check if there is already an upcoming appointment booked
        const hasBooked = appointments.some(a => 
          (a.patientId === pat.id || a.patientName.toLowerCase() === pat.name.toLowerCase()) &&
          a.status !== 'Cancelled' &&
          a.appointmentDate >= todayStr
        );

        list.push({
          patient: pat,
          caseItem: c,
          nextFollowUpDate: targetDateStr,
          symptomChanges: latestFollowUp?.symptomChanges || 'Initial case taken; scheduled for follow-up review',
          prescribedRemedy: remedyText,
          daysDiff: diffDays,
          dueLabel,
          dueSeverity,
          hasBookedAppointment: hasBooked
        });
      }
    });

    // Sort: Overdue first, then Today, Tomorrow, then ascending by days
    return list.sort((a, b) => a.daysDiff - b.daysDiff);
  }, [cases, patients, appointments, todayStr]);

  // Filtered Appointments
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = apt.patientName.toLowerCase().includes(q);
        const matchContact = apt.contact.toLowerCase().includes(q);
        const matchReg = (apt.patientRegNo || '').toLowerCase().includes(q);
        const matchReason = (apt.reason || '').toLowerCase().includes(q);
        if (!matchName && !matchContact && !matchReg && !matchReason) return false;
      }

      // Status filter
      if (statusFilter !== 'all' && apt.status !== statusFilter) {
        return false;
      }

      // Schedule time filter
      if (scheduleFilter === 'today') {
        return apt.appointmentDate === todayStr;
      } else if (scheduleFilter === 'tomorrow') {
        return apt.appointmentDate === tomorrowStr;
      } else if (scheduleFilter === 'upcoming') {
        return apt.appointmentDate >= todayStr;
      } else if (scheduleFilter === 'past') {
        return apt.appointmentDate < todayStr;
      }

      return true;
    }).sort((a, b) => {
      // Sort by date ascending, then time
      if (a.appointmentDate === b.appointmentDate) {
        return a.appointmentTime.localeCompare(b.appointmentTime);
      }
      return a.appointmentDate.localeCompare(b.appointmentDate);
    });
  }, [appointments, searchQuery, statusFilter, scheduleFilter, todayStr, tomorrowStr]);

  // Metrics Count
  const countToday = useMemo(() => appointments.filter(a => a.appointmentDate === todayStr && a.status !== 'Cancelled').length, [appointments, todayStr]);
  const countTomorrow = useMemo(() => appointments.filter(a => a.appointmentDate === tomorrowStr && a.status !== 'Cancelled').length, [appointments, tomorrowStr]);
  const countUpcomingFollowups = useMemo(() => followUpsDueList.filter(f => f.daysDiff <= 7).length, [followUpsDueList]);

  return (
    <div className="space-y-6">
      {/* Toast alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3 text-xs font-semibold animate-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <span>Clinical Appointments & Follow-up Scheduler</span>
                <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                  {appointments.length} Total
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage daily patient consultations, time slots, and upcoming follow-ups
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            id="btn-book-appointment-header"
            onClick={() => {
              setEditingAppointment(null);
              setSelectedPatientId('');
              setFormPatientName('');
              setFormContact('');
              setFormReason('');
              setFormDate(todayStr);
              setPatientType('Follow-up');
              setIsBookingModalOpen(true);
            }}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Book New Appointment</span>
          </button>
        </div>
      </div>

      {/* Metric Counters Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Today's Appointments */}
        <div 
          onClick={() => {
            setActiveTab('schedule');
            setScheduleFilter('today');
          }}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-md transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Today</span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl font-black text-slate-900 mt-2">{countToday}</h3>
          <p className="text-xs text-emerald-700 font-semibold mt-1 flex items-center gap-1">
            <span>Scheduled for today ({todayStr})</span>
          </p>
        </div>

        {/* Tomorrow's Appointments */}
        <div 
          onClick={() => {
            setActiveTab('schedule');
            setScheduleFilter('tomorrow');
          }}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-sky-300 hover:shadow-md transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Tomorrow</span>
            <span className="p-1.5 rounded-lg bg-sky-50 text-sky-600">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl font-black text-slate-900 mt-2">{countTomorrow}</h3>
          <p className="text-xs text-sky-700 font-semibold mt-1">
            Scheduled for tomorrow ({tomorrowStr})
          </p>
        </div>

        {/* Upcoming Follow-ups Due */}
        <div 
          onClick={() => setActiveTab('followups')}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-300 hover:shadow-md transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Follow-ups Due</span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <HeartPulse className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl font-black text-slate-900 mt-2">{countUpcomingFollowups}</h3>
          <p className="text-xs text-amber-700 font-semibold mt-1">
            Cases due within next 7 days
          </p>
        </div>

        {/* Total Booked */}
        <div 
          onClick={() => {
            setActiveTab('schedule');
            setScheduleFilter('all');
          }}
          className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:border-purple-300 hover:shadow-md transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Bookings</span>
            <span className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
              <CalendarDays className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl font-black text-slate-900 mt-2">{appointments.length}</h3>
          <p className="text-xs text-purple-700 font-semibold mt-1">
            Total active & historical slots
          </p>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            id="tab-btn-appointments-schedule"
            onClick={() => setActiveTab('schedule')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Scheduled Appointments ({appointments.length})</span>
          </button>

          <button
            id="tab-btn-appointments-followups"
            onClick={() => setActiveTab('followups')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'followups'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>Upcoming Follow-ups & Due Dates ({followUpsDueList.length})</span>
            {countUpcomingFollowups > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: SCHEDULED APPOINTMENTS VIEW */}
      {activeTab === 'schedule' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              <button
                onClick={() => setScheduleFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                  scheduleFilter === 'all'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setScheduleFilter('today')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  scheduleFilter === 'today'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>Today</span>
                <span className="text-[10px] bg-emerald-800 text-white px-1.5 rounded-full">{countToday}</span>
              </button>
              <button
                onClick={() => setScheduleFilter('tomorrow')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  scheduleFilter === 'tomorrow'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>Tomorrow</span>
                <span className="text-[10px] bg-sky-800 text-white px-1.5 rounded-full">{countTomorrow}</span>
              </button>
              <button
                onClick={() => setScheduleFilter('upcoming')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                  scheduleFilter === 'upcoming'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Upcoming
              </button>
              <button
                onClick={() => setScheduleFilter('past')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shrink-0 cursor-pointer ${
                  scheduleFilter === 'past'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Past
              </button>
            </div>

            {/* Search and Status Dropdown */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:w-64">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search patient, phone, reg no..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-emerald-500 transition"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-emerald-500"
              >
                <option value="all">All Statuses</option>
                <option value="Scheduled">Scheduled</option>
                <option value="In Consultation">In Consultation</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* Appointments Table / Cards */}
          {filteredAppointments.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <Calendar className="w-12 h-12 mx-auto text-slate-300" />
              <h3 className="text-base font-bold text-slate-800">No scheduled appointments found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                There are no appointments matching your current search or filter criteria. Click below to book a new appointment.
              </p>
              <button
                onClick={() => {
                  setEditingAppointment(null);
                  setIsBookingModalOpen(true);
                }}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span>Book Appointment</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">Patient Details</th>
                      <th className="px-6 py-3.5">Date & Time Slot</th>
                      <th className="px-6 py-3.5">Patient Type</th>
                      <th className="px-6 py-3.5">Contact Info</th>
                      <th className="px-6 py-3.5">Reason / Chief Complaint</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredAppointments.map((apt) => {
                      const isToday = apt.appointmentDate === todayStr;
                      const isTomorrow = apt.appointmentDate === tomorrowStr;
                      const linkedPatient = patients.find(p => p.id === apt.patientId || p.name.toLowerCase() === apt.patientName.toLowerCase());
                      const canEditApt = !actor || canEditRecord(actor, apt);
                      const canDeleteApt = !actor || canDeleteRecord(actor);

                      return (
                        <tr key={apt.id} className={`hover:bg-slate-50/80 transition-colors ${isToday ? 'bg-emerald-50/20' : ''}`}>
                          {/* Patient Details */}
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <span>{apt.patientName}</span>
                              {linkedPatient?.regNo || apt.patientRegNo ? (
                                <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">
                                  {linkedPatient?.regNo || apt.patientRegNo}
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleInitiateNewPatientFlow(apt, 'directory')}
                                  className="bg-amber-100 text-amber-800 hover:bg-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 transition"
                                  title="Click to register this patient in directory"
                                >
                                  <UserPlus className="w-2.5 h-2.5" />
                                  <span>Unregistered</span>
                                </button>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {apt.age ? `${apt.age}y` : ''} {apt.gender ? `• ${apt.gender}` : ''}
                            </div>
                          </td>

                          {/* Date & Time Slot */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800">{apt.appointmentDate}</span>
                              {isToday && (
                                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                  Today
                                </span>
                              )}
                              {isTomorrow && (
                                <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full">
                                  Tomorrow
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-emerald-600" />
                              <span>{apt.appointmentTime} ({apt.durationMinutes || 30}m)</span>
                            </div>
                          </td>

                          {/* Patient Type */}
                          <td className="px-6 py-4">
                            <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full border inline-flex items-center gap-1 ${
                              apt.patientType === 'New Patient'
                                ? 'bg-purple-50 text-purple-800 border-purple-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}>
                              {apt.patientType === 'New Patient' ? <Sparkles className="w-3 h-3 text-purple-600" /> : <HeartPulse className="w-3 h-3 text-blue-600" />}
                              <span>{apt.patientType}</span>
                            </span>
                          </td>

                          {/* Contact Info */}
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              <span>{apt.contact}</span>
                            </div>
                            {apt.email && (
                              <div className="text-[11px] text-slate-400 truncate max-w-[150px]">
                                {apt.email}
                              </div>
                            )}
                          </td>

                          {/* Reason */}
                          <td className="px-6 py-4">
                            <p className="text-slate-700 max-w-xs line-clamp-2">
                              {apt.reason || 'General Consultation'}
                            </p>
                          </td>

                          {/* Status */}
                          <td className="px-6 py-4">
                            {canEditApt ? (
                              <select
                                value={apt.status}
                                onChange={(e) => handleUpdateStatus(apt.id, e.target.value as AppointmentStatus)}
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border focus:outline-none cursor-pointer ${
                                  apt.status === 'Scheduled' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                                  apt.status === 'In Consultation' ? 'bg-emerald-50 text-emerald-800 border-emerald-200 animate-pulse' :
                                  apt.status === 'Completed' ? 'bg-slate-100 text-slate-700 border-slate-200' :
                                  'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                <option value="Scheduled">Scheduled</option>
                                <option value="In Consultation">In Consultation</option>
                                <option value="Completed">Completed</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                            ) : (
                              <span className={`inline-block text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                                apt.status === 'Scheduled' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                                apt.status === 'In Consultation' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                                apt.status === 'Completed' ? 'bg-slate-100 text-slate-700 border-slate-200' :
                                'bg-rose-50 text-rose-700 border-rose-200'
                              }`}>
                                {apt.status}
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Open Case Sheet */}
                              {linkedPatient ? (
                                <button
                                  onClick={() => onStartCaseTaking(linkedPatient)}
                                  className="p-1.5 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 rounded-lg transition"
                                  title="Open Clinical Case Sheet"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleInitiateNewPatientFlow(apt, 'casesheet')}
                                  className="p-1.5 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 rounded-lg transition border border-emerald-200 flex items-center gap-1"
                                  title="Register New Patient & Open Case Sheet"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span className="text-[10px] font-bold">Case</span>
                                </button>
                              )}

                              {/* Generate Invoice */}
                              {linkedPatient ? (
                                <button
                                  onClick={() => onGenerateInvoice(linkedPatient)}
                                  className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-slate-900 rounded-lg transition"
                                  title="Generate Patient Invoice"
                                >
                                  <Receipt className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleInitiateNewPatientFlow(apt, 'invoice')}
                                  className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-slate-900 rounded-lg transition"
                                  title="Register New Patient & Generate Invoice"
                                >
                                  <Receipt className="w-4 h-4" />
                                </button>
                              )}

                              {/* Edit Appointment */}
                              {canEditApt && (
                                <button
                                  onClick={() => openEditAppointment(apt)}
                                  className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-slate-900 rounded-lg transition"
                                  title="Edit Appointment"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}

                              {/* Cancel / Remove Appointment */}
                              {canDeleteApt && (
                                <button
                                  onClick={() => setCancellingAppointment(apt)}
                                  className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                                  title="Cancel / Remove Appointment"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: UPCOMING FOLLOW-UPS & DUE DATES LIST */}
      {activeTab === 'followups' && (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
            <HeartPulse className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-amber-950">Follow-up Due List Engine</h4>
              <p className="mt-0.5 text-amber-800">
                This list is automatically compiled from classical case taking follow-up records (next follow-up dates and Herring's Law evaluations). Click <strong>"Book Appointment"</strong> on any due record to instantly schedule their time slot.
              </p>
            </div>
          </div>

          {followUpsDueList.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <HeartPulse className="w-12 h-12 mx-auto text-slate-300" />
              <h3 className="text-base font-bold text-slate-800">No pending follow-ups found</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                All patient case records currently have no pending follow-up review dates scheduled.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">Patient Details</th>
                      <th className="px-6 py-3.5">Prescribed Remedy (Similimum)</th>
                      <th className="px-6 py-3.5">Follow-up Due Date</th>
                      <th className="px-6 py-3.5">Clinical Observation</th>
                      <th className="px-6 py-3.5">Appointment Status</th>
                      <th className="px-6 py-3.5 text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {followUpsDueList.map((item, idx) => {
                      const badgeColor = 
                        item.dueSeverity === 'overdue' ? 'bg-rose-100 text-rose-800 border-rose-200' :
                        item.dueSeverity === 'today' ? 'bg-emerald-100 text-emerald-800 border-emerald-200 font-black' :
                        item.dueSeverity === 'tomorrow' ? 'bg-sky-100 text-sky-800 border-sky-200' :
                        'bg-slate-100 text-slate-700 border-slate-200';

                      return (
                        <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <span>{item.patient.name}</span>
                              <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">
                                {item.patient.regNo}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{item.patient.contact}</span>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <div className="font-bold text-emerald-900">{item.prescribedRemedy}</div>
                            <div className="text-[11px] text-slate-400">Case ID: {item.caseItem.id}</div>
                          </td>

                          <td className="px-6 py-4">
                            <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full border inline-block ${badgeColor}`}>
                              {item.dueLabel}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1 font-mono">
                              {item.nextFollowUpDate}
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <p className="text-slate-700 max-w-xs line-clamp-2 italic">
                              "{item.symptomChanges}"
                            </p>
                          </td>

                          <td className="px-6 py-4">
                            {item.hasBookedAppointment ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-[11px] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Slot Booked</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold text-[11px] bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                <span>Pending Booking</span>
                              </span>
                            )}
                          </td>

                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => openBookingForPatient(item.patient, item.nextFollowUpDate)}
                              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              <span>Book Appointment</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOOK / EDIT APPOINTMENT MODAL */}
      {isBookingModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 my-8 space-y-5 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {editingAppointment ? 'Edit Scheduled Appointment' : 'Book Clinical Appointment'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Schedule slot for classical case consultation or follow-up
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsBookingModalOpen(false);
                  setEditingAppointment(null);
                  if (onClearPreSelectedPatient) onClearPreSelectedPatient();
                }}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAppointment} className="space-y-4">
              {/* Patient Type Toggle */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Patient Type <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPatientType('Follow-up');
                    }}
                    className={`p-3 rounded-2xl border text-left transition flex items-center gap-3 cursor-pointer ${
                      patientType === 'Follow-up'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <HeartPulse className={`w-5 h-5 ${patientType === 'Follow-up' ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <div>
                      <span className="block text-xs">Follow-up / Existing</span>
                      <span className="text-[10px] text-slate-500 font-normal">Lookup in patient directory</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPatientType('New Patient');
                      setSelectedPatientId('');
                    }}
                    className={`p-3 rounded-2xl border text-left transition flex items-center gap-3 cursor-pointer ${
                      patientType === 'New Patient'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <UserPlus className={`w-5 h-5 ${patientType === 'New Patient' ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <div>
                      <span className="block text-xs">New Patient</span>
                      <span className="text-[10px] text-slate-500 font-normal">First time consultation</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Follow-up: Searchable Patient Directory Autocomplete */}
              {patientType === 'Follow-up' ? (
                <div className="space-y-1.5">
                  <PatientSearchLookup
                    patients={patients}
                    selectedPatientId={selectedPatientId}
                    onSelectPatient={handleSelectAutocompletePatient}
                    label="Search & Select Patient from Directory"
                    placeholder="Type patient name, registration number or phone..."
                    required={true}
                  />
                  {selectedPatientId && (
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs flex items-center justify-between text-slate-600">
                      <span>Linked ID: <strong className="text-slate-900">{formPatientName}</strong> ({formContact})</span>
                      <span className="text-emerald-700 font-bold">Auto-Populated ✓</span>
                    </div>
                  )}
                </div>
              ) : (
                /* New Patient Manual Inputs */
                <div className="space-y-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Patient Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Eleanor Vance"
                        value={formPatientName}
                        onChange={(e) => setFormPatientName(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Contact Phone <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="+1 (555) 000-0000"
                        value={formContact}
                        onChange={(e) => setFormContact(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Age</label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={formAge}
                        onChange={(e) => setFormAge(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Gender</label>
                      <select
                        value={formGender}
                        onChange={(e) => setFormGender(e.target.value as any)}
                        className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-emerald-500"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                      <input
                        type="email"
                        placeholder="patient@email.com"
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="auto-register-chk"
                      checked={autoRegisterNewPatient}
                      onChange={(e) => setAutoRegisterNewPatient(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <label htmlFor="auto-register-chk" className="text-xs text-slate-600 cursor-pointer font-medium">
                      Auto-register patient in Patient Directory with next sequential Reg No
                    </label>
                  </div>
                </div>
              )}

              {/* Date & Time Scheduling Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Appointment Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-emerald-500"
                  />
                  <div className="flex gap-2 mt-1.5">
                    <button
                      type="button"
                      onClick={() => setFormDate(todayStr)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        formDate === todayStr ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormDate(tomorrowStr)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        formDate === tomorrowStr ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Tomorrow
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Time Slot & Duration <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formTime}
                      onChange={(e) => setFormTime(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-emerald-500"
                    >
                      {timeSlots.map((slot) => (
                        <option key={slot} value={slot}>{slot}</option>
                      ))}
                    </select>

                    <select
                      value={formDuration}
                      onChange={(e) => setFormDuration(Number(e.target.value))}
                      className="w-28 p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-emerald-500"
                    >
                      <option value={15}>15 mins</option>
                      <option value={30}>30 mins</option>
                      <option value={45}>45 mins</option>
                      <option value={60}>60 mins</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Chief Complaints / Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reason for Visit / Chief Complaints
                </label>
                <input
                  type="text"
                  placeholder="e.g. Chronic migraine follow-up, acute fever, skin eruption"
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:outline-emerald-500"
                />
              </div>

              {/* Clinical Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Internal Notes / Instructions
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Ask patient to bring previous blood test reports and keep 30 mins observation"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:outline-emerald-500"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsBookingModalOpen(false);
                    setEditingAppointment(null);
                    if (onClearPreSelectedPatient) onClearPreSelectedPatient();
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition active:scale-95 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingAppointment ? 'Save Changes' : 'Confirm & Schedule Appointment'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW PATIENT REGISTRATION FROM APPOINTMENT MODAL */}
      {patientToRegister && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold">Register Patient in Directory</h3>
                  <p className="text-[11px] text-slate-400">
                    Pre-filled from scheduled appointment for {patientToRegister.patientName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPatientToRegister(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCompleteRegistration} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              {/* Registration Number & Date */}
              <div className="grid grid-cols-2 gap-3 bg-emerald-50/50 p-3.5 rounded-2xl border border-emerald-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Registration # (Reg No)</label>
                  <input
                    type="text"
                    required
                    value={regForm.regNo}
                    onChange={(e) => setRegForm({ ...regForm, regNo: e.target.value })}
                    className="w-full p-2 bg-white border border-emerald-300 rounded-xl font-mono font-bold text-emerald-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Registration Date</label>
                  <input
                    type="text"
                    disabled
                    value={patientToRegister.appointmentDate || new Date().toISOString().slice(0, 10)}
                    className="w-full p-2 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-600"
                  />
                </div>
              </div>

              {/* Basic Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.name}
                    onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Contact Phone <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={regForm.contact}
                    onChange={(e) => setRegForm({ ...regForm, contact: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Age</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={regForm.age}
                    onChange={(e) => setRegForm({ ...regForm, age: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gender</label>
                  <select
                    value={regForm.gender}
                    onChange={(e) => setRegForm({ ...regForm, gender: e.target.value as any })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Blood Group</label>
                  <select
                    value={regForm.bloodGroup}
                    onChange={(e) => setRegForm({ ...regForm, bloodGroup: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold"
                  >
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                    <option value="Unknown">Unknown</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="patient@domain.com"
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Occupation</label>
                  <input
                    type="text"
                    placeholder="e.g. Teacher, Engineer, Student"
                    value={regForm.occupation}
                    onChange={(e) => setRegForm({ ...regForm, occupation: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Chief Complaints / Reason for Visit</label>
                <textarea
                  rows={2}
                  value={regForm.chiefComplaints}
                  onChange={(e) => setRegForm({ ...regForm, chiefComplaints: e.target.value })}
                  placeholder="Primary health complaints and modalities"
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Address / Location</label>
                <input
                  type="text"
                  placeholder="Residential address or locality"
                  value={regForm.address}
                  onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl font-medium"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPatientToRegister(null)}
                  className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-bold transition"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    setRegistrationIntent('directory');
                    handleCompleteRegistration(e);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-bold transition"
                >
                  Save to Directory Only
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    setRegistrationIntent('invoice');
                    handleCompleteRegistration(e);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition flex items-center gap-1.5"
                >
                  <Receipt className="w-3.5 h-3.5 text-slate-300" />
                  <span>Register & Generate Invoice</span>
                </button>

                <button
                  type="submit"
                  onClick={() => setRegistrationIntent('casesheet')}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition flex items-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  <span>Register & Open Case Sheet</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM APPOINTMENT CANCELLATION MODAL */}
      {cancellingAppointment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Cancel & Remove Appointment</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Are you sure you want to cancel and remove the scheduled appointment for <strong className="text-slate-900">{cancellingAppointment.patientName}</strong> on <strong className="text-slate-900">{cancellingAppointment.appointmentDate}</strong> at <strong className="text-slate-900">{cancellingAppointment.appointmentTime}</strong>?
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancellingAppointment(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelAppointment}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md transition active:scale-95 cursor-pointer"
              >
                Confirm & Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
