export type MiasmType = 'Psora' | 'Sycosis' | 'Syphilis' | 'Tubercular';

export type ThermalState = 'Chilly' | 'Hot' | 'Ambithermal';

export type ThirstState = 
  | 'Thirstless' 
  | 'Thirst for small quantities frequently' 
  | 'Thirst for large quantities at long intervals' 
  | 'Thirst for chilled/ice-cold water' 
  | 'Thirst for warm water/drinks' 
  | 'Unquenchable thirst';

export type PotencyScale = 
  | 'Mother Tincture (Q)'
  | '3X'
  | '6X'
  | '12X'
  | '6C'
  | '30C'
  | '200C'
  | '1M'
  | '10M'
  | '50M'
  | 'CM'
  | 'LM 1'
  | 'LM 2'
  | 'LM 3'
  | 'LM 6'
  | 'LM 12'
  | 'LM 30';

export type MedicineVehicle = 
  | 'Sugar Globules / Pills #30'
  | 'Sugar Globules / Pills #40'
  | 'Liquid Dilution (Distilled Water)'
  | 'Liquid Dilution (Dispensing Alcohol)'
  | 'Bio-Chemic Tablets'
  | 'Mother Tincture Drops'
  | 'Trituration Powder'
  | 'Ointment / External';

export type PaymentStatus = 'Paid' | 'Partial' | 'Pending';
export type PaymentMode = 'Cash Payment' | 'Online / Bank Transfer / UPI';

export type AppointmentPatientType = 'New Patient' | 'Follow-up';
export type AppointmentStatus = 'Scheduled' | 'In Consultation' | 'Completed' | 'Cancelled' | 'No Show';

// =========================================================================
// Multi-Tenant Organization, License Control & RBAC Types
// =========================================================================
export type ClinicUserRole = 'head_doctor' | 'assistant';
export type EffectiveRole = 'super_admin' | 'head_doctor' | 'assistant';
export type LicenseStatus = 'active' | 'suspended' | 'expired';
export type LicensePlan = '6_months' | '1_year' | 'custom';
export type ClinicLicenseHealth = 'active' | 'expiring_soon' | 'critical' | 'expired' | 'suspended';

export interface RecordAuditMeta {
  orgId?: string;
  createdBy?: string;
  createdByName?: string;
  createdByRole?: EffectiveRole;
  updatedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface ClinicOrganization {
  id: string;
  name: string;
  ownerEmail: string;
  licenseStatus: LicenseStatus;
  licensePlan: LicensePlan;
  licenseDurationDays: number;
  licenseStartDate: string;
  licenseExpiryDate: string;
  licenseExpiryMs: number;
  clinicSettings: ClinicSettings;
  createdBy: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface OrgMember {
  uid: string;
  orgId: string;
  email: string;
  displayName: string;
  role: EffectiveRole;
  status: 'active' | 'disabled';
  createdBy?: string;
  invitedBy?: string;
  inviteId?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface OrgInvite {
  id: string;
  orgId: string;
  orgName: string;
  orgOwnerEmail?: string;
  email: string;
  displayName: string;
  role: ClinicUserRole;
  status: 'pending' | 'accepted' | 'revoked';
  createdBy: string;
  acceptedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  activeOrgId: string;
  role: ClinicUserRole;
  updatedAt?: any;
}

export interface ActiveActorContext {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  orgId: string;
  orgName: string;
  role: ClinicUserRole;
  isSuperAdmin: boolean;
  /** Allows Super Admin or Head Doctor to preview the UI as an Assistant without changing real DB permissions */
  effectiveRole: EffectiveRole;
}

export interface Appointment extends RecordAuditMeta {
  id: string;
  patientId?: string;
  patientRegNo?: string;
  patientName: string;
  contact: string;
  email?: string;
  age?: number;
  gender?: 'Male' | 'Female' | 'Other';
  patientType: AppointmentPatientType;
  appointmentDate: string; // YYYY-MM-DD
  appointmentTime: string; // e.g. "10:30 AM" or "14:00"
  durationMinutes?: number;
  reason?: string;
  doctorName?: string;
  status: AppointmentStatus;
  notes?: string;
  createdAt: any;
}

export interface ChronicConditionItem {
  id: string;
  condition: string;
  diagnosedYear?: string;
  status: 'Active' | 'Managed' | 'Resolved';
  treatmentOrMedication?: string;
  notes?: string;
}

export interface PastSurgeryItem {
  id: string;
  procedure: string;
  year?: string;
  hospitalOrSurgeon?: string;
  anesthesiaComplications?: string;
  outcome?: string;
  notes?: string;
}

export interface KnownAllergyItem {
  id: string;
  allergen: string;
  category: 'Drug' | 'Food' | 'Environmental' | 'Contact' | 'Other';
  severity: 'Mild' | 'Moderate' | 'Severe / Anaphylactic';
  reaction: string; // e.g. Urticaria, Bronchospasm, Angioedema, Rash
  notes?: string;
}

export interface StructuredMedicalHistory {
  chronicConditions: ChronicConditionItem[];
  pastSurgeries: PastSurgeryItem[];
  knownAllergies: KnownAllergyItem[];
  childhoodIllnesses?: string;
  vaccinationHistory?: string;
  familyGeneticHistory?: string;
  habitsAddictions?: string;
  generalRemarks?: string;
}

export interface Patient extends RecordAuditMeta {
  id: string;
  regNo: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  contact: string;
  email?: string;
  bloodGroup: string;
  occupation: string;
  address: string;
  registrationDate: string;
  maritalStatus?: string;
  chiefComplaints: string;
  medicalHistory?: string;
  familyHistory?: string;
  allergies?: string;
  structuredMedicalHistory?: StructuredMedicalHistory;
  emergencyContact?: string;
  notes?: string;
}

export interface RepertoryRubric {
  id: string;
  chapter: string;
  rubric: string;
  remedyIntensity: number; // 1 to 4 marks
  associatedRemedies: string[];
}

export interface FollowUpEntry {
  id: string;
  date: string;
  symptomChanges: string;
  herringsLawAssessment: 
    | 'Above downwards (Favorable)'
    | 'Inside outwards (Favorable)'
    | 'Important to less important organ (Favorable)'
    | 'Reverse order of appearance (Favorable)'
    | 'Status Quo (No Change)'
    | 'Suppression / Reverse of Herring\'s Law (Unfavorable)'
    | 'Homeopathic Aggravation followed by Amelioration';
  vitalEnergy: 'Strong / High' | 'Moderate' | 'Weak / Low';
  prescribedChange: string;
  nextFollowUpDate: string;
  notes: string;
  addedBy?: string;
  addedByName?: string;
}

export interface PrescriptionItem {
  id: string;
  remedyName: string;
  potency: PotencyScale;
  vehicle: MedicineVehicle;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions: string;
}

export interface CaseRecord extends RecordAuditMeta {
  id: string;
  patientId: string;
  patientName: string;
  caseDate: string;
  caseType: 'Acute' | 'Chronic' | 'Follow-up';
  
  chiefComplaint: {
    duration: string;
    onsetDate: string;
    description: string;
    causation: string;
  };

  mindDisposition: {
    fearsPhobias: string;
    anxieties: string;
    emotionalState: string;
    angerTemperament: string;
    memoryConcentration: string;
    delusionsDreams: string;
    socialBehavior: string;
  };

  physicalGenerals: {
    appetite: string;
    cravings: string[];
    aversions: string[];
    thirst: ThirstState;
    thermalState: ThermalState;
    perspiration: string;
    sleepAndDreams: string;
    tongueExam: string;
    stoolUrine: string;
  };

  particularsAndModalities: {
    locationOrgans: string;
    sensation: string;
    aggravations: string[];
    ameliorations: string[];
    concomitants: string;
  };

  miasmaticAnalysis: {
    dominantMiasm: MiasmType;
    secondaryMiasm: MiasmType;
    psoraWeight: number;
    sycosisWeight: number;
    syphilisWeight: number;
    tubercularWeight: number;
    notes: string;
  };

  repertoryNotes: {
    selectedRubrics: RepertoryRubric[];
    differentialDiagnosis: string;
    totalityOfSymptoms: string;
  };

  clinicalDiagnosis: string;
  medicalHistory?: StructuredMedicalHistory;
  prescriptions: PrescriptionItem[];
  followUps: FollowUpEntry[];
  generalDietaryAdvice: string;
}

export interface InventoryItem extends RecordAuditMeta {
  id: string;
  remedyName: string;
  potency: PotencyScale;
  form: 'Dilution' | 'Mother Tincture' | 'Bio-Chemic' | 'Blank Globules' | 'Dispensing Alcohol' | 'Trituration' | 'Bottles & Droppers';
  currentStock: number;
  unit: 'Bottles (30ml)' | 'Bottles (100ml)' | 'Bottles (450ml)' | 'Kg' | 'Packs' | 'Vials';
  minStockAlert: number;
  batchNo: string;
  expiryDate: string;
  costPrice: number;
  sellingPrice: number;
  manufacturer: string;
}

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice extends RecordAuditMeta {
  id: string;
  invoiceNo: string;
  patientId: string;
  patientName: string;
  date: string;
  items: InvoiceItem[];
  consultationFee: number;
  medicineFee: number;
  otherCharges: number;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: PaymentStatus;
  paymentMode: PaymentMode;
  notes?: string;
}

export interface Expense extends RecordAuditMeta {
  id: string;
  category: 
    | 'Rent' 
    | 'Remedies/Bottles' 
    | 'Staff Salary' 
    | 'Electricity/Wifi' 
    | 'Equipment/Clinic Supplies' 
    | 'Maintenance' 
    | 'Marketing' 
    | 'Misc';
  date: string;
  amount: number;
  paymentMethod: PaymentMode;
  description: string;
  vendor?: string;
  receiptNumber?: string;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  size: number;
  createdTime: string;
  modifiedTime: string;
  patientCount?: number;
  caseCount?: number;
  totalRecords?: number;
}

export interface ClinicSettings {
  clinicName: string;
  tagline: string;
  doctorName: string;
  qualification: string;
  regNumber: string;
  phone: string;
  email: string;
  address: string;
  currencySymbol: string;
  newPatientFee: number;
  followUpPatientFee: number;
  defaultConsultationFee?: number;
  defaultFollowupFee?: number;
  customLogoUrl?: string;
  patientRegPrefix?: string;
  patientRegStartNumber?: number;
  driveConfig: {
    clientId: string;
    apiKey: string;
    isConnected: boolean;
    userEmail: string;
    userName: string;
    userPhoto: string;
    lastBackupTime: string | null;
    lastBackupFileId: string | null;
    isDemoDrive: boolean;
    autoSyncIntervalMinutes?: number;
    autoSyncSchedule?: string;
    retentionDays?: number;
    retentionVersions?: number;
    retentionPolicyType?: 'days' | 'versions' | 'both';
  };
}

export interface AppDatabaseSchema {
  version: string;
  timestamp: string;
  clinicSettings: ClinicSettings;
  patients: Patient[];
  cases: CaseRecord[];
  appointments?: Appointment[];
  inventory: InventoryItem[];
  invoices: Invoice[];
  expenses: Expense[];
}

export interface RuntimeAppConfig {
  appTitle?: string;
  apiBaseUrl: string;
  googleDriveClientId?: string;
  configSource?: 'runtime_json' | 'env' | 'default';
}

export interface ServerStatusResponse {
  configured: boolean;
  initialized: boolean;
  engine: 'php-mysql' | 'node-sqlite' | string;
  appTitle?: string;
  setupError?: string;
}

export type OfflineSyncOperation =
  | {
      id: string;
      orgId: string;
      kind: 'upsert';
      collection: 'patients' | 'cases' | 'appointments' | 'inventory' | 'invoices' | 'expenses';
      recordId: string;
      data: Record<string, unknown>;
      queuedAt: string;
    }
  | {
      id: string;
      orgId: string;
      kind: 'delete';
      collection: 'patients' | 'cases' | 'appointments' | 'inventory' | 'invoices' | 'expenses';
      recordId: string;
      queuedAt: string;
    }
  | {
      id: string;
      orgId: string;
      kind: 'settings';
      clinicSettings: ClinicSettings;
      queuedAt: string;
    };

export interface ServerBackupRecord {
  id: string;
  orgId: string;
  label: string;
  snapshot: AppDatabaseSchema;
  patientCount: number;
  caseCount: number;
  appointmentCount: number;
  invoiceCount: number;
  expenseCount: number;
  approxSizeBytes: number;
  createdBy: string;
  createdByName?: string;
  createdAt?: string;
}

